import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  verifyPassword,
} from './auth';
import {
  autoProvisionFromEnv,
  convertPlaceholdersToPg,
  getSiteSettings,
  getSqlAdapter,
  initDatabaseSchema,
  saveSiteSettings,
} from './db';
import { formatMoney, sanitizeSiteSettings } from '../src/lib/siteSettings';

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

test('sanitizeSiteSettings clamps invalid values and formats custom currencies accurately', () => {
  const cleaned = sanitizeSiteSettings({
    brandName: '  Blue Ridge Homes  ',
    orderPrefix: 'br-99!!',
    currencySymbol: '$',
    currencyCode: 'usd',
    taxRatePct: 99,
    piecePrices: { SO: 450, GL: -20, LV: 600, DR: 900, SV: 500, UP: 220, FL: 440, RF: 390 },
  });
  assert.equal(cleaned.brandName, 'Blue Ridge Homes');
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

    assert.equal(provisioned.brandName, 'North Coast Modular');
    assert.equal(provisioned.currencySymbol, 'US$');
    assert.equal(provisioned.taxRatePct, 10);
    assert.equal(provisioned.orderPrefix, 'NCM');
    assert.equal(provisioned.setupCompleted, true);

    const persisted = await getSiteSettings(db);
    assert.equal(persisted.brandName, 'North Coast Modular');

    const admins = await db.query<{ email: string; role: string }>(
      "SELECT email, role FROM users WHERE role = 'admin'",
    );
    assert.equal(admins.length, 1);
    assert.equal(admins[0].email, 'alex@northcoast.example');

    const updated = await saveSiteSettings(db, { brandName: 'Updated Ridge Co.' });
    assert.equal(updated.brandName, 'Updated Ridge Co.');
  } finally {
    await db.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
