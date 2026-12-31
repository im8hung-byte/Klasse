/**
 * Centralized photorealistic architectural & travertine-plinth studio media registry.
 * Every single image strictly enforces Jack's Hill / Bucht Werke rules:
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
    src: '/src/assets/images/compound_interceptor_sw_hero_1798689226635.jpg',
    alt: 'Wide pulled-back photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house on a low concrete slab curb in a lush green tropical yard overlooking Kingston city, Kingston Harbour, and the Blue Mountains, with a detached open wood-built 2-car steel-post garage on crushed limestone gravel 15 feet to the left housing an unmarked gloss black slick-top Ford Police Interceptor Utility with clear glass, a Portimao Blue BMW G80 M3 Competition sedan with clear glass, and two off-road trail bikes',
    caption: 'Base Single-Story Compound (9×7 Bays) · Detached 2-car steel-post wood garage 15 ft away on gravel with slick-top Ford Interceptor, G80 M3 & 2 bikes overlooking Kingston.',
    dimensions: '9 × 7 Bays · 37.5 ft span · 15 ft detached garage',
  },
  interiorVista: {
    src: '/src/assets/images/compound_interior_50in_kingston_1798687302467.jpg',
    alt: 'Interior living hall of the single-story Jack’s Hill modular timber-cassette house built strictly from uniform 50-inch recessed oiled-cedar plywood and unobstructed 50×90 inch clear glass cassettes separated by continuous vertical 2×4 stiles below 1-to-1 level 50×26 inch clerestories and exposed 2×6 rafters, framing the lush green yard, Kingston city, Kingston Harbour, and the Blue Mountains',
    caption: 'Living Hall Vista · True 50-inch flush plywood & clear glass cassettes framing the lush yard, Kingston Harbour & Blue Mountains.',
    dimensions: '50" Interior Bay Rhythm · Zero Face Bolts',
  },
  miniVeranda: {
    src: '/src/assets/images/preset_mini_4x3_kingston_ridge_1798692919415.jpg',
    alt: 'Direct front architectural photograph of the strictly single-story 4-bay Jack’s Hill Mini modular timber-cassette pavilion studio (GL · DR · GL · LV) seated on a crisp concrete veranda curb overlooking Kingston city, turquoise Kingston Harbour, and the Blue Mountains under 1-to-1 level 50×26 inch clerestories, exposed 2×6 rafters, and a corrugated galvanized zinc roof',
    caption: 'Mini 4×3 Pavilion · 4 uniform 50" bays (GL · DR · GL · LV), 1:1 level clerestories, concrete veranda curb & Kingston Harbour vista.',
    dimensions: '4 × 3 Bays · 16.7 ft span · Level 50×26" Clerestories',
  },
  cutawayLiving: {
    src: '/src/assets/images/compound_interceptor_rear_9bay.jpg',
    alt: 'Direct rear elevation of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house (SO · SO · SV · SV · DR · SV · SV · SO · SO) on a lush green tropical lawn showing the mono-slope zinc roof, 9 uniform rear bays with level 50×26 inch clerestories, concrete curb, and detached open wood-built 2-car steel-post garage on crushed limestone gravel overlooking Kingston Harbour',
    caption: 'Base 9-Bay Rear Elevation · Exact 9 modular bays (SO·SO·SV·SV·DR·SV·SV·SO·SO), level clerestories, zinc roof & detached 2-car garage.',
    dimensions: '9 × 50" Bays · 37.5 ft span · Level Clerestories',
  },
  construction: {
    src: '/src/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    alt: 'Two Jamaican builders carrying a single 50×98×3.5 inch oiled-cedar solid modular timber cassette along a sunlit hillside path toward three standing 50-inch cassettes bolted edge-to-edge along a low concrete perimeter curb',
    caption: 'Stage 01 — Hillside Carry & Curb Bolt-Up · Two-person 50-inch cassette carry onto the low concrete slab curb with zero crane.',
    dimensions: 'Continuous 2×4 Load Path · Zero Crane',
  },
  movingIn: {
    src: '/src/assets/images/compound_interceptor_front_s_1798689261624.jpg',
    alt: 'Wide pulled-back direct front elevation of the completed single-story 9-bay Jack’s Hill modular timber-cassette house on a low concrete curb across a lush green lawn with Kingston city, Kingston Harbour, and Blue Mountains behind, and the detached open wood-built 2-car steel-post garage 15 feet to the left on crushed gravel housing an unmarked gloss black slick-top Ford Police Interceptor Utility, Portimao Blue BMW G80 M3 Competition sedan (both with clear glass), and two off-road trail bikes',
    caption: 'Stage 02 — Completed Compound · Exact 9-bay single-story facade (3 SO · GL · DR · GL · 3 LV) + detached 2-car garage 15 ft away overlooking Kingston.',
    dimensions: '9 × 50" Elevation Rhythm · 1:1 Level Clerestory',
  },
  livingDusk: {
    src: '/src/assets/images/compound_interceptor_dusk_sw_1798689268945.jpg',
    alt: 'Wide pulled-back blue-hour twilight photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house glowing warmly on a low concrete curb across a lush green lawn, with the detached lit open wood-built 2-car steel-post garage 15 feet to the left on crushed limestone gravel housing a clear-glass gloss black slick-top Ford Police Interceptor Utility, clear-glass Portimao Blue BMW G80 M3 Competition, and two trail bikes against glittering Kingston city lights and Kingston Harbour',
    caption: 'Stage 03 — Blue Hour Over Kingston · Single-story 9-bay lantern & lit detached 2-car gravel garage overlooking Kingston Harbour lights.',
    dimensions: 'Passive Stack Cooling · Kingston Harbour Dusk',
  },
  singleCassetteScale: {
    src: '/src/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    alt: 'Two builders carrying a single standalone 50×98×3.5 inch oiled-cedar modular timber cassette along a sunlit Jamaican hillside ridge path',
    caption: 'One 50-Inch Module · Sized to walk up narrow St. Andrew hillside paths with two people.',
    dimensions: '50 × 98 × 3.5 in · 96–115 lbs',
  },
  frontPavilion: {
    src: '/src/assets/images/dossier_front_5bay_pavilion_1798671677349.jpg',
    alt: 'Five-bay linear Jack’s Hill Front veranda pavilion on a sunlit St. Andrew hillside ridge showing alternating solid cedar ply, horizontal louver, clear glass, and flush cedar inset door cassettes under a strictly level 1-to-1 clerestory and mono-slope corrugated zinc roof',
    caption: 'Front 5-Bay Run (20.8 ft Linear Frontage) · Alternating SO, LV, GL & DR cassettes under a mono-slope zinc canopy.',
    dimensions: '5 × 1 Bays · 20.8 ft span · 10 wall pieces',
  },
  hallPavilion: {
    src: '/src/assets/images/dossier_hall_glazed_pavilion_1798671679787.jpg',
    alt: 'Seven-bay wide single-story Jack’s Hill Hall Pavilion perched on a Blue Mountain limestone ridge with unobstructed 50-inch clear glass bays framing Kingston Harbour, flanked by solid oiled cedar and horizontal louver bays under 1-to-1 level clerestories, exposed 2×6 rafters, and a mono-slope corrugated zinc roof',
    caption: 'Hall Pavilion (7×4 Bays · 29.2 × 16.7 ft) · Panoramic glazed coastal flank framing Kingston Harbour.',
    dimensions: '7 × 4 Bays · 29.2 × 16.7 ft · 29 wall pieces',
  },
  square40Pavilion: {
    src: '/src/assets/images/preset_square40_pavilion_1798671708142.jpg',
    alt: 'Symmetrical single-story 40×40 foot 9×9 bay Jack’s Hill modular timber-cassette pavilion on a terraced Jamaican limestone ridge photographed from a three-quarter corner showing corrugated zinc roof, exposed 2×6 rafters, strictly level 1-to-1 clerestory, and alternating solid, louver, and glazed bays',
    caption: '40×40 Square Pavilion (9×9 Bays) · Symmetrical hillside plan with exposed rafters and strictly level 1:1 clerestory.',
    dimensions: '9 × 9 Bays · 40 × 40 ft curb · 36 wall pieces',
  },
  fenceRepurpose: {
    src: '/src/assets/images/dossier_fence_repurpose_kit_1798671679311.jpg',
    alt: 'Six production-grade 50×98 inch solid oiled-cedar modular timber cassettes bolted edge-to-edge as a linear hillside privacy screen along a concrete block curb and limestone gravel terrace in St. Andrew, Jamaica',
    caption: 'Starter Privacy Fence Kit (6 × SO Cassettes) · Zero-waste boundary screen that unbolts into future house walls.',
    dimensions: '6 × 1 Bays · 25 ft linear run · 6 pieces',
  },
  deckRepurpose: {
    src: '/src/assets/images/dossier_deck_veranda_kit_1798671679841.jpg',
    alt: 'Modular 50×98 inch timber floor cassette veranda platform on hillside concrete piers bordered by four full-height horizontal oiled-cedar louver windbreak cassettes overlooking the Blue Mountains and Kingston coast',
    caption: 'Veranda Deck Kit (8 × FL + 4 × LV) · Hillside pier platform with breathable cedar louver windbreak.',
    dimensions: '4 × 2 Bays · 16.7 × 8.3 ft · 12 pieces',
  },
  joineryMacro: {
    src: '/src/assets/images/edge_bolt_twin_stile_joinery_1798720108328.jpg',
    alt: 'Studio carpentry cross-section macro showing two abutting 1.5x3.5 inch kiln-dried oiled cedar cassette stiles (3.0 inches combined) with 1/2-inch structural plywood captured in front 0.502 inch CNC dado grooves and one horizontal M12 x 100mm hot-dip galvanized through-bolt with 36mm washers and hex nut clamping both stiles strictly inside the rear interior cavity behind the plywood plane',
    caption: 'Twin 2×4 Stile Seam (3.0" / 76mm) · 0.502" front CNC dadoes + rear-cavity M12 × 100mm HDG through-bolt with zero exterior face fasteners.',
    dimensions: '0.502" Dado · M12 × 100mm HDG Bolt (76mm Twin Stile)',
  },
  cassetteStudioTrio: {
    src: '/src/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Production-accurate 50×98×3.5 inch Glazed Wall (GL) modular timber cassette with one unobstructed full-height crystal-clear tempered glass pane inside a kiln-dried 2×4 cedar chassis on a honed travertine plinth',
    caption: 'Unobstructed 50×98×3.5" GL Chassis · Identical perimeter footprint across GL, DR, LV, and SO for 100% swappable bays.',
    dimensions: '50 × 98 × 3.5 in · 100% Swappable Bays',
  },
  kingstonWorkshop: {
    src: '/src/assets/images/guide_bucht_werke_mill_floor_1798596588283.jpg',
    alt: 'Sunlit Bucht Werke Kingston Mill floor showing precision CNC dado routing of 2×4 cedar stiles, stacked timber cassettes on steel-and-oak benches, corrugated zinc roof packs, and open bay doors framing curving palms and Blue Mountain ridges',
    caption: 'Bucht Werke Kingston Mill 02 · Precision 0.502" CNC dado routing, jig assembly & zinc roof staging.',
    dimensions: 'Kingston Mill 02 · ±0.015 in CNC Tolerance',
  },
} as const;

export const CASSETTE_STUDIO_PHOTOS: Record<PieceCode, MediaAsset> = {
  SO: {
    src: '/src/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Solid wall modular timber cassette (50×98×3.5 in) in natural 2×4 perimeter frame with recessed flush plywood face and zero face bolts on honed travertine plinth',
    caption: 'Tall 50×98×3.5" portrait cassette: 1/2" structural plywood recessed into a 0.502" inner 2×4 dado groove with zero face fasteners.',
    dimensions: '50 × 98 × 3.5 in',
  },
  GL: {
    src: '/src/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Glazed wall modular timber cassette (50×98×3.5 in) with one unobstructed full-height crystal-clear tempered architectural glass pane framed cleanly in kiln-dried oiled cedar 2×4 stiles on honed travertine plinth',
    caption: 'Tall 50×98×3.5" daylight bay: single unobstructed 10mm tempered glass pane sealed flush inside the kiln-dried 2×4 timber chassis.',
    dimensions: '50 × 98 × 3.5 in',
  },
  DR: {
    src: '/src/assets/images/cassette_dr_50x98_studio.jpg',
    alt: 'Modular timber entry door cassette (50×98×3.5 in) with flush oiled-cedar solid wood leaf, three brushed stainless hinges, and minimalist stainless lever in 2×4 frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" pre-hung entry cassette: flush oiled-cedar leaf, 3 stainless butt hinges, and matte mortise lever ready to bolt into any bay.',
    dimensions: '50 × 98 × 3.5 in',
  },
  UP: {
    src: '/src/assets/images/cassette_upper_50x26_1798588424519.jpg',
    alt: 'Short horizontal upper clerestory timber cassette (50×26×3.5 in) with clear architectural glass in natural 2×4 frame on honed travertine plinth',
    caption: 'Low horizontal 50×26×3.5" clerestory module: stacks strictly level over any lower bay for continuous daylight and heat-stack exhaust.',
    dimensions: '50 × 26 × 3.5 in',
  },
  FL: {
    src: '/src/assets/images/cassette_floor_ply_50x98_1798588426275.jpg',
    alt: 'Flat structural plywood floor cassette (50×98×3.5 in) showing 3/4-inch structural plywood decking over open 2×4 timber joist bays on honed travertine plinth',
    caption: 'Flat 50×98×3.5" structural floor cassette: 3/4" structural CDX plywood top deck over precision 2×4 joist ribs supported on a 50"×49" pier/beam grid.',
    dimensions: '50 × 98 × 3.5 in',
  },
  RF: {
    src: '/src/assets/images/cassette_roof_floor_plinth_1798587275212.jpg',
    alt: 'Corrugated galvanized zinc roof cassette (50×98×3.5 in) layered over 2×4 timber framing with two-groove weather lap on honed travertine plinth',
    caption: 'Flat 50×98×3.5" mono-slope roof cassette: 26-gauge corrugated galvanized zinc with two-groove side lap draining cleanly to a rear gutter.',
    dimensions: '50 × 98 × 3.5 in',
  },
  LV: {
    src: '/src/assets/images/cassette_lv_50x98_studio.jpg',
    alt: 'Horizontal oiled-cedar louver ventilation cassette (50×98×3.5 in) with precision angled cedar slats inside a 2×4 perimeter frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" trade-wind louver cassette: fixed angled cedar slats with stainless insect mesh for rain-shedding cross ventilation.',
    dimensions: '50 × 98 × 3.5 in',
  },
  SV: {
    src: '/src/assets/images/cassette_sv_service_50x98_1798670715414.jpg',
    alt: 'Service utility wall cassette (50×98×3.5 in) with unfastened interior birch service hatch revealing color-coded red and blue PEX plumbing risers, galvanized EMT conduit, and stainless junction box inside the 2×4 cedar frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" service utility cassette: removable birch chase hatch for concealed PEX plumbing manifolds and EMT electrical risers.',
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
 * Wide, pulled-back 360° clockwise architectural orbit around the strictly SINGLE-STORY
 * Jack's Hill 9-bay modular timber-cassette house + DETACHED wood-built 2-car steel-post
 * garage 15 ft away on crushed limestone gravel + lush green tropical yard + Kingston &
 * Kingston Harbour panorama.
 */
export const REALITY_ORBIT_FRAMES: RealityOrbitFrame[] = [
  {
    id: 'hero-0',
    angleDeg: 0,
    shortLabel: 'Hero 3/4',
    compass: 'SW · 0°',
    title: 'Wide 3/4 Compound, Single-Story House & Detached Garage',
    subtitle: '3 SO · GL · DR · GL · 3 LV (50×90") · slick-top Ford Interceptor, G80 M3 & 2 bikes · Kingston',
    src: '/src/assets/images/compound_interceptor_sw_hero_1798689226635.jpg',
    alt: 'Wide pulled-back front-left three-quarter photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house on a low concrete curb in a lush green tropical yard overlooking Kingston city, Kingston Harbour, and the Blue Mountains, with a detached open wood-built 2-car steel-post garage 15 feet to the left on crushed limestone gravel housing an unmarked gloss black slick-top Ford Police Interceptor Utility with clear glass, a Portimao Blue BMW G80 M3 Competition sedan with clear glass, and two off-road trail bikes',
    frontBayPins: { startX: 54.0, endX: 91.5, startY: 62.5, endY: 53.5 },
  },
  {
    id: 'front-90',
    angleDeg: 90,
    shortLabel: 'Front',
    compass: 'S · 90°',
    title: 'Direct Front Elevation & 15-ft Detached Gravel Garage',
    subtitle: '9 uniform 50×90" bays + 9 level 50×26" uppers · slick-top Ford Interceptor, G80 M3 & 2 bikes',
    src: '/src/assets/images/compound_interceptor_front_s_1798689261624.jpg',
    alt: 'Wide pulled-back direct front elevation of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house on a low concrete curb across a lush green tropical lawn overlooking Kingston Harbour and the Blue Mountains, with the detached open wood-built 2-car steel-post garage 15 feet to the left on crushed limestone gravel housing an unmarked gloss black slick-top Ford Police Interceptor Utility with clear glass, a Portimao Blue BMW G80 M3 Competition sedan with clear glass, and two off-road trail bikes together on the right',
    frontBayPins: { startX: 43.4, endX: 91.5, startY: 68.5, endY: 68.5 },
  },
  {
    id: 'rear-180',
    angleDeg: 180,
    shortLabel: 'Rear',
    compass: 'N · 180°',
    title: 'Rear 9-Bay Elevation (SO·SO·SV·SV·DR·SV·SV·SO·SO)',
    subtitle: '9 exact 50" rear bays · level clerestories · center cedar door · detached garage & Kingston Harbour',
    src: '/src/assets/images/compound_interceptor_rear_9bay.jpg',
    alt: 'Direct rear elevation of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house (SO · SO · SV · SV · DR · SV · SV · SO · SO) on a lush green tropical lawn showing 9 uniform 50-inch bays with matching level 50×26 inch clerestories, corrugated zinc roof, concrete curb plinth, and detached 2-car steel-post garage on the right overlooking Kingston Harbour and the Blue Mountains',
  },
  {
    id: 'aerial-270',
    angleDeg: 270,
    shortLabel: 'Aerial NW',
    compass: 'NW · 270°',
    title: 'Elevated Rear-Left Ridge, Zinc Roof & Kingston Bay',
    subtitle: 'Mono-slope zinc roof · 4 level end clerestories · open gravel garage & slick-top Interceptor roof',
    src: '/src/assets/images/compound_interceptor_aerial_nw_1798689268076.jpg',
    alt: 'Wide elevated rear-left three-quarter photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house showing the mono-slope corrugated zinc roof, continuous 6-inch rear gutter, strictly level rectangular end clerestories, lush green lawn, detached open wood-built 2-car steel-post garage 15 feet away on crushed limestone gravel showing the smooth slick roof of the gloss black Ford Police Interceptor Utility, Portimao Blue BMW G80 M3 Competition quad exhausts, and two trail bikes overlooking Kingston city and Kingston Harbour',
  },
];

export const REALITY_SPECIAL_VIEWS = {
  aerial: {
    id: 'aerial',
    shortLabel: 'Aerial NW',
    title: 'Elevated Rear-Left Ridge, Zinc Roof & Kingston Bay',
    subtitle: 'Mono-slope zinc roof · 4 level end clerestories · open gravel garage & slick-top Interceptor roof',
    src: '/src/assets/images/compound_interceptor_aerial_nw_1798689268076.jpg',
    alt: 'Wide elevated rear-left overview of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house and detached open wood-built 2-car steel-post garage 15 feet away on crushed gravel with gloss black slick-top Ford Police Interceptor Utility, Portimao Blue BMW G80 M3 Competition, and two trail bikes overlooking Kingston city and Kingston Harbour',
  },
  inside: {
    id: 'inside',
    shortLabel: 'Inside Hall',
    title: 'Interior 50" Cassette Living Hall',
    subtitle: 'True 50" flush cedar ply & glass cassettes · exposed 2×6 rafters · Kingston Harbour vista',
    src: HOUSE_MEDIA.interiorVista.src,
    alt: HOUSE_MEDIA.interiorVista.alt,
  },
  cutaway: {
    id: 'cutaway',
    shortLabel: '50" Section',
    title: 'True 50-Inch Structural Bay Section',
    subtitle: 'Continuous vertical 2×4 stiles · 1:1 level 50×26" clerestory · zero exposed wall studs',
    src: HOUSE_MEDIA.interiorVista.src,
    alt: HOUSE_MEDIA.interiorVista.alt,
  },
  dusk: {
    id: 'dusk',
    shortLabel: 'Blue Hour',
    title: 'Blue Hour Compound & Kingston City Lights',
    subtitle: 'Glowing single-story 9-bay house · lit open gravel garage · slick-top Ford Interceptor & G80 M3',
    src: '/src/assets/images/compound_interceptor_dusk_sw_1798689268945.jpg',
    alt: 'Wide pulled-back blue-hour twilight photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house glowing warmly across a lush lawn with its detached lit open wood-built 2-car steel-post garage 15 feet to the left on crushed limestone gravel housing a clear-glass gloss black slick-top Ford Police Interceptor Utility, clear-glass Portimao Blue BMW G80 M3 Competition, and two trail bikes against twinkling Kingston city and Kingston Harbour lights',
  },
} as const;
