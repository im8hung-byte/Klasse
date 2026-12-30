/**
 * Centralized photorealistic architectural & travertine-plinth studio media registry.
 * Every image strictly matches Jack's Hill / Bucht Werke 50×98" lower cassettes,
 * 50×26" level upper clerestory cassettes, exposed rafters, and mono-slope zinc roof geometry.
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
    src: '/src/assets/images/house_base_flagship_1798588420285.jpg',
    alt: 'Jack’s Hill Base modular timber-cassette residence on stone-terraced concrete piers in the Blue Mountains at golden hour, showing 50×98 inch lower cedar louvers, glazing, solid plywood bays, and strictly level 50×26 inch clerestory row beneath a mono-slope galvanized zinc roof',
    caption: 'Base Residence (9×7 Bays · 40-ft Span) · Alternating cedar louvers, glazing & solid bays beneath a level 50×26" clerestory.',
    dimensions: '9 × 7 Bays · 40 ft span · 38 wall pieces',
  },
  miniVeranda: {
    src: '/src/assets/images/house_mini_veranda_1798588422106.jpg',
    alt: 'Jack’s Hill Mini 20×20 ft modular timber-cassette studio pavilion on a level poured concrete slab curb, showing 50×98 inch flush plywood, clear glass, and inset door cassettes under a 50×26 inch level clerestory and mono-slope zinc roof',
    caption: 'Mini Pavilion (20×20 ft · 14 Wall Pieces) · Flush birch-cedar ply, clear glazing & inset door over poured concrete slab curb.',
    dimensions: '20 × 20 ft · 14 wall pieces',
  },
  cutawayLiving: {
    src: '/src/assets/images/house_cutaway_living_1798588424067.jpg',
    alt: 'Jack’s Hill architectural cutaway photograph of the modular timber-cassette pavilion on hillside concrete piers revealing warm birch-plywood interior kitchen island, dining table, living lounge, horizontal cedar louvers, exposed rafters, and mono-slope zinc roof',
    caption: 'Interior-Exterior Cutaway · Warm birch-plywood living hall, exposed 2×6 rafters & elevated concrete piers.',
    dimensions: 'Elevated Pier & Slab Assembly · Open Interior',
  },
  construction: {
    src: '/src/assets/images/stage_construction_hillside_1798583853757.jpg',
    alt: 'Jack’s Hill modular timber-cassette house during hillside assembly with builders fitting 50-inch wall cassettes and corrugated galvanized zinc roof sheets',
    caption: 'Stage 01 — Hillside Bolt-Up · Two-person cassette carry & concealed M12 edge-bolt erection.',
    dimensions: '2-Person Carry · Zero Crane Required',
  },
  movingIn: {
    src: '/src/assets/images/stage_moving_in_hillside_1798583856846.jpg',
    alt: 'Completed nine-bay wide Jack’s Hill timber-cassette house during move-in on a Jamaican hillside clearing with afternoon light',
    caption: 'Stage 02 — Moving In · Nine-bay oiled-cedar facade open to the hillside gravel apron.',
    dimensions: '9 × 50" Elevation Rhythm · 50 / 25 / 25 Mix',
  },
  livingDusk: {
    src: '/src/assets/images/stage_living_dusk_hillside_1798583858717.jpg',
    alt: 'Lived-in Jack’s Hill modular timber-cassette pavilion glowing warmly at blue-hour dusk through the level 26-inch clerestory ribbon',
    caption: 'Stage 03 — Blue Hour Living · Level 26-inch clerestory ribbon reading as a continuous ridge lantern.',
    dimensions: 'Passive Stack Cooling · Tropical Dusk',
  },
  singleCassetteScale: {
    src: '/src/assets/images/cassette_hillside_scale_1798583865713.jpg',
    alt: 'Single standalone 50-inch Jack’s Hill modular timber cassette staged on a steep Jamaican hillside track demonstrating human carry scale',
    caption: 'One 50-Inch Module · Sized to walk up narrow St. Andrew hillside paths with two people.',
    dimensions: '50 × 98 × 3.5 in · 96–115 lbs',
  },
  kingstonWorkshop: {
    src: '/src/assets/images/founder_workshop_kingston_1798587276383.jpg',
    alt: 'Bucht Werke Kingston Mill 02 sunlit timber workshop showing precision-milled cedar cassettes stacked on assembly benches',
    caption: 'Bucht Werke Kingston Mill 02 · Precision 0.502" dado routing and concealed M12 pocket boring.',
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
    src: '/src/assets/images/cassette_glazed_plinth_1798587275959.jpg',
    alt: 'Glazed wall modular timber cassette (50×98×3.5 in) with full-height tempered architectural glass on honed travertine plinth',
    caption: 'Tall 50×98×3.5" daylight bay: full-height 10mm tempered glass sealed into a slim anodized channel inside the 2×4 timber chassis.',
    dimensions: '50 × 98 × 3.5 in',
  },
  DR: {
    src: '/src/assets/images/cassette_door_louver_plinth_1798587275691.jpg',
    alt: 'Modular timber entry door cassette (50×98×3.5 in) with ventilated cedar louver upper and solid cedar core on honed travertine plinth',
    caption: 'Tall 50×98×3.5" pre-hung entry cassette: inset oiled-cedar leaf, 3 stainless butt hinges, and matte mortise lever ready to bolt into any bay.',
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
    alt: 'Flat structural plywood floor cassette (50×98×3.5 in) showing 1/2-inch plywood decking over open 2×4 timber joist bays on honed travertine plinth',
    caption: 'Flat 50×98×3.5" structural floor cassette: 1/2" CDX plywood top deck over precision 2×4 internal joist ribs for elevated pier builds.',
    dimensions: '50 × 98 × 3.5 in',
  },
  RF: {
    src: '/src/assets/images/cassette_roof_floor_plinth_1798587275212.jpg',
    alt: 'Corrugated galvanized zinc roof cassette (50×98×3.5 in) layered over 2×4 timber framing with two-groove weather lap on honed travertine plinth',
    caption: 'Flat 50×98×3.5" mono-slope roof cassette: 26-gauge corrugated galvanized zinc with two-groove side lap draining cleanly to a rear gutter.',
    dimensions: '50 × 98 × 3.5 in',
  },
  LV: {
    src: '/src/assets/images/cassette_door_louver_plinth_1798587275691.jpg',
    alt: 'Horizontal oiled-cedar louver ventilation cassette (50×98×3.5 in) for passive tropical trade-wind airflow on honed travertine plinth',
    caption: 'Tall 50×98×3.5" trade-wind louver cassette: fixed angled cedar slats with stainless insect mesh for rain-shedding cross ventilation.',
    dimensions: '50 × 98 × 3.5 in',
  },
  SV: {
    src: '/src/assets/images/cassette_solid_50x98_1798588423955.jpg',
    alt: 'Service utility wall cassette (50×98×3.5 in) with removable interior birch access panel for concealed plumbing and electrical conduits on honed travertine plinth',
    caption: 'Tall 50×98×3.5" service cassette: identical flush exterior plywood face with removable interior chase panel for PEX & EMT runs.',
    dimensions: '50 × 98 × 3.5 in',
  },
};

export const PRESET_EXTERIOR_PHOTOS: Record<PresetId, MediaAsset> = {
  'one-piece': HOUSE_MEDIA.singleCassetteScale,
  mini: HOUSE_MEDIA.miniVeranda,
  front: HOUSE_MEDIA.construction,
  hall: HOUSE_MEDIA.cutawayLiving,
  base: HOUSE_MEDIA.baseFlagship,
  'square-40': HOUSE_MEDIA.movingIn,
};
