import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMaterialRowEconomics,
  computeProcurementPortfolio,
  DEFAULT_JAMAICA_MATERIALS,
  generateJamaicaProcurementCsv,
} from './jamaicaMarketPricing';

test('computeMaterialRowEconomics calculates landed acquisition, market spread, and scaled savings', () => {
  const lumber = DEFAULT_JAMAICA_MATERIALS[0]; // 2x4x16
  const single = computeMaterialRowEconomics(lumber, 1, false, 15);

  assert.equal(single.currentAcquisitionUnitJmd, 2380 + 160);
  assert.equal(single.bestAcquisitionUnitJmd, 2140 + 120);
  assert.equal(single.purchaseVsMarketUnitJmd, 2380 - 2450);
  assert.equal(single.unitSavingsJmd, 280);
  assert.equal(single.scaledQty, 145);
  assert.equal(single.scalableDifferenceJmd, 280 * 145);

  const tenHouses = computeMaterialRowEconomics(lumber, 10, false, 15);
  assert.equal(tenHouses.scaledQty, 1450);
  assert.equal(tenHouses.scalableDifferenceJmd, single.scalableDifferenceJmd * 10);

  const withGct = computeMaterialRowEconomics(lumber, 1, true, 15);
  assert.equal(
    withGct.scaledCurrentAcquisitionJmd,
    Math.round(single.scaledCurrentAcquisitionJmd * 1.15),
  );
});

test('computeProcurementPortfolio aggregates all 15 Jamaican materials and produces 1x/5x/10x/25x scale ladder', () => {
  assert.equal(DEFAULT_JAMAICA_MATERIALS.length, 15);

  const portfolio1 = computeProcurementPortfolio(DEFAULT_JAMAICA_MATERIALS, 1, false, 15);
  const portfolio10 = computeProcurementPortfolio(DEFAULT_JAMAICA_MATERIALS, 10, false, 15);

  assert.ok(portfolio1.totalCurrentAcquisitionJmd > portfolio1.totalCurrentPurchaseJmd);
  assert.ok(portfolio1.totalBestAcquisitionJmd < portfolio1.totalCurrentAcquisitionJmd);
  assert.equal(
    portfolio1.totalScalableDifferenceJmd,
    portfolio1.totalCurrentAcquisitionJmd - portfolio1.totalBestAcquisitionJmd,
  );
  assert.equal(portfolio10.totalScalableDifferenceJmd, portfolio1.totalScalableDifferenceJmd * 10);
  assert.equal(portfolio10.perHouseSavingsJmd, portfolio1.perHouseSavingsJmd);
  assert.equal(portfolio1.scaleLadder.length, 4);
  assert.equal(portfolio1.scaleLadder[3].houses, 25);
  assert.equal(
    portfolio1.scaleLadder[3].scalableDifferenceJmd,
    portfolio1.totalScalableDifferenceJmd * 25,
  );
});

test('generateJamaicaProcurementCsv exports complete rows and neutralizes spreadsheet formula prefixes', () => {
  const custom = [
    {
      ...DEFAULT_JAMAICA_MATERIALS[0],
      bestSupplier: '=HYPERLINK("http://bad")',
    },
  ];
  const summary = computeProcurementPortfolio(custom, 5, false, 15);
  const csv = generateJamaicaProcurementCsv(summary);
  assert.ok(csv.includes('SKU,Material,Category'));
  assert.ok(csv.includes(`'=HYPERLINK`));
  assert.ok(!csv.includes(',=HYPERLINK'));
});
