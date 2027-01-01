import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHouseMetrics,
  createInitialConfig,
} from './cassetteMath.ts';
import {
  computeCustomizationPricing,
  DEFAULT_CUSTOMIZATION,
  isUpgradeEligibleForModel,
  sanitizeCustomizationForModel,
} from './customizationCatalog.ts';
import {
  decodeConfigFromShareParam,
  encodeConfigToShareParam,
} from './configShare.ts';
import {
  adjustDepositMilestone,
  computeFinancingEstimate,
  computePaymentSchedule,
  DEFAULT_PAYMENT_MILESTONES,
  normalizeMilestonesTo100,
} from './financingEngine.ts';
import {
  evaluateParcelSiteFit,
  ParcelSiteInputs,
} from './siteFitEngine.ts';
import { buildArchitecturalPdfDocument } from './pdfProposal.ts';
import { DEFAULT_SITE_SETTINGS } from './siteSettings.ts';

test('customizationCatalog: default selection adds 0 JMD and preserves canonical totals', () => {
  const baseCfg = createInitialConfig('base', 'locked-timber');
  const metrics = computeHouseMetrics(baseCfg);
  assert.equal(metrics.customizationSubtotalJmd, 0);
  assert.equal(metrics.totalCassettes, 96);
  assert.equal(metrics.grandTotalJmd, 2125003);
});

test('customizationCatalog: enforces model eligibility gating and computes deterministic upgrades', () => {
  assert.equal(isUpgradeEligibleForModel('kitchen-galley', 'one-piece', 0).eligible, false);
  assert.equal(isUpgradeEligibleForModel('kitchen-galley', 'front', 87).eligible, false);
  assert.equal(isUpgradeEligibleForModel('kitchen-galley', 'mini', 208).eligible, true);
  assert.equal(isUpgradeEligibleForModel('led-cove-lighting', 'front', 87).eligible, true);

  const sanitizedOnePiece = sanitizeCustomizationForModel(
    {
      exteriorFinish: 'shou-sugi-ban',
      roofFinish: 'matte-charcoal',
      interiorWallFinish: 'cedar-tongue-groove',
      interiorFloorFinish: 'jamaican-mahogany',
      upgrades: ['kitchen-galley', 'bath-wetroom', 'led-cove-lighting'],
    },
    'one-piece',
    0,
  );
  assert.equal(sanitizedOnePiece.exteriorFinish, 'shou-sugi-ban');
  assert.equal(sanitizedOnePiece.roofFinish, DEFAULT_CUSTOMIZATION.roofFinish);
  assert.equal(sanitizedOnePiece.interiorWallFinish, DEFAULT_CUSTOMIZATION.interiorWallFinish);
  assert.equal(sanitizedOnePiece.upgrades.length, 0);

  const baseCfg = createInitialConfig('base', 'locked-timber');
  baseCfg.customization = {
    exteriorFinish: 'shou-sugi-ban',
    roofFinish: 'matte-charcoal',
    interiorWallFinish: 'natural-birch',
    interiorFloorFinish: 'engineered-bamboo',
    upgrades: ['kitchen-galley', 'led-cove-lighting'],
  };
  const metrics = computeHouseMetrics(baseCfg);
  const pricing = computeCustomizationPricing(baseCfg.customization, 'base', metrics);
  assert.equal(metrics.customizationSubtotalJmd, pricing.subtotalJmd);
  assert.ok(metrics.customizationSubtotalJmd > 377000);
  assert.equal(metrics.grandTotalJmd, 2125003 + metrics.customizationSubtotalJmd);

  // Share URL encode/decode round-trip preserves customization
  const encoded = encodeConfigToShareParam(baseCfg);
  const decoded = decodeConfigFromShareParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded!.customization?.exteriorFinish, 'shou-sugi-ban');
  assert.equal(decoded!.customization?.roofFinish, 'matte-charcoal');
  assert.deepEqual(decoded!.customization?.upgrades, ['kitchen-galley', 'led-cove-lighting']);
});

test('financingEngine: strictly reconciles payment milestones to 100% across JMD and USD', () => {
  const adjusted = adjustDepositMilestone(DEFAULT_PAYMENT_MILESTONES, 20);
  assert.equal(adjusted.reduce((s, r) => s + r.percentage, 0), 100);
  assert.equal(adjusted[0].percentage, 20);

  const normalized = normalizeMilestonesTo100([
    { id: 'a', label: 'A', percentage: 40, trigger: '' },
    { id: 'b', label: 'B', percentage: 40, trigger: '' },
    { id: 'c', label: 'C', percentage: 40, trigger: '' },
  ]);
  assert.equal(normalized.reduce((s, r) => s + r.percentage, 0), 100);

  const schedJmd = computePaymentSchedule({
    totalJmd: 2125003,
    currency: 'JMD',
    stages: adjusted,
  });
  assert.equal(schedJmd.reconciledTo100, true);
  assert.equal(schedJmd.rows.reduce((s, r) => s + r.amountJmd, 0), 2125003);
  assert.equal(schedJmd.rows[schedJmd.rows.length - 1].remainingBalanceJmd, 0);

  const schedUsd = computePaymentSchedule({
    totalJmd: 2125003,
    currency: 'USD',
    stages: adjusted,
    commercialUsdRateOverride: 158.0,
  });
  assert.equal(schedUsd.fxSource, 'admin-override');
  assert.equal(schedUsd.fxRateJmdPerUnit, 158);
  assert.equal(schedUsd.rows.reduce((s, r) => s + r.amountDisplay, 0), schedUsd.totalDisplay);

  const fin = computeFinancingEstimate({
    purchasePriceJmd: 2125003,
    depositPct: 20,
    annualInterestRatePct: 8.5,
    termYears: 15,
    frequency: 'monthly',
    currency: 'USD',
    commercialUsdRateOverride: 158.0,
  });
  assert.equal(fin.isIllustrative, true);
  assert.match(fin.disclaimer, /illustrative/i);
  assert.equal(fin.numberOfPayments, 180);
  assert.ok(fin.estimatedInstallmentDisplay > 0);
  assert.ok(fin.totalRepaymentDisplay > fin.principalDisplay);
});

test('siteFitEngine: evaluates setback clearance, rotation bounding swap, slope, and conflicts', () => {
  const baseParcel: ParcelSiteInputs = {
    parcelLabel: "Jack's Hill Ridge Lot",
    parish: 'St Andrew',
    widthFt: 65,
    depthFt: 85,
    setbackFrontFt: 12,
    setbackRearFt: 10,
    setbackLeftFt: 8,
    setbackRightFt: 8,
    highElevationFt: 1120,
    lowElevationFt: 1106,
    elevationRunFt: 85,
    slopeDirection: 'S',
    offsetXFt: 0,
    offsetYFt: 0,
    orientationDeg: 0,
    accessRoadWidthFt: 14,
    elevationSource: 'user-survey',
  };

  const fitOk = evaluateParcelSiteFit(baseParcel, 37.5, 25.0);
  assert.equal(fitOk.fitStatus, 'PRELIMINARY FIT');
  assert.equal(fitOk.conflicts.filter((c) => c.severity === 'conflict').length, 0);
  assert.ok(fitOk.slopeDegrees > 5 && fitOk.slopeDegrees < 20);
  assert.ok(fitOk.requiredProfessionalReviews.length >= 3);

  const rotated = evaluateParcelSiteFit(
    { ...baseParcel, widthFt: 45, depthFt: 70, orientationDeg: 90 },
    37.5,
    25.0,
  );
  // Swapping 37.5x25 to 25x37.5 fits inside a 45ft-wide lot with 8ft side setbacks (buildable width = 29ft)
  assert.equal(rotated.effectiveFootprintWidthFt, 25);
  assert.equal(rotated.effectiveFootprintDepthFt, 37.5);
  assert.equal(rotated.conflicts.filter((c) => c.severity === 'conflict').length, 0);

  const tooTight = evaluateParcelSiteFit(
    { ...baseParcel, widthFt: 38, depthFt: 40, orientationDeg: 0 },
    37.5,
    25.0,
  );
  assert.equal(tooTight.fitStatus, 'CONFLICT');
  assert.ok(tooTight.conflicts.some((c) => c.severity === 'conflict'));
});

test('pdfProposal: generates real valid 3-page branded PDF bytes for configured model', async () => {
  const cfg = createInitialConfig('base', 'locked-timber');
  cfg.customization = {
    exteriorFinish: 'shou-sugi-ban',
    roofFinish: 'matte-charcoal',
    interiorWallFinish: 'natural-birch',
    interiorFloorFinish: 'engineered-bamboo',
    upgrades: ['kitchen-galley'],
  };
  const metrics = computeHouseMetrics(cfg);
  const doc = await buildArchitecturalPdfDocument({
    config: cfg,
    metrics,
    siteSettings: DEFAULT_SITE_SETTINGS,
    hillsidePitchDeg: 14,
    proposalRef: 'QT-TEST-2027',
    customerName: 'Devon Clarke',
    customerEmail: 'devon@example.jm',
    embedPhoto: false,
  });

  assert.equal(doc.getNumberOfPages(), 3);
  const arrayBuf = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuf);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
  assert.ok(bytes.byteLength > 4000, `Expected PDF > 4KB, got ${bytes.byteLength} bytes`);
});
