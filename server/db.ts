import crypto from 'node:crypto';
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
  transaction<T>(fn: (tx: SqlAdapter) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Acquires a transaction-scoped PostgreSQL advisory lock inside `tx`.
 * Safe no-op on SQLite (which serializes write transactions automatically).
 */
export async function acquireAdvisoryLock(tx: SqlAdapter, lockKey: number): Promise<void> {
  if (tx.dialect === 'postgres') {
    await tx.get('SELECT pg_advisory_xact_lock(?)', [Math.trunc(lockKey)]);
  }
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
  const envSsl = process.env.DATABASE_SSL?.trim().toLowerCase();
  if (envSsl === 'false' || envSsl === '0' || envSsl === 'disable') {
    return false;
  }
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
    async transaction<T>(fn: (tx: SqlAdapter) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      const txAdapter: SqlAdapter = {
        dialect: 'postgres',
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<R[]> {
          const res = await client.query(convertPlaceholdersToPg(sql), params);
          return res.rows as R[];
        },
        async get<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<R | null> {
          const res = await client.query(convertPlaceholdersToPg(sql), params);
          return (res.rows[0] as R | undefined) ?? null;
        },
        async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
          const res = await client.query(convertPlaceholdersToPg(sql), params);
          return { changes: res.rowCount ?? 0 };
        },
        async exec(sql: string): Promise<void> {
          await client.query(sql);
        },
        async transaction<R>(nested: (inner: SqlAdapter) => Promise<R>): Promise<R> {
          return nested(txAdapter);
        },
        async close(): Promise<void> {
          // Released by outer transaction scope
        },
      };
      try {
        await client.query('BEGIN');
        const result = await fn(txAdapter);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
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
    async transaction<T>(fn: (tx: SqlAdapter) => Promise<T>): Promise<T> {
      // Queue nested/concurrent async work safely inside one SQLite IMMEDIATE transaction
      sqlite.exec('BEGIN IMMEDIATE');
      const txAdapter: SqlAdapter = {
        dialect: 'sqlite',
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<R[]> {
          return sqlite.prepare(sql).all(...params) as R[];
        },
        async get<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<R | null> {
          const row = sqlite.prepare(sql).get(...params) as R | undefined;
          return row ?? null;
        },
        async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
          const info = sqlite.prepare(sql).run(...params);
          return { changes: info.changes };
        },
        async exec(sql: string): Promise<void> {
          sqlite.exec(sql);
        },
        async transaction<R>(nested: (inner: SqlAdapter) => Promise<R>): Promise<R> {
          return nested(txAdapter);
        },
        async close(): Promise<void> {
          // Managed by outer adapter
        },
      };
      try {
        const result = await fn(txAdapter);
        sqlite.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // Ignore rollback errors if connection already reset
        }
        throw err;
      }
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
      status TEXT NOT NULL DEFAULT 'Pending Review',
      user_id INTEGER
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
      price_source TEXT NOT NULL DEFAULT 'estimated',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_projects (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      preset_id TEXT NOT NULL,
      spec_system TEXT NOT NULL,
      config_json TEXT NOT NULL,
      metrics_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Draft',
      notes TEXT NOT NULL DEFAULT '',
      share_token TEXT NOT NULL UNIQUE,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id ${idCol},
      actor_user_id INTEGER,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL DEFAULT '',
      detail_json TEXT NOT NULL DEFAULT '{}',
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rate_limits (
      key_hash TEXT NOT NULL,
      bucket TEXT NOT NULL,
      window_start BIGINT NOT NULL,
      count INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (key_hash, bucket, window_start)
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      user_id INTEGER,
      client_name TEXT NOT NULL,
      email TEXT NOT NULL,
      parish TEXT NOT NULL,
      preset_id TEXT NOT NULL,
      model_name TEXT NOT NULL,
      cassette_count INTEGER NOT NULL,
      config_json TEXT NOT NULL,
      bom_json TEXT NOT NULL,
      milestones_json TEXT NOT NULL,
      currency_code TEXT NOT NULL DEFAULT 'JMD',
      subtotal_jmd INTEGER NOT NULL,
      customization_jmd INTEGER NOT NULL DEFAULT 0,
      allowances_jmd INTEGER NOT NULL DEFAULT 0,
      tax_jmd INTEGER NOT NULL DEFAULT 0,
      grand_total_jmd INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Estimated — Pending Review',
      valid_until TEXT NOT NULL,
      terms_text TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      staff_notes TEXT NOT NULL DEFAULT '',
      approved_by TEXT,
      approved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      quotation_id TEXT,
      user_id INTEGER,
      client_name TEXT NOT NULL,
      email TEXT NOT NULL,
      parish TEXT NOT NULL,
      preset_id TEXT NOT NULL,
      model_name TEXT NOT NULL,
      cassette_count INTEGER NOT NULL,
      production_window TEXT NOT NULL,
      deposit_pct INTEGER NOT NULL DEFAULT 10,
      deposit_jmd INTEGER NOT NULL,
      grand_total_jmd INTEGER NOT NULL,
      config_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Reserved — Deposit Pending',
      cancellation_policy TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mill_qc_records (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      batch_id TEXT NOT NULL DEFAULT '',
      checkpoint TEXT NOT NULL,
      measured_value TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Passed',
      inspector_name TEXT NOT NULL,
      inspector_email TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      inspected_at TEXT NOT NULL
    );
  `);

  // Safe idempotent column migrations for existing databases
  if (db.dialect === 'postgres') {
    await db.exec('ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id INTEGER');
    await db.exec(
      "ALTER TABLE jamaica_material_costs ADD COLUMN IF NOT EXISTS price_source TEXT NOT NULL DEFAULT 'estimated'",
    );
  } else {
    try {
      await db.exec('ALTER TABLE orders ADD COLUMN user_id INTEGER');
    } catch {
      // Column already exists
    }
    try {
      await db.exec(
        "ALTER TABLE jamaica_material_costs ADD COLUMN price_source TEXT NOT NULL DEFAULT 'estimated'",
      );
    } catch {
      // Column already exists
    }
  }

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
        'Residence 9×6 · 9×6 Bays (50×90 Locked Timber)',
        96,
        2125003,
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
        'Pavilion 6×4 · 6×4 Bays (50×90 Locked Timber)',
        58,
        1306119,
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
        'Residence 9×6 (96 pcs · 9×6 Bays)',
        'JH-8842',
        'Mark Harrison',
        'St Andrew',
        'bay-01',
        96,
        2125003,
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
        'Pavilion 6×4 (58 pcs · 6×4 Bays)',
        'JH-8839',
        'Devon Campbell',
        'Portland',
        'bay-02',
        58,
        1306119,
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
        'Studio 4×3 (36 pcs · 4×3 Bays)',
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
        'Veranda 5×0 (15 pcs · 5×0 Bays)',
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
        'Good morning Mark — your 30 lower wall cassettes, 30 clerestories, and 36 roof cassettes passed Bay 02 groove tolerance check (0.502 in). Ready for edge-bolt prep tomorrow.',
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
    `UPDATE orders SET summary_title = 'Residence 9×6 · 9×6 Bays (50×90 Locked Timber)', cassette_count = 96, total_jmd = 2125003
     WHERE id = 'JH-8842' AND (total_jmd IN (2658660, 2193257, 2197147) OR summary_title LIKE 'Base%')`,
  );
  await db.run(
    `UPDATE orders SET summary_title = 'Pavilion 6×4 · 6×4 Bays (50×90 Locked Timber)', cassette_count = 58, total_jmd = 1306119
     WHERE id = 'JH-8839' AND (total_jmd IN (1532944, 1467597) OR summary_title LIKE 'Hall%')`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Residence 9×6 (96 pcs · 9×6 Bays)', cassette_count = 96, estimated_jmd = 2125003
     WHERE id = 'JH-04A' AND (estimated_jmd IN (2658660, 2193257, 2197147) OR title LIKE 'Base%')`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Pavilion 6×4 (58 pcs · 6×4 Bays)', cassette_count = 58, estimated_jmd = 1306119
     WHERE id = 'JH-11C' AND (estimated_jmd IN (1532944, 1467597) OR title LIKE 'Hall%')`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Studio 4×3 (36 pcs · 4×3 Bays)', cassette_count = 36, estimated_jmd = 828743
     WHERE id = 'JH-19B' AND (estimated_jmd = 830578 OR title LIKE 'Mini%')`,
  );
  await db.run(
    `UPDATE factory_batches SET title = 'Veranda 5×0 (15 pcs · 5×0 Bays)', cassette_count = 15, estimated_jmd = 407932
     WHERE id = 'JH-204' AND (estimated_jmd IN (412032, 404042) OR title LIKE 'Front%')`,
  );
  await db.run(
    `UPDATE messages SET body = 'Good morning Mark — your 30 lower wall cassettes, 30 clerestories, and 36 roof cassettes passed Bay 02 groove tolerance check (0.502 in). Ready for edge-bolt prep tomorrow.'
     WHERE id = 'msg-1' AND (body LIKE '%38 wall cassettes%' OR body LIKE '%32 lower wall cassettes%')`,
  );
}

export interface AuditLogInput {
  actorUserId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  detail?: Record<string, unknown>;
  clientIp?: string;
}

export async function writeAuditLog(db: SqlAdapter, entry: AuditLogInput): Promise<void> {
  try {
    const ipHash = entry.clientIp
      ? crypto.createHash('sha256').update(entry.clientIp).digest('hex').slice(0, 16)
      : '';
    await db.run(
      `INSERT INTO audit_logs (
        actor_user_id, actor_email, actor_role, action, resource_type, resource_id, detail_json, ip_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.actorUserId ?? null,
        entry.actorEmail.slice(0, 160),
        entry.actorRole.slice(0, 32),
        entry.action.slice(0, 80),
        entry.resourceType.slice(0, 60),
        (entry.resourceId ?? '').slice(0, 80),
        JSON.stringify(entry.detail ?? {}).slice(0, 2000),
        ipHash,
        new Date().toISOString(),
      ],
    );
  } catch {
    // Audit log failures should never break primary business operations
  }
}

export interface DatabaseBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  dialect: SqlDialect;
  tables: {
    factory_settings: Record<string, unknown>[];
    orders: Record<string, unknown>[];
    factory_batches: Record<string, unknown>[];
    inventory_items: Record<string, unknown>[];
    messages: Record<string, unknown>[];
    jamaica_material_costs: Record<string, unknown>[];
    customer_projects: Record<string, unknown>[];
    quotations?: Record<string, unknown>[];
    reservations?: Record<string, unknown>[];
    mill_qc_records?: Record<string, unknown>[];
  };
  rowCounts: Record<string, number>;
  checksumSha256: string;
}

function computeBackupChecksum(tables: DatabaseBackupPayload['tables']): string {
  return crypto.createHash('sha256').update(JSON.stringify(tables)).digest('hex');
}

export async function exportDatabaseBackup(db: SqlAdapter): Promise<DatabaseBackupPayload> {
  const [
    factory_settings,
    orders,
    factory_batches,
    inventory_items,
    messages,
    jamaica_material_costs,
    customer_projects,
    quotations,
    reservations,
    mill_qc_records,
  ] = await Promise.all([
    db.query<Record<string, unknown>>('SELECT key, value FROM factory_settings ORDER BY key ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM orders ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM factory_batches ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM inventory_items ORDER BY id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM messages ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM jamaica_material_costs ORDER BY id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM customer_projects ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM quotations ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM reservations ORDER BY created_at ASC, id ASC'),
    db.query<Record<string, unknown>>('SELECT * FROM mill_qc_records ORDER BY inspected_at ASC, id ASC'),
  ]);

  // Exclude one-time setup secrets from exported backups
  const safeSettings = factory_settings.filter(
    (s) => !String(s.key ?? '').startsWith('one_time_setup_'),
  );

  const tables = {
    factory_settings: safeSettings,
    orders,
    factory_batches,
    inventory_items,
    messages,
    jamaica_material_costs,
    customer_projects,
    quotations,
    reservations,
    mill_qc_records,
  };

  const rowCounts: Record<string, number> = {
    factory_settings: safeSettings.length,
    orders: orders.length,
    factory_batches: factory_batches.length,
    inventory_items: inventory_items.length,
    messages: messages.length,
    jamaica_material_costs: jamaica_material_costs.length,
    customer_projects: customer_projects.length,
    quotations: quotations.length,
    reservations: reservations.length,
    mill_qc_records: mill_qc_records.length,
  };

  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    dialect: db.dialect,
    tables,
    rowCounts,
    checksumSha256: computeBackupChecksum(tables),
  };
}

export async function restoreDatabaseBackup(
  db: SqlAdapter,
  backup: DatabaseBackupPayload,
): Promise<{ restoredCounts: Record<string, number> }> {
  if (
    !backup ||
    (backup.schemaVersion !== 1 && backup.schemaVersion !== 2) ||
    !backup.tables ||
    typeof backup.tables !== 'object'
  ) {
    throw new Error('Invalid backup archive format or unsupported schema version.');
  }

  const expectedChecksum = computeBackupChecksum(backup.tables);
  if (backup.checksumSha256 !== expectedChecksum) {
    throw new Error('Backup integrity check failed: SHA-256 checksum mismatch.');
  }

  const {
    factory_settings = [],
    orders = [],
    factory_batches = [],
    inventory_items = [],
    messages = [],
    jamaica_material_costs = [],
    customer_projects = [],
    quotations = [],
    reservations = [],
    mill_qc_records = [],
  } = backup.tables;

  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM mill_qc_records');
    await tx.run('DELETE FROM reservations');
    await tx.run('DELETE FROM quotations');
    await tx.run('DELETE FROM messages');
    await tx.run('DELETE FROM factory_batches');
    await tx.run('DELETE FROM orders');
    await tx.run('DELETE FROM inventory_items');
    await tx.run('DELETE FROM jamaica_material_costs');
    await tx.run('DELETE FROM customer_projects');
    await tx.run("DELETE FROM factory_settings WHERE key NOT LIKE 'one_time_setup_%'");

    for (const s of factory_settings) {
      const k = String(s.key ?? '');
      if (!k || k.startsWith('one_time_setup_')) continue;
      await tx.run(
        `INSERT INTO factory_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [k, String(s.value ?? '')],
      );
    }

    for (const o of orders) {
      await tx.run(
        `INSERT INTO orders (
          id, created_at, client_name, email, parish, site_address, mode,
          summary_title, cassette_count, total_jmd, notes, stage,
          assembly_pct, invoice_paid_count, status, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(o.id),
          String(o.created_at),
          String(o.client_name),
          String(o.email),
          String(o.parish),
          String(o.site_address),
          String(o.mode),
          String(o.summary_title),
          Number(o.cassette_count),
          Number(o.total_jmd),
          String(o.notes ?? ''),
          String(o.stage ?? 'Deposit Settled'),
          Number(o.assembly_pct ?? 10),
          Number(o.invoice_paid_count ?? 0),
          String(o.status ?? 'Pending Review'),
          o.user_id != null ? Number(o.user_id) : null,
        ],
      );
    }

    for (const b of factory_batches) {
      await tx.run(
        `INSERT INTO factory_batches (
          id, title, project_ref, client_name, parish, bay, cassette_count,
          estimated_jmd, progress_pct, status, shift, start_hour, end_hour, carrier, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(b.id),
          String(b.title),
          String(b.project_ref),
          String(b.client_name),
          String(b.parish),
          String(b.bay),
          Number(b.cassette_count),
          Number(b.estimated_jmd),
          Number(b.progress_pct),
          String(b.status),
          String(b.shift),
          Number(b.start_hour),
          Number(b.end_hour),
          String(b.carrier),
          String(b.created_at),
        ],
      );
    }

    for (const i of inventory_items) {
      await tx.run(
        `INSERT INTO inventory_items (id, name, unit, on_hand_qty, required_qty, reorder_threshold, bay)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          String(i.id),
          String(i.name),
          String(i.unit),
          Number(i.on_hand_qty),
          Number(i.required_qty),
          Number(i.reorder_threshold),
          String(i.bay),
        ],
      );
    }

    for (const m of messages) {
      await tx.run(
        `INSERT INTO messages (id, order_id, sender, author, timestamp, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          String(m.id),
          String(m.order_id),
          String(m.sender),
          String(m.author),
          String(m.timestamp),
          String(m.body),
          String(m.created_at),
        ],
      );
    }

    for (const mat of jamaica_material_costs) {
      await tx.run(
        `INSERT INTO jamaica_material_costs (
          id, sku, name, category, cassette_usage, unit, qty_per_base_house,
          market_avg_jmd, current_purchase_jmd, current_overhead_jmd, current_supplier,
          best_supplier, best_supplier_parish, best_purchase_jmd, best_overhead_jmd,
          best_supplier_moq, lead_time_days, market_note, price_source, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(mat.id),
          String(mat.sku),
          String(mat.name),
          String(mat.category),
          String(mat.cassette_usage),
          String(mat.unit),
          Number(mat.qty_per_base_house),
          Number(mat.market_avg_jmd),
          Number(mat.current_purchase_jmd),
          Number(mat.current_overhead_jmd),
          String(mat.current_supplier),
          String(mat.best_supplier),
          String(mat.best_supplier_parish),
          Number(mat.best_purchase_jmd),
          Number(mat.best_overhead_jmd),
          String(mat.best_supplier_moq),
          Number(mat.lead_time_days),
          String(mat.market_note ?? ''),
          String(mat.price_source ?? 'estimated'),
          String(mat.updated_at),
        ],
      );
    }

    for (const p of customer_projects) {
      await tx.run(
        `INSERT INTO customer_projects (
          id, user_id, name, preset_id, spec_system, config_json, metrics_json,
          status, notes, share_token, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(p.id),
          Number(p.user_id),
          String(p.name),
          String(p.preset_id),
          String(p.spec_system),
          String(p.config_json),
          String(p.metrics_json),
          String(p.status ?? 'Draft'),
          String(p.notes ?? ''),
          String(p.share_token),
          Number(p.version ?? 1),
          String(p.created_at),
          String(p.updated_at),
        ],
      );
    }

    for (const q of quotations) {
      await tx.run(
        `INSERT INTO quotations (
          id, user_id, client_name, email, parish, preset_id, model_name, cassette_count,
          config_json, bom_json, milestones_json, currency_code,
          subtotal_jmd, customization_jmd, allowances_jmd, tax_jmd, grand_total_jmd,
          status, valid_until, terms_text, notes, staff_notes, approved_by, approved_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(q.id),
          q.user_id != null ? Number(q.user_id) : null,
          String(q.client_name),
          String(q.email),
          String(q.parish),
          String(q.preset_id),
          String(q.model_name),
          Number(q.cassette_count),
          String(q.config_json),
          String(q.bom_json),
          String(q.milestones_json),
          String(q.currency_code ?? 'JMD'),
          Number(q.subtotal_jmd),
          Number(q.customization_jmd ?? 0),
          Number(q.allowances_jmd ?? 0),
          Number(q.tax_jmd ?? 0),
          Number(q.grand_total_jmd),
          String(q.status ?? 'Estimated — Pending Review'),
          String(q.valid_until),
          String(q.terms_text ?? ''),
          String(q.notes ?? ''),
          String(q.staff_notes ?? ''),
          q.approved_by != null ? String(q.approved_by) : null,
          q.approved_at != null ? String(q.approved_at) : null,
          String(q.created_at),
          String(q.updated_at),
        ],
      );
    }

    for (const r of reservations) {
      await tx.run(
        `INSERT INTO reservations (
          id, quotation_id, user_id, client_name, email, parish, preset_id, model_name,
          cassette_count, production_window, deposit_pct, deposit_jmd, grand_total_jmd,
          config_json, status, cancellation_policy, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(r.id),
          r.quotation_id != null ? String(r.quotation_id) : null,
          r.user_id != null ? Number(r.user_id) : null,
          String(r.client_name),
          String(r.email),
          String(r.parish),
          String(r.preset_id),
          String(r.model_name),
          Number(r.cassette_count),
          String(r.production_window),
          Number(r.deposit_pct ?? 10),
          Number(r.deposit_jmd),
          Number(r.grand_total_jmd),
          String(r.config_json),
          String(r.status ?? 'Reserved — Deposit Pending'),
          String(r.cancellation_policy ?? ''),
          String(r.notes ?? ''),
          String(r.created_at),
          String(r.updated_at),
        ],
      );
    }

    for (const qc of mill_qc_records) {
      await tx.run(
        `INSERT INTO mill_qc_records (
          id, order_id, batch_id, checkpoint, measured_value, status,
          inspector_name, inspector_email, notes, inspected_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(qc.id),
          String(qc.order_id),
          String(qc.batch_id ?? ''),
          String(qc.checkpoint),
          String(qc.measured_value ?? ''),
          String(qc.status ?? 'Passed'),
          String(qc.inspector_name),
          String(qc.inspector_email),
          String(qc.notes ?? ''),
          String(qc.inspected_at),
        ],
      );
    }
  });

  return {
    restoredCounts: {
      factory_settings: factory_settings.length,
      orders: orders.length,
      factory_batches: factory_batches.length,
      inventory_items: inventory_items.length,
      messages: messages.length,
      jamaica_material_costs: jamaica_material_costs.length,
      customer_projects: customer_projects.length,
      quotations: quotations.length,
      reservations: reservations.length,
      mill_qc_records: mill_qc_records.length,
    },
  };
}
