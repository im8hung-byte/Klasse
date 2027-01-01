/**
 * Authoritative Exterior, Interior & Fit-Out Customization Catalog.
 * Every selection validates against model geometry (e.g. enclosed floor area)
 * and computes deterministic JMD pricing adjustments synchronized across
 * configurator, comparator, quotations, reservations, and PDF proposals.
 */

import type { HouseMetrics, PresetId } from './cassetteMath';

export type ExteriorFinishId = 'oiled-cedar' | 'shou-sugi-ban' | 'coastal-uv-clear';
export type RoofFinishId = 'galvanized-zinc' | 'matte-charcoal' | 'insulated-zinc';
export type InteriorWallFinishId = 'natural-birch' | 'cedar-tongue-groove' | 'lime-plaster';
export type InteriorFloorFinishId = 'honed-concrete' | 'jamaican-mahogany' | 'engineered-bamboo';
export type UpgradeOptionId =
  | 'kitchen-galley'
  | 'bath-wetroom'
  | 'led-cove-lighting'
  | 'cedar-storage-wall';

export interface CustomizationSelection {
  exteriorFinish: ExteriorFinishId;
  roofFinish: RoofFinishId;
  interiorWallFinish: InteriorWallFinishId;
  interiorFloorFinish: InteriorFloorFinishId;
  upgrades: UpgradeOptionId[];
}

export const DEFAULT_CUSTOMIZATION: CustomizationSelection = {
  exteriorFinish: 'oiled-cedar',
  roofFinish: 'galvanized-zinc',
  interiorWallFinish: 'natural-birch',
  interiorFloorFinish: 'honed-concrete',
  upgrades: [],
};

export interface FinishOption<T extends string = string> {
  id: T;
  label: string;
  shortSpec: string;
  swatchHex: string;
  pricingBasis: 'included' | 'per-wall-bay' | 'per-roof-cassette' | 'per-sqft';
  unitPriceJmd: number;
  visualBasis: 'photographic-standard' | 'technical-swatch';
}

export interface UpgradeOptionSpec {
  id: UpgradeOptionId;
  label: string;
  category: 'kitchen' | 'bathroom' | 'lighting' | 'storage';
  shortSpec: string;
  priceJmd: number;
  minFloorAreaSqFt: number;
  excludedPresets: PresetId[];
}

export const EXTERIOR_FINISH_OPTIONS: FinishOption<ExteriorFinishId>[] = [
  {
    id: 'oiled-cedar',
    label: 'Natural Oiled Cedar',
    shortSpec: 'Factory-applied penetrating marine timber oil (standard photographic finish)',
    swatchHex: '#A66E3E',
    pricingBasis: 'included',
    unitPriceJmd: 0,
    visualBasis: 'photographic-standard',
  },
  {
    id: 'shou-sugi-ban',
    label: 'Charred Cedar (Shou Sugi Ban)',
    shortSpec: 'Kiln-charred & brushed UV/insect-resistant dark timber exterior',
    swatchHex: '#2E2A27',
    pricingBasis: 'per-wall-bay',
    unitPriceJmd: 4200,
    visualBasis: 'technical-swatch',
  },
  {
    id: 'coastal-uv-clear',
    label: 'Coastal Marine Clear Coat',
    shortSpec: 'Three-coat salt-spray polyurethane finish for Portland & coastal ridges',
    swatchHex: '#C28E5C',
    pricingBasis: 'per-wall-bay',
    unitPriceJmd: 2400,
    visualBasis: 'technical-swatch',
  },
];

export const ROOF_FINISH_OPTIONS: FinishOption<RoofFinishId>[] = [
  {
    id: 'galvanized-zinc',
    label: '26-Ga Galvanized Zinc',
    shortSpec: 'Standard corrugated galvanized steel with rear 6" half-round gutter',
    swatchHex: '#9AA1A8',
    pricingBasis: 'included',
    unitPriceJmd: 0,
    visualBasis: 'photographic-standard',
  },
  {
    id: 'matte-charcoal',
    label: 'Matte Charcoal Galvalume',
    shortSpec: 'PVDF architectural charcoal coating with concealed clip fasteners',
    swatchHex: '#35383B',
    pricingBasis: 'per-roof-cassette',
    unitPriceJmd: 6800,
    visualBasis: 'technical-swatch',
  },
  {
    id: 'insulated-zinc',
    label: 'Acoustic Insulated Roof Core',
    shortSpec: '26-ga galvanized skin bonded to 1.5" radiant/rain-damping PIR core',
    swatchHex: '#B6BDC4',
    pricingBasis: 'per-roof-cassette',
    unitPriceJmd: 8500,
    visualBasis: 'technical-swatch',
  },
];

export const INTERIOR_WALL_FINISH_OPTIONS: FinishOption<InteriorWallFinishId>[] = [
  {
    id: 'natural-birch',
    label: 'Flush Birch Structural Ply',
    shortSpec: 'Standard clear-sealed marine birch interior liner inside 2×4 stiles',
    swatchHex: '#D8C2A2',
    pricingBasis: 'included',
    unitPriceJmd: 0,
    visualBasis: 'photographic-standard',
  },
  {
    id: 'cedar-tongue-groove',
    label: 'Cedar Tongue & Groove',
    shortSpec: 'Vertical kiln-dried cedar acoustic lining across enclosed bays',
    swatchHex: '#B67A45',
    pricingBasis: 'per-wall-bay',
    unitPriceJmd: 5200,
    visualBasis: 'technical-swatch',
  },
  {
    id: 'lime-plaster',
    label: 'Mineral Lime Plaster Board',
    shortSpec: 'Breathable warm-alabaster mineral interior board over insulated cavity',
    swatchHex: '#EAE6DE',
    pricingBasis: 'per-wall-bay',
    unitPriceJmd: 4400,
    visualBasis: 'technical-swatch',
  },
];

export const INTERIOR_FLOOR_FINISH_OPTIONS: FinishOption<InteriorFloorFinishId>[] = [
  {
    id: 'honed-concrete',
    label: 'Honed Concrete / Sealed Ply',
    shortSpec: 'Standard honed slab or sealed 3/4" CDX floor cassette deck',
    swatchHex: '#B7B5AE',
    pricingBasis: 'included',
    unitPriceJmd: 0,
    visualBasis: 'photographic-standard',
  },
  {
    id: 'jamaican-mahogany',
    label: 'Oiled Mahogany Wide Plank',
    shortSpec: '3/4" kiln-dried tropical hardwood tongue-and-groove interior flooring',
    swatchHex: '#7A4728',
    pricingBasis: 'per-sqft',
    unitPriceJmd: 1150,
    visualBasis: 'technical-swatch',
  },
  {
    id: 'engineered-bamboo',
    label: 'Strand-Woven Bamboo',
    shortSpec: 'High-density moisture-stable architectural bamboo interior flooring',
    swatchHex: '#C5A073',
    pricingBasis: 'per-sqft',
    unitPriceJmd: 780,
    visualBasis: 'technical-swatch',
  },
];

export const UPGRADE_OPTIONS: UpgradeOptionSpec[] = [
  {
    id: 'kitchen-galley',
    label: 'Cedar Galley Kitchen Module',
    category: 'kitchen',
    shortSpec: '8 ft butcher-block counter, undermount stainless sink, matte faucet & 2-burner induction prep',
    priceJmd: 285000,
    minFloorAreaSqFt: 180,
    excludedPresets: ['one-piece', 'front'],
  },
  {
    id: 'bath-wetroom',
    label: 'Modular Wet-Room Bath Core',
    category: 'bathroom',
    shortSpec: 'Waterproofed porcelain pan, concealed PEX manifold hookup, rain shower & cedar vanity',
    priceJmd: 245000,
    minFloorAreaSqFt: 180,
    excludedPresets: ['one-piece', 'front'],
  },
  {
    id: 'led-cove-lighting',
    label: '2700K Clerestory Cove & Track LED',
    category: 'lighting',
    shortSpec: 'Warm dimmable linear LED cove along 50×26" clerestory beam + black architectural spots',
    priceJmd: 92000,
    minFloorAreaSqFt: 60,
    excludedPresets: ['one-piece'],
  },
  {
    id: 'cedar-storage-wall',
    label: 'Integrated Cedar Wardrobe & Utility Wall',
    category: 'storage',
    shortSpec: 'Full-height 100-inch modular millwork wardrobe, concealed linen shelves & electrical niche',
    priceJmd: 138000,
    minFloorAreaSqFt: 180,
    excludedPresets: ['one-piece', 'front'],
  },
];

export function isUpgradeEligibleForModel(
  upgradeId: UpgradeOptionId,
  presetId: PresetId,
  floorAreaSqFt: number,
): { eligible: boolean; reason?: string } {
  const spec = UPGRADE_OPTIONS.find((u) => u.id === upgradeId);
  if (!spec) return { eligible: false, reason: 'Unknown upgrade option.' };
  if (spec.excludedPresets.includes(presetId)) {
    return {
      eligible: false,
      reason: `Not compatible with ${presetId === 'one-piece' ? 'standalone Module 1×0' : 'open linear Veranda 5×0'}.`,
    };
  }
  if (floorAreaSqFt < spec.minFloorAreaSqFt) {
    return {
      eligible: false,
      reason: `Requires at least ${spec.minFloorAreaSqFt} sq ft enclosed footprint.`,
    };
  }
  return { eligible: true };
}

export function sanitizeCustomizationForModel(
  raw: Partial<CustomizationSelection> | undefined,
  presetId: PresetId,
  floorAreaSqFt: number,
): CustomizationSelection {
  const extIds = new Set(EXTERIOR_FINISH_OPTIONS.map((o) => o.id));
  const roofIds = new Set(ROOF_FINISH_OPTIONS.map((o) => o.id));
  const intWallIds = new Set(INTERIOR_WALL_FINISH_OPTIONS.map((o) => o.id));
  const intFloorIds = new Set(INTERIOR_FLOOR_FINISH_OPTIONS.map((o) => o.id));

  const isEnclosed = presetId !== 'one-piece' && presetId !== 'front' && floorAreaSqFt > 0;
  const rawUpgrades = Array.isArray(raw?.upgrades) ? raw.upgrades : [];
  const validUpgrades = Array.from(new Set(rawUpgrades)).filter(
    (id): id is UpgradeOptionId =>
      UPGRADE_OPTIONS.some((u) => u.id === id) &&
      isUpgradeEligibleForModel(id, presetId, floorAreaSqFt).eligible,
  );

  return {
    exteriorFinish:
      raw?.exteriorFinish && extIds.has(raw.exteriorFinish)
        ? raw.exteriorFinish
        : DEFAULT_CUSTOMIZATION.exteriorFinish,
    roofFinish:
      presetId !== 'one-piece' && raw?.roofFinish && roofIds.has(raw.roofFinish)
        ? raw.roofFinish
        : DEFAULT_CUSTOMIZATION.roofFinish,
    interiorWallFinish:
      isEnclosed && raw?.interiorWallFinish && intWallIds.has(raw.interiorWallFinish)
        ? raw.interiorWallFinish
        : DEFAULT_CUSTOMIZATION.interiorWallFinish,
    interiorFloorFinish:
      isEnclosed && raw?.interiorFloorFinish && intFloorIds.has(raw.interiorFloorFinish)
        ? raw.interiorFloorFinish
        : DEFAULT_CUSTOMIZATION.interiorFloorFinish,
    upgrades: validUpgrades,
  };
}

export interface CustomizationPricingItem {
  id: string;
  label: string;
  quantity: number;
  unitPriceJmd: number;
  subtotalJmd: number;
  category: 'exterior' | 'roof' | 'interior' | 'upgrade';
}

export interface CustomizationPricingBreakdown {
  items: CustomizationPricingItem[];
  subtotalJmd: number;
}

export function computeCustomizationPricing(
  selection: CustomizationSelection,
  presetId: PresetId,
  metrics: Pick<HouseMetrics, 'wallBayCount' | 'roofCassetteCount' | 'footprintSqFt'>,
): CustomizationPricingBreakdown {
  const clean = sanitizeCustomizationForModel(selection, presetId, metrics.footprintSqFt);
  const items: CustomizationPricingItem[] = [];

  const ext = EXTERIOR_FINISH_OPTIONS.find((o) => o.id === clean.exteriorFinish);
  if (ext && ext.unitPriceJmd > 0 && metrics.wallBayCount > 0) {
    items.push({
      id: `ext-${ext.id}`,
      label: `Exterior Finish — ${ext.label}`,
      quantity: metrics.wallBayCount,
      unitPriceJmd: ext.unitPriceJmd,
      subtotalJmd: metrics.wallBayCount * ext.unitPriceJmd,
      category: 'exterior',
    });
  }

  const roof = ROOF_FINISH_OPTIONS.find((o) => o.id === clean.roofFinish);
  if (roof && roof.unitPriceJmd > 0 && metrics.roofCassetteCount > 0) {
    items.push({
      id: `roof-${roof.id}`,
      label: `Roof Finish — ${roof.label}`,
      quantity: metrics.roofCassetteCount,
      unitPriceJmd: roof.unitPriceJmd,
      subtotalJmd: metrics.roofCassetteCount * roof.unitPriceJmd,
      category: 'roof',
    });
  }

  const intWall = INTERIOR_WALL_FINISH_OPTIONS.find((o) => o.id === clean.interiorWallFinish);
  if (intWall && intWall.unitPriceJmd > 0 && metrics.wallBayCount > 0) {
    items.push({
      id: `intwall-${intWall.id}`,
      label: `Interior Wall — ${intWall.label}`,
      quantity: metrics.wallBayCount,
      unitPriceJmd: intWall.unitPriceJmd,
      subtotalJmd: metrics.wallBayCount * intWall.unitPriceJmd,
      category: 'interior',
    });
  }

  const intFloor = INTERIOR_FLOOR_FINISH_OPTIONS.find((o) => o.id === clean.interiorFloorFinish);
  const areaSqFt = Math.round(metrics.footprintSqFt);
  if (intFloor && intFloor.unitPriceJmd > 0 && areaSqFt > 0) {
    items.push({
      id: `intfloor-${intFloor.id}`,
      label: `Interior Flooring — ${intFloor.label} (sq ft)`,
      quantity: areaSqFt,
      unitPriceJmd: intFloor.unitPriceJmd,
      subtotalJmd: areaSqFt * intFloor.unitPriceJmd,
      category: 'interior',
    });
  }

  for (const upgId of clean.upgrades) {
    const upg = UPGRADE_OPTIONS.find((u) => u.id === upgId);
    if (!upg) continue;
    items.push({
      id: `upg-${upg.id}`,
      label: `Fit-Out Upgrade — ${upg.label}`,
      quantity: 1,
      unitPriceJmd: upg.priceJmd,
      subtotalJmd: upg.priceJmd,
      category: 'upgrade',
    });
  }

  return {
    items,
    subtotalJmd: items.reduce((sum, item) => sum + item.subtotalJmd, 0),
  };
}
