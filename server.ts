import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {
  acquireAdvisoryLock,
  autoProvisionFromEnv,
  burnOneTimeSetupCredential,
  ensureOneTimeSetupCredential,
  getOneTimeSetupRecord,
  getSiteSettings,
  getSqlAdapter,
  initDatabaseSchema,
  saveSiteSettings,
  SqlAdapter,
  writeAuditLog,
} from './server/db.ts';
import { logger, requestTelemetryMiddleware } from './server/logger.ts';
import { createProjectsRouter } from './server/routes/projectsRouter.ts';
import { createAdminOpsRouter } from './server/routes/adminOpsRouter.ts';
import { createCommercialRouter } from './server/routes/commercialRouter.ts';
import {
  CustomizationSelection,
  sanitizeCustomizationForModel,
} from './src/lib/customizationCatalog.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  normalizeEmail,
  SafeUser,
  timingSafeStringEqual,
  UserRole,
  verifyPassword,
} from './server/auth.ts';
import {
  sendTransactionalEmail,
  validateSiteAttachments,
} from './server/mailer.ts';
import { checkDbRateLimit } from './server/rateLimit.ts';
import { getEffectivePiecePrice, SiteSettings } from './src/lib/siteSettings.ts';
import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  HOUSE_PRESETS,
  InteriorPartitionLayout,
  PieceCode,
  PresetId,
  WallBayType,
} from './src/lib/cassetteMath.ts';
import {
  FxRatesSnapshot,
  getReferenceFxSnapshot,
  parseLiveFxRates,
} from './src/lib/currency.ts';
import {
  DEFAULT_JAMAICA_MATERIALS,
  MATERIAL_CATEGORIES,
  MATERIAL_PRICE_SOURCES,
  MaterialCategory,
  MaterialPriceSource,
} from './src/lib/jamaicaMarketPricing.ts';

interface AuthedRequest extends Request {
  authUser?: SafeUser;
}

const BAY_SEQUENCE = ['bay-01', 'bay-02', 'bay-03', 'bay-04'] as const;

export async function createApp(customSqlitePath?: string) {
  const db: SqlAdapter = getSqlAdapter(customSqlitePath);
  await initDatabaseSchema(db);
  await autoProvisionFromEnv(db);
  const oneTimeSetupBoot = await ensureOneTimeSetupCredential(db);

  const isLocalDevPreview =
    process.env.NODE_ENV !== 'production' &&
    process.env.NODE_ENV !== 'test' &&
    !process.env.DATABASE_URL;

  let localPreviewSetupCode: string | null =
    isLocalDevPreview && oneTimeSetupBoot.available ? oneTimeSetupBoot.generatedCode : null;

  const shouldLogSetupCode =
    process.env.NODE_ENV !== 'production' || process.env.LOG_ONE_TIME_SETUP_CODE === 'true';

  if (
    oneTimeSetupBoot.available &&
    oneTimeSetupBoot.generatedCode &&
    process.env.NODE_ENV !== 'test' &&
    shouldLogSetupCode
  ) {
    console.log(
      `\n========================================================================\n` +
        `[FIRST-RUN ONE-TIME SETUP LOGIN]\n` +
        `  Email:    ${oneTimeSetupBoot.email}\n` +
        `  Passcode: ${oneTimeSetupBoot.generatedCode}\n` +
        `  Use once in Staff Login to configure all site variables & admin account.\n` +
        `  This one-time login is permanently burned upon completion.\n` +
        `========================================================================\n`,
    );
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(requestTelemetryMiddleware);

  // Iframe-safe baseline HTTP security headers (do not set X-Frame-Options: DENY; preview runs in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; '),
      );
    }
    next();
  });

  // DB-backed fixed-window rate limiter (SHA-256 hashed client key; safe across restarts & replicas)
  function createRateLimiter(bucket: string, maxRequests: number, windowMs: number) {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (process.env.NODE_ENV === 'test' && process.env.ENFORCE_RATE_LIMIT_IN_TEST !== 'true') {
        next();
        return;
      }
      try {
        const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
        const result = await checkDbRateLimit(db, {
          bucket,
          clientKey: ip,
          maxRequests,
          windowMs,
        });
        if (!result.allowed) {
          res.setHeader('Retry-After', String(result.retryAfterSec));
          res.status(429).json({
            error: `Too many requests. Please wait ${result.retryAfterSec}s and try again.`,
          });
          return;
        }
        next();
      } catch {
        next();
      }
    };
  }

  const loginRateLimit = createRateLimiter('login', 20, 15 * 60 * 1000);
  const forgotRateLimit = createRateLimiter('forgot', 10, 15 * 60 * 1000);
  const resetRateLimit = createRateLimiter('reset', 15, 15 * 60 * 1000);
  const orderWriteRateLimit = createRateLimiter('order-write', 20, 15 * 60 * 1000);
  const orderLookupRateLimit = createRateLimiter('order-lookup', 30, 15 * 60 * 1000);
  const messageRateLimit = createRateLimiter('order-msg', 30, 15 * 60 * 1000);
  const commercialWriteRateLimit = createRateLimiter('commercial-write', 20, 15 * 60 * 1000);
  const commercialLookupRateLimit = createRateLimiter('commercial-lookup', 40, 15 * 60 * 1000);
  const elevationRateLimit = createRateLimiter('site-elevation', 30, 15 * 60 * 1000);

  const makeOpaqueId = (prefix: string, bytes = 4) =>
    `${prefix}-${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;

  const VALID_WALL_BAYS = new Set<WallBayType>(['SO', 'GL', 'LV', 'DR', 'SV']);
  const VALID_PIECE_CODES = new Set<PieceCode>(['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF']);
  const VALID_INTERIORS = new Set<InteriorPartitionLayout>([
    'open',
    'studio-wetcore',
    'two-bedroom',
    'architect-office',
  ]);

  function normalizeWallRun(input: unknown, fallback: WallBayType[]): WallBayType[] {
    if (!Array.isArray(input)) return [...fallback];
    return input
      .slice(0, 20)
      .filter((v): v is WallBayType => typeof v === 'string' && VALID_WALL_BAYS.has(v as WallBayType));
  }

  app.use(express.json({ limit: '6mb' }));

  const envAdminPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  const envAdminEmail = normalizeEmail(process.env.ADMIN_EMAIL?.trim() || 'admin@modularstudio.example');

  const STAFF_COOKIE_NAME = 'mcs_session';
  const CUSTOMER_COOKIE_NAME = 'mcs_customer_session';

  function getClientIp(req: Request): string {
    return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  }

  function parseCookies(req: Request): Record<string, string> {
    const raw = req.headers.cookie;
    if (!raw) return {};
    const out: Record<string, string> = {};
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key) {
        try {
          out[key] = decodeURIComponent(val);
        } catch {
          out[key] = val;
        }
      }
    }
    return out;
  }

  // CSRF defense-in-depth for cookie-authenticated mutating API requests:
  // Because cross-site iframe previews require SameSite=None cookies over HTTPS,
  // any state-changing /api/* request authenticating via session cookie (without an explicit
  // Authorization: Bearer header) must carry either a custom X-Requested-With header or a
  // same-host Origin header.
  const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  app.use('/api', (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }
    const authHeader = String(req.headers.authorization ?? '').trim();
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      next();
      return;
    }
    const cookies = parseCookies(req);
    const hasSessionCookie = Boolean(cookies[STAFF_COOKIE_NAME] || cookies[CUSTOMER_COOKIE_NAME]);
    if (!hasSessionCookie) {
      next();
      return;
    }
    const requestedWith = String(req.headers['x-requested-with'] ?? '').trim();
    if (requestedWith.length > 0) {
      next();
      return;
    }
    const originHeader = String(req.headers.origin ?? '').trim();
    const expectedHost = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (originHeader && expectedHost) {
      try {
        const parsedOrigin = new URL(originHeader);
        if (parsedOrigin.host.toLowerCase() === expectedHost) {
          next();
          return;
        }
      } catch {
        // Invalid Origin header falls through to 403
      }
    }
    res.status(403).json({ error: 'Cross-site request rejected.' });
  });

  function isHttpsRequest(req: Request): boolean {
    const xfProto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
    return req.secure || xfProto.includes('https');
  }

  function setSessionCookie(
    req: Request,
    res: Response,
    cookieName: string,
    token: string,
    maxAgeSec: number,
  ): void {
    const secureAttrs = isHttpsRequest(req)
      ? '; Secure; SameSite=None; Partitioned'
      : '; SameSite=Lax';
    res.append(
      'Set-Cookie',
      `${cookieName}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAgeSec}${secureAttrs}`,
    );
  }

  function clearSessionCookie(req: Request, res: Response, cookieName: string): void {
    const secureAttrs = isHttpsRequest(req)
      ? '; Secure; SameSite=None; Partitioned'
      : '; SameSite=Lax';
    res.append(
      'Set-Cookie',
      `${cookieName}=; HttpOnly; Path=/; Max-Age=0${secureAttrs}`,
    );
  }

  async function lookupSessionByRawToken(rawToken: string): Promise<SafeUser | null> {
    if (!rawToken || rawToken.length < 16) return null;
    const tokenHash = hashSessionToken(rawToken);
    const row = await db.get<{
      user_id: number;
      role: UserRole;
      email: string;
      full_name: string;
      title: string;
      expires_at: string;
    }>(
      'SELECT user_id, role, email, full_name, title, expires_at FROM sessions WHERE token_hash = ?',
      [tokenHash],
    );

    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
      return null;
    }

    return {
      id: Number(row.user_id),
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      title: row.title,
      createdAt: '',
    };
  }

  async function resolveSession(
    req: Request,
    scope: 'staff' | 'customer' | 'any' = 'staff',
  ): Promise<SafeUser | null> {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const rawToken = header.slice(7).trim();
      const bearerUser = await lookupSessionByRawToken(rawToken);
      if (bearerUser) return bearerUser;
    }

    const cookies = parseCookies(req);
    if (scope === 'staff') {
      return cookies[STAFF_COOKIE_NAME]
        ? lookupSessionByRawToken(cookies[STAFF_COOKIE_NAME])
        : null;
    }
    if (scope === 'customer') {
      return cookies[CUSTOMER_COOKIE_NAME]
        ? lookupSessionByRawToken(cookies[CUSTOMER_COOKIE_NAME])
        : null;
    }
    if (cookies[STAFF_COOKIE_NAME]) {
      const staffUser = await lookupSessionByRawToken(cookies[STAFF_COOKIE_NAME]);
      if (staffUser) return staffUser;
    }
    if (cookies[CUSTOMER_COOKIE_NAME]) {
      return lookupSessionByRawToken(cookies[CUSTOMER_COOKIE_NAME]);
    }
    return null;
  }

  async function requireStaff(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const user = await resolveSession(req, 'staff');
      if (!user || (user.role !== 'admin' && user.role !== 'staff')) {
        res.status(401).json({ error: 'Staff authentication required.' });
        return;
      }
      req.authUser = user;
      next();
    } catch {
      res.status(500).json({ error: 'Authentication verification failed.' });
    }
  }

  async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const user = await resolveSession(req, 'staff');
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
      }
      req.authUser = user;
      next();
    } catch {
      res.status(500).json({ error: 'Authorization verification failed.' });
    }
  }

  async function requireSetupSession(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const user = await resolveSession(req, 'staff');
      if (!user || user.role !== 'setup') {
        res.status(401).json({
          error: 'Sign in with the one-time setup login first to configure this deployment.',
        });
        return;
      }
      req.authUser = user;
      next();
    } catch {
      res.status(500).json({ error: 'Setup session verification failed.' });
    }
  }

  async function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const user = await resolveSession(req, 'customer');
      if (!user || user.role === 'setup' || user.id <= 0) {
        res.status(401).json({ error: 'Please sign in to access your saved projects and dashboard.' });
        return;
      }
      req.authUser = user;
      next();
    } catch {
      res.status(500).json({ error: 'Customer authentication verification failed.' });
    }
  }

  async function issueSession(user: SafeUser, ttlMs = 24 * 60 * 60 * 1000): Promise<string> {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const expires = new Date(now.getTime() + ttlMs);
    await db.run(
      `INSERT INTO sessions (token_hash, user_id, role, email, full_name, title, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tokenHash,
        user.id,
        user.role,
        user.email,
        user.fullName,
        user.title,
        expires.toISOString(),
        now.toISOString(),
      ],
    );
    return token;
  }

  function normalizeHouseConfigPayload(rawCfg: Record<string, unknown>): {
    config?: ConfigState;
    error?: string;
  } {
    const presetIdRaw = String(rawCfg.presetId ?? '');
    if (!(presetIdRaw in HOUSE_PRESETS)) {
      return { error: 'Invalid house preset configuration.' };
    }
    const presetId = presetIdRaw as PresetId;
    const baseCfg = createInitialConfig(presetId);
    const rawWalls = (rawCfg.walls ?? {}) as Record<string, unknown>;
    const rawAllow = (rawCfg.allowances ?? {}) as Record<string, unknown>;

    if (presetId === 'one-piece') {
      const rightLen = Array.isArray(rawWalls.right) ? rawWalls.right.length : 0;
      const leftLen = Array.isArray(rawWalls.left) ? rawWalls.left.length : 0;
      const rearLen = Array.isArray(rawWalls.rear) ? rawWalls.rear.length : 0;
      const frontLen = Array.isArray(rawWalls.front) ? rawWalls.front.length : 1;
      const hasIncompatibleFlag =
        rawCfg.upperRow === true ||
        rawCfg.roofOn === true ||
        (typeof rawCfg.interiorLayout === 'string' && rawCfg.interiorLayout !== 'open') ||
        Number(rawCfg.baysZ ?? 0) > 0 ||
        rightLen > 0 ||
        leftLen > 0 ||
        rearLen > 0 ||
        frontLen !== 1;
      if (hasIncompatibleFlag) {
        return {
          error:
            'Module 1×0 is a standalone single cassette and cannot include depth, return walls, upper row, roof, or interior partitions.',
        };
      }
    }

    const specSystem =
      rawCfg.specSystem === 'jackshill-live' ? 'jackshill-live' : 'locked-timber';
    const normalizedConfig: ConfigState = {
      ...baseCfg,
      presetId,
      specSystem,
      floorType:
        rawCfg.floorType === 'slab' || rawCfg.floorType === 'ply-cassettes'
          ? rawCfg.floorType
          : 'block-curb',
      upperRow: presetId === 'one-piece' ? false : Boolean(rawCfg.upperRow ?? baseCfg.upperRow),
      roofOn: presetId === 'one-piece' ? false : Boolean(rawCfg.roofOn ?? baseCfg.roofOn),
      interiorLayout:
        presetId === 'one-piece'
          ? 'open'
          : VALID_INTERIORS.has(rawCfg.interiorLayout as InteriorPartitionLayout)
            ? (rawCfg.interiorLayout as InteriorPartitionLayout)
            : 'open',
      walls: {
        front: normalizeWallRun(rawWalls.front, baseCfg.walls.front),
        right: presetId === 'one-piece' ? [] : normalizeWallRun(rawWalls.right, baseCfg.walls.right),
        rear: presetId === 'one-piece' ? [] : normalizeWallRun(rawWalls.rear, baseCfg.walls.rear),
        left: presetId === 'one-piece' ? [] : normalizeWallRun(rawWalls.left, baseCfg.walls.left),
      },
      allowances: {
        includeFoundation:
          presetId === 'one-piece' ? false : Boolean(rawAllow.includeFoundation ?? false),
        includeHaulage: Boolean(rawAllow.includeHaulage ?? false),
        includeFastenersAndSealants: Boolean(rawAllow.includeFastenersAndSealants ?? false),
        includeGctTax: Boolean(rawAllow.includeGctTax ?? false),
      },
    };

    const approxSqFt =
      presetId === 'one-piece'
        ? 0
        : Math.round(
            ((normalizedConfig.walls.front.length * 50) / 12) *
              ((Math.max(1, normalizedConfig.walls.right.length) * 50) / 12),
          );
    normalizedConfig.customization = sanitizeCustomizationForModel(
      (rawCfg.customization ?? undefined) as Partial<CustomizationSelection> | undefined,
      presetId,
      approxSqFt,
    );

    if (normalizedConfig.walls.front.length < 1) {
      return { error: 'At least one front bay is required.' };
    }
    return { config: normalizedConfig };
  }

  async function buildFactoryStatePayload() {
    const [settingsRows, orderRows, batchRows, invRows, msgRows, staffRows, attRows, outboxRows, matRows] =
      await Promise.all([
        db.query<{ key: string; value: string }>('SELECT key, value FROM factory_settings'),
        db.query<Record<string, unknown>>('SELECT * FROM orders ORDER BY created_at DESC, id DESC'),
        db.query<Record<string, unknown>>('SELECT * FROM factory_batches ORDER BY created_at DESC, id DESC'),
        db.query<Record<string, unknown>>('SELECT * FROM inventory_items ORDER BY bay ASC, id ASC'),
        db.query<Record<string, unknown>>('SELECT * FROM messages ORDER BY created_at ASC, id ASC'),
        db.query<Record<string, unknown>>(
          "SELECT id, email, full_name, role, title, created_at FROM users WHERE role IN ('admin', 'staff') ORDER BY role ASC, id ASC",
        ),
        db.query<Record<string, unknown>>(
          'SELECT id, order_id, file_name, mime_type, size_bytes, data_url, created_at FROM order_attachments ORDER BY created_at ASC',
        ),
        db.query<Record<string, unknown>>(
          'SELECT id, recipient, subject, template, status, provider_id, preview, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 25',
        ),
        db.query<Record<string, unknown>>(
          'SELECT * FROM jamaica_material_costs ORDER BY category ASC, sku ASC',
        ),
      ]);

    const settings: Record<string, string> = {};
    for (const row of settingsRows) settings[row.key] = row.value;

    const attachmentsByOrder: Record<
      string,
      { id: string; fileName: string; mimeType: string; sizeBytes: number; dataUrl: string }[]
    > = {};
    for (const a of attRows) {
      const oid = String(a.order_id);
      if (!attachmentsByOrder[oid]) attachmentsByOrder[oid] = [];
      attachmentsByOrder[oid].push({
        id: String(a.id),
        fileName: String(a.file_name),
        mimeType: String(a.mime_type),
        sizeBytes: Number(a.size_bytes),
        dataUrl: String(a.data_url),
      });
    }

    return {
      cncRunning: settings.cnc_running !== 'false',
      cncSpindleRpm: Number(settings.cnc_spindle_rpm ?? 16500),
      cncFeedRateMMin: Number(settings.cnc_feed_rate ?? 24.5),
      lastSyncedAt: settings.last_synced_at || '09:42 EST',
      emailProviderConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      orders: orderRows.map((o) => ({
        id: String(o.id),
        createdAt: String(o.created_at),
        clientName: String(o.client_name),
        email: String(o.email),
        parish: String(o.parish),
        siteAddress: String(o.site_address),
        mode: String(o.mode) as 'house' | 'cassettes',
        summaryTitle: String(o.summary_title),
        cassetteCount: Number(o.cassette_count),
        totalJmd: Number(o.total_jmd),
        notes: String(o.notes),
        stage: String(o.stage),
        assemblyPct: Number(o.assembly_pct),
        invoicePaidCount: Number(o.invoice_paid_count),
        status: String(o.status),
        attachments: attachmentsByOrder[String(o.id)] ?? [],
      })),
      batches: batchRows.map((b) => ({
        id: String(b.id),
        title: String(b.title),
        projectRef: String(b.project_ref),
        clientName: String(b.client_name),
        parish: String(b.parish),
        bay: String(b.bay),
        cassetteCount: Number(b.cassette_count),
        estimatedJmd: Number(b.estimated_jmd),
        progressPct: Number(b.progress_pct),
        status: String(b.status),
        shift: String(b.shift),
        startHour: Number(b.start_hour),
        endHour: Number(b.end_hour),
        carrier: String(b.carrier),
        createdAt: String(b.created_at),
      })),
      inventory: invRows.map((i) => ({
        id: String(i.id),
        name: String(i.name),
        unit: String(i.unit),
        onHandQty: Number(i.on_hand_qty),
        requiredQty: Number(i.required_qty),
        reorderThreshold: Number(i.reorder_threshold),
        bay: String(i.bay),
      })),
      messages: msgRows.map((m) => ({
        id: String(m.id),
        orderId: String(m.order_id),
        sender: String(m.sender) as 'coordinator' | 'client',
        author: String(m.author),
        timestamp: String(m.timestamp),
        body: String(m.body),
      })),
      emailOutbox: outboxRows.map((e) => ({
        id: String(e.id),
        recipient: String(e.recipient),
        subject: String(e.subject),
        template: String(e.template),
        status: String(e.status) as 'sent' | 'queued-local' | 'failed',
        providerId: e.provider_id ? String(e.provider_id) : null,
        preview: String(e.preview),
        createdAt: String(e.created_at),
      })),
      staffUsers: staffRows.map((u) => ({
        id: Number(u.id),
        email: String(u.email),
        fullName: String(u.full_name),
        role: String(u.role) as UserRole,
        title: String(u.title),
        createdAt: String(u.created_at),
      })),
      jamaicaMaterials: matRows.map((m) => ({
        id: String(m.id),
        sku: String(m.sku),
        name: String(m.name),
        category: String(m.category) as MaterialCategory,
        cassetteUsage: String(m.cassette_usage),
        unit: String(m.unit),
        qtyPerBaseHouse: Number(m.qty_per_base_house),
        marketAvgJmd: Number(m.market_avg_jmd),
        currentPurchaseJmd: Number(m.current_purchase_jmd),
        currentOverheadJmd: Number(m.current_overhead_jmd),
        currentSupplier: String(m.current_supplier),
        bestSupplier: String(m.best_supplier),
        bestSupplierParish: String(m.best_supplier_parish),
        bestPurchaseJmd: Number(m.best_purchase_jmd),
        bestOverheadJmd: Number(m.best_overhead_jmd),
        bestSupplierMoq: String(m.best_supplier_moq),
        leadTimeDays: Number(m.lead_time_days),
        marketNote: String(m.market_note),
        priceSource: (MATERIAL_PRICE_SOURCES.includes(String(m.price_source ?? '') as MaterialPriceSource)
          ? String(m.price_source)
          : 'estimated') as MaterialPriceSource,
        updatedAt: String(m.updated_at),
      })),
    };
  }

  // ==================== PUBLIC SITE CONFIG & AUTH ROUTES ====================

  // ==================== LIVE MULTI-CURRENCY FX PROXY ====================
  const FX_CACHE_TTL_MS = 30 * 60 * 1000;
  const FX_REFRESH_COOLDOWN_MS = 15 * 1000;
  let fxMemoryCache: { snapshot: FxRatesSnapshot; cachedAtMs: number } | null = null;

  async function fetchLiveJmdFxSnapshot(): Promise<FxRatesSnapshot | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch('https://open.er-api.com/v6/latest/JMD', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (resp.ok) {
        const json = (await resp.json()) as Record<string, unknown>;
        const parsed = parseLiveFxRates(json, {
          source: 'live',
          provider: 'open.er-api.com (Mid-Market)',
          fetchedAt: new Date().toISOString(),
        });
        if (parsed) return parsed;
      }
    } catch {
      // fall through to secondary provider
    } finally {
      clearTimeout(timer);
    }

    // Secondary fallback: Frankfurter ECB USD cross rates combined with cached/ref JMD-per-USD
    const controller2 = new AbortController();
    const timer2 = setTimeout(() => controller2.abort(), 5000);
    try {
      const resp2 = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=CAD,GBP,EUR', {
        signal: controller2.signal,
        headers: { Accept: 'application/json' },
      });
      if (resp2.ok) {
        const json2 = (await resp2.json()) as { rates?: Record<string, number>; date?: string };
        const usdRates = json2.rates;
        if (usdRates && usdRates.CAD && usdRates.GBP && usdRates.EUR) {
          const jmdPerUsd = fxMemoryCache?.snapshot.jmdPerUnit.USD ?? getReferenceFxSnapshot().jmdPerUnit.USD;
          const usdPerJmd = 1 / jmdPerUsd;
          const parsed2 = parseLiveFxRates(
            {
              rates: {
                JMD: 1,
                USD: usdPerJmd,
                CAD: usdPerJmd * usdRates.CAD,
                GBP: usdPerJmd * usdRates.GBP,
                EUR: usdPerJmd * usdRates.EUR,
              },
              source: 'live',
              provider: 'ECB Frankfurter (USD Cross)',
              fetchedAt: new Date().toISOString(),
              updatedAtUtc: json2.date ? `${json2.date}T16:00:00Z` : new Date().toISOString(),
            },
          );
          if (parsed2) return parsed2;
        }
      }
    } catch {
      // fall through to cached / reference
    } finally {
      clearTimeout(timer2);
    }

    return null;
  }

  app.get('/api/fx-rates', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const nowMs = Date.now();

      if (
        fxMemoryCache &&
        (!forceRefresh && nowMs - fxMemoryCache.cachedAtMs < FX_CACHE_TTL_MS)
      ) {
        res.json(fxMemoryCache.snapshot);
        return;
      }

      if (
        fxMemoryCache &&
        forceRefresh &&
        nowMs - fxMemoryCache.cachedAtMs < FX_REFRESH_COOLDOWN_MS
      ) {
        res.json(fxMemoryCache.snapshot);
        return;
      }

      const live = await fetchLiveJmdFxSnapshot();
      if (live) {
        fxMemoryCache = { snapshot: live, cachedAtMs: nowMs };
        await db.run(
          "INSERT INTO factory_settings (key, value) VALUES ('fx_rates_snapshot', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
          [JSON.stringify(live)],
        ).catch(async () => {
          await db.run("DELETE FROM factory_settings WHERE key = 'fx_rates_snapshot'").catch(() => undefined);
          await db.run(
            "INSERT INTO factory_settings (key, value) VALUES ('fx_rates_snapshot', ?)",
            [JSON.stringify(live)],
          ).catch(() => undefined);
        });
        res.json(live);
        return;
      }

      // Recover last persisted live snapshot from SQLite if upstream is temporarily offline
      const row = await db.get<{ value: string }>(
        "SELECT value FROM factory_settings WHERE key = 'fx_rates_snapshot'",
      );
      if (row?.value) {
        try {
          const parsedDb = parseLiveFxRates(JSON.parse(row.value), { source: 'cached' });
          if (parsedDb) {
            const cachedSnap: FxRatesSnapshot = { ...parsedDb, source: 'cached' };
            fxMemoryCache = { snapshot: cachedSnap, cachedAtMs: nowMs };
            res.json(cachedSnap);
            return;
          }
        } catch {
          // fall through to offline reference band
        }
      }

      res.json(getReferenceFxSnapshot());
    } catch {
      res.json(getReferenceFxSnapshot());
    }
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const [settings, adminRow, setupRec] = await Promise.all([
        getSiteSettings(db),
        db.get<{ cnt: number | string }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'"),
        getOneTimeSetupRecord(db),
      ]);
      const hasAdmin = Number(adminRow?.cnt ?? 0) > 0 || envAdminPasscode.length > 0;
      const oneTimeSetupAvailable = !hasAdmin && setupRec.available;
      res.json({
        settings,
        needsFirstRunSetup: !hasAdmin && !settings.setupCompleted,
        oneTimeSetupAvailable,
        setupLoginEmail: oneTimeSetupAvailable ? setupRec.email : '',
        devSetupCode: oneTimeSetupAvailable && isLocalDevPreview ? localPreviewSetupCode : null,
        envAdminConfigured: envAdminPasscode.length > 0,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load site configuration.' });
    }
  });

  app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const incoming = (req.body?.settings ?? req.body ?? {}) as Partial<SiteSettings>;
      const updated = await saveSiteSettings(db, {
        ...incoming,
        setupCompleted: true,
      });
      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'settings.update',
        resourceType: 'site_settings',
        resourceId: 'site_settings_json',
        detail: { brandName: updated.brandName, currencyCode: updated.currencyCode },
        clientIp: getClientIp(req),
      });
      res.json({ settings: updated });
    } catch {
      res.status(500).json({ error: 'Unable to save site configuration.' });
    }
  });

  app.get('/api/auth/status', async (req, res) => {
    try {
      const [adminRow, setupRec, rawUser] = await Promise.all([
        db.get<{ cnt: number | string }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'"),
        getOneTimeSetupRecord(db),
        resolveSession(req, 'staff'),
      ]);
      const user = rawUser && rawUser.role !== 'customer' ? rawUser : null;
      const hasAdmin = Number(adminRow?.cnt ?? 0) > 0 || envAdminPasscode.length > 0;
      const oneTimeSetupAvailable = !hasAdmin && setupRec.available;
      res.json({
        hasAdmin,
        envAdminConfigured: envAdminPasscode.length > 0,
        oneTimeSetupAvailable,
        setupLoginEmail: oneTimeSetupAvailable ? setupRec.email : '',
        devSetupCode: oneTimeSetupAvailable && isLocalDevPreview ? localPreviewSetupCode : null,
        requiresSetup: user?.role === 'setup',
        user,
      });
    } catch {
      res.status(500).json({ error: 'Unable to check authentication status.' });
    }
  });

  // Completes first-run variable configuration + permanent admin creation and burns the one-time setup login
  const completeSetupHandler = async (req: AuthedRequest, res: Response) => {
    try {
      if (envAdminPasscode.length > 0) {
        res.status(409).json({
          error: 'Administrator passcode is already configured via environment variables.',
        });
        return;
      }

      const existing = await db.get<{ cnt: number | string }>(
        "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
      );
      if (Number(existing?.cnt ?? 0) > 0) {
        res.status(409).json({ error: 'An administrator account has already been claimed.' });
        return;
      }

      const fullName = String(req.body?.fullName ?? '').trim().slice(0, 100);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');
      const clearSampleData = Boolean(req.body?.clearSampleData);
      const incomingSettings = (req.body?.settings ?? {}) as Partial<SiteSettings>;

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Enter your full name.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a valid administrator email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const createdAt = new Date().toISOString();

      const txResult = await db.transaction(async (tx) => {
        await acquireAdvisoryLock(tx, 77001);
        const existingInTx = await tx.get<{ cnt: number | string }>(
          "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
        );
        if (Number(existingInTx?.cnt ?? 0) > 0) {
          return { conflict: true as const };
        }

        const savedSettings = await saveSiteSettings(tx, {
          ...incomingSettings,
          setupCompleted: true,
        });

        if (clearSampleData) {
          await tx.run('DELETE FROM messages');
          await tx.run('DELETE FROM factory_batches');
          await tx.run('DELETE FROM orders');
        }

        await tx.run(
          `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
           VALUES (?, ?, ?, 'admin', ?, ?)`,
          [email, fullName, passwordHash, `Managing Director · ${savedSettings.studioName}`, createdAt],
        );

        await burnOneTimeSetupCredential(tx);

        const created = await tx.get<{
          id: number;
          email: string;
          full_name: string;
          role: UserRole;
          title: string;
          created_at: string;
        }>('SELECT id, email, full_name, role, title, created_at FROM users WHERE email = ?', [email]);

        return { conflict: false as const, savedSettings, created };
      });

      if (txResult.conflict) {
        res.status(409).json({ error: 'An administrator account has already been claimed.' });
        return;
      }

      localPreviewSetupCode = null;
      const created = txResult.created;
      if (!created) {
        res.status(500).json({ error: 'Failed to create administrator record.' });
        return;
      }

      const safeUser: SafeUser = {
        id: Number(created.id),
        email: created.email,
        fullName: created.full_name,
        role: created.role,
        title: created.title,
        createdAt: created.created_at,
      };
      const token = await issueSession(safeUser);
      setSessionCookie(req, res, STAFF_COOKIE_NAME, token, 24 * 60 * 60);
      await writeAuditLog(db, {
        actorUserId: safeUser.id,
        actorEmail: safeUser.email,
        actorRole: safeUser.role,
        action: 'auth.setup_completed',
        resourceType: 'admin',
        resourceId: String(safeUser.id),
        detail: { brandName: txResult.savedSettings.brandName, clearSampleData },
        clientIp: getClientIp(req),
      });
      res.status(201).json({ token, user: safeUser, settings: txResult.savedSettings });
    } catch {
      res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  };

  app.post('/api/auth/complete-setup', requireSetupSession, completeSetupHandler);
  app.post('/api/auth/setup-admin', requireSetupSession, completeSetupHandler);

  app.post('/api/auth/login', loginRateLimit, async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Enter a valid email address and passcode.' });
        return;
      }

      // Configured ADMIN_PASSCODE in Render / env always authenticates the configured admin email
      if (
        envAdminPasscode.length > 0 &&
        email === envAdminEmail &&
        timingSafeStringEqual(password, envAdminPasscode)
      ) {
        const siteCfg = await getSiteSettings(db);
        const safeUser: SafeUser = {
          id: 0,
          email: envAdminEmail,
          fullName: process.env.ADMIN_NAME?.trim() || 'Administrator',
          role: 'admin',
          title: `Director · ${siteCfg.studioName}`,
          createdAt: '',
        };
        const token = await issueSession(safeUser);
        setSessionCookie(req, res, STAFF_COOKIE_NAME, token, 24 * 60 * 60);
        await writeAuditLog(db, {
          actorUserId: 0,
          actorEmail: safeUser.email,
          actorRole: safeUser.role,
          action: 'auth.staff_login',
          resourceType: 'session',
          detail: { method: 'env_admin' },
          clientIp: getClientIp(req),
        });
        res.json({ token, user: safeUser, requiresSetup: false });
        return;
      }

      // One-Time Setup Login: authenticates fresh deployment into short-lived variable-setup session
      const setupRec = await getOneTimeSetupRecord(db);
      if (email === setupRec.email) {
        if (!setupRec.available || !setupRec.codeHash) {
          res.status(401).json({
            error: 'This one-time setup login has already been used and permanently revoked.',
          });
          return;
        }
        if (!verifyPassword(password.trim(), setupRec.codeHash)) {
          await writeAuditLog(db, {
            actorEmail: email,
            actorRole: 'setup',
            action: 'auth.login_failed',
            resourceType: 'setup',
            clientIp: getClientIp(req),
          });
          res.status(401).json({ error: 'Invalid one-time setup passcode.' });
          return;
        }

        const setupUser: SafeUser = {
          id: -1,
          email: setupRec.email,
          fullName: 'First-Run Setup Session',
          role: 'setup',
          title: 'One-Time Deployment Configuration',
          createdAt: new Date().toISOString(),
        };
        // Short-lived 30-minute setup session token
        const token = await issueSession(setupUser, 30 * 60 * 1000);
        setSessionCookie(req, res, STAFF_COOKIE_NAME, token, 30 * 60);
        res.json({ token, user: setupUser, requiresSetup: true });
        return;
      }

      const row = await db.get<{
        id: number;
        email: string;
        full_name: string;
        password_hash: string;
        role: UserRole;
        title: string;
        created_at: string;
      }>('SELECT * FROM users WHERE email = ?', [email]);

      if (!row || !verifyPassword(password, row.password_hash)) {
        await writeAuditLog(db, {
          actorEmail: email,
          actorRole: 'anonymous',
          action: 'auth.staff_login_failed',
          resourceType: 'session',
          clientIp: getClientIp(req),
        });
        res.status(401).json({ error: 'Invalid staff email or password.' });
        return;
      }

      if (row.role === 'customer') {
        res.status(401).json({ error: 'Customer accounts must sign in through the Customer Dashboard.' });
        return;
      }

      const safeUser: SafeUser = {
        id: Number(row.id),
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        title: row.title,
        createdAt: row.created_at,
      };
      const token = await issueSession(safeUser);
      setSessionCookie(req, res, STAFF_COOKIE_NAME, token, 24 * 60 * 60);
      await writeAuditLog(db, {
        actorUserId: safeUser.id,
        actorEmail: safeUser.email,
        actorRole: safeUser.role,
        action: 'auth.staff_login',
        resourceType: 'session',
        clientIp: getClientIp(req),
      });
      res.json({ token, user: safeUser, requiresSetup: false });
    } catch {
      res.status(500).json({ error: 'Unable to verify credentials right now.' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const header = req.headers.authorization;
      if (header?.startsWith('Bearer ')) {
        const tokenHash = hashSessionToken(header.slice(7).trim());
        await db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
      }
      const cookies = parseCookies(req);
      if (cookies[STAFF_COOKIE_NAME]) {
        const cookieHash = hashSessionToken(cookies[STAFF_COOKIE_NAME]);
        await db.run('DELETE FROM sessions WHERE token_hash = ?', [cookieHash]);
      }
      clearSessionCookie(req, res, STAFF_COOKIE_NAME);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Logout failed.' });
    }
  });

  // Self-service Staff Password Reset Request (uniform response to prevent account enumeration)
  app.post('/api/auth/forgot-password', forgotRateLimit, async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body?.email ?? ''));
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid work email address.' });
        return;
      }

      const siteCfg = await getSiteSettings(db);
      const user = await db.get<{ id: number; email: string; full_name: string }>(
        'SELECT id, email, full_name FROM users WHERE email = ?',
        [email],
      );

      let devResetCode: string | null = null;
      if (user) {
        const rawCode = crypto.randomBytes(12).toString('hex').toUpperCase();
        const formattedCode = `${rawCode.slice(0, 6)}-${rawCode.slice(6, 12)}-${rawCode.slice(12, 18)}`;
        const tokenHash = hashSessionToken(formattedCode);
        const now = new Date();
        const expires = new Date(now.getTime() + 30 * 60 * 1000);

        await db.run('DELETE FROM password_reset_tokens WHERE user_id = ?', [Number(user.id)]);
        await db.run(
          `INSERT INTO password_reset_tokens (token_hash, user_id, email, expires_at, used, created_at)
           VALUES (?, ?, ?, ?, 0, ?)`,
          [tokenHash, Number(user.id), user.email, expires.toISOString(), now.toISOString()],
        );

        await sendTransactionalEmail(db, {
          to: user.email,
          subject: `${siteCfg.brandName} · Staff Password Reset Code`,
          template: 'password-reset',
          textBody:
            `Hello ${user.full_name},\n\n` +
            `Use this single-use recovery code within 30 minutes to reset your staff password:\n\n` +
            `  ${formattedCode}\n\n` +
            `If you did not request a password reset, you can safely ignore this message.`,
          safePreview: `Password reset code issued for ${user.email} (valid 30 minutes).`,
        });

        if (isLocalDevPreview && !process.env.RESEND_API_KEY?.trim()) {
          devResetCode = formattedCode;
          console.log(`[STAFF PASSWORD RESET] Email: ${user.email} | Code: ${formattedCode}`);
        }
      }

      res.json({
        ok: true,
        message:
          'If an active staff account matches that email, a single-use 30-minute recovery code has been dispatched.',
        ...(devResetCode ? { devResetCode } : {}),
      });
    } catch {
      res.status(500).json({ error: 'Unable to initiate password recovery right now.' });
    }
  });

  // Verify single-use reset code, update password, and revoke prior sessions
  app.post('/api/auth/reset-password', resetRateLimit, async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const code = String(req.body?.code ?? '').trim().toUpperCase();
      const newPassword = String(req.body?.newPassword ?? '');

      if (!isValidEmail(email) || !code) {
        res.status(400).json({ error: 'Work email and recovery code are required.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }

      const tokenHash = hashSessionToken(code);
      const record = await db.get<{
        token_hash: string;
        user_id: number;
        email: string;
        expires_at: string;
        used: number;
      }>(
        'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND email = ?',
        [tokenHash, email],
      );

      if (!record || Number(record.used) !== 0 || new Date(record.expires_at).getTime() <= Date.now()) {
        res.status(400).json({ error: 'Recovery code is invalid or expired. Request a fresh code.' });
        return;
      }

      const nextHash = hashPassword(newPassword);
      await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [
        nextHash,
        Number(record.user_id),
      ]);
      await db.run('UPDATE password_reset_tokens SET used = 1 WHERE token_hash = ?', [tokenHash]);
      await db.run('DELETE FROM sessions WHERE user_id = ?', [Number(record.user_id)]);

      res.json({ ok: true, message: 'Password updated. Sign in with your new credentials.' });
    } catch {
      res.status(500).json({ error: 'Unable to reset password right now.' });
    }
  });

  // ==================== CUSTOMER ACCOUNTS & SAVED PROJECTS ====================

  app.post('/api/customer/register', loginRateLimit, async (req, res) => {
    try {
      const fullName = String(req.body?.fullName ?? '').trim().slice(0, 100);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const createdAt = new Date().toISOString();
      const txOutcome = await db.transaction(async (tx) => {
        const dup = await tx.get<{ id: number }>('SELECT id FROM users WHERE email = ?', [email]);
        if (dup) return { duplicate: true as const };

        await tx.run(
          `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
           VALUES (?, ?, ?, 'customer', 'Client Account', ?)`,
          [email, fullName, hashPassword(password), createdAt],
        );

        const created = await tx.get<{
          id: number;
          email: string;
          full_name: string;
          role: UserRole;
          title: string;
          created_at: string;
        }>('SELECT id, email, full_name, role, title, created_at FROM users WHERE email = ?', [email]);
        return { duplicate: false as const, created };
      });

      if (txOutcome.duplicate) {
        res.status(409).json({ error: 'An account with that email already exists. Sign in instead.' });
        return;
      }
      if (!txOutcome.created) {
        res.status(500).json({ error: 'Unable to create customer account.' });
        return;
      }

      const safeUser: SafeUser = {
        id: Number(txOutcome.created.id),
        email: txOutcome.created.email,
        fullName: txOutcome.created.full_name,
        role: txOutcome.created.role,
        title: txOutcome.created.title,
        createdAt: txOutcome.created.created_at,
      };
      const ttlMs = 7 * 24 * 60 * 60 * 1000;
      const token = await issueSession(safeUser, ttlMs);
      setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, token, 7 * 24 * 60 * 60);
      await writeAuditLog(db, {
        actorUserId: safeUser.id,
        actorEmail: safeUser.email,
        actorRole: safeUser.role,
        action: 'customer.register',
        resourceType: 'user',
        resourceId: String(safeUser.id),
        clientIp: getClientIp(req),
      });
      res.status(201).json({ token, user: safeUser });
    } catch {
      res.status(500).json({ error: 'Unable to register customer account right now.' });
    }
  });

  app.post('/api/customer/login', loginRateLimit, async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');
      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Enter a valid email address and password.' });
        return;
      }

      const row = await db.get<{
        id: number;
        email: string;
        full_name: string;
        password_hash: string;
        role: UserRole;
        title: string;
        created_at: string;
      }>('SELECT * FROM users WHERE email = ?', [email]);

      if (!row || row.role === 'setup' || !verifyPassword(password, row.password_hash)) {
        await writeAuditLog(db, {
          actorEmail: email,
          actorRole: 'customer',
          action: 'customer.login_failed',
          resourceType: 'session',
          clientIp: getClientIp(req),
        });
        res.status(401).json({ error: 'Invalid email address or password.' });
        return;
      }

      const safeUser: SafeUser = {
        id: Number(row.id),
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        title: row.title,
        createdAt: row.created_at,
      };
      const ttlMs = 7 * 24 * 60 * 60 * 1000;
      const token = await issueSession(safeUser, ttlMs);
      setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, token, 7 * 24 * 60 * 60);
      await writeAuditLog(db, {
        actorUserId: safeUser.id,
        actorEmail: safeUser.email,
        actorRole: safeUser.role,
        action: 'customer.login',
        resourceType: 'session',
        clientIp: getClientIp(req),
      });
      res.json({ token, user: safeUser });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.get('/api/customer/me', async (req, res) => {
    try {
      const user = await resolveSession(req, 'customer');
      if (!user || user.role === 'setup' || user.id <= 0) {
        res.json({ user: null });
        return;
      }
      res.json({ user });
    } catch {
      res.status(500).json({ error: 'Unable to verify customer session.' });
    }
  });

  app.post('/api/customer/logout', async (req, res) => {
    try {
      const header = req.headers.authorization;
      if (header?.startsWith('Bearer ')) {
        const tokenHash = hashSessionToken(header.slice(7).trim());
        await db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
      }
      const cookies = parseCookies(req);
      if (cookies[CUSTOMER_COOKIE_NAME]) {
        const cookieHash = hashSessionToken(cookies[CUSTOMER_COOKIE_NAME]);
        await db.run('DELETE FROM sessions WHERE token_hash = ?', [cookieHash]);
      }
      clearSessionCookie(req, res, CUSTOMER_COOKIE_NAME);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Logout failed.' });
    }
  });

  app.use(
    createProjectsRouter({
      db,
      requireCustomer,
      normalizeHouseConfigPayload,
      makeOpaqueId,
      getClientIp,
    }),
  );

  app.use(
    createCommercialRouter({
      db,
      requireCustomer,
      getOptionalCustomer: (req) => resolveSession(req, 'customer'),
      requireStaff,
      normalizeHouseConfigPayload,
      makeOpaqueId,
      getClientIp,
      writeRateLimit: commercialWriteRateLimit,
      lookupRateLimit: commercialLookupRateLimit,
      elevationRateLimit,
    }),
  );

  app.get('/api/customer/orders', requireCustomer, async (req: AuthedRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const email = normalizeEmail(req.authUser!.email);
      const orderRows = await db.query<Record<string, unknown>>(
        'SELECT * FROM orders WHERE user_id = ? OR LOWER(email) = ? ORDER BY created_at DESC, id DESC',
        [userId, email],
      );

      const orders = await Promise.all(
        orderRows.map(async (o) => {
          const batch = await db.get<{ bay: string; status: string; progress_pct: number }>(
            'SELECT bay, status, progress_pct FROM factory_batches WHERE project_ref = ? ORDER BY created_at DESC LIMIT 1',
            [String(o.id)],
          );
          const msgCount = await db.get<{ cnt: number | string }>(
            'SELECT COUNT(*) as cnt FROM messages WHERE order_id = ?',
            [String(o.id)],
          );
          return {
            id: String(o.id),
            createdAt: String(o.created_at),
            clientName: String(o.client_name),
            email: String(o.email),
            parish: String(o.parish),
            siteAddress: String(o.site_address),
            mode: String(o.mode),
            summaryTitle: String(o.summary_title),
            cassetteCount: Number(o.cassette_count),
            totalJmd: Number(o.total_jmd),
            stage: String(o.stage),
            assemblyPct: Number(o.assembly_pct),
            status: String(o.status),
            batchBay: batch?.bay ?? null,
            batchStatus: batch?.status ?? null,
            batchProgressPct: batch ? Number(batch.progress_pct) : null,
            messageCount: Number(msgCount?.cnt ?? 0),
          };
        }),
      );

      res.json({ orders });
    } catch {
      res.status(500).json({ error: 'Unable to load customer orders.' });
    }
  });

  // ==================== PUBLIC / CUSTOMER ROUTES ====================

  app.post('/api/orders', orderWriteRateLimit, async (req, res) => {
    try {
      const siteCfg = await getSiteSettings(db);
      const clientName = String(req.body?.clientName ?? '').trim().slice(0, 120);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const parish = String(req.body?.parish ?? siteCfg.defaultRegion).trim().slice(0, 60);
      const siteLocationDetail = String(req.body?.siteLocationDetail ?? '').trim().slice(0, 140);
      const mode = req.body?.mode === 'cassettes' ? 'cassettes' : 'house';
      const summaryTitleRaw = String(req.body?.summaryTitle ?? '').trim().slice(0, 180);
      const notes = String(req.body?.notes ?? '').trim().slice(0, 600);

      if (clientName.length < 2) {
        res.status(400).json({ error: 'Please provide your full name.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }

      // Server-side authoritative pricing & specification validation
      let cassetteCount = Math.round(Number(req.body?.cassetteCount ?? 0));
      let totalJmd = Math.round(Number(req.body?.totalJmd ?? 0));
      let summaryTitle = summaryTitleRaw;

      if (mode === 'house' && req.body?.config && typeof req.body.config === 'object') {
        const normalized = normalizeHouseConfigPayload(req.body.config as Record<string, unknown>);
        if (!normalized.config) {
          res.status(400).json({ error: normalized.error ?? 'Invalid house preset configuration.' });
          return;
        }
        const normalizedConfig = normalized.config;
        const presetId = normalizedConfig.presetId;
        const presetMeta = HOUSE_PRESETS[presetId];
        const specLabel =
          normalizedConfig.specSystem === 'locked-timber' ? '50×90 Locked' : '50×98 Live';
        const metrics = computeHouseMetrics(normalizedConfig, siteCfg);
        cassetteCount = metrics.totalCassettes;
        totalJmd = Math.round(metrics.grandTotalJmd);
        summaryTitle =
          presetId === 'one-piece'
            ? `${presetMeta.name} · 1 Standalone Cassette (${specLabel})`
            : `${presetMeta.name} · ${metrics.baysX}×${metrics.baysZ} Bays (${specLabel})`;
      } else if (
        mode === 'cassettes' &&
        req.body?.cassetteQuantities &&
        typeof req.body.cassetteQuantities === 'object'
      ) {
        const bag = req.body.cassetteQuantities as Record<string, unknown>;
        let sumQty = 0;
        let sumJmd = 0;
        for (const [k, v] of Object.entries(bag)) {
          if (!VALID_PIECE_CODES.has(k as PieceCode)) {
            res.status(400).json({ error: `Unknown cassette code: ${k}` });
            return;
          }
          const qty = Math.round(Number(v ?? 0));
          if (!Number.isFinite(qty) || qty < 0 || qty > 500) {
            res.status(400).json({ error: `Invalid quantity for cassette ${k}.` });
            return;
          }
          if (qty > 0) {
            sumQty += qty;
            sumJmd += qty * getEffectivePiecePrice(k as PieceCode, siteCfg);
          }
        }
        if (sumQty < 1 || sumQty > 500) {
          res.status(400).json({ error: 'Cassette order must contain between 1 and 500 modules.' });
          return;
        }
        cassetteCount = sumQty;
        totalJmd = Math.round(sumJmd);
        summaryTitle = `Cassette Yard Order (${sumQty} pcs)`;
      } else {
        res.status(400).json({
          error:
            mode === 'house'
              ? 'Authoritative house configuration payload (config) is required for server-side pricing.'
              : 'Authoritative cassette quantity map (cassetteQuantities) is required for server-side pricing.',
        });
        return;
      }

      if (!summaryTitle) {
        res.status(400).json({ error: 'Order specification summary is required.' });
        return;
      }

      const attachmentValidation = validateSiteAttachments(req.body?.siteAttachments);
      if (attachmentValidation.error) {
        res.status(400).json({ error: attachmentValidation.error });
        return;
      }

      const prefix = siteCfg.orderPrefix || 'MOD';
      const orderId = makeOpaqueId(prefix, 4);
      const batchId = makeOpaqueId(`${prefix}-B`, 3);
      const msgId = `msg-${crypto.randomBytes(6).toString('hex')}`;
      const today = new Date().toISOString().slice(0, 10);
      const nowTime = new Date().toTimeString().slice(0, 5);
      const resolvedSiteAddress = siteLocationDetail
        ? `${parish} · ${siteLocationDetail}`
        : siteCfg.locationLabel
          ? `${parish} · ${siteCfg.locationLabel}`
          : parish;

      const customerSession = await resolveSession(req, 'customer');
      const linkedUserId =
        customerSession && customerSession.id > 0 ? customerSession.id : null;

      await db.transaction(async (tx) => {
        await tx.run(
          `INSERT INTO orders (
            id, created_at, client_name, email, parish, site_address, mode,
            summary_title, cassette_count, total_jmd, notes, stage,
            assembly_pct, invoice_paid_count, status, user_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Deposit Settled', 10, 0, 'Pending Review', ?)`,
          [
            orderId,
            today,
            clientName,
            email,
            parish,
            resolvedSiteAddress,
            mode,
            summaryTitle,
            cassetteCount,
            totalJmd,
            notes || 'Standard hillside track delivery.',
            linkedUserId,
          ],
        );

        for (const att of attachmentValidation.valid) {
          await tx.run(
            `INSERT INTO order_attachments (id, order_id, file_name, mime_type, size_bytes, data_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              att.id,
              orderId,
              att.fileName,
              att.mimeType,
              att.sizeBytes,
              att.dataUrl,
              new Date().toISOString(),
            ],
          );
        }

        await tx.run(
          `INSERT INTO factory_batches (
            id, title, project_ref, client_name, parish, bay, cassette_count,
            estimated_jmd, progress_pct, status, shift, start_hour, end_hour, carrier, created_at
          ) VALUES (?, ?, ?, ?, ?, 'bay-01', ?, ?, 10, 'Queued', 'Shift B', 14.5, 17.5, ?, ?)`,
          [
            batchId,
            mode === 'cassettes' ? `Yard Pick · ${summaryTitle}` : summaryTitle,
            orderId,
            clientName,
            parish,
            cassetteCount,
            totalJmd,
            `${siteCfg.millName} Dispatch`,
            today,
          ],
        );

        await tx.run(
          `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
           VALUES (?, ?, 'coordinator', ?, ?, ?, ?)`,
          [
            msgId,
            orderId,
            `Project Coordinator · ${siteCfg.millName}`,
            nowTime,
            `Requisition ${orderId} received at ${siteCfg.millName}. We will verify your ${parish} access notes${attachmentValidation.valid.length > 0 ? ` and ${attachmentValidation.valid.length} attached site photo(s)` : ''} and confirm your yard allotment schedule.`,
            new Date().toISOString(),
          ],
        );

        await tx.run('UPDATE factory_settings SET value = ? WHERE key = ?', [
          `${nowTime} EST`,
          'last_synced_at',
        ]);
      });

      // Dispatch transactional emails strictly after DB commit succeeds
      const formattedTotal = `${siteCfg.currencySymbol}${Math.round(totalJmd).toLocaleString('en-US')}`;
      await Promise.all([
        sendTransactionalEmail(db, {
          to: email,
          subject: `${siteCfg.brandName} · Requisition ${orderId} Received`,
          template: 'order-confirmation',
          textBody:
            `Hello ${clientName},\n\n` +
            `Your request-only requisition (${orderId}) has been logged at ${siteCfg.millName}.\n` +
            `Specification: ${summaryTitle}\n` +
            `Cassettes: ${cassetteCount} pcs\n` +
            `Estimated Yard Total: ${formattedTotal} (${siteCfg.currencyCode})\n` +
            `Site: ${resolvedSiteAddress}\n\n` +
            `Track progress anytime with Reference ${orderId} and your email address.`,
          safePreview: `Receipt sent to ${email} for ${orderId} (${formattedTotal}, ${cassetteCount} pcs).`,
        }),
        sendTransactionalEmail(db, {
          to: siteCfg.contactEmail,
          subject: `[New Yard Requisition] ${orderId} · ${clientName} (${parish})`,
          template: 'staff-alert',
          textBody:
            `New requisition ${orderId} (Batch ${batchId})\n` +
            `Client: ${clientName} <${email}>\n` +
            `Site: ${resolvedSiteAddress}\n` +
            `Summary: ${summaryTitle} (${cassetteCount} pcs · ${formattedTotal})\n` +
            `Attachments: ${attachmentValidation.valid.length} site photo(s)\n` +
            `Notes: ${notes || 'None'}`,
          safePreview: `Yard desk alert for ${orderId} · ${clientName} (${parish}, ${formattedTotal}).`,
        }),
      ]);

      await writeAuditLog(db, {
        actorUserId: linkedUserId,
        actorEmail: email,
        actorRole: customerSession?.role ?? 'guest',
        action: 'order.create',
        resourceType: 'order',
        resourceId: orderId,
        detail: { mode, cassetteCount, totalJmd, parish },
        clientIp: getClientIp(req),
      });

      res.status(201).json({
        orderId,
        batchId,
        cassetteCount,
        totalJmd,
        attachmentsSaved: attachmentValidation.valid.length,
      });
    } catch {
      res.status(500).json({ error: 'Unable to log requisition right now.' });
    }
  });

  // Customer order lookup — requires both Order ID and matching email
  app.post('/api/orders/lookup', orderLookupRateLimit, async (req, res) => {
    try {
      const orderId = String(req.body?.orderId ?? '').trim().toUpperCase();
      const email = normalizeEmail(String(req.body?.email ?? ''));

      if (!orderId || !isValidEmail(email)) {
        res.status(400).json({ error: 'Enter both your Order Reference (e.g. JH-8842) and email address.' });
        return;
      }

      const order = await db.get<Record<string, unknown>>(
        'SELECT * FROM orders WHERE UPPER(id) = ? AND LOWER(email) = ?',
        [orderId, email],
      );

      if (!order) {
        res.status(404).json({ error: 'No requisition matched that Order Reference and email.' });
        return;
      }

      const [batch, msgs, attachments] = await Promise.all([
        db.get<Record<string, unknown>>(
          'SELECT * FROM factory_batches WHERE project_ref = ? ORDER BY created_at DESC LIMIT 1',
          [String(order.id)],
        ),
        db.query<Record<string, unknown>>(
          'SELECT * FROM messages WHERE order_id = ? ORDER BY created_at ASC',
          [String(order.id)],
        ),
        db.query<Record<string, unknown>>(
          'SELECT id, file_name, mime_type, size_bytes, data_url FROM order_attachments WHERE order_id = ? ORDER BY created_at ASC',
          [String(order.id)],
        ),
      ]);

      res.json({
        order: {
          id: String(order.id),
          createdAt: String(order.created_at),
          clientName: String(order.client_name),
          email: String(order.email),
          parish: String(order.parish),
          siteAddress: String(order.site_address),
          mode: String(order.mode),
          summaryTitle: String(order.summary_title),
          cassetteCount: Number(order.cassette_count),
          totalJmd: Number(order.total_jmd),
          notes: String(order.notes),
          stage: String(order.stage),
          assemblyPct: Number(order.assembly_pct),
          invoicePaidCount: Number(order.invoice_paid_count),
          status: String(order.status),
        },
        batch: batch
          ? {
              id: String(batch.id),
              bay: String(batch.bay),
              status: String(batch.status),
              progressPct: Number(batch.progress_pct),
              carrier: String(batch.carrier),
            }
          : null,
        messages: msgs.map((m) => ({
          id: String(m.id),
          orderId: String(m.order_id),
          sender: String(m.sender),
          author: String(m.author),
          timestamp: String(m.timestamp),
          body: String(m.body),
        })),
        attachments: attachments.map((a) => ({
          id: String(a.id),
          fileName: String(a.file_name),
          mimeType: String(a.mime_type),
          sizeBytes: Number(a.size_bytes),
          dataUrl: String(a.data_url),
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to retrieve order status.' });
    }
  });

  // Customer or Staff coordinator message on a specific order
  app.post('/api/orders/:orderId/messages', messageRateLimit, async (req, res) => {
    try {
      const orderId = String(req.params.orderId ?? '').trim().toUpperCase();
      const bodyText = String(req.body?.body ?? '').trim().slice(0, 800);
      if (!bodyText) {
        res.status(400).json({ error: 'Message body cannot be empty.' });
        return;
      }

      const staffUser = await resolveSession(req, 'staff');
      const customerUser = await resolveSession(req, 'customer');
      const order = await db.get<Record<string, unknown>>(
        'SELECT id, client_name, email FROM orders WHERE UPPER(id) = ?',
        [orderId],
      );
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      let sender: 'coordinator' | 'client' = 'client';
      let author = String(order.client_name);
      const orderEmail = normalizeEmail(String(order.email));

      if (staffUser && (staffUser.role === 'admin' || staffUser.role === 'staff')) {
        sender = 'coordinator';
        author = `${staffUser.fullName} · ${staffUser.title}`;
      } else if (
        customerUser &&
        customerUser.role !== 'setup' &&
        customerUser.id > 0 &&
        normalizeEmail(customerUser.email) === orderEmail
      ) {
        sender = 'client';
        author = customerUser.fullName || String(order.client_name);
      } else {
        const providedEmail = normalizeEmail(String(req.body?.email ?? ''));
        if (!providedEmail || providedEmail !== orderEmail) {
          res.status(403).json({ error: 'Verify your order email to message the Kingston coordinator.' });
          return;
        }
      }

      const nowTime = new Date().toTimeString().slice(0, 5);
      const msgId = `msg-${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [msgId, String(order.id), sender, author, nowTime, bodyText, new Date().toISOString()],
      );

      if (sender === 'coordinator') {
        const siteCfg = await getSiteSettings(db);
        await sendTransactionalEmail(db, {
          to: String(order.email),
          subject: `${siteCfg.brandName} · Update on Requisition ${String(order.id)}`,
          template: 'yard-reply',
          textBody:
            `Hello ${String(order.client_name)},\n\n` +
            `${author} posted an update on ${String(order.id)}:\n\n` +
            `"${bodyText}"\n\n` +
            `Open Track Order on our site to reply directly.`,
          safePreview: `Coordinator update emailed to ${String(order.email)} for ${String(order.id)}.`,
        });
      }

      res.status(201).json({
        id: msgId,
        orderId: String(order.id),
        sender,
        author,
        timestamp: nowTime,
        body: bodyText,
      });
    } catch {
      res.status(500).json({ error: 'Unable to send message.' });
    }
  });

  // ==================== STAFF / ADMIN PROTECTED ROUTES ====================

  app.get('/api/staff/factory', requireStaff, async (_req, res) => {
    try {
      const payload = await buildFactoryStatePayload();
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'Unable to load Kingston Mill operations state.' });
    }
  });

  app.post('/api/staff/cnc/toggle', requireStaff, async (_req, res) => {
    try {
      const cur = await db.get<{ value: string }>(
        "SELECT value FROM factory_settings WHERE key = 'cnc_running'",
      );
      const next = cur?.value === 'false' ? 'true' : 'false';
      await db.run("UPDATE factory_settings SET value = ? WHERE key = 'cnc_running'", [next]);
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to toggle CNC router state.' });
    }
  });

  app.post('/api/staff/batches', requireStaff, async (req, res) => {
    try {
      const siteCfg = await getSiteSettings(db);
      const title = String(req.body?.title ?? '').trim().slice(0, 140);
      const clientName = String(req.body?.clientName ?? `${siteCfg.millName} Order`).trim().slice(0, 100);
      const parish = String(req.body?.parish ?? siteCfg.defaultRegion).trim().slice(0, 60);
      const cassetteCount = Math.max(1, Math.min(300, Math.round(Number(req.body?.cassetteCount ?? 14))));

      if (title.length < 2) {
        res.status(400).json({ error: 'Work order title is required.' });
        return;
      }

      const prefix = siteCfg.orderPrefix || 'MOD';
      const batchId = makeOpaqueId(`${prefix}-B`, 3);
      const projectRef = makeOpaqueId(prefix, 4);
      const today = new Date().toISOString().slice(0, 10);

      await db.run(
        `INSERT INTO factory_batches (
          id, title, project_ref, client_name, parish, bay, cassette_count,
          estimated_jmd, progress_pct, status, shift, start_hour, end_hour, carrier, created_at
        ) VALUES (?, ?, ?, ?, ?, 'bay-01', ?, ?, 5, 'Queued', 'Shift B', 14.5, 17.5, 'Pending Carrier', ?)`,
        [batchId, title, projectRef, clientName, parish, cassetteCount, cassetteCount * (siteCfg.piecePrices.SO || 28500), today],
      );

      res.status(201).json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to create mill work order.' });
    }
  });

  app.post('/api/staff/batches/:id/advance', requireStaff, async (req, res) => {
    try {
      const batchId = String(req.params.id ?? '');
      const notFound = await db.transaction(async (tx) => {
        const batch = await tx.get<{ bay: string; progress_pct: number; status: string; project_ref: string }>(
          'SELECT bay, progress_pct, status, project_ref FROM factory_batches WHERE id = ?',
          [batchId],
        );
        if (!batch) return true;

        const idx = BAY_SEQUENCE.indexOf(batch.bay as (typeof BAY_SEQUENCE)[number]);
        let nextBay = batch.bay;
        let nextPct = Number(batch.progress_pct);
        let nextStatus = batch.status;

        if (idx >= 0 && idx < BAY_SEQUENCE.length - 1) {
          nextBay = BAY_SEQUENCE[idx + 1];
          nextPct = Math.min(95, nextPct + 22);
          nextStatus = 'In Progress';
        } else if (batch.status !== 'Dispatched') {
          nextPct = 100;
          nextStatus = 'Ready';
        }

        await tx.run(
          'UPDATE factory_batches SET bay = ?, progress_pct = ?, status = ? WHERE id = ?',
          [nextBay, nextPct, nextStatus, batchId],
        );

        const orderStage = nextStatus === 'Ready' ? 'Dispatch' : 'Mill Fabrication';
        await tx.run(
          'UPDATE orders SET stage = ?, assembly_pct = ?, status = ? WHERE id = ?',
          [orderStage, Math.min(95, nextPct), nextStatus === 'Ready' ? 'Scheduled' : 'In Mill', batch.project_ref],
        );
        return false;
      });

      if (notFound) {
        res.status(404).json({ error: 'Batch not found.' });
        return;
      }

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to advance batch stage.' });
    }
  });

  app.post('/api/staff/batches/:id/dispatch', requireStaff, async (req, res) => {
    try {
      const batchId = String(req.params.id ?? '');
      const notFound = await db.transaction(async (tx) => {
        const batch = await tx.get<{ project_ref: string }>(
          'SELECT project_ref FROM factory_batches WHERE id = ?',
          [batchId],
        );
        if (!batch) return true;

        await tx.run(
          "UPDATE factory_batches SET bay = 'bay-04', progress_pct = 100, status = 'Dispatched' WHERE id = ?",
          [batchId],
        );
        await tx.run(
          "UPDATE orders SET stage = 'On-Site Bolt Assembly', assembly_pct = 100, status = 'Dispatched' WHERE id = ?",
          [batch.project_ref],
        );
        return false;
      });

      if (notFound) {
        res.status(404).json({ error: 'Batch not found.' });
        return;
      }

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to release batch dispatch.' });
    }
  });

  app.post('/api/staff/inventory/:id/restock', requireStaff, async (req, res) => {
    try {
      const itemId = String(req.params.id ?? '');
      const delta = Math.max(10, Math.min(5000, Math.round(Number(req.body?.amount ?? 250))));
      await db.run(
        'UPDATE inventory_items SET on_hand_qty = on_hand_qty + ? WHERE id = ?',
        [delta, itemId],
      );
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to restock inventory item.' });
    }
  });

  app.patch('/api/staff/orders/:id', requireStaff, async (req, res) => {
    try {
      const orderId = String(req.params.id ?? '');
      const order = await db.get<{ invoice_paid_count: number; assembly_pct: number; status: string; stage: string }>(
        'SELECT invoice_paid_count, assembly_pct, status, stage FROM orders WHERE id = ?',
        [orderId],
      );
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const nextStatus = typeof req.body?.status === 'string' ? req.body.status.slice(0, 40) : order.status;
      const nextStage = typeof req.body?.stage === 'string' ? req.body.stage.slice(0, 40) : order.stage;
      const nextPaid =
        typeof req.body?.invoicePaidCount === 'number'
          ? Math.max(0, Math.min(4, Math.round(req.body.invoicePaidCount)))
          : Number(order.invoice_paid_count);
      const nextPct =
        typeof req.body?.assemblyPct === 'number'
          ? Math.max(0, Math.min(100, Math.round(req.body.assemblyPct)))
          : Number(order.assembly_pct);

      await db.run(
        'UPDATE orders SET status = ?, stage = ?, invoice_paid_count = ?, assembly_pct = ? WHERE id = ?',
        [nextStatus, nextStage, nextPaid, nextPct, orderId],
      );

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to update order record.' });
    }
  });

  app.post('/api/staff/sync', requireStaff, async (_req, res) => {
    try {
      const nowTime = `${new Date().toTimeString().slice(0, 5)} EST`;
      await db.run("UPDATE factory_settings SET value = ? WHERE key = 'last_synced_at'", [nowTime]);
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Sync failed.' });
    }
  });

  // ==================== ADMIN-ONLY TEAM MANAGEMENT ====================

  app.post('/api/admin/staff', requireAdmin, async (req, res) => {
    try {
      const fullName = String(req.body?.fullName ?? '').trim().slice(0, 100);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');
      const title = String(req.body?.title ?? 'Mill Operator').trim().slice(0, 80);
      const role: UserRole = req.body?.role === 'admin' ? 'admin' : 'staff';

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Staff member name is required.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Valid staff email address is required.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
        return;
      }

      const dupError = await db.transaction(async (tx) => {
        const dup = await tx.get<{ id: number }>('SELECT id FROM users WHERE email = ?', [email]);
        if (dup) return true;
        await tx.run(
          `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [email, fullName, hashPassword(password), role, title, new Date().toISOString()],
        );
        return false;
      });
      if (dupError) {
        res.status(409).json({ error: 'A staff account with that email already exists.' });
        return;
      }

      res.status(201).json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to create staff account.' });
    }
  });

  app.delete('/api/admin/staff/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        res.status(400).json({ error: 'Invalid staff ID.' });
        return;
      }
      if (req.authUser?.id === targetId) {
        res.status(400).json({ error: 'You cannot remove your own active administrator account.' });
        return;
      }

      const outcome = await db.transaction(async (tx) => {
        await acquireAdvisoryLock(tx, 77002);
        const target = await tx.get<{ role: string }>('SELECT role FROM users WHERE id = ?', [targetId]);
        if (!target) return 'not_found' as const;
        if (target.role === 'admin') {
          const admins = await tx.get<{ cnt: number | string }>(
            "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
          );
          if (Number(admins?.cnt ?? 0) <= 1) return 'last_admin' as const;
        }
        await tx.run('DELETE FROM sessions WHERE user_id = ?', [targetId]);
        await tx.run('DELETE FROM users WHERE id = ?', [targetId]);
        return 'ok' as const;
      });

      if (outcome === 'not_found') {
        res.status(404).json({ error: 'Staff account not found.' });
        return;
      }
      if (outcome === 'last_admin') {
        res.status(400).json({ error: 'Cannot remove the last remaining administrator.' });
        return;
      }

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to remove staff account.' });
    }
  });

  // ==================== ADMIN-ONLY JAMAICAN MARKET MATERIAL COSTING ====================

  const clampJmd = (v: unknown, fallback: number, max = 5_000_000): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(max, Math.round(n)));
  };

  const clampQty = (v: unknown, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0.1, Math.min(50_000, Number(n.toFixed(2))));
  };

  const sanitizeCategory = (v: unknown, fallback: MaterialCategory): MaterialCategory => {
    const s = String(v ?? '').trim() as MaterialCategory;
    return MATERIAL_CATEGORIES.includes(s) ? s : fallback;
  };

  const sanitizePriceSource = (
    v: unknown,
    fallback: MaterialPriceSource,
  ): MaterialPriceSource => {
    const s = String(v ?? '').trim() as MaterialPriceSource;
    return MATERIAL_PRICE_SOURCES.includes(s) ? s : fallback;
  };

  app.post('/api/admin/materials', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const name = String(req.body?.name ?? '').trim().slice(0, 140);
      const sku = String(req.body?.sku ?? '').trim().toUpperCase().slice(0, 32) || `JM-MAT-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const unit = String(req.body?.unit ?? 'unit').trim().slice(0, 40);
      const category = sanitizeCategory(req.body?.category, 'Timber & Ply');
      const cassetteUsage = String(req.body?.cassetteUsage ?? 'General cassette assembly').trim().slice(0, 140);
      const currentSupplier = String(req.body?.currentSupplier ?? 'Kingston Hardware Supplier').trim().slice(0, 120);
      const bestSupplier = String(req.body?.bestSupplier ?? 'Wholesale Direct Jamaica').trim().slice(0, 120);
      const bestSupplierParish = String(req.body?.bestSupplierParish ?? 'Kingston').trim().slice(0, 60);
      const bestSupplierMoq = String(req.body?.bestSupplierMoq ?? '1 lot').trim().slice(0, 60);
      const marketNote = String(req.body?.marketNote ?? '').trim().slice(0, 260);
      const priceSource = sanitizePriceSource(req.body?.priceSource, 'manual');

      if (name.length < 2) {
        res.status(400).json({ error: 'Material name is required.' });
        return;
      }

      const id = `jm-custom-${crypto.randomBytes(4).toString('hex')}`;
      const today = new Date().toISOString().slice(0, 10);

      await db.run(
        `INSERT INTO jamaica_material_costs (
          id, sku, name, category, cassette_usage, unit, qty_per_base_house,
          market_avg_jmd, current_purchase_jmd, current_overhead_jmd, current_supplier,
          best_supplier, best_supplier_parish, best_purchase_jmd, best_overhead_jmd,
          best_supplier_moq, lead_time_days, market_note, price_source, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          sku,
          name,
          category,
          cassetteUsage,
          unit,
          clampQty(req.body?.qtyPerBaseHouse, 10),
          clampJmd(req.body?.marketAvgJmd, 2500),
          clampJmd(req.body?.currentPurchaseJmd, 2400),
          clampJmd(req.body?.currentOverheadJmd, 150),
          currentSupplier,
          bestSupplier,
          bestSupplierParish,
          clampJmd(req.body?.bestPurchaseJmd, 2100),
          clampJmd(req.body?.bestOverheadJmd, 100),
          bestSupplierMoq,
          Math.max(1, Math.min(90, clampJmd(req.body?.leadTimeDays, 3, 90))),
          marketNote,
          priceSource,
          today,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'material.create',
        resourceType: 'jamaica_material_cost',
        resourceId: id,
        detail: { sku, name, priceSource },
        clientIp: getClientIp(req),
      });

      res.status(201).json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to add material cost record.' });
    }
  });

  app.patch('/api/admin/materials/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const matId = String(req.params.id ?? '').trim().slice(0, 80);
      const existing = await db.get<Record<string, unknown>>(
        'SELECT * FROM jamaica_material_costs WHERE id = ?',
        [matId],
      );
      if (!existing) {
        res.status(404).json({ error: 'Material cost record not found.' });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const nextName =
        typeof req.body?.name === 'string' && req.body.name.trim().length >= 2
          ? req.body.name.trim().slice(0, 140)
          : String(existing.name);
      const nextCategory = sanitizeCategory(
        req.body?.category,
        String(existing.category) as MaterialCategory,
      );
      const nextUsage =
        typeof req.body?.cassetteUsage === 'string'
          ? req.body.cassetteUsage.trim().slice(0, 140)
          : String(existing.cassette_usage);
      const nextUnit =
        typeof req.body?.unit === 'string' && req.body.unit.trim().length > 0
          ? req.body.unit.trim().slice(0, 40)
          : String(existing.unit);
      const nextQty =
        req.body?.qtyPerBaseHouse !== undefined
          ? clampQty(req.body.qtyPerBaseHouse, Number(existing.qty_per_base_house))
          : Number(existing.qty_per_base_house);
      const nextMarket =
        req.body?.marketAvgJmd !== undefined
          ? clampJmd(req.body.marketAvgJmd, Number(existing.market_avg_jmd))
          : Number(existing.market_avg_jmd);
      const nextPurchase =
        req.body?.currentPurchaseJmd !== undefined
          ? clampJmd(req.body.currentPurchaseJmd, Number(existing.current_purchase_jmd))
          : Number(existing.current_purchase_jmd);
      const nextOverhead =
        req.body?.currentOverheadJmd !== undefined
          ? clampJmd(req.body.currentOverheadJmd, Number(existing.current_overhead_jmd))
          : Number(existing.current_overhead_jmd);
      const nextCurrentSupplier =
        typeof req.body?.currentSupplier === 'string' && req.body.currentSupplier.trim().length > 0
          ? req.body.currentSupplier.trim().slice(0, 120)
          : String(existing.current_supplier);
      const nextBestSupplier =
        typeof req.body?.bestSupplier === 'string' && req.body.bestSupplier.trim().length > 0
          ? req.body.bestSupplier.trim().slice(0, 120)
          : String(existing.best_supplier);
      const nextBestParish =
        typeof req.body?.bestSupplierParish === 'string' && req.body.bestSupplierParish.trim().length > 0
          ? req.body.bestSupplierParish.trim().slice(0, 60)
          : String(existing.best_supplier_parish);
      const nextBestPurchase =
        req.body?.bestPurchaseJmd !== undefined
          ? clampJmd(req.body.bestPurchaseJmd, Number(existing.best_purchase_jmd))
          : Number(existing.best_purchase_jmd);
      const nextBestOverhead =
        req.body?.bestOverheadJmd !== undefined
          ? clampJmd(req.body.bestOverheadJmd, Number(existing.best_overhead_jmd))
          : Number(existing.best_overhead_jmd);
      const nextMoq =
        typeof req.body?.bestSupplierMoq === 'string'
          ? req.body.bestSupplierMoq.trim().slice(0, 60)
          : String(existing.best_supplier_moq);
      const nextLead =
        req.body?.leadTimeDays !== undefined
          ? Math.max(1, Math.min(90, clampJmd(req.body.leadTimeDays, Number(existing.lead_time_days), 90)))
          : Number(existing.lead_time_days);
      const nextNote =
        typeof req.body?.marketNote === 'string'
          ? req.body.marketNote.trim().slice(0, 260)
          : String(existing.market_note);
      const nextPriceSource = sanitizePriceSource(
        req.body?.priceSource,
        req.body?.priceSource === undefined
          ? 'manual'
          : sanitizePriceSource(existing.price_source, 'estimated'),
      );

      await db.run(
        `UPDATE jamaica_material_costs
         SET name = ?, category = ?, cassette_usage = ?, unit = ?, qty_per_base_house = ?,
             market_avg_jmd = ?, current_purchase_jmd = ?, current_overhead_jmd = ?, current_supplier = ?,
             best_supplier = ?, best_supplier_parish = ?, best_purchase_jmd = ?, best_overhead_jmd = ?,
             best_supplier_moq = ?, lead_time_days = ?, market_note = ?, price_source = ?, updated_at = ?
         WHERE id = ?`,
        [
          nextName,
          nextCategory,
          nextUsage,
          nextUnit,
          nextQty,
          nextMarket,
          nextPurchase,
          nextOverhead,
          nextCurrentSupplier,
          nextBestSupplier,
          nextBestParish,
          nextBestPurchase,
          nextBestOverhead,
          nextMoq,
          nextLead,
          nextNote,
          nextPriceSource,
          today,
          matId,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'material.update',
        resourceType: 'jamaica_material_cost',
        resourceId: matId,
        detail: { name: nextName, priceSource: nextPriceSource, currentPurchaseJmd: nextPurchase },
        clientIp: getClientIp(req),
      });

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to update material cost record.' });
    }
  });

  app.delete('/api/admin/materials/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const matId = String(req.params.id ?? '').trim().slice(0, 80);
      const countRow = await db.get<{ cnt: number | string }>(
        'SELECT COUNT(*) as cnt FROM jamaica_material_costs',
      );
      if (Number(countRow?.cnt ?? 0) <= 1) {
        res.status(400).json({ error: 'At least one material cost item must remain in the index.' });
        return;
      }
      await db.run('DELETE FROM jamaica_material_costs WHERE id = ?', [matId]);
      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'material.delete',
        resourceType: 'jamaica_material_cost',
        resourceId: matId,
        clientIp: getClientIp(req),
      });
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to delete material cost record.' });
    }
  });

  app.post('/api/admin/materials/reset', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM jamaica_material_costs');
        for (const m of DEFAULT_JAMAICA_MATERIALS) {
          await tx.run(
            `INSERT INTO jamaica_material_costs (
              id, sku, name, category, cassette_usage, unit, qty_per_base_house,
              market_avg_jmd, current_purchase_jmd, current_overhead_jmd, current_supplier,
              best_supplier, best_supplier_parish, best_purchase_jmd, best_overhead_jmd,
              best_supplier_moq, lead_time_days, market_note, price_source, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'estimated', ?)`,
            [
              m.id,
              m.sku,
              m.name,
              m.category,
              m.cassetteUsage,
              m.unit,
              m.qtyPerBaseHouse,
              m.marketAvgJmd,
              m.currentPurchaseJmd,
              m.currentOverheadJmd,
              m.currentSupplier,
              m.bestSupplier,
              m.bestSupplierParish,
              m.bestPurchaseJmd,
              m.bestOverheadJmd,
              m.bestSupplierMoq,
              m.leadTimeDays,
              m.marketNote,
              m.updatedAt,
            ],
          );
        }
      });
      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'material.reset_benchmarks',
        resourceType: 'jamaica_material_cost',
        clientIp: getClientIp(req),
      });
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to reset Jamaican market benchmarks.' });
    }
  });

  // ==================== ADMIN AUDIT LOGS, HEALTH DIAGNOSTICS & BACKUP/RESTORE ====================
  app.use(
    createAdminOpsRouter({
      db,
      requireAdmin,
      buildFactoryStatePayload,
      getClientIp,
    }),
  );

  // ==================== FRONTEND SERVING (VITE DEV OR PRODUCTION DIST) ====================
  let closeFrontend: (() => Promise<void>) | null = null;

  if (process.env.NODE_ENV !== 'test') {
    const isProd = process.env.NODE_ENV === 'production';
    const distDir = path.resolve(process.cwd(), 'dist');

    if (isProd && fs.existsSync(distDir)) {
      console.log(`[startup] Serving production dist/ (${db.dialect})`);
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      console.log(`[startup] Mounting Vite dev middleware (${db.dialect})`);
      const disableHmr = process.env.DISABLE_HMR === 'true';
      const vitePromise = import('vite')
        .then(({ createServer: createViteServer }) =>
          createViteServer({
            server: {
              middlewareMode: true,
              allowedHosts: true,
              hmr: disableHmr ? false : undefined,
              ws: disableHmr ? false : undefined,
              watch: disableHmr ? null : undefined,
            },
            appType: 'spa',
          }),
        )
        .catch((err) => {
          console.error('Failed to initialize Vite dev middleware:', err);
          throw err;
        });

      closeFrontend = async () => {
        const vite = await vitePromise.catch(() => null);
        if (vite) {
          await vite.close();
        }
      };

      // Attach Vite middleware without blocking port 3000 readiness; incoming page requests
      // await vitePromise so no request hits a premature 404 during cold start.
      app.use((req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        vitePromise
          .then((vite) => {
            vite.middlewares(req, res, next);
          })
          .catch((err) => {
            next(err);
          });
      });
    }
  }

  return { app, db, closeFrontend };
}

function resolveBindOptions(
  argv: string[],
  env: Record<string, string | undefined>,
): { port: number; host: string } {
  let cliPort: number | undefined;
  let cliHost: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) cliPort = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) cliPort = parsed;
    } else if (arg === '--host' && argv[i + 1]) {
      cliHost = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      cliHost = arg.slice('--host='.length);
    }
  }

  const envPort = Number(env.PORT);
  const port = cliPort ?? (Number.isFinite(envPort) && envPort > 0 ? envPort : 3000);
  const host = cliHost || env.HOST || '0.0.0.0';
  return { port, host };
}

// Start HTTP server only when invoked directly as entrypoint
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun && process.env.NODE_ENV !== 'test') {
  const { port, host } = resolveBindOptions(process.argv.slice(2), process.env);
  createApp()
    .then(({ app, db, closeFrontend }) => {
      const server = app.listen(port, host, () => {
        logger.info('server.listening', { host, port, dialect: db.dialect });
      });

      let shuttingDown = false;
      const shutdown = () => {
        if (shuttingDown) return;
        shuttingDown = true;
        server.close(async () => {
          try {
            if (closeFrontend) await closeFrontend();
            await db.close();
          } finally {
            process.exit(0);
          }
        });
        setTimeout(() => process.exit(0), 2000).unref();
      };

      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
