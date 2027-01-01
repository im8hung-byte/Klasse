import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Pool } from 'pg';
import {
  DEFAULT_SITE_SETTINGS,
  sanitizeSiteSettings,
  SiteSettings,
} from '../src/lib/siteSettings.ts';
import { DEFAULT_JAMAICA_MATERIALS } from '../src/lib/jamaicaMarketPricing.ts';
import {
  generateOneTimeSetupCode,
  hashPassword,
  isValidEmail,
  normalizeEmail,
} from './auth.ts';

export type SqlDialect = 'postgres' | 'sqlite';

export interface SqlAdapter {
  dialect: SqlDialect;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * Converts portable `?` placeholders into PostgreSQL `$1, $2, ...` placeholders
 * so every SQL statement remains 100% parameterized across both Render PostgreSQL and SQLite.
 */
export function convertPlaceholdersToPg(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
}

function detectPostgresSsl(connectionString: string): boolean | { rejectUnauthorized: false } {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable') || lower.includes('localhost') || lower.includes('127.0.0.1')) {
    return false;
  }
  if (lower.includes('sslmode=require') || lower.includes('sslmode=verify')) {
    return { rejectUnauthorized: false };
  }
  try {
    const parsed = new URL(connectionString);
    // Render internal Postgres hostnames (e.g. "dpg-xxxx-a") have no dots and often reject SSL.
    if (parsed.hostname && !parsed.hostname.includes('.')) {
      return false;
    }
  } catch {
    // Fallback to SSL off-safe check below if URL is non-standard
  }
  return { rejectUnauthorized: false };
}

function createPostgresAdapter(connectionString: string): SqlAdapter {
  let pool = new Pool({
    connectionString,
    ssl: detectPostgresSsl(connectionString),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  let sslFlipped = false;

  async function execWithSslFallback<T>(fn: (activePool: Pool) => Promise<T>): Promise<T> {
    try {
      return await fn(pool);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const shouldRetryWithoutSsl = !sslFlipped && msg.includes('does not support ssl');
      const shouldRetryWithSsl =
        !sslFlipped &&
        (msg.includes('ssl/tls required') ||
          msg.includes('ssl is required') ||
          msg.includes('no pg_hba.conf entry') ||
          msg.includes('encryption'));
      if (!shouldRetryWithoutSsl && !shouldRetryWithSsl) {
        throw err;
      }
      sslFlipped = true;
      await pool.end().catch(() => {});
      pool = new Pool({
        connectionString,
        ssl: shouldRetryWithoutSsl ? false : { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      });
      return fn(pool);
    }
  }

  return {
    dialect: 'postgres',
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await execWithSslFallback((p) => p.query(convertPlaceholdersToPg(sql), params));
      return res.rows as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const res = await execWithSslFallback((p) => p.query(convertPlaceholdersToPg(sql), params));
      return (res.rows[0] as T | undefined) ?? null;
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const res = await execWithSslFallback((p) => p.query(convertPlaceholdersToPg(sql), params));
      return { changes: res.rowCount ?? 0 };
    },
    async exec(sql: string): Promise<void> {
      await execWithSslFallback((p) => p.query(sql));
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

function createSqliteAdapter(dbPath: string): SqlAdapter {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const req = createRequire(import.meta.url);
  const SqliteDatabase = req('better-sqlite3') as typeof import('better-sqlite3');
  const sqlite = new SqliteDatabase(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  return {
    dialect: 'sqlite',
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      return sqlite.prepare(sql).all(...params) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const row = sqlite.prepare(sql).get(...params) as T | undefined;
      return row ?? null;
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const info = sqlite.prepare(sql).run(...params);
      return { changes: info.changes };
    },
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };
}

let cachedAdapter: SqlAdapter | null = null;

export function getSqlAdapter(customSqlitePath?: string): SqlAdapter {
  if (cachedAdapter && !customSqlitePath) return cachedAdapter;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const adapter =
    databaseUrl && !customSqlitePath
      ? createPostgresAdapter(databaseUrl)
      : createSqliteAdapter(customSqlitePath || path.resolve(process.cwd(), 'data', 'jackshill.sqlite'));

  if (!customSqlitePath) {
    cachedAdapter = adapter;
  }
  return adapter;
}

const SITE_SETTINGS_KEY = 'site_settings_json';

export async function getSiteSettings(db: SqlAdapter): Promise<SiteSettings> {
  const row = await db.get<{ value: string }>(
    'SELECT value FROM factory_settings WHERE key = ?',
    [SITE_SETTINGS_KEY],
  );
  if (!row?.value) {
    return { ...DEFAULT_SITE_SETTINGS };
  }
  try {
    const parsed = JSON.parse(row.value) as Partial<SiteSettings>;
    return sanitizeSiteSettings(parsed, DEFAULT_SITE_SETTINGS);
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function saveSiteSettings(
  db: SqlAdapter,
  nextSettings: Partial<SiteSettings>,
): Promise<SiteSettings> {
  const current = await getSiteSettings(db);
  const merged = sanitizeSiteSettings(nextSettings, current);
  await db.run(
    `INSERT INTO factory_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [SITE_SETTINGS_KEY, JSON.stringify(merged)],
  );
  return merged;
}

/**
 * Supports zero-touch automated Render.com / GitHub deployments:
 * reads optional BRAND_NAME, STUDIO_NAME, MILL_NAME, CURRENCY_SYMBOL, TAX_RATE_PCT,
 * ADMIN_EMAIL, and ADMIN_PASSCODE environment variables on first boot.
 */
export async function autoProvisionFromEnv(
  db: SqlAdapter,
  env: Record<string, string | undefined> = process.env,
): Promise<SiteSettings> {
  const current = await getSiteSettings(db);
  const patch: Partial<SiteSettings> = {};
  let hasEnvOverrides = false;

  if (!current.setupCompleted) {
    if (env.BRAND_NAME?.trim()) {
      patch.brandName = env.BRAND_NAME.trim();
      hasEnvOverrides = true;
    }
    if (env.STUDIO_NAME?.trim()) {
      patch.studioName = env.STUDIO_NAME.trim();
      hasEnvOverrides = true;
    }
    if (env.MILL_NAME?.trim()) {
      patch.millName = env.MILL_NAME.trim();
      hasEnvOverrides = true;
    }
    if (env.LOCATION_LABEL?.trim()) {
      patch.locationLabel = env.LOCATION_LABEL.trim();
      hasEnvOverrides = true;
    }
    if (env.EDITION_LABEL?.trim()) {
      patch.editionLabel = env.EDITION_LABEL.trim();
      hasEnvOverrides = true;
    }
    if (env.HERO_HEADLINE?.trim()) {
      patch.heroHeadline = env.HERO_HEADLINE.trim();
      hasEnvOverrides = true;
    }
    if (env.CONTACT_EMAIL?.trim()) {
      patch.contactEmail = env.CONTACT_EMAIL.trim();
      hasEnvOverrides = true;
    }
    if (env.ORDER_PREFIX?.trim()) {
      patch.orderPrefix = env.ORDER_PREFIX.trim();
      hasEnvOverrides = true;
    }
    if (env.CURRENCY_SYMBOL?.trim()) {
      patch.currencySymbol = env.CURRENCY_SYMBOL.trim();
      hasEnvOverrides = true;
    }
    if (env.CURRENCY_CODE?.trim()) {
      patch.currencyCode = env.CURRENCY_CODE.trim();
      hasEnvOverrides = true;
    }
    if (env.TAX_LABEL?.trim()) {
      patch.taxLabel = env.TAX_LABEL.trim();
      hasEnvOverrides = true;
    }
    if (env.TAX_RATE_PCT?.trim()) {
      const parsedTax = Number(env.TAX_RATE_PCT);
      if (Number.isFinite(parsedTax)) {
        patch.taxRatePct = parsedTax;
        hasEnvOverrides = true;
      }
    }
    if (env.DEFAULT_REGION?.trim()) {
      patch.defaultRegion = env.DEFAULT_REGION.trim();
      hasEnvOverrides = true;
    }
    if (env.REGIONS_LIST?.trim()) {
      const parsedRegions = env.REGIONS_LIST.split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      if (parsedRegions.length > 0) {
        patch.regionsList = parsedRegions;
        hasEnvOverrides = true;
      }
    }
  }

  const adminPass = env.ADMIN_PASSCODE?.trim() || '';
  const adminEmail = normalizeEmail(env.ADMIN_EMAIL?.trim() || '');
  const adminName = env.ADMIN_NAME?.trim() || 'Primary Administrator';

  if (adminPass.length >= 8 && isValidEmail(adminEmail)) {
    const existingAdmins = await db.get<{ cnt: number | string }>(
      "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
    );
    if (Number(existingAdmins?.cnt ?? 0) === 0) {
      await db.run(
        `INSERT INTO users (email, full_name, password_hash, role, title, created_at)
         VALUES (?, ?, ?, 'admin', ?, ?)`,
        [
          adminEmail,
          adminName.slice(0, 100),
          hashPassword(adminPass),
          `Director · ${patch.studioName || current.studioName}`,
          new Date().toISOString(),
        ],
      );
    }
    if (!current.setupCompleted) {
      patch.setupCompleted = true;
      hasEnvOverrides = true;
    }
  }

  if (hasEnvOverrides) {
    return saveSiteSettings(db, patch);
  }
  return current;
}

const SETUP_EMAIL_KEY = 'one_time_setup_email';
const SETUP_HASH_KEY = 'one_time_setup_hash';
const SETUP_USED_KEY = 'one_time_setup_used';

export interface OneTimeSetupRecord {
  available: boolean;
  used: boolean;
  email: string;
  codeHash: string | null;
}

export async function getOneTimeSetupRecord(db: SqlAdapter): Promise<OneTimeSetupRecord> {
  const [adminRow, rows] = await Promise.all([
    db.get<{ cnt: number | string }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'"),
    db.query<{ key: string; value: string }>(
      'SELECT key, value FROM factory_settings WHERE key IN (?, ?, ?)',
      [SETUP_EMAIL_KEY, SETUP_HASH_KEY, SETUP_USED_KEY],
    ),
  ]);

  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  const hasAdmin = Number(adminRow?.cnt ?? 0) > 0;
  const used = hasAdmin || map[SETUP_USED_KEY] === 'true';
  const email = map[SETUP_EMAIL_KEY] || 'setup@initial.local';
  const codeHash = !used && map[SETUP_HASH_KEY] ? map[SETUP_HASH_KEY] : null;

  return {
    available: !used && Boolean(codeHash),
    used,
    email,
    codeHash,
  };
}

/**
 * Ensures a cryptographic one-time setup login exists on fresh deployments when
 * no permanent administrator has been provisioned yet.
 */
export async function ensureOneTimeSetupCredential(
  db: SqlAdapter,
  env: Record<string, string | undefined> = process.env,
): Promise<{ available: boolean; email: string; generatedCode: string | null }> {
  const envAdminPass = env.ADMIN_PASSCODE?.trim() || '';
  if (envAdminPass.length >= 8) {
    return { available: false, email: '', generatedCode: null };
  }

  const existingAdmin = await db.get<{ cnt: number | string }>(
    "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'",
  );
  if (Number(existingAdmin?.cnt ?? 0) > 0) {
    return { available: false, email: '', generatedCode: null };
  }

  const current = await getOneTimeSetupRecord(db);
  if (current.used) {
    return { available: false, email: current.email, generatedCode: null };
  }

  const setupEmail = normalizeEmail(env.SETUP_EMAIL?.trim() || current.email || 'setup@initial.local');
  const envSetupCode = env.SETUP_PASSCODE?.trim() || '';

  if (envSetupCode.length >= 8) {
    const hash = hashPassword(envSetupCode);
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_EMAIL_KEY, setupEmail],
    );
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_HASH_KEY, hash],
    );
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_USED_KEY, 'false'],
    );
    return { available: true, email: setupEmail, generatedCode: null };
  }

  // Generate a fresh one-time code if none exists yet, OR rotate on local dev boot
  // so the server log / local preview always has an active verifiable code before setup is completed.
  const isLocalDev = env.NODE_ENV !== 'production' && !env.DATABASE_URL;
  if (!current.codeHash || isLocalDev) {
    const freshCode = generateOneTimeSetupCode();
    const hash = hashPassword(freshCode);
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_EMAIL_KEY, setupEmail],
    );
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_HASH_KEY, hash],
    );
    await db.run(
      `INSERT INTO factory_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [SETUP_USED_KEY, 'false'],
    );
    return { available: true, email: setupEmail, generatedCode: freshCode };
  }

  return { available: true, email: setupEmail, generatedCode: null };
}

/**
 * Permanently revokes the one-time setup credential and invalidates all setup sessions
 * immediately after first-run variable configuration and admin creation complete.
 */
export async function burnOneTimeSetupCredential(db: SqlAdapter): Promise<void> {
  await db.run(
    `INSERT INTO factory_settings (key, value) VALUES (?, 'true')
     ON CONFLICT(key) DO UPDATE SET value = 'true'`,
    [SETUP_USED_KEY],
  );
  await db.run('DELETE FROM factory_settings WHERE key = ?', [SETUP_HASH_KEY]);
  await db.run("DELETE FROM sessions WHERE role = 'setup'");
}

export async function initDatabaseSchema(
  db: SqlAdapter,
  options?: { seedSampleData?: boolean },
): Promise<void> {
  const idCol =
    db.dialect === 'postgres' ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';

  // Wait briefly for newly provisioned Render PostgreSQL instances to finish booting
  if (db.dialect === 'postgres') {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      try {
        await db.get('SELECT 1 as ok');
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[db] PostgreSQL connection attempt ${attempt}/8 pending...`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    if (lastErr) {
      throw lastErr;
    }
  }

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id ${idCol},
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT 'Mill Operations',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      email TEXT NOT NULL,
      full_name TEXT NOT NULL,
      title TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS factory_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      client_name TEXT NOT NULL,
      email TEXT NOT NULL,
      parish TEXT NOT NULL,
      site_address TEXT NOT NULL,
      mode TEXT NOT NULL,
      summary_title TEXT NOT NULL,
      cassette_count INTEGER NOT NULL,
      total_jmd INTEGER NOT NULL,
      notes TEXT NOT NULL,
      stage TEXT NOT NULL,
      assembly_pct INTEGER NOT NULL DEFAULT 15,
      invoice_paid_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending Review'
    );

    CREATE TABLE IF NOT EXISTS factory_batches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      project_ref TEXT NOT NULL,
      client_name TEXT NOT NULL,
      parish TEXT NOT NULL,
      bay TEXT NOT NULL,
      cassette_count INTEGER NOT NULL,
      estimated_jmd INTEGER NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 10,
      status TEXT NOT NULL DEFAULT 'Queued',
      shift TEXT NOT NULL DEFAULT 'Shift A',
      start_hour REAL NOT NULL DEFAULT 8.0,
      end_hour REAL NOT NULL DEFAULT 12.0,
      carrier TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      on_hand_qty INTEGER NOT NULL,
      required_qty INTEGER NOT NULL,
      reorder_threshold INTEGER NOT NULL,
      bay TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      author TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      template TEXT NOT NULL,
      status TEXT NOT NULL,
      provider_id TEXT,
      preview TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_attachments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      data_url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jamaica_material_costs (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      cassette_usage TEXT NOT NULL,
      unit TEXT NOT NULL,
      qty_per_base_house REAL NOT NULL,
      market_avg_jmd INTEGER NOT NULL,
      current_purchase_jmd INTEGER NOT NULL,
      current_overhead_jmd INTEGER NOT NULL,
      current_supplier TEXT NOT NULL,
      best_supplier TEXT NOT NULL,
      best_supplier_parish TEXT NOT NULL,
      best_purchase_jmd INTEGER NOT NULL,
      best_overhead_jmd INTEGER NOT NULL,
      best_supplier_moq TEXT NOT NULL,
      lead_time_days INTEGER NOT NULL,
      market_note TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Seed initial settings if empty
  const existingSetting = await db.get<{ key: string }>(
    'SELECT key FROM factory_settings WHERE key = ?',
    ['cnc_running'],
  );
  if (!existingSetting) {
    await db.run('INSERT INTO factory_settings (key, value) VALUES (?, ?)', ['cnc_running', 'true']);
    await db.run('INSERT INTO factory_settings (key, value) VALUES (?, ?)', ['cnc_spindle_rpm', '16500']);
    await db.run('INSERT INTO factory_settings (key, value) VALUES (?, ?)', ['cnc_feed_rate', '24.5']);
    await db.run('INSERT INTO factory_settings (key, value) VALUES (?, ?)', ['last_synced_at', '09:42 EST']);
    await db.run('INSERT INTO factory_settings (key, value) VALUES (?, ?)', [
      SITE_SETTINGS_KEY,
      JSON.stringify(DEFAULT_SITE_SETTINGS),
    ]);
  }

  // Always ensure baseline raw-material inventory items exist on first boot
  const invCountRow = await db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM inventory_items');
  if (Number(invCountRow?.cnt ?? 0) === 0) {
    const seedInventory = [
      ['inv-lumber', '2×4×16 Structural Timber Sticks', 'sticks', 1420, 1800, 1500, 'Bay 01'],
      ['inv-plywood', '1/2" Oiled Cedar Structural Plywood', 'sheets', 1120, 840, 400, 'Bay 02'],
      ['inv-bolts', 'M12 × 140mm Concealed Edge Bolts', 'bolts', 840, 1200, 900, 'Bay 03'],
      ['inv-zinc', 'Corrugated Galvanized Zinc Panels', 'sheets', 384, 320, 180, 'Bay 04'],
      ['inv-glazing', 'Dark Anodized 6063-T5 Glazing Channel', 'lengths', 240, 180, 120, 'Bay 03'],
    ];

    for (const item of seedInventory) {
      await db.run(
        `INSERT INTO inventory_items (id, name, unit, on_hand_qty, required_qty, reorder_threshold, bay)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        item,
      );
    }
  }

  // Always seed the Jamaican construction material market costing index if empty
  const matCountRow = await db.get<{ cnt: number | string }>(
    'SELECT COUNT(*) as cnt FROM jamaica_material_costs',
  );
  if (Number(matCountRow?.cnt ?? 0) === 0) {
    for (const m of DEFAULT_JAMAICA_MATERIALS) {
      await db.run(
        `INSERT INTO jamaica_material_costs (
          id, sku, name, category, cassette_usage, unit, qty_per_base_house,
          market_avg_jmd, current_purchase_jmd, current_overhead_jmd, current_supplier,
          best_supplier, best_supplier_parish, best_purchase_jmd, best_overhead_jmd,
          best_supplier_moq, lead_time_days, market_note, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
  }

  const shouldSeedSamples =
    options?.seedSampleData ?? process.env.SEED_SAMPLE_DATA?.trim().toLowerCase() !== 'false';

  // Seed optional sample orders, batches, and messages once if tables are empty
  const orderCountRow = await db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM orders');
  if (shouldSeedSamples && Number(orderCountRow?.cnt ?? 0) === 0) {
    const seedOrders = [
      [
        'JH-8842',
        '2026-12-20',
        'Mark Harrison',
        'mark.harrison@ridgefield.jm',
        'St Andrew',
        '142 Jack’s Hill Rd, St. Andrew',
        'house',
        'Base · 9×7 Bays (50×90 Locked Timber)',
        100,
        2197147,
        'Concrete slab cured; two-person track carry 120m from road.',
        'Mill Fabrication',
        65,
        2,
        'In Mill',
      ],
      [
        'JH-8839',
        '2026-12-16',
        'Devon Campbell',
        'devon.campbell@portland.jm',
        'Portland',
        'Long Bay Ridge, Portland',
        'house',
        'Hall · 7×4 Bays (50×90 Locked Timber)',
        65,
        1467597,
        'Stepped concrete block curb verified level; coastal hurricane tie-downs requested.',
        'Dispatch',
        85,
        3,
        'Scheduled',
      ],
    ];

    for (const o of seedOrders) {
      await db.run(
        `INSERT INTO orders (
          id, created_at, client_name, email, parish, site_address, mode,
          summary_title, cassette_count, total_jmd, notes, stage,
          assembly_pct, invoice_paid_count, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        o,
      );
    }

    const seedBatches = [
      [
        'JH-04A',
        'Base (100 pcs · 9×7 Bays)',
        'JH-8842',
        'Mark Harrison',
        'St Andrew',
        'bay-01',
        100,
        2197147,
        84,
        'In Progress',
        'Shift A',
        6.5,
        11.2,
        'Kingston Flatbed #04',
        '2026-12-20',
      ],
      [
        'JH-11C',
        'Hall (65 pcs · 7×4 Bays)',
        'JH-8839',
        'Devon Campbell',
        'Portland',
        'bay-02',
        65,
        1467597,
        62,
        'In Progress',
        'Shift A',
        9.0,
        14.5,
        'Blue Mtn Haulage #02',
        '2026-12-18',
      ],
      [
        'JH-19B',
        'Mini (14 wall / 36 total)',
        'JH-8835',
        'Nadine Reid',
        'St Ann',
        'bay-03',
        36,
        828743,
        76,
        'In Progress',
        'Shift A',
        10.5,
        15.2,
        'North Coast Express',
        '2026-12-17',
      ],
      [
        'JH-204',
        'Front Pavilion (15 pcs · 5 Bays)',
        'JH-8828',
        'Alastair Clarke',
        'Manchester',
        'bay-04',
        15,
        407932,
        100,
        'Ready',
        'Shift B',
        13.0,
        17.5,
        'Mandeville Ridge Freight',
        '2026-12-14',
      ],
    ];

    for (const b of seedBatches) {
      await db.run(
        `INSERT INTO factory_batches (
          id, title, project_ref, client_name, parish, bay, cassette_count,
          estimated_jmd, progress_pct, status, shift, start_hour, end_hour, carrier, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        b,
      );
    }

    const seedMessages = [
      [
        'msg-1',
        'JH-8842',
        'coordinator',
        'Sarah Vance · Project Coordinator',
        '09:15',
        'Good morning Mark — your 32 lower wall cassettes, 32 clerestories, and 36 roof cassettes passed Bay 02 groove tolerance check (0.502 in). Ready for edge-bolt prep tomorrow.',
        '2026-12-26T09:15:00Z',
      ],
      [
        'msg-2',
        'JH-8842',
        'client',
        'Mark Harrison',
        '09:28',
        'Great news. The concrete slab and block curb are fully cured and the hillside carry path is cleared.',
        '2026-12-26T09:28:00Z',
      ],
    ];

    for (const m of seedMessages) {
      await db.run(
        `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        m,
      );
    }
  }

  // Reconcile exact legacy demo seed rows in pre-existing databases without touching user data
  await db.run(
    `UPDATE orders SET summary_title = 'Base · 9×7 Bays (50×90 Locked Timber)', cassette_count = 100, total_jmd = 2197147
     WHERE id = 'JH-8842' AND total_jmd IN (2658660, 2193257)`,
  );
  await db.run(
    `UPDATE orders SET cassette_count = 65, total_jmd = 1467597
     WHERE id = 'JH-8839' AND total_jmd = 1532944`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Base (100 pcs · 9×7 Bays)', cassette_count = 100, estimated_jmd = 2197147
     WHERE id = 'JH-04A' AND estimated_jmd IN (2658660, 2193257)`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Hall (65 pcs · 7×4 Bays)', cassette_count = 65, estimated_jmd = 1467597
     WHERE id = 'JH-11C' AND estimated_jmd = 1532944`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Mini (14 wall / 36 total)', cassette_count = 36, estimated_jmd = 828743
     WHERE id = 'JH-19B' AND estimated_jmd = 830578`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Front Pavilion (15 pcs · 5 Bays)', cassette_count = 15, estimated_jmd = 407932
     WHERE id = 'JH-204' AND estimated_jmd IN (412032, 404042)`,
  );
  await db.run(
    `UPDATE messages SET body = 'Good morning Mark — your 32 lower wall cassettes, 32 clerestories, and 36 roof cassettes passed Bay 02 groove tolerance check (0.502 in). Ready for edge-bolt prep tomorrow.'
     WHERE id = 'msg-1' AND body LIKE '%38 wall cassettes%'`,
  );
}
