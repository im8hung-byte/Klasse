import { computeHouseMetrics, createInitialConfig, PresetId } from './cassetteMath';
import { formatMoney, SiteSettings } from './siteSettings';

export type DossierCategory = 'all' | 'residence' | 'pavilion' | 'repurpose';
export type DossierDrawingTab = 'photo' | 'elevation' | 'section';

export interface ProjectDossier {
  id: string;
  archiveNumber: string;
  presetId: PresetId;
  name: string;
  category: Exclude<DossierCategory, 'all'>;
  spanLabel: string;
  frameRule: string;
  baysX: number;
  baysZ: number;
  wallPieces: number;
  totalPieces: number;
  priceKey: 'base' | 'hall' | 'mini' | 'front' | 'fenceKit' | 'deckKit';
  photoKey:
    | 'baseFlagship'
    | 'square40Pavilion'
    | 'hallPavilion'
    | 'miniVeranda'
    | 'frontPavilion'
    | 'fenceRepurpose'
    | 'deckRepurpose';
  summary: string;
  elevationNote: string;
  sectionNote: string;
  repurposePath: string;
  exclusions: string;
}

export interface SensoryMaterialStory {
  id: string;
  code: string;
  name: string;
  origin: string;
  finishSpec: string;
  sensoryNote: string;
  agingBehavior: string;
  swatchHex: string;
  accentHex: string;
}

export const SENSORY_MATERIALS: SensoryMaterialStory[] = [
  {
    id: 'oiled-cedar',
    code: 'MAT-01',
    name: 'Oiled Cedar Plywood & 2×4 Stiles',
    origin: 'KD treated SYP #2 chassis · ½" structural cedar-faced ply',
    finishSpec: '0.502" CNC inner dado · Zero exterior face fasteners',
    sensoryNote:
      'Warm matte timber grain set flush inside recessed shadow-line stiles. Absorbs bright midday glare on high St. Andrew ridges and warms under evening light.',
    agingBehavior:
      'Recoat exterior faces every 24–36 months with penetrating tung oil; concealed M12 edge bolts keep every face unbroken.',
    swatchHex: '#C58C59',
    accentHex: '#8E5A2E',
  },
  {
    id: 'galvanized-zinc',
    code: 'MAT-02',
    name: '26-Ga Corrugated Galvanized Zinc',
    origin: 'Two-groove weather-lap roof cassettes · 6" rear half-round galvanized gutter',
    finishSpec: 'Mono-slope roof plane decoupled above level 50×26" frieze',
    sensoryNote:
      'Fine silver-grey spangle reflects tropical solar gain while carrying steady rain music cleanly toward the rear rainwater collector.',
    agingBehavior:
      'Develops a calm matte mineral patina over 18 months; sits on flat modular roof cassettes so lower wall geometry is never cut.',
    swatchHex: '#A7B1B9',
    accentHex: '#5D6872',
  },
  {
    id: 'limestone-gravel',
    code: 'MAT-03',
    name: 'Crushed Kingston Limestone & Curb',
    origin: '6" compacted marl apron · Stepped concrete block perimeter curb',
    finishSpec: 'EPDM capillary break beneath continuous 2×4 vertical load path',
    sensoryNote:
      'Dry, pale mineral crunch underfoot that drains monsoon cloudbursts immediately away from the bottom timber rail with zero mud splashback.',
    agingBehavior:
      'Settles cleanly into hillside contours; allows a full structure to be unbolted years later leaving an unscarred gravel terrace.',
    swatchHex: '#DDD9CF',
    accentHex: '#8E8A80',
  },
];

export const PROJECT_DOSSIERS: ProjectDossier[] = [
  {
    id: 'jh-01-base',
    archiveNumber: 'DOSSIER 01 · BASE',
    presetId: 'base',
    name: 'Base Residence',
    category: 'residence',
    spanLabel: '9 × 7 Bays · 37.5 × 29.2 ft (40 ft Curb)',
    frameRule: '50 × 90 in lower (98" Live) · 50 × 26 in level clerestory',
    baysX: 9,
    baysZ: 7,
    wallPieces: 32,
    totalPieces: 100,
    priceKey: 'base',
    photoKey: 'baseFlagship',
    summary:
      'Flagship hillside family residence (32 lower perimeter bays + 32 level perimeter clerestories + 36 modular 50×90" roof cassettes) sized cleanly inside a 40-ft concrete curb.',
    elevationNote: '37.5 ft timber frame centered on 40 ft curb · front: 3 SO · GL · DR · GL · 3 LV.',
    sectionNote: 'Mono-slope zinc roof clearing level 26" clerestory · 2% rear gutter fall.',
    repurposePath: 'Expandable to 9×9 Square or separable into two independent Mini pavilions.',
    exclusions: 'Excludes site grading, hillside carry haulage, concrete slab/piers, and tax.',
  },
  {
    id: 'jh-02-hall',
    archiveNumber: 'DOSSIER 02 · HALL',
    presetId: 'hall',
    name: 'Hall Pavilion',
    category: 'pavilion',
    spanLabel: '7 × 4 Bays · 29.2 × 16.7 ft',
    frameRule: '50 × 90 in lower (98" Live) · 22 perimeter clerestories',
    baysX: 7,
    baysZ: 4,
    wallPieces: 22,
    totalPieces: 65,
    priceKey: 'hall',
    photoKey: 'hallPavilion',
    summary:
      'Wide open-plan timber hall (22 lower walls + 22 level clerestories + 21 modular roof cassettes) showing the exact 7-bay Kingston Harbour elevation (GL · GL · DR · GL · GL · LV · SO).',
    elevationNote: '7 consecutive 50" bays facing Kingston Harbour · unobstructed trade-wind crossflow.',
    sectionNote: '16.7 ft clear interior span · zero interior load-bearing partitions required.',
    repurposePath: 'Accepts +2 bays along width to step directly up to Base Residence geometry.',
    exclusions: 'Excludes site grading, hillside carry haulage, concrete piers, and tax.',
  },
  {
    id: 'jh-03-mini',
    archiveNumber: 'DOSSIER 03 · MINI',
    presetId: 'mini',
    name: 'Mini Pavilion',
    category: 'pavilion',
    spanLabel: '4 × 3 Bays · 16.7 × 12.5 ft (20 × 20 ft Veranda)',
    frameRule: '50 × 90 in lower (98" Live) · 14 lower walls · 14 clerestories',
    baysX: 4,
    baysZ: 3,
    wallPieces: 14,
    totalPieces: 36,
    priceKey: 'mini',
    photoKey: 'miniVeranda',
    summary:
      'Compact hillside studio and guest room (14 lower walls + 14 level clerestories + 8 modular roof cassettes) seated inside a 20×20 ft veranda datum.',
    elevationNote: '4 uniform 50" front bays (GL · DR · GL · LV) framed by veranda apron.',
    sectionNote: 'Two-person track carry complete in ~2.5 site assembly days using 19mm sockets.',
    repurposePath: 'Unbolts 100% into the rear & side enclosure of a future Hall or Base home.',
    exclusions: 'Excludes site grading, hillside carry haulage, slab curb, and tax.',
  },
  {
    id: 'jh-04-front',
    archiveNumber: 'DOSSIER 04 · FRONT',
    presetId: 'front',
    name: 'Front 5-Bay Run',
    category: 'pavilion',
    spanLabel: '5 × 1 Bays · 20.8 ft Linear Canopy',
    frameRule: '50 × 90 in lower · 50 × 26 in upper · non-habitable open run',
    baysX: 5,
    baysZ: 1,
    wallPieces: 5,
    totalPieces: 15,
    priceKey: 'front',
    photoKey: 'frontPavilion',
    summary:
      'Linear covered veranda elevation (5 lower bays + 5 upper clerestories + 5 canopy roof cassettes) built to the exact SO · GL · DR · GL · LV bay order. Requires post bracing for free-standing wind loads.',
    elevationNote: '5 bolted 50" bays (SO · GL · DR · GL · LV) under exposed 2×6 rafters and mono-slope zinc.',
    sectionNote: 'Single-line mono-slope canopy shading an open limestone terrace.',
    repurposePath: 'Becomes the front facade of a Mini or Hall pavilion with zero wasted lumber.',
    exclusions: 'Excludes site grading, carry haulage, footings, bracing posts, and tax.',
  },
  {
    id: 'jh-05-fence',
    archiveNumber: 'DOSSIER 05 · REPURPOSE KIT',
    presetId: 'one-piece',
    name: 'Starter Privacy Fence Kit',
    category: 'repurpose',
    spanLabel: '6 × 1 Bays · 25 ft Linear Screen',
    frameRule: '50 × 98 in Solid (SO) cassettes · concealed M12 bolts',
    baysX: 6,
    baysZ: 0,
    wallPieces: 6,
    totalPieces: 6,
    priceKey: 'fenceKit',
    photoKey: 'fenceRepurpose',
    summary:
      'Six production-grade SO solid cassettes deployed initially as a hillside boundary screen—later unbolted to become permanent rear house walls.',
    elevationNote: '6 × 50" solid oiled cedar panels · flush zero-face-bolt exterior.',
    sectionNote: 'Bolts directly to level concrete curb piers; zero sacrificial fence posts.',
    repurposePath: '100% of cassettes transfer directly into Mini, Hall, or Base wall bays.',
    exclusions: 'Excludes curb footings, hillside carry haulage, and tax.',
  },
  {
    id: 'jh-06-deck',
    archiveNumber: 'DOSSIER 06 · REPURPOSE KIT',
    presetId: 'mini',
    name: 'Elevated Veranda Deck Kit',
    category: 'repurpose',
    spanLabel: '4 × 2 Bays · 16.7 × 8.3 ft Timber Platform',
    frameRule: '50 × 98 in Floor (FL) + 4 Louver (LV) screen bays',
    baysX: 4,
    baysZ: 2,
    wallPieces: 4,
    totalPieces: 12,
    priceKey: 'deckKit',
    photoKey: 'deckRepurpose',
    summary:
      'Eight structural FL plywood floor cassettes paired with four cedar louver windbreak screens for sloped hillside decks that later enclose into a studio.',
    elevationNote: '4 × 50" breathable cedar louver screen bays overlooking the hillside slope.',
    sectionNote: 'Elevated 50×98" 2×4 joist floor cassettes rated to 40 psf live load.',
    repurposePath: 'Add 10 wall cassettes & roof deck later to convert platform into a Mini studio.',
    exclusions: 'Excludes concrete piers, hillside carry haulage, and tax.',
  },
];

export function getDossierPrice(dossier: ProjectDossier, settings: SiteSettings): number {
  if (dossier.priceKey === 'fenceKit') {
    return 6 * settings.piecePrices.SO;
  }
  if (dossier.priceKey === 'deckKit') {
    return 8 * settings.piecePrices.FL + 4 * settings.piecePrices.LV;
  }
  // Single source of truth: compute directly from active 50-inch BOM (no stale overrides)
  const cfg = createInitialConfig(dossier.priceKey, 'locked-timber');
  return computeHouseMetrics(cfg, {
    piecePrices: settings.piecePrices,
    taxRatePct: settings.taxRatePct,
  }).grandTotalJmd;
}

export function filterProjectDossiers(category: DossierCategory): ProjectDossier[] {
  if (category === 'all') return PROJECT_DOSSIERS;
  return PROJECT_DOSSIERS.filter((d) => d.category === category);
}

export function generateProjectDossierText(
  dossier: ProjectDossier,
  settings: SiteSettings,
): string {
  const listedPrice = getDossierPrice(dossier, settings);
  const lines = [
    `${settings.brandName.toUpperCase()} — ARCHITECTURAL PROJECT DOSSIER`,
    `${dossier.archiveNumber} · ${dossier.name}`,
    `Published by ${settings.studioName} (${[settings.millName, settings.editionLabel].filter(Boolean).join(' · ')})`,
    '========================================================================',
    '',
    '1. GEOMETRY & CHASSIS SPECIFICATION',
    `   Footprint / Span : ${dossier.spanLabel}`,
    `   Chassis Frame    : ${dossier.frameRule}`,
    `   Wall Cassettes   : ${dossier.wallPieces} units`,
    `   Total Pieces     : ${dossier.totalPieces} modular components`,
    `   Reference Ex-Yard: ${formatMoney(listedPrice, settings)} (${settings.currencyCode}, request-only)`,
    '',
    '2. ARCHITECTURAL SUMMARY',
    `   ${dossier.summary}`,
    '',
    '3. ELEVATION & SECTION NOTES',
    `   Elevation        : ${dossier.elevationNote}`,
    `   Section          : ${dossier.sectionNote}`,
    `   Interchange Path : ${dossier.repurposePath}`,
    '',
    '4. STANDARD CASSETTE RATES (EX-YARD)',
    `   SO Solid Wall (50×98×3.5")     : ${formatMoney(settings.piecePrices.SO, settings)}`,
    `   GL Glazed Wall (50×98×3.5")    : ${formatMoney(settings.piecePrices.GL, settings)}`,
    `   DR Inset Door (50×98×3.5")     : ${formatMoney(settings.piecePrices.DR, settings)}`,
    `   LV Cedar Louver (50×98×3.5")   : ${formatMoney(settings.piecePrices.LV, settings)}`,
    `   UP Upper Clerestory (50×26")   : ${formatMoney(settings.piecePrices.UP, settings)}`,
    `   FL Floor Ply (50×98×3.5")      : ${formatMoney(settings.piecePrices.FL, settings)}`,
    `   RF Roof Zinc (50×98×3.5")      : ${formatMoney(settings.piecePrices.RF, settings)}`,
    '',
    '5. EXPLICIT EXCLUSIONS & REQUEST-ONLY TERMS',
    `   ${dossier.exclusions}`,
    `   Tax Rate Notice  : ${settings.taxLabel} (${settings.taxRatePct}%) calculated upon engineering sign-off.`,
    `   Inquiry Desk     : ${settings.contactEmail}`,
    '   Note: Reconcile bay-to-bay centerlines against exact 50-inch widths prior to slab curb pour.',
  ];
  return lines.join('\n');
}
