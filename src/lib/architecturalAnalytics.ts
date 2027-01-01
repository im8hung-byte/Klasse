import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  HOUSE_PRESETS,
  HouseMetrics,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
} from './cassetteMath';
import { getEffectivePiecePrice, SiteSettings } from './siteSettings';

export interface EnvelopePerformance {
  totalPerimeterBays: number;
  daylightRatioPct: number;
  ventilationOpennessPct: number;
  solidPrivacyPct: number;
  totalWeightLbs: number;
  totalWeightKg: number;
  twoPersonCarryTrips: number;
  flatbedLoads: number;
  flatbedUtilizationPct: number;
  concealedM12Bolts: number;
  estimatedCrewDays: number;
  reversibleEquityJmd: number;
  climateRating: 'Balanced Tropical' | 'Daylight Pavilion' | 'Storm-Sheltered' | 'Breeze-First';
}

export interface BagLogistics {
  totalPieces: number;
  totalWeightLbs: number;
  totalWeightKg: number;
  twoPersonCarryTrips: number;
  flatbedLoads: number;
  flatbedUtilizationPct: number;
  concealedM12Bolts: number;
  estimatedAssemblyHours: number;
  totalCostJmd: number;
}

export interface CatalogueStarterKit {
  id: string;
  name: string;
  tagline: string;
  spanLabel: string;
  items: Partial<Record<PieceCode, number>>;
}

export interface PhasedUpgradePlan {
  fromPresetId: PresetId;
  toPresetId: PresetId;
  fromName: string;
  toName: string;
  reusedCassettes: number;
  addedCassettes: number;
  reuseRatePct: number;
  retainedEquityJmd: number;
  incrementalCostJmd: number;
  targetTotalJmd: number;
  targetWeightLbs: number;
  targetFlatbedLoads: number;
  targetCrewDays: number;
}

export interface StructureComparisonRow {
  presetId: PresetId;
  name: string;
  subtitle: string;
  spanFeet: string;
  floorAreaSqFt: number;
  totalCassettes: number;
  wallCassettes: number;
  upperCassettes: number;
  roofCassettes: number;
  totalWeightLbs: number;
  flatbedLoads: number;
  crewDays: number;
  concealedM12Bolts: number;
  exYardSubtotalJmd: number;
  daylightRatioPct: number;
}

const FLATBED_MAX_PIECES = 42;
const FLATBED_MAX_LBS = 4500;
const CASSETTES_PER_CREW_DAY = 18;
const LBS_TO_KG = 0.453592;

export const CATALOGUE_STARTER_KITS: CatalogueStarterKit[] = [
  {
    id: 'kit-privacy-fence',
    name: '6-Bay Privacy Fence Kit',
    tagline: 'Six solid cedar wall modules bolted flush on a concrete curb; later unbolts into house walls.',
    spanLabel: '25.0 ft linear · 6× SO',
    items: { SO: 6 },
  },
  {
    id: 'kit-veranda-deck',
    name: 'Veranda Deck Kit',
    tagline: 'Structural 3/4" ply deck cassettes paired with horizontal oiled-cedar louver windbreaks.',
    spanLabel: '16.7 × 8.3 ft · 8× FL + 4× LV',
    items: { FL: 8, LV: 4 },
  },
  {
    id: 'kit-daylight-upgrade',
    name: 'Daylight & Entry Swap Pack',
    tagline: 'Upgrade solid bays to clear 10mm glass, flush cedar door, and matching clerestories.',
    spanLabel: '3-Bay Facade Upgrade · 2× GL + 1× DR + 3× UP',
    items: { GL: 2, DR: 1, UP: 3 },
  },
  {
    id: 'kit-mini-wall-shell',
    name: 'Studio 4×3 Perimeter Wall Shell',
    tagline: 'All 14 lower cassettes for Studio 4×3 (16.7 × 12.5 ft; add 14 UP + 8 RF later).',
    spanLabel: '16.7 × 12.5 ft · 7× SO + 3× GL + 2× LV + 1× DR + 1× SV',
    items: { SO: 7, GL: 3, LV: 2, DR: 1, SV: 1 },
  },
];

export const COMPARISON_PRESET_ORDER: PresetId[] = [
  'one-piece',
  'front',
  'mini',
  'hall',
  'base',
  'square-40',
];

function getMetricsPieceCounts(metrics: HouseMetrics): Record<PieceCode, number> {
  return {
    SO: metrics.countsByWallType.SO ?? 0,
    GL: metrics.countsByWallType.GL ?? 0,
    DR: metrics.countsByWallType.DR ?? 0,
    LV: metrics.countsByWallType.LV ?? 0,
    SV: metrics.countsByWallType.SV ?? 0,
    UP: metrics.upperCassetteCount ?? 0,
    FL: metrics.floorCassetteCount ?? 0,
    RF: metrics.roofCassetteCount ?? 0,
  };
}

/**
 * Computes physics- and geometry-derived daylight, cross-ventilation, dry weight,
 * concealed M12 edge-bolt count, flatbed haulage, and assembly schedule directly from
 * the active cassette configuration.
 */
export function computeEnvelopePerformance(
  config: ConfigState,
  metrics: HouseMetrics,
): EnvelopePerformance {
  const allWallBays = [
    ...config.walls.front,
    ...config.walls.rear,
    ...config.walls.left,
    ...config.walls.right,
  ];
  const totalPerimeterBays = Math.max(1, allWallBays.length);

  let solidCount = 0;
  let glassCount = 0;
  let louverCount = 0;
  let doorCount = 0;
  let serviceCount = 0;

  for (const bay of allWallBays) {
    if (bay === 'SO') solidCount += 1;
    else if (bay === 'GL') glassCount += 1;
    else if (bay === 'LV') louverCount += 1;
    else if (bay === 'DR') doorCount += 1;
    else if (bay === 'SV') serviceCount += 1;
  }

  // Clerestory band contributes additional high-level daylight (+0.28 weight per glazed upper)
  const upperDaylightBoost = metrics.upperCassetteCount * 0.28;
  const daylightRatioPct = Math.min(
    100,
    Math.round(((glassCount + upperDaylightBoost) / totalPerimeterBays) * 100),
  );
  const ventilationOpennessPct = Math.min(
    100,
    Math.round(((louverCount + doorCount * 0.7 + serviceCount * 0.45) / totalPerimeterBays) * 100),
  );
  const solidPrivacyPct = Math.min(100, Math.round((solidCount / totalPerimeterBays) * 100));

  const counts = getMetricsPieceCounts(metrics);
  const codes: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
  const computedWeightLbs = codes.reduce(
    (sum, code) => sum + counts[code] * PIECE_CATALOGUE[code].weightLbs,
    0,
  );
  const totalWeightLbs = Math.max(computedWeightLbs, metrics.materialsSummary.totalWeightLbs);
  const totalWeightKg = Math.round(totalWeightLbs * LBS_TO_KG);
  const twoPersonCarryTrips = metrics.totalCassettes;

  const loadsByPieces = metrics.totalCassettes / FLATBED_MAX_PIECES;
  const loadsByWeight = totalWeightLbs / FLATBED_MAX_LBS;
  const rawLoads = Math.max(loadsByPieces, loadsByWeight, metrics.totalCassettes > 0 ? 0.1 : 0);
  const flatbedLoads = Math.max(1, Math.ceil(rawLoads));
  const flatbedUtilizationPct = Math.min(100, Math.round((rawLoads / flatbedLoads) * 100));

  const wallSeams = Math.max(0, totalPerimeterBays - (config.walls.right.length > 0 ? 0 : 1));
  const upperSeams = metrics.upperCassetteCount;
  const concealedM12Bolts = Math.max(
    metrics.materialsSummary.edgeBolts,
    wallSeams * 4 + upperSeams * 2,
  );

  const estimatedCrewDays = Math.max(
    0.5,
    Number((metrics.totalCassettes / CASSETTES_PER_CREW_DAY).toFixed(1)),
  );

  let climateRating: EnvelopePerformance['climateRating'] = 'Balanced Tropical';
  if (daylightRatioPct >= 42) {
    climateRating = 'Daylight Pavilion';
  } else if (ventilationOpennessPct >= 34) {
    climateRating = 'Breeze-First';
  } else if (solidPrivacyPct >= 62) {
    climateRating = 'Storm-Sheltered';
  }

  return {
    totalPerimeterBays,
    daylightRatioPct,
    ventilationOpennessPct,
    solidPrivacyPct,
    totalWeightLbs,
    totalWeightKg,
    twoPersonCarryTrips,
    flatbedLoads,
    flatbedUtilizationPct,
    concealedM12Bolts,
    estimatedCrewDays,
    reversibleEquityJmd: metrics.cassettesAndHardwareSubtotalJmd,
    climateRating,
  };
}

/**
 * Computes live carry weight, flatbed utilization, M12 hardware bolts, and assembly time
 * for any custom cassette requisition bag.
 */
export function computeBagLogistics(
  bag: Record<PieceCode, number>,
  siteSettings: SiteSettings,
): BagLogistics {
  const codes: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
  let totalPieces = 0;
  let totalWeightLbs = 0;
  let totalCostJmd = 0;
  let wallPieces = 0;
  let upperPieces = 0;

  for (const code of codes) {
    const qty = Math.max(0, bag[code] ?? 0);
    if (qty === 0) continue;
    totalPieces += qty;
    totalWeightLbs += qty * PIECE_CATALOGUE[code].weightLbs;
    totalCostJmd += qty * getEffectivePiecePrice(code, siteSettings);
    if (code === 'UP') {
      upperPieces += qty;
    } else if (code !== 'FL' && code !== 'RF') {
      wallPieces += qty;
    }
  }

  const totalWeightKg = Math.round(totalWeightLbs * LBS_TO_KG);
  const rawLoads = Math.max(totalPieces / FLATBED_MAX_PIECES, totalWeightLbs / FLATBED_MAX_LBS);
  const flatbedLoads = totalPieces === 0 ? 0 : Math.max(1, Math.ceil(rawLoads));
  const flatbedUtilizationPct =
    flatbedLoads === 0 ? 0 : Math.min(100, Math.round((rawLoads / flatbedLoads) * 100));

  const concealedM12Bolts = Math.max(0, wallPieces - 1) * 4 + Math.max(0, upperPieces - 1) * 2;
  const estimatedAssemblyHours = totalPieces === 0 ? 0 : Math.max(1, Math.round(totalPieces * 0.45));

  return {
    totalPieces,
    totalWeightLbs,
    totalWeightKg,
    twoPersonCarryTrips: totalPieces,
    flatbedLoads,
    flatbedUtilizationPct,
    concealedM12Bolts,
    estimatedAssemblyHours,
    totalCostJmd,
  };
}

/**
 * Generates an accurate side-by-side matrix of all 6 modular architectural presets using
 * canonical BOM pricing and physics-derived logistics.
 */
export function buildStructureComparisonMatrix(
  siteSettings: SiteSettings,
  specSystem: ConfigState['specSystem'] = 'locked-timber',
): StructureComparisonRow[] {
  return COMPARISON_PRESET_ORDER.map((presetId) => {
    const cfg = createInitialConfig(presetId, specSystem);
    const metrics = computeHouseMetrics(cfg, {
      piecePrices: siteSettings.piecePrices,
      taxRatePct: siteSettings.taxRatePct,
    });
    const perf = computeEnvelopePerformance(cfg, metrics);
    const preset = HOUSE_PRESETS[presetId];
    const spanXFt = Number(metrics.frontSpanFt.toFixed(1));
    const spanZFt = Number(metrics.depthSpanFt.toFixed(1));

    return {
      presetId,
      name: preset.name,
      subtitle: preset.subtitle,
      spanFeet: metrics.baysZ > 0 ? `${spanXFt} × ${spanZFt} ft` : `${spanXFt} ft linear`,
      floorAreaSqFt: Math.round(metrics.footprintSqFt),
      totalCassettes: metrics.totalCassettes,
      wallCassettes: metrics.wallBayCount,
      upperCassettes: metrics.upperCassetteCount,
      roofCassettes: metrics.roofCassetteCount,
      totalWeightLbs: perf.totalWeightLbs,
      flatbedLoads: perf.flatbedLoads,
      crewDays: perf.estimatedCrewDays,
      concealedM12Bolts: perf.concealedM12Bolts,
      exYardSubtotalJmd: metrics.cassettesAndHardwareSubtotalJmd,
      daylightRatioPct: perf.daylightRatioPct,
    };
  });
}

/**
 * Calculates exact reusable cassette equity when unbolting a smaller structure and expanding
 * it into a larger target structure along the 50-inch grid.
 */
export function computePhasedUpgradePlan(
  fromPresetId: PresetId,
  toPresetId: PresetId,
  siteSettings: SiteSettings,
  specSystem: ConfigState['specSystem'] = 'locked-timber',
): PhasedUpgradePlan {
  const fromCfg = createInitialConfig(fromPresetId, specSystem);
  const toCfg = createInitialConfig(toPresetId, specSystem);
  const fromMetrics = computeHouseMetrics(fromCfg, {
    piecePrices: siteSettings.piecePrices,
    taxRatePct: siteSettings.taxRatePct,
  });
  const toMetrics = computeHouseMetrics(toCfg, {
    piecePrices: siteSettings.piecePrices,
    taxRatePct: siteSettings.taxRatePct,
  });
  const toPerf = computeEnvelopePerformance(toCfg, toMetrics);

  const fromCounts = getMetricsPieceCounts(fromMetrics);
  const toCounts = getMetricsPieceCounts(toMetrics);
  const codes: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
  let reusedCassettes = 0;
  let retainedEquityJmd = 0;

  for (const code of codes) {
    const reusable = Math.min(fromCounts[code], toCounts[code]);
    reusedCassettes += reusable;
    retainedEquityJmd += reusable * getEffectivePiecePrice(code, siteSettings);
  }

  // Clamp retained equity so it never exceeds target cassettes & hardware subtotal
  retainedEquityJmd = Math.min(retainedEquityJmd, toMetrics.cassettesAndHardwareSubtotalJmd);
  const addedCassettes = Math.max(0, toMetrics.totalCassettes - reusedCassettes);
  const reuseRatePct =
    fromMetrics.totalCassettes > 0
      ? Math.min(100, Math.round((reusedCassettes / fromMetrics.totalCassettes) * 100))
      : 0;
  const incrementalCostJmd = Math.max(
    0,
    toMetrics.cassettesAndHardwareSubtotalJmd - retainedEquityJmd,
  );

  return {
    fromPresetId,
    toPresetId,
    fromName: HOUSE_PRESETS[fromPresetId].name,
    toName: HOUSE_PRESETS[toPresetId].name,
    reusedCassettes,
    addedCassettes,
    reuseRatePct,
    retainedEquityJmd,
    incrementalCostJmd,
    targetTotalJmd: toMetrics.cassettesAndHardwareSubtotalJmd,
    targetWeightLbs: toPerf.totalWeightLbs,
    targetFlatbedLoads: toPerf.flatbedLoads,
    targetCrewDays: toPerf.estimatedCrewDays,
  };
}
