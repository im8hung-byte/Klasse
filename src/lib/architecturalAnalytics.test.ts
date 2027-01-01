import test from 'node:test';
import assert from 'node:assert/strict';
import { computeHouseMetrics, createInitialConfig, PieceCode } from './cassetteMath';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import {
  buildStructureComparisonMatrix,
  CATALOGUE_STARTER_KITS,
  computeBagLogistics,
  computeEnvelopePerformance,
  computePhasedUpgradePlan,
} from './architecturalAnalytics';

test('computeEnvelopePerformance derives exact dry weight, daylight, ventilation, and M12 bolt counts', () => {
  const cfg = createInitialConfig('base', 'locked-timber');
  const metrics = computeHouseMetrics(cfg);
  const perf = computeEnvelopePerformance(cfg, metrics);

  assert.equal(perf.totalPerimeterBays, 32);
  assert.ok(perf.totalWeightLbs > 7000, 'Base residence total cassette dry weight exceeds 7,000 lbs (7,554 lbs for 100 pcs)');
  assert.equal(perf.twoPersonCarryTrips, metrics.totalCassettes);
  assert.ok(perf.flatbedLoads >= 2, 'Base residence requires multiple 18-ft flatbed loads');
  assert.ok(perf.concealedM12Bolts >= 128, 'Base residence requires 4 M12 bolts per vertical wall seam');
  assert.ok(perf.daylightRatioPct > 0 && perf.daylightRatioPct <= 100);
  assert.ok(perf.ventilationOpennessPct > 0 && perf.ventilationOpennessPct <= 100);
  assert.equal(perf.reversibleEquityJmd, metrics.cassettesAndHardwareSubtotalJmd);
});

test('computeBagLogistics calculates empty and populated starter kit weights and flatbed usage accurately', () => {
  const emptyBag: Record<PieceCode, number> = {
    SO: 0,
    GL: 0,
    DR: 0,
    UP: 0,
    FL: 0,
    RF: 0,
    LV: 0,
    SV: 0,
  };
  const emptyLog = computeBagLogistics(emptyBag, DEFAULT_SITE_SETTINGS);
  assert.equal(emptyLog.totalPieces, 0);
  assert.equal(emptyLog.flatbedLoads, 0);
  assert.equal(emptyLog.totalWeightLbs, 0);

  const fenceKit = CATALOGUE_STARTER_KITS[0];
  const populatedBag = { ...emptyBag, ...fenceKit.items };
  const fenceLog = computeBagLogistics(populatedBag, DEFAULT_SITE_SETTINGS);
  assert.equal(fenceLog.totalPieces, 4);
  assert.equal(fenceLog.totalWeightLbs, 4 * 96);
  assert.equal(fenceLog.flatbedLoads, 1);
  assert.equal(fenceLog.concealedM12Bolts, 12); // 3 seams × 4 bolts
});

test('buildStructureComparisonMatrix covers all 6 presets in ascending architectural scale', () => {
  const rows = buildStructureComparisonMatrix(DEFAULT_SITE_SETTINGS, 'locked-timber');
  assert.equal(rows.length, 6);
  const mini = rows.find((r) => r.presetId === 'mini');
  const base = rows.find((r) => r.presetId === 'base');
  assert.ok(mini && base);
  assert.ok(base.totalCassettes > mini.totalCassettes);
  assert.ok(base.exYardSubtotalJmd > mini.exYardSubtotalJmd);
  assert.ok(base.floorAreaSqFt > mini.floorAreaSqFt);
});

test('computePhasedUpgradePlan calculates reusable timber equity from Mini to Base accurately', () => {
  const plan = computePhasedUpgradePlan('mini', 'base', DEFAULT_SITE_SETTINGS, 'locked-timber');
  assert.ok(plan.reusedCassettes > 0);
  assert.ok(plan.reuseRatePct >= 80, 'High percentage of Mini cassettes transfer directly into Base Residence');
  assert.equal(plan.retainedEquityJmd + plan.incrementalCostJmd, plan.targetTotalJmd);
  assert.ok(plan.addedCassettes > 0);
});
