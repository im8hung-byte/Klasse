import assert from 'node:assert/strict';
import test from 'node:test';
import { computeHouseMetrics, createInitialConfig } from './cassetteMath';
import {
  computeStructuralCalcs,
  generatePeCalcSheetText,
} from './structuralEngineering';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';

test('higher wind speed strictly increases qz, lateral shear, roof uplift, and bolt utilization', () => {
  const cfg = createInitialConfig('base');
  const metrics = computeHouseMetrics(cfg);

  const cat3 = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 115,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.45,
    slopePitchDeg: 6,
  });

  const cat5 = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 175,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.45,
    slopePitchDeg: 6,
  });

  assert.ok(cat5.qzPsf > cat3.qzPsf, 'qz must increase with wind speed');
  assert.ok(cat5.windBaseShearLbs > cat3.windBaseShearLbs, 'base shear must increase');
  assert.ok(cat5.netRoofUpliftLbs > cat3.netRoofUpliftLbs, 'uplift must increase');
  assert.ok(
    cat5.checks[0].utilizationPct > cat3.checks[0].utilizationPct,
    'bolt shear utilization must increase',
  );
});

test('steeper hillside slope increases topographic Kzt and lateral wind demand', () => {
  const cfg = createInitialConfig('mini');
  const metrics = computeHouseMetrics(cfg);

  const flat = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 135,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 2,
  });

  const ridge = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 135,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 22,
  });

  assert.equal(flat.kzt, 1);
  assert.ok(ridge.kzt > 1.3, 'ridge Kzt must exceed flat');
  assert.ok(ridge.qzPsf > flat.qzPsf);
});

test('governing lateral mode flips between SEISMIC and WIND accurately', () => {
  const cfg = createInitialConfig('square-40');
  const metrics = computeHouseMetrics(cfg);

  const highSeismicLowWind = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 115,
    exposure: 'B',
    soilBearingPsf: 2000,
    seismicSds: 1.15,
    slopePitchDeg: 0,
  });

  const cat5WindLowSeismic = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 175,
    exposure: 'D',
    soilBearingPsf: 2000,
    seismicSds: 0.45,
    slopePitchDeg: 10,
  });

  assert.equal(highSeismicLowWind.governingLateralMode, 'SEISMIC');
  assert.equal(cat5WindLowSeismic.governingLateralMode, 'WIND');
});

test('generatePeCalcSheetText includes engineering formulas, utilization table, and PEJ sign-off block', () => {
  const cfg = createInitialConfig('base');
  const metrics = computeHouseMetrics(cfg);
  const report = computeStructuralCalcs(cfg, metrics, {
    windSpeedMph: 155,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 12,
  });

  const sheet = generatePeCalcSheetText(cfg, metrics, report, DEFAULT_SITE_SETTINGS);
  assert.match(sheet, /PRELIMINARY STRUCTURAL CALCULATION PACKAGE/);
  assert.match(sheet, /ASCE 7-22/);
  assert.match(sheet, /qz = 0\.00256/);
  assert.match(sheet, /M12 Twin-Stile Seam Shear/);
  assert.match(sheet, /PEJ ENGINEER-OF-RECORD SIGN-OFF/);
  assert.match(sheet, /NOT A FINAL SEALED DOCUMENT/);
  assert.match(sheet, /Foundation Ballast \(D_f\)/);
});

test('overturning stability credits anchored foundation ballast without inflating seismic shear', () => {
  const miniSlab = { ...createInitialConfig('mini'), floorType: 'slab' as const };
  const miniPiers = { ...createInitialConfig('mini'), floorType: 'ply-cassettes' as const };
  const frontSlab = { ...createInitialConfig('front'), floorType: 'slab' as const };

  const inputs = {
    windSpeedMph: 155 as const,
    exposure: 'C' as const,
    soilBearingPsf: 2000 as const,
    seismicSds: 0.85 as const,
    slopePitchDeg: 22,
  };

  const rSlab = computeStructuralCalcs(miniSlab, computeHouseMetrics(miniSlab), inputs);
  const rPiers = computeStructuralCalcs(miniPiers, computeHouseMetrics(miniPiers), inputs);
  const rFront = computeStructuralCalcs(frontSlab, computeHouseMetrics(frontSlab), inputs);

  // Mini (4x3) on a 6" RC slab + thickened curb must cleanly pass SF >= 1.50 on a 22° ridge at 155 mph
  assert.ok(rSlab.foundationBallastLbs > rPiers.foundationBallastLbs);
  assert.ok(rSlab.overturningSafetyFactor >= 1.5, `Expected Mini slab SF >= 1.5, got ${rSlab.overturningSafetyFactor}`);
  const slabCheck = rSlab.checks.find((c) => c.id === 'overturning')!;
  assert.equal(slabCheck.status, 'PASS');

  // Seismic base shear must depend only on superstructure mass, not buried concrete/soil ballast
  assert.equal(rSlab.seismicBaseShearLbs, rPiers.seismicBaseShearLbs);

  // Narrow 1-bay freestanding Front wall (5x1) on a 22° hurricane ridge must honestly remain REVIEW
  const frontCheck = rFront.checks.find((c) => c.id === 'overturning')!;
  assert.equal(frontCheck.status, 'REVIEW');
  assert.ok(frontCheck.utilizationPct > 100);
});

test('ASCE 7-22 uplift validation enforces GCpi enclosure jump, C&C Zone 1<2<3 order, and liftoff ballast', () => {
  const baseSlab = { ...createInitialConfig('base'), floorType: 'slab' as const };
  const basePiers = { ...createInitialConfig('base'), floorType: 'ply-cassettes' as const };
  const baseMetrics = computeHouseMetrics(baseSlab);
  const pierMetrics = computeHouseMetrics(basePiers);

  const enc = computeStructuralCalcs(baseSlab, baseMetrics, {
    windSpeedMph: 155,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 22,
    enclosureClass: 'enclosed',
  });
  const partEncl = computeStructuralCalcs(baseSlab, baseMetrics, {
    windSpeedMph: 155,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 22,
    enclosureClass: 'partially-enclosed',
  });
  const partEnclPiers = computeStructuralCalcs(basePiers, pierMetrics, {
    windSpeedMph: 155,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: 22,
    enclosureClass: 'partially-enclosed',
  });

  // Base preset includes louver bays (LV) and tracks exact count
  assert.ok(enc.louverBayCount > 0);
  // Partially enclosed (GCpi +0.55) must strictly exceed Enclosed (GCpi +0.18)
  assert.equal(enc.gcpi, 0.18);
  assert.equal(partEncl.gcpi, 0.55);
  assert.ok(partEncl.netRoofUpliftLbs > enc.netRoofUpliftLbs);
  assert.ok(partEncl.cornerStrapDemandLbs > enc.cornerStrapDemandLbs);
  // C&C Zones must strictly increase from field (Z1) -> edge (Z2) -> corner (Z3)
  assert.ok(enc.ccZone1NetPsf < enc.ccZone2NetPsf && enc.ccZone2NetPsf < enc.ccZone3NetPsf);
  // Exact 0.6*D offset (6.8 * 0.6 = 4.08 psf)
  assert.ok(Math.abs((enc.windUpliftPressureAsdPsf - 4.08) - enc.netRoofUpliftPsf) <= 0.02);
  // Base on RC slab+curb must resist global liftoff even under partially enclosed Cat 5 uplift
  const slabLiftoff = partEncl.checks.find((c) => c.id === 'global-uplift-ballast')!;
  assert.equal(slabLiftoff.status, 'PASS');
  // Base on shallow spread piers under unshuttered partially enclosed Cat 5 wind must honestly flag liftoff REVIEW
  const pierLiftoff = partEnclPiers.checks.find((c) => c.id === 'global-uplift-ballast')!;
  assert.equal(pierLiftoff.status, 'REVIEW');
});
