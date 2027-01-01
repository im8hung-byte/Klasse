/**
 * Jamaican Construction Material Market Costing & Procurement Engine.
 * Pure, deterministic calculations for unit market benchmark, current purchase price,
 * landed acquisition cost (freight/handling/waste), best-priced Jamaican supplier,
 * and scalable cost difference across 1 to 100 modular houses.
 */

export type MaterialCategory =
  | 'Timber & Ply'
  | 'Roofing & Metal'
  | 'Glazing'
  | 'Hardware & MEP'
  | 'Finish & Site';

export const MATERIAL_CATEGORIES: readonly MaterialCategory[] = [
  'Timber & Ply',
  'Roofing & Metal',
  'Glazing',
  'Hardware & MEP',
  'Finish & Site',
] as const;

export type MaterialPriceSource = 'estimated' | 'manual' | 'verified';

export const MATERIAL_PRICE_SOURCES: readonly MaterialPriceSource[] = [
  'estimated',
  'manual',
  'verified',
] as const;

export const PRICE_SOURCE_LABELS: Record<MaterialPriceSource, string> = {
  estimated: 'Estimated Benchmark',
  manual: 'Manual Yard Entry',
  verified: 'Verified Supplier Quote',
};

export interface JamaicaMaterialItem {
  id: string;
  sku: string;
  name: string;
  category: MaterialCategory;
  cassetteUsage: string;
  unit: string;
  /** Quantity required per standard Base 9×6 (96-cassette ex-slab) procurement allowance basis */
  qtyPerBaseHouse: number;
  /** Current average retail/trade benchmark in the Jamaican market (JMD per unit) */
  marketAvgJmd: number;
  /** What the mill currently pays per unit before delivery/handling (JMD) */
  currentPurchaseJmd: number;
  /** Delivery, wharfage, yard handling & cutting waste overhead added per unit (JMD) */
  currentOverheadJmd: number;
  /** Current active supplier name & Kingston/parish hub */
  currentSupplier: string;
  /** Best-priced vetted potential Jamaican supplier */
  bestSupplier: string;
  /** Best supplier location / parish hub */
  bestSupplierParish: string;
  /** Best potential supplier quoted unit purchase price (JMD) */
  bestPurchaseJmd: number;
  /** Estimated landed delivery/handling overhead with best potential supplier (JMD) */
  bestOverheadJmd: number;
  /** Minimum order quantity to unlock best potential supplier tier */
  bestSupplierMoq: string;
  /** Estimated lead time in business days */
  leadTimeDays: number;
  /** Market pricing reference note */
  marketNote: string;
  /** Explicit pricing provenance: seeded benchmark vs manual entry vs verified quote */
  priceSource?: MaterialPriceSource;
  updatedAt: string;
}

export interface ComputedMaterialEconomics {
  item: JamaicaMaterialItem;
  /** Landed current acquisition cost per unit (purchase + overhead) */
  currentAcquisitionUnitJmd: number;
  /** Landed best-supplier acquisition cost per unit (best purchase + best overhead) */
  bestAcquisitionUnitJmd: number;
  /** Current purchase vs Jamaican market avg (negative = beating market) */
  purchaseVsMarketUnitJmd: number;
  /** Per-unit savings by moving to best potential supplier (landed acquisition basis) */
  unitSavingsJmd: number;
  /** Percentage reduction in landed acquisition cost */
  unitSavingsPct: number;
  /** Scaled quantity across `houseCount` builds */
  scaledQty: number;
  /** Scaled totals (optionally including GCT) */
  scaledMarketTotalJmd: number;
  scaledPurchaseTotalJmd: number;
  scaledCurrentAcquisitionJmd: number;
  scaledBestAcquisitionJmd: number;
  /** Scalable difference = Current Acquisition - Best Supplier Acquisition (positive = savings) */
  scalableDifferenceJmd: number;
}

export interface ProcurementPortfolioSummary {
  houseCount: number;
  includeGct: boolean;
  gctRatePct: number;
  rows: ComputedMaterialEconomics[];
  totalMarketBenchmarkJmd: number;
  totalCurrentPurchaseJmd: number;
  totalCurrentAcquisitionJmd: number;
  totalBestAcquisitionJmd: number;
  totalScalableDifferenceJmd: number;
  savingsPctOfAcquisition: number;
  perHouseSavingsJmd: number;
  /** Precomputed executive scale ladder for 1, 5, 10, and 25 houses */
  scaleLadder: {
    houses: number;
    label: string;
    currentAcquisitionJmd: number;
    bestAcquisitionJmd: number;
    scalableDifferenceJmd: number;
  }[];
}

export const DEFAULT_JAMAICA_MATERIALS: JamaicaMaterialItem[] = [
  {
    id: 'jm-lumber-2x4',
    sku: 'JM-TIM-2416',
    name: '2×4×16 Kiln-Dried Treated SYP (#2 Prime)',
    category: 'Timber & Ply',
    cassetteUsage: 'All 50×90 / 50×98 perimeter stiles & rails',
    unit: 'stick (16 ft)',
    /** Quantity allowance per standard Base 9×6 (96-cassette ex-slab: 30 wall + 30 upper + 36 roof; includes trim/waste margin) */
    qtyPerBaseHouse: 145,
    marketAvgJmd: 2450,
    currentPurchaseJmd: 2380,
    currentOverheadJmd: 160,
    currentSupplier: 'Hardware & Lumber (Spanish Town Rd)',
    bestSupplier: 'Tank-Weld Metals & Lumber (Contractor Wholesale)',
    bestSupplierParish: 'St. Catherine / Ferry',
    bestPurchaseJmd: 2140,
    bestOverheadJmd: 120,
    bestSupplierMoq: '250 sticks / bundle',
    leadTimeDays: 2,
    marketNote: 'Southern Yellow Pine pressure-treated #2 Prime; Kingston retail range J$2,200–J$2,650.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-rafter-2x6',
    sku: 'JM-TIM-2616',
    name: '2×6×16 Structural Roof Rafters (Treated SYP)',
    category: 'Timber & Ply',
    cassetteUsage: 'Exposed mono-slope roof rafters & eaves',
    unit: 'stick (16 ft)',
    qtyPerBaseHouse: 20,
    marketAvgJmd: 3850,
    currentPurchaseJmd: 3720,
    currentOverheadJmd: 220,
    currentSupplier: 'Hardware & Lumber (Spanish Town Rd)',
    bestSupplier: 'Tank-Weld Metals & Lumber (Rio Bueno Direct)',
    bestSupplierParish: 'St. Catherine / Ferry',
    bestPurchaseJmd: 3360,
    bestOverheadJmd: 170,
    bestSupplierMoq: '60 sticks',
    leadTimeDays: 3,
    marketNote: 'Structural grade 2×6×16 dressed for exposed eaves; direct yard pricing saves ~10%.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-ply-half',
    sku: 'JM-PLY-0500',
    name: '1/2" 4×8 Cedar-Face Structural Plywood (CDX)',
    category: 'Timber & Ply',
    cassetteUsage: 'SO Solid & SV Service cassette dado skins',
    unit: 'sheet (4×8 ft)',
    qtyPerBaseHouse: 28,
    marketAvgJmd: 5400,
    currentPurchaseJmd: 5250,
    currentOverheadJmd: 270,
    currentSupplier: 'Lumber Depot (Papine)',
    bestSupplier: 'Tank-Weld Lumber Supermarket (50-Sheet Pallet)',
    bestSupplierParish: 'Kingston / Ferry',
    bestPurchaseJmd: 4680,
    bestOverheadJmd: 210,
    bestSupplierMoq: '50 sheets (1 pallet)',
    leadTimeDays: 2,
    marketNote: '4×8 structural exterior ply; Kingston market spans J$4,600–J$5,800 by veneer grade.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-ply-threeqtr',
    sku: 'JM-PLY-0750',
    name: '3/4" 4×8 Structural Floor / Marine Plywood',
    category: 'Timber & Ply',
    cassetteUsage: 'Optional FL elevated floor deck (0 on default slab Base; +36 if elevated)',
    unit: 'sheet (4×8 ft)',
    qtyPerBaseHouse: 0,
    marketAvgJmd: 8200,
    currentPurchaseJmd: 7950,
    currentOverheadJmd: 360,
    currentSupplier: 'Hardware & Lumber (Spanish Town Rd)',
    bestSupplier: 'Total Hardware Jamaica (Bulk Import Yard)',
    bestSupplierParish: 'Kingston 11',
    bestPurchaseJmd: 7150,
    bestOverheadJmd: 270,
    bestSupplierMoq: '40 sheets',
    leadTimeDays: 3,
    marketNote: 'Heavy 3/4" exterior-glue structural sheet for elevated pier & floor cassette decks.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-louver-cedar',
    sku: 'JM-TIM-LV14',
    name: '1×4×12 Dressed Cedar / Treated Louver Slats',
    category: 'Timber & Ply',
    cassetteUsage: 'LV Horizontal trade-wind louver cassettes',
    unit: 'board (12 ft)',
    qtyPerBaseHouse: 35,
    marketAvgJmd: 2650,
    currentPurchaseJmd: 2580,
    currentOverheadJmd: 160,
    currentSupplier: 'Lumber Depot (Papine)',
    bestSupplier: 'Kingston Millwork & Timber Co-op (Planed Direct)',
    bestSupplierParish: 'St. Andrew',
    bestPurchaseJmd: 2190,
    bestOverheadJmd: 120,
    bestSupplierMoq: '100 boards',
    leadTimeDays: 4,
    marketNote: 'Kiln-dried dressed 1×4 slats milled to uniform bevel for rain-shedding louvers.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-zinc-26g',
    sku: 'JM-ROOF-26G',
    name: '26-Gauge Corrugated Galvanized Zinc (12 ft)',
    category: 'Roofing & Metal',
    cassetteUsage: 'RF Mono-slope roof plane (2-groove lap)',
    unit: 'sheet (12 ft)',
    qtyPerBaseHouse: 36,
    marketAvgJmd: 5850,
    currentPurchaseJmd: 5690,
    currentOverheadJmd: 270,
    currentSupplier: 'Hardware & Lumber (Retail Trade)',
    bestSupplier: 'ARC Manufacturing Ltd. (Factory Direct — Bell Rd)',
    bestSupplierParish: 'Kingston 11',
    bestPurchaseJmd: 5050,
    bestOverheadJmd: 180,
    bestSupplierMoq: '50 sheets (factory roll)',
    leadTimeDays: 2,
    marketNote: 'Locally roll-formed 26-gauge Aluzinc/galvanized sheets; ARC factory direct cuts distributor markup.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-gutter-6in',
    sku: 'JM-ROOF-GUT6',
    name: '6" Half-Round Galvanized Gutter & Downpipe',
    category: 'Roofing & Metal',
    cassetteUsage: 'Rear mono-slope eave rainwater catchment',
    unit: 'length (10 ft)',
    qtyPerBaseHouse: 4,
    marketAvgJmd: 5450,
    currentPurchaseJmd: 5280,
    currentOverheadJmd: 260,
    currentSupplier: 'Hardware & Lumber',
    bestSupplier: 'ARC Manufacturing Ltd. (Roll-Formed Direct)',
    bestSupplierParish: 'Kingston 11',
    bestPurchaseJmd: 4590,
    bestOverheadJmd: 190,
    bestSupplierMoq: '12 lengths',
    leadTimeDays: 2,
    marketNote: 'Heavy-gauge tropical downpour gutter & downspout elbows sized for Blue Mountain rainfall.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-glass-10mm',
    sku: 'JM-GLZ-10MM',
    name: '10mm Clear Tempered Architectural Glass',
    category: 'Glazing',
    cassetteUsage: 'GL Full-height 50×90 / 50×98 glazed bays',
    unit: 'panel (44×90 in)',
    qtyPerBaseHouse: 4,
    marketAvgJmd: 24800,
    currentPurchaseJmd: 23900,
    currentOverheadJmd: 1500,
    currentSupplier: 'Caribbean Glass & Aluminium (Kingston)',
    bestSupplier: 'Jamaica Glass & Mirror Works (Commercial Crate)',
    bestSupplierParish: 'Kingston 5',
    bestPurchaseJmd: 20900,
    bestOverheadJmd: 1150,
    bestSupplierMoq: '20 panels (batch temper)',
    leadTimeDays: 7,
    marketNote: 'Cut-to-size hurricane-rated 10mm toughened glass; batch furnace runs cut tempering cost 13%.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-glass-6mm-up',
    sku: 'JM-GLZ-06UP',
    name: '6mm Tempered Clerestory Transom Glass',
    category: 'Glazing',
    cassetteUsage: 'UP Level 50×26" upper clerestory band',
    unit: 'panel (44×20 in)',
    qtyPerBaseHouse: 32,
    marketAvgJmd: 6950,
    currentPurchaseJmd: 6700,
    currentOverheadJmd: 420,
    currentSupplier: 'Caribbean Glass & Aluminium (Kingston)',
    bestSupplier: 'Jamaica Glass & Mirror Works (Batch Cut)',
    bestSupplierParish: 'Kingston 5',
    bestPurchaseJmd: 5850,
    bestOverheadJmd: 300,
    bestSupplierMoq: '40 panels',
    leadTimeDays: 5,
    marketNote: 'Uniform rectangular clerestory panes cut from single jumbo float sheets with low offcut waste.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-channel-alu',
    sku: 'JM-GLZ-6063',
    name: 'Dark Anodized 6063-T5 Glazing Channel (16 ft)',
    category: 'Glazing',
    cassetteUsage: 'GL & UP flush glazing gasket seat',
    unit: 'length (16 ft)',
    qtyPerBaseHouse: 22,
    marketAvgJmd: 4600,
    currentPurchaseJmd: 4450,
    currentOverheadJmd: 230,
    currentSupplier: 'Active Home Centre (Commercial Desk)',
    bestSupplier: 'Tropical Metal Products (Kingston Mill Direct)',
    bestSupplierParish: 'Kingston 11',
    bestPurchaseJmd: 3890,
    bestOverheadJmd: 170,
    bestSupplierMoq: '50 lengths',
    leadTimeDays: 3,
    marketNote: 'Corrosion-resistant dark bronze/black anodized aluminum extrusions for coastal salt air.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-bolts-m12',
    sku: 'JM-HDW-M12B',
    name: 'M12 × 100mm Concealed HDG Edge Bolts & Washers',
    category: 'Hardware & MEP',
    cassetteUsage: 'Twin 1.5" stile (76mm) rear-cavity horizontal structural joinery',
    unit: 'box (50 sets)',
    qtyPerBaseHouse: 8,
    marketAvgJmd: 11400,
    currentPurchaseJmd: 10950,
    currentOverheadJmd: 500,
    currentSupplier: 'Apex Hardware & Fasteners',
    bestSupplier: 'Jamaica Fasteners & Bolt Supply (Master Carton)',
    bestSupplierParish: 'Kingston 13',
    bestPurchaseJmd: 9250,
    bestOverheadJmd: 330,
    bestSupplierMoq: '12 boxes',
    leadTimeDays: 2,
    marketNote: 'Hot-dip galvanized M12 structural hex bolts with heavy fender washers & lock nuts.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-door-hw',
    sku: 'JM-HDW-304D',
    name: '304 Stainless Door Hardware (3 Hinges + Lever)',
    category: 'Hardware & MEP',
    cassetteUsage: 'DR Inset oiled-cedar entry cassettes',
    unit: 'set (per door)',
    qtyPerBaseHouse: 2,
    marketAvgJmd: 18500,
    currentPurchaseJmd: 17800,
    currentOverheadJmd: 850,
    currentSupplier: 'Active Home Centre',
    bestSupplier: 'Builders Hardware Kingston (Trade Account)',
    bestSupplierParish: 'Kingston 10',
    bestPurchaseJmd: 15400,
    bestOverheadJmd: 650,
    bestSupplierMoq: '10 sets',
    leadTimeDays: 3,
    marketNote: 'Marine-grade 304 brushed stainless steel hardware for zero coastal rust.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-mep-sv',
    sku: 'JM-MEP-SVKT',
    name: 'PEX-A Plumbing & Galvanized EMT Service Kit',
    category: 'Hardware & MEP',
    cassetteUsage: 'SV Service utility wet-wall cassettes',
    unit: 'kit (per SV bay)',
    qtyPerBaseHouse: 4,
    marketAvgJmd: 19800,
    currentPurchaseJmd: 19200,
    currentOverheadJmd: 900,
    currentSupplier: 'Jamaica Plumbing Supplies',
    bestSupplier: 'Kingston Plumbing & Electrical Wholesale',
    bestSupplierParish: 'St. Andrew',
    bestPurchaseJmd: 16700,
    bestOverheadJmd: 650,
    bestSupplierMoq: '6 kits',
    leadTimeDays: 2,
    marketNote: 'Color-coded hot/cold PEX risers, brass shutoffs, and 3/4" EMT electrical chase fittings.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-oil-finish',
    sku: 'JM-FIN-COIL',
    name: 'Exterior Penetrating Cedar Oil & UV Sealer (5-Gal)',
    category: 'Finish & Site',
    cassetteUsage: 'Weatherproofing all interior/exterior cedar faces',
    unit: 'pail (5 gal)',
    qtyPerBaseHouse: 3,
    marketAvgJmd: 31500,
    currentPurchaseJmd: 30400,
    currentOverheadJmd: 1200,
    currentSupplier: 'Sherwin-Williams Jamaica (New Kingston)',
    bestSupplier: 'BH Paints / Industrial Wood Coatings Direct',
    bestSupplierParish: 'Kingston 11',
    bestPurchaseJmd: 26800,
    bestOverheadJmd: 850,
    bestSupplierMoq: '8 pails',
    leadTimeDays: 2,
    marketNote: 'High-UV tropical penetrating timber oil with mildewcide for St. Andrew hillside exposure.',
    updatedAt: '2026-12-30',
  },
  {
    id: 'jm-site-curb',
    sku: 'JM-SIT-CURB',
    name: 'Concrete Curb Mix & Crushed Kingston Limestone',
    category: 'Finish & Site',
    cassetteUsage: 'Site allowance only — excluded from ex-yard cassette price (14 cu yd typ.)',
    unit: 'cu yd / pack',
    qtyPerBaseHouse: 0,
    marketAvgJmd: 12600,
    currentPurchaseJmd: 12200,
    currentOverheadJmd: 1250,
    currentSupplier: 'Local Aggregate Dealer (St. Andrew)',
    bestSupplier: 'Lydford / St. Thomas Quarry Direct (10-Yd Tipper)',
    bestSupplierParish: 'St. Ann / St. Thomas',
    bestPurchaseJmd: 10600,
    bestOverheadJmd: 800,
    bestSupplierMoq: '20 cu yds (2 tippers)',
    leadTimeDays: 2,
    marketNote: 'Washed white Jamaican limestone gravel + Carib Cement / aggregate pack; quarry tipper cuts haulage.',
    updatedAt: '2026-12-30',
  },
];

export function computeMaterialRowEconomics(
  item: JamaicaMaterialItem,
  houseCount: number,
  includeGct = false,
  gctRatePct = 15,
): ComputedMaterialEconomics {
  const safeHouses = Math.max(1, Math.min(200, Math.round(houseCount)));
  const taxMultiplier = includeGct ? 1 + Math.max(0, gctRatePct) / 100 : 1;

  const currentAcquisitionUnitJmd = Math.round(item.currentPurchaseJmd + item.currentOverheadJmd);
  const bestAcquisitionUnitJmd = Math.round(item.bestPurchaseJmd + item.bestOverheadJmd);
  const purchaseVsMarketUnitJmd = Math.round(item.currentPurchaseJmd - item.marketAvgJmd);
  const unitSavingsJmd = Math.round(currentAcquisitionUnitJmd - bestAcquisitionUnitJmd);
  const unitSavingsPct =
    currentAcquisitionUnitJmd > 0
      ? Number(((unitSavingsJmd / currentAcquisitionUnitJmd) * 100).toFixed(1))
      : 0;

  const scaledQty = Math.round(item.qtyPerBaseHouse * safeHouses);
  const scaledMarketTotalJmd = Math.round(item.marketAvgJmd * scaledQty * taxMultiplier);
  const scaledPurchaseTotalJmd = Math.round(item.currentPurchaseJmd * scaledQty * taxMultiplier);
  const scaledCurrentAcquisitionJmd = Math.round(
    currentAcquisitionUnitJmd * scaledQty * taxMultiplier,
  );
  const scaledBestAcquisitionJmd = Math.round(bestAcquisitionUnitJmd * scaledQty * taxMultiplier);
  const scalableDifferenceJmd = scaledCurrentAcquisitionJmd - scaledBestAcquisitionJmd;

  return {
    item,
    currentAcquisitionUnitJmd,
    bestAcquisitionUnitJmd,
    purchaseVsMarketUnitJmd,
    unitSavingsJmd,
    unitSavingsPct,
    scaledQty,
    scaledMarketTotalJmd,
    scaledPurchaseTotalJmd,
    scaledCurrentAcquisitionJmd,
    scaledBestAcquisitionJmd,
    scalableDifferenceJmd,
  };
}

export function computeProcurementPortfolio(
  items: readonly JamaicaMaterialItem[],
  houseCount: number,
  includeGct = false,
  gctRatePct = 15,
): ProcurementPortfolioSummary {
  const safeHouses = Math.max(1, Math.min(200, Math.round(houseCount)));
  const rows = items.map((item) =>
    computeMaterialRowEconomics(item, safeHouses, includeGct, gctRatePct),
  );

  const totalMarketBenchmarkJmd = rows.reduce((s, r) => s + r.scaledMarketTotalJmd, 0);
  const totalCurrentPurchaseJmd = rows.reduce((s, r) => s + r.scaledPurchaseTotalJmd, 0);
  const totalCurrentAcquisitionJmd = rows.reduce((s, r) => s + r.scaledCurrentAcquisitionJmd, 0);
  const totalBestAcquisitionJmd = rows.reduce((s, r) => s + r.scaledBestAcquisitionJmd, 0);
  const totalScalableDifferenceJmd = totalCurrentAcquisitionJmd - totalBestAcquisitionJmd;
  const savingsPctOfAcquisition =
    totalCurrentAcquisitionJmd > 0
      ? Number(((totalScalableDifferenceJmd / totalCurrentAcquisitionJmd) * 100).toFixed(1))
      : 0;
  const perHouseSavingsJmd = Math.round(totalScalableDifferenceJmd / safeHouses);

  const ladderSteps: { houses: number; label: string }[] = [
    { houses: 1, label: '1 House (Base)' },
    { houses: 5, label: '5 Houses (Cluster)' },
    { houses: 10, label: '10 Houses (Annual)' },
    { houses: 25, label: '25 Houses (Estate)' },
  ];

  const base1Rows = items.map((item) =>
    computeMaterialRowEconomics(item, 1, includeGct, gctRatePct),
  );
  const singleCurrentAcq = base1Rows.reduce((s, r) => s + r.scaledCurrentAcquisitionJmd, 0);
  const singleBestAcq = base1Rows.reduce((s, r) => s + r.scaledBestAcquisitionJmd, 0);

  const scaleLadder = ladderSteps.map(({ houses, label }) => {
    const currentAcquisitionJmd = singleCurrentAcq * houses;
    const bestAcquisitionJmd = singleBestAcq * houses;
    return {
      houses,
      label,
      currentAcquisitionJmd,
      bestAcquisitionJmd,
      scalableDifferenceJmd: currentAcquisitionJmd - bestAcquisitionJmd,
    };
  });

  return {
    houseCount: safeHouses,
    includeGct,
    gctRatePct,
    rows,
    totalMarketBenchmarkJmd,
    totalCurrentPurchaseJmd,
    totalCurrentAcquisitionJmd,
    totalBestAcquisitionJmd,
    totalScalableDifferenceJmd,
    savingsPctOfAcquisition,
    perHouseSavingsJmd,
    scaleLadder,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Neutralize spreadsheet formula prefixes (=, +, -, @) for safe admin CSV exports
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateJamaicaProcurementCsv(summary: ProcurementPortfolioSummary): string {
  const headers = [
    'SKU',
    'Material',
    'Category',
    'Unit',
    `Qty (${summary.houseCount}x Houses)`,
    'JM Market Avg (JMD)',
    'Current Purchase Price (JMD)',
    'Current Supplier',
    'Current Acquisition Landed (JMD)',
    'Best Potential Supplier',
    'Best Supplier Price (JMD)',
    'Best Acquisition Landed (JMD)',
    'Unit Savings (JMD)',
    'Savings %',
    `Scalable Difference ${summary.houseCount}x Houses (JMD)`,
    'MOQ',
    'Lead Time (Days)',
    'Price Source',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...summary.rows.map((r) =>
      [
        r.item.sku,
        r.item.name,
        r.item.category,
        r.item.unit,
        r.scaledQty,
        r.item.marketAvgJmd,
        r.item.currentPurchaseJmd,
        r.item.currentSupplier,
        r.currentAcquisitionUnitJmd,
        r.item.bestSupplier,
        r.item.bestPurchaseJmd,
        r.bestAcquisitionUnitJmd,
        r.unitSavingsJmd,
        `${r.unitSavingsPct}%`,
        r.scalableDifferenceJmd,
        r.item.bestSupplierMoq,
        r.item.leadTimeDays,
        PRICE_SOURCE_LABELS[r.item.priceSource ?? 'estimated'],
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  return lines.join('\n');
}
