/**
 * Pure domain calculations for the Jack's Hill / Bucht Werke modular
 * timber-cassette house system, DXF CAD export, and hillside site engineering.
 */

export type SpecSystemId = 'locked-timber' | 'jackshill-live';

export type WallBayType = 'SO' | 'GL' | 'LV' | 'DR' | 'SV';

export type PieceCode = WallBayType | 'UP' | 'FL' | 'RF';

export type FloorType = 'slab' | 'block-curb' | 'ply-cassettes';

export type PresetId = 'one-piece' | 'mini' | 'front' | 'hall' | 'base' | 'square-40';

export type WallSide = 'front' | 'right' | 'rear' | 'left';

export type SunPresetId = 'morning' | 'midday' | 'golden' | 'dusk';

export type SitePlacementMode = 'hillside' | 'deck' | 'fence';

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
export const CORNER_TUBE_PRICE_JMD = 16495;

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
    rValue: 'R-26 cavity ready',
    specLine: 'Smooth cedar plywood compression-fit in routed 2×4 groove; zero face bolts',
    description:
      'Oiled cedar plywood compression-fit into four routed 2×4 perimeter members. Concealed edge bolts only; zero face fasteners.',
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
    specLine: 'Structural 2×4 timber frame with dark anodized 6063-T5 glazing channel',
    description:
      'Clear acrylic or architectural glazing seated in slim dark anodized 6063-T5 U-channel inside the locked 2×4 chassis.',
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
    specLine: 'Corrugated galvanized zinc lap both sides; zero exposed face screws',
    description:
      'Modular roof cassette capped with corrugated galvanized zinc, two-groove side lap, zero exposed face fasteners.',
    useCase: 'Weather shield set cleanly above the level wall/frieze datum',
    isWallBay: false,
  },
};

export const WALL_BAY_CYCLE: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];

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
    referenceLivePriceJmd: 830578,
    referenceLiveNote:
      'Listed at J$830,578 (Upper off) on Home/Shop; J$1,001,596 (Upper on) on Showroom/Homes.',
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
    referenceLivePriceJmd: 412032,
    referenceLiveNote: '5 lower bays + 5 uppers + zinc roof & back gutter; no corner tubes.',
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
    defaultUpperMode: 'front-only',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote: '7 × 50" = 29 ft 2 in long by 4 × 50" = 16 ft 8 in deep.',
    referenceLivePriceJmd: 1532944,
    referenceLiveNote: '29 wall pieces on live catalogue (22 lower + 7 front uppers).',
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
    defaultUpperMode: 'front-only',
    defaultFloor: 'slab',
    defaultRoof: true,
    verandaNote:
      '9 × 50" = 37 ft 6 in bay run (fits inside 40 ft slab with 15 in clearance per side).',
    referenceLivePriceJmd: 2658660,
    referenceLiveNote:
      'Listed at J$2,658,660 (6 front uppers) on Home/Shop; J$2,825,775 (perimeter uppers) on Showroom.',
    walls: {
      front: ['SO', 'LV', 'GL', 'GL', 'DR', 'GL', 'GL', 'LV', 'SO'],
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
  floorType: FloorType;
  upperRow: boolean;
  roofOn: boolean;
  allowances: SiteAllowances;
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

export function createInitialConfig(
  presetId: PresetId = 'base',
  specSystem: SpecSystemId = 'locked-timber',
): ConfigState {
  const preset = HOUSE_PRESETS[presetId];
  return {
    specSystem,
    presetId,
    walls: clonePresetWalls(presetId),
    floorType:
      specSystem === 'locked-timber' && presetId === 'square-40'
        ? 'block-curb'
        : preset.defaultFloor,
    upperRow: preset.defaultUpperRow,
    roofOn: preset.defaultRoof,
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
  const footprintSqFt =
    baysZ > 0 ? Math.round(frontSpanFt * depthSpanFt) : Math.round(frontSpanFt * 4.17);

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
    } else if (config.specSystem === 'jackshill-live' && config.presetId === 'base') {
      upperCassetteCount = 6;
    } else {
      upperCassetteCount = wallBayCount;
    }
  }

  const roofRows = baysZ > 0 ? Math.max(1, Math.ceil(baysZ / 2)) : 1;
  const floorCassetteCount = config.floorType === 'ply-cassettes' ? baysX * roofRows : 0;

  const roofCassetteCount = config.roofOn
    ? baysZ > 0
      ? baysX * baysZ
      : baysX * 2
    : 0;

  const totalCassettes =
    wallBayCount + upperCassetteCount + floorCassetteCount + roofCassetteCount;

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

  if (upperCassetteCount > 0) {
    const upPrice = getPrice('UP');
    bomItems.push({
      label: 'Upper clerestory (50 × 26 in)',
      quantity: upperCassetteCount,
      unitPriceJmd: upPrice,
      subtotalJmd: upperCassetteCount * upPrice,
      category: 'upper',
    });
  }

  if (floorCassetteCount > 0) {
    const flPrice = getPrice('FL');
    bomItems.push({
      label: 'Floor cassette, ply',
      quantity: floorCassetteCount,
      unitPriceJmd: flPrice,
      subtotalJmd: floorCassetteCount * flPrice,
      category: 'floor',
    });
  }

  if (roofCassetteCount > 0) {
    const rfPrice = getPrice('RF');
    bomItems.push({
      label: 'Roof cassette, corrugated zinc',
      quantity: roofCassetteCount,
      unitPriceJmd: rfPrice,
      subtotalJmd: roofCassetteCount * rfPrice,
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
    const gutterSticks = Math.max(1, Math.ceil(frontSpanFt / 13));
    const gutterHardwareJmd =
      gutterSticks * 3195 +
      Math.max(0, gutterSticks - 1) * 695 +
      2 * 395 +
      1095 +
      Math.ceil(frontSpanFt / 3.28) * 195 +
      (baysZ >= 5 ? 36480 : 18240);
    bomItems.push({
      label: `Rear 6" PVC gutter & downpipe kit (${gutterSticks} × 13 ft)`,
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
    roofCassetteCount * PIECE_CATALOGUE.RF.weightLbs;

  const materialsSummary = {
    plywoodSheets: solidAndService + floorCassetteCount + Math.ceil(upperCassetteCount * 0.35),
    timberSticks2x4x16: Math.ceil(totalCassettes * 1.45),
    edgeBolts: totalCassettes * 4,
    zincSheets: roofCassetteCount,
    glazedOpenings: countsByWallType.GL + (config.upperRow ? upperCassetteCount : 0),
    hinges: countsByWallType.DR * 3,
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
      'Mono-slope zinc roof drains into rear 6" PVC gutter & upslope French swale (2% fall).',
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
      : 'mono-slope corrugated zinc roof cassettes above the short upper row with rear PVC gutter';

  return `Generate a ${opts.imageCount}-image progression album of a ${opts.shape} single-story timber-cassette house (${opts.dimensions}, ${opts.baysPerFacade} uniform bays wide along each main facade) on a lush Jamaican hillside: Stage 1 Construction in crisp morning sunlight (slightly elevated 3/4 view showing distant coastal haze, builders on timber scaffolding capping roof cassettes with zinc sheets, timber stacks on compacted gravel), Stage 2 Moving In in warm afternoon light (open dark-anodized inset doors, pickup truck on gravel apron, rolled rugs and chairs carried across threshold), Stage 3 Living & Enjoying at golden hour/blue-hour dusk (warm interior glow through glazing and level clerestory, rattan/timber furnishings, palms and evening courtyard gathering). Enforce uniform ${heightLabel} lower cassettes (${opts.solidPct}% oiled cedar plywood, ${opts.louverPct}% horizontal cedar louvers, ${opts.glazingPct}% clear glazing + inset doors), strictly level 26" × 50" upper clerestory cassettes, ${roofClause}, 1/2" routed 2×4 compression frames, concealed side-to-side edge bolting, continuous vertical 2×4 load paths onto a concrete block perimeter curb on gravel, ${cornerClause}. No loft, no second story, no tapered wall cassettes, no text or watermarks.`;
}
