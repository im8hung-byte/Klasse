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


