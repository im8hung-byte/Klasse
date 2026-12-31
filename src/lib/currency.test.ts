import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLiveFxRates,
  convertFromJmd,
  CURRENCY_MAP,
  formatCurrencyAmount,
  getCurrencyDefinition,
  getFxReferenceNote,
  isSupportedCurrency,
  parseLiveFxRates,
  resetFxRatesToReference,
  SUPPORTED_CURRENCIES,
} from './currency';
import { DEFAULT_SITE_SETTINGS, formatMoney, withDisplayCurrency } from './siteSettings';

test('supports JMD, USD, CAD, GBP, and EUR currencies with positive rates', () => {
  assert.equal(SUPPORTED_CURRENCIES.length, 5);
  for (const c of SUPPORTED_CURRENCIES) {
    assert.equal(isSupportedCurrency(c.code), true);
    assert.ok(c.jmdPerUnit > 0);
    assert.ok(c.rateFromJmd > 0);
  }
  assert.equal(isSupportedCurrency('BTC'), false);
  assert.equal(getCurrencyDefinition('unknown').code, 'JMD');
});

test('formats JMD identically to legacy yard pricing and converts foreign currencies accurately', () => {
  resetFxRatesToReference();
  assert.equal(formatCurrencyAmount(2658660, 'JMD'), 'J$2,658,660');
  assert.equal(formatCurrencyAmount(24355, 'JMD'), 'J$24,355');

  const usdBase = Math.round(convertFromJmd(2658660, 'USD'));
  assert.equal(usdBase, 16880);
  assert.equal(formatCurrencyAmount(2658660, 'USD'), 'US$16,880');

  // Small hardware items keep 2 decimal precision in foreign currencies
  assert.equal(formatCurrencyAmount(420, 'USD'), 'US$2.67');
  assert.equal(formatCurrencyAmount(-1575, 'USD'), '-US$10.00');
  assert.equal(formatCurrencyAmount(200500, 'GBP'), '£1,000');
  assert.equal(formatCurrencyAmount(171000, 'EUR'), '€1,000');
  assert.equal(formatCurrencyAmount(114000, 'CAD'), 'CA$1,000');
});

test('withDisplayCurrency preserves canonical JMD piecePrices while adapting formatMoney globally', () => {
  resetFxRatesToReference();
  const usdSettings = withDisplayCurrency(DEFAULT_SITE_SETTINGS, 'USD');
  assert.equal(usdSettings.currencyCode, 'USD');
  assert.equal(usdSettings.currencySymbol, 'US$');
  assert.equal(usdSettings.exchangeRateFromJmd, CURRENCY_MAP.USD.rateFromJmd);
  // Base JMD prices stay untouched so Admin SQL writes never suffer FX drift
  assert.equal(usdSettings.piecePrices.SO, DEFAULT_SITE_SETTINGS.piecePrices.SO);
  assert.equal(formatMoney(24355, usdSettings), 'US$155');
  assert.equal(formatMoney(24355, DEFAULT_SITE_SETTINGS), 'J$24,355');
  assert.equal(getFxReferenceNote('JMD'), null);
  assert.ok(getFxReferenceNote('USD')?.includes('157.50'));
});

test('parseLiveFxRates validates upstream live mid-market payloads and rejects corrupted outliers', () => {
  const valid = parseLiveFxRates({
    rates: {
      USD: 1 / 160,
      CAD: 1 / 112,
      GBP: 1 / 205,
      EUR: 1 / 176,
    },
    time_last_update_utc: '2026-12-31T00:00:00Z',
    source: 'live',
  });
  assert.ok(valid);
  assert.equal(valid.jmdPerUnit.USD, 160);
  assert.equal(valid.source, 'live');

  // Out-of-bounds corrupted feed (e.g. USD = J$2.00) must be rejected
  assert.equal(parseLiveFxRates({ rates: { USD: 0.5, CAD: 0.01, GBP: 0.005, EUR: 0.006 } }), null);
  assert.equal(parseLiveFxRates({ rates: { USD: NaN } }), null);
  assert.equal(parseLiveFxRates(null), null);

  applyLiveFxRates(valid);
  try {
    assert.equal(Math.round(convertFromJmd(160000, 'USD')), 1000);
    assert.ok(getFxReferenceNote('USD')?.includes('Live FX'));
    assert.ok(getFxReferenceNote('JMD')?.includes('Live FX feed active'));
  } finally {
    resetFxRatesToReference();
  }
});
