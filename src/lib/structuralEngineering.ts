/**
 * Pure ASCE 7-22 / Jamaica Building Code (JBC) / NDS 2024 ASD structural engineering
 * calculation engine for modular 50-inch cassette structures.
 *
 * NOTE: This engine generates preliminary stamped-format structural calculation sheets
 * for engineer review. Legal certification requires review, site geotechnical verification,
 * and signature/seal by a licensed Professional Engineer (PEJ / PE).
 */

import { ConfigState, HOUSE_PRESETS, HouseMetrics } from './cassetteMath';
import { SiteSettings } from './siteSettings';

export type WindSpeedMph = 115 | 135 | 155 | 175;
export type ExposureCategory = 'B' | 'C' | 'D';
export type SoilBearingPsf = 1500 | 2000 | 3000 | 4500;
export type SeismicSds = 0.45 | 0.85 | 1.15;
export type EnclosureClass = 'enclosed' | 'partially-enclosed';

export interface StructuralDesignInputs {
  windSpeedMph: WindSpeedMph;
  exposure: ExposureCategory;
  soilBearingPsf: SoilBearingPsf;
  seismicSds: SeismicSds;
  slopePitchDeg: number;
  enclosureClass?: EnclosureClass;
}

export type CheckStatus = 'PASS' | 'MARGINAL' | 'REVIEW';

export interface EngineeringCheckItem {
  id: string;
  label: string;
  standard: string;
  demand: number;
  capacity: number;
  unit: string;
  utilizationPct: number;
  status: CheckStatus;
  note: string;
}

export interface StructuralCalcReport {
  inputs: StructuralDesignInputs;
  enclosureClass: EnclosureClass;
  gcpi: number;
  louverBayCount: number;
  kz: number;
  kzt: number;
  kd: number;
  qzPsf: number;
  windLatPressureAsdPsf: number;
  windUpliftPressureAsdPsf: number;
  netRoofUpliftPsf: number;
  grossRoofUpliftLbs: number;
  netRoofUpliftLbs: number;
  ccZone1NetPsf: number;
  ccZone2NetPsf: number;
  ccZone3NetPsf: number;
  cornerStrapDemandLbs: number;
  cornerStrapCapacityLbs: number;
  foundationUpliftResistingLbs: number;
  totalDeadLoadLbs: number;
  foundationBallastLbs: number;
  foundationSystemLabel: string;
  roofDeadLoadLbs: number;
  windBaseShearLbs: number;
  seismicCs: number;
  seismicBaseShearLbs: number;
  governingLateralMode: 'WIND' | 'SEISMIC';
  governingBaseShearLbs: number;
  overturningMomentFtLbs: number;
  resistingMomentFtLbs: number;
  overturningSafetyFactor: number;
  recommendedPierCount: number;
  recommendedFootingWidthIn: number;
  checks: EngineeringCheckItem[];
  maxUtilizationPct: number;
  overallStatus: CheckStatus;
}

const EXPOSURE_KZ_LOW_RISE: Record<ExposureCategory, number> = {
  B: 0.57,
  C: 0.85,
  D: 1.03,
};

function classifyUtilization(pct: number): CheckStatus {
  if (pct <= 82) return 'PASS';
  if (pct <= 99.5) return 'MARGINAL';
  return 'REVIEW';
}

function round1(val: number): number {
  return Number(val.toFixed(1));
}

function round2(val: number): number {
  return Number(val.toFixed(2));
}

export function computeStructuralCalcs(
  config: ConfigState,
  metrics: HouseMetrics,
  inputs: StructuralDesignInputs,
): StructuralCalcReport {
  const isLiveSteel = config.specSystem === 'jackshill-live';
  const spanXFt = Math.max(8, metrics.frontSpanFt);
  const depthZFt = Math.max(4.5, metrics.depthSpanFt || 4.5);
  const roofAreaFt2 = Math.max(40, metrics.footprintSqFt * 1.12); // includes front/rear overhang
  const wallHeightFt = (metrics.lowerHeightIn + (config.upperRow ? metrics.upperHeightIn : 0)) / 12;
  const meanRoofHeightFt = Math.max(8.5, wallHeightFt + 0.6);

  // Dead weights (cassette structure + zinc deck + foundation allowance)
  const roofDeadLoadPsf = 6.8;
  const roofDeadLoadLbs = Math.round(roofAreaFt2 * roofDeadLoadPsf);
  const totalDeadLoadLbs = Math.round(
    Math.max(
      metrics.materialsSummary.totalWeightLbs,
      metrics.footprintSqFt * 15.0 + metrics.wallBayCount * 110 + roofDeadLoadLbs,
    ),
  );

  // Count openable cedar louver bays (engineer must confirm storm shutters/baffles for Enclosed GCpi)
  const louverBayCount = (['front', 'right', 'rear', 'left'] as const).reduce(
    (sum, side) => sum + (config.walls[side]?.filter((b) => b === 'LV').length ?? 0),
    0,
  );

  // ASCE 7-22 Enclosure Classification & Internal Pressure Coefficient (GCpi)
  const enclosureClass: EnclosureClass = inputs.enclosureClass ?? 'enclosed';
  const gcpi = enclosureClass === 'partially-enclosed' ? 0.55 : 0.18;

  // ASCE 7-22 Velocity Pressure qz (psf)
  const kd = 0.85;
  const kz = EXPOSURE_KZ_LOW_RISE[inputs.exposure];
  const kzt = round2(1 + Math.min(0.65, Math.max(0, inputs.slopePitchDeg - 5) * 0.032));
  const v = inputs.windSpeedMph;
  const qzPsf = round2(0.00256 * kz * kzt * kd * v * v);

  // MWFRS lateral ASD (0.6 W)
  const gFactor = 0.85;
  const cpNetLat = 1.3; // 0.8 windward + 0.5 leeward
  const windLatPressureAsdPsf = round2(0.6 * qzPsf * gFactor * cpNetLat);
  const windwardAreaFt2 = spanXFt * meanRoofHeightFt;
  const windBaseShearLbs = Math.round(windLatPressureAsdPsf * windwardAreaFt2);

  // ASCE 7-22 Ch. 27 MWFRS low-slope mono-pitch roof uplift ASD (0.6W - 0.6D)
  // Conservative blended Cp = -0.82 (windward -0.90 decaying leeward), G = 0.85, plus GCpi (+0.18 / +0.55)
  const cpRoofAvg = 0.82;
  const mwfrsUpliftCoeff = gFactor * cpRoofAvg + gcpi; // ~0.877 enclosed, ~1.247 partially enclosed
  const windUpliftPressureAsdPsf = round2(0.6 * qzPsf * mwfrsUpliftCoeff);
  const grossRoofUpliftLbs = Math.round(windUpliftPressureAsdPsf * roofAreaFt2);
  const netRoofUpliftPsf = round2(Math.max(0, windUpliftPressureAsdPsf - 0.6 * roofDeadLoadPsf));
  const netRoofUpliftLbs = Math.max(0, Math.round(grossRoofUpliftLbs - 0.6 * roofDeadLoadLbs));

  // ASCE 7-22 Ch. 30 C&C low-slope roof uplift (Zones 1/2/3, tributary A <= 20 ft² per tie/fastener)
  const roofDeadResistPsf = 0.6 * roofDeadLoadPsf; // 4.08 psf
  const ccZone1NetPsf = round2(Math.max(0, 0.6 * qzPsf * (1.7 + gcpi) - roofDeadResistPsf));
  const ccZone2NetPsf = round2(Math.max(0, 0.6 * qzPsf * (2.3 + gcpi) - roofDeadResistPsf));
  const ccZone3NetPsf = round2(Math.max(0, 0.6 * qzPsf * (3.2 + gcpi) - roofDeadResistPsf));

  // ASCE 7-22 Seismic Base Shear (R = 4.0 light-frame modular shear wall, ASD 0.7 E)
  const responseModR = isLiveSteel ? 4.5 : 4.0;
  const seismicCs = round2(Math.max(0.044 * inputs.seismicSds, inputs.seismicSds / responseModR));
  const seismicBaseShearLbs = Math.round(0.7 * seismicCs * totalDeadLoadLbs);

  const governingLateralMode: 'WIND' | 'SEISMIC' =
    windBaseShearLbs >= seismicBaseShearLbs ? 'WIND' : 'SEISMIC';
  const governingBaseShearLbs = Math.max(windBaseShearLbs, seismicBaseShearLbs);

  // Modular roof cassette purlin/girder lines (real modular decks limit clear rafter span <= 8.5 ft)
  const rafterSpanRows = Math.max(1, Math.ceil(depthZFt / 8.5));
  const girderLineCount = rafterSpanRows + 1;
  const clearRafterSpanFt = depthZFt / rafterSpanRows;

  // Foundation pier grid sized cleanly for gravity + uplift
  const totalServiceGravityLbs = totalDeadLoadLbs + Math.round(metrics.footprintSqFt * 35); // D + L
  const recommendedPierCount = Math.max(
    4,
    (Math.ceil(metrics.baysX / 2) + 1) * Math.max(2, girderLineCount),
  );

  // 1. M12×100mm HDG Twin-Stile Seam Shear Check (NDS 2024 ASD, 4 bolts per resisting seam)
  const solidWallSideBays = Math.max(
    2,
    config.walls.left.filter((b) => b === 'SO' || b === 'SV' || b === 'LV').length +
      config.walls.right.filter((b) => b === 'SO' || b === 'SV' || b === 'LV').length,
  );
  const resistingSeams = Math.max(4, solidWallSideBays + 2);
  const boltsPerSeam = 4;
  const shearDemandPerBolt = round1(governingBaseShearLbs / (resistingSeams * boltsPerSeam));
  const boltCapacityLbs = isLiveSteel ? 920 : 720; // CD=1.6 short-duration lateral load
  const boltUtilPct = round1((shearDemandPerBolt / boltCapacityLbs) * 100);

  // 2. Hurricane Roof Uplift & Continuous Girder-Line Tie-Down Straps (every 50" bay seam on every girder line)
  const tieDownCount = Math.max(8, (metrics.baysX + 1) * girderLineCount);
  // Published heavy hurricane strap capacity (not light H2.5A @ 565 lb): Simpson H10A / twin-M12 strap pair
  const strapCapacityEachLbs = isLiveSteel ? 1850 : 1340;
  const totalUpliftCapacityLbs = tieDownCount * strapCapacityEachLbs;
  const upliftUtilPct = round1((netRoofUpliftLbs / Math.max(1, totalUpliftCapacityLbs)) * 100);

  // 2B. ASCE 7-22 Ch. 30 C&C Zone 3 Roof Corner Uplift (paired heavy HTS20 / M12 gusset hold-downs)
  const cornerStrapTribFt2 = Math.min(16, (50 / 12) * Math.min(clearRafterSpanFt, 8.5) * 0.5);
  const cornerStrapDemandLbs = round1(ccZone3NetPsf * cornerStrapTribFt2);
  const cornerStrapCapacityLbs = isLiveSteel ? 3100 : 2450;
  const cornerUpliftUtilPct = round1((cornerStrapDemandLbs / cornerStrapCapacityLbs) * 100);

  // 3. 5/8" Curb / Pier Hold-Down Anchor Pullout (ACI 318 Ch. 17)
  const overturningMomentFtLbs = Math.round(governingBaseShearLbs * (0.55 * meanRoofHeightFt));
  const anchorCount = Math.max(6, recommendedPierCount);
  const anchorPullDemandLbs = round1(
    netRoofUpliftLbs / anchorCount + overturningMomentFtLbs / Math.max(2, depthZFt * (anchorCount / 2)),
  );
  const anchorCapacityLbs = 3200; // 5/8" HDG epoxy/wedge anchor in 3,000 psi concrete
  const anchorUtilPct = round1((anchorPullDemandLbs / anchorCapacityLbs) * 100);

  // 4. Foundation Soil Bearing Pressure & Pier Sizing (computed prior to global overturning ballast)
  const loadPerPierLbs = totalServiceGravityLbs / recommendedPierCount;
  const minFootingAreaSqFt = loadPerPierLbs / inputs.soilBearingPsf;
  const rawWidthIn = Math.sqrt(Math.max(0.5, minFootingAreaSqFt)) * 12;
  const recommendedFootingWidthIn = Math.max(16, Math.ceil(rawWidthIn / 2) * 2);
  const actualAreaSqFt = (recommendedFootingWidthIn / 12) ** 2;
  const actualBearingPsf = Math.round(loadPerPierLbs / actualAreaSqFt);
  const soilUtilPct = round1((actualBearingPsf / inputs.soilBearingPsf) * 100);

  // Anchored foundation ballast (normal-weight concrete 145 pcf, compacted soil backfill 110 pcf).
  // Included ONLY in global overturning resisting moment (0.6×D), NEVER in above-grade seismic mass.
  const perimeterFt = 2 * (spanXFt + depthZFt);
  let foundationBallastLbs = 0;
  let foundationSystemLabel = '6" RC Slab + Curb';
  if (config.floorType === 'slab') {
    // 6" reinforced slab (72.5 psf) + 12"×12" thickened perimeter grade beam (145 plf)
    foundationBallastLbs = Math.round(metrics.footprintSqFt * 72.5 + perimeterFt * 145);
    foundationSystemLabel = '6" RC Slab + Curb';
  } else if (config.floorType === 'block-curb') {
    // Grouted CMU perimeter curb (110 plf) + 18"×10" continuous strip footing (181 plf) + interior piers
    foundationBallastLbs = Math.round(
      perimeterFt * (110 + 181) + Math.max(0, recommendedPierCount - 4) * 650,
    );
    foundationSystemLabel = 'CMU Curb + Strip Ftg';
  } else {
    // Spread footing piers: pad (min 24×24×12") + 12×12×30" pedestal + 18" compacted soil shelf
    const footingFt = Math.max(2.0, recommendedFootingWidthIn / 12);
    const padConcreteLbs = footingFt * footingFt * 1.0 * 145;
    const stemConcreteLbs = 1.0 * 2.5 * 145;
    const soilOverburdenLbs = Math.max(0, footingFt * footingFt - 1.0) * 1.5 * 110;
    foundationBallastLbs =
      recommendedPierCount * Math.round(padConcreteLbs + stemConcreteLbs + soilOverburdenLbs);
    foundationSystemLabel = 'RC Piers + Backfill';
  }

  // 5. Global Overturning Moment Stability (ASCE 7-22 ASD 0.6×D, Target SF >= 1.50)
  const totalAnchoredDeadLbs = totalDeadLoadLbs + foundationBallastLbs;
  const foundationUpliftResistingLbs = Math.round(0.6 * totalAnchoredDeadLbs);
  const globalUpliftBallastUtilPct = round1(
    (netRoofUpliftLbs / Math.max(1, foundationUpliftResistingLbs)) * 100,
  );
  const resistingMomentFtLbs = Math.round(foundationUpliftResistingLbs * (depthZFt / 2));
  const overturningSafetyFactor = round2(resistingMomentFtLbs / Math.max(1, overturningMomentFtLbs));
  const targetSf = 1.5;
  const overturningUtilPct = round1((targetSf / Math.max(0.1, overturningSafetyFactor)) * 100);

  // 6. 2×6 KD treated SYP #2 Rafter Bending Stress (NDS 2024 ASD, 25" o.c., intermediate girder lines <= 8.5 ft)
  const rafterSpacingFt = 25 / 12;
  const gravityLineLoadPlf = (roofDeadLoadPsf + 15) * rafterSpacingFt; // Dead + JBC roof live 15 psf
  const upliftLineLoadPlf = netRoofUpliftPsf * rafterSpacingFt; // exact 0.6W - 0.6D (4.08 psf offset)
  const governingLineLoadPlf = Math.max(gravityLineLoadPlf, upliftLineLoadPlf);
  const rafterMomentInLbs = (governingLineLoadPlf * clearRafterSpanFt * clearRafterSpanFt * 12) / 8;
  const sectionModulus2x6 = 7.563; // in³ dressed 1.5" × 5.5"
  const fbDemandPsi = round1(rafterMomentInLbs / sectionModulus2x6);
  const fbAllowablePsi = upliftLineLoadPlf > gravityLineLoadPlf ? 1420 : 1240; // adjusted Fb'
  const rafterUtilPct = round1((fbDemandPsi / fbAllowablePsi) * 100);

  const checks: EngineeringCheckItem[] = [
    {
      id: 'seam-shear',
      label: 'M12 Twin-Stile Seam Shear',
      standard: 'NDS 2024 ASD · 4 bolts/seam',
      demand: shearDemandPerBolt,
      capacity: boltCapacityLbs,
      unit: 'lbs/bolt',
      utilizationPct: boltUtilPct,
      status: classifyUtilization(boltUtilPct),
      note: `${resistingSeams} active shear seams resist ${governingBaseShearLbs.toLocaleString()} lbs (${governingLateralMode}).`,
    },
    {
      id: 'roof-uplift',
      label: 'Hurricane Roof Tie-Downs (MWFRS)',
      standard: `ASCE 7-22 Ch. 27 · GCpi +${gcpi.toFixed(2)}`,
      demand: netRoofUpliftLbs,
      capacity: totalUpliftCapacityLbs,
      unit: 'lbs',
      utilizationPct: upliftUtilPct,
      status: classifyUtilization(upliftUtilPct),
      note: `${tieDownCount} ${isLiveSteel ? 'steel-tube' : 'H10A/twin-M12'} ties (${strapCapacityEachLbs.toLocaleString()} lb ASD ea) resist ${netRoofUpliftPsf} psf net (${windUpliftPressureAsdPsf} gross − 4.08 D).`,
    },
    {
      id: 'cc-corner-uplift',
      label: 'Corner Roof Strap (C&C Zone 3)',
      standard: `ASCE 7-22 Ch. 30 · A=${cornerStrapTribFt2.toFixed(1)} ft²`,
      demand: cornerStrapDemandLbs,
      capacity: cornerStrapCapacityLbs,
      unit: 'lbs/corner',
      utilizationPct: cornerUpliftUtilPct,
      status: classifyUtilization(cornerUpliftUtilPct),
      note: `Peak suction Z1 ${ccZone1NetPsf} / Z2 ${ccZone2NetPsf} / Z3 ${ccZone3NetPsf} psf net · Paired ${isLiveSteel ? 'steel gusset' : 'HTS20+M12'} corner tie rated ${cornerStrapCapacityLbs.toLocaleString()} lb ASD.`,
    },
    {
      id: 'global-uplift-ballast',
      label: 'Foundation Uplift Ballast (Liftoff)',
      standard: `ASCE 7-22 0.6D vs 0.6W · ${foundationSystemLabel}`,
      demand: netRoofUpliftLbs,
      capacity: foundationUpliftResistingLbs,
      unit: 'lbs',
      utilizationPct: globalUpliftBallastUtilPct,
      status: classifyUtilization(globalUpliftBallastUtilPct),
      note:
        netRoofUpliftLbs <= foundationUpliftResistingLbs
          ? `0.6×(${totalDeadLoadLbs.toLocaleString()} + ${foundationBallastLbs.toLocaleString()}) = ${foundationUpliftResistingLbs.toLocaleString()} lb resists ${netRoofUpliftLbs.toLocaleString()} lb net roof uplift.`
          : `Net uplift ${netRoofUpliftLbs.toLocaleString()} lb exceeds 0.6×D ballast (${foundationUpliftResistingLbs.toLocaleString()} lb) — switch to RC slab+curb or rock-socketed tension piles.`,
    },
    {
      id: 'curb-anchor',
      label: '5/8" Curb Hold-Down Pullout',
      standard: 'ACI 318 Ch. 17 · 3,000 psi conc.',
      demand: anchorPullDemandLbs,
      capacity: anchorCapacityLbs,
      unit: 'lbs/anchor',
      utilizationPct: anchorUtilPct,
      status: classifyUtilization(anchorUtilPct),
      note: `${anchorCount} pier + perimeter anchors handle combined uplift + overturning tension.`,
    },
    {
      id: 'overturning',
      label: 'Overturning Stability (SF ≥ 1.50)',
      standard: `ASCE 7-22 / JBC · ${foundationSystemLabel}`,
      demand: targetSf,
      capacity: overturningSafetyFactor,
      unit: 'SF',
      utilizationPct: overturningUtilPct,
      status: classifyUtilization(overturningUtilPct),
      note:
        overturningSafetyFactor >= targetSf
          ? `Resisting ${overturningSafetyFactor.toFixed(2)}× overturning (${resistingMomentFtLbs.toLocaleString()} vs ${overturningMomentFtLbs.toLocaleString()} ft·lb · Struct ${totalDeadLoadLbs.toLocaleString()} + Fdn ${foundationBallastLbs.toLocaleString()} lb).`
          : `Resisting ${overturningSafetyFactor.toFixed(2)}× < 1.50 (${resistingMomentFtLbs.toLocaleString()} vs ${overturningMomentFtLbs.toLocaleString()} ft·lb) — Struct ${totalDeadLoadLbs.toLocaleString()} + Fdn ${foundationBallastLbs.toLocaleString()} lb. Add deep deadman piers, tension anchors, or side bracing.`,
    },
    {
      id: 'rafter-bending',
      label: '2×6 Treated SYP #2 Rafter Bending',
      standard: 'NDS 2024 Ch. 4 · 25" o.c.',
      demand: fbDemandPsi,
      capacity: fbAllowablePsi,
      unit: 'psi',
      utilizationPct: rafterUtilPct,
      status: classifyUtilization(rafterUtilPct),
      note: `${clearRafterSpanFt.toFixed(1)} ft clear span (${rafterSpanRows} bay${rafterSpanRows > 1 ? 's' : ''} w/ ${girderLineCount} girder lines); ${governingLineLoadPlf.toFixed(1)} plf governing.`,
    },
    {
      id: 'soil-bearing',
      label: 'Soil Bearing & Pier Footings',
      standard: 'IBC Table 1806.2 / JBC',
      demand: actualBearingPsf,
      capacity: inputs.soilBearingPsf,
      unit: 'psf',
      utilizationPct: soilUtilPct,
      status: classifyUtilization(soilUtilPct),
      note: `${recommendedPierCount} piers @ ${recommendedFootingWidthIn}×${recommendedFootingWidthIn}" sq. spread footings.`,
    },
  ];

  const maxUtilizationPct = round1(Math.max(...checks.map((c) => c.utilizationPct)));
  const overallStatus = classifyUtilization(maxUtilizationPct);

  return {
    inputs,
    enclosureClass,
    gcpi,
    louverBayCount,
    kz,
    kzt,
    kd,
    qzPsf,
    windLatPressureAsdPsf,
    windUpliftPressureAsdPsf,
    netRoofUpliftPsf,
    grossRoofUpliftLbs,
    netRoofUpliftLbs,
    ccZone1NetPsf,
    ccZone2NetPsf,
    ccZone3NetPsf,
    cornerStrapDemandLbs,
    cornerStrapCapacityLbs,
    foundationUpliftResistingLbs,
    totalDeadLoadLbs,
    foundationBallastLbs,
    foundationSystemLabel,
    roofDeadLoadLbs,
    windBaseShearLbs,
    seismicCs,
    seismicBaseShearLbs,
    governingLateralMode,
    governingBaseShearLbs,
    overturningMomentFtLbs,
    resistingMomentFtLbs,
    overturningSafetyFactor,
    recommendedPierCount,
    recommendedFootingWidthIn,
    checks,
    maxUtilizationPct,
    overallStatus,
  };
}

export function generatePeCalcSheetText(
  config: ConfigState,
  metrics: HouseMetrics,
  report: StructuralCalcReport,
  siteSettings: SiteSettings,
): string {
  const preset = HOUSE_PRESETS[config.presetId];
  const dateStr = new Date().toISOString().slice(0, 10);
  const specLabel =
    config.specSystem === 'jackshill-live'
      ? '50×98" Live Spec (3" Galv. Steel Corner Tubes)'
      : '50×90" Locked Timber System (M12 Twin-Stile Joinery)';

  const lines = [
    '========================================================================',
    `${siteSettings.brandName.toUpperCase()} — PRELIMINARY STRUCTURAL CALCULATION PACKAGE`,
    'Reference Codes: ASCE 7-22 · Jamaica Building Code (JBC) · NDS 2024 ASD · ACI 318',
    '========================================================================',
    `Date Generated     : ${dateStr}`,
    `Model / Footprint  : ${preset.name} (${config.presetId === 'one-piece' ? '1 standalone cassette · 0 sq ft footprint' : `${metrics.baysX}×${metrics.baysZ} bays · ${metrics.frontSpanFt} ft × ${metrics.depthSpanFt} ft · ${metrics.footprintSqFt} sq ft`})`,
    `Structural System  : ${specLabel}`,
    `Foundation Type    : ${config.floorType}`,
    `Total Cassettes    : ${metrics.totalCassettes} (${metrics.wallBayCount} wall, ${metrics.upperCassetteCount} upper, ${metrics.roofCassetteCount} roof, ${metrics.floorCassetteCount} floor)`,
    '',
    '1. DESIGN PARAMETERS',
    `   Basic Wind Speed (V)    : ${report.inputs.windSpeedMph} mph (3-sec gust)`,
    `   Exposure Category       : ${report.inputs.exposure} (Kz = ${report.kz})`,
    `   Topographic Factor Kzt  : ${report.kzt} (site slope ${report.inputs.slopePitchDeg}°)`,
    `   Directionality Kd       : ${report.kd}`,
    `   Seismic Spectral SDS    : ${report.inputs.seismicSds} g (Cs = ${report.seismicCs})`,
    `   Allowable Soil Bearing  : ${report.inputs.soilBearingPsf.toLocaleString()} psf`,
    '',
    '2. COMPUTED DEMANDS (ASD)',
    `   Velocity Pressure (qz)  : qz = 0.00256 × Kz × Kzt × Kd × V² = ${report.qzPsf} psf`,
    `   Lateral Wind Pressure   : ${report.windLatPressureAsdPsf} psf (0.6W MWFRS)`,
    `   Roof Uplift (MWFRS)     : ${report.windUpliftPressureAsdPsf} psf gross − 4.08 psf (0.6D) = ${report.netRoofUpliftPsf} psf net (GCpi +${report.gcpi.toFixed(2)}, ${report.enclosureClass})`,
    `   Roof Uplift (C&C Ch.30) : Zone 1 ${report.ccZone1NetPsf} psf | Zone 2 Edge ${report.ccZone2NetPsf} psf | Zone 3 Corner ${report.ccZone3NetPsf} psf net`,
    `   Corner Strap Demand     : ${report.cornerStrapDemandLbs} lb vs ${report.cornerStrapCapacityLbs} lb ASD (paired hold-down)`,
    `   Superstruct Dead (D_s)  : ${report.totalDeadLoadLbs.toLocaleString()} lbs (Roof D = ${report.roofDeadLoadLbs.toLocaleString()} lbs · drives seismic shear)`,
    `   Foundation Ballast (D_f): ${report.foundationBallastLbs.toLocaleString()} lbs (${report.foundationSystemLabel} · overturning & uplift ballast only)`,
    `   Global Liftoff Resist   : 0.6 × (D_s + D_f) = ${report.foundationUpliftResistingLbs.toLocaleString()} lbs vs ${report.netRoofUpliftLbs.toLocaleString()} lbs net uplift`,
    `   Wind Base Shear (0.6W)  : ${report.windBaseShearLbs.toLocaleString()} lbs`,
    `   Seismic Shear (0.7E)    : ${report.seismicBaseShearLbs.toLocaleString()} lbs`,
    `   GOVERNING LATERAL MODE  : ${report.governingLateralMode} (${report.governingBaseShearLbs.toLocaleString()} lbs)`,
    `   Gross / Net Roof Uplift : ${report.grossRoofUpliftLbs.toLocaleString()} lbs gross / ${report.netRoofUpliftLbs.toLocaleString()} lbs net`,
    `   Overturning Moment      : ${report.overturningMomentFtLbs.toLocaleString()} ft·lb (Resisting = ${report.resistingMomentFtLbs.toLocaleString()} ft·lb, SF = ${report.overturningSafetyFactor})`,
    '',
    '3. STRUCTURAL UTILIZATION SUMMARY (DEMAND / CAPACITY)',
    '------------------------------------------------------------------------',
    ...report.checks.map(
      (c) =>
        `   [${c.status.padEnd(8)}] ${c.label.padEnd(32)} ${String(c.demand).padStart(7)} / ${String(c.capacity).padEnd(7)} ${c.unit.padEnd(10)} (${c.utilizationPct.toFixed(1)}%)\n              Std: ${c.standard} — ${c.note}`,
    ),
    '------------------------------------------------------------------------',
    `   GOVERNING RATIO         : ${report.maxUtilizationPct.toFixed(1)}% [${report.overallStatus}]`,
    `   RECOMMENDED FOUNDATION  : ${report.recommendedPierCount} piers @ ${report.recommendedFootingWidthIn}×${report.recommendedFootingWidthIn}" sq. spread footings`,
    '',
    '4. PEJ ENGINEER-OF-RECORD SIGN-OFF & STAMP BLOCK',
    '------------------------------------------------------------------------',
    '   PRELIMINARY SOFTWARE CALCULATION — NOT A FINAL SEALED DOCUMENT.',
    '   Site-specific geotechnical borings, local wind exposure verification,',
    '   and final structural review/seal by a licensed Professional Engineer',
    '   registered with the Professional Engineers Registration Board (PERB',
    '   Jamaica) are required prior to building permit submission or erection.',
    '',
    '   Engineer Name (PEJ) : __________________________________',
    '   PERB Reg. No.       : __________________________________',
    '   Signature & Seal    : __________________________________   Date: ___________',
    '========================================================================',
  ];

  return lines.join('\n');
}
