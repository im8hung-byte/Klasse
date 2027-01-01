/**
 * Centralized CAD-locked architectural visualization, studio specimen, and
 * authoritative orthographic schematic registry for Modular Timber Studio.
 *
 * GOVERNANCE LOCK (2027-01-01-cad-lock-v2):
 *  - Every active image path in the application MUST appear in IMAGE_MASTER_REGISTRY
 *    with an explicit Master CAD reference and VERIFIED status.
 *  - Architectural renderings are honestly disclosed as CAD-referenced visualizations
 *    (never misrepresented as photographs of actual completed buildings).
 *  - Technical SVG plates are derived 1:1 from cassetteMath.ts via
 *    scripts/generateVerifiedSchematics.ts.
 *  - Vehicles on Residence 9×6 strictly match DETACHED_GARAGE_SPEC in
 *    src/lib/garageVehicles3D.ts: Gloss Black 6th-gen Ford Police Interceptor Utility
 *    (Explorer Slick-Top, outer West bay) + Portimao Blue BMW G80 M3 Competition
 *    (inner East bay), both parked nose-out facing South, plus Red CRF & Blue WR bikes.
 */

import { PieceCode, PresetId } from './cassetteMath';

export interface MediaAsset {
  src: string;
  alt: string;
  caption: string;
  dimensions: string;
}

export type MasterAssetKind = 'cad-visualization' | 'studio-specimen' | 'cad-orthographic';

export interface ImageMasterRecord {
  src: string;
  productId: PresetId | PieceCode | 'kit-fence-6' | 'kit-deck-veranda' | 'mill-operations';
  viewAngle: string;
  masterReference: string;
  assetKind: MasterAssetKind;
  approvalStatus: 'VERIFIED';
  auditVersion: '2027-01-01-cad-lock-v2';
}

export const HOUSE_MEDIA = {
  baseFlagship: {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: 'CAD-referenced front elevation visualization of Residence 9×6 (96 cassettes) showing 9 front bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 level 50×26 inch clerestories, exposed 2×6 rafters, 2% mono-slope corrugated zinc roof, and detached 2-car carport 15 ft West with Black 6th-gen Ford Police Interceptor Utility, Portimao Blue BMW G80 M3 Competition, and dual-sport bikes',
    caption: 'Residence 9×6 (96 cassettes) · CAD-referenced front visualization (3 SO · GL · DR · GL · 3 LV) & detached 2-car carport.',
    dimensions: '9 × 6 Bays · 37.5 × 25.0 ft · 96 cassettes',
  },
  interiorVista: {
    src: '/assets/images/base_interior_9bay_verified.jpg',
    alt: 'CAD-referenced interior living hall visualization of Residence 9×6 looking south toward Kingston Harbour showing exact 9-bay interior rhythm (3 LV · GL · solid cedar DR · GL · 3 SO), 9 level 50×26 inch clerestories, exposed 2×6 rafters, and corrugated galvanized zinc roof underside',
    caption: 'Residence 9×6 Living Hall · CAD-referenced interior visualization (3 LV · GL · DR · GL · 3 SO) & exposed 2×6 rafters.',
    dimensions: '9 × 50" Interior Rhythm · 938 sq ft',
  },
  miniVeranda: {
    src: '/assets/images/mini_4x3_fixed_1798809428163.jpg',
    alt: 'CAD-referenced direct front elevation visualization of Studio 4×3 (36 cassettes) showing 4 front bays (GL · solid cedar DR · GL · LV), 4 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated zinc roof, and concrete veranda plinth overlooking Kingston Harbour',
    caption: 'Studio 4×3 (36 cassettes) · CAD-referenced front visualization (GL · DR · GL · LV) & 4 level clerestories.',
    dimensions: '4 × 3 Bays · 16.7 × 12.5 ft · 36 cassettes',
  },
  miniDiagonal: {
    src: '/assets/images/studio_4x3_se_cad_v2.jpg',
    alt: 'CAD-referenced southeast 45-degree visualization of Studio 4×3 showing exact 4 front bays (GL · solid cedar DR · GL · LV) meeting exact 3 east side bays (SO · LV · SO), 1-to-1 glazed clerestories above all 7 visible bays, exposed 2×6 front rafters, corrugated zinc roof, and concrete veranda plinth overlooking Kingston Harbour',
    caption: 'Studio 4×3 · CAD-referenced SE 45° visualization (4 front GL·DR·GL·LV × 3 east SO·LV·SO).',
    dimensions: '4 × 3 Bays · 16.7 × 12.5 ft · 36 cassettes',
  },
  miniDusk: {
    src: '/assets/images/studio_4x3_dusk_verified.jpg',
    alt: 'CAD-referenced blue-hour twilight visualization of Studio 4×3 showing 4 front bays (GL · solid cedar DR · GL · LV) and 4 warm glowing level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour lights',
    caption: 'Studio 4×3 · CAD-referenced Blue Hour twilight front visualization above Kingston Harbour.',
    dimensions: '4 × 3 Bays · Twilight 18:45 · 36 cassettes',
  },
  cutawayLiving: {
    src: '/assets/images/base_rear_9bay_cad_v2.jpg',
    alt: 'CAD-referenced direct north rear 180-degree visualization of Residence 9×6 showing exact 9 rear bays (SO · SO · SV · SV · solid cedar DR · SV · SV · SO · SO), 9 strictly level 50×26 inch clerestories, low rear eave with continuous 6-inch half-round galvanized gutter, gentle 2% mono-slope zinc roof, and detached 2-car carport on right showing rear views of Portimao Blue BMW G80 M3 Competition and Black 6th-gen Ford Police Interceptor Utility parked facing South plus red and blue trail bikes',
    caption: 'Residence 9×6 Rear 180° · CAD-referenced visualization (SO · SO · SV · SV · DR · SV · SV · SO · SO), 6" rear gutter & south-facing carport vehicles.',
    dimensions: '9 × 50" Rear Span · 37.5 ft',
  },
  construction: {
    src: '/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    alt: 'CAD-referenced assembly visualization of two builders carrying a single 50×98×3.5 inch oiled-cedar solid modular timber cassette along a sunlit hillside path toward three standing 50-inch cassettes bolted edge-to-edge along a low concrete perimeter curb',
    caption: 'Stage 01 — Hillside Carry & Curb Bolt-Up · Two-person 50-inch cassette carry onto the low concrete curb with zero crane.',
    dimensions: 'Continuous 2×4 Load Path · Zero Crane',
  },
  movingIn: {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: 'CAD-referenced direct front elevation visualization of Residence 9×6 (96 cassettes) on a low concrete curb across a lush green lawn overlooking Kingston Harbour and the Blue Mountains, showing 9 front bays (3 SO · GL · DR · GL · 3 LV), 9 level clerestories, and detached 2-car carport 15 ft West',
    caption: 'Stage 02 — Completed Residence 9×6 · CAD-referenced visualization (3 SO · GL · DR · GL · 3 LV) + detached 2-car carport.',
    dimensions: '9 × 6 Bays · 37.5 × 25.0 ft · 96 cassettes',
  },
  livingDusk: {
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    alt: 'CAD-referenced blue-hour twilight visualization of Residence 9×6 showing 9 front bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof, and lit detached 2-car carport with Black 6th-gen Ford Police Interceptor Utility and Portimao Blue BMW G80 M3 Competition',
    caption: 'Stage 03 — Blue Hour Residence 9×6 · CAD-referenced twilight visualization (3 SO · GL · DR · GL · 3 LV) & illuminated carport.',
    dimensions: 'Passive Stack Cooling · Kingston Harbour Dusk',
  },
  singleCassetteScale: {
    src: '/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Studio specimen visualization of a single standalone Module 1×0 solid oiled-cedar timber cassette (50×90×3.5 in) in 2×4 perimeter frame with recessed flush plywood face and zero exterior face bolts on honed travertine plinth',
    caption: 'Module 1×0 (1 cassette) · Standalone 50 × 90 × 3.5 in solid cedar cassette specimen.',
    dimensions: '1 × 0 Bay · 50 × 90 × 3.5 in · 1 cassette',
  },
  frontPavilion: {
    src: '/assets/images/veranda_5x0_open_cad_v2.jpg',
    alt: 'CAD-referenced direct front elevation visualization of Veranda 5×0 open linear run (15 cassettes) showing exact 5 linear bays (SO · GL · solid cedar DR · GL · LV), 5 strictly level 50×26 inch clerestories, exposed 2×6 rafters, and single-row 50-inch corrugated zinc roof canopy with open sky and hillside directly behind (zero rear wall, zero side walls)',
    caption: 'Veranda 5×0 (15 cassettes) · CAD-referenced open 5×0 linear run (SO · GL · DR · GL · LV), 5 level clerestories & 50" single-row canopy.',
    dimensions: '5 × 0 Bays · 20.8 × 4.2 ft · 15 cassettes',
  },
  hallPavilion: {
    src: '/assets/images/pavilion_6x4_front_verified.jpg',
    alt: 'CAD-referenced direct front elevation visualization of Pavilion 6×4 (58 cassettes) showing exact 6 front bays (GL · GL · solid cedar DR · GL · LV · SO), 6 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated galvanized zinc mono-slope roof, and concrete plinth overlooking Kingston Harbour',
    caption: 'Pavilion 6×4 (58 cassettes) · CAD-referenced front visualization (GL · GL · DR · GL · LV · SO) & 417 sq ft span.',
    dimensions: '6 × 4 Bays · 25.0 × 16.7 ft · 58 cassettes',
  },
  hallDiagonal: {
    src: '/assets/images/pavilion_6x4_se_cad_v2.jpg',
    alt: 'CAD-referenced southeast 45-degree visualization of Pavilion 6×4 showing exact 6 front bays (GL · GL · solid cedar DR · GL · LV · SO) meeting exact 4 east side bays (SO · LV · GL · SO), 1-to-1 glazed clerestories above all 10 visible bays, exposed 2×6 front rafters, corrugated galvanized zinc mono-slope roof, and concrete plinth overlooking Kingston Harbour',
    caption: 'Pavilion 6×4 · CAD-referenced SE 45° visualization (6 front GL·GL·DR·GL·LV·SO × 4 east SO·LV·GL·SO).',
    dimensions: '6 × 4 Bays · 25.0 × 16.7 ft · 58 cassettes',
  },
  hallRear: {
    src: '/assets/images/verified/hall-rear.svg',
    alt: 'Authoritative orthographic CAD north rear elevation of Pavilion 6×4 showing exact 6 rear bays (SO · SV · SV · SO · LV · SO — zero rear door), 6 strictly level 50×26 inch clerestories, low rear eave, and continuous 6-inch half-round galvanized gutter',
    caption: 'Pavilion 6×4 · Authoritative Rear 180° CAD (SO · SV · SV · SO · LV · SO · no rear door · 6" gutter).',
    dimensions: '6 × 4 Bays · Rear 180° CAD · 58 cassettes',
  },
  hallDusk: {
    src: '/assets/images/pavilion_6x4_dusk_verified.jpg',
    alt: 'CAD-referenced blue-hour twilight visualization of Pavilion 6×4 showing exact 6 front bays (GL · GL · solid cedar DR · GL · LV · SO) and 6 warm backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour lights',
    caption: 'Pavilion 6×4 · CAD-referenced Blue Hour twilight front visualization above Kingston Harbour.',
    dimensions: '6 × 4 Bays · Twilight 18:45 · 58 cassettes',
  },
  square40Pavilion: {
    src: '/assets/images/estate_8x9_front_verified.jpg',
    alt: 'CAD-referenced direct front elevation visualization of Estate 8×9 (108 cassettes) showing exact 8 front bays (SO · LV · SO · solid cedar DR · GL · GL · LV · SO), 8 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated galvanized zinc mono-slope roof, and perimeter curb overlooking Kingston Harbour',
    caption: 'Estate 8×9 (108 cassettes) · CAD-referenced front visualization (SO · LV · SO · DR · GL · GL · LV · SO) × 9 bays deep.',
    dimensions: '8 × 9 Bays · 33.3 × 37.5 ft · 108 cassettes',
  },
  square40Rear: {
    src: '/assets/images/verified/square-40-rear.svg',
    alt: 'Authoritative orthographic CAD north rear elevation of Estate 8×9 showing exact 8 rear bays (SO · SO · LV · SV · DR · SV · SO · SO), 8 strictly level 50×26 inch clerestories, low rear eave, and continuous 6-inch half-round galvanized gutter',
    caption: 'Estate 8×9 · Authoritative Rear 180° CAD (SO · SO · LV · SV · DR · SV · SO · SO · 6" gutter).',
    dimensions: '8 × 9 Bays · Rear 180° CAD · 108 cassettes',
  },
  square40Dusk: {
    src: '/assets/images/estate_8x9_dusk_verified.jpg',
    alt: 'CAD-referenced blue-hour twilight visualization of Estate 8×9 showing exact 8 front bays (SO · LV · SO · solid cedar DR · GL · GL · LV · SO) and 8 warm backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour evening lights',
    caption: 'Estate 8×9 · CAD-referenced Blue Hour twilight front visualization with 8 illuminated clerestories.',
    dimensions: '8 × 9 Bays · Twilight 18:45 · 108 cassettes',
  },
  fenceRepurpose: {
    src: '/assets/images/fence_6bay_flush_true_1798761361702.jpg',
    alt: 'CAD-referenced visualization of 6-Bay Privacy Fence Kit showing six 50×90×3.5 inch solid oiled-cedar cassettes (6 × SO) bolted tightly flush edge-to-edge on a concrete block curb bedded in crushed limestone gravel',
    caption: '6-Bay Privacy Fence Kit · 6 × SO cassettes bolted flush edge-to-edge on a concrete block curb.',
    dimensions: '6 × 1 Bays · 25.0 ft linear · 6 cassettes',
  },
  deckRepurpose: {
    src: '/assets/images/dossier_deck_veranda_kit_1798671679841.jpg',
    alt: 'CAD-referenced visualization of Veranda Deck Kit on hillside concrete piers with 8 structural floor cassettes (8 × FL) and 4 cedar louver windbreak bays (4 × LV) overlooking the coast',
    caption: 'Veranda Deck Kit · 8 × FL deck cassettes + 4 × LV windbreak bays.',
    dimensions: '4 × 2 Bays · 16.7 × 8.3 ft · 12 cassettes',
  },
  cassetteStudioTrio: {
    src: '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Studio specimen visualization of 50×98×3.5 inch Glazed Wall (GL) modular timber cassette with one unobstructed full-height crystal-clear tempered glass pane inside a kiln-dried 2×4 cedar chassis on a honed travertine plinth',
    caption: 'Unobstructed 50×98×3.5" GL Chassis · Identical perimeter footprint across GL, DR, LV, and SO for 100% swappable bays.',
    dimensions: '50 × 98 × 3.5 in · 100% Swappable Bays',
  },
  kingstonWorkshop: {
    src: '/assets/images/mill_cassette_craft_1798809427511.jpg',
    alt: 'CAD-referenced Mill 01 inspection bench visualization showcasing precision oiled-cedar solid (SO) and louver (LV) 50×98×3.5 inch timber cassettes, stainless M12 edge bolts, digital caliper, stacked corrugated zinc sheets, and open bay doors',
    caption: 'Modular Timber Studio · Mill 01 — Precision 0.502" CNC dado joinery, stainless M12 edge bolts & corrugated zinc roof staging.',
    dimensions: 'Mill 01 · ±0.015 in CNC Tolerance',
  },
} as const;

export const CASSETTE_STUDIO_PHOTOS: Record<PieceCode, MediaAsset> = {
  SO: {
    src: '/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Solid wall modular timber cassette specimen (50×98×3.5 in) in natural 2×4 perimeter frame with recessed flush plywood face and zero face bolts on honed travertine plinth',
    caption: 'Tall 50×98×3.5" portrait cassette: 1/2" structural plywood recessed into a 0.502" inner 2×4 dado groove with zero face fasteners.',
    dimensions: '50 × 98 × 3.5 in',
  },
  GL: {
    src: '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Glazed wall modular timber cassette specimen (50×98×3.5 in) with one unobstructed full-height crystal-clear tempered architectural glass pane framed cleanly in kiln-dried oiled cedar 2×4 stiles on honed travertine plinth',
    caption: 'Tall 50×98×3.5" daylight bay: single unobstructed 10mm tempered glass pane sealed flush inside the kiln-dried 2×4 timber chassis.',
    dimensions: '50 × 98 × 3.5 in',
  },
  DR: {
    src: '/assets/images/cassette_dr_50x98_studio.jpg',
    alt: 'Modular timber entry door cassette specimen (50×98×3.5 in) with flush oiled-cedar solid wood leaf, three brushed stainless hinges, and minimalist stainless lever in 2×4 frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" pre-hung entry cassette: flush oiled-cedar leaf, 3 stainless butt hinges, and matte mortise lever ready to bolt into any bay.',
    dimensions: '50 × 98 × 3.5 in',
  },
  UP: {
    src: '/assets/images/cassette_upper_50x26_v2_1798759001755.jpg',
    alt: 'Short horizontal upper clerestory oiled-cedar timber cassette specimen (50×26×3.5 in) with square butt-jointed 2×4 perimeter stiles, ultra-slim dark-bronze anodized 6063-T5 glazing U-channel, and clear tempered glass on honed travertine plinth',
    caption: 'Low horizontal 50×26×3.5" clerestory module: square butt-jointed oiled-cedar 2×4 chassis and slim anodized glazing channel stacking strictly level over any lower bay.',
    dimensions: '50 × 26 × 3.5 in',
  },
  FL: {
    src: '/assets/images/cassette_fl_ply_50x98_true_1798760609605.jpg',
    alt: 'Elongated 50×98×3.5 inch flat structural plywood floor cassette specimen showing continuous 3/4-inch CDX deck over 2×4 timber joist ribs on honed travertine plinth',
    caption: 'Flat 50×98×3.5" structural floor cassette: 3/4" CDX plywood top deck over precision KD treated SYP #2 joist ribs on a 50"×49" pier/beam grid.',
    dimensions: '50 × 98 × 3.5 in',
  },
  RF: {
    src: '/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg',
    alt: 'Elongated 50×98×3.5 inch corrugated galvanized zinc roof cassette specimen layered over 2×4 timber framing with concealed clip weather lap and zero exposed face screws on honed travertine plinth',
    caption: 'Flat 50×98×3.5" mono-slope roof cassette: 26-gauge corrugated galvanized zinc with concealed side-clip lap and zero exposed face screws.',
    dimensions: '50 × 98 × 3.5 in',
  },
  LV: {
    src: '/assets/images/cassette_lv_50x98_studio.jpg',
    alt: 'Horizontal oiled-cedar louver ventilation cassette specimen (50×98×3.5 in) with precision angled cedar slats inside a 2×4 perimeter frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" trade-wind louver cassette: fixed angled oiled cedar slats with stainless insect mesh for rain-shedding cross ventilation.',
    dimensions: '50 × 98 × 3.5 in',
  },
  SV: {
    src: '/assets/images/cassette_sv_service_50x98_true_1798760609693.jpg',
    alt: 'Full-width 50×98×3.5 inch service utility wall cassette specimen with removable flush birch service hatch resting beside it, revealing color-coded PEX-A plumbing risers, brass valves, and EMT conduit on honed travertine plinth',
    caption: 'Tall 50×98×3.5" service utility cassette: removable birch chase hatch for concealed PEX-A plumbing manifolds and EMT electrical risers.',
    dimensions: '50 × 98 × 3.5 in',
  },
};

export interface VerifiedSchematicSet {
  front: MediaAsset;
  side: MediaAsset;
  plan: MediaAsset;
  rear?: MediaAsset;
  left?: MediaAsset;
}

/**
 * Exact-grid orthographic SVG schematics generated directly from computeHouseMetrics()
 * in scripts/generateVerifiedSchematics.ts. Guaranteed 1:1 parity with Master CAD & BOM.
 */
export const VERIFIED_SCHEMATICS: Record<PresetId, VerifiedSchematicSet> = {
  'one-piece': {
    front: {
      src: '/assets/images/verified/one-piece-front.svg',
      alt: 'Authoritative front elevation CAD of Module 1×0 standalone cassette (50 × 90 × 3.5 in, 1 cassette)',
      caption: 'Front Elevation CAD · Module 1×0 (1 pc)',
      dimensions: '50 × 90 × 3.5 in · 1 pc',
    },
    side: {
      src: '/assets/images/verified/one-piece-side.svg',
      alt: 'Authoritative side profile CAD showing nominal 3.5 in depth of Module 1×0 standalone cassette',
      caption: 'Side Profile CAD · 3.5 in Nominal Depth',
      dimensions: '3.5 in D × 90 in H · 0 sq ft',
    },
    plan: {
      src: '/assets/images/verified/one-piece-plan.svg',
      alt: 'Authoritative top plan CAD of Module 1×0 standalone cassette (50 in wide × 3.5 in thick)',
      caption: 'Plan Section CAD · Zero Building Depth',
      dimensions: '50 × 3.5 in · 0 sq ft',
    },
  },
  front: {
    front: {
      src: '/assets/images/verified/front-front.svg',
      alt: 'Authoritative front elevation CAD of Veranda 5×0 open linear run (SO · GL · DR · GL · LV, 15 cassettes)',
      caption: 'Front Elevation CAD · Veranda 5×0 (15 pcs)',
      dimensions: '5×0 Bays · 20.8 ft · 15 pcs',
    },
    side: {
      src: '/assets/images/verified/front-side.svg',
      alt: 'Authoritative side canopy section CAD of Veranda 5×0 open linear run showing 50-inch single-row 2% roof canopy and zero rear wall',
      caption: 'Side Canopy Section CAD · Open 5×0 Run',
      dimensions: '50 in Canopy · Zero Rear Wall',
    },
    plan: {
      src: '/assets/images/verified/front-plan.svg',
      alt: 'Authoritative plan CAD of Veranda 5×0 open linear bay run (250 × 50 in canopy, 87 sq ft)',
      caption: 'Plan Grid CAD · 5×0 Open Run (87 sq ft)',
      dimensions: '5×0 Bays · 87 sq ft',
    },
  },
  mini: {
    front: {
      src: '/assets/images/verified/mini-front.svg',
      alt: 'Authoritative front elevation CAD of Studio 4×3 (GL · DR · GL · LV, 36 cassettes)',
      caption: 'Front Elevation CAD · Studio 4×3 (36 pcs)',
      dimensions: '4×3 Bays · 16.7 ft · 36 pcs',
    },
    side: {
      src: '/assets/images/verified/mini-side.svg',
      alt: 'Authoritative east side elevation CAD of Studio 4×3 (SO · LV · SO, 3 bays deep, 2% mono-slope roof)',
      caption: 'East Side Elevation CAD · SO · LV · SO',
      dimensions: '12.5 ft D · 2 Roof Rows',
    },
    rear: {
      src: '/assets/images/verified/mini-rear.svg',
      alt: 'Authoritative north rear elevation CAD of Studio 4×3 (SO · SV · SO · SO, 4 level clerestories, 6-inch rear gutter)',
      caption: 'North Rear Elevation CAD · SO · SV · SO · SO',
      dimensions: '4×3 Bays · Rear 180° · 6" Gutter',
    },
    left: {
      src: '/assets/images/verified/mini-left.svg',
      alt: 'Authoritative west side elevation CAD of Studio 4×3 (SO · GL · SO, 3 level clerestories, 2% mono-slope roof)',
      caption: 'West Side Elevation CAD · SO · GL · SO',
      dimensions: '12.5 ft D · West 270°',
    },
    plan: {
      src: '/assets/images/verified/mini-plan.svg',
      alt: 'Authoritative plan CAD of Studio 4×3 (208 sq ft, 36 cassettes)',
      caption: 'Plan Grid CAD · 4×3 Bays (208 sq ft)',
      dimensions: '4×3 Bays · 208 sq ft',
    },
  },
  hall: {
    front: {
      src: '/assets/images/verified/hall-front.svg',
      alt: 'Authoritative front elevation CAD of Pavilion 6×4 (GL · GL · DR · GL · LV · SO, 58 cassettes)',
      caption: 'Front Elevation CAD · Pavilion 6×4 (58 pcs)',
      dimensions: '6×4 Bays · 25.0 ft · 58 pcs',
    },
    side: {
      src: '/assets/images/verified/hall-side.svg',
      alt: 'Authoritative east side elevation CAD of Pavilion 6×4 (SO · LV · GL · SO, 4 bays deep, 2% mono-slope roof)',
      caption: 'East Side Elevation CAD · SO · LV · GL · SO',
      dimensions: '16.7 ft D · 3 Roof Rows',
    },
    rear: {
      src: '/assets/images/verified/hall-rear.svg',
      alt: 'Authoritative north rear elevation CAD of Pavilion 6×4 (SO · SV · SV · SO · LV · SO — no rear door, 6-inch rear gutter)',
      caption: 'North Rear Elevation CAD · SO · SV · SV · SO · LV · SO',
      dimensions: '6×4 Bays · Rear 180° · 6" Gutter',
    },
    left: {
      src: '/assets/images/verified/hall-left.svg',
      alt: 'Authoritative west side elevation CAD of Pavilion 6×4 (SO · LV · SO · SO, 4 level clerestories, 2% mono-slope roof)',
      caption: 'West Side Elevation CAD · SO · LV · SO · SO',
      dimensions: '16.7 ft D · West 270°',
    },
    plan: {
      src: '/assets/images/verified/hall-plan.svg',
      alt: 'Authoritative plan CAD of Pavilion 6×4 (417 sq ft, 58 cassettes)',
      caption: 'Plan Grid CAD · 6×4 Bays (417 sq ft)',
      dimensions: '6×4 Bays · 417 sq ft',
    },
  },
  base: {
    front: {
      src: '/assets/images/verified/base-front.svg',
      alt: 'Authoritative front elevation CAD of Residence 9×6 (3 SO · GL · DR · GL · 3 LV, 96 cassettes)',
      caption: 'Front Elevation CAD · Residence 9×6 (96 pcs)',
      dimensions: '9×6 Bays · 37.5 ft · 96 pcs',
    },
    side: {
      src: '/assets/images/verified/base-side.svg',
      alt: 'Authoritative east side elevation CAD of Residence 9×6 (SO · LV · SO · GL · LV · SO, 6 bays deep, 2% mono-slope roof)',
      caption: 'East Side Elevation CAD · SO · LV · SO · GL · LV · SO',
      dimensions: '25.0 ft D · 4 Roof Rows',
    },
    rear: {
      src: '/assets/images/verified/base-rear.svg',
      alt: 'Authoritative north rear elevation CAD of Residence 9×6 (SO · SO · SV · SV · DR · SV · SV · SO · SO, 9 level clerestories, 6-inch rear gutter)',
      caption: 'North Rear Elevation CAD · 9 Rear Bays + 6" Gutter',
      dimensions: '9×6 Bays · Rear 180°',
    },
    left: {
      src: '/assets/images/verified/base-left.svg',
      alt: 'Authoritative west side elevation CAD of Residence 9×6 (SO · LV · GL · SO · LV · SO, 6 strictly level clerestories, 2% mono-slope roof)',
      caption: 'West Side Elevation CAD · SO · LV · GL · SO · LV · SO',
      dimensions: '25.0 ft D · West 270°',
    },
    plan: {
      src: '/assets/images/verified/base-plan.svg',
      alt: 'Authoritative site & bay plan CAD of Residence 9×6 (938 sq ft) plus detached 2-car carport 15 ft West with Black Ford Police Interceptor Utility and Portimao Blue BMW G80 M3 Competition facing South',
      caption: 'Plan Grid & Carport CAD · 9×6 Bays (938 sq ft)',
      dimensions: '9×6 Bays + 2-Car Carport',
    },
  },
  'square-40': {
    front: {
      src: '/assets/images/verified/square-40-front.svg',
      alt: 'Authoritative front elevation CAD of Estate 8×9 (SO · LV · SO · DR · GL · GL · LV · SO, 108 cassettes)',
      caption: 'Front Elevation CAD · Estate 8×9 (108 pcs)',
      dimensions: '8×9 Bays · 33.3 ft · 108 pcs',
    },
    side: {
      src: '/assets/images/verified/square-40-side.svg',
      alt: 'Authoritative east side elevation CAD of Estate 8×9 (9 bays deep, 2% mono-slope roof, 5 roof rows)',
      caption: 'East Side Elevation CAD · 9 Bays Deep',
      dimensions: '37.5 ft D · 5 Roof Rows',
    },
    rear: {
      src: '/assets/images/verified/square-40-rear.svg',
      alt: 'Authoritative north rear elevation CAD of Estate 8×9 (SO · SO · LV · SV · DR · SV · SO · SO, 8 level clerestories, 6-inch rear gutter)',
      caption: 'North Rear Elevation CAD · SO · SO · LV · SV · DR · SV · SO · SO',
      dimensions: '8×9 Bays · Rear 180° · 6" Gutter',
    },
    left: {
      src: '/assets/images/verified/square-40-left.svg',
      alt: 'Authoritative west side elevation CAD of Estate 8×9 (9 bays deep, 9 level clerestories, 2% mono-slope roof)',
      caption: 'West Side Elevation CAD · 9 Bays Deep',
      dimensions: '37.5 ft D · West 270°',
    },
    plan: {
      src: '/assets/images/verified/square-40-plan.svg',
      alt: 'Authoritative plan CAD of Estate 8×9 (1,250 sq ft, 108 cassettes)',
      caption: 'Plan Grid CAD · 8×9 Bays (1,250 sq ft)',
      dimensions: '8×9 Bays · 1,250 sq ft',
    },
  },
};

export const PRESET_EXTERIOR_PHOTOS: Record<PresetId, MediaAsset> = {
  'one-piece': HOUSE_MEDIA.singleCassetteScale,
  mini: HOUSE_MEDIA.miniVeranda,
  front: HOUSE_MEDIA.frontPavilion,
  hall: HOUSE_MEDIA.hallPavilion,
  base: HOUSE_MEDIA.baseFlagship,
  'square-40': HOUSE_MEDIA.square40Pavilion,
};

export const PRESET_SECONDARY_PHOTOS: Record<PresetId, { label: string; asset: MediaAsset }> = {
  'one-piece': { label: 'Glazed Variant (GL)', asset: CASSETTE_STUDIO_PHOTOS.GL },
  front: { label: '50" Canopy Section CAD', asset: VERIFIED_SCHEMATICS.front.side },
  mini: { label: 'SE 45° Diagonal', asset: HOUSE_MEDIA.miniDiagonal },
  hall: { label: 'SE 45° Diagonal', asset: HOUSE_MEDIA.hallDiagonal },
  base: { label: 'Blue Hour Dusk', asset: HOUSE_MEDIA.livingDusk },
  'square-40': { label: 'Blue Hour Dusk', asset: HOUSE_MEDIA.square40Dusk },
};

export interface RealityOrbitFrame {
  id: string;
  angleDeg: number;
  shortLabel: string;
  compass: string;
  title: string;
  subtitle: string;
  src: string;
  alt: string;
  frontBayPins?: {
    startX: number;
    endX: number;
    startY: number;
    endY: number;
  };
}

/**
 * CAD-verified clockwise architectural orbit around Residence 9×6
 * (9×6 bays, 96 cassettes) + detached 2-car carport 15 ft West.
 * Every frame strictly verified against HOUSE_PRESETS.base & DETACHED_GARAGE_SPEC.
 */
export const REALITY_ORBIT_FRAMES: RealityOrbitFrame[] = [
  {
    id: 'hero-0',
    angleDeg: 0,
    shortLabel: 'Front 0°',
    compass: 'S · 0°',
    title: 'Residence 9×6 · Direct Front Elevation',
    subtitle: '9 front bays (3 SO · GL · DR · GL · 3 LV) · 9 level 50×26" clerestories · detached 2-car carport',
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: HOUSE_MEDIA.baseFlagship.alt,
    frontBayPins: { startX: 43.4, endX: 91.5, startY: 68.5, endY: 68.5 },
  },
  {
    id: 'east-90',
    angleDeg: 90,
    shortLabel: 'East 90°',
    compass: 'E · 90°',
    title: 'Residence 9×6 · Direct East 6-Bay Elevation',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) · 6 level clerestories · mono-slope zinc roof',
    src: '/assets/images/base_east_90_verified.jpg',
    alt: 'CAD-referenced direct east side elevation visualization of Residence 9×6 showing exact 6 bays (SO · LV · SO · GL · LV · SO), 6 level 50×26 inch clerestories, clean cedar mono-slope fascia, and 6-inch galvanized rear gutter',
  },
  {
    id: 'ne-225',
    angleDeg: 225,
    shortLabel: 'NE 225°',
    compass: 'NE · 225°',
    title: 'Residence 9×6 · Northeast Three-Quarter',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays + south-facing carport vehicles',
    src: '/assets/images/base_ne_225_cad_v2.jpg',
    alt: 'CAD-referenced northeast three-quarter visualization of Residence 9×6 showing exact 6 east bays (SO · LV · SO · GL · LV · SO) meeting exact 9 north rear bays under a gentle 2% mono-slope zinc roof with 6-inch gutter, and detached carport with Portimao Blue BMW G80 M3 Competition and Black 6th-gen Ford Police Interceptor Utility facing South',
  },
  {
    id: 'rear-180',
    angleDeg: 180,
    shortLabel: 'Rear 180°',
    compass: 'N · 180°',
    title: 'Residence 9×6 · Direct North Rear Elevation',
    subtitle: '9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) · 6" gutter & south-facing carport vehicles',
    src: '/assets/images/base_rear_9bay_cad_v2.jpg',
    alt: HOUSE_MEDIA.cutawayLiving.alt,
  },
  {
    id: 'west-270',
    angleDeg: 270,
    shortLabel: 'West CAD',
    compass: 'W · 270°',
    title: 'Residence 9×6 · West 6-Bay Orthographic CAD',
    subtitle: '6 west bays (SO · LV · GL · SO · LV · SO) · 6 level clerestories · 2% mono-slope zinc roof',
    src: VERIFIED_SCHEMATICS.base.left!.src,
    alt: VERIFIED_SCHEMATICS.base.left!.alt,
  },
  {
    id: 'aerial-south',
    angleDeg: 350,
    shortLabel: 'South Drone',
    compass: 'Aerial · S',
    title: 'Residence 9×6 · Elevated South Drone Overview',
    subtitle: 'Full 9×6 roof footprint (36 roof cassettes), 15-ft breezeway & detached 2-car carport',
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'CAD-referenced elevated 35-foot south drone visualization of Residence 9×6 (9×6 bays, 96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport with Black 6th-gen Ford Police Interceptor Utility and Portimao Blue BMW G80 M3 Competition overlooking Kingston Harbour',
  },
];

export const REALITY_SPECIAL_VIEWS = {
  aerialSouth: {
    id: 'aerial-south',
    shortLabel: 'South Drone',
    title: 'Residence 9×6 · Elevated South Drone Overview',
    subtitle: '35-ft overview of Residence 9×6 (96 cassettes), detached carport & Kingston Harbour',
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'CAD-referenced elevated 35-foot south overview of Residence 9×6 (9×6 bays, 96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport overlooking Kingston Harbour',
  },
  aerial: {
    id: 'aerial',
    shortLabel: '9×6 Plan CAD',
    title: 'Residence 9×6 · Authoritative Site & Bay Plan CAD',
    subtitle: '9×6 modular bay grid (938 sq ft) + 15-ft detached 2-car carport & vehicle layout',
    src: VERIFIED_SCHEMATICS.base.plan.src,
    alt: VERIFIED_SCHEMATICS.base.plan.alt,
  },
  inside: {
    id: 'inside',
    shortLabel: 'Inside Hall',
    title: 'Residence 9×6 · Interior Living Hall',
    subtitle: '9 interior bays (3 LV · GL · DR · GL · 3 SO) · exposed 2×6 rafters · Kingston Harbour vista',
    src: HOUSE_MEDIA.interiorVista.src,
    alt: HOUSE_MEDIA.interiorVista.alt,
  },
  cutaway: {
    id: 'cutaway',
    shortLabel: '50" Section',
    title: 'Residence 9×6 · 50-Inch Structural Section',
    subtitle: 'Continuous vertical 2×4 stiles · 1:1 level 50×26" clerestories · exposed 2×6 rafters',
    src: HOUSE_MEDIA.interiorVista.src,
    alt: HOUSE_MEDIA.interiorVista.alt,
  },
  dusk: {
    id: 'dusk',
    shortLabel: 'Blue Hour',
    title: 'Residence 9×6 · Twilight Front Elevation',
    subtitle: '9 glowing level 50×26" clerestories · 3 SO · GL · DR · GL · 3 LV · Kingston Harbour dusk',
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    alt: HOUSE_MEDIA.livingDusk.alt,
  },
} as const;

/**
 * PERMANENT IMAGE-TO-MASTER-REFERENCE VERIFICATION REGISTRY
 * Every active image asset on disk MUST be registered here and tied to its
 * authoritative Master CAD / Orthographic / Vehicle reference.
 * Enforced automatically by src/lib/mediaAssets.test.ts.
 */
export const IMAGE_MASTER_REGISTRY: Readonly<Record<string, ImageMasterRecord>> = Object.freeze({
  // === RESIDENCE 9×6 (base) ===
  '/assets/images/compound_base_front_solid_dr_1798763374037.jpg': {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    productId: 'base',
    viewAngle: 'South Front 0°',
    masterReference: 'HOUSE_PRESETS.base.walls.front [3×SO,GL,DR,GL,3×LV] + DETACHED_GARAGE_SPEC (Ford PIU + BMW G80 M3 Comp South-facing)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/base_dusk_solid_dr_1798809423894.jpg': {
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    productId: 'base',
    viewAngle: 'South Front Blue Hour 0°',
    masterReference: 'HOUSE_PRESETS.base.walls.front [3×SO,GL,DR,GL,3×LV] + DETACHED_GARAGE_SPEC (Ford PIU + BMW G80 M3 Comp South-facing)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/base_east_90_verified.jpg': {
    src: '/assets/images/base_east_90_verified.jpg',
    productId: 'base',
    viewAngle: 'East Side 90°',
    masterReference: 'HOUSE_PRESETS.base.walls.right [SO,LV,SO,GL,LV,SO] + 6 level 50×26" UP + 6" rear gutter',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/base_ne_225_cad_v2.jpg': {
    src: '/assets/images/base_ne_225_cad_v2.jpg',
    productId: 'base',
    viewAngle: 'Northeast 225° Three-Quarter',
    masterReference: 'HOUSE_PRESETS.base.walls.right [SO,LV,SO,GL,LV,SO] + rear [2×SO,2×SV,DR,2×SV,2×SO] + 2% mono-slope roof + DETACHED_GARAGE_SPEC rear views',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/base_rear_9bay_cad_v2.jpg': {
    src: '/assets/images/base_rear_9bay_cad_v2.jpg',
    productId: 'base',
    viewAngle: 'North Rear 180°',
    masterReference: 'HOUSE_PRESETS.base.walls.rear [SO,SO,SV,SV,DR,SV,SV,SO,SO] + 9 level UP + 6" rear gutter + DETACHED_GARAGE_SPEC rear views (BMW G80 M3 Comp inner + Black Ford PIU outer)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/streetview_base_aerial_south_1798806926410.jpg': {
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    productId: 'base',
    viewAngle: 'Elevated South Drone 350°',
    masterReference: 'HOUSE_PRESETS.base (9×6 footprint, 36 RF) + 15-ft breezeway + DETACHED_GARAGE_SPEC (Ford PIU + BMW G80 M3 Comp South-facing)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/base_interior_9bay_verified.jpg': {
    src: '/assets/images/base_interior_9bay_verified.jpg',
    productId: 'base',
    viewAngle: 'Interior Living Hall Looking South',
    masterReference: 'HOUSE_PRESETS.base.walls.front interior mirror [3×LV,GL,DR,GL,3×SO] + 9 level UP + exposed 2×6 rafters',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === VERANDA 5×0 (front) ===
  '/assets/images/veranda_5x0_open_cad_v2.jpg': {
    src: '/assets/images/veranda_5x0_open_cad_v2.jpg',
    productId: 'front',
    viewAngle: 'South Front 0° (Open Linear 5×0)',
    masterReference: 'HOUSE_PRESETS.front [SO,GL,DR,GL,LV], isOpenRun=true, zero rear/side walls, 5 level UP, 50" single-row canopy',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === STUDIO 4×3 (mini) ===
  '/assets/images/mini_4x3_fixed_1798809428163.jpg': {
    src: '/assets/images/mini_4x3_fixed_1798809428163.jpg',
    productId: 'mini',
    viewAngle: 'South Front 0°',
    masterReference: 'HOUSE_PRESETS.mini.walls.front [GL,DR,GL,LV] + 4 level 50×26" UP + 2% mono-slope zinc roof',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/studio_4x3_se_cad_v2.jpg': {
    src: '/assets/images/studio_4x3_se_cad_v2.jpg',
    productId: 'mini',
    viewAngle: 'Southeast 45° Three-Quarter',
    masterReference: 'HOUSE_PRESETS.mini.walls.front [GL,DR,GL,LV] + walls.right [SO,LV,SO] + 7 glazed UP clerestories',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/studio_4x3_dusk_verified.jpg': {
    src: '/assets/images/studio_4x3_dusk_verified.jpg',
    productId: 'mini',
    viewAngle: 'South Front Blue Hour 0°',
    masterReference: 'HOUSE_PRESETS.mini.walls.front [GL,DR,GL,LV] + 4 level 50×26" UP',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === PAVILION 6×4 (hall) ===
  '/assets/images/pavilion_6x4_front_verified.jpg': {
    src: '/assets/images/pavilion_6x4_front_verified.jpg',
    productId: 'hall',
    viewAngle: 'South Front 0°',
    masterReference: 'HOUSE_PRESETS.hall.walls.front [GL,GL,DR,GL,LV,SO] + 6 level 50×26" UP',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/pavilion_6x4_se_cad_v2.jpg': {
    src: '/assets/images/pavilion_6x4_se_cad_v2.jpg',
    productId: 'hall',
    viewAngle: 'Southeast 45° Three-Quarter',
    masterReference: 'HOUSE_PRESETS.hall.walls.front [GL,GL,DR,GL,LV,SO] + walls.right [SO,LV,GL,SO] + 10 glazed UP clerestories',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/pavilion_6x4_dusk_verified.jpg': {
    src: '/assets/images/pavilion_6x4_dusk_verified.jpg',
    productId: 'hall',
    viewAngle: 'South Front Blue Hour 0°',
    masterReference: 'HOUSE_PRESETS.hall.walls.front [GL,GL,DR,GL,LV,SO] + 6 level 50×26" UP',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === ESTATE 8×9 (square-40) ===
  '/assets/images/estate_8x9_front_verified.jpg': {
    src: '/assets/images/estate_8x9_front_verified.jpg',
    productId: 'square-40',
    viewAngle: 'South Front 0°',
    masterReference: 'HOUSE_PRESETS["square-40"].walls.front [SO,LV,SO,DR,GL,GL,LV,SO] + 8 level 50×26" UP',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/estate_8x9_dusk_verified.jpg': {
    src: '/assets/images/estate_8x9_dusk_verified.jpg',
    productId: 'square-40',
    viewAngle: 'South Front Blue Hour 0°',
    masterReference: 'HOUSE_PRESETS["square-40"].walls.front [SO,LV,SO,DR,GL,GL,LV,SO] + 8 level 50×26" UP',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === 8 CASSETTE SPECIMENS ===
  '/assets/images/cassette_solid_50x98_1798588423955.jpg': {
    src: '/assets/images/cassette_solid_50x98_1798588423955.jpg',
    productId: 'SO',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.SO (50×90/98×3.5 in, 0.502" dado, recessed flush ply, zero exterior face bolts)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg': {
    src: '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    productId: 'GL',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.GL (50×90/98×3.5 in, single unobstructed full-height clear tempered pane)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_dr_50x98_studio.jpg': {
    src: '/assets/images/cassette_dr_50x98_studio.jpg',
    productId: 'DR',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.DR (50×90/98×3.5 in, flush oiled-cedar leaf, 3 stainless hinges, lever)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_upper_50x26_v2_1798759001755.jpg': {
    src: '/assets/images/cassette_upper_50x26_v2_1798759001755.jpg',
    productId: 'UP',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.UP (50×26×3.5 in strictly level rectangular glazed clerestory)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_fl_ply_50x98_true_1798760609605.jpg': {
    src: '/assets/images/cassette_fl_ply_50x98_true_1798760609605.jpg',
    productId: 'FL',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.FL (50×90/98×3.5 in structural 3/4" CDX floor cassette)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg': {
    src: '/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg',
    productId: 'RF',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.RF (50×90/98×3.5 in 26-ga corrugated galvanized zinc roof cassette)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_lv_50x98_studio.jpg': {
    src: '/assets/images/cassette_lv_50x98_studio.jpg',
    productId: 'LV',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.LV (50×90/98×3.5 in horizontal angled oiled-cedar louver cassette)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/cassette_sv_service_50x98_true_1798760609693.jpg': {
    src: '/assets/images/cassette_sv_service_50x98_true_1798760609693.jpg',
    productId: 'SV',
    viewAngle: 'Studio Plinth Specimen',
    masterReference: 'PIECE_CATALOGUE.SV (50×90/98×3.5 in removable birch chase service utility cassette)',
    assetKind: 'studio-specimen',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === STARTER KITS & MILL OPERATIONS ===
  '/assets/images/fence_6bay_flush_true_1798761361702.jpg': {
    src: '/assets/images/fence_6bay_flush_true_1798761361702.jpg',
    productId: 'kit-fence-6',
    viewAngle: 'Front Linear Run',
    masterReference: 'STARTER_KIT_SPECS.fence-6 (6 × SO cassettes bolted flush on concrete curb)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/dossier_deck_veranda_kit_1798671679841.jpg': {
    src: '/assets/images/dossier_deck_veranda_kit_1798671679841.jpg',
    productId: 'kit-deck-veranda',
    viewAngle: 'Hillside Deck Three-Quarter',
    masterReference: 'STARTER_KIT_SPECS.deck-veranda (8 × FL + 4 × LV windbreak cassettes)',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/guide_hillside_two_person_carry_1798596588087.jpg': {
    src: '/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    productId: 'mill-operations',
    viewAngle: 'Two-Person Carry Assembly',
    masterReference: 'CHASSIS_SPEC ≤115 lb manual carry + curb bolt-up workflow',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/mill_cassette_craft_1798809427511.jpg': {
    src: '/assets/images/mill_cassette_craft_1798809427511.jpg',
    productId: 'mill-operations',
    viewAngle: 'Mill 01 QC Inspection Bench',
    masterReference: 'Mill 01 0.502" CNC dado tolerance + stainless M12 bolts + corrugated zinc staging',
    assetKind: 'cad-visualization',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },

  // === 26 AUTHORITATIVE ORTHOGRAPHIC CAD SCHEMATICS ===
  '/assets/images/verified/one-piece-front.svg': {
    src: '/assets/images/verified/one-piece-front.svg',
    productId: 'one-piece',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["one-piece"]',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/one-piece-side.svg': {
    src: '/assets/images/verified/one-piece-side.svg',
    productId: 'one-piece',
    viewAngle: 'Orthographic Side CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["one-piece"] (3.5 in depth)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/one-piece-plan.svg': {
    src: '/assets/images/verified/one-piece-plan.svg',
    productId: 'one-piece',
    viewAngle: 'Orthographic Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["one-piece"] (50×3.5 in)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/front-front.svg': {
    src: '/assets/images/verified/front-front.svg',
    productId: 'front',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.front.walls.front',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/front-side.svg': {
    src: '/assets/images/verified/front-side.svg',
    productId: 'front',
    viewAngle: 'Orthographic Canopy Section CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.front (open 50" canopy, zero rear wall)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/front-plan.svg': {
    src: '/assets/images/verified/front-plan.svg',
    productId: 'front',
    viewAngle: 'Orthographic Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.front (5×0 linear run)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/mini-front.svg': {
    src: '/assets/images/verified/mini-front.svg',
    productId: 'mini',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.mini.walls.front',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/mini-side.svg': {
    src: '/assets/images/verified/mini-side.svg',
    productId: 'mini',
    viewAngle: 'Orthographic East Side CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.mini.walls.right',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/mini-rear.svg': {
    src: '/assets/images/verified/mini-rear.svg',
    productId: 'mini',
    viewAngle: 'Orthographic North Rear CAD 180°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.mini.walls.rear',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/mini-left.svg': {
    src: '/assets/images/verified/mini-left.svg',
    productId: 'mini',
    viewAngle: 'Orthographic West Side CAD 270°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.mini.walls.left',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/mini-plan.svg': {
    src: '/assets/images/verified/mini-plan.svg',
    productId: 'mini',
    viewAngle: 'Orthographic Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.mini (4×3 grid)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/hall-front.svg': {
    src: '/assets/images/verified/hall-front.svg',
    productId: 'hall',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.hall.walls.front',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/hall-side.svg': {
    src: '/assets/images/verified/hall-side.svg',
    productId: 'hall',
    viewAngle: 'Orthographic East Side CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.hall.walls.right',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/hall-rear.svg': {
    src: '/assets/images/verified/hall-rear.svg',
    productId: 'hall',
    viewAngle: 'Orthographic North Rear CAD 180°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.hall.walls.rear [SO,SV,SV,SO,LV,SO]',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/hall-left.svg': {
    src: '/assets/images/verified/hall-left.svg',
    productId: 'hall',
    viewAngle: 'Orthographic West Side CAD 270°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.hall.walls.left',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/hall-plan.svg': {
    src: '/assets/images/verified/hall-plan.svg',
    productId: 'hall',
    viewAngle: 'Orthographic Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.hall (6×4 grid)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/base-front.svg': {
    src: '/assets/images/verified/base-front.svg',
    productId: 'base',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.base.walls.front',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/base-side.svg': {
    src: '/assets/images/verified/base-side.svg',
    productId: 'base',
    viewAngle: 'Orthographic East Side CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.base.walls.right',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/base-rear.svg': {
    src: '/assets/images/verified/base-rear.svg',
    productId: 'base',
    viewAngle: 'Orthographic North Rear CAD 180°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.base.walls.rear',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/base-left.svg': {
    src: '/assets/images/verified/base-left.svg',
    productId: 'base',
    viewAngle: 'Orthographic West Side CAD 270°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.base.walls.left [SO,LV,GL,SO,LV,SO]',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/base-plan.svg': {
    src: '/assets/images/verified/base-plan.svg',
    productId: 'base',
    viewAngle: 'Orthographic Site & Bay Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS.base + DETACHED_GARAGE_SPEC',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/square-40-front.svg': {
    src: '/assets/images/verified/square-40-front.svg',
    productId: 'square-40',
    viewAngle: 'Orthographic Front CAD 0°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["square-40"].walls.front',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/square-40-side.svg': {
    src: '/assets/images/verified/square-40-side.svg',
    productId: 'square-40',
    viewAngle: 'Orthographic East Side CAD 90°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["square-40"].walls.right',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/square-40-rear.svg': {
    src: '/assets/images/verified/square-40-rear.svg',
    productId: 'square-40',
    viewAngle: 'Orthographic North Rear CAD 180°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["square-40"].walls.rear [SO,SO,LV,SV,DR,SV,SO,SO]',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/square-40-left.svg': {
    src: '/assets/images/verified/square-40-left.svg',
    productId: 'square-40',
    viewAngle: 'Orthographic West Side CAD 270°',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["square-40"].walls.left',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
  '/assets/images/verified/square-40-plan.svg': {
    src: '/assets/images/verified/square-40-plan.svg',
    productId: 'square-40',
    viewAngle: 'Orthographic Plan CAD',
    masterReference: 'scripts/generateVerifiedSchematics.ts <- HOUSE_PRESETS["square-40"] (8×9 grid)',
    assetKind: 'cad-orthographic',
    approvalStatus: 'VERIFIED',
    auditVersion: '2027-01-01-cad-lock-v2',
  },
});

export function getAssetMasterRecord(src: string): ImageMasterRecord | undefined {
  return IMAGE_MASTER_REGISTRY[src];
}
