/**
 * Pure domain calculations for the Jack's Hill / Modular Timber Studio modular
 * timber-cassette house system, DXF CAD export, and hillside site engineering.
 */

export type SpecSystemId = 'locked-timber' | 'jackshill-live';

export type WallBayType = 'SO' | 'GL' | 'LV' | 'DR' | 'SV';

/** Strictly level 50 × 26 × 3.5" upper clerestory cassette variants (never changes size). */
export type UpperBayType = 'UG' | 'UL' | 'US';

/** Modular 50" roof cassette variants (RF family — never changes size). */
export type RoofBayType = 'ZN' | 'SK' | 'IN';

/** Modular 50" floor cassette variants (FL family — never changes size). */
export type FloorBayType = 'PL' | 'CD' | 'CN';

export type PieceCode = WallBayType | 'UP' | 'FL' | 'RF';

export type FloorType = 'slab' | 'block-curb' | 'ply-cassettes';

export type PresetId = 'one-piece' | 'mini' | 'front' | 'hall' | 'base' | 'square-40';

export type WallSide = 'front' | 'right' | 'rear' | 'left';

export type SunPresetId = 'morning' | 'midday' | 'golden' | 'dusk';

export type SitePlacementMode = 'hillside' | 'deck' | 'fence';

export type InteriorPartitionLayout =
  | 'open'
  | 'studio-wetcore'
  | 'two-bedroom'
  | 'architect-office';

export interface InteriorPartitionSegment {
  id: string;
  axis: 'x' | 'z';
  /** Grid line index measured from left (-X) for axis='z' or rear (-Z) for axis='x'. */
  lineIndex: number;
  startBay: number;
  endBay: number;
  bayTypes: WallBayType[];
  label: string;
}

export interface PieceSpec {
  code: PieceCode;
  name: string;
  shortLabel: string;
  category: 'wall' | 'opening' | 'structural';
  priceJmd: number;
  widthIn: number;
  heightInLocked: number;
  heightInLive: number;
  depthIn: number;
  weightLbs: number;
  rValue: string;
  specLine: string;
  description: string;
  useCase: string;
  isWallBay: boolean;
}

export interface HousePreset {
  id: PresetId;
  name: string;
  subtitle: string;
  description: string;
  baysX: number;
  baysZ: number;
  isOpenRun?: boolean;
  defaultUpperRow: boolean;
  defaultUpperMode: 'none' | 'front-only' | 'perimeter';
  defaultFloor: FloorType;
  defaultRoof: boolean;
  verandaNote: string;
  referenceLivePriceJmd: number | null;
  referenceLiveNote: string;
  walls: Record<WallSide, WallBayType[]>;
}

export interface SiteAllowances {
  includeFoundation: boolean;
  includeHaulage: boolean;
  includeFastenersAndSealants: boolean;
  includeGctTax: boolean;
}

export interface BomLineItem {
  label: string;
  quantity: number;
  unitPriceJmd: number;
  subtotalJmd: number;
  category: 'wall' | 'upper' | 'floor' | 'roof' | 'hardware' | 'allowance';
}

export interface HouseMetrics {
  specSystem: SpecSystemId;
  baysX: number;
  baysZ: number;
  bayWidthIn: number;
  lowerHeightIn: number;
  upperHeightIn: number;
  frontSpanIn: number;
  depthSpanIn: number;
  frontSpanFt: number;
  depthSpanFt: number;
  footprintSqFt: number;
  wallBayCount: number;
  interiorPartitionCount: number;
  upperCassetteCount: number;
  floorCassetteCount: number;
  roofCassetteCount: number;
  totalCassettes: number;
  cornerTubeCount: number;
  countsByWallType: Record<WallBayType, number>;
  infillRatios: {
    solidPct: number;
    louverPct: number;
    glazedAndDoorPct: number;
  };
  materialsSummary: {
    plywoodSheets: number;
    timberSticks2x4x16: number;
    edgeBolts: number;
    zincSheets: number;
    glazedOpenings: number;
    hinges: number;
    estimatedShopDays: number;
    totalWeightLbs: number;
  };
  bomItems: BomLineItem[];
  cassettesAndHardwareSubtotalJmd: number;
  allowancesSubtotalJmd: number;
  gctTaxJmd: number;
  grandTotalJmd: number;
  costPerSqFtJmd: number;
}

export interface SiteEngineeringCheck {
  pitchDeg: number;
  slopeStatus: 'PASS' | 'REVIEW';
  slopeNote: string;
  bearingStatus: 'PASS';
  bearingNote: string;
  drainageStatus: 'PASS';
  drainageNote: string;
  carryStatus: 'PASS' | 'REVIEW';
  carryNote: string;
  cutFillEstimateYards: number;
  recommendedFoundation: string;
}

export const BAY_WIDTH_IN = 50;
export const UPPER_HEIGHT_IN = 26;
export const CASSETTE_DEPTH_IN = 3.5;
export const ROOF_PITCH_SLOPE = 0.02; // Exact 2% mono-slope fall toward rear 6" galvanized gutter
export const CORNER_TUBE_PRICE_JMD = 16495;

/** Canonical number of modular 50"×90"/98" roof (or floor) cassette rows covering a house depth. */
export function computeRoofRows(depthSpanIn: number, lowerHeightIn: number): number {
  return Math.max(1, Math.ceil(depthSpanIn / Math.max(1, lowerHeightIn)));
}

export const JAMAICAN_PARISHES = [
  'Kingston',
  'St Andrew',
  'St Thomas',
  'Portland',
  'St Mary',
  'St Ann',
  'Trelawny',
  'St James',
  'Hanover',
  'Westmoreland',
  'St Elizabeth',
  'Manchester',
  'Clarendon',
  'St Catherine',
] as const;

export const PIECE_CATALOGUE: Record<PieceCode, PieceSpec> = {
  SO: {
    code: 'SO',
    name: 'Solid wall',
    shortLabel: 'Solid',
    category: 'wall',
    priceJmd: 24355,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 96,
    rValue: 'R-13 batt / R-19 foam',
    specLine: 'KD treated SYP #2 frame with ½" oiled cedar-face ply in 0.502" dado; zero face bolts',
    description:
      '½" cedar-face structural plywood compression-fit into four routed KD treated SYP #2 2×4 perimeter members. Concealed rear-cavity M12 edge bolts only.',
    useCase: 'Primary wall bay, privacy fence, or deck screen',
    isWallBay: true,
  },
  GL: {
    code: 'GL',
    name: 'Glazed wall',
    shortLabel: 'Glazed',
    category: 'opening',
    priceJmd: 50935,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 112,
    rValue: 'Tempered 10mm lite',
    specLine: 'KD treated SYP #2 2×4 frame with dark-bronze anodized 6063-T5 glazing channel',
    description:
      '10mm clear tempered glass seated in slim dark-bronze anodized 6063-T5 U-channel inside the locked 50-inch timber chassis.',
    useCase: 'Daylight wall, hillside view bay, or shower enclosure',
    isWallBay: true,
  },
  LV: {
    code: 'LV',
    name: 'Cedar louver',
    shortLabel: 'Louver',
    category: 'opening',
    priceJmd: 34800,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 92,
    rValue: 'Passive airflow',
    specLine: 'Fixed horizontal oiled cedar slats for trade-wind cross-ventilation',
    description:
      'Horizontal oiled cedar louver blades inset within the same 50-inch timber chassis for passive tropical cross-ventilation.',
    useCase: 'Trade-wind airflow, veranda breeze wall, shaded bay',
    isWallBay: true,
  },
  DR: {
    code: 'DR',
    name: 'Inset door',
    shortLabel: 'Door',
    category: 'opening',
    priceJmd: 51592,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 115,
    rValue: '3 stainless hinges',
    specLine: 'Reinforced timber cassette leaf, mortise latch, and architectural hinges',
    description:
      'Full-height inset door leaf hung on three architectural hinges within a reinforced 2×4 cassette frame.',
    useCase: 'Primary entry, courtyard threshold, or room passage',
    isWallBay: true,
  },
  SV: {
    code: 'SV',
    name: 'Service wall',
    shortLabel: 'Service',
    category: 'wall',
    priceJmd: 25019,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 102,
    rValue: 'Plumbing & conduit chase',
    specLine: 'Removable service face for wet-wall plumbing and electrical risers',
    description:
      'Wet-wall timber cassette framed for concealed plumbing chases, electrical risers, and outdoor shower manifolds.',
    useCase: 'Kitchen wet wall, bath core, or outdoor shower',
    isWallBay: true,
  },
  UP: {
    code: 'UP',
    name: 'Upper clerestory',
    shortLabel: 'Upper',
    category: 'opening',
    priceJmd: 11717,
    widthIn: 50,
    heightInLocked: 26,
    heightInLive: 26,
    depthIn: 3.5,
    weightLbs: 38,
    rValue: 'Strictly level datum',
    specLine: 'Level 50 × 26 × 3½ in clerestory unit stacked flush over lower stiles',
    description:
      'Strictly level 50 × 26 × 3½ in clerestory cassette stacked flush above lower stiles; zero tapered or wedged bays.',
    useCase: 'High-level daylighting, stack ventilation, clear ceiling datum',
    isWallBay: false,
  },
  FL: {
    code: 'FL',
    name: 'Floor, ply',
    shortLabel: 'Floor',
    category: 'structural',
    priceJmd: 24355,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 108,
    rValue: 'Flush diaphragm deck',
    specLine: 'Structural 3/4 in plywood flush-recessed onto 2×4 timber joists',
    description:
      'Flush plywood deck cassette bolted edge-to-edge for pier or sloped-track builds when no concrete slab is poured.',
    useCase: 'Elevated timber platform or veranda deck',
    isWallBay: false,
  },
  RF: {
    code: 'RF',
    name: 'Roof, zinc',
    shortLabel: 'Roof',
    category: 'structural',
    priceJmd: 20853,
    widthIn: 50,
    heightInLocked: 90,
    heightInLive: 98,
    depthIn: 3.5,
    weightLbs: 88,
    rValue: 'Two-groove side lap',
    specLine: '26-ga corrugated galvanized zinc, concealed side-clip lap; zero exposed face screws',
    description:
      'Modular roof cassette capped with 26-gauge corrugated galvanized zinc, two-groove side lap, and concealed clip fastening.',
    useCase: 'Weather shield set cleanly above the level wall/frieze datum',
    isWallBay: false,
  },
};

export const WALL_BAY_CYCLE: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];
export const UPPER_BAY_CYCLE: UpperBayType[] = ['UG', 'UL', 'US'];
export const ROOF_BAY_CYCLE: RoofBayType[] = ['ZN', 'SK', 'IN'];
export const FLOOR_BAY_CYCLE: FloorBayType[] = ['PL', 'CD', 'CN'];

export const UPPER_VARIANT_META: Record<
  UpperBayType,
  { code: UpperBayType; name: string; shortLabel: string; upchargeJmd: number }
> = {
  UG: { code: 'UG', name: 'Glazed Clerestory (50×26")', shortLabel: 'Glass', upchargeJmd: 0 },
  UL: { code: 'UL', name: 'Cedar Louver Clerestory (50×26")', shortLabel: 'Louver', upchargeJmd: 3200 },
  US: { code: 'US', name: 'Solid Cedar Clerestory (50×26")', shortLabel: 'Solid', upchargeJmd: 0 },
};

export const ROOF_VARIANT_META: Record<
  RoofBayType,
  { code: RoofBayType; name: string; shortLabel: string; upchargeJmd: number }
> = {
  ZN: { code: 'ZN', name: 'Corrugated Zinc Roof Cassette', shortLabel: 'Zinc', upchargeJmd: 0 },
  SK: { code: 'SK', name: 'Daylight Skylight Roof Cassette', shortLabel: 'Skylight', upchargeJmd: 8500 },
  IN: { code: 'IN', name: 'Insulated Cedar Soffit Roof Cassette', shortLabel: 'Insulated', upchargeJmd: 5200 },
};

export const FLOOR_VARIANT_META: Record<
  FloorBayType,
  { code: FloorBayType; name: string; shortLabel: string; upchargeJmd: number }
> = {
  PL: { code: 'PL', name: 'Structural CDX Ply Floor Cassette', shortLabel: 'Ply Deck', upchargeJmd: 0 },
  CD: { code: 'CD', name: 'Oiled Cedar Slatted Floor Cassette', shortLabel: 'Cedar Deck', upchargeJmd: 4400 },
  CN: { code: 'CN', name: 'Honed Concrete Inlay Floor Cassette', shortLabel: 'Honed Curb', upchargeJmd: 6200 },
};

export const HOUSE_PRESETS: Record<PresetId, HousePreset> = {
  'one-piece': {
    id: 'one-piece',
    name: 'One piece',
    subtitle: '1 bay · 4.2 ft wide',
    description:
      'A single standalone Neueklasse cassette—the unit you can carry up a hillside track, learn, and bolt into a larger wall later.',
    baysX: 1,
    baysZ: 0,
    isOpenRun: true,
    defaultUpperRow: false,
    defaultUpperMode: 'none',
    defaultFloor: 'block-curb',
    defaultRoof: false,
    verandaNote: '50 × 90 in (Locked Timber) or 50 × 98 in (Jack’s Hill Live)',
    referenceLivePriceJmd: 24355,
    referenceLiveNote: 'One solid cassette. Site, carry, and tax excluded.',
    walls: {
      front: ['SO'],
      right: [],
      rear: [],
      left: [],
    },
  },
  mini: {
    id: 'mini',
    name: 'Mini',
    subtitle: '4 × 3 bays · 16.7 ft span (20 × 20 ft veranda line)',
    description:
      'A self-contained studio pavilion inside a 20 × 20 ft veranda line. Compact enough to stage on a hillside clearing and expand room by room.',
    baysX: 4,
    baysZ: 3,
    defaultUpperRow: true,
    defaultUpperMode: 'perimeter',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote: '16.7 ft bay span across front; 20 × 20 ft inside veranda drip line.',
    referenceLivePriceJmd: null,
    referenceLiveNote: 'Computed live from exact 50-inch bay, perimeter clerestory, and 2-row roof cassette counts.',
    walls: {
      front: ['GL', 'DR', 'GL', 'LV'],
      right: ['SO', 'LV', 'SO'],
      rear: ['SO', 'SV', 'SO', 'SO'],
      left: ['SO', 'GL', 'SO'],
    },
  },
  front: {
    id: 'front',
    name: 'Front',
    subtitle: '5 bays · 20.8–22 ft linear run',
    description:
      'A five-bay linear veranda wall or pavilion front with short uppers and zinc cover—ideal for a hillside studio porch or boundary run.',
    baysX: 5,
    baysZ: 0,
    isOpenRun: true,
    defaultUpperRow: true,
    defaultUpperMode: 'front-only',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote:
      '5 × 50" = 250 in (20 ft 10 in net bays; ~22 ft with edge trim). No corner tubes.',
    referenceLivePriceJmd: null,
    referenceLiveNote: 'Open non-habitable linear veranda/screen run: 5 lower bays + 5 uppers + 5 canopy roof bays (requires post bracing for free-standing wind loads).',
    walls: {
      front: ['SO', 'GL', 'DR', 'GL', 'LV'],
      right: [],
      rear: [],
      left: [],
    },
  },
  hall: {
    id: 'hall',
    name: 'Hall',
    subtitle: '7 × 4 bays · 29.2 × 16.7 ft',
    description:
      'A wide tropical pavilion seven bays long and four bays deep, with one glazed long elevation catching cross-breeze and hill views.',
    baysX: 7,
    baysZ: 4,
    defaultUpperRow: true,
    defaultUpperMode: 'perimeter',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote: '7 × 50" = 29 ft 2 in long by 4 × 50" = 16 ft 8 in deep.',
    referenceLivePriceJmd: null,
    referenceLiveNote: 'Computed live: 22 lower bays + 22 perimeter uppers + 21 modular roof cassettes (3 rows × 7 cols).',
    walls: {
      front: ['GL', 'GL', 'DR', 'GL', 'GL', 'LV', 'SO'],
      right: ['SO', 'LV', 'GL', 'SO'],
      rear: ['SO', 'SO', 'SV', 'SV', 'SO', 'LV', 'SO'],
      left: ['SO', 'LV', 'SO', 'SO'],
    },
  },
  base: {
    id: 'base',
    name: 'Base',
    subtitle: '9 × 7 bays · 37.5 × 29.2 ft (40 ft span fit)',
    description:
      'The flagship Jack’s Hill family residence sized for a 40-foot span—nine bays across the front by seven bays deep with full clerestory light.',
    baysX: 9,
    baysZ: 7,
    defaultUpperRow: true,
    defaultUpperMode: 'perimeter',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote:
      '9 × 50" = 37 ft 6 in bay run (fits inside 40 ft slab with 15 in clearance per side).',
    referenceLivePriceJmd: null,
    referenceLiveNote: 'Computed live: 32 lower bays + 32 perimeter uppers + 36 modular roof cassettes (4 rows × 9 cols) = 100 cassettes ex-slab.',
    walls: {
      front: ['SO', 'SO', 'SO', 'GL', 'DR', 'GL', 'LV', 'LV', 'LV'],
      right: ['SO', 'LV', 'SO', 'GL', 'LV', 'SO', 'SO'],
      rear: ['SO', 'SO', 'SV', 'SV', 'DR', 'SV', 'SV', 'SO', 'SO'],
      left: ['SO', 'LV', 'GL', 'SO', 'LV', 'SO', 'SO'],
    },
  },
  'square-40': {
    id: 'square-40',
    name: '40 × 40 Square',
    subtitle: '9 × 9 bays · 37.5 × 37.5 ft (40 ft curb)',
    description:
      'The reconciled 40′ × 40′ single-story square timber-cassette residence: nine uniform 50-inch bays per facade with a strictly level perimeter clerestory.',
    baysX: 9,
    baysZ: 9,
    defaultUpperRow: true,
    defaultUpperMode: 'perimeter',
    defaultFloor: 'block-curb',
    defaultRoof: true,
    verandaNote:
      '9 uniform 50" bays per side = 37 ft 6 in bay grid inside a 40′ × 40′ concrete block curb & gravel apron.',
    referenceLivePriceJmd: null,
    referenceLiveNote:
      'Master Prompt true 9 × 9 bay square configuration (50% solid / 25% louvers / 25% glazing & doors).',
    walls: {
      front: ['SO', 'LV', 'SO', 'SO', 'DR', 'GL', 'GL', 'LV', 'SO'],
      right: ['SO', 'LV', 'GL', 'SO', 'LV', 'SO', 'GL', 'LV', 'SO'],
      rear: ['SO', 'SO', 'LV', 'SV', 'DR', 'SV', 'LV', 'SO', 'SO'],
      left: ['SO', 'GL', 'SO', 'LV', 'SO', 'SO', 'GL', 'LV', 'SO'],
    },
  },
};

export interface ConfigState {
  specSystem: SpecSystemId;
  presetId: PresetId;
  walls: Record<WallSide, WallBayType[]>;
  /** Per-bay hot-swappable upper clerestory cassettes (50 × 26 × 3.5" invariant). */
  upperWalls?: Record<WallSide, UpperBayType[]>;
  /** Per-column hot-swappable modular 50" roof cassettes (RF family). */
  roofBays?: RoofBayType[];
  /** Per-column hot-swappable modular 50" floor cassettes (FL family). */
  floorBays?: FloorBayType[];
  floorType: FloorType;
  upperRow: boolean;
  roofOn: boolean;
  interiorLayout?: InteriorPartitionLayout;
  allowances: SiteAllowances;
}

export const INTERIOR_LAYOUT_OPTIONS: {
  id: InteriorPartitionLayout;
  label: string;
  summary: string;
}[] = [
  {
    id: 'open',
    label: 'Open Plan',
    summary: 'Clear-span interior volume with zero interior partitions',
  },
  {
    id: 'studio-wetcore',
    label: 'Studio + Wet Core',
    summary: 'Rear SV plumbing & bath enclosure with inset DR passage',
  },
  {
    id: 'two-bedroom',
    label: '2-Bedroom Split',
    summary: 'Acoustic cedar bedroom spine + rear SV bath wet-core',
  },
  {
    id: 'architect-office',
    label: 'Studio + Office',
    summary: 'Dedicated drafting room partition + rear SV kitchenette core',
  },
];

/**
 * Generates grid-locked 50-inch interior partition & wet-core runs inside an
 * enclosed pavilion without ever modifying the exterior cassette envelope.
 */
export function getInteriorPartitionSegments(
  layout: InteriorPartitionLayout | undefined,
  baysX: number,
  baysZ: number,
): InteriorPartitionSegment[] {
  if (!layout || layout === 'open' || baysZ < 2 || baysX < 3) {
    return [];
  }

  const segments: InteriorPartitionSegment[] = [];

  if (layout === 'studio-wetcore') {
    const coreWidth = Math.min(2, Math.max(1, baysX - 2));
    const coreDepth = Math.min(2, baysZ - 1);
    segments.push({
      id: 'wetcore-front',
      axis: 'x',
      lineIndex: coreDepth,
      startBay: 0,
      endBay: coreWidth,
      bayTypes: coreWidth === 2 ? ['SV', 'DR'] : ['DR'],
      label: 'Bath & Kitchen Wet-Core Front',
    });
    segments.push({
      id: 'wetcore-side',
      axis: 'z',
      lineIndex: coreWidth,
      startBay: 0,
      endBay: coreDepth,
      bayTypes: Array.from({ length: coreDepth }, () => 'SV' as WallBayType),
      label: 'Wet-Core Service Chase',
    });
    return segments;
  }

  if (layout === 'two-bedroom') {
    const splitX = Math.max(2, Math.floor(baysX / 2));
    const rearDepth = Math.max(1, Math.min(Math.floor(baysZ / 2), baysZ - 1));
    segments.push({
      id: 'bed-spine-z',
      axis: 'z',
      lineIndex: splitX,
      startBay: 0,
      endBay: Math.max(1, baysZ - 1),
      bayTypes: Array.from({ length: Math.max(1, baysZ - 1) }, (_, idx) =>
        idx === Math.max(1, baysZ - 1) - 1 ? 'DR' : 'SO',
      ),
      label: 'Primary Bedroom Cedar Spine',
    });
    segments.push({
      id: 'bed-cross-x',
      axis: 'x',
      lineIndex: rearDepth,
      startBay: 0,
      endBay: splitX,
      bayTypes: Array.from({ length: splitX }, (_, idx) =>
        idx === splitX - 1 ? 'DR' : idx === 0 ? 'SV' : 'SO',
      ),
      label: 'Rear Suite & Bath Wet-Core',
    });
    if (baysX - splitX >= 2 && baysZ >= 4) {
      segments.push({
        id: 'guest-bath-x',
        axis: 'x',
        lineIndex: rearDepth,
        startBay: splitX,
        endBay: Math.min(baysX, splitX + 2),
        bayTypes: ['SV', 'DR'].slice(0, Math.min(2, baysX - splitX)) as WallBayType[],
        label: 'Secondary Wet-Core Chase',
      });
    }
    return segments;
  }

  // architect-office
  const studioSplit = Math.max(2, Math.min(baysX - 1, Math.ceil(baysX * 0.6)));
  const officeDepth = Math.max(1, baysZ - 1);
  segments.push({
    id: 'office-divider-z',
    axis: 'z',
    lineIndex: studioSplit,
    startBay: 0,
    endBay: officeDepth,
    bayTypes: Array.from({ length: officeDepth }, (_, idx) =>
      idx === officeDepth - 1 ? 'DR' : idx === 0 ? 'GL' : 'SO',
    ),
    label: 'Acoustic Drafting Studio Partition',
  });
  segments.push({
    id: 'office-wetcore-x',
    axis: 'x',
    lineIndex: 1,
    startBay: studioSplit,
    endBay: baysX,
    bayTypes: Array.from({ length: baysX - studioSplit }, (_, idx) =>
      idx === 0 ? 'SV' : 'SO',
    ),
    label: 'Kitchenette & Utility Chase',
  });
  return segments;
}

export function clonePresetWalls(presetId: PresetId): Record<WallSide, WallBayType[]> {
  const src = HOUSE_PRESETS[presetId].walls;
  return {
    front: [...src.front],
    right: [...src.right],
    rear: [...src.rear],
    left: [...src.left],
  };
}

export function createDefaultUpperWalls(
  walls: Record<WallSide, WallBayType[]>,
): Record<WallSide, UpperBayType[]> {
  return {
    front: walls.front.map(() => 'UG'),
    right: walls.right.map(() => 'UG'),
    rear: walls.rear.map(() => 'UG'),
    left: walls.left.map(() => 'UG'),
  };
}

export function normalizeUpperWalls(
  walls: Record<WallSide, WallBayType[]>,
  upperWalls?: Record<WallSide, UpperBayType[]>,
): Record<WallSide, UpperBayType[]> {
  const syncSide = (side: WallSide): UpperBayType[] => {
    const targetLen = walls[side].length;
    const existing = upperWalls?.[side] ?? [];
    return Array.from({ length: targetLen }, (_, idx) => existing[idx] ?? 'UG');
  };
  return {
    front: syncSide('front'),
    right: syncSide('right'),
    rear: syncSide('rear'),
    left: syncSide('left'),
  };
}

export function normalizeRoofBays(baysX: number, roofBays?: RoofBayType[]): RoofBayType[] {
  const len = Math.max(1, baysX);
  const existing = roofBays ?? [];
  return Array.from({ length: len }, (_, idx) => existing[idx] ?? 'ZN');
}

export function normalizeFloorBays(baysX: number, floorBays?: FloorBayType[]): FloorBayType[] {
  const len = Math.max(1, baysX);
  const existing = floorBays ?? [];
  return Array.from({ length: len }, (_, idx) => existing[idx] ?? 'PL');
}

export function createInitialConfig(
  presetId: PresetId = 'base',
  specSystem: SpecSystemId = 'locked-timber',
): ConfigState {
  const preset = HOUSE_PRESETS[presetId];
  const walls = clonePresetWalls(presetId);
  return {
    specSystem,
    presetId,
    walls,
    upperWalls: createDefaultUpperWalls(walls),
    roofBays: normalizeRoofBays(walls.front.length),
    floorBays: normalizeFloorBays(walls.front.length),
    floorType:
      specSystem === 'locked-timber' && presetId === 'square-40'
        ? 'block-curb'
        : preset.defaultFloor,
    upperRow: preset.defaultUpperRow,
    roofOn: preset.defaultRoof,
    interiorLayout: 'open',
    allowances: {
      includeFoundation: false,
      includeHaulage: false,
      includeFastenersAndSealants: false,
      includeGctTax: false,
    },
  };
}

export function cycleWallBay(current: WallBayType): WallBayType {
  const idx = WALL_BAY_CYCLE.indexOf(current);
  return WALL_BAY_CYCLE[(idx + 1) % WALL_BAY_CYCLE.length];
}

export function cycleUpperBay(current: UpperBayType): UpperBayType {
  const idx = UPPER_BAY_CYCLE.indexOf(current);
  return UPPER_BAY_CYCLE[(idx + 1) % UPPER_BAY_CYCLE.length];
}

export function cycleRoofBay(current: RoofBayType): RoofBayType {
  const idx = ROOF_BAY_CYCLE.indexOf(current);
  return ROOF_BAY_CYCLE[(idx + 1) % ROOF_BAY_CYCLE.length];
}

export function cycleFloorBay(current: FloorBayType): FloorBayType {
  const idx = FLOOR_BAY_CYCLE.indexOf(current);
  return FLOOR_BAY_CYCLE[(idx + 1) % FLOOR_BAY_CYCLE.length];
}

/**
 * Dynamically adds or removes bays along X (front/rear) or Z (left/right)
 * while maintaining valid architectural proportions (min 1 bay, max 12 bays).
 */
export function resizeHouseBays(
  walls: Record<WallSide, WallBayType[]>,
  deltaX: number,
  deltaZ: number = 0,
): Record<WallSide, WallBayType[]> {
  const nextFront = [...walls.front];
  const nextRear = [...walls.rear];
  const nextRight = [...walls.right];
  const nextLeft = [...walls.left];

  const isEnclosed = nextRight.length > 0 && nextLeft.length > 0;

  if (deltaX > 0 && nextFront.length < 12) {
    const pattern: WallBayType[] = ['GL', 'LV', 'SO'];
    const addType = pattern[nextFront.length % pattern.length];
    nextFront.push(addType);
    if (isEnclosed) {
      nextRear.push('SO');
    }
  } else if (deltaX < 0 && nextFront.length > (isEnclosed ? 2 : 1)) {
    nextFront.pop();
    if (isEnclosed && nextRear.length > 2) {
      nextRear.pop();
    }
  }

  if (isEnclosed && deltaZ > 0 && nextRight.length < 12) {
    const addSide: WallBayType = nextRight.length % 2 === 0 ? 'LV' : 'SO';
    nextRight.push(addSide);
    nextLeft.push(addSide);
  } else if (isEnclosed && deltaZ < 0 && nextRight.length > 2) {
    nextRight.pop();
    nextLeft.pop();
  }

  return {
    front: nextFront,
    right: nextRight,
    rear: nextRear,
    left: nextLeft,
  };
}

export interface ModularRuleResult {
  allowed: boolean;
  ruleCode: 'OK' | 'SPAN_MIN' | 'SPAN_MAX' | 'OPEN_RUN_DEPTH' | 'REQUIRES_DOOR';
  message: string;
}

/**
 * Vitra / USM-inspired structural guardrail: locks dynamic scaling strictly
 * to the 50-inch cassette grid and blocks invalid spans before state mutates.
 */
export function validateBayResize(
  walls: Record<WallSide, WallBayType[]>,
  deltaX: number,
  deltaZ: number,
): ModularRuleResult {
  const isEnclosed = walls.right.length > 0 && walls.left.length > 0;
  const curX = walls.front.length;
  const curZ = walls.right.length;
  const minX = isEnclosed ? 2 : 1;
  const maxX = 12; // 600 in = 50 ft max timber diaphragm span
  const minZ = 2;
  const maxZ = 10; // 500 in = 41.7 ft max mono-slope rafter span

  if (deltaZ !== 0 && !isEnclosed) {
    return {
      allowed: false,
      ruleCode: 'OPEN_RUN_DEPTH',
      message: 'Linear runs have zero return walls. Switch to Mini, Hall, or Base to scale depth.',
    };
  }
  if (deltaX > 0 && curX >= maxX) {
    return {
      allowed: false,
      ruleCode: 'SPAN_MAX',
      message: `Blocked: ${maxX} bays (${maxX * BAY_WIDTH_IN} in / 50 ft) is the maximum single-diaphragm width.`,
    };
  }
  if (deltaX < 0 && curX <= minX) {
    return {
      allowed: false,
      ruleCode: 'SPAN_MIN',
      message: `Blocked: Minimum structural width is ${minX} × 50" bay${minX > 1 ? 's' : ''}.`,
    };
  }
  if (isEnclosed && deltaZ > 0 && curZ >= maxZ) {
    return {
      allowed: false,
      ruleCode: 'SPAN_MAX',
      message: `Blocked: ${maxZ} depth bays (${maxZ * BAY_WIDTH_IN} in) is the maximum mono-slope zinc rafter span.`,
    };
  }
  if (isEnclosed && deltaZ < 0 && curZ <= minZ) {
    return {
      allowed: false,
      ruleCode: 'SPAN_MIN',
      message: `Blocked: Enclosed pavilions require at least ${minZ} depth bays (100 in) for lateral stability.`,
    };
  }

  const nextX = curX + deltaX;
  const nextZ = isEnclosed ? curZ + deltaZ : 0;
  return {
    allowed: true,
    ruleCode: 'OK',
    message: `Grid locked: ${nextX}×${nextZ || 1} bays (${nextX * BAY_WIDTH_IN}" span on 50" chassis).`,
  };
}

/**
 * Enforces modular frame compatibility and ensures enclosed pavilions always
 * retain at least one ingress Door (DR) cassette.
 */
export function validateBaySwap(
  walls: Record<WallSide, WallBayType[]>,
  side: WallSide,
  index: number,
  nextType: WallBayType,
): ModularRuleResult {
  const isEnclosed = walls.right.length > 0 && walls.left.length > 0;
  const currentType = walls[side]?.[index];
  if (!currentType) {
    return {
      allowed: false,
      ruleCode: 'SPAN_MIN',
      message: 'Selected bay index is outside the active 50-inch wall grid.',
    };
  }
  if (isEnclosed && currentType === 'DR' && nextType !== 'DR') {
    const allBays = [...walls.front, ...walls.right, ...walls.rear, ...walls.left];
    const doorCount = allBays.filter((b) => b === 'DR').length;
    if (doorCount <= 1) {
      return {
        allowed: false,
        ruleCode: 'REQUIRES_DOOR',
        message: 'Blocked: Enclosed residences must keep at least one Door (DR) cassette bay. Place a new DR bay first.',
      };
    }
  }
  return {
    allowed: true,
    ruleCode: 'OK',
    message: `${side.toUpperCase()} Bay ${index + 1} locked to ${nextType} (50" modular chassis).`,
  };
}

export interface PricingOverrides {
  piecePrices?: Partial<Record<PieceCode, number>>;
  taxRatePct?: number;
}

export function computeHouseMetrics(
  config: ConfigState,
  overrides?: PricingOverrides,
): HouseMetrics {
  const preset = HOUSE_PRESETS[config.presetId];
  const baysX = config.walls.front.length;
  const baysZ = config.walls.right.length;
  const lowerHeightIn = config.specSystem === 'locked-timber' ? 90 : 98;
  const getPrice = (code: PieceCode) =>
    overrides?.piecePrices?.[code] ?? PIECE_CATALOGUE[code].priceJmd;
  const taxRateFraction =
    typeof overrides?.taxRatePct === 'number' ? Math.max(0, overrides.taxRatePct) / 100 : 0.15;

  const frontSpanIn = baysX * BAY_WIDTH_IN;
  const depthSpanIn = baysZ > 0 ? baysZ * BAY_WIDTH_IN : BAY_WIDTH_IN;
  const frontSpanFt = Number((frontSpanIn / 12).toFixed(2));
  const depthSpanFt = Number((depthSpanIn / 12).toFixed(2));
  // Compute footprint directly from exact inches (no intermediate rounding drift)
  const footprintSqFt = Math.round((frontSpanIn * depthSpanIn) / 144);

  const countsByWallType: Record<WallBayType, number> = {
    SO: 0,
    GL: 0,
    LV: 0,
    DR: 0,
    SV: 0,
  };

  (['front', 'right', 'rear', 'left'] as WallSide[]).forEach((side) => {
    for (const bay of config.walls[side]) {
      countsByWallType[bay] += 1;
    }
  });

  const wallBayCount =
    countsByWallType.SO +
    countsByWallType.GL +
    countsByWallType.LV +
    countsByWallType.DR +
    countsByWallType.SV;

  let upperCassetteCount = 0;
  if (config.upperRow) {
    if (preset.isOpenRun || baysZ === 0) {
      upperCassetteCount = baysX;
    } else {
      upperCassetteCount = wallBayCount;
    }
  }

  // Exact plan-area row coverage shared with 3D geometry (90" Locked Timber / 98" Live)
  const roofRows = computeRoofRows(depthSpanIn, lowerHeightIn);
  const floorCassetteCount = config.floorType === 'ply-cassettes' ? baysX * roofRows : 0;

  const roofCassetteCount = config.roofOn ? baysX * roofRows : 0;

  const interiorSegments = getInteriorPartitionSegments(
    config.interiorLayout,
    baysX,
    baysZ,
  );
  const interiorCounts: Record<WallBayType, number> = {
    SO: 0,
    GL: 0,
    LV: 0,
    DR: 0,
    SV: 0,
  };
  let interiorPartitionCount = 0;
  let interiorPartitionSubtotalJmd = 0;
  let interiorWeightLbs = 0;
  for (const seg of interiorSegments) {
    for (const bayType of seg.bayTypes) {
      interiorCounts[bayType] += 1;
      interiorPartitionCount += 1;
      interiorPartitionSubtotalJmd += getPrice(bayType);
      interiorWeightLbs += PIECE_CATALOGUE[bayType].weightLbs;
    }
  }

  const totalCassettes =
    wallBayCount +
    interiorPartitionCount +
    upperCassetteCount +
    floorCassetteCount +
    roofCassetteCount;

  const cornerTubeCount =
    config.specSystem === 'jackshill-live' && !preset.isOpenRun && baysZ > 0 ? 4 : 0;

  const bomItems: BomLineItem[] = [];

  (['SO', 'GL', 'LV', 'DR', 'SV'] as WallBayType[]).forEach((code) => {
    const qty = countsByWallType[code];
    if (qty > 0) {
      const unit = getPrice(code);
      bomItems.push({
        label: PIECE_CATALOGUE[code].name,
        quantity: qty,
        unitPriceJmd: unit,
        subtotalJmd: qty * unit,
        category: 'wall',
      });
    }
  });

  if (interiorPartitionCount > 0) {
    bomItems.push({
      label: `Interior partition & wet-core cassettes (${interiorCounts.SV} SV · ${interiorCounts.DR} DR · ${interiorCounts.SO + interiorCounts.GL} Wall)`,
      quantity: interiorPartitionCount,
      unitPriceJmd: Math.round(interiorPartitionSubtotalJmd / interiorPartitionCount),
      subtotalJmd: interiorPartitionSubtotalJmd,
      category: 'wall',
    });
  }

  if (upperCassetteCount > 0) {
    const upPrice = getPrice('UP');
    const normUppers = normalizeUpperWalls(config.walls, config.upperWalls);
    const allUpperBays = [...normUppers.front, ...normUppers.right, ...normUppers.rear, ...normUppers.left];
    const louverUpperCount = allUpperBays.filter((u) => u === 'UL').length;
    const upperUpcharge = Math.min(louverUpperCount, upperCassetteCount) * UPPER_VARIANT_META.UL.upchargeJmd;
    const upperTotal = upperCassetteCount * upPrice + upperUpcharge;
    bomItems.push({
      label:
        louverUpperCount > 0
          ? `Upper clerestory (50 × 26 in · ${louverUpperCount} louver)`
          : 'Upper clerestory (50 × 26 in)',
      quantity: upperCassetteCount,
      unitPriceJmd: Math.round(upperTotal / upperCassetteCount),
      subtotalJmd: upperTotal,
      category: 'upper',
    });
  }

  if (floorCassetteCount > 0) {
    const flPrice = getPrice('FL');
    const normFloors = normalizeFloorBays(baysX, config.floorBays);
    const floorRows = roofRows;
    const floorUpcharge = normFloors.reduce(
      (sum, f) => sum + FLOOR_VARIANT_META[f].upchargeJmd * floorRows,
      0,
    );
    const floorTotal = floorCassetteCount * flPrice + floorUpcharge;
    bomItems.push({
      label:
        floorUpcharge > 0
          ? 'Floor cassette, modular 50" (custom finish)'
          : 'Floor cassette, ply',
      quantity: floorCassetteCount,
      unitPriceJmd: Math.round(floorTotal / floorCassetteCount),
      subtotalJmd: floorTotal,
      category: 'floor',
    });
  }

  if (roofCassetteCount > 0) {
    const rfPrice = getPrice('RF');
    const normRoofs = normalizeRoofBays(baysX, config.roofBays);
    const depthMult = roofRows;
    const roofUpcharge = normRoofs.reduce(
      (sum, r) => sum + ROOF_VARIANT_META[r].upchargeJmd * depthMult,
      0,
    );
    const roofTotal = roofCassetteCount * rfPrice + roofUpcharge;
    const skylightCols = normRoofs.filter((r) => r === 'SK').length;
    bomItems.push({
      label:
        skylightCols > 0
          ? `Roof cassette, modular 50" (${skylightCols} skylight bay${skylightCols > 1 ? 's' : ''})`
          : 'Roof cassette, corrugated zinc',
      quantity: roofCassetteCount,
      unitPriceJmd: Math.round(roofTotal / roofCassetteCount),
      subtotalJmd: roofTotal,
      category: 'roof',
    });
  }

  if (cornerTubeCount > 0) {
    bomItems.push({
      label: 'Greenwood 3×3 steel tube, 10 ga, 20 ft',
      quantity: cornerTubeCount,
      unitPriceJmd: CORNER_TUBE_PRICE_JMD,
      subtotalJmd: cornerTubeCount * CORNER_TUBE_PRICE_JMD,
      category: 'hardware',
    });
  }

  if (config.roofOn) {
    // Standard 10 ft Jamaican hardware length matching jamaicaMarketPricing.ts (qtyPerBaseHouse: 4)
    const gutterSticks = Math.max(1, Math.ceil(frontSpanFt / 10));
    const gutterHardwareJmd =
      gutterSticks * 3195 +
      Math.max(0, gutterSticks - 1) * 695 +
      2 * 395 +
      1095 +
      Math.ceil(frontSpanFt / 3.28) * 195 +
      (baysZ >= 5 ? 36480 : 18240);
    bomItems.push({
      label: `6" galvanized gutter kit (${gutterSticks}×10 ft)`,
      quantity: 1,
      unitPriceJmd: gutterHardwareJmd,
      subtotalJmd: gutterHardwareJmd,
      category: 'hardware',
    });
  }

  const cassettesAndHardwareSubtotalJmd = bomItems.reduce(
    (sum, item) => sum + item.subtotalJmd,
    0,
  );

  let allowancesSubtotalJmd = 0;
  if (config.allowances.includeFoundation) {
    const rate = config.floorType === 'block-curb' ? 340 : 520;
    const cost = Math.max(45000, Math.round(footprintSqFt * rate));
    allowancesSubtotalJmd += cost;
    bomItems.push({
      label:
        config.floorType === 'block-curb'
          ? 'Allowance: Block perimeter curb & gravel apron'
          : 'Allowance: Poured concrete slab & site prep',
      quantity: 1,
      unitPriceJmd: cost,
      subtotalJmd: cost,
      category: 'allowance',
    });
  }

  if (config.allowances.includeHaulage) {
    const cost = Math.max(35000, totalCassettes * 1850);
    allowancesSubtotalJmd += cost;
    bomItems.push({
      label: 'Allowance: Hillside transport & two-person track carry',
      quantity: 1,
      unitPriceJmd: cost,
      subtotalJmd: cost,
      category: 'allowance',
    });
  }

  if (config.allowances.includeFastenersAndSealants) {
    const cost = Math.max(22000, totalCassettes * 1150);
    allowancesSubtotalJmd += cost;
    bomItems.push({
      label: 'Allowance: Concealed edge bolts, washers, uplift ties & sealant',
      quantity: 1,
      unitPriceJmd: cost,
      subtotalJmd: cost,
      category: 'allowance',
    });
  }

  const preTaxTotal = cassettesAndHardwareSubtotalJmd + allowancesSubtotalJmd;
  const gctTaxJmd = config.allowances.includeGctTax
    ? Math.round(preTaxTotal * taxRateFraction)
    : 0;
  const grandTotalJmd = preTaxTotal + gctTaxJmd;

  const solidAndService = countsByWallType.SO + countsByWallType.SV;
  const safeDenom = Math.max(1, wallBayCount);

  const solidPct = Math.round((solidAndService / safeDenom) * 100);
  const louverPct = Math.round((countsByWallType.LV / safeDenom) * 100);
  const glazedAndDoorPct = Math.max(0, 100 - solidPct - louverPct);

  const totalWeightLbs =
    countsByWallType.SO * PIECE_CATALOGUE.SO.weightLbs +
    countsByWallType.GL * PIECE_CATALOGUE.GL.weightLbs +
    countsByWallType.LV * PIECE_CATALOGUE.LV.weightLbs +
    countsByWallType.DR * PIECE_CATALOGUE.DR.weightLbs +
    countsByWallType.SV * PIECE_CATALOGUE.SV.weightLbs +
    upperCassetteCount * PIECE_CATALOGUE.UP.weightLbs +
    floorCassetteCount * PIECE_CATALOGUE.FL.weightLbs +
    roofCassetteCount * PIECE_CATALOGUE.RF.weightLbs +
    interiorWeightLbs;

  const activeNormUppers = config.upperRow
    ? normalizeUpperWalls(config.walls, config.upperWalls)
    : null;
  const activeUpperList = activeNormUppers
    ? preset.isOpenRun || baysZ === 0
      ? activeNormUppers.front
      : [
          ...activeNormUppers.front,
          ...activeNormUppers.right,
          ...activeNormUppers.rear,
          ...activeNormUppers.left,
        ]
    : [];
  const exactUpperGlazedCount = activeUpperList.filter((u) => u === 'UG').length;
  const exactUpperSolidCount = activeUpperList.filter((u) => u === 'US').length;

  const materialsSummary = {
    plywoodSheets:
      solidAndService +
      interiorCounts.SO +
      interiorCounts.SV +
      floorCassetteCount +
      Math.ceil(exactUpperSolidCount * 0.5),
    timberSticks2x4x16: Math.ceil(totalCassettes * 1.45),
    edgeBolts: totalCassettes * 4,
    zincSheets: roofCassetteCount,
    glazedOpenings: countsByWallType.GL + interiorCounts.GL + exactUpperGlazedCount,
    hinges: (countsByWallType.DR + interiorCounts.DR) * 3,
    estimatedShopDays: Math.max(1, Math.ceil(totalCassettes / 4)),
    totalWeightLbs,
  };

  return {
    specSystem: config.specSystem,
    baysX,
    baysZ,
    bayWidthIn: BAY_WIDTH_IN,
    lowerHeightIn,
    upperHeightIn: UPPER_HEIGHT_IN,
    frontSpanIn,
    depthSpanIn,
    frontSpanFt,
    depthSpanFt,
    footprintSqFt,
    wallBayCount,
    interiorPartitionCount,
    upperCassetteCount,
    floorCassetteCount,
    roofCassetteCount,
    totalCassettes,
    cornerTubeCount,
    countsByWallType,
    infillRatios: {
      solidPct,
      louverPct,
      glazedAndDoorPct,
    },
    materialsSummary,
    bomItems,
    cassettesAndHardwareSubtotalJmd,
    allowancesSubtotalJmd,
    gctTaxJmd,
    grandTotalJmd,
    costPerSqFtJmd: footprintSqFt > 0 ? Math.round(grandTotalJmd / footprintSqFt) : 0,
  };
}

export function evaluateHillsideSite(
  pitchDeg: number,
  floorType: FloorType,
  baysX: number,
  baysZ: number,
): SiteEngineeringCheck {
  const clamped = Math.max(0, Math.min(35, Math.round(pitchDeg)));
  const spanFt = Math.max(1, baysX) * (BAY_WIDTH_IN / 12);
  const depthFt = Math.max(1, baysZ || 1) * (BAY_WIDTH_IN / 12);
  const riseFt = Math.tan((clamped * Math.PI) / 180) * depthFt;
  const cutFillEstimateYards = Math.max(2, Math.round((spanFt * depthFt * riseFt) / 54));

  const slopeStatus = clamped <= 26 ? 'PASS' : 'REVIEW';
  const carryStatus = clamped <= 28 ? 'PASS' : 'REVIEW';

  return {
    pitchDeg: clamped,
    slopeStatus,
    slopeNote:
      slopeStatus === 'PASS'
        ? `${clamped}° grade within standard Jack’s Hill stepped-curb / pier envelope.`
        : `${clamped}° steep hillside requires engineer-stamped stepped concrete retaining wall.`,
    bearingStatus: 'PASS',
    bearingNote:
      floorType === 'ply-cassettes'
        ? 'Concrete piers anchored to limestone bedrock · zero slab pour required.'
        : 'Compacted limestone marl + 6" gravel bedding beneath level perimeter curb.',
    drainageStatus: 'PASS',
    drainageNote:
      'Mono-slope zinc roof drains into rear 6" half-round galvanized gutter & upslope French swale (2% fall).',
    carryStatus,
    carryNote:
      carryStatus === 'PASS'
        ? 'Two-person track carry feasible (max 115 lbs per cassette; zero crane needed).'
        : 'Winch-assisted sled carry recommended above 28° slope.',
    cutFillEstimateYards,
    recommendedFoundation:
      clamped >= 18
        ? 'Stepped reinforced piers + Ply Floor Cassettes (FL)'
        : 'Level concrete block perimeter curb + compacted gravel apron',
  };
}

/**
 * Generates a standards-compliant minimal AutoCAD DXF (R12 ASCII) 2D plan
 * drawing of the configured bay grid in inches so builders can open it directly
 * in AutoCAD, LibreCAD, Rhino, or SketchUp.
 */
export function generateFloorplanDxf(config: ConfigState, metrics: HouseMetrics): string {
  const w = metrics.frontSpanIn;
  const d = metrics.baysZ > 0 ? metrics.depthSpanIn : CASSETTE_DEPTH_IN;
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$INSUNITS',
    '70',
    '1',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
  ];

  const addLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    lines.push(
      '0',
      'LINE',
      '8',
      layer,
      '10',
      x1.toFixed(2),
      '20',
      y1.toFixed(2),
      '30',
      '0.0',
      '11',
      x2.toFixed(2),
      '21',
      y2.toFixed(2),
      '31',
      '0.0',
    );
  };

  // Outer perimeter rectangle
  addLine('PERIMETER', 0, 0, w, 0);
  addLine('PERIMETER', w, 0, w, d);
  addLine('PERIMETER', w, d, 0, d);
  addLine('PERIMETER', 0, d, 0, 0);

  // Inner wall thickness line (3.5 in cassette depth)
  if (metrics.baysZ > 0) {
    const t = CASSETTE_DEPTH_IN;
    addLine('CASSETTE_INNER', t, t, w - t, t);
    addLine('CASSETTE_INNER', w - t, t, w - t, d - t);
    addLine('CASSETTE_INNER', w - t, d - t, t, d - t);
    addLine('CASSETTE_INNER', t, d - t, t, t);
  }

  // 50-inch bay grid joints along X
  for (let i = 1; i < metrics.baysX; i++) {
    const x = i * BAY_WIDTH_IN;
    addLine('BAY_GRID', x, 0, x, d);
  }

  // 50-inch bay grid joints along Z
  for (let j = 1; j < metrics.baysZ; j++) {
    const y = j * BAY_WIDTH_IN;
    addLine('BAY_GRID', 0, y, w, y);
  }

  // Interior partition & wet-core cassettes locked to the 50-inch grid
  const interiorSegs = getInteriorPartitionSegments(
    config.interiorLayout,
    metrics.baysX,
    metrics.baysZ,
  );
  for (const seg of interiorSegs) {
    if (seg.axis === 'x') {
      const y = seg.lineIndex * BAY_WIDTH_IN;
      addLine(
        'INTERIOR_PARTITIONS',
        seg.startBay * BAY_WIDTH_IN,
        y,
        seg.endBay * BAY_WIDTH_IN,
        y,
      );
    } else {
      const x = seg.lineIndex * BAY_WIDTH_IN;
      addLine(
        'INTERIOR_PARTITIONS',
        x,
        seg.startBay * BAY_WIDTH_IN,
        x,
        seg.endBay * BAY_WIDTH_IN,
      );
    }
  }

  // Title annotation
  lines.push(
    '0',
    'TEXT',
    '8',
    'ANNOTATIONS',
    '10',
    '0.0',
    '20',
    (-24).toFixed(2),
    '30',
    '0.0',
    '40',
    '8.0',
    '1',
    `JACKS HILL ${HOUSE_PRESETS[config.presetId].name.toUpperCase()} - ${metrics.baysX}x${metrics.baysZ} BAYS (${metrics.frontSpanIn}x${metrics.depthSpanIn} IN)`,
  );

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

export function formatJmd(amount: number): string {
  return `J$${Math.round(amount).toLocaleString('en-US')}`;
}

export interface PromptGeneratorOptions {
  shape: string;
  dimensions: string;
  baysPerFacade: number;
  solidPct: number;
  louverPct: number;
  glazingPct: number;
  specSystem: SpecSystemId;
  imageCount: number;
}

export function buildMasterPrompt(opts: PromptGeneratorOptions): string {
  const heightLabel = opts.specSystem === 'locked-timber' ? '50" × 90"' : '50" × 98"';
  const cornerClause =
    opts.specSystem === 'locked-timber'
      ? 'zero face bolts, and zero metal superstructure or steel corner columns'
      : 'zero face bolts, with 3-inch Greenwood metal square tubes at outer corners and a mono-slope zinc roof draining to a rear gutter';
  const roofClause =
    opts.specSystem === 'locked-timber'
      ? 'zinc-topped flat modular roof cassettes with separate slope/timber frieze and tight 6" drip overhang'
      : 'mono-slope corrugated zinc roof cassettes above the short upper row with rear 6" half-round galvanized gutter';

  return `Generate a ${opts.imageCount}-image progression album of a ${opts.shape} single-story timber-cassette house (${opts.dimensions}, ${opts.baysPerFacade} uniform bays wide along each main facade) on a lush Jamaican hillside: Stage 1 Construction in crisp morning sunlight (slightly elevated 3/4 view showing distant coastal haze, builders on timber scaffolding capping roof cassettes with zinc sheets, timber stacks on compacted gravel), Stage 2 Moving In in warm afternoon light (open dark-anodized inset doors, pickup truck on gravel apron, rolled rugs and chairs carried across threshold), Stage 3 Living & Enjoying at golden hour/blue-hour dusk (warm interior glow through glazing and level clerestory, rattan/timber furnishings, palms and evening courtyard gathering). Enforce uniform ${heightLabel} lower cassettes (${opts.solidPct}% oiled cedar plywood, ${opts.louverPct}% horizontal cedar louvers, ${opts.glazingPct}% clear glazing + inset doors), strictly level 26" × 50" upper clerestory cassettes, ${roofClause}, 1/2" routed 2×4 compression frames, concealed side-to-side edge bolting, continuous vertical 2×4 load paths onto a concrete block perimeter curb on gravel, ${cornerClause}. No loft, no second story, no tapered wall cassettes, no text or watermarks.`;
}
