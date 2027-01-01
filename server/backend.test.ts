import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  generateOneTimeSetupCode,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  verifyPassword,
} from './auth';
import {
  autoProvisionFromEnv,
  burnOneTimeSetupCredential,
  convertPlaceholdersToPg,
  ensureOneTimeSetupCredential,
  getOneTimeSetupRecord,
  getSiteSettings,
  getSqlAdapter,
  initDatabaseSchema,
  saveSiteSettings,
} from './db';
import { sendTransactionalEmail, validateSiteAttachments } from './mailer';
import { checkDbRateLimit, hashRateLimitKey } from './rateLimit';
import { createApp } from '../server';
import { createInitialConfig } from '../src/lib/cassetteMath';
import {
  DEFAULT_SITE_SETTINGS,
  ensureAppNameBolt,
  formatMoney,
  sanitizeSiteSettings,
} from '../src/lib/siteSettings';

test('scrypt password hashing verifies valid passwords and rejects wrong ones', () => {
  const hash = hashPassword('KingstonMill2026!');
  assert.equal(verifyPassword('KingstonMill2026!', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('KingstonMill2026!', 'malformed'), false);
});

test('session token hashing produces deterministic SHA-256 hex digest and validates emails', () => {
  const token = generateSessionToken();
  assert.equal(token.length, 64);
  assert.equal(hashSessionToken(token), hashSessionToken(token));
  assert.equal(isValidEmail('Delgado.Dixon@gmail.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('SQL placeholder conversion converts ? to $1..$n for Render PostgreSQL compatibility', () => {
  const pgSql = convertPlaceholdersToPg(
    'SELECT * FROM orders WHERE UPPER(id) = ? AND LOWER(email) = ?',
  );
  assert.equal(pgSql, 'SELECT * FROM orders WHERE UPPER(id) = $1 AND LOWER(email) = $2');
});

test('SQL schema initialization seeds orders, batches, and inventory cleanly', async () => {
  const tmpFile = path.join(os.tmpdir(), `jackshill-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db);
    const orders = await db.query<{ id: string }>('SELECT id FROM orders ORDER BY id ASC');
    const batches = await db.query<{ id: string }>('SELECT id FROM factory_batches');
    const inv = await db.query<{ id: string }>('SELECT id FROM inventory_items');
    assert.ok(orders.length >= 2);
    assert.ok(batches.length >= 4);
    assert.ok(inv.length >= 5);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('sanitizeSiteSettings enforces trailing ⚡ globally, clamps invalid values, and formats currencies', () => {
  assert.equal(DEFAULT_SITE_SETTINGS.brandName, 'Modular Timber Studio ⚡');
  assert.equal(
    DEFAULT_SITE_SETTINGS.studioName,
    'Jack’s Hill — Neueklasse Modular Cassette Studio ⚡',
  );
  assert.equal(ensureAppNameBolt('Modular Timber Studio ⚡⚡'), 'Modular Timber Studio ⚡');

  const cleaned = sanitizeSiteSettings({
    brandName: '  Blue Ridge Homes  ',
    studioName: 'Timber Cassette Works',
    orderPrefix: 'br-99!!',
    currencySymbol: '$',
    currencyCode: 'usd',
    taxRatePct: 99,
    piecePrices: { SO: 450, GL: -20, LV: 600, DR: 900, SV: 500, UP: 220, FL: 440, RF: 390 },
  });
  assert.equal(cleaned.brandName, 'Blue Ridge Homes ⚡');
  assert.equal(cleaned.studioName, 'Jack’s Hill — Neueklasse Modular Cassette Studio ⚡');
  assert.equal(cleaned.orderPrefix, 'BR99');
  assert.equal(cleaned.currencyCode, 'USD');
  assert.equal(cleaned.taxRatePct, 50);
  assert.equal(cleaned.piecePrices.SO, 450);
  assert.equal(cleaned.piecePrices.GL, 50935);
  assert.equal(formatMoney(12500, cleaned), '$12,500');
});

test('autoProvisionFromEnv initializes brand, pricing currency, clean yard, and admin user automatically', async () => {
  const tmpFile = path.join(os.tmpdir(), `modular-env-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const orders = await db.query<{ id: string }>('SELECT id FROM orders');
    assert.equal(orders.length, 0);

    const provisioned = await autoProvisionFromEnv(db, {
      BRAND_NAME: 'North Coast Modular',
      STUDIO_NAME: 'North Coast Works',
      MILL_NAME: 'Montego Mill 01',
      CURRENCY_SYMBOL: 'US$',
      CURRENCY_CODE: 'USD',
      TAX_RATE_PCT: '10',
      ORDER_PREFIX: 'NCM',
      ADMIN_NAME: 'Alex Morgan',
      ADMIN_EMAIL: 'alex@northcoast.example',
      ADMIN_PASSCODE: 'StrongPass2026!',
    });

    assert.equal(provisioned.brandName, 'North Coast Modular ⚡');
    assert.equal(provisioned.studioName, 'North Coast Works ⚡');
    assert.equal(provisioned.currencySymbol, 'US$');
    assert.equal(provisioned.taxRatePct, 10);
    assert.equal(provisioned.orderPrefix, 'NCM');
    assert.equal(provisioned.setupCompleted, true);

    const persisted = await getSiteSettings(db);
    assert.equal(persisted.brandName, 'North Coast Modular ⚡');

    const admins = await db.query<{ email: string; role: string }>(
      "SELECT email, role FROM users WHERE role = 'admin'",
    );
    assert.equal(admins.length, 1);
    assert.equal(admins[0].email, 'alex@northcoast.example');

    const updated = await saveSiteSettings(db, { brandName: 'Updated Ridge Co.' });
    assert.equal(updated.brandName, 'Updated Ridge Co. ⚡');
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('one-time setup login generates cryptographic code, verifies once, and permanently burns after setup', async () => {
  const code = generateOneTimeSetupCode();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

  const tmpFile = path.join(os.tmpdir(), `onetime-setup-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const boot = await ensureOneTimeSetupCredential(db, { NODE_ENV: 'production' });
    assert.equal(boot.available, true);
    assert.equal(boot.email, 'setup@initial.local');
    assert.ok(boot.generatedCode && boot.generatedCode.length === 14);

    const rec = await getOneTimeSetupRecord(db);
    assert.equal(rec.available, true);
    assert.equal(rec.used, false);
    assert.ok(rec.codeHash);
    assert.equal(verifyPassword(boot.generatedCode, rec.codeHash!), true);
    assert.equal(verifyPassword('WRONG-CODE-0000', rec.codeHash!), false);

    // Burn permanently
    await burnOneTimeSetupCredential(db);
    const afterBurn = await getOneTimeSetupRecord(db);
    assert.equal(afterBurn.available, false);
    assert.equal(afterBurn.used, true);
    assert.equal(afterBurn.codeHash, null);

    // Re-running ensureOneTimeSetupCredential after burn never re-enables it
    const bootAgain = await ensureOneTimeSetupCredential(db, { NODE_ENV: 'production' });
    assert.equal(bootAgain.available, false);
    assert.equal(bootAgain.generatedCode, null);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('one-time setup credential honors SETUP_EMAIL and SETUP_PASSCODE environment overrides', async () => {
  const tmpFile = path.join(os.tmpdir(), `onetime-env-setup-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const boot = await ensureOneTimeSetupCredential(db, {
      NODE_ENV: 'production',
      SETUP_EMAIL: 'bootstrap@ridgeworks.example',
      SETUP_PASSCODE: 'OneTimeBoot2026!',
    });
    assert.equal(boot.available, true);
    assert.equal(boot.email, 'bootstrap@ridgeworks.example');
    assert.equal(boot.generatedCode, null); // env passcode is never echoed back

    const rec = await getOneTimeSetupRecord(db);
    assert.equal(rec.available, true);
    assert.equal(verifyPassword('OneTimeBoot2026!', rec.codeHash!), true);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('validateSiteAttachments accepts JPEG/PNG/WebP data URLs and blocks SVG or excessive files', () => {
  const validJpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64');
  const accepted = validateSiteAttachments([
    { fileName: 'hillside-pad.jpg', dataUrl: validJpeg },
  ]);
  assert.equal(accepted.error, undefined);
  assert.equal(accepted.valid.length, 1);
  assert.equal(accepted.valid[0].mimeType, 'image/jpeg');

  const blockedSvg = validateSiteAttachments([
    { fileName: 'xss.svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
  ]);
  assert.ok(blockedSvg.error && /JPG, PNG, or WebP/i.test(blockedSvg.error));

  const blockedCount = validateSiteAttachments([
    { fileName: '1.jpg', dataUrl: validJpeg },
    { fileName: '2.jpg', dataUrl: validJpeg },
    { fileName: '3.jpg', dataUrl: validJpeg },
    { fileName: '4.jpg', dataUrl: validJpeg },
  ]);
  assert.ok(blockedCount.error && /up to 3/i.test(blockedCount.error));
});

test('sendTransactionalEmail logs queued-local entries into SQL email_outbox when no API key is set', async () => {
  const tmpFile = path.join(os.tmpdir(), `mailer-outbox-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  const prevKey = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const entry = await sendTransactionalEmail(db, {
      to: 'client@jackshill.example',
      subject: 'Requisition JH-9001 Confirmed',
      textBody: 'Your modular timber requisition has been logged in the yard queue.',
      safePreview: 'Order JH-9001 logged in mill queue.',
      template: 'order-confirmation',
    });
    assert.equal(entry.status, 'queued-local');
    assert.equal(entry.recipient, 'client@jackshill.example');

    const rows = await db.query<{ id: string; status: string; template: string }>(
      'SELECT id, status, template FROM email_outbox',
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, 'queued-local');
    assert.equal(rows[0].template, 'order-confirmation');
  } finally {
    if (prevKey) process.env.RESEND_API_KEY = prevKey;
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('initDatabaseSchema seeds all 15 Jamaican market materials and supports parameterized updates', async () => {
  const tmpFile = path.join(os.tmpdir(), `jm-materials-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const rows = await db.query<{
      id: string;
      market_avg_jmd: number;
      current_purchase_jmd: number;
      best_purchase_jmd: number;
    }>('SELECT id, market_avg_jmd, current_purchase_jmd, best_purchase_jmd FROM jamaica_material_costs');
    assert.equal(rows.length, 15);
    assert.ok(rows.every((r) => r.market_avg_jmd > 0 && r.best_purchase_jmd <= r.current_purchase_jmd));

    await db.run('UPDATE jamaica_material_costs SET current_purchase_jmd = ? WHERE id = ?', [
      2250,
      'jm-lumber-2x4',
    ]);
    const updated = await db.get<{ current_purchase_jmd: number }>(
      'SELECT current_purchase_jmd FROM jamaica_material_costs WHERE id = ?',
      ['jm-lumber-2x4'],
    );
    assert.equal(updated?.current_purchase_jmd, 2250);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('checkDbRateLimit enforces atomic fixed window, stores SHA-256 hash, and resets on next window', async () => {
  const tmpFile = path.join(os.tmpdir(), `ratelimit-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const baseTime = 1_700_000_000_000;
    const clientIp = '203.0.113.42';

    const r1 = await checkDbRateLimit(db, {
      bucket: 'login',
      clientKey: clientIp,
      maxRequests: 2,
      windowMs: 60_000,
      nowMs: baseTime,
    });
    const r2 = await checkDbRateLimit(db, {
      bucket: 'login',
      clientKey: clientIp,
      maxRequests: 2,
      windowMs: 60_000,
      nowMs: baseTime + 1000,
    });
    const r3 = await checkDbRateLimit(db, {
      bucket: 'login',
      clientKey: clientIp,
      maxRequests: 2,
      windowMs: 60_000,
      nowMs: baseTime + 2000,
    });

    assert.equal(r1.allowed, true);
    assert.equal(r1.count, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.count, 2);
    assert.equal(r3.allowed, false);
    assert.equal(r3.count, 3);
    assert.ok(r3.retryAfterSec > 0);

    // Ensure raw IP is never stored
    const rows = await db.query<{ key_hash: string }>('SELECT key_hash FROM rate_limits');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].key_hash, hashRateLimitKey(`login:${clientIp}`));
    assert.equal(rows[0].key_hash.includes(clientIp), false);

    // Next window allows again
    const nextWindow = await checkDbRateLimit(db, {
      bucket: 'login',
      clientKey: clientIp,
      maxRequests: 2,
      windowMs: 60_000,
      nowMs: baseTime + 60_000,
    });
    assert.equal(nextWindow.allowed, true);
    assert.equal(nextWindow.count, 1);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('db.transaction rolls back multi-step writes when an error is thrown', async () => {
  const tmpFile = path.join(os.tmpdir(), `tx-rollback-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: false });
    const before = await db.get<{ current_purchase_jmd: number }>(
      'SELECT current_purchase_jmd FROM jamaica_material_costs WHERE id = ?',
      ['jm-lumber-2x4'],
    );
    assert.ok(before);

    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.run('UPDATE jamaica_material_costs SET current_purchase_jmd = ? WHERE id = ?', [
          99999,
          'jm-lumber-2x4',
        ]);
        throw new Error('simulated failure');
      }),
      /simulated failure/,
    );

    const after = await db.get<{ current_purchase_jmd: number }>(
      'SELECT current_purchase_jmd FROM jamaica_material_costs WHERE id = ?',
      ['jm-lumber-2x4'],
    );
    assert.equal(after?.current_purchase_jmd, before!.current_purchase_jmd);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('seeded orders align with canonical Base 9x6 (96 pcs, J$2,125,003) and Hall 6x4 (58 pcs, J$1,306,119)', async () => {
  const tmpFile = path.join(os.tmpdir(), `seed-specs-test-${Date.now()}.sqlite`);
  const db = getSqlAdapter(tmpFile);
  try {
    await initDatabaseSchema(db, { seedSampleData: true });
    const orders = await db.query<{
      summary_title: string;
      cassette_count: number;
      total_jmd: number;
    }>('SELECT summary_title, cassette_count, total_jmd FROM orders');

    const baseOrder = orders.find((o) => /9×6|9x6/.test(o.summary_title));
    const hallOrder = orders.find((o) => /6×4|6x4/.test(o.summary_title));
    assert.ok(baseOrder, 'Expected seeded Base 9x6 order');
    assert.equal(baseOrder!.cassette_count, 96);
    assert.equal(baseOrder!.total_jmd, 2125003);

    assert.ok(hallOrder, 'Expected seeded Hall 6x4 order');
    assert.equal(hallOrder!.cassette_count, 58);
    assert.equal(hallOrder!.total_jmd, 1306119);
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('HTTP integration: auth gate, anti-tamper server pricing, one-piece validation, and login rate limiting', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevRateFlag = process.env.ENFORCE_RATE_LIMIT_IN_TEST;
  process.env.NODE_ENV = 'test';
  process.env.ENFORCE_RATE_LIMIT_IN_TEST = 'true';

  const tmpFile = path.join(os.tmpdir(), `http-int-test-${Date.now()}.sqlite`);
  const { app, db, closeFrontend } = await createApp(tmpFile);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health endpoint
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    // 2. Staff endpoint rejects unauthenticated requests
    const staffRes = await fetch(`${baseUrl}/api/staff/factory`);
    assert.equal(staffRes.status, 401);

    // 3. Pricing bypass attempt (missing config payload) is rejected with 400
    const missingCfgRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: 'Test Client',
        email: 'test@example.com',
        parish: 'St Andrew',
        mode: 'house',
        summaryTitle: 'Fake Free House',
        cassetteCount: 96,
        totalJmd: 1,
        notes: 'bypass attempt',
      }),
    });
    assert.equal(missingCfgRes.status, 400);

    // 4. Invalid One Piece payload with upperRow=true is rejected with 400
    const badOnePiece = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: 'Test Client',
        email: 'test@example.com',
        parish: 'St Andrew',
        mode: 'house',
        summaryTitle: 'Bad One Piece',
        cassetteCount: 1,
        totalJmd: 24355,
        notes: 'invalid',
        config: {
          ...createInitialConfig('one-piece', 'locked-timber'),
          upperRow: true,
        },
      }),
    });
    assert.equal(badOnePiece.status, 400);

    // 5. Tampered Base 9x6 order price (client sends J$1) is recomputed server-side to J$2,125,003 & 96 pcs
    const tamperRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: 'Honest Buyer',
        email: 'buyer@example.com',
        parish: 'St Andrew',
        mode: 'house',
        summaryTitle: 'Tampered Base',
        cassetteCount: 1,
        totalJmd: 1,
        notes: 'price tamper test',
        config: createInitialConfig('base', 'locked-timber'),
      }),
    });
    assert.equal(tamperRes.status, 201);
    const created = (await tamperRes.json()) as {
      orderId: string;
      cassetteCount: number;
      totalJmd: number;
    };
    assert.equal(created.cassetteCount, 96);
    assert.equal(created.totalJmd, 2125003);
    assert.ok(!/^\d+$/.test(created.orderId), 'Order ID must be opaque, not sequential integer');

    // 6. Verify customer lookup matches authoritative server-computed order
    const lookupRes = await fetch(`${baseUrl}/api/orders/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: created.orderId, email: 'buyer@example.com' }),
    });
    assert.equal(lookupRes.status, 200);
    const looked = (await lookupRes.json()) as { order: { cassetteCount: number; totalJmd: number } };
    assert.equal(looked.order.cassetteCount, 96);
    assert.equal(looked.order.totalJmd, 2125003);

    // 7. Reject malicious SVG site attachment
    const badSvgOrder = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: 'Honest Buyer',
        email: 'buyer@example.com',
        parish: 'St Andrew',
        mode: 'house',
        summaryTitle: 'SVG test',
        cassetteCount: 96,
        totalJmd: 2125003,
        notes: 'svg',
        config: createInitialConfig('base', 'locked-timber'),
        siteAttachments: [
          { fileName: 'evil.svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
        ],
      }),
    });
    assert.equal(badSvgOrder.status, 400);

    // 8. Forged/expired Bearer token returns 401 on protected endpoint
    const forgedAuthRes = await fetch(`${baseUrl}/api/staff/factory`, {
      headers: { Authorization: 'Bearer ' + 'f'.repeat(64) },
    });
    assert.equal(forgedAuthRes.status, 401);

    // 9. Verify DB-backed login rate limit returns 429 past 20 attempts
    let lastStatus = 0;
    for (let i = 0; i < 22; i += 1) {
      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com', passcode: 'wrongpass' }),
      });
      lastStatus = loginRes.status;
      if (lastStatus === 429) break;
    }
    assert.equal(lastStatus, 429);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (closeFrontend) await closeFrontend();
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevRateFlag === undefined) delete process.env.ENFORCE_RATE_LIMIT_IN_TEST;
    else process.env.ENFORCE_RATE_LIMIT_IN_TEST = prevRateFlag;
  }
});

test('customer auth (HttpOnly cookies), SQL saved projects CRUD, cross-user isolation, audit logs, health, and verified backup/restore', async () => {
  const tmpFile = path.join(os.tmpdir(), `mcs-projects-backup-${Date.now()}.sqlite`);
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAdminPass = process.env.ADMIN_PASSCODE;
  const prevAdminEmail = process.env.ADMIN_EMAIL;
  process.env.NODE_ENV = 'test';
  process.env.ADMIN_PASSCODE = 'AdminTestPass#2027';
  process.env.ADMIN_EMAIL = 'director@buchtwerke.test';

  const { app, db, closeFrontend } = await createApp(tmpFile);
  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Live SQL health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { ok: boolean; dbConnected: boolean; dialect: string };
    assert.equal(health.ok, true);
    assert.equal(health.dbConnected, true);
    assert.equal(health.dialect, 'sqlite');

    // 2. Register Customer A and confirm HttpOnly session cookie is issued
    const regA = await fetch(`${baseUrl}/api/customer/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Alice Ridge',
        email: 'alice@ridge.test',
        password: 'AlicePassword#2027',
      }),
    });
    assert.equal(regA.status, 201);
    const setCookieA = regA.headers.get('set-cookie') ?? '';
    assert.match(setCookieA, /mcs_customer_session=/);
    assert.match(setCookieA, /HttpOnly/i);
    const cookieHeaderA = setCookieA.split(';')[0];

    // 3. Verify cookie-only authentication works without Bearer header
    const meA = await fetch(`${baseUrl}/api/customer/me`, {
      headers: { Cookie: cookieHeaderA },
    });
    assert.equal(meA.status, 200);
    const meDataA = (await meA.json()) as { user: { email: string; role: string } | null };
    assert.equal(meDataA.user?.email, 'alice@ridge.test');
    assert.equal(meDataA.user?.role, 'customer');

    // 4. Customer A cannot access staff or admin endpoints
    const forbiddenStaff = await fetch(`${baseUrl}/api/staff/factory`, {
      headers: { Cookie: cookieHeaderA },
    });
    assert.equal(forbiddenStaff.status, 401);
    const forbiddenBackup = await fetch(`${baseUrl}/api/admin/backup`, {
      headers: { Cookie: cookieHeaderA },
    });
    assert.equal(forbiddenBackup.status, 403);

    // 5. Customer A saves a Mini (4x3) project -> server confirms rotation enabled & canonical 36 cassettes
    const createProjRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: cookieHeaderA,
      },
      body: JSON.stringify({
        name: 'Irish Town Mini Cabin',
        notes: 'Overlooking Kingston harbour',
        config: createInitialConfig('mini', 'locked-timber'),
      }),
    });
    assert.equal(createProjRes.status, 201);
    const createdProj = (await createProjRes.json()) as {
      project: {
        id: string;
        name: string;
        version: number;
        shareToken: string;
        metrics: { totalCassettes: number; allowRotation: boolean };
      };
    };
    assert.equal(createdProj.project.version, 1);
    assert.equal(createdProj.project.metrics.totalCassettes, 36);
    assert.equal(createdProj.project.metrics.allowRotation, true);

    // 6. Update project bumps version to v2
    const updateProjRes = await fetch(`${baseUrl}/api/projects/${createdProj.project.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: cookieHeaderA,
      },
      body: JSON.stringify({
        name: 'Irish Town Mini Cabin Rev 2',
        config: createInitialConfig('base', 'locked-timber'),
      }),
    });
    assert.equal(updateProjRes.status, 200);
    const updatedProj = (await updateProjRes.json()) as {
      project: { version: number; metrics: { totalCassettes: number } };
    };
    assert.equal(updatedProj.project.version, 2);
    assert.equal(updatedProj.project.metrics.totalCassettes, 96);

    // 7. Public share token lookup returns read-only project spec
    const sharedRes = await fetch(`${baseUrl}/api/projects/shared/${createdProj.project.shareToken}`);
    assert.equal(sharedRes.status, 200);
    const sharedData = (await sharedRes.json()) as { project: { name: string } };
    assert.equal(sharedData.project.name, 'Irish Town Mini Cabin Rev 2');

    // 8. Register Customer B and prove strict cross-user ownership isolation (IDOR protection)
    const regB = await fetch(`${baseUrl}/api/customer/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Bob Intruder',
        email: 'bob@other.test',
        password: 'BobPassword#2027',
      }),
    });
    assert.equal(regB.status, 201);
    const cookieHeaderB = (regB.headers.get('set-cookie') ?? '').split(';')[0];

    const idorGet = await fetch(`${baseUrl}/api/projects/${createdProj.project.id}`, {
      headers: { Cookie: cookieHeaderB },
    });
    assert.equal(idorGet.status, 404);

    const idorPut = await fetch(`${baseUrl}/api/projects/${createdProj.project.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: cookieHeaderB,
      },
      body: JSON.stringify({ name: 'Hijacked Name' }),
    });
    assert.equal(idorPut.status, 404);

    const idorDel = await fetch(`${baseUrl}/api/projects/${createdProj.project.id}`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'fetch', Cookie: cookieHeaderB },
    });
    assert.equal(idorDel.status, 404);

    // 9. Admin login -> check health-details, audit-logs, export backup, mutate DB, restore backup!
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'director@buchtwerke.test',
        password: 'AdminTestPass#2027',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminCookie = (adminLoginRes.headers.get('set-cookie') ?? '').split(';')[0];
    assert.match(adminCookie, /mcs_session=/);

    const healthDetailsRes = await fetch(`${baseUrl}/api/admin/health-details`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(healthDetailsRes.status, 200);
    const healthDetails = (await healthDetailsRes.json()) as {
      ok: boolean;
      counts: { projects: number; auditLogs: number };
    };
    assert.equal(healthDetails.ok, true);
    assert.equal(healthDetails.counts.projects, 1);
    assert.ok(healthDetails.counts.auditLogs >= 4);

    const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(auditRes.status, 200);
    const auditData = (await auditRes.json()) as { logs: { action: string }[] };
    assert.ok(auditData.logs.some((l) => l.action === 'project.create'));
    assert.ok(auditData.logs.some((l) => l.action === 'customer.register'));

    // Export verified JSON backup
    const backupRes = await fetch(`${baseUrl}/api/admin/backup`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(backupRes.status, 200);
    const backupJson = (await backupRes.json()) as {
      schemaVersion: number;
      checksumSha256: string;
      rowCounts: { customer_projects: number };
      tables: Record<string, unknown[]>;
    };
    assert.equal(backupJson.schemaVersion, 2);
    assert.equal(backupJson.rowCounts.customer_projects, 1);
    assert.equal(backupJson.checksumSha256.length, 64);

    // Tampered checksum MUST be rejected
    const badRestore = await fetch(`${baseUrl}/api/admin/restore`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        backup: { ...backupJson, checksumSha256: '0'.repeat(64) },
      }),
    });
    assert.equal(badRestore.status, 400);

    // Delete Customer A's project, confirm 0 projects, then restore backup and confirm project returns!
    const delProjA = await fetch(`${baseUrl}/api/projects/${createdProj.project.id}`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'fetch', Cookie: cookieHeaderA },
    });
    assert.equal(delProjA.status, 200);

    const emptyListA = await fetch(`${baseUrl}/api/projects`, {
      headers: { Cookie: cookieHeaderA },
    });
    const emptyListData = (await emptyListA.json()) as { projects: unknown[] };
    assert.equal(emptyListData.projects.length, 0);

    const restoreRes = await fetch(`${baseUrl}/api/admin/restore`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: adminCookie,
      },
      body: JSON.stringify({ backup: backupJson }),
    });
    assert.equal(restoreRes.status, 200);

    const restoredListA = await fetch(`${baseUrl}/api/projects`, {
      headers: { Cookie: cookieHeaderA },
    });
    const restoredListData = (await restoredListA.json()) as {
      projects: { id: string; name: string }[];
    };
    assert.equal(restoredListData.projects.length, 1);
    assert.equal(restoredListData.projects[0].id, createdProj.project.id);
    assert.equal(restoredListData.projects[0].name, 'Irish Town Mini Cabin Rev 2');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (closeFrontend) await closeFrontend();
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevAdminPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevAdminPass;
    if (prevAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = prevAdminEmail;
  }
});

test('CSRF guard blocks forged cross-site cookie mutations, orders use authoritative model names, and customer sessions authenticate order messaging', async () => {
  const tmpFile = path.join(os.tmpdir(), `mcs-csrf-poc-${Date.now()}.sqlite`);
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';

  const { app, db, closeFrontend } = await createApp(tmpFile);
  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Register two customers
    const regOwner = await fetch(`${baseUrl}/api/customer/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Maya Campbell',
        email: 'maya@hillside.test',
        password: 'MayaStrongPass#2027',
      }),
    });
    assert.equal(regOwner.status, 201);
    const ownerCookie = (regOwner.headers.get('set-cookie') ?? '').split(';')[0];

    const regOther = await fetch(`${baseUrl}/api/customer/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Other User',
        email: 'other@hillside.test',
        password: 'OtherStrongPass#2027',
      }),
    });
    assert.equal(regOther.status, 201);
    const otherCookie = (regOther.headers.get('set-cookie') ?? '').split(';')[0];

    // PoC 1: Forged cross-site cookie-authenticated POST without X-Requested-With and wrong Origin MUST fail with 403
    const forgedCsrf = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerCookie,
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({
        name: 'Forged CSRF Project',
        config: createInitialConfig('mini', 'locked-timber'),
      }),
    });
    assert.equal(forgedCsrf.status, 403);

    // PoC 2: Same-origin cookie mutation succeeds cleanly
    const sameOriginProj = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerCookie,
        Origin: baseUrl,
      },
      body: JSON.stringify({
        name: 'Legit Same-Origin Project',
        config: createInitialConfig('mini', 'locked-timber'),
      }),
    });
    assert.equal(sameOriginProj.status, 201);

    // PoC 3: Order submission emits authoritative model names ("Residence 9×6", "Module 1×0") and recomputes server totals
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: ownerCookie,
      },
      body: JSON.stringify({
        mode: 'house',
        clientName: 'Maya Campbell',
        email: 'maya@hillside.test',
        phone: '+1 (876) 555-0199',
        parish: 'St Andrew',
        cassetteCount: 1, // Tampered low count -> server must override to 96
        totalJmd: 100, // Tampered low price -> server must override to 2,125,003
        config: createInitialConfig('base', 'locked-timber'),
      }),
    });
    assert.equal(orderRes.status, 201);
    const createdOrder = (await orderRes.json()) as {
      orderId: string;
      batchId: string;
      cassetteCount: number;
      totalJmd: number;
    };
    assert.ok(createdOrder.orderId);
    assert.equal(createdOrder.cassetteCount, 96);
    assert.equal(createdOrder.totalJmd, 2125003);

    // Verify persisted authoritative model summaryTitle via order lookup
    const lookupRes = await fetch(`${baseUrl}/api/orders/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: createdOrder.orderId,
        email: 'maya@hillside.test',
      }),
    });
    assert.equal(lookupRes.status, 200);
    const lookupData = (await lookupRes.json()) as {
      order: { summaryTitle: string; cassetteCount: number; totalJmd: number };
    };
    assert.match(lookupData.order.summaryTitle, /^Residence 9×6 · 9×6 Bays/);
    assert.equal(lookupData.order.cassetteCount, 96);
    assert.equal(lookupData.order.totalJmd, 2125003);

    // PoC 4: Authenticated customer session can post a message on their own order without resupplying email
    const ownerMsg = await fetch(`${baseUrl}/api/orders/${createdOrder.orderId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: ownerCookie,
      },
      body: JSON.stringify({
        body: 'Confirming site access is clear for next Monday.',
      }),
    });
    assert.equal(ownerMsg.status, 201);

    // PoC 5: Another signed-in customer cannot message Maya's order
    const otherMsg = await fetch(`${baseUrl}/api/orders/${createdOrder.orderId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: otherCookie,
      },
      body: JSON.stringify({
        body: 'Unauthorized message attempt',
      }),
    });
    assert.equal(otherMsg.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (closeFrontend) await closeFrontend();
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test('HTTP integration: formal quotations, slot reservations with overbooking/duplicate guard, mill QC, and site elevation bounds', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const tmpFile = path.join(os.tmpdir(), `commercial-int-test-${Date.now()}.sqlite`);
  const { app, db, closeFrontend } = await createApp(tmpFile);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // Provision an admin staff account for staff endpoints
    const staffEmail = 'ops.admin@buchtwerke.test';
    await db.run(
      `INSERT INTO users (email, password_hash, full_name, role, title, created_at)
       VALUES (?, ?, ?, 'admin', 'Mill Director', ?)`,
      [staffEmail, hashPassword('MillDirector2027!'), 'Ops Director', new Date().toISOString()],
    );
    const staffLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ email: staffEmail, password: 'MillDirector2027!' }),
    });
    assert.equal(staffLoginRes.status, 200);
    const staffCookie = (staffLoginRes.headers.get('set-cookie') || '').split(';')[0];

    // 1. Create formal quotation with customization -> verify authoritative server recalculation
    const cfg = createInitialConfig('base', 'locked-timber');
    cfg.customization = {
      exteriorFinish: 'shou-sugi-ban',
      roofFinish: 'matte-charcoal',
      interiorWallFinish: 'natural-birch',
      interiorFloorFinish: 'honed-concrete',
      upgrades: ['kitchen-galley'],
    };
    const quoteRes = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({
        clientName: 'Simone Grant',
        email: 'simone@ridge.jm',
        parish: 'St Andrew',
        currencyCode: 'JMD',
        config: cfg,
        notes: 'Confirm ridge setback clearance.',
      }),
    });
    assert.equal(quoteRes.status, 201);
    const quoteData = (await quoteRes.json()) as {
      quotation: { id: string; cassetteCount: number; customizationJmd: number; grandTotalJmd: number; status: string };
    };
    assert.match(quoteData.quotation.id, /^QT-/);
    assert.equal(quoteData.quotation.cassetteCount, 96);
    assert.ok(quoteData.quotation.customizationJmd > 285000);
    assert.equal(quoteData.quotation.grandTotalJmd, 2125003 + quoteData.quotation.customizationJmd);

    // Lookup quotation with matching email succeeds, mismatched email fails 403/404
    const lookupOk = await fetch(
      `${baseUrl}/api/quotations/lookup?id=${encodeURIComponent(quoteData.quotation.id)}&email=simone@ridge.jm`,
    );
    assert.equal(lookupOk.status, 200);
    const lookupBad = await fetch(
      `${baseUrl}/api/quotations/lookup?id=${encodeURIComponent(quoteData.quotation.id)}&email=wrong@ridge.jm`,
    );
    assert.ok(lookupBad.status === 403 || lookupBad.status === 404);

    // Staff approves formal quotation
    const approveRes = await fetch(
      `${baseUrl}/api/staff/quotations/${encodeURIComponent(quoteData.quotation.id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
          Cookie: staffCookie,
        },
        body: JSON.stringify({ status: 'Approved & Issued', staffNotes: 'Verified mill lumber stock.' }),
      },
    );
    assert.equal(approveRes.status, 200);
    const approvedQuote = (await approveRes.json()) as { quotation: { status: string } };
    assert.equal(approvedQuote.quotation.status, 'Approved & Issued');

    // 2. Check live slot availability -> reserve slot -> duplicate booking blocked with 409 -> cancel releases slot
    const availRes = await fetch(`${baseUrl}/api/reservations/availability`);
    assert.equal(availRes.status, 200);
    const avail = (await availRes.json()) as {
      slots: { windowId: string; remainingSlots: number; totalCapacity: number }[];
    };
    assert.ok(avail.slots.length >= 4);
    const targetWindow = avail.slots[0].windowId;
    const beforeRemaining = avail.slots[0].remainingSlots;

    const reserveRes = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({
        clientName: 'Simone Grant',
        email: 'simone@ridge.jm',
        parish: 'St Andrew',
        productionWindow: targetWindow,
        quotationId: quoteData.quotation.id,
        config: cfg,
      }),
    });
    assert.equal(reserveRes.status, 201);
    const reserved = (await reserveRes.json()) as {
      reservation: { id: string; productionWindow: string; depositPct: number; depositJmd: number };
    };
    assert.match(reserved.reservation.id, /^RES-/);
    assert.equal(reserved.reservation.depositPct, 10);

    // Duplicate booking for same email + window returns 409 Conflict
    const dupRes = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({
        clientName: 'Simone Grant',
        email: 'simone@ridge.jm',
        parish: 'St Andrew',
        productionWindow: targetWindow,
        config: cfg,
      }),
    });
    assert.equal(dupRes.status, 409);

    // Verify remaining slots decreased by 1
    const availAfter = (await (await fetch(`${baseUrl}/api/reservations/availability`)).json()) as {
      slots: { windowId: string; remainingSlots: number }[];
    };
    const slotAfter = availAfter.slots.find((s) => s.windowId === targetWindow);
    assert.equal(slotAfter?.remainingSlots, beforeRemaining - 1);

    // Staff cancels reservation -> slot capacity restored
    const cancelRes = await fetch(
      `${baseUrl}/api/staff/reservations/${encodeURIComponent(reserved.reservation.id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
          Cookie: staffCookie,
        },
        body: JSON.stringify({ status: 'Cancelled' }),
      },
    );
    assert.equal(cancelRes.status, 200);
    const availRestored = (await (await fetch(`${baseUrl}/api/reservations/availability`)).json()) as {
      slots: { windowId: string; remainingSlots: number }[];
    };
    assert.equal(
      availRestored.slots.find((s) => s.windowId === targetWindow)?.remainingSlots,
      beforeRemaining,
    );

    // 3. Mill QC record creation by staff + email-verified customer visibility
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({
        mode: 'house',
        clientName: 'Simone Grant',
        email: 'simone@ridge.jm',
        parish: 'St Andrew',
        config: createInitialConfig('mini', 'locked-timber'),
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderBody = (await orderRes.json()) as { orderId: string };

    const qcCreateRes = await fetch(`${baseUrl}/api/staff/qc-records`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        orderId: orderBody.orderId,
        checkpoint: 'CNC Dado Groove Tolerance',
        measuredValue: '0.502 in',
        status: 'Pass',
        notes: 'Verified across all 36 cassettes.',
      }),
    });
    assert.equal(qcCreateRes.status, 201);

    const qcCustomerOk = await fetch(
      `${baseUrl}/api/orders/${encodeURIComponent(orderBody.orderId)}/qc?email=simone@ridge.jm`,
    );
    assert.equal(qcCustomerOk.status, 200);
    const qcList = (await qcCustomerOk.json()) as { records: { checkpoint: string; status: string }[] };
    assert.equal(qcList.records.length, 1);
    assert.equal(qcList.records[0].checkpoint, 'CNC Dado Groove Tolerance');
    assert.equal(qcList.records[0].status, 'Passed');

    // Verify QC Hold is NEVER silently coerced to Passed
    const qcHoldRes = await fetch(`${baseUrl}/api/staff/qc-records`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        orderId: orderBody.orderId,
        checkpoint: 'Edge-Bolt Bore Check',
        measuredValue: '0.045 in',
        status: 'Hold',
        notes: 'Re-mill bore before Bay 04 sign-off.',
      }),
    });
    assert.equal(qcHoldRes.status, 201);
    const qcHoldBody = (await qcHoldRes.json()) as { record: { status: string } };
    assert.equal(qcHoldBody.record.status, 'Hold — Rework Required');

    // Verify invalid QC / quotation / reservation statuses return 400
    const badQcRes = await fetch(`${baseUrl}/api/staff/qc-records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Cookie: staffCookie },
      body: JSON.stringify({ orderId: orderBody.orderId, checkpoint: 'Test', status: 'BogusStatus' }),
    });
    assert.equal(badQcRes.status, 400);

    // Verify staff reservation Confirm Deposit updates status cleanly (not silent no-op)
    const confirmRes = await fetch(
      `${baseUrl}/api/staff/reservations/${encodeURIComponent(reserved.reservation.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Cookie: staffCookie },
        body: JSON.stringify({ status: 'Confirmed' }),
      },
    );
    assert.equal(confirmRes.status, 200);
    const confirmBody = (await confirmRes.json()) as { reservation: { status: string } };
    assert.equal(confirmBody.reservation.status, 'Confirmed — Deposit Received');

    // Verify staff quotation "Converted to Order" persists cleanly
    const convertRes = await fetch(
      `${baseUrl}/api/staff/quotations/${encodeURIComponent(quoteData.quotation.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Cookie: staffCookie },
        body: JSON.stringify({ status: 'Converted to Order' }),
      },
    );
    assert.equal(convertRes.status, 200);
    const convertBody = (await convertRes.json()) as { quotation: { status: string } };
    assert.equal(convertBody.quotation.status, 'Converted to Order');

    // Verify transactional emails were queued in email_outbox for quotation & reservation
    const outboxRows = await db.query<{ template: string }>(
      'SELECT template FROM email_outbox',
    );
    assert.ok(outboxRows.some((r) => r.template === 'quotation-confirmation'));
    assert.ok(outboxRows.some((r) => r.template === 'reservation-confirmation'));

    // Verify backup & restore round-trip preserves quotations, reservations, and mill_qc_records
    const backupRes2 = await fetch(`${baseUrl}/api/admin/backup`, {
      headers: { Cookie: staffCookie },
    });
    assert.equal(backupRes2.status, 200);
    const backupV2 = (await backupRes2.json()) as {
      schemaVersion: number;
      rowCounts: { quotations: number; reservations: number; mill_qc_records: number };
      checksumSha256: string;
    };
    assert.equal(backupV2.schemaVersion, 2);
    assert.equal(backupV2.rowCounts.quotations, 1);
    assert.equal(backupV2.rowCounts.reservations, 1);
    assert.equal(backupV2.rowCounts.mill_qc_records, 2);

    // Wipe commercial tables directly, then restore from verified v2 backup
    await db.run('DELETE FROM mill_qc_records');
    await db.run('DELETE FROM reservations');
    await db.run('DELETE FROM quotations');

    const restoreV2Res = await fetch(`${baseUrl}/api/admin/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Cookie: staffCookie },
      body: JSON.stringify({ backup: backupV2 }),
    });
    assert.equal(restoreV2Res.status, 200);
    const restoredLookup = await fetch(
      `${baseUrl}/api/quotations/lookup?id=${encodeURIComponent(quoteData.quotation.id)}&email=simone@ridge.jm`,
    );
    assert.equal(restoredLookup.status, 200);
    const restoredQc = await fetch(
      `${baseUrl}/api/orders/${encodeURIComponent(orderBody.orderId)}/qc?email=simone@ridge.jm`,
    );
    const restoredQcBody = (await restoredQc.json()) as { records: unknown[] };
    assert.equal(restoredQcBody.records.length, 2);

    // Verify health-details reports commercial table counts
    const healthV2 = (await (
      await fetch(`${baseUrl}/api/admin/health-details`, { headers: { Cookie: staffCookie } })
    ).json()) as { counts: { quotations: number; reservations: number; qcRecords: number } };
    assert.equal(healthV2.counts.quotations, 1);
    assert.equal(healthV2.counts.reservations, 1);
    assert.equal(healthV2.counts.qcRecords, 2);

    const qcWrongEmail = await fetch(
      `${baseUrl}/api/orders/${encodeURIComponent(orderBody.orderId)}/qc?email=intruder@example.com`,
    );
    assert.ok(qcWrongEmail.status === 403 || qcWrongEmail.status === 404);

    // 4. Site elevation lookup enforces Jamaica coordinate bounds (SSRF & input hardening)
    const badCoordRes = await fetch(`${baseUrl}/api/site/elevation?lat=51.5&lng=-0.12`);
    assert.equal(badCoordRes.status, 400);

    // 5. Forged cross-site cookie mutation on POST /api/quotations is rejected with 403 CSRF
    const forgedQuoteCsrf = await fetch(`${baseUrl}/api/quotations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({
        clientName: 'Forged Quote',
        email: 'forged@example.com',
        parish: 'St Andrew',
        config: cfg,
      }),
    });
    assert.equal(forgedQuoteCsrf.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (closeFrontend) await closeFrontend();
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test('Security: DB-backed rate limiter throttles abusive bursts on public commercial quotation writes (HTTP 429)', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevEnforce = process.env.ENFORCE_RATE_LIMIT_IN_TEST;
  process.env.NODE_ENV = 'test';
  process.env.ENFORCE_RATE_LIMIT_IN_TEST = 'true';
  const tmpFile = path.join(os.tmpdir(), `commercial-ratelimit-${Date.now()}.sqlite`);
  const { app, db, closeFrontend } = await createApp(tmpFile);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const cfg = createInitialConfig('mini', 'locked-timber');
    let throttledStatus = 0;
    for (let i = 0; i < 23; i += 1) {
      const res = await fetch(`${baseUrl}/api/quotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
        body: JSON.stringify({
          clientName: 'Rate Limit Probe',
          email: `probe${i}@ridge.jm`,
          parish: 'St Andrew',
          config: cfg,
        }),
      });
      if (res.status === 429) {
        throttledStatus = 429;
        break;
      }
      assert.equal(res.status, 201);
    }
    assert.equal(throttledStatus, 429);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (closeFrontend) await closeFrontend();
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevEnforce === undefined) delete process.env.ENFORCE_RATE_LIMIT_IN_TEST;
    else process.env.ENFORCE_RATE_LIMIT_IN_TEST = prevEnforce;
  }
});



