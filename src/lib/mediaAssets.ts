/**
 * Centralized photorealistic architectural & travertine-plinth studio media registry.
 * Every single image strictly enforces Jack's Hill / Modular Timber Studio rules:
 *  - Strictly SINGLE-STORY modular timber-cassette house on low concrete curb (never 2-story)
 *  - Strictly uniform 50×90" (or 50×98" Live) lower cassettes with zero exterior face bolts
 *  - Strictly level, strictly rectangular 50×26" upper clerestory cassettes aligned 1-to-1
 *    vertically over every lower bay stile (zero tapered/sloped side windows, zero double-wide spans)
 *  - Exposed 2×6 rafters and mono-slope corrugated galvanized zinc roof draining to a 6" rear gutter
 *  - Detached wood-built 2-car steel-post garage on crushed limestone gravel positioned 15 ft
 *    from the single-story house across the lush tropical yard overlooking Kingston & Kingston Harbour
 */

import { PieceCode, PresetId } from './cassetteMath';

export interface MediaAsset {
  src: string;
  alt: string;
  caption: string;
  dimensions: string;
}

export const HOUSE_MEDIA = {
  baseFlagship: {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: 'Front elevation architectural photograph of Residence 9×6 (96 cassettes) showing 9 front bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated zinc roof, and detached 2-car garage 15 ft to the left overlooking Kingston Harbour',
    caption: 'Residence 9×6 (96 cassettes) · 9-bay front facade (3 SO · GL · DR · GL · 3 LV) & detached 2-car garage.',
    dimensions: '9 × 6 Bays · 37.5 × 25.0 ft · 96 cassettes',
  },
  interiorVista: {
    src: '/assets/images/base_interior_9bay_verified.jpg',
    alt: 'Interior living hall of Residence 9×6 looking straight south toward Kingston Harbour showing exact 9-bay interior sequence (3 LV · GL · solid cedar DR · GL · 3 SO), 9 level 50×26 inch clerestories, exposed 2×6 rafters, and corrugated galvanized zinc roof underside',
    caption: 'Residence 9×6 Living Hall · 9 interior bays (3 LV · GL · DR · GL · 3 SO), level clerestories & exposed 2×6 rafters.',
    dimensions: '9 × 50" Interior Rhythm · 938 sq ft',
  },
  miniVeranda: {
    src: '/assets/images/mini_4x3_fixed_1798809428163.jpg',
    alt: 'Direct front elevation architectural photograph of Studio 4×3 (36 cassettes) showing 4 front bays (GL · solid cedar DR · GL · LV), 4 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated zinc roof, and concrete veranda plinth overlooking Kingston Harbour',
    caption: 'Studio 4×3 (36 cassettes) · 4 front bays (GL · DR · GL · LV), 4 level clerestories & concrete veranda plinth.',
    dimensions: '4 × 3 Bays · 16.7 × 12.5 ft · 36 cassettes',
  },
  miniDiagonal: {
    src: '/assets/images/studio_4x3_se_diagonal_verified.jpg',
    alt: 'Southeast 45-degree diagonal architectural photograph of Studio 4×3 showing 4 front bays (GL · solid cedar DR · GL · LV) meeting 3 side bays (SO · LV · SO), 4 level 50×26 inch front clerestories, exposed 2×6 rafters, corrugated zinc roof, and concrete veranda plinth overlooking Kingston Harbour',
    caption: 'Studio 4×3 · SE 45° Diagonal showing exact 4 front × 3 side modular bay rhythm overlooking Kingston Harbour.',
    dimensions: '4 × 3 Bays · 16.7 × 12.5 ft · 36 cassettes',
  },
  miniDusk: {
    src: '/assets/images/studio_4x3_dusk_verified.jpg',
    alt: 'Blue-hour twilight architectural photograph of Studio 4×3 showing 4 front bays (GL · solid cedar DR · GL · LV) and 4 warm glowing level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour lights',
    caption: 'Studio 4×3 · Blue Hour Twilight front elevation glowing warmly above Kingston Harbour.',
    dimensions: '4 × 3 Bays · Twilight 18:45 · 36 cassettes',
  },
  cutawayLiving: {
    src: '/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    alt: 'Direct north rear elevation of Residence 9×6 showing 9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO), 9 level 50×26 inch clerestories, 6-inch half-round galvanized gutter, corrugated zinc mono-slope roof, and Blue Mountain ridges behind',
    caption: 'Residence 9×6 Rear Elevation · 9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) & 6" half-round gutter.',
    dimensions: '9 × 50" Rear Span · 37.5 ft',
  },
  construction: {
    src: '/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    alt: 'Two Jamaican builders carrying a single 50×98×3.5 inch oiled-cedar solid modular timber cassette along a sunlit hillside path toward three standing 50-inch cassettes bolted edge-to-edge along a low concrete perimeter curb',
    caption: 'Stage 01 — Hillside Carry & Curb Bolt-Up · Two-person 50-inch cassette carry onto the low concrete slab curb with zero crane.',
    dimensions: 'Continuous 2×4 Load Path · Zero Crane',
  },
  movingIn: {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: 'Wide pulled-back direct front elevation of Residence 9×6 (96 cassettes) on a low concrete curb across a lush green lawn overlooking Kingston Harbour and the Blue Mountains, showing 9 front bays (3 SO · GL · DR · GL · 3 LV), 9 level clerestories, and detached 2-car garage 15 ft to the left',
    caption: 'Stage 02 — Completed Residence 9×6 · 9-bay front facade (3 SO · GL · DR · GL · 3 LV) + detached 2-car garage 15 ft away.',
    dimensions: '9 × 6 Bays · 37.5 × 25.0 ft · 96 cassettes',
  },
  livingDusk: {
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    alt: 'Blue-hour twilight architectural photograph of Residence 9×6 showing 9 front bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof, and lit detached 2-car garage against Kingston Harbour lights',
    caption: 'Stage 03 — Blue Hour Residence 9×6 · 9-bay front facade (3 SO · GL · DR · GL · 3 LV), glowing clerestories & detached garage.',
    dimensions: 'Passive Stack Cooling · Kingston Harbour Dusk',
  },
  singleCassetteScale: {
    src: '/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Single standalone Module 1×0 solid oiled-cedar timber cassette (50×90×3.5 in) in 2×4 perimeter frame with recessed flush plywood face and zero exterior face bolts on honed travertine plinth',
    caption: 'Module 1×0 (1 cassette) · Standalone 50 × 90 × 3.5 in solid cedar cassette.',
    dimensions: '1 × 0 Bay · 50 × 90 × 3.5 in · 1 cassette',
  },
  frontPavilion: {
    src: '/assets/images/preset_front_5bay_true_1798761356604.jpg',
    alt: 'Direct front elevation architectural photograph of Veranda 5×0 (15 cassettes) showing 5 linear bays (SO · GL · DR · GL · LV) with solid oiled-cedar entry door, 5 level 50×26 inch clerestories, exposed 2×6 rafters, and corrugated zinc roof on a concrete block curb',
    caption: 'Veranda 5×0 (15 cassettes) · 5 linear bays (SO · GL · DR · GL · LV), 5 level clerestories & 5 roof cassettes.',
    dimensions: '5 × 0 Bays · 20.8 × 4.2 ft · 15 cassettes',
  },
  frontDusk: {
    src: '/assets/images/veranda_5x0_dusk_verified.jpg',
    alt: 'Blue-hour twilight architectural photograph of Veranda 5×0 showing 5 linear bays (SO · GL · solid cedar DR · GL · LV) and 5 warm glowing level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour lights',
    caption: 'Veranda 5×0 · Blue Hour Twilight front elevation glowing warmly above Kingston Harbour.',
    dimensions: '5 × 0 Bays · Twilight 18:45 · 15 cassettes',
  },
  hallPavilion: {
    src: '/assets/images/pavilion_6x4_front_verified.jpg',
    alt: 'Direct front elevation architectural photograph of Pavilion 6×4 (58 cassettes) showing 6 front bays (GL · GL · solid cedar DR · GL · LV · SO), 6 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated galvanized zinc mono-slope roof, and concrete plinth overlooking Kingston Harbour',
    caption: 'Pavilion 6×4 (58 cassettes) · 6 front bays (GL · GL · DR · GL · LV · SO), 6 level clerestories & 417 sq ft span.',
    dimensions: '6 × 4 Bays · 25.0 × 16.7 ft · 58 cassettes',
  },
  hallDiagonal: {
    src: '/assets/images/pavilion_6x4_se_diagonal_verified.jpg',
    alt: 'Southeast 45-degree diagonal architectural photograph of Pavilion 6×4 showing 6 front bays (GL · GL · solid cedar DR · GL · LV · SO) meeting 4 side bays (SO · GL · GL · SO), 6 level 50×26 inch front clerestories, exposed 2×6 rafters, corrugated galvanized zinc mono-slope roof, and concrete plinth overlooking Kingston Harbour',
    caption: 'Pavilion 6×4 · SE 45° Diagonal showing 6 front × 4 side bays and exposed 2×6 rafters overlooking Kingston Harbour.',
    dimensions: '6 × 4 Bays · 25.0 × 16.7 ft · 58 cassettes',
  },
  hallRear: {
    src: '/assets/images/pavilion_6x4_rear_verified.jpg',
    alt: 'Direct north rear elevation architectural photograph of Pavilion 6×4 showing 6 rear bays (SO · SV · solid cedar DR · SV · LV · SO), 6 level 50×26 inch clerestories, 6-inch half-round galvanized rear gutter, corrugated zinc mono-slope roof, and Blue Mountain ridges behind',
    caption: 'Pavilion 6×4 · North Rear Elevation (6 rear bays, 6" half-round galvanized gutter & Blue Mountains).',
    dimensions: '6 × 4 Bays · Rear 180° · 58 cassettes',
  },
  hallDusk: {
    src: '/assets/images/pavilion_6x4_dusk_verified.jpg',
    alt: 'Blue-hour twilight architectural photograph of Pavilion 6×4 showing 6 front bays (GL · GL · solid cedar DR · GL · LV · SO) and 6 warm backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour lights',
    caption: 'Pavilion 6×4 · Blue Hour Twilight front elevation glowing above Kingston Harbour.',
    dimensions: '6 × 4 Bays · Twilight 18:45 · 58 cassettes',
  },
  square40Pavilion: {
    src: '/assets/images/estate_8x9_front_verified.jpg',
    alt: 'Direct front elevation architectural photograph of Estate 8×9 (108 cassettes) showing 8 front bays (SO · LV · SO · solid cedar DR · GL · GL · LV · SO), 8 level 50×26 inch clerestories, exposed 2×6 rafters, corrugated galvanized zinc mono-slope roof, and perimeter curb overlooking Kingston Harbour',
    caption: 'Estate 8×9 (108 cassettes) · 8 front bays (SO · LV · SO · DR · GL · GL · LV · SO) × 9 bays deep (1,250 sq ft).',
    dimensions: '8 × 9 Bays · 33.3 × 37.5 ft · 108 cassettes',
  },
  square40Rear: {
    src: '/assets/images/estate_8x9_rear_verified.jpg',
    alt: 'Direct north rear elevation architectural photograph of Estate 8×9 showing 8 rear bays (SO · SO · LV · solid cedar DR · SV · LV · SO · SO), 8 level 50×26 inch clerestories, 6-inch half-round galvanized rear gutter, corrugated zinc mono-slope roof, concrete perimeter curb on gravel, and Blue Mountain ridges behind',
    caption: 'Estate 8×9 · North Rear Elevation (8 rear bays, 6" half-round galvanized gutter & Blue Mountains).',
    dimensions: '8 × 9 Bays · Rear 180° · 108 cassettes',
  },
  square40Dusk: {
    src: '/assets/images/estate_8x9_dusk_verified.jpg',
    alt: 'Blue-hour twilight architectural photograph of Estate 8×9 showing 8 front bays (SO · LV · SO · solid cedar DR · GL · GL · LV · SO) and 8 warm backlit level 50×26 inch clerestories beneath exposed 2×6 rafters and corrugated zinc roof overlooking Kingston Harbour evening lights',
    caption: 'Estate 8×9 · Blue Hour Twilight front elevation with 8 illuminated clerestories above Kingston Harbour.',
    dimensions: '8 × 9 Bays · Twilight 18:45 · 108 cassettes',
  },
  fenceRepurpose: {
    src: '/assets/images/fence_6bay_flush_true_1798761361702.jpg',
    alt: 'Architectural photograph of 6-Bay Privacy Fence Kit showing six 50×90×3.5 inch solid oiled-cedar cassettes (6 × SO) bolted tightly flush edge-to-edge on a concrete block curb bedded in crushed limestone gravel',
    caption: '6-Bay Privacy Fence Kit · 6 × SO cassettes bolted flush edge-to-edge on a concrete block curb.',
    dimensions: '6 × 1 Bays · 25.0 ft linear · 6 cassettes',
  },
  deckRepurpose: {
    src: '/assets/images/dossier_deck_veranda_kit_1798671679841.jpg',
    alt: 'Architectural photograph of Veranda Deck Kit on hillside concrete piers with 8 structural floor cassettes (8 × FL) and 4 cedar louver windbreak bays (4 × LV) overlooking the coast',
    caption: 'Veranda Deck Kit · 8 × FL deck cassettes + 4 × LV windbreak bays.',
    dimensions: '4 × 2 Bays · 16.7 × 8.3 ft · 12 cassettes',
  },
  cassetteStudioTrio: {
    src: '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Production-accurate 50×98×3.5 inch Glazed Wall (GL) modular timber cassette with one unobstructed full-height crystal-clear tempered glass pane inside a kiln-dried 2×4 cedar chassis on a honed travertine plinth',
    caption: 'Unobstructed 50×98×3.5" GL Chassis · Identical perimeter footprint across GL, DR, LV, and SO for 100% swappable bays.',
    dimensions: '50 × 98 × 3.5 in · 100% Swappable Bays',
  },
  kingstonWorkshop: {
    src: '/assets/images/mill_cassette_craft_1798809427511.jpg',
    alt: 'Sunlit Modular Timber Studio Mill 01 inspection bench showcasing precision oiled-cedar solid (SO) and louver (LV) 50×98×3.5 inch timber cassettes, stainless M12 edge bolts, digital caliper, stacked corrugated zinc sheets, and open bay doors framing palms and Blue Mountain ridges',
    caption: 'Modular Timber Studio · Mill 01 — Precision 0.502" CNC dado joinery, stainless M12 edge bolts & corrugated zinc roof staging.',
    dimensions: 'Mill 01 · ±0.015 in CNC Tolerance',
  },
} as const;

export const CASSETTE_STUDIO_PHOTOS: Record<PieceCode, MediaAsset> = {
  SO: {
    src: '/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Solid wall modular timber cassette (50×98×3.5 in) in natural 2×4 perimeter frame with recessed flush plywood face and zero face bolts on honed travertine plinth',
    caption: 'Tall 50×98×3.5" portrait cassette: 1/2" structural plywood recessed into a 0.502" inner 2×4 dado groove with zero face fasteners.',
    dimensions: '50 × 98 × 3.5 in',
  },
  GL: {
    src: '/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Glazed wall modular timber cassette (50×98×3.5 in) with one unobstructed full-height crystal-clear tempered architectural glass pane framed cleanly in kiln-dried oiled cedar 2×4 stiles on honed travertine plinth',
    caption: 'Tall 50×98×3.5" daylight bay: single unobstructed 10mm tempered glass pane sealed flush inside the kiln-dried 2×4 timber chassis.',
    dimensions: '50 × 98 × 3.5 in',
  },
  DR: {
    src: '/assets/images/cassette_dr_50x98_studio.jpg',
    alt: 'Modular timber entry door cassette (50×98×3.5 in) with flush oiled-cedar solid wood leaf, three brushed stainless hinges, and minimalist stainless lever in 2×4 frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" pre-hung entry cassette: flush oiled-cedar leaf, 3 stainless butt hinges, and matte mortise lever ready to bolt into any bay.',
    dimensions: '50 × 98 × 3.5 in',
  },
  UP: {
    src: '/assets/images/cassette_upper_50x26_v2_1798759001755.jpg',
    alt: 'Short horizontal upper clerestory oiled-cedar timber cassette (50×26×3.5 in) with square butt-jointed 2×4 perimeter stiles, ultra-slim dark-bronze anodized 6063-T5 glazing U-channel, and clear tempered glass on honed travertine plinth',
    caption: 'Low horizontal 50×26×3.5" clerestory module: square butt-jointed oiled-cedar 2×4 chassis and slim anodized glazing channel stacking strictly level over any lower bay.',
    dimensions: '50 × 26 × 3.5 in',
  },
  FL: {
    src: '/assets/images/cassette_fl_ply_50x98_true_1798760609605.jpg',
    alt: 'Elongated 50×98×3.5 inch flat structural plywood floor cassette showing continuous 3/4-inch CDX deck over 2×4 timber joist ribs on honed travertine plinth',
    caption: 'Flat 50×98×3.5" structural floor cassette: 3/4" CDX plywood top deck over precision KD treated SYP #2 joist ribs on a 50"×49" pier/beam grid.',
    dimensions: '50 × 98 × 3.5 in',
  },
  RF: {
    src: '/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg',
    alt: 'Elongated 50×98×3.5 inch corrugated galvanized zinc roof cassette layered over 2×4 timber framing with concealed clip weather lap and zero exposed face screws on honed travertine plinth',
    caption: 'Flat 50×98×3.5" mono-slope roof cassette: 26-gauge corrugated galvanized zinc with concealed side-clip lap and zero exposed face screws.',
    dimensions: '50 × 98 × 3.5 in',
  },
  LV: {
    src: '/assets/images/cassette_lv_50x98_studio.jpg',
    alt: 'Horizontal oiled-cedar louver ventilation cassette (50×98×3.5 in) with precision angled cedar slats inside a 2×4 perimeter frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" trade-wind louver cassette: fixed angled oiled cedar slats with stainless insect mesh for rain-shedding cross ventilation.',
    dimensions: '50 × 98 × 3.5 in',
  },
  SV: {
    src: '/assets/images/cassette_sv_service_50x98_true_1798760609693.jpg',
    alt: 'Full-width 50×98×3.5 inch service utility wall cassette with removable flush birch service hatch resting beside it, revealing color-coded PEX-A plumbing risers, brass valves, and EMT conduit on honed travertine plinth',
    caption: 'Tall 50×98×3.5" service utility cassette: removable birch chase hatch for concealed PEX-A plumbing manifolds and EMT electrical risers.',
    dimensions: '50 × 98 × 3.5 in',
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
  front: { label: 'Blue Hour Dusk', asset: HOUSE_MEDIA.frontDusk },
  mini: { label: 'SE 45° Diagonal', asset: HOUSE_MEDIA.miniDiagonal },
  hall: { label: 'SE 45° Diagonal', asset: HOUSE_MEDIA.hallDiagonal },
  base: { label: 'Blue Hour Dusk', asset: HOUSE_MEDIA.livingDusk },
  'square-40': { label: 'Blue Hour Dusk', asset: HOUSE_MEDIA.square40Dusk },
};

export interface VerifiedSchematicSet {
  front: MediaAsset;
  side: MediaAsset;
  plan: MediaAsset;
}

/**
 * Exact-grid orthographic SVG schematics generated directly from computeHouseMetrics()
 * in scripts/generateVerifiedSchematics.ts. Guaranteed 1:1 parity with BOM.
 */
export const VERIFIED_SCHEMATICS: Record<PresetId, VerifiedSchematicSet> = {
  'one-piece': {
    front: {
      src: '/assets/images/verified/one-piece-front.svg',
      alt: 'Verified front elevation schematic of Module 1×0 standalone cassette (50 × 90 × 3.5 in, 1 cassette)',
      caption: 'Front Elevation · Module 1×0 (1 pc)',
      dimensions: '50 × 90 × 3.5 in · 1 pc',
    },
    side: {
      src: '/assets/images/verified/one-piece-side.svg',
      alt: 'Verified side profile schematic showing nominal 3.5 in depth of Module 1×0 standalone cassette',
      caption: 'Side Profile · 3.5 in Nominal Depth',
      dimensions: '3.5 in D × 90 in H · 0 sq ft',
    },
    plan: {
      src: '/assets/images/verified/one-piece-plan.svg',
      alt: 'Verified top plan schematic of Module 1×0 standalone cassette (50 in wide × 3.5 in thick)',
      caption: 'Plan Section · Zero Building Depth',
      dimensions: '50 × 3.5 in · 0 sq ft',
    },
  },
  front: {
    front: {
      src: '/assets/images/verified/front-front.svg',
      alt: 'Verified front elevation schematic of Veranda 5×0 open linear run (15 cassettes)',
      caption: 'Front Elevation · Veranda 5×0 (15 pcs)',
      dimensions: '5×0 Bays · 20.8 ft · 15 pcs',
    },
    side: {
      src: '/assets/images/verified/front-side.svg',
      alt: 'Verified side section schematic of Veranda 5×0 open linear run',
      caption: 'Side Section · 1-Row Roof Depth',
      dimensions: '50 in Roof · 5 Upper + 5 Roof',
    },
    plan: {
      src: '/assets/images/verified/front-plan.svg',
      alt: 'Verified plan schematic of Veranda 5×0 open linear bay run',
      caption: 'Plan Grid · 5×0 Bays (87 sq ft)',
      dimensions: '5×0 Bays · 87 sq ft',
    },
  },
  mini: {
    front: {
      src: '/assets/images/verified/mini-front.svg',
      alt: 'Verified front elevation schematic of Studio 4×3 (36 cassettes)',
      caption: 'Front Elevation · Studio 4×3 (36 pcs)',
      dimensions: '4×3 Bays · 16.7 ft · 36 pcs',
    },
    side: {
      src: '/assets/images/verified/mini-side.svg',
      alt: 'Verified side elevation schematic of Studio 4×3 (3 bays deep, 2 roof rows)',
      caption: 'Side Elevation · 3 Bays Deep',
      dimensions: '12.5 ft D · 2 Roof Rows',
    },
    plan: {
      src: '/assets/images/verified/mini-plan.svg',
      alt: 'Verified plan schematic of Studio 4×3 (208 sq ft)',
      caption: 'Plan Grid · 4×3 Bays (208 sq ft)',
      dimensions: '4×3 Bays · 208 sq ft',
    },
  },
  hall: {
    front: {
      src: '/assets/images/verified/hall-front.svg',
      alt: 'Verified front elevation schematic of Pavilion 6×4 (58 cassettes)',
      caption: 'Front Elevation · Pavilion 6×4 (58 pcs)',
      dimensions: '6×4 Bays · 25.0 ft · 58 pcs',
    },
    side: {
      src: '/assets/images/verified/hall-side.svg',
      alt: 'Verified side elevation schematic of Pavilion 6×4 (4 bays deep, 3 roof rows)',
      caption: 'Side Elevation · 4 Bays Deep',
      dimensions: '16.7 ft D · 3 Roof Rows',
    },
    plan: {
      src: '/assets/images/verified/hall-plan.svg',
      alt: 'Verified plan schematic of Pavilion 6×4 (417 sq ft)',
      caption: 'Plan Grid · 6×4 Bays (417 sq ft)',
      dimensions: '6×4 Bays · 417 sq ft',
    },
  },
  base: {
    front: {
      src: '/assets/images/verified/base-front.svg',
      alt: 'Verified front elevation schematic of Residence 9×6 (96 cassettes)',
      caption: 'Front Elevation · Residence 9×6 (96 pcs)',
      dimensions: '9×6 Bays · 37.5 ft · 96 pcs',
    },
    side: {
      src: '/assets/images/verified/base-side.svg',
      alt: 'Verified side elevation schematic of Residence 9×6 (6 bays deep, 4 roof rows)',
      caption: 'Side Elevation · 6 Bays Deep',
      dimensions: '25.0 ft D · 4 Roof Rows',
    },
    plan: {
      src: '/assets/images/verified/base-plan.svg',
      alt: 'Verified plan schematic of Residence 9×6 (938 sq ft)',
      caption: 'Plan Grid · 9×6 Bays (938 sq ft)',
      dimensions: '9×6 Bays · 938 sq ft',
    },
  },
  'square-40': {
    front: {
      src: '/assets/images/verified/square-40-front.svg',
      alt: 'Verified front elevation schematic of Estate 8×9 (108 cassettes)',
      caption: 'Front Elevation · Estate 8×9 (108 pcs)',
      dimensions: '8×9 Bays · 33.3 ft · 108 pcs',
    },
    side: {
      src: '/assets/images/verified/square-40-side.svg',
      alt: 'Verified side elevation schematic of Estate 8×9 (9 bays deep, 5 roof rows)',
      caption: 'Side Elevation · 9 Bays Deep',
      dimensions: '37.5 ft D · 5 Roof Rows',
    },
    plan: {
      src: '/assets/images/verified/square-40-plan.svg',
      alt: 'Verified plan schematic of Estate 8×9 (1,250 sq ft)',
      caption: 'Plan Grid · 8×9 Bays (1,250 sq ft)',
      dimensions: '8×9 Bays · 1,250 sq ft',
    },
  },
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
  /** Optional normalized horizontal/vertical bounds (0–100% on the source 16:9 image) for interactive front bay pins */
  frontBayPins?: {
    startX: number;
    endX: number;
    startY: number;
    endY: number;
  };
}

/**
 * Wide, pulled-back 360° clockwise architectural orbit around Residence 9×6
 * (9×6 bays, 96 cassettes) + detached 2-car garage 15 ft away overlooking Kingston Harbour.
 */
export const REALITY_ORBIT_FRAMES: RealityOrbitFrame[] = [
  {
    id: 'hero-0',
    angleDeg: 0,
    shortLabel: 'Front 0°',
    compass: 'S · 0°',
    title: 'Residence 9×6 · Direct Front Elevation',
    subtitle: '9 front bays (3 SO · GL · DR · GL · 3 LV) · 9 level 50×26" clerestories · detached 2-car garage',
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    alt: HOUSE_MEDIA.baseFlagship.alt,
    frontBayPins: { startX: 43.4, endX: 91.5, startY: 68.5, endY: 68.5 },
  },
  {
    id: 'front-closeup',
    angleDeg: 10,
    shortLabel: 'Entry Close',
    compass: 'S · 10°',
    title: 'Residence 9×6 · Front Entry Close-Up',
    subtitle: '9 front bays (3 SO · GL · DR · GL · 3 LV) · 50×90" cedar twin-stile joinery & louvers',
    src: '/assets/images/streetview_base_front_closeup_1798806919085.jpg',
    alt: 'Close-up architectural photograph of Residence 9×6 front elevation showing 9 bays (3 SO · GL · solid cedar DR · GL · 3 LV), 9 level clerestories, exposed 2x6 rafters, and parked trail bikes beside the detached carport',
    frontBayPins: { startX: 21.8, endX: 89.2, startY: 67.0, endY: 67.0 },
  },
  {
    id: 'sw-45',
    angleDeg: 45,
    shortLabel: 'SW 45°',
    compass: 'SW · 45°',
    title: 'Residence 9×6 · Southwest Carport Diagonal',
    subtitle: 'Detached 2-car carport, vehicles & 9-bay front facade overlooking Kingston Harbour',
    src: '/assets/images/streetview_base_sw_45_1798806917523.jpg',
    alt: 'Southwest 45-degree diagonal architectural photograph across the detached 2-car carport toward Residence 9×6 (9 front bays: 3 SO · GL · DR · GL · 3 LV) overlooking Kingston Harbour',
  },
  {
    id: 'east-90',
    angleDeg: 90,
    shortLabel: 'East 90°',
    compass: 'E · 90°',
    title: 'Residence 9×6 · Direct East 6-Bay Elevation',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) · 6 level clerestories · mono-slope zinc roof',
    src: '/assets/images/base_east_90_verified.jpg',
    alt: 'Direct east side elevation architectural photograph of Residence 9×6 showing 6 bays (SO · LV · SO · GL · LV · SO), 6 level 50×26 inch clerestories, clean cedar mono-slope fascia, and 6-inch galvanized rear gutter',
  },
  {
    id: 'rear-180',
    angleDeg: 180,
    shortLabel: 'Rear 180°',
    compass: 'N · 180°',
    title: 'Residence 9×6 · Direct North Rear Elevation',
    subtitle: '9 rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) · 6" half-round gutter & Blue Mountains',
    src: '/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    alt: HOUSE_MEDIA.cutawayLiving.alt,
  },
  {
    id: 'ne-225',
    angleDeg: 225,
    shortLabel: 'NE 225°',
    compass: 'NE · 225°',
    title: 'Residence 9×6 · Northeast Three-Quarter',
    subtitle: '6 east bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays under mono-slope zinc roof',
    src: '/assets/images/base_ne_225_verified.jpg',
    alt: 'Northeast diagonal architectural photograph of Residence 9×6 showing 6 east side bays (SO · LV · SO · GL · LV · SO) meeting 9 north rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO) under corrugated galvanized zinc mono-slope roof and 6-inch gutter',
  },
  {
    id: 'aerial-270',
    angleDeg: 315,
    shortLabel: 'NW Aerial',
    compass: 'NW · 315°',
    title: 'Residence 9×6 · Northwest Elevated View',
    subtitle: '9 north rear bays × 6 west side bays (SO · LV · GL · SO · LV · SO) & corrugated zinc roof',
    src: '/assets/images/base_aerial_nw_verified.jpg',
    alt: 'Elevated three-quarter northwest architectural photograph of Residence 9×6 showing corrugated galvanized zinc mono-slope roof, 6-inch rear gutter, 9 north rear bays (SO · SO · SV · SV · DR · SV · SV · SO · SO), 6 west side bays (SO · LV · GL · SO · LV · SO), detached carport, and Blue Mountains',
  },
  {
    id: 'aerial-south',
    angleDeg: 350,
    shortLabel: 'South Drone',
    compass: 'Aerial · S',
    title: 'Residence 9×6 · Elevated South Drone Overview',
    subtitle: 'Full 9×6 roof footprint (36 roof cassettes), 15-ft breezeway & detached 2-car carport',
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'Elevated 35-foot architectural drone photograph of Residence 9×6 (9×6 bays, 96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport overlooking Kingston Harbour',
  },
];

export const REALITY_SPECIAL_VIEWS = {
  aerialSouth: {
    id: 'aerial-south',
    shortLabel: 'South Drone',
    title: 'Residence 9×6 · Elevated South Drone Overview',
    subtitle: '35-ft drone overview of Residence 9×6 (96 cassettes), detached carport & Kingston Harbour',
    src: '/assets/images/streetview_base_aerial_south_1798806926410.jpg',
    alt: 'Elevated 35-foot architectural drone photograph of Residence 9×6 (9×6 bays, 96 cassettes), corrugated galvanized zinc mono-slope roof, 15-foot lawn breezeway, and detached 2-car carport overlooking Kingston Harbour',
  },
  aerial: {
    id: 'aerial',
    shortLabel: 'NW Aerial',
    title: 'Residence 9×6 · Northwest Elevated View',
    subtitle: '9 north rear bays × 6 west bays under mono-slope corrugated galvanized zinc roof',
    src: '/assets/images/base_aerial_nw_verified.jpg',
    alt: 'Elevated three-quarter northwest architectural photograph of Residence 9×6 showing 9 rear bays, 6 west side bays, mono-slope corrugated zinc roof, 6-inch rear gutter, detached carport, and Blue Mountain ridges',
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
