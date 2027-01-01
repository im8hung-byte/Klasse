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
    src: '/src/assets/images/compound_base_sw_hero_true_1798760611764.jpg',
    alt: 'Angled SW three-quarter photograph of the strictly single-story 9×7 bay modular timber-cassette house on a low concrete curb overlooking Kingston Harbour, showing all 9 front bays (3 SO · GL · DR · GL · 3 LV), receding left flank with louver and solid bays, level 50×26 inch clerestories directly under exposed 2×6 rafters and a sleek 2%-fall corrugated zinc roof, and detached 2-car steel-post garage 15 ft to the left',
    caption: 'Base Single-Story Compound (9×7 Bays) · Angled SW 3/4 view showing 9 front bays, receding left flank, level 50×26" clerestories & detached 2-car garage.',
    dimensions: '9 × 7 Bays · 37.5 × 29.2 ft · 15 ft detached garage',
  },
  interiorVista: {
    src: '/src/assets/images/compound_base_interior_true_1798760613757.jpg',
    alt: 'Interior living hall of the single-story 9-bay modular timber-cassette house looking straight out to Kingston Harbour with 3 horizontal louver bays, clear glass · entry door · clear glass center bays, 3 solid cedar plywood bays, level 50×26 inch clerestories, and exposed 2×6 rafters beneath corrugated galvanized zinc roofing',
    caption: 'Living Hall Vista · Exact 9-bay interior layout (LV·GL·DR·GL·SO), exposed 2×6 rafters & corrugated galvanized zinc underside.',
    dimensions: '50" Interior Bay Rhythm · Zero Face Bolts',
  },
  miniVeranda: {
    src: '/src/assets/images/preset_mini_4x3_kingston_ridge_1798692919415.jpg',
    alt: 'Direct front architectural photograph of the strictly single-story 4-bay Mini modular timber-cassette pavilion studio (GL · DR · GL · LV) seated on a crisp concrete veranda curb overlooking Kingston Harbour under 1-to-1 level 50×26 inch clerestories, exposed 2×6 rafters, and corrugated galvanized zinc roof',
    caption: 'Mini 4×3 Pavilion · 4 uniform 50" bays (GL · DR · GL · LV), 1:1 level clerestories, concrete veranda curb & Kingston Harbour vista.',
    dimensions: '4 × 3 Bays · 16.7 × 12.5 ft · Level 50×26" Clerestories',
  },
  cutawayLiving: {
    src: '/src/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    alt: 'Direct rear north elevation photograph of the strictly single-story 9-bay modular timber-cassette house (SO · SO · SV · SV · DR · SV · SV · SO · SO) with top/bottom louvered SV service vents, solid cedar entry door, level 50×26 inch clerestories, 6-inch half-round galvanized gutter, corrugated zinc mono-slope roof, and Blue Mountain ridges behind (no ocean on north side)',
    caption: 'Base 9-Bay Rear Elevation (North) · Exact bay rhythm (SO·SO·SV·SV·DR·SV·SV·SO·SO) with 6" half-round galvanized gutter & misty Blue Mountain ridges.',
    dimensions: '9 × 50" Bays · 37.5 ft span · North Ridge View',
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
    src: '/src/assets/images/compound_base_dusk_sw_v2_1798759008206.jpg',
    alt: 'Wide pulled-back blue-hour twilight photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house glowing warmly on a low concrete curb across a lush green lawn with 9 strictly level rectangular 50×26 inch upper clerestories sitting directly beneath exposed 2×6 rafters and a sleek corrugated zinc roof, plus the detached lit 2-car steel-post garage 15 feet to the left against glittering Kingston city lights and Kingston Harbour',
    caption: 'Stage 03 — Blue Hour Over Kingston · 9 glowing level 50×26" clerestories under exposed 2×6 rafters & lit detached 2-car garage overlooking Kingston Harbour.',
    dimensions: 'Passive Stack Cooling · Kingston Harbour Dusk',
  },
  singleCassetteScale: {
    src: '/src/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    alt: 'Two builders carrying a single standalone 50×98×3.5 inch oiled-cedar modular timber cassette along a sunlit Jamaican hillside ridge path',
    caption: 'One 50-Inch Module · Sized to walk up narrow St. Andrew hillside paths with two people.',
    dimensions: '50 × 98 × 3.5 in · 96–115 lbs',
  },
  frontPavilion: {
    src: '/src/assets/images/preset_front_5bay_true_1798761356604.jpg',
    alt: 'Direct front elevation photograph of the exact 5-bay linear veranda pavilion (SO · GL · DR · GL · LV) with flush solid oiled-cedar entry door, 5 strictly level 50×26 inch clerestories, exposed 2×6 rafters, and flat mono-slope corrugated zinc roof on a concrete block curb over crushed limestone gravel',
    caption: 'Front 5-Bay Run · Exact bay order (SO · GL · DR · GL · LV), 5 level 50×26" clerestories, exposed 2×6 rafters & mono-slope zinc roof.',
    dimensions: '5 × 1 Bays · 20.8 ft span · Exact Sequence',
  },
  hallPavilion: {
    src: '/src/assets/images/preset_hall_7bay_true_1798761358037.jpg',
    alt: 'Direct front elevation photograph of the exact 7-bay Hall pavilion (GL · GL · DR · GL · GL · LV · SO) with flush solid oiled-cedar door, 7 strictly level 50×26 inch clerestories, exposed 2×6 rafters, and flat mono-slope corrugated zinc roof overlooking Kingston Harbour',
    caption: 'Hall 7×4 Pavilion · Exact front order (GL · GL · DR · GL · GL · LV · SO), 7 level 50×26" clerestories & mono-slope zinc roof overlooking the harbour.',
    dimensions: '7 × 4 Bays · 29.2 × 16.7 ft · Exact Sequence',
  },
  square40Pavilion: {
    src: '/src/assets/images/preset_square40_mono_true_1798761359705.jpg',
    alt: 'Southwest three-quarter photograph of the strictly single-story square modular timber-cassette pavilion with a single flat mono-slope corrugated zinc roof on parallel 2×6 rafters (no hip roof), level 50×26 inch clerestories, and alternating SO, LV, GL, and solid DR bays on a concrete curb over crushed limestone gravel',
    caption: '40×40 Square Pavilion · True single mono-slope zinc roof on parallel 2×6 rafters (zero hipped corners); use Live 3D for exact full 9×9 bay grid.',
    dimensions: '9 × 9 Bays · 37.5 × 37.5 ft · Mono-Slope Study',
  },
  fenceRepurpose: {
    src: '/src/assets/images/fence_6bay_flush_true_1798761361702.jpg',
    alt: 'Sunlit architectural photograph of six 50×98×3.5 inch solid oiled-cedar modular timber cassettes (SO) bolted tightly flush edge-to-edge with zero air gaps and zero face bolts atop a concrete block curb bedded in crushed Kingston limestone gravel',
    caption: 'Starter Privacy Fence Kit · 6 × SO cassettes bolted tightly flush edge-to-edge with hairline twin-stile seams on a concrete block curb.',
    dimensions: '6 × 1 Bays · 25 ft linear run · 6 pieces',
  },
  deckRepurpose: {
    src: '/src/assets/images/dossier_deck_veranda_kit_1798671679841.jpg',
    alt: 'Illustrative modular timber veranda deck platform on hillside concrete piers with four louver windbreak bays overlooking the coast',
    caption: 'Veranda Deck Kit (Concept Plate) · 8 × 50×98" FL + 4 × LV windbreak bays; verify exact plan grid in Live 3D.',
    dimensions: '4 × 2 Bays · 16.7 × 8.3 ft · 12 pieces',
  },
  cassetteStudioTrio: {
    src: '/src/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    alt: 'Production-accurate 50×98×3.5 inch Glazed Wall (GL) modular timber cassette with one unobstructed full-height crystal-clear tempered glass pane inside a kiln-dried 2×4 cedar chassis on a honed travertine plinth',
    caption: 'Unobstructed 50×98×3.5" GL Chassis · Identical perimeter footprint across GL, DR, LV, and SO for 100% swappable bays.',
    dimensions: '50 × 98 × 3.5 in · 100% Swappable Bays',
  },
  kingstonWorkshop: {
    src: '/src/assets/images/guide_bucht_werke_mill_floor_1798596588283.jpg',
    alt: 'Sunlit Modular Timber Studio Mill 01 floor showing precision CNC dado routing of 2×4 cedar stiles, stacked timber cassettes on steel-and-oak benches, corrugated zinc roof packs, and open bay doors framing curving palms and Blue Mountain ridges',
    caption: 'Modular Timber Studio · Mill 01 — Precision 0.502" CNC dado routing, jig assembly & zinc roof staging.',
    dimensions: 'Mill 01 · ±0.015 in CNC Tolerance',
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
    src: '/src/assets/images/cassette_upper_50x26_v2_1798759001755.jpg',
    alt: 'Short horizontal upper clerestory oiled-cedar timber cassette (50×26×3.5 in) with square butt-jointed 2×4 perimeter stiles, ultra-slim dark-bronze anodized 6063-T5 glazing U-channel, and clear tempered glass on honed travertine plinth',
    caption: 'Low horizontal 50×26×3.5" clerestory module: square butt-jointed oiled-cedar 2×4 chassis and slim anodized glazing channel stacking strictly level over any lower bay.',
    dimensions: '50 × 26 × 3.5 in',
  },
  FL: {
    src: '/src/assets/images/cassette_fl_ply_50x98_true_1798760609605.jpg',
    alt: 'Elongated 50×98×3.5 inch flat structural plywood floor cassette showing continuous 3/4-inch CDX deck over 2×4 timber joist ribs on honed travertine plinth',
    caption: 'Flat 50×98×3.5" structural floor cassette: 3/4" CDX plywood top deck over precision KD treated SYP #2 joist ribs on a 50"×49" pier/beam grid.',
    dimensions: '50 × 98 × 3.5 in',
  },
  RF: {
    src: '/src/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg',
    alt: 'Elongated 50×98×3.5 inch corrugated galvanized zinc roof cassette layered over 2×4 timber framing with concealed clip weather lap and zero exposed face screws on honed travertine plinth',
    caption: 'Flat 50×98×3.5" mono-slope roof cassette: 26-gauge corrugated galvanized zinc with concealed side-clip lap and zero exposed face screws.',
    dimensions: '50 × 98 × 3.5 in',
  },
  LV: {
    src: '/src/assets/images/cassette_lv_50x98_studio.jpg',
    alt: 'Horizontal oiled-cedar louver ventilation cassette (50×98×3.5 in) with precision angled cedar slats inside a 2×4 perimeter frame on honed travertine plinth',
    caption: 'Tall 50×98×3.5" trade-wind louver cassette: fixed angled oiled cedar slats with stainless insect mesh for rain-shedding cross ventilation.',
    dimensions: '50 × 98 × 3.5 in',
  },
  SV: {
    src: '/src/assets/images/cassette_sv_service_50x98_true_1798760609693.jpg',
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
    title: 'Angled SW 3/4 Compound Elevation & 15-ft Detached Garage',
    subtitle: '9 front bays (3 SO·GL·DR·GL·3 LV) + receding left flank · level 50×26" clerestories under 2×6 rafters',
    src: '/src/assets/images/compound_base_sw_hero_true_1798760611764.jpg',
    alt: 'Angled SW three-quarter photograph of the strictly single-story 9×7 bay modular timber-cassette house showing 9 front bays and receding left flank with strictly level 50×26 inch clerestories sitting directly beneath exposed 2×6 rafters and a sleek 2%-fall zinc roof, plus detached 2-car garage overlooking Kingston Harbour',
    frontBayPins: { startX: 48.8, endX: 83.6, startY: 67.5, endY: 60.5 },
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
    subtitle: '9 exact 50" rear bays · louvered SV vents · 6" galvanized gutter · misty Blue Mountain ridges',
    src: '/src/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    alt: 'Direct rear north elevation of the strictly single-story 9-bay modular timber-cassette house (SO · SO · SV · SV · DR · SV · SV · SO · SO) with top and bottom louvered SV vents, solid oiled-cedar door, 6-inch half-round galvanized gutter, detached 2-car carport on right, and misty Blue Mountain ridges behind',
  },
  {
    id: 'aerial-270',
    angleDeg: 270,
    shortLabel: 'Aerial NW',
    compass: 'NW · 270°',
    title: 'Elevated Rear-Flank View & Blue Mountain Ridge',
    subtitle: 'Single mono-slope zinc roof draining to 6" rear gutter · misty Blue Mountains behind (no north ocean)',
    src: '/src/assets/images/base_aerial_nw_true_1798761361242.jpg',
    alt: 'Elevated three-quarter rear-flank photograph of the strictly single-story modular timber-cassette house with sleek mono-slope corrugated zinc roof draining to a 6-inch galvanized rear gutter, louvered SV rear bays, flank louver/glass rhythm, detached 2-car carport on gravel, and misty Blue Mountain ridges behind',
  },
];

export const REALITY_SPECIAL_VIEWS = {
  aerial: {
    id: 'aerial',
    shortLabel: 'Aerial NW',
    title: 'Elevated Rear-Flank View, Mono-Slope Roof & Blue Mountains',
    subtitle: 'Level 50×26" clerestories beneath a single 2%-fall corrugated zinc roof draining to the 6" rear gutter',
    src: '/src/assets/images/base_aerial_nw_true_1798761361242.jpg',
    alt: 'Elevated three-quarter rear-flank overview of the strictly single-story modular timber-cassette house with mono-slope corrugated zinc roof, louvered SV rear bays, detached 2-car carport, and misty Blue Mountain ridges',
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
    subtitle: '9 glowing level 50×26" clerestories directly under exposed 2×6 rafters · lit detached gravel garage',
    src: '/src/assets/images/compound_base_dusk_sw_v2_1798759008206.jpg',
    alt: 'Wide pulled-back blue-hour twilight photograph of the strictly single-story 9-bay Jack’s Hill modular timber-cassette house with 9 strictly level 50×26 inch clerestories glowing warmly directly beneath exposed 2×6 rafters and a sleek corrugated zinc roof overlooking Kingston Harbour lights',
  },
} as const;
