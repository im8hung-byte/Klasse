/**
 * Architectural Project Dossiers & Sensory Material Vocabulary
 * Unified 1:1 with canonical HOUSE_PRESETS and verified site photography.
 */

import { PresetId } from './cassetteMath';
import { HOUSE_MEDIA } from './mediaAssets';
import {
  AUTHORITATIVE_KITS,
  AUTHORITATIVE_MODELS,
  getAuthoritativeKitPrice,
  getAuthoritativeModelPrice,
} from './modelRegistry';
import {
  DEFAULT_SITE_SETTINGS,
  formatMoney,
  SiteSettings,
} from './siteSettings';

export type DossierCategory = 'all' | 'residence' | 'pavilion' | 'repurpose';
export type DossierDrawingTab = 'photo' | 'elevation' | 'section';

export type DossierPriceKey =
  | 'one-piece'
  | 'front'
  | 'mini'
  | 'hall'
  | 'base'
  | 'square-40'
  | 'fence'
  | 'deck';

export interface ProjectDossier {
  id: string;
  archiveNumber: string;
  name: string;
  category: Exclude<DossierCategory, 'all'>;
  presetId: PresetId;
  photoKey: keyof typeof HOUSE_MEDIA;
  priceKey: DossierPriceKey;
  baysX: number;
  baysZ: number;
  spanLabel: string;
  wallPieces: number;
  totalPieces: number;
  frameRule: string;
  summary: string;
  elevationNote: string;
  sectionNote: string;
  exclusions: string;
  specGrid: {
    baysX: number;
    baysZ: number;
    lowerCassettes: number;
    upperCassettes: number;
    roofOrDeckCassettes: number;
    totalCassettes: number;
  };
}

export interface SensoryMaterialSpec {
  id: string;
  code: string;
  name: string;
  origin: string;
  swatchHex: string;
  accentHex: string;
  sensoryNote: string;
  agingBehavior: string;
}

export const SENSORY_MATERIALS: SensoryMaterialSpec[] = [
  {
    id: 'mat-cedar',
    code: 'MAT-01 · OILED CEDAR & SYP #2',
    name: 'Oiled Cedar Plywood & KD 2×4 Frame',
    origin: 'Mill 01 Kingston · 0.502" CNC Dado Groove',
    swatchHex: '#C5935B',
    accentHex: '#8F5B30',
    sensoryNote:
      'Warm rotary cedar-face 1/2" structural plywood recessed smoothly inside kiln-dried 2×4 stiles with zero exterior face screws.',
    agingBehavior:
      'Deepens to rich honey-amber under tropical sun; re-oil every 24–36 months with penetrating tung/linseed blend.',
  },
  {
    id: 'mat-zinc',
    code: 'MAT-02 · 26-GA GALVANIZED ZINC',
    name: 'Corrugated Galvanized Zinc Roof',
    origin: 'Two-Groove Weather Lap · 2% Rear Fall',
    swatchHex: '#9AA0A6',
    accentHex: '#63696F',
    sensoryNote:
      'Crisp sinusoidal metallic spangle reflecting midday Caribbean solar load while draining cleanly to a rear 6" half-round gutter.',
    agingBehavior:
      'Weathers naturally from bright metallic spangle into a calm matte dove-grey zinc oxide patina.',
  },
  {
    id: 'mat-limestone',
    code: 'MAT-03 · CRUSHED KINGSTON LIMESTONE',
    name: 'Board-Formed Concrete Curb & Marl',
    origin: 'St. Andrew Hills · Capillary-Break Sill',
    swatchHex: '#D8D4CA',
    accentHex: '#ACA79C',
    sensoryNote:
      'Pale honed aggregate concrete perimeter curb bedded over free-draining crushed limestone gravel, lifting timber stiles dry above storm runoff.',
    agingBehavior:
      'Locks stably into hillside soil with zero washout; develops subtle mineral character against green lawn.',
  },
];

function buildModelDossier(params: {
  id: string;
  archiveNumber: string;
  presetId: PresetId;
  photoKey: keyof typeof HOUSE_MEDIA;
  spanLabel: string;
  frameRule: string;
  summary: string;
  elevationNote: string;
  sectionNote: string;
  exclusions: string;
}): ProjectDossier {
  const model = AUTHORITATIVE_MODELS[params.presetId];
  return {
    id: params.id,
    archiveNumber: params.archiveNumber,
    name: model.name,
    category: model.category,
    presetId: params.presetId,
    photoKey: params.photoKey,
    priceKey: params.presetId,
    baysX: model.baysX,
    baysZ: model.baysZ,
    spanLabel: params.spanLabel,
    wallPieces: model.counts.lower,
    totalPieces: model.counts.total,
    frameRule: params.frameRule,
    summary: params.summary,
    elevationNote: params.elevationNote,
    sectionNote: params.sectionNote,
    exclusions: params.exclusions,
    specGrid: {
      baysX: model.baysX,
      baysZ: model.baysZ,
      lowerCassettes: model.counts.lower,
      upperCassettes: model.counts.upper,
      roofOrDeckCassettes: model.counts.roof,
      totalCassettes: model.counts.total,
    },
  };
}

const FENCE_KIT = AUTHORITATIVE_KITS.find((k) => k.id === 'fence-6bay')!;
const DECK_KIT = AUTHORITATIVE_KITS.find((k) => k.id === 'deck-veranda')!;

export const PROJECT_DOSSIERS: ProjectDossier[] = [
  buildModelDossier({
    id: 'jh-01-base',
    archiveNumber: 'DOSSIER 01 · RESIDENCE 9×6',
    presetId: 'base',
    photoKey: 'baseFlagship',
    spanLabel: '9 × 6 Bays · 37.5 × 25.0 ft · 938 sq ft',
    frameRule: '30 lower + 30 upper + 36 roof',
    summary:
      'Flagship single-story family residence sized cleanly for a 40-foot slab. Front facade sequence: 3 SO · GL · DR · GL · 3 LV beneath 30 level clerestories and 36 zinc roof cassettes.',
    elevationNote: `Front: ${AUTHORITATIVE_MODELS.base.frontSequence} (${AUTHORITATIVE_MODELS.base.frontSpanIn} in)`,
    sectionNote: '50×90" lower + level 50×26" UP · 2% mono-slope to rear gutter',
    exclusions:
      'Ex-yard cassette estimate only. Excludes hillside grading, concrete slab/curb, haulage, plumbing/electrical, and 15% GCT.',
  }),
  buildModelDossier({
    id: 'jh-02-estate',
    archiveNumber: 'DOSSIER 02 · ESTATE 8×9',
    presetId: 'square-40',
    photoKey: 'square40Pavilion',
    spanLabel: '8 × 9 Bays · 33.3 × 37.5 ft · 1,250 sq ft',
    frameRule: '34 lower + 34 upper + 40 roof',
    summary:
      'Our largest single-story residence inside a 40 × 40 ft curb. Front facade sequence: SO · LV · SO · DR · GL · GL · LV · SO with 34 level clerestories and 40 corrugated zinc roof cassettes.',
    elevationNote: `Front: ${AUTHORITATIVE_MODELS['square-40'].frontSequence} (${AUTHORITATIVE_MODELS['square-40'].frontSpanIn} in)`,
    sectionNote: '5 roof rows (40 RF) · 450 in deep · 1,250 sq ft enclosed',
    exclusions:
      'Ex-yard cassette estimate only. Excludes site preparation, concrete slab/curb, island haulage, interior MEP, and 15% GCT.',
  }),
  buildModelDossier({
    id: 'jh-03-hall',
    archiveNumber: 'DOSSIER 03 · PAVILION 6×4',
    presetId: 'hall',
    photoKey: 'hallPavilion',
    spanLabel: '6 × 4 Bays · 25.0 × 16.7 ft · 417 sq ft',
    frameRule: '20 lower + 20 upper + 18 roof',
    summary:
      'Open-span gathering hall, hillside guesthouse, or workshop. Front facade sequence: GL · GL · DR · GL · LV · SO beneath 20 level clerestories and 18 zinc roof cassettes.',
    elevationNote: `Front: ${AUTHORITATIVE_MODELS.hall.frontSequence} (${AUTHORITATIVE_MODELS.hall.frontSpanIn} in)`,
    sectionNote: '3 roof rows (18 RF) · 200 in deep · expands directly to 9×6',
    exclusions:
      'Ex-yard cassette estimate only. Excludes slab/pier foundation, site haulage, utility tie-ins, and 15% GCT.',
  }),
  buildModelDossier({
    id: 'jh-04-mini',
    archiveNumber: 'DOSSIER 04 · STUDIO 4×3',
    presetId: 'mini',
    photoKey: 'miniVeranda',
    spanLabel: '4 × 3 Bays · 16.7 × 12.5 ft · 208 sq ft',
    frameRule: '14 lower + 14 upper + 8 roof',
    summary:
      'Self-contained hillside studio or guest cabin built from 36 cassettes. Front facade sequence: GL · DR · GL · LV beneath 14 level clerestories and 8 zinc roof cassettes.',
    elevationNote: `Front: ${AUTHORITATIVE_MODELS.mini.frontSequence} (${AUTHORITATIVE_MODELS.mini.frontSpanIn} in)`,
    sectionNote: '2 roof rows (8 RF) · 150 in deep · two-person carry in ~2.5 days',
    exclusions:
      'Ex-yard cassette estimate only. Excludes site grading, piers/curb, transport, finishes, and 15% GCT.',
  }),
  buildModelDossier({
    id: 'jh-05-front',
    archiveNumber: 'DOSSIER 05 · VERANDA 5×0',
    presetId: 'front',
    photoKey: 'frontPavilion',
    spanLabel: '5 × 0 Bays · 20.8 × 4.2 ft canopy · 87 sq ft',
    frameRule: '5 lower + 5 upper + 5 roof',
    summary:
      'Five-bay linear veranda canopy (SO · GL · DR · GL · LV) spanning 20.8 ft with 5 level clerestories and 5 corrugated zinc roof cassettes ready to expand into a full enclosure.',
    elevationNote: `Front: ${AUTHORITATIVE_MODELS.front.frontSequence} (${AUTHORITATIVE_MODELS.front.frontSpanIn} in linear run)`,
    sectionNote: '1 roof row (5 RF) · 50 in canopy projection · zero return walls',
    exclusions:
      'Ex-yard cassette estimate only. Excludes anchor pad, delivery haulage, and 15% GCT.',
  }),
  buildModelDossier({
    id: 'jh-06-module',
    archiveNumber: 'DOSSIER 06 · MODULE 1×0',
    presetId: 'one-piece',
    photoKey: 'singleCassetteScale',
    spanLabel: '1 × 0 Bay · 50 × 90 × 3.5 in · 0 sq ft',
    frameRule: '1 standalone SO cassette',
    summary:
      'Single standalone 50 × 90 × 3.5 in solid oiled-cedar wall cassette (SO) with 0.502 in CNC dado joinery and concealed M12 edge-bolt bores—100% compatible across all 6 models.',
    elevationNote: 'Standalone bay: 1 × SO (50 in W × 90 in H × 3.5 in D)',
    sectionNote: '3.5 in nominal wall thickness · zero roof, floor, or return walls',
    exclusions:
      'Ex-yard single module estimate. Excludes delivery, concrete mounting curb, and 15% GCT.',
  }),
  {
    id: 'jh-07-fence',
    archiveNumber: 'DOSSIER 07 · 6-BAY FENCE KIT',
    name: FENCE_KIT.name,
    category: 'repurpose',
    presetId: FENCE_KIT.linkedPresetId,
    photoKey: 'fenceRepurpose',
    priceKey: 'fence',
    baysX: FENCE_KIT.baysX,
    baysZ: FENCE_KIT.baysZ,
    spanLabel: FENCE_KIT.spanLabel,
    wallPieces: FENCE_KIT.totalCassettes,
    totalPieces: FENCE_KIT.totalCassettes,
    frameRule: FENCE_KIT.frameRule,
    summary:
      'Six solid oiled-cedar wall cassettes bolted flush edge-to-edge on a low concrete curb—zero exterior face bolts today, and 100% reusable as structural house wall bays later.',
    elevationNote: 'Linear run: SO · SO · SO · SO · SO · SO (300 in)',
    sectionNote: 'Concealed M12 edge bolts · unbolts cleanly for phase-two walls',
    exclusions:
      'Ex-yard 6-cassette kit estimate. Excludes concrete curb, haulage, and 15% GCT.',
    specGrid: {
      baysX: FENCE_KIT.baysX,
      baysZ: FENCE_KIT.baysZ,
      lowerCassettes: FENCE_KIT.totalCassettes,
      upperCassettes: 0,
      roofOrDeckCassettes: 0,
      totalCassettes: FENCE_KIT.totalCassettes,
    },
  },
  {
    id: 'jh-08-deck',
    archiveNumber: 'DOSSIER 08 · VERANDA DECK KIT',
    name: DECK_KIT.name,
    category: 'repurpose',
    presetId: DECK_KIT.linkedPresetId,
    photoKey: 'deckRepurpose',
    priceKey: 'deck',
    baysX: DECK_KIT.baysX,
    baysZ: DECK_KIT.baysZ,
    spanLabel: DECK_KIT.spanLabel,
    wallPieces: 4,
    totalPieces: DECK_KIT.totalCassettes,
    frameRule: DECK_KIT.frameRule,
    summary:
      'Eight structural floor cassettes (8 × FL) on concrete piers paired with four angled cedar louver bays (4 × LV) creating a sunlit hillside terrace and breeze screen.',
    elevationNote: 'Breeze screen: LV · LV · LV · LV over 4×2 FL deck',
    sectionNote: '3/4" structural CDX deck on 50"×49" pier grid · expands to Studio 4×3',
    exclusions:
      'Ex-yard 12-cassette kit estimate. Excludes concrete piers, haulage, and 15% GCT.',
    specGrid: {
      baysX: DECK_KIT.baysX,
      baysZ: DECK_KIT.baysZ,
      lowerCassettes: 4,
      upperCassettes: 0,
      roofOrDeckCassettes: 8,
      totalCassettes: DECK_KIT.totalCassettes,
    },
  },
];

export function filterProjectDossiers(category: DossierCategory): ProjectDossier[] {
  if (category === 'all') return PROJECT_DOSSIERS;
  return PROJECT_DOSSIERS.filter((d) => d.category === category);
}

export function getDossierPrice(
  dossier: ProjectDossier,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): number {
  if (dossier.priceKey === 'fence') {
    return getAuthoritativeKitPrice(FENCE_KIT, settings);
  }
  if (dossier.priceKey === 'deck') {
    return getAuthoritativeKitPrice(DECK_KIT, settings);
  }
  return getAuthoritativeModelPrice(dossier.priceKey, settings, 'locked-timber');
}

export function generateProjectDossierText(
  dossier: ProjectDossier,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): string {
  const priceJmd = getDossierPrice(dossier, settings);
  const lines = [
    '========================================================================',
    `${settings.brandName.toUpperCase()} — ARCHITECTURAL PROJECT DOSSIER`,
    `${dossier.archiveNumber} · ${dossier.name.toUpperCase()}`,
    '========================================================================',
    '',
    `Model:              ${dossier.name}`,
    `Grid / Span:        ${dossier.spanLabel}`,
    `Cassette Breakdown: ${dossier.frameRule} (${dossier.totalPieces} total pcs)`,
    `Ex-Yard Estimate:   ${formatMoney(priceJmd, settings)} (${settings.currencyCode})`,
    '',
    'OVERVIEW:',
    dossier.summary,
    '',
    'ELEVATION & SECTION NOTES:',
    `  Elevation: ${dossier.elevationNote}`,
    `  Section:   ${dossier.sectionNote}`,
    '',
    'EXPLICIT EXCLUSIONS:',
    dossier.exclusions,
    '',
    `Stewardship: ${settings.contactEmail} · ${settings.millName}`,
  ];
  return lines.join('\n');
}
