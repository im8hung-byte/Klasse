/**
 * Single Authoritative Model & Kit Registry
 *
 * Unifies all 6 canonical modular house structures and 3 starter/repurpose kits
 * from a single mathematical and visual source of truth:
 *  - Exact model names, grid spans, and dimensions
 *  - Exact front, right, rear, and left bay sequences
 *  - Exact lower, upper, roof, and total cassette counts (computed live)
 *  - Exact baseline JMD pricing (computed live)
 *  - Verified architectural photography and 1:1 orthographic SVG schematics
 */

import {
  BAY_WIDTH_IN,
  CASSETTE_DEPTH_IN,
  computeHouseMetrics,
  computeRoofRows,
  createInitialConfig,
  HOUSE_PRESETS,
  PieceCode,
  PresetId,
  ROOF_PITCH_SLOPE,
  SpecSystemId,
  UPPER_HEIGHT_IN,
  WallBayType,
  WallSide,
} from './cassetteMath';
import {
  HOUSE_MEDIA,
  MediaAsset,
  PRESET_EXTERIOR_PHOTOS,
  VERIFIED_SCHEMATICS,
  VerifiedSchematicSet,
} from './mediaAssets';
import {
  DEFAULT_SITE_SETTINGS,
  getEffectivePiecePrice,
  SiteSettings,
} from './siteSettings';

export const CHASSIS_SPEC = Object.freeze({
  bayWidthIn: BAY_WIDTH_IN,
  lowerHeightLockedIn: 90,
  lowerHeightLiveIn: 98,
  upperHeightIn: UPPER_HEIGHT_IN,
  depthIn: CASSETTE_DEPTH_IN,
  dadoGrooveIn: 0.502,
  roofSlopeRatio: ROOF_PITCH_SLOPE,
  roofSlopePct: 2,
  gutterSizeIn: 6,
  perimeterBolts: 'Concealed M12 stainless edge bolts (zero exterior face fasteners)',
});

export const CANONICAL_MODEL_ORDER: readonly PresetId[] = Object.freeze([
  'one-piece',
  'front',
  'mini',
  'hall',
  'base',
  'square-40',
]);

export interface AuthoritativeModelSpec {
  id: PresetId;
  name: string;
  category: 'residence' | 'pavilion' | 'repurpose';
  baysX: number;
  baysZ: number;
  isOpenRun: boolean;
  allowRotation: boolean;
  frontSpanIn: number;
  depthSpanIn: number;
  frontSpanFt: number;
  depthSpanFt: number;
  footprintSqFt: number;
  roofRowsLocked: number;
  walls: Readonly<Record<WallSide, readonly WallBayType[]>>;
  frontSequence: string;
  counts: Readonly<{
    lower: number;
    upper: number;
    floor: number;
    roof: number;
    total: number;
    cornerTubes: number;
  }>;
  baseExYardJmd: number;
  subtitle: string;
  description: string;
  heroPhoto: MediaAsset;
  schematics: VerifiedSchematicSet;
}

export interface AuthoritativeKitSpec {
  id: 'fence-6bay' | 'deck-veranda' | 'studio-shell';
  name: string;
  category: 'repurpose';
  linkedPresetId: PresetId;
  baysX: number;
  baysZ: number;
  spanLabel: string;
  pieceBreakdown: Readonly<Partial<Record<PieceCode, number>>>;
  totalCassettes: number;
  frameRule: string;
  photo: MediaAsset;
}

export function formatBaySequence(bays: readonly WallBayType[]): string {
  return bays.join(' · ');
}

function classifyModelCategory(id: PresetId): 'residence' | 'pavilion' | 'repurpose' {
  if (id === 'base' || id === 'square-40') return 'residence';
  if (id === 'one-piece') return 'repurpose';
  return 'pavilion';
}

function buildAuthoritativeModel(id: PresetId): AuthoritativeModelSpec {
  const preset = HOUSE_PRESETS[id];
  const cfg = createInitialConfig(id, 'locked-timber');
  const metrics = computeHouseMetrics(cfg);
  const roofRowsLocked = preset.defaultRoof
    ? computeRoofRows(metrics.depthSpanIn, metrics.lowerHeightIn)
    : 0;

  return Object.freeze({
    id,
    name: preset.name,
    category: classifyModelCategory(id),
    baysX: preset.baysX,
    baysZ: preset.baysZ,
    isOpenRun: Boolean(preset.isOpenRun),
    allowRotation: preset.allowRotation,
    frontSpanIn: metrics.frontSpanIn,
    depthSpanIn: metrics.depthSpanIn,
    frontSpanFt: metrics.frontSpanFt,
    depthSpanFt: metrics.depthSpanFt,
    footprintSqFt: metrics.footprintSqFt,
    roofRowsLocked,
    walls: Object.freeze({
      front: Object.freeze([...preset.walls.front]),
      right: Object.freeze([...preset.walls.right]),
      rear: Object.freeze([...preset.walls.rear]),
      left: Object.freeze([...preset.walls.left]),
    }),
    frontSequence: formatBaySequence(preset.walls.front),
    counts: Object.freeze({
      lower: metrics.wallBayCount,
      upper: metrics.upperCassetteCount,
      floor: metrics.floorCassetteCount,
      roof: metrics.roofCassetteCount,
      total: metrics.totalCassettes,
      cornerTubes: metrics.cornerTubeCount,
    }),
    baseExYardJmd: metrics.cassettesAndHardwareSubtotalJmd,
    subtitle: preset.subtitle,
    description: preset.description,
    heroPhoto: PRESET_EXTERIOR_PHOTOS[id],
    schematics: VERIFIED_SCHEMATICS[id],
  });
}

export const AUTHORITATIVE_MODELS: Readonly<Record<PresetId, AuthoritativeModelSpec>> =
  Object.freeze({
    'one-piece': buildAuthoritativeModel('one-piece'),
    front: buildAuthoritativeModel('front'),
    mini: buildAuthoritativeModel('mini'),
    hall: buildAuthoritativeModel('hall'),
    base: buildAuthoritativeModel('base'),
    'square-40': buildAuthoritativeModel('square-40'),
  });

export const AUTHORITATIVE_MODEL_LIST: readonly AuthoritativeModelSpec[] = Object.freeze(
  CANONICAL_MODEL_ORDER.map((id) => AUTHORITATIVE_MODELS[id]),
);

export const AUTHORITATIVE_KITS: readonly AuthoritativeKitSpec[] = Object.freeze([
  Object.freeze({
    id: 'fence-6bay',
    name: '6-Bay Privacy Fence Kit',
    category: 'repurpose',
    linkedPresetId: 'one-piece',
    baysX: 6,
    baysZ: 1,
    spanLabel: '6 × 1 Bays · 25.0 ft linear · 6 × SO',
    pieceBreakdown: Object.freeze({ SO: 6 }),
    totalCassettes: 6,
    frameRule: '6 × SO solid cedar cassettes',
    photo: HOUSE_MEDIA.fenceRepurpose,
  }),
  Object.freeze({
    id: 'deck-veranda',
    name: 'Veranda Deck Kit',
    category: 'repurpose',
    linkedPresetId: 'mini',
    baysX: 4,
    baysZ: 2,
    spanLabel: '4 × 2 Bays · 16.7 × 8.3 ft · 8 FL + 4 LV',
    pieceBreakdown: Object.freeze({ FL: 8, LV: 4 }),
    totalCassettes: 12,
    frameRule: '8 × FL floor + 4 × LV louver',
    photo: HOUSE_MEDIA.deckRepurpose,
  }),
  Object.freeze({
    id: 'studio-shell',
    name: 'Studio 4×3 Perimeter Wall Shell',
    category: 'repurpose',
    linkedPresetId: 'mini',
    baysX: 4,
    baysZ: 3,
    spanLabel: '4 × 3 Bays · 16.7 × 12.5 ft · 14 lower pcs',
    pieceBreakdown: Object.freeze({ SO: 8, GL: 3, LV: 1, DR: 1, SV: 1 }),
    totalCassettes: 14,
    frameRule: '14 lower perimeter cassettes (8 SO · 3 GL · 1 LV · 1 DR · 1 SV)',
    photo: HOUSE_MEDIA.miniVeranda,
  }),
]);

export function getAuthoritativeModel(id: PresetId): AuthoritativeModelSpec {
  return AUTHORITATIVE_MODELS[id];
}

export function getAuthoritativeModelPrice(
  id: PresetId,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
  specSystem: SpecSystemId = 'locked-timber',
): number {
  const metrics = computeHouseMetrics(createInitialConfig(id, specSystem), {
    piecePrices: settings.piecePrices,
    taxRatePct: settings.taxRatePct,
  });
  return metrics.cassettesAndHardwareSubtotalJmd;
}

export function getAuthoritativeKitPrice(
  kit: AuthoritativeKitSpec,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): number {
  let total = 0;
  for (const [code, qty] of Object.entries(kit.pieceBreakdown)) {
    if (qty && qty > 0) {
      total += getEffectivePiecePrice(code as PieceCode, settings) * qty;
    }
  }
  return total;
}
