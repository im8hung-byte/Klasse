import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  autoProvisionFromEnv,
  getSiteSettings,
  getSqlAdapter,
  initDatabaseSchema,
  saveSiteSettings,
  SqlAdapter,
} from './server/db.ts';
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
import { SiteSettings } from './src/lib/siteSettings.ts';

interface AuthedRequest extends Request {
  authUser?: SafeUser;
}

const BAY_SEQUENCE = ['bay-01', 'bay-02', 'bay-03', 'bay-04'] as const;

export async function createApp(customSqlitePath?: string) {
  const db: SqlAdapter = getSqlAdapter(customSqlitePath);
  await initDatabaseSchema(db);
  await autoProvisionFromEnv(db);

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const envAdminPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  const envAdminEmail = normalizeEmail(process.env.ADMIN_EMAIL?.trim() || 'admin@modularstudio.example');

  async function resolveSession(req: Request): Promise<SafeUser | null> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    const rawToken = header.slice(7).trim();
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

  async function requireStaff(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const user = await resolveSession(req);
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
      const user = await resolveSession(req);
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

  async function issueSession(user: SafeUser): Promise<string> {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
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

  async function buildFactoryStatePayload() {
    const [settingsRows, orderRows, batchRows, invRows, msgRows, staffRows] = await Promise.all([
      db.query<{ key: string; value: string }>('SELECT key, value FROM factory_settings'),
      db.query<Record<string, unknown>>('SELECT * FROM orders ORDER BY created_at DESC, id DESC'),
      db.query<Record<string, unknown>>('SELECT * FROM factory_batches ORDER BY created_at DESC, id DESC'),
      db.query<Record<string, unknown>>('SELECT * FROM inventory_items ORDER BY bay ASC, id ASC'),
      db.query<Record<string, unknown>>('SELECT * FROM messages ORDER BY created_at ASC, id ASC'),
      db.query<Record<string, unknown>>(
        'SELECT id, email, full_name, role, title, created_at FROM users ORDER BY role ASC, id ASC',
      ),
    ]);

    const settings: Record<string, string> = {};
    for (const row of settingsRows) settings[row.key] = row.value;

    return {
      cncRunning: settings.cnc_running !== 'false',
      cncSpindleRpm: Number(settings.cnc_spindle_rpm ?? 16500),
      cncFeedRateMMin: Number(settings.cnc_feed_rate ?? 24.5),
      lastSyncedAt: settings.last_synced_at || '09:42 EST',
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
      staffUsers: staffRows.map((u) => ({
        id: Number(u.id),
        email: String(u.email),
        fullName: String(u.full_name),
        role: String(u.role) as UserRole,
        title: String(u.title),
        createdAt: String(u.created_at),
      })),
    };
  }

  // ==================== PUBLIC SITE CONFIG & AUTH ROUTES ====================

  app.get('/api/config', async (_req, res) => {
    try {
      const [settings, adminRow] = await Promise.all([
        getSiteSettings(db),
        db.get<{ cnt: number | string }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'"),
      ]);
      const hasAdmin = Number(adminRow?.cnt ?? 0) > 0 || envAdminPasscode.length > 0;
      res.json({
        settings,
        needsFirstRunSetup: !hasAdmin && !settings.setupCompleted,
        envAdminConfigured: envAdminPasscode.length > 0,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load site configuration.' });
    }
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    try {
      const incoming = (req.body?.settings ?? req.body ?? {}) as Partial<SiteSettings>;
      const updated = await saveSiteSettings(db, {
        ...incoming,
        setupCompleted: true,
      });
      res.json({ settings: updated });
    } catch {
      res.status(500).json({ error: 'Unable to save site configuration.' });
    }
  });

  app.get('/api/auth/status', async (req, res) => {
    try {
      const adminRow = await db.get<{ cnt: number | string }>(
        "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
      );
      const hasAdmin = Number(adminRow?.cnt ?? 0) > 0 || envAdminPasscode.length > 0;
      const user = await resolveSession(req);
      res.json({
        hasAdmin,
        envAdminConfigured: envAdminPasscode.length > 0,
        user,
      });
    } catch {
      res.status(500).json({ error: 'Unable to check authentication status.' });
    }
  });

  // One-time first-run administrator & site configuration setup when no admin exists and ADMIN_PASSCODE is unset
  app.post('/api/auth/setup-admin', async (req, res) => {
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

      const savedSettings = await saveSiteSettings(db, {
        ...incomingSettings,
        setupCompleted: true,
      });

      if (clearSampleData) {
        await db.run('DELETE FROM messages');
        await db.run('DELETE FROM factory_batches');
        await db.run('DELETE FROM orders');
      }

      const passwordHash = hashPassword(password);
      const createdAt = new Date().toISOString();

      await db.run(
        `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
         VALUES (?, ?, ?, 'admin', ?, ?)`,
        [email, fullName, passwordHash, `Managing Director · ${savedSettings.studioName}`, createdAt],
      );

      const created = await db.get<{
        id: number;
        email: string;
        full_name: string;
        role: UserRole;
        title: string;
        created_at: string;
      }>('SELECT id, email, full_name, role, title, created_at FROM users WHERE email = ?', [email]);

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
      res.status(201).json({ token, user: safeUser, settings: savedSettings });
    } catch {
      res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const password = String(req.body?.password ?? '');

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Enter a valid staff email and password.' });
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
        res.json({ token, user: safeUser });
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
        res.status(401).json({ error: 'Invalid staff email or password.' });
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
      res.json({ token, user: safeUser });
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
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Logout failed.' });
    }
  });

  // ==================== PUBLIC / CUSTOMER ROUTES ====================

  app.post('/api/orders', async (req, res) => {
    try {
      const siteCfg = await getSiteSettings(db);
      const clientName = String(req.body?.clientName ?? '').trim().slice(0, 120);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const parish = String(req.body?.parish ?? siteCfg.defaultRegion).trim().slice(0, 60);
      const mode = req.body?.mode === 'cassettes' ? 'cassettes' : 'house';
      const summaryTitle = String(req.body?.summaryTitle ?? '').trim().slice(0, 180);
      const cassetteCount = Math.max(1, Math.min(500, Math.round(Number(req.body?.cassetteCount ?? 1))));
      const totalJmd = Math.max(0, Math.min(500_000_000, Math.round(Number(req.body?.totalJmd ?? 0))));
      const notes = String(req.body?.notes ?? '').trim().slice(0, 600);

      if (clientName.length < 2) {
        res.status(400).json({ error: 'Please provide your full name.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!summaryTitle) {
        res.status(400).json({ error: 'Order specification summary is required.' });
        return;
      }

      const countRow = await db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM orders');
      const seq = Number(countRow?.cnt ?? 0);
      const prefix = siteCfg.orderPrefix || 'MOD';
      const orderId = `${prefix}-88${50 + seq}`;
      const batchId = `${prefix}-${210 + seq}`;
      const today = new Date().toISOString().slice(0, 10);
      const nowTime = new Date().toTimeString().slice(0, 5);

      await db.run(
        `INSERT INTO orders (
          id, created_at, client_name, email, parish, site_address, mode,
          summary_title, cassette_count, total_jmd, notes, stage,
          assembly_pct, invoice_paid_count, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Deposit Settled', 10, 0, 'Pending Review')`,
        [
          orderId,
          today,
          clientName,
          email,
          parish,
          `${parish} · ${siteCfg.locationLabel}`,
          mode,
          summaryTitle,
          cassetteCount,
          totalJmd,
          notes || 'Standard hillside track delivery.',
        ],
      );

      await db.run(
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

      await db.run(
        `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
         VALUES (?, ?, 'coordinator', ?, ?, ?, ?)`,
        [
          `msg-${Date.now()}`,
          orderId,
          `Project Coordinator · ${siteCfg.millName}`,
          nowTime,
          `Requisition ${orderId} received at ${siteCfg.millName}. We will verify your ${parish} access notes and confirm your yard allotment schedule.`,
          new Date().toISOString(),
        ],
      );

      await db.run('UPDATE factory_settings SET value = ? WHERE key = ?', [
        `${nowTime} EST`,
        'last_synced_at',
      ]);

      res.status(201).json({ orderId, batchId });
    } catch {
      res.status(500).json({ error: 'Unable to log requisition right now.' });
    }
  });

  // Customer order lookup — requires both Order ID and matching email
  app.post('/api/orders/lookup', async (req, res) => {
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

      const [batch, msgs] = await Promise.all([
        db.get<Record<string, unknown>>(
          'SELECT * FROM factory_batches WHERE project_ref = ? ORDER BY created_at DESC LIMIT 1',
          [String(order.id)],
        ),
        db.query<Record<string, unknown>>(
          'SELECT * FROM messages WHERE order_id = ? ORDER BY created_at ASC',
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
      });
    } catch {
      res.status(500).json({ error: 'Unable to retrieve order status.' });
    }
  });

  // Customer or Staff coordinator message on a specific order
  app.post('/api/orders/:orderId/messages', async (req, res) => {
    try {
      const orderId = String(req.params.orderId ?? '').trim().toUpperCase();
      const bodyText = String(req.body?.body ?? '').trim().slice(0, 800);
      if (!bodyText) {
        res.status(400).json({ error: 'Message body cannot be empty.' });
        return;
      }

      const staffUser = await resolveSession(req);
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

      if (staffUser && (staffUser.role === 'admin' || staffUser.role === 'staff')) {
        sender = 'coordinator';
        author = `${staffUser.fullName} · ${staffUser.title}`;
      } else {
        const providedEmail = normalizeEmail(String(req.body?.email ?? ''));
        if (providedEmail !== normalizeEmail(String(order.email))) {
          res.status(403).json({ error: 'Verify your order email to message the Kingston coordinator.' });
          return;
        }
      }

      const nowTime = new Date().toTimeString().slice(0, 5);
      const msgId = `msg-${Date.now()}`;
      await db.run(
        `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [msgId, String(order.id), sender, author, nowTime, bodyText, new Date().toISOString()],
      );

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

      const countRow = await db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM factory_batches');
      const num = 215 + Number(countRow?.cnt ?? 0);
      const prefix = siteCfg.orderPrefix || 'MOD';
      const batchId = `${prefix}-${num}`;
      const projectRef = `${prefix}-88${60 + Number(countRow?.cnt ?? 0)}`;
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
      const batch = await db.get<{ bay: string; progress_pct: number; status: string; project_ref: string }>(
        'SELECT bay, progress_pct, status, project_ref FROM factory_batches WHERE id = ?',
        [batchId],
      );
      if (!batch) {
        res.status(404).json({ error: 'Batch not found.' });
        return;
      }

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

      await db.run(
        'UPDATE factory_batches SET bay = ?, progress_pct = ?, status = ? WHERE id = ?',
        [nextBay, nextPct, nextStatus, batchId],
      );

      const orderStage = nextStatus === 'Ready' ? 'Dispatch' : 'Mill Fabrication';
      await db.run(
        'UPDATE orders SET stage = ?, assembly_pct = ?, status = ? WHERE id = ?',
        [orderStage, Math.min(95, nextPct), nextStatus === 'Ready' ? 'Scheduled' : 'In Mill', batch.project_ref],
      );

      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to advance batch stage.' });
    }
  });

  app.post('/api/staff/batches/:id/dispatch', requireStaff, async (req, res) => {
    try {
      const batchId = String(req.params.id ?? '');
      const batch = await db.get<{ project_ref: string }>(
        'SELECT project_ref FROM factory_batches WHERE id = ?',
        [batchId],
      );
      if (!batch) {
        res.status(404).json({ error: 'Batch not found.' });
        return;
      }

      await db.run(
        "UPDATE factory_batches SET bay = 'bay-04', progress_pct = 100, status = 'Dispatched' WHERE id = ?",
        [batchId],
      );
      await db.run(
        "UPDATE orders SET stage = 'On-Site Bolt Assembly', assembly_pct = 100, status = 'Dispatched' WHERE id = ?",
        [batch.project_ref],
      );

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

      const dup = await db.get<{ id: number }>('SELECT id FROM users WHERE email = ?', [email]);
      if (dup) {
        res.status(409).json({ error: 'A staff account with that email already exists.' });
        return;
      }

      await db.run(
        `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [email, fullName, hashPassword(password), role, title, new Date().toISOString()],
      );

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

      const target = await db.get<{ role: string }>('SELECT role FROM users WHERE id = ?', [targetId]);
      if (!target) {
        res.status(404).json({ error: 'Staff account not found.' });
        return;
      }
      if (target.role === 'admin') {
        const admins = await db.get<{ cnt: number | string }>(
          "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
        );
        if (Number(admins?.cnt ?? 0) <= 1) {
          res.status(400).json({ error: 'Cannot remove the last remaining administrator.' });
          return;
        }
      }

      await db.run('DELETE FROM sessions WHERE user_id = ?', [targetId]);
      await db.run('DELETE FROM users WHERE id = ?', [targetId]);
      res.json(await buildFactoryStatePayload());
    } catch {
      res.status(500).json({ error: 'Unable to remove staff account.' });
    }
  });

  // Health check for Render.com zero-downtime deploys
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ==================== FRONTEND SERVING (VITE DEV OR PRODUCTION DIST) ====================
  if (process.env.NODE_ENV !== 'test') {
    const isProd = process.env.NODE_ENV === 'production';
    const distDir = path.resolve(process.cwd(), 'dist');

    if (isProd && fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  return { app, db };
}

// Start HTTP server only when invoked directly as entrypoint
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun && process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT) || 3000;
  createApp()
    .then(({ app }) => {
      app.listen(port, '0.0.0.0', () => {
        console.log(`Jack's Hill server listening on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
