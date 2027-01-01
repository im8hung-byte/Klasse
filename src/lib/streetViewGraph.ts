/**
 * Google Street View-style interconnected photographic viewpoint graph for
 * Modular Timber Studio. Replaces the removed live 3D engine with verified,
 * high-resolution architectural photographs, ground navigation chevrons,
 * compass bearings, and architectural site mini-map coordinates.
 */

import { isPresetRotationAllowed, PieceCode, PresetId, WallBayType } from './cassetteMath';
import { CASSETTE_STUDIO_PHOTOS, HOUSE_MEDIA, VERIFIED_SCHEMATICS } from './mediaAssets';

export type AssetClassification =
  | 'generated-visualization'
  | 'studio-specimen'
  | 'cad-blueprint';

export const ASSET_CLASSIFICATION_LABELS: Record<AssetClassification, string> = {
  'generated-visualization': 'Generated Photo Visualization',
  'studio-specimen': 'Cassette Studio Specimen',
  'cad-blueprint': 'Orthographic CAD Schematic',
};

export type StreetViewLinkKind = 'walk' | 'door' | 'drone' | 'lighting';

export interface StreetViewLink {
  targetId: string;
  label: string;
  kind: StreetViewLinkKind;
  /** Position on the 16:9 photograph (0..100%) */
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
  /** Honest photographic integrity classification displayed in Reality Studio */
  classification?: AssetClassification;
  /** Optional explicit note when a visual plate is a concept reference vs exact CAD bay count */
  geometryDisclosure?: string;
  /** Street View interactive ground chevrons / portals to adjacent viewpoints */
  links: readonly StreetViewLink[];
}

export function getNodeClassification(node: StreetViewNode): AssetClassification {
  if (node.classification) return node.classification;
  return node.category === 'detail' ? 'studio-specimen' : 'generated-visualization';
}

export const STREET_VIEW_MAX_ZOOM = 3.0;

export function clampStreetViewZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(1, Math.min(STREET_VIEW_MAX_ZOOM, Number(zoom.toFixed(2))));
}

/**
 * Complete 10-node Google Street View photographic tour for the flagship
 * Base 9×6 Jack's Hill compound: covers front, entry close-up, SW carport
 * diagonal, SE front-right diagonal, NE rear-right diagonal, direct north rear,
 * NW elevated rear-flank, elevated south drone overview, interior living hall,
 * and blue-hour twilight.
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
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: HOUSE_MEDIA.baseFlagship.alt,
    mapX: 50,
    mapY: 85,
    headingDeg: 0,
    facadeStationId: 'hero-0',
    links: [
      { targetId: 'front-closeup', label: 'Step closer to Front Entry', kind: 'walk', xPct: 64, yPct: 84, arrowDeg: 0 },
      { targetId: 'sw-carport', label: 'Walk to Carport Driveway (SW 45°)', kind: 'walk', xPct: 38, yPct: 82, arrowDeg: -48 },
      { targetId: 'se-diagonal', label: 'Walk to East 6-Bay Elevation (90°)', kind: 'walk', xPct: 87, yPct: 83, arrowDeg: 48 },
      { targetId: 'interior-hall', label: 'Step Inside Living Hall', kind: 'door', xPct: 67.2, yPct: 65, arrowDeg: 0 },
      { targetId: 'aerial-south', label: 'Ascend to 35 ft Drone View', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
    ],
  },
  {
    id: 'front-closeup',
    presetId: 'base',
    shortLabel: 'Entry Close',
    title: 'Residence 9×6 · Front Entry Close-Up',
    subtitle: '9 front bays (3 SO · GL · DR · GL · 3 LV) · 50×90" oiled-cedar twin-stile joinery & louvers',
    compass: 'S · 10°',
    angleDeg: 10,
    elevationLabel: 'Eye Level · 5 ft',
    category: 'exterior',
    src: '/assets/images/streetview_base_front_closeup_1798806919085.jpg',
    alt: 'Close-up architectural photograph of Residence 9×6 front elevation showing 9 bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 level clerestories, exposed rafters, and parked trail bikes beside the detached carport',
    mapX: 57,
    mapY: 71,
    headingDeg: 0,
    facadeStationId: 'front-closeup',
    links: [
      { targetId: 'south-overview', label: 'Step back to South Lawn', kind: 'walk', xPct: 50, yPct: 88, arrowDeg: 180 },
      { targetId: 'sw-carport', label: 'Walk left to Carport Driveway', kind: 'walk', xPct: 14, yPct: 82, arrowDeg: -82 },
      { targetId: 'se-diagonal', label: 'Walk right to East 6-Bay Elevation', kind: 'walk', xPct: 88, yPct: 82, arrowDeg: 82 },
      { targetId: 'interior-hall', label: 'Step Inside Living Hall', kind: 'door', xPct: 55.5, yPct: 66, arrowDeg: 0 },
    ],
  },
  {
    id: 'sw-carport',
    presetId: 'base',
    shortLabel: 'SW 45°',
    title: 'Residence 9×6 · Southwest Carport Diagonal',
    subtitle: 'Crushed-limestone carport pad, vehicles, bikes & 9-bay front facade',
    compass: 'SW · 45°',
    angleDeg: 45,
    elevationLabel: 'Eye Level · 6 ft',
    category: 'diagonal',
    src: '/assets/images/streetview_base_sw_45_1798806917523.jpg',
    alt: 'Southwest 45-degree diagonal architectural photograph looking across the detached 2-car carport toward Residence 9×6 (9 front bays: 3 SO · GL · DR · GL · 3 LV) overlooking Kingston Harbour',
    mapX: 16,
    mapY: 82,
    headingDeg: 42,
    links: [
      { targetId: 'south-overview', label: 'Walk right to South Lawn', kind: 'walk', xPct: 80, yPct: 85, arrowDeg: 75 },
      { targetId: 'front-closeup', label: 'Step forward to Front Entry', kind: 'walk', xPct: 61, yPct: 80, arrowDeg: 25 },
      { targetId: 'nw-elevated', label: 'Circle around West Flank to NW', kind: 'walk', xPct: 12, yPct: 60, arrowDeg: -35 },
      { targetId: 'aerial-south', label: 'Ascend to 35 ft Drone View', kind: 'drone', xPct: 48, yPct: 24, arrowDeg: 0 },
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
    src: '/assets/images/base_east_90_verified.jpg',
    alt: 'Direct east side elevation architectural photograph of Residence 9×6 showing 6 bays (SO · LV · SO · GL · LV · SO), 6 level 50×26 inch clerestories, clean oiled-cedar mono-slope fascia, and 6-inch galvanized rear gutter',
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
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays under mono-slope roof',
    compass: 'NE · 225°',
    angleDeg: 225,
    elevationLabel: 'Eye Level · 6 ft',
    category: 'diagonal',
    src: '/assets/images/base_ne_225_verified.jpg',
    alt: 'Northeast diagonal architectural photograph of Residence 9×6 showing 6 east side bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) under corrugated galvanized zinc mono-slope roof, 6-inch gutter, and detached carport',
    mapX: 86,
    mapY: 20,
    headingDeg: 225,
    links: [
      { targetId: 'se-diagonal', label: 'Walk around East Flank (90°)', kind: 'walk', xPct: 14, yPct: 78, arrowDeg: -50 },
      { targetId: 'north-rear', label: 'Walk along North Rear Elevation (180°)', kind: 'walk', xPct: 78, yPct: 84, arrowDeg: 78 },
      { targetId: 'interior-hall', label: 'Enter Rear Cedar Door', kind: 'door', xPct: 66.5, yPct: 66, arrowDeg: 0 },
    ],
  },
  {
    id: 'north-rear',
    presetId: 'base',
    shortLabel: 'Rear 180°',
    title: 'Residence 9×6 · Direct North Rear Elevation',
    subtitle: '9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO), 6" half-round gutter & Blue Mountains',
    compass: 'N · 180°',
    angleDeg: 180,
    elevationLabel: 'Eye Level · 5 ft',
    category: 'exterior',
    src: '/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    alt: HOUSE_MEDIA.cutawayLiving.alt,
    mapX: 54,
    mapY: 14,
    headingDeg: 180,
    facadeStationId: 'rear-180',
    links: [
      { targetId: 'ne-diagonal', label: 'Walk left to Northeast Corner (NE 225°)', kind: 'walk', xPct: 14, yPct: 84, arrowDeg: -80 },
      { targetId: 'nw-elevated', label: 'Walk right to Northwest Flank (NW 315°)', kind: 'walk', xPct: 86, yPct: 84, arrowDeg: 80 },
      { targetId: 'interior-hall', label: 'Enter Rear Cedar Door', kind: 'door', xPct: 43.5, yPct: 68, arrowDeg: 0 },
    ],
  },
  {
    id: 'nw-elevated',
    presetId: 'base',
    shortLabel: 'NW Aerial',
    title: 'Residence 9×6 · Northwest Elevated View',
    subtitle: '9 north rear bays × 6 west side bays (SO · LV · GL · SO · LV · SO) & corrugated zinc roof',
    compass: 'NW · 315°',
    angleDeg: 315,
    elevationLabel: 'Elevated · 18 ft',
    category: 'elevated',
    src: '/assets/images/base_aerial_nw_verified.jpg',
    alt: 'Elevated three-quarter northwest architectural photograph of Residence 9×6 showing corrugated galvanized zinc mono-slope roof, 6-inch galvanized rear gutter, 9 north rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO), 6 west side bays (SO · LV · GL · SO · LV · SO), detached carport, and Blue Mountain ridges',
    mapX: 20,
    mapY: 18,
    headingDeg: 135,
    facadeStationId: 'aerial-270',
    links: [
      { targetId: 'north-rear', label: 'Drop to North Rear Elevation (180°)', kind: 'walk', xPct: 16, yPct: 82, arrowDeg: -75 },
      { targetId: 'sw-carport', label: 'Circle past Carport to SW Driveway (45°)', kind: 'walk', xPct: 84, yPct: 80, arrowDeg: 55 },
      { targetId: 'aerial-south', label: 'Fly to South Front Drone Overview', kind: 'drone', xPct: 52, yPct: 24, arrowDeg: 0 },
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
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'Elevated 35-foot architectural drone photograph of Residence 9×6 (96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport overlooking Kingston Harbour',
    mapX: 46,
    mapY: 93,
    headingDeg: 0,
    links: [
      { targetId: 'south-overview', label: 'Drop to Eye-Level South Lawn', kind: 'walk', xPct: 54, yPct: 84, arrowDeg: 180 },
      { targetId: 'sw-carport', label: 'Drop to Southwest Carport Driveway', kind: 'walk', xPct: 23, yPct: 76, arrowDeg: -135 },
      { targetId: 'nw-elevated', label: 'Fly to Northwest Rear Aerial', kind: 'drone', xPct: 76, yPct: 26, arrowDeg: 45 },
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
    src: '/assets/images/base_interior_9bay_verified.jpg',
    alt: HOUSE_MEDIA.interiorVista.alt,
    mapX: 62,
    mapY: 48,
    headingDeg: 180,
    links: [
      { targetId: 'front-closeup', label: 'Step Outside to Front Entry', kind: 'door', xPct: 50, yPct: 64, arrowDeg: 0 },
      { targetId: 'south-overview', label: 'Pull Back to South Lawn Overview', kind: 'walk', xPct: 38, yPct: 83, arrowDeg: -20 },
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
  'front-closeup',
  'sw-carport',
  'nw-elevated',
  'north-rear',
  'ne-diagonal',
  'se-diagonal',
];

const ONE_PIECE_STUDIO_ORDER: readonly PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'RF', 'FL'];

/**
 * Returns the complete photographic Street View tour for ANY architectural preset.
 * Zero 3D renders — every node is a verified high-resolution photograph.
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
        title: 'Module 1×0 · Verified Front Elevation CAD',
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
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Photo`, kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -72 },
          { targetId: 'one-piece-side-cad', label: 'Inspect 3.5" Side Profile CAD', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 72 },
        ],
      },
      {
        id: 'one-piece-side-cad',
        presetId: 'one-piece',
        shortLabel: '3.5" Side',
        title: 'Module 1×0 · Verified 3.5" Side Profile CAD',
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
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Photo`, kind: 'walk', xPct: 18, yPct: 82, arrowDeg: -72 },
          { targetId: 'one-piece-plan-cad', label: 'Inspect 50×3.5" Top Plan CAD', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'one-piece-plan-cad',
        presetId: 'one-piece',
        shortLabel: '50" Plan',
        title: 'Module 1×0 · Verified 50×3.5" Plan Section',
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
          { targetId: `one-piece-${activeOnePieceCode}`, label: `Return to ${activeOnePieceCode} Studio Photo`, kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 180 },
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
        subtitle: '4 front bays (GL · DR · GL · LV) meeting 3 side bays (SO · LV · SO) overlooking Kingston Harbour',
        compass: 'SE · 45°',
        angleDeg: 45,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'diagonal',
        src: HOUSE_MEDIA.miniDiagonal.src,
        alt: HOUSE_MEDIA.miniDiagonal.alt,
        mapX: 82,
        mapY: 76,
        headingDeg: 315,
        links: [
          { targetId: 'mini-front', label: 'Walk left to Front Elevation (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -72 },
          { targetId: 'mini-side-cad', label: 'Inspect 3-Bay Side CAD Elevation', kind: 'walk', xPct: 84, yPct: 80, arrowDeg: 65 },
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
        shortLabel: 'Side CAD',
        title: 'Studio 4×3 · Verified 3-Bay Side Section',
        subtitle: '12.5 ft depth · 3 uniform 50" side bays · 2 corrugated zinc roof rows draining to rear gutter',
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
          { targetId: 'mini-se', label: 'Return to SE 45° Photograph', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'mini-plan', label: 'Inspect 4×3 Plan Grid (208 sq ft)', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'mini-plan',
        presetId: 'mini',
        shortLabel: '4×3 Plan',
        title: 'Studio 4×3 · Verified 50-Inch Plan Grid',
        subtitle: '200 × 150 in (16.7 × 12.5 ft) · 208 sq ft footprint · 14 lower + 14 upper + 8 roof = 36 cassettes',
        compass: 'Plan · Top',
        angleDeg: 180,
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
        title: 'Studio 4×3 · Verified Front Elevation CAD',
        subtitle: '200 in span (16.7 ft) · 4 lower bays + 4 level 50×26" clerestories · exact 36-cassette BOM',
        compass: 'CAD · 0°',
        angleDeg: 270,
        elevationLabel: 'Orthographic CAD',
        category: 'detail',
        classification: 'cad-blueprint',
        src: VERIFIED_SCHEMATICS.mini.front.src,
        alt: VERIFIED_SCHEMATICS.mini.front.alt,
        mapX: 20,
        mapY: 50,
        headingDeg: 90,
        links: [
          { targetId: 'mini-front', label: 'Return to Studio 4×3 Front Photo', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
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
        title: 'Veranda 5×0 · Linear Front Elevation',
        subtitle: '5 linear bays (SO · GL · DR · GL · LV), 5 level clerestories & 5 roof cassettes · 15 total',
        compass: 'S · 0°',
        angleDeg: 0,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'exterior',
        src: HOUSE_MEDIA.frontPavilion.src,
        alt: HOUSE_MEDIA.frontPavilion.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        facadeStationId: 'hero-0',
        links: [
          { targetId: 'front-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
          { targetId: 'front-side-cad', label: 'Inspect 1-Row Side Section CAD', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 62 },
          { targetId: 'front-plan', label: 'Inspect 5×0 Plan Grid (87 sq ft)', kind: 'drone', xPct: 20, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'front-dusk',
        presetId: 'front',
        shortLabel: 'Blue Hour',
        title: 'Veranda 5×0 · Twilight Front Elevation',
        subtitle: '5 glowing level 50×26" clerestories, amber interior lantern & Kingston Harbour evening lights',
        compass: 'Dusk · 0°',
        angleDeg: 45,
        elevationLabel: 'Twilight · 18:45',
        category: 'dusk',
        src: HOUSE_MEDIA.frontDusk.src,
        alt: HOUSE_MEDIA.frontDusk.alt,
        isNativeDusk: true,
        mapX: 42,
        mapY: 84,
        headingDeg: 0,
        links: [
          { targetId: 'front-elev', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
          { targetId: 'front-plan', label: 'Inspect 5×0 Plan Grid', kind: 'drone', xPct: 82, yPct: 26, arrowDeg: 0 },
        ],
      },
      {
        id: 'front-side-cad',
        presetId: 'front',
        shortLabel: 'Side CAD',
        title: 'Veranda 5×0 · Verified Side Canopy Section',
        subtitle: '50 in (4.2 ft) single-row mono-slope zinc roof canopy · open rear veranda depth',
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
          { targetId: 'front-plan', label: 'Inspect 5×0 Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'front-plan',
        presetId: 'front',
        shortLabel: '5×0 Plan',
        title: 'Veranda 5×0 · Verified Linear Plan Grid',
        subtitle: '250 × 50 in (20.8 × 4.2 ft) · 87 sq ft covered veranda · 5 lower + 5 upper + 5 roof = 15 pcs',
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
        title: 'Veranda 5×0 · Verified Front Elevation CAD',
        subtitle: '250 in linear span (20.8 ft) · 5 lower bays + 5 level 50×26" clerestories · 15 cassettes',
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
          { targetId: 'front-elev', label: 'Return to Veranda 5×0 Front Photo', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
          { targetId: 'front-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 80, yPct: 82, arrowDeg: 60 },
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
        src: HOUSE_MEDIA.hallPavilion.src,
        alt: HOUSE_MEDIA.hallPavilion.alt,
        mapX: 50,
        mapY: 84,
        headingDeg: 0,
        facadeStationId: 'hero-0',
        links: [
          { targetId: 'hall-se', label: 'Walk to SE 45° Diagonal (6×4 Bays)', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 52 },
          { targetId: 'hall-rear', label: 'Walk to North Rear Elevation (180°)', kind: 'walk', xPct: 16, yPct: 83, arrowDeg: -65 },
          { targetId: 'hall-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-se',
        presetId: 'hall',
        shortLabel: 'SE 45°',
        title: 'Pavilion 6×4 · Southeast Three-Quarter',
        subtitle: '6 front bays (GL · GL · DR · GL · LV · SO) meeting 4 side bays (SO · GL · GL · SO) above Kingston Harbour',
        compass: 'SE · 45°',
        angleDeg: 45,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'diagonal',
        src: HOUSE_MEDIA.hallDiagonal.src,
        alt: HOUSE_MEDIA.hallDiagonal.alt,
        mapX: 84,
        mapY: 74,
        headingDeg: 315,
        links: [
          { targetId: 'hall-front', label: 'Walk left to Front Elevation (0°)', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -72 },
          { targetId: 'hall-rear', label: 'Walk around to North Rear (180°)', kind: 'walk', xPct: 84, yPct: 80, arrowDeg: 65 },
          { targetId: 'hall-plan', label: 'Ascend to 6×4 Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-rear',
        presetId: 'hall',
        shortLabel: 'Rear 180°',
        title: 'Pavilion 6×4 · Direct North Rear Elevation',
        subtitle: '6 rear bays (SO · SV · DR · SV · LV · SO), 6" half-round galvanized gutter & Blue Mountains',
        compass: 'N · 180°',
        angleDeg: 180,
        elevationLabel: 'Eye Level · 5 ft',
        category: 'exterior',
        src: HOUSE_MEDIA.hallRear.src,
        alt: HOUSE_MEDIA.hallRear.alt,
        mapX: 50,
        mapY: 16,
        headingDeg: 180,
        links: [
          { targetId: 'hall-se', label: 'Walk left to SE 45° Diagonal', kind: 'walk', xPct: 16, yPct: 84, arrowDeg: -75 },
          { targetId: 'hall-front', label: 'Return to Front Elevation (0°)', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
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
        shortLabel: 'Side CAD',
        title: 'Pavilion 6×4 · Verified 4-Bay Side Section',
        subtitle: '16.7 ft depth · 4 uniform 50" side bays · 3 mono-slope zinc roof rows (18 RF cassettes)',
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
          { targetId: 'hall-se', label: 'Return to SE 45° Photograph', kind: 'walk', xPct: 18, yPct: 84, arrowDeg: -75 },
          { targetId: 'hall-plan', label: 'Inspect 6×4 Plan Grid', kind: 'drone', xPct: 50, yPct: 24, arrowDeg: 0 },
        ],
      },
      {
        id: 'hall-plan',
        presetId: 'hall',
        shortLabel: '6×4 Plan',
        title: 'Pavilion 6×4 · Verified 50-Inch Plan Grid',
        subtitle: '300 × 200 in (25.0 × 16.7 ft) · 417 sq ft footprint · 20 lower + 20 upper + 18 roof = 58 cassettes',
        compass: 'Plan · Top',
        angleDeg: 270,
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
          { targetId: 'hall-rear', label: 'View North Rear Elevation (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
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
      src: HOUSE_MEDIA.square40Pavilion.src,
      alt: HOUSE_MEDIA.square40Pavilion.alt,
      mapX: 50,
      mapY: 84,
      headingDeg: 0,
      facadeStationId: 'hero-0',
      links: [
        { targetId: 'sq40-rear', label: 'Walk to North Rear Elevation (180°)', kind: 'walk', xPct: 84, yPct: 83, arrowDeg: 58 },
        { targetId: 'sq40-dusk', label: 'Switch to Blue Hour Twilight', kind: 'lighting', xPct: 50, yPct: 24, arrowDeg: 0 },
        { targetId: 'sq40-side-cad', label: 'Inspect 9-Bay Deep Side Elevation', kind: 'walk', xPct: 16, yPct: 83, arrowDeg: -65 },
      ],
    },
    {
      id: 'sq40-rear',
      presetId: 'square-40',
      shortLabel: 'Rear 180°',
      title: 'Estate 8×9 · Direct North Rear Elevation',
      subtitle: '8 rear bays, 6" half-round galvanized gutter, concrete curb on gravel & Blue Mountains',
      compass: 'N · 180°',
      angleDeg: 180,
      elevationLabel: 'Eye Level · 5 ft',
      category: 'exterior',
      src: HOUSE_MEDIA.square40Rear.src,
      alt: HOUSE_MEDIA.square40Rear.alt,
      mapX: 50,
      mapY: 16,
      headingDeg: 180,
      links: [
        { targetId: 'sq40-sw', label: 'Return to Front Elevation (0°)', kind: 'walk', xPct: 16, yPct: 84, arrowDeg: -75 },
        { targetId: 'sq40-side-cad', label: 'Inspect 9-Bay Side CAD Elevation', kind: 'walk', xPct: 84, yPct: 84, arrowDeg: 75 },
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
      src: HOUSE_MEDIA.square40Dusk.src,
      alt: HOUSE_MEDIA.square40Dusk.alt,
      isNativeDusk: true,
      mapX: 42,
      mapY: 84,
      headingDeg: 0,
      links: [
        { targetId: 'sq40-sw', label: 'Switch to Crisp Morning Sunlight', kind: 'lighting', xPct: 50, yPct: 86, arrowDeg: 0 },
        { targetId: 'sq40-rear', label: 'Walk to North Rear Elevation (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
      ],
    },
    {
      id: 'sq40-side-cad',
      presetId: 'square-40',
      shortLabel: '9-Bay Side',
      title: 'Estate 8×9 · Verified 9-Bay Side Elevation',
      subtitle: '37.5 ft deep · 9 uniform 50" side bays · 5 corrugated zinc roof rows (40 RF cassettes)',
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
      id: 'sq40-plan',
      presetId: 'square-40',
      shortLabel: '8×9 Plan',
      title: 'Estate 8×9 · Verified 50-Inch Plan Grid',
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
        { targetId: 'sq40-rear', label: 'View North Rear Elevation (180°)', kind: 'walk', xPct: 82, yPct: 82, arrowDeg: 60 },
      ],
    },
    {
      id: 'sq40-front-cad',
      presetId: 'square-40',
      shortLabel: 'Front CAD',
      title: 'Estate 8×9 · Verified 8-Bay Front CAD',
      subtitle: '400 in span (33.3 ft) · 8 lower bays + 8 level 50×26" clerestories · 108-cassette BOM',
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
        { targetId: 'sq40-sw', label: 'Return to Estate 8×9 Front Photo', kind: 'walk', xPct: 50, yPct: 84, arrowDeg: 0 },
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
 * On the Base compound, orbits smoothly through the 7 ground/diagonal/aerial
 * compass nodes without awkwardly jumping into dusk or interior mid-spin.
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
