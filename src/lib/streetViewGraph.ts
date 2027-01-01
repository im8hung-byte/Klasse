/**
 * Interconnected multi-angle Street View & Orthographic CAD viewpoint graph for
 * Modular Timber Studio. Every node is strictly verified against Master CAD
 * specifications in cassetteMath.ts and DETACHED_GARAGE_SPEC in garageVehicles3D.ts,
 * and registered in IMAGE_MASTER_REGISTRY (mediaAssets.ts).
 */

import { isPresetRotationAllowed, PieceCode, PresetId, WallBayType } from './cassetteMath';
import { CASSETTE_STUDIO_PHOTOS, HOUSE_MEDIA, VERIFIED_SCHEMATICS } from './mediaAssets';

export type AssetClassification =
  | 'generated-visualization'
  | 'studio-specimen'
  | 'cad-blueprint';

export const ASSET_CLASSIFICATION_LABELS: Record<AssetClassification, string> = {
  'generated-visualization': 'CAD-Referenced Visualization',
  'studio-specimen': 'Cassette Studio Specimen',
  'cad-blueprint': 'Orthographic CAD Blueprint',
};

export type StreetViewLinkKind = 'walk' | 'door' | 'drone' | 'lighting';

export interface StreetViewLink {
  targetId: string;
  label: string;
  kind: StreetViewLinkKind;
  /** Position on the 16:9 frame (0..100%) */
  xPct: number;
  yPct: number;
  /** Visual ground chevron direction in degrees (0 = forward/up, 90 = right, 180 = back, -90 = left) */
  arrowDeg: number;
}

export type StreetViewCategory =
  | 'exterior'
  | 'diagonal'
  | 'elevated'
  | 'interior'
  | 'dusk'
  | 'detail';

export interface StreetViewNode {
  id: string;
  presetId: PresetId;
  shortLabel: string;
  title: string;
  subtitle: string;
  compass: string;
  angleDeg: number;
  elevationLabel: string;
  category: StreetViewCategory;
  src: string;
  alt: string;
  isNativeDusk?: boolean;
  /** Architectural site mini-map coordinates (0..100%) */
  mapX: number;
  mapY: number;
  /** Camera look heading on the site mini-map in degrees (0 = North/up, 90 = East/right, 180 = South/down, 270 = West/left) */
  headingDeg: number;
  /** Maps to calibrated 4-band cassette homography station in cassetteSwaps.ts when available */
  facadeStationId?: string;
  /** Honest visual classification displayed in Reality Studio */
  classification?: AssetClassification;
  /** Optional explicit note when a visual plate warrants clarification */
  geometryDisclosure?: string;
  /** Street View interactive ground chevrons / portals to adjacent viewpoints */
  links: readonly StreetViewLink[];
}

export function getNodeClassification(node: StreetViewNode): AssetClassification {
  if (node.classification) return node.classification;
  if (node.src.endsWith('.svg')) return 'cad-blueprint';
  return node.category === 'detail' ? 'studio-specimen' : 'generated-visualization';
}

export const STREET_VIEW_MAX_ZOOM = 3.0;

export function clampStreetViewZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(1, Math.min(STREET_VIEW_MAX_ZOOM, Number(zoom.toFixed(2))));
}

/**
 * Complete 13-node CAD-verified Street View tour for the flagship Residence 9×6
 * Jack's Hill compound: covers direct south front, east 6-bay elevation, NE 225°
 * three-quarter, direct north rear 9-bay elevation (with exact Ford PIU & BMW G80 M3
 * Competition rear views), exact orthographic West 6-bay CAD, North Rear CAD, and
 * 9×6 Site/Carport Plan CAD, elevated south drone overview, interior living hall,
 * blue-hour twilight, and 3 material close-ups.
 */
export const BASE_STREET_VIEW_NODES: readonly StreetViewNode[] = [
  {
    id: 'south-overview',
    presetId: 'base',
    shortLabel: 'Front 0°',
    title: 'Residence 9×6 · Direct Front Overview',
    subtitle: '9 front bays (3 SO · GL · solid cedar DR · GL · 3 LV) & 15-ft detached 2-car carport',
    compass: 'S · 0°',
    angleDeg: 0,
    elevationLabel: 'Eye Level · 5 ft',
    category: 'exterior',
    classification: 'generated-visualization',
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: HOUSE_MEDIA.baseFlagship.alt,
    mapX: 50,
    mapY: 85,
    headingDeg: 0,
    facadeStationId: 'hero-0',
    links: [
      { targetId: 'se-diagonal', label: 'Walk to East 6-Bay Elevation (90°)', kind: 'walk', xPct: 87, yPct: 83, arrowDeg: 48 },
      { targetId: 'west-cad', label: 'Inspect West 6-Bay CAD (270°)', kind: 'walk', xPct: 24, yPct: 82, arrowDeg: -52 },
      { targetId: 'interior-hall', label: 'Step Inside Living Hall', kind: 'door', xPct: 67.2, yPct: 65, arrowDeg: 0 },
      { targetId: 'aerial-south', label: 'Ascend to 35 ft Drone View', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
    ],
  },
  {
    id: 'se-diagonal',
    presetId: 'base',
    shortLabel: 'East 90°',
    title: 'Residence 9×6 · East 6-Bay Elevation',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO), 6 level clerestories & mono-slope zinc roof',
    compass: 'E · 90°',
    angleDeg: 90,
    elevationLabel: 'Eye Level · 5 ft',
    category: 'diagonal',
    classification: 'generated-visualization',
    src: '/assets/images/base_east_90_verified.jpg',
    alt: 'CAD-referenced direct east side elevation visualization of Residence 9×6 showing exact 6 bays (SO · LV · SO · GL · LV · SO), 6 level 50×26 inch clerestories, clean oiled-cedar mono-slope fascia, and 6-inch galvanized rear gutter',
    mapX: 87,
    mapY: 54,
    headingDeg: 270,
    facadeStationId: 'east-90',
    links: [
      { targetId: 'south-overview', label: 'Walk left to South Front (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
      { targetId: 'ne-diagonal', label: 'Walk around to Northeast Corner (NE 225°)', kind: 'walk', xPct: 86, yPct: 80, arrowDeg: 55 },
      { targetId: 'interior-hall', label: 'Step Inside Living Hall', kind: 'door', xPct: 56, yPct: 62, arrowDeg: 0 },
    ],
  },
  {
    id: 'ne-diagonal',
    presetId: 'base',
    shortLabel: 'NE 225°',
    title: 'Residence 9×6 · Northeast Three-Quarter',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays + south-facing carport vehicles',
    compass: 'NE · 225°',
    angleDeg: 225,
    elevationLabel: 'Eye Level · 6 ft',
    category: 'diagonal',
    classification: 'generated-visualization',
    src: '/assets/images/base_ne_225_cad_v2.jpg',
    alt: 'CAD-referenced northeast diagonal visualization of Residence 9×6 showing exact 6 east bays (SO · LV · SO · GL · LV · SO) meeting exact 9 north rear bays under a gentle 2% mono-slope corrugated zinc roof, 6-inch gutter, and detached carport showing Portimao Blue BMW G80 M3 Competition and Black 6th-gen Ford Police Interceptor Utility facing South',
    mapX: 86,
    mapY: 20,
    headingDeg: 225,
    links: [
      { targetId: 'se-diagonal', label: 'Walk around East Flank (90°)', kind: 'walk', xPct: 14, yPct: 78, arrowDeg: -50 },
      { targetId: 'north-rear', label: 'Walk along North Rear Elevation (180°)', kind: 'walk', xPct: 78, yPct: 84, arrowDeg: 78 },
      { targetId: 'interior-hall', label: 'Enter Rear Cedar Door', kind: 'door', xPct: 63, yPct: 66, arrowDeg: 0 },
    ],
  },
  {
    id: 'north-rear',
    presetId: 'base',
    shortLabel: 'Rear 180°',
    title: 'Residence 9×6 · Direct North Rear Elevation',
    subtitle: '9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO), 6" gutter & south-facing carport vehicles',
    compass: 'N · 180°',
    angleDeg: 180,
    elevationLabel: 'Eye Level · 5 ft',
    category: 'exterior',
    classification: 'generated-visualization',
    src: '/assets/images/base_rear_9bay_cad_v2.jpg',
    alt: HOUSE_MEDIA.cutawayLiving.alt,
    mapX: 54,
    mapY: 14,
    headingDeg: 180,
    facadeStationId: 'rear-180',
    links: [
      { targetId: 'ne-diagonal', label: 'Walk left to Northeast Corner (NE 225°)', kind: 'walk', xPct: 14, yPct: 84, arrowDeg: -80 },
      { targetId: 'west-cad', label: 'Inspect West 6-Bay CAD (270°)', kind: 'walk', xPct: 86, yPct: 84, arrowDeg: 80 },
      { targetId: 'interior-hall', label: 'Enter Rear Cedar Door', kind: 'door', xPct: 38.5, yPct: 66, arrowDeg: 0 },
      { targetId: 'rear-cad', label: 'Inspect Rear 180° Orthographic CAD', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
    ],
  },
  {
    id: 'west-cad',
    presetId: 'base',
    shortLabel: 'West CAD',
    title: 'Residence 9×6 · Authoritative West 6-Bay CAD',
    subtitle: '6 west bays (SO · LV · GL · SO · LV · SO) · 6 level 50×26" clerestories · 2% mono-slope roof',
    compass: 'W · 270°',
    angleDeg: 270,
    elevationLabel: 'Orthographic CAD',
    category: 'detail',
    classification: 'cad-blueprint',
    src: VERIFIED_SCHEMATICS.base.left!.src,
    alt: VERIFIED_SCHEMATICS.base.left!.alt,
    mapX: 20,
    mapY: 48,
    headingDeg: 90,
    links: [
      { targetId: 'north-rear', label: 'Walk to North Rear Elevation (180°)', kind: 'walk', xPct: 16, yPct: 82, arrowDeg: -75 },
      { targetId: 'south-overview', label: 'Return to South Front Elevation (0°)', kind: 'walk', xPct: 84, yPct: 82, arrowDeg: 75 },
      { targetId: 'plan-cad', label: 'Inspect 9×6 Site & Carport Plan CAD', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
    ],
  },
  {
    id: 'aerial-south',
    presetId: 'base',
    shortLabel: 'South Drone',
    title: 'Residence 9×6 · Elevated South Drone Overview',
    subtitle: 'Full 9×6 roof geometry (36 RF cassettes), 15-ft breezeway & detached 2-car carport',
    compass: 'Aerial · S',
    angleDeg: 350,
    elevationLabel: 'Drone · 35 ft',
    category: 'elevated',
    classification: 'generated-visualization',
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'CAD-referenced elevated 35-foot south drone visualization of Residence 9×6 (96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport overlooking Kingston Harbour',
    mapX: 46,
    mapY: 93,
    headingDeg: 0,
    links: [
      { targetId: 'south-overview', label: 'Drop to Eye-Level South Lawn', kind: 'walk', xPct: 54, yPct: 84, arrowDeg: 180 },
      { targetId: 'plan-cad', label: 'Switch to 9×6 Site & Carport Plan CAD', kind: 'drone', xPct: 76, yPct: 26, arrowDeg: 0 },
    ],
  },
  {
    id: 'plan-cad',
    presetId: 'base',
    shortLabel: '9×6 Plan',
    title: 'Residence 9×6 · Authoritative Site & Bay Plan CAD',
    subtitle: '9×6 modular bay grid (938 sq ft) + 15-ft detached 2-car carport (Ford PIU + BMW G80 M3 Comp South-facing)',
    compass: 'Plan · Top',
    angleDeg: 315,
    elevationLabel: 'Orthographic Plan',
    category: 'elevated',
    classification: 'cad-blueprint',
    src: VERIFIED_SCHEMATICS.base.plan.src,
    alt: VERIFIED_SCHEMATICS.base.plan.alt,
    mapX: 32,
    mapY: 22,
    headingDeg: 180,
    links: [
      { targetId: 'south-overview', label: 'Return to South Front Overview (0°)', kind: 'walk', xPct: 50, yPct: 86, arrowDeg: 180 },
      { targetId: 'west-cad', label: 'Inspect West 6-Bay CAD (270°)', kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -75 },
      { targetId: 'rear-cad', label: 'Inspect Rear 9-Bay CAD (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 75 },
    ],
  },
  {
    id: 'rear-cad',
    presetId: 'base',
    shortLabel: 'Rear CAD',
    title: 'Residence 9×6 · Authoritative Rear 9-Bay CAD',
    subtitle: '9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) · 9 level 50×26" UP · 6" rear gutter',
    compass: 'CAD · 180°',
    angleDeg: 195,
    elevationLabel: 'Orthographic CAD',
    category: 'detail',
    classification: 'cad-blueprint',
    src: VERIFIED_SCHEMATICS.base.rear!.src,
    alt: VERIFIED_SCHEMATICS.base.rear!.alt,
    mapX: 66,
    mapY: 16,
    headingDeg: 180,
    links: [
      { targetId: 'north-rear', label: 'Return to North Rear Visualization', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
      { targetId: 'plan-cad', label: 'Inspect 9×6 Site & Carport Plan CAD', kind: 'drone', xPct: 20, yPct: 24, arrowDeg: 0 },
    ],
  },
  {
    id: 'interior-hall',
    presetId: 'base',
    shortLabel: 'Inside Hall',
    title: 'Residence 9×6 · Interior Living Hall',
    subtitle: '9 interior bays (3 LV · GL · DR · GL · 3 SO), exposed 2×6 rafters & Kingston Harbour vista',
    compass: 'Interior · S',
    angleDeg: 0,
    elevationLabel: 'Inside · 5 ft',
    category: 'interior',
    classification: 'generated-visualization',
    src: '/assets/images/base_interior_9bay_verified.jpg',
    alt: HOUSE_MEDIA.interiorVista.alt,
    mapX: 62,
    mapY: 48,
    headingDeg: 180,
    links: [
      { targetId: 'south-overview', label: 'Step Outside to South Lawn Overview', kind: 'door', xPct: 50, yPct: 64, arrowDeg: 0 },
      { targetId: 'north-rear', label: 'Exit to North Rear Yard', kind: 'walk', xPct: 86, yPct: 84, arrowDeg: 180 },
    ],
  },
  {
    id: 'blue-hour',
    presetId: 'base',
    shortLabel: 'Blue Hour',
    title: 'Residence 9×6 · Twilight Front Elevation',
    subtitle: '9 backlit 50×26" clerestories (3 SO · GL · DR · GL · 3 LV) & illuminated carport at dusk',
    compass: 'Dusk · 0°',
    angleDeg: 0,
    elevationLabel: 'Twilight · 18:45',
    category: 'dusk',
    classification: 'generated-visualization',
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    alt: HOUSE_MEDIA.livingDusk.alt,
    isNativeDusk: true,
    mapX: 43,
    mapY: 85,
    headingDeg: 0,
    facadeStationId: 'front-90',
    links: [
      { targetId: 'south-overview', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
      { targetId: 'interior-hall', label: 'Step Inside Living Hall', kind: 'door', xPct: 67, yPct: 65, arrowDeg: 0 },
    ],
  },
  {
    id: 'detail-cedar-joinery',
    presetId: 'base',
    shortLabel: 'SO Joinery',
    title: 'Material Close-Up · 50×98" Solid Cedar Cassette (SO)',
    subtitle: 'Kiln-dried 2×4 perimeter stiles, 0.502" CNC dado recess & zero exterior face fasteners',
    compass: 'Detail · SO',
    angleDeg: 0,
    elevationLabel: 'Material Close-Up',
    category: 'detail',
    classification: 'studio-specimen',
    src: CASSETTE_STUDIO_PHOTOS.SO.src,
    alt: CASSETTE_STUDIO_PHOTOS.SO.alt,
    mapX: 56,
    mapY: 62,
    headingDeg: 0,
    links: [
      { targetId: 'detail-louver-slats', label: 'Inspect Cedar Louver (LV) Finish', kind: 'walk', xPct: 84, yPct: 82, arrowDeg: 90 },
      { targetId: 'south-overview', label: 'Return to South Lawn Front', kind: 'walk', xPct: 16, yPct: 82, arrowDeg: -90 },
    ],
  },
  {
    id: 'detail-louver-slats',
    presetId: 'base',
    shortLabel: 'LV Louvers',
    title: 'Material Close-Up · Oiled-Cedar Trade-Wind Louvers (LV)',
    subtitle: 'Angled oiled-cedar slats with concealed stainless insect screen for passive tropical cooling',
    compass: 'Detail · LV',
    angleDeg: 0,
    elevationLabel: 'Material Close-Up',
    category: 'detail',
    classification: 'studio-specimen',
    src: CASSETTE_STUDIO_PHOTOS.LV.src,
    alt: CASSETTE_STUDIO_PHOTOS.LV.alt,
    mapX: 78,
    mapY: 62,
    headingDeg: 0,
    links: [
      { targetId: 'detail-zinc-roof', label: 'Inspect Corrugated Zinc Roof (RF)', kind: 'walk', xPct: 84, yPct: 82, arrowDeg: 90 },
      { targetId: 'detail-cedar-joinery', label: 'Back to Solid Cedar (SO) Joinery', kind: 'walk', xPct: 16, yPct: 82, arrowDeg: -90 },
    ],
  },
  {
    id: 'detail-zinc-roof',
    presetId: 'base',
    shortLabel: 'RF Zinc',
    title: 'Material Close-Up · 26-ga Corrugated Galvanized Zinc Roof (RF)',
    subtitle: 'Concealed side-clip weather lap over 2×4 timber chassis with zero exposed roof face screws',
    compass: 'Detail · RF',
    angleDeg: 0,
    elevationLabel: 'Material Close-Up',
    category: 'detail',
    classification: 'studio-specimen',
    src: CASSETTE_STUDIO_PHOTOS.RF.src,
    alt: CASSETTE_STUDIO_PHOTOS.RF.alt,
    mapX: 65,
    mapY: 36,
    headingDeg: 0,
    links: [
      { targetId: 'aerial-south', label: 'View Full Roof from 35 ft Drone', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
      { targetId: 'south-overview', label: 'Return to South Lawn Front', kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -90 },
    ],
  },
];

/** Ordered compass ring for horizontal drag / keyboard Left-Right stepping on Residence 9×6 */
export const BASE_ORBIT_RING_IDS: readonly string[] = [
  'south-overview',
  'west-cad',
  'north-rear',
  'ne-diagonal',
  'se-diagonal',
  'aerial-south',
];

const ONE_PIECE_STUDIO_ORDER: readonly PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'RF', 'FL'];

/**
 * Returns the complete CAD-verified Street View tour for ANY architectural preset.
 */
export function getStreetViewTour(
  presetId: PresetId,
  activeOnePieceCode: WallBayType = 'SO',
): readonly StreetViewNode[] {
  if (presetId === 'base') {
    return BASE_STREET_VIEW_NODES;
  }

  if (presetId === 'one-piece') {
    const activePhoto = CASSETTE_STUDIO_PHOTOS[activeOnePieceCode] ?? CASSETTE_STUDIO_PHOTOS.SO;
    const nodes: StreetViewNode[] = [
      {
        id: `one-piece-${activeOnePieceCode}`,
        presetId: 'one-piece',
        shortLabel: `${activeOnePieceCode} Studio`,
        title: `Module 1×0 · Standalone ${activeOnePieceCode} Cassette`,
        subtitle: `${activePhoto.dimensions} · 1 cassette · 0.502" dado joinery & concealed M12 edge bolts`,
        compass: 'Front · 0°',
        angleDeg: 0,
        elevationLabel: 'Studio Plinth',
        category: 'detail',
        classification: 'studio-specimen',
        src: activePhoto.src,
        alt: activePhoto.alt,
        mapX: 50,
        mapY: 74,
        headingDeg: 0,
        links: [
          { targetId: 'one-piece-front-cad', label: 'Inspect 50×90" Front CAD Elevation', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 72 },
          { targetId: 'one-piece-side-cad', label: 'Inspect 3.5" Side Profile CAD', kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -72 },
          { targetId: 'one-piece-plan-cad', label: 'Inspect 50×3.5" Top Plan CAD', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'one-piece-front-cad',
        presetId: 'one-piece',
        shortLabel: 'Front CAD',
        title: 'Module 1×0 · Authoritative Front Elevation CAD',
        subtitle: '50 × 90 × 3.5 in standalone timber cassette · continuous 2×4 perimeter stile & 0.502" dado',
        compass: 'CAD · 0°',
        angleDeg: 60,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS['one-piece'].front.src,
        alt: VERIFIED_SCHEMATICS['one-piece'].front.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        links: [
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Specimen`, kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -72 },
          { targetId: 'one-piece-side-cad', label: 'Inspect 3.5" Side Profile CAD', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 72 },
        ],
      },
      {
        id: 'one-piece-side-cad',
        presetId: 'one-piece',
        shortLabel: '3.5" Side',
        title: 'Module 1×0 · Authoritative 3.5" Side Profile CAD',
        subtitle: 'Nominal 3.5 in frame depth × 90 in height · concealed rear-cavity M12 through-bolt access',
        compass: 'CAD · 90°',
        angleDeg: 90,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS['one-piece'].side.src,
        alt: VERIFIED_SCHEMATICS['one-piece'].side.alt,
        mapX: 84,
        mapY: 50,
        headingDeg: 270,
        links: [
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Specimen`, kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -72 },
          { targetId: 'one-piece-plan-cad', label: 'Inspect 50×3.5" Top Plan CAD', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'one-piece-plan-cad',
        presetId: 'one-piece',
        shortLabel: '50" Plan',
        title: 'Module 1×0 · Authoritative 50×3.5" Plan Section',
        subtitle: 'Single standalone module · 50 in outer bay width × 3.5 in depth · 0 sq ft building footprint',
        compass: 'Plan · Top',
        angleDeg: 180,
        elevationLabel: 'Plan Section',
        category: 'elevated',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS['one-piece'].plan.src,
        alt: VERIFIED_SCHEMATICS['one-piece'].plan.alt,
        mapX: 50,
        mapY: 22,
        headingDeg: 180,
        links: [
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Specimen`, kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 180 },
        ],
      },
      ...ONE_PIECE_STUDIO_ORDER.filter((c) => c !== activeOnePieceCode).map((code, idx) => {
        const photo = CASSETTE_STUDIO_PHOTOS[code];
        return {
          id: `one-piece-ref-${code}`,
          presetId: 'one-piece' as const,
          shortLabel: `${code} Module`,
          title: `Module 1×0 · ${code} Cassette Specimen`,
          subtitle: photo.caption,
          compass: `Spec · ${(idx + 1) * 40}°`,
          angleDeg: 200 + idx * 20,
          elevationLabel: 'Studio Plinth',
          category: 'detail' as const,
          classification: 'studio-specimen' as const,
          src: photo.src,
          alt: photo.alt,
          mapX: 50,
          mapY: 50,
          headingDeg: 0,
          links: [
            { targetId: `one-piece-${activeOnePieceCode}`, label: `Back to Active ${activeOnePieceCode} Module`, kind: 'walk' as const, xPct: 50, yPct: 84, arrowDeg: 180 },
          ],
        };
      }),
    ];
    return nodes;
  }

  if (presetId === 'mini') {
    return [
      {
        id: 'mini-front',
        presetId: 'mini',
        shortLabel: 'Front 0°',
        title: 'Studio 4×3 · Front Elevation',
        subtitle: '4 front bays (GL · DR · GL · LV), 4 level clerestories · 16.7 × 12.5 ft · 36 cassettes',
        compass: 'S · 0°',
        angleDeg: 0,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'exterior',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.miniVeranda.src,
        alt: HOUSE_MEDIA.miniVeranda.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        facadeStationId: 'hero-0',
        links: [
          { targetId: 'mini-se', label: 'Walk to SE 45° Diagonal (4×3 Bays)', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 52 },
          { targetId: 'mini-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
          { targetId: 'mini-plan', label: 'Inspect 4×3 Plan Grid (208 sq ft)', kind: 'drone', xPct: 20, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'mini-se',
        presetId: 'mini',
        shortLabel: 'SE 45°',
        title: 'Studio 4×3 · Southeast Three-Quarter',
        subtitle: '4 front bays (GL · DR · GL · LV) meeting 3 east bays (SO · LV · SO) overlooking Kingston Harbour',
        compass: 'SE · 45°',
        angleDeg: 45,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'diagonal',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.miniDiagonal.src,
        alt: HOUSE_MEDIA.miniDiagonal.alt,
        mapX: 82,
        mapY: 76,
        headingDeg: 315,
        links: [
          { targetId: 'mini-front', label: 'Walk left to Front Elevation (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -72 },
          { targetId: 'mini-side-cad', label: 'Inspect East 3-Bay Side CAD', kind: 'walk', xPct: 84, yPct: 80, arrowDeg: 65 },
          { targetId: 'mini-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'mini-dusk',
        presetId: 'mini',
        shortLabel: 'Blue Hour',
        title: 'Studio 4×3 · Twilight Front Elevation',
        subtitle: '4 glowing 50×26" level clerestories, amber interior lantern & Kingston Harbour evening lights',
        compass: 'Dusk · 0°',
        angleDeg: 0,
        elevationLabel: 'Twilight · 18:45',
        category: 'dusk',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.miniDusk.src,
        alt: HOUSE_MEDIA.miniDusk.alt,
        isNativeDusk: true,
        mapX: 42,
        mapY: 84,
        headingDeg: 0,
        links: [
          { targetId: 'mini-front', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
          { targetId: 'mini-se', label: 'Walk to SE 45° Daylight Diagonal', kind: 'walk', xPct: 84, yPct: 82, arrowDeg: 55 },
        ],
      },
      {
        id: 'mini-side-cad',
        presetId: 'mini',
        shortLabel: 'East CAD',
        title: 'Studio 4×3 · Authoritative East 3-Bay CAD',
        subtitle: '12.5 ft depth · 3 east bays (SO · LV · SO) · 2% mono-slope roof draining to 6" rear gutter',
        compass: 'E · 90°',
        angleDeg: 90,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.side.src,
        alt: VERIFIED_SCHEMATICS.mini.side.alt,
        mapX: 86,
        mapY: 50,
        headingDeg: 270,
        links: [
          { targetId: 'mini-se', label: 'Return to SE 45° Visualization', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'mini-rear-cad', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
        ],
      },
      {
        id: 'mini-rear-cad',
        presetId: 'mini',
        shortLabel: 'Rear CAD',
        title: 'Studio 4×3 · Authoritative North Rear CAD',
        subtitle: '4 rear bays (SO · SV · SO · SO) · 4 level 50×26" clerestories · continuous 6" rear gutter',
        compass: 'N · 180°',
        angleDeg: 180,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.rear!.src,
        alt: VERIFIED_SCHEMATICS.mini.rear!.alt,
        mapX: 50,
        mapY: 16,
        headingDeg: 180,
        links: [
          { targetId: 'mini-side-cad', label: 'Back to East 3-Bay CAD', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'mini-left-cad', label: 'Inspect West 3-Bay CAD (270°)', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
        ],
      },
      {
        id: 'mini-left-cad',
        presetId: 'mini',
        shortLabel: 'West CAD',
        title: 'Studio 4×3 · Authoritative West 3-Bay CAD',
        subtitle: '3 west bays (SO · GL · SO) · 3 level 50×26" clerestories · 2% mono-slope roof',
        compass: 'W · 270°',
        angleDeg: 270,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.left!.src,
        alt: VERIFIED_SCHEMATICS.mini.left!.alt,
        mapX: 16,
        mapY: 50,
        headingDeg: 90,
        links: [
          { targetId: 'mini-rear-cad', label: 'Back to North Rear CAD', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'mini-front', label: 'Return to Studio 4×3 Front', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
        ],
      },
      {
        id: 'mini-plan',
        presetId: 'mini',
        shortLabel: '4×3 Plan',
        title: 'Studio 4×3 · Authoritative 50-Inch Plan Grid',
        subtitle: '200 × 150 in (16.7 × 12.5 ft) · 208 sq ft footprint · 14 lower + 14 upper + 8 roof = 36 cassettes',
        compass: 'Plan · Top',
        angleDeg: 210,
        elevationLabel: 'Plan Grid',
        category: 'elevated',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.plan.src,
        alt: VERIFIED_SCHEMATICS.mini.plan.alt,
        mapX: 50,
        mapY: 22,
        headingDeg: 180,
        links: [
          { targetId: 'mini-front', label: 'Return to Studio 4×3 Front', kind: 'walk', xPct: 50, yPct: 86, arrowDeg: 180 },
          { targetId: 'mini-front-cad', label: 'Inspect 4-Bay Front CAD Elevation', kind: 'walk', xPct: 20, yPct: 82, arrowDeg: -70 },
        ],
      },
      {
        id: 'mini-front-cad',
        presetId: 'mini',
        shortLabel: 'Front CAD',
        title: 'Studio 4×3 · Authoritative Front Elevation CAD',
        subtitle: '200 in span (16.7 ft) · 4 lower bays (GL · DR · GL · LV) + 4 level 50×26" clerestories',
        compass: 'CAD · 0°',
        angleDeg: 315,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.front.src,
        alt: VERIFIED_SCHEMATICS.mini.front.alt,
        mapX: 20,
        mapY: 50,
        headingDeg: 90,
        links: [
          { targetId: 'mini-front', label: 'Return to Studio 4×3 Front Visualization', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
          { targetId: 'mini-se', label: 'Jump to SE 45° Diagonal', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
        ],
      },
    ];
  }

  if (presetId === 'front') {
    return [
      {
        id: 'front-elev',
        presetId: 'front',
        shortLabel: 'Front 0°',
        title: 'Veranda 5×0 · Open Linear Front Elevation',
        subtitle: '5 linear bays (SO · GL · DR · GL · LV), 5 level clerestories & 50" single-row canopy · zero rear wall',
        compass: 'S · 0°',
        angleDeg: 0,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'exterior',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.frontPavilion.src,
        alt: HOUSE_MEDIA.frontPavilion.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        facadeStationId: 'hero-0',
        links: [
          { targetId: 'front-side-cad', label: 'Inspect 50" Open Canopy Section CAD', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 62 },
          { targetId: 'front-plan', label: 'Inspect 5×0 Open Plan Grid (87 sq ft)', kind: 'drone', xPct: 20, yPct: 24, arrowDeg: 0 },
          { targetId: 'front-cad', label: 'Inspect 5-Bay Front Elevation CAD', kind: 'walk', xPct: 18, yPct: 83, arrowDeg: -62 },
        ],
      },
      {
        id: 'front-side-cad',
        presetId: 'front',
        shortLabel: 'Canopy CAD',
        title: 'Veranda 5×0 · Authoritative 50" Canopy Section',
        subtitle: '50 in (4.2 ft) single-row 2% mono-slope zinc roof canopy · open air behind (zero rear/side walls)',
        compass: 'E · 90°',
        angleDeg: 90,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.front.side.src,
        alt: VERIFIED_SCHEMATICS.front.side.alt,
        mapX: 84,
        mapY: 50,
        headingDeg: 270,
        links: [
          { targetId: 'front-elev', label: 'Return to Veranda 5×0 Front', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'front-plan', label: 'Inspect 5×0 Open Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'front-plan',
        presetId: 'front',
        shortLabel: '5×0 Plan',
        title: 'Veranda 5×0 · Authoritative Linear Plan Grid',
        subtitle: '250 × 50 in (20.8 × 4.2 ft) · 87 sq ft open canopy · 5 lower + 5 upper + 5 roof = 15 pcs',
        compass: 'Plan · Top',
        angleDeg: 180,
        elevationLabel: 'Plan Grid',
        category: 'elevated',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.front.plan.src,
        alt: VERIFIED_SCHEMATICS.front.plan.alt,
        mapX: 50,
        mapY: 22,
        headingDeg: 180,
        links: [
          { targetId: 'front-elev', label: 'Return to Veranda 5×0 Front', kind: 'walk', xPct: 50, yPct: 86, arrowDeg: 180 },
          { targetId: 'front-cad', label: 'Inspect 5-Bay Front CAD Elevation', kind: 'walk', xPct: 20, yPct: 82, arrowDeg: -70 },
        ],
      },
      {
        id: 'front-cad',
        presetId: 'front',
        shortLabel: 'Front CAD',
        title: 'Veranda 5×0 · Authoritative Front Elevation CAD',
        subtitle: '250 in linear span (20.8 ft) · SO · GL · DR · GL · LV + 5 level 50×26" clerestories · 15 cassettes',
        compass: 'CAD · 0°',
        angleDeg: 270,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.front.front.src,
        alt: VERIFIED_SCHEMATICS.front.front.alt,
        mapX: 20,
        mapY: 50,
        headingDeg: 90,
        links: [
          { targetId: 'front-elev', label: 'Return to Veranda 5×0 Visualization', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
          { targetId: 'front-detail-gl', label: 'Inspect Full-Height Glass (GL) Specimen', kind: 'walk', xPct: 80, yPct: 82, arrowDeg: 60 },
        ],
      },
      {
        id: 'front-detail-gl',
        presetId: 'front',
        shortLabel: 'GL Detail',
        title: 'Veranda 5×0 · Full-Height Glass Cassette (GL) Specimen',
        subtitle: '50 × 98 × 3.5 in kiln-dried oiled cedar frame with single unobstructed tempered glass pane',
        compass: 'Detail · GL',
        angleDeg: 315,
        elevationLabel: 'Studio Specimen',
        category: 'detail',
        classification: 'studio-specimen',
        src: CASSETTE_STUDIO_PHOTOS.GL.src,
        alt: CASSETTE_STUDIO_PHOTOS.GL.alt,
        mapX: 35,
        mapY: 66,
        headingDeg: 0,
        links: [
          { targetId: 'front-elev', label: 'Return to Veranda 5×0 Front', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 180 },
        ],
      },
    ];
  }

  if (presetId === 'hall') {
    return [
      {
        id: 'hall-front',
        presetId: 'hall',
        shortLabel: 'Front 0°',
        title: 'Pavilion 6×4 · Front Elevation',
        subtitle: '6 front bays (GL · GL · DR · GL · LV · SO) · 25.0 × 16.7 ft · 58 cassettes',
        compass: 'S · 0°',
        angleDeg: 0,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'exterior',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.hallPavilion.src,
        alt: HOUSE_MEDIA.hallPavilion.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        facadeStationId: 'hero-0',
        links: [
          { targetId: 'hall-se', label: 'Walk to SE 45° Diagonal (6×4 Bays)', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 52 },
          { targetId: 'hall-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 16, yPct: 83, arrowDeg: -65 },
          { targetId: 'hall-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-se',
        presetId: 'hall',
        shortLabel: 'SE 45°',
        title: 'Pavilion 6×4 · Southeast Three-Quarter',
        subtitle: '6 front bays (GL · GL · DR · GL · LV · SO) meeting 4 east bays (SO · LV · GL · SO) above Kingston Harbour',
        compass: 'SE · 45°',
        angleDeg: 45,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'diagonal',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.hallDiagonal.src,
        alt: HOUSE_MEDIA.hallDiagonal.alt,
        mapX: 84,
        mapY: 74,
        headingDeg: 315,
        links: [
          { targetId: 'hall-front', label: 'Walk left to Front Elevation (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -72 },
          { targetId: 'hall-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 84, yPct: 80, arrowDeg: 65 },
          { targetId: 'hall-plan', label: 'Ascend to 6×4 Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-rear',
        presetId: 'hall',
        shortLabel: 'Rear CAD',
        title: 'Pavilion 6×4 · Authoritative North Rear CAD',
        subtitle: '6 rear bays (SO · SV · SV · SO · LV · SO · no rear door) · 6 level clerestories · 6" gutter',
        compass: 'N · 180°',
        angleDeg: 180,
        elevationLabel: 'Orthographic CAD',
        category: 'exterior',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.hall.rear!.src,
        alt: VERIFIED_SCHEMATICS.hall.rear!.alt,
        mapX: 50,
        mapY: 16,
        headingDeg: 180,
        links: [
          { targetId: 'hall-se', label: 'Return to SE 45° Visualization', kind: 'walk', xPct: 16, yPct: 84, arrowDeg: -75 },
          { targetId: 'hall-left-cad', label: 'Inspect West 4-Bay CAD (270°)', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
          { targetId: 'hall-plan', label: 'Inspect 6×4 Plan Grid (417 sq ft)', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-dusk',
        presetId: 'hall',
        shortLabel: 'Blue Hour',
        title: 'Pavilion 6×4 · Twilight Front Elevation',
        subtitle: '6 glowing level 50×26" clerestories, amber interior lantern & Kingston Harbour evening lights',
        compass: 'Dusk · 0°',
        angleDeg: 0,
        elevationLabel: 'Twilight · 18:45',
        category: 'dusk',
        classification: 'generated-visualization',
        src: HOUSE_MEDIA.hallDusk.src,
        alt: HOUSE_MEDIA.hallDusk.alt,
        isNativeDusk: true,
        mapX: 42,
        mapY: 84,
        headingDeg: 0,
        links: [
          { targetId: 'hall-front', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
          { targetId: 'hall-se', label: 'Walk to SE 45° Daylight Diagonal', kind: 'walk', xPct: 84, yPct: 82, arrowDeg: 55 },
        ],
      },
      {
        id: 'hall-side-cad',
        presetId: 'hall',
        shortLabel: 'East CAD',
        title: 'Pavilion 6×4 · Authoritative East 4-Bay CAD',
        subtitle: '16.7 ft depth · 4 east bays (SO · LV · GL · SO) · 2% mono-slope zinc roof (3 rows / 18 RF)',
        compass: 'E · 90°',
        angleDeg: 90,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.hall.side.src,
        alt: VERIFIED_SCHEMATICS.hall.side.alt,
        mapX: 86,
        mapY: 48,
        headingDeg: 270,
        links: [
          { targetId: 'hall-se', label: 'Return to SE 45° Visualization', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'hall-plan', label: 'Inspect 6×4 Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-left-cad',
        presetId: 'hall',
        shortLabel: 'West CAD',
        title: 'Pavilion 6×4 · Authoritative West 4-Bay CAD',
        subtitle: '16.7 ft depth · 4 west bays (SO · LV · SO · SO) · 4 level 50×26" clerestories · 2% roof slope',
        compass: 'W · 270°',
        angleDeg: 270,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.hall.left!.src,
        alt: VERIFIED_SCHEMATICS.hall.left!.alt,
        mapX: 14,
        mapY: 48,
        headingDeg: 90,
        links: [
          { targetId: 'hall-rear', label: 'Back to North Rear CAD', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'hall-front', label: 'Return to Pavilion 6×4 Front', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
        ],
      },
      {
        id: 'hall-plan',
        presetId: 'hall',
        shortLabel: '6×4 Plan',
        title: 'Pavilion 6×4 · Authoritative 50-Inch Plan Grid',
        subtitle: '300 × 200 in (25.0 × 16.7 ft) · 417 sq ft footprint · 20 lower + 20 upper + 18 roof = 58 cassettes',
        compass: 'Plan · Top',
        angleDeg: 225,
        elevationLabel: 'Plan Grid',
        category: 'elevated',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.hall.plan.src,
        alt: VERIFIED_SCHEMATICS.hall.plan.alt,
        mapX: 50,
        mapY: 32,
        headingDeg: 180,
        links: [
          { targetId: 'hall-front', label: 'Return to Pavilion 6×4 Front', kind: 'walk', xPct: 50, yPct: 86, arrowDeg: 180 },
          { targetId: 'hall-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
        ],
      },
      {
        id: 'hall-front-cad',
        presetId: 'hall',
        shortLabel: 'Front CAD',
        title: 'Pavilion 6×4 · Authoritative Front Elevation CAD',
        subtitle: '300 in span (25.0 ft) · GL · GL · DR · GL · LV · SO + 6 level 50×26" clerestories',
        compass: 'CAD · 0°',
        angleDeg: 315,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.hall.front.src,
        alt: VERIFIED_SCHEMATICS.hall.front.alt,
        mapX: 24,
        mapY: 72,
        headingDeg: 0,
        links: [
          { targetId: 'hall-front', label: 'Return to Pavilion 6×4 Front Visualization', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
        ],
      },
    ];
  }

  // 'square-40' — Estate 8×9 (108 cassettes)
  return [
    {
      id: 'sq40-sw',
      presetId: 'square-40',
      shortLabel: 'Front 0°',
      title: 'Estate 8×9 · Front Elevation',
      subtitle: '8 front bays (SO · LV · SO · DR · GL · GL · LV · SO) × 9 deep · 33.3 × 37.5 ft · 108 cassettes',
      compass: 'S · 0°',
      angleDeg: 0,
      elevationLabel: 'Eye Level · 5 ft',
      category: 'exterior',
      classification: 'generated-visualization',
      src: HOUSE_MEDIA.square40Pavilion.src,
      alt: HOUSE_MEDIA.square40Pavilion.alt,
      mapX: 50,
      mapY: 84,
      headingDeg: 0,
      facadeStationId: 'hero-0',
      links: [
        { targetId: 'sq40-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 58 },
        { targetId: 'sq40-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
        { targetId: 'sq40-side-cad', label: 'Inspect East 9-Bay Side CAD', kind: 'walk', xPct: 16, yPct: 83, arrowDeg: -65 },
      ],
    },
    {
      id: 'sq40-rear',
      presetId: 'square-40',
      shortLabel: 'Rear CAD',
      title: 'Estate 8×9 · Authoritative North Rear CAD',
      subtitle: '8 rear bays (SO · SO · LV · SV · DR · SV · SO · SO) · 8 level clerestories · 6" rear gutter',
      compass: 'N · 180°',
      angleDeg: 180,
      elevationLabel: 'Orthographic CAD',
      category: 'exterior',
      classification: 'cad-blueprint',
      src: VERIFIED_SCHEMATICS['square-40'].rear!.src,
      alt: VERIFIED_SCHEMATICS['square-40'].rear!.alt,
      mapX: 50,
      mapY: 16,
      headingDeg: 180,
      links: [
        { targetId: 'sq40-sw', label: 'Return to Front Visualization (0°)', kind: 'walk', xPct: 16, yPct: 84, arrowDeg: -75 },
        { targetId: 'sq40-left-cad', label: 'Inspect West 9-Bay Side CAD (270°)', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
        { targetId: 'sq40-plan', label: 'Inspect 8×9 Plan Grid (1,250 sq ft)', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
      ],
    },
    {
      id: 'sq40-dusk',
      presetId: 'square-40',
      shortLabel: 'Blue Hour',
      title: 'Estate 8×9 · Twilight Front Elevation',
      subtitle: '8 glowing level 50×26" clerestories, warm cedar interior & Kingston Harbour evening lights',
      compass: 'Dusk · 0°',
      angleDeg: 0,
      elevationLabel: 'Twilight · 18:45',
      category: 'dusk',
      classification: 'generated-visualization',
      src: HOUSE_MEDIA.square40Dusk.src,
      alt: HOUSE_MEDIA.square40Dusk.alt,
      isNativeDusk: true,
      mapX: 42,
      mapY: 84,
      headingDeg: 0,
      links: [
        { targetId: 'sq40-sw', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
        { targetId: 'sq40-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
      ],
    },
    {
      id: 'sq40-side-cad',
      presetId: 'square-40',
      shortLabel: 'East CAD',
      title: 'Estate 8×9 · Authoritative East 9-Bay CAD',
      subtitle: '37.5 ft deep · 9 east bays (SO · LV · GL · SO · LV · SO · GL · LV · SO) · 5 roof rows (40 RF)',
      compass: 'E · 90°',
      angleDeg: 90,
      elevationLabel: 'Orthographic CAD',
      category: 'detail',
      classification: 'cad-blueprint',
      src: VERIFIED_SCHEMATICS['square-40'].side.src,
      alt: VERIFIED_SCHEMATICS['square-40'].side.alt,
      mapX: 86,
      mapY: 50,
      headingDeg: 270,
      links: [
        { targetId: 'sq40-sw', label: 'Return to Estate 8×9 Front (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
        { targetId: 'sq40-plan', label: 'Inspect 8×9 Plan Grid (1,250 sq ft)', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
      ],
    },
    {
      id: 'sq40-left-cad',
      presetId: 'square-40',
      shortLabel: 'West CAD',
      title: 'Estate 8×9 · Authoritative West 9-Bay CAD',
      subtitle: '37.5 ft deep · 9 west bays (SO · GL · SO · LV · SO · LV · GL · LV · SO) · 9 level clerestories',
      compass: 'W · 270°',
      angleDeg: 270,
      elevationLabel: 'Orthographic CAD',
      category: 'detail',
      classification: 'cad-blueprint',
      src: VERIFIED_SCHEMATICS['square-40'].left!.src,
      alt: VERIFIED_SCHEMATICS['square-40'].left!.alt,
      mapX: 14,
      mapY: 50,
      headingDeg: 90,
      links: [
        { targetId: 'sq40-rear', label: 'Back to North Rear CAD', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
        { targetId: 'sq40-sw', label: 'Return to Estate 8×9 Front', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
      ],
    },
    {
      id: 'sq40-plan',
      presetId: 'square-40',
      shortLabel: '8×9 Plan',
      title: 'Estate 8×9 · Authoritative 50-Inch Plan Grid',
      subtitle: '400 × 450 in (33.3 × 37.5 ft) · 1,250 sq ft footprint · 34 lower + 34 upper + 40 roof = 108 pcs',
      compass: 'Plan · Top',
      angleDeg: 240,
      elevationLabel: 'Plan Grid',
      category: 'elevated',
      classification: 'cad-blueprint',
      src: VERIFIED_SCHEMATICS['square-40'].plan.src,
      alt: VERIFIED_SCHEMATICS['square-40'].plan.alt,
      mapX: 50,
      mapY: 32,
      headingDeg: 180,
      links: [
        { targetId: 'sq40-sw', label: 'Return to Estate 8×9 Front', kind: 'walk', xPct: 50, yPct: 86, arrowDeg: 180 },
        { targetId: 'sq40-rear', label: 'Inspect North Rear CAD (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
      ],
    },
    {
      id: 'sq40-front-cad',
      presetId: 'square-40',
      shortLabel: 'Front CAD',
      title: 'Estate 8×9 · Authoritative 8-Bay Front CAD',
      subtitle: '400 in span (33.3 ft) · SO · LV · SO · DR · GL · GL · LV · SO + 8 level 50×26" clerestories',
      compass: 'CAD · 0°',
      angleDeg: 300,
      elevationLabel: 'Orthographic CAD',
      category: 'detail',
      classification: 'cad-blueprint',
      src: VERIFIED_SCHEMATICS['square-40'].front.src,
      alt: VERIFIED_SCHEMATICS['square-40'].front.alt,
      mapX: 20,
      mapY: 50,
      headingDeg: 90,
      links: [
        { targetId: 'sq40-sw', label: 'Return to Estate 8×9 Front Visualization', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
        { targetId: 'sq40-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 80, yPct: 82, arrowDeg: 60 },
      ],
    },
  ];
}

export function findStreetViewNode(
  nodes: readonly StreetViewNode[],
  nodeId: string,
): StreetViewNode {
  return nodes.find((n) => n.id === nodeId) ?? nodes[0];
}

/**
 * Steps cleanly clockwise (+1) or counterclockwise (-1) around the spatial tour.
 * On Residence 9×6, orbits smoothly through the 6 compass ring viewpoints.
 */
export function stepStreetViewNodeId(
  nodes: readonly StreetViewNode[],
  currentId: string,
  direction: 1 | -1,
): string {
  if (nodes.length === 0) return currentId;
  if (!isPresetRotationAllowed(nodes[0].presetId)) {
    return currentId;
  }
  const isBase = nodes[0].presetId === 'base';
  if (isBase) {
    const ring = BASE_ORBIT_RING_IDS.filter((id) => nodes.some((n) => n.id === id));
    const idx = ring.indexOf(currentId);
    if (idx >= 0) {
      return ring[(idx + direction + ring.length) % ring.length];
    }
    return ring[0] ?? nodes[0].id;
  }
  const idx = Math.max(0, nodes.findIndex((n) => n.id === currentId));
  return nodes[(idx + direction + nodes.length) % nodes.length].id;
}
