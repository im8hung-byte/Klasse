/**
 * Formal Builder Return Directive, 10-Picture Architect Visual Guide,
 * 10 Real Website Design Benchmarks, and 3D Orbital Fidelity Specification.
 * Pure, framework-agnostic data & export helpers (unit-tested).
 */

import { SiteSettings } from './siteSettings';

export type PlateCategory = 'all' | 'exterior' | 'hardware' | 'interior-mill';
export type WebsiteBenchmarkCategory = 'all' | 'modular-systems' | 'architecture-craft' | 'digital-experience';

export interface ArchitectGuidePlate {
  id: string;
  plateNumber: string;
  title: string;
  category: Exclude<PlateCategory, 'all'>;
  imageSrc: string;
  imageAlt: string;
  dimensionLock: string;
  nonNegotiableRule: string;
  lightingAtmosphere: string;
  rejectionCriteria: string;
}

export interface WebsiteDesignBenchmark {
  id: string;
  rank: number;
  name: string;
  url: string;
  domain: string;
  category: Exclude<WebsiteBenchmarkCategory, 'all'>;
  specialty: string;
  whatToBorrow: string;
  jacksHillAdaptation: string;
}

export interface BuilderReturnGate {
  code: string;
  title: string;
  requirement: string;
}

export const BUILDER_RETURN_DIRECTIVE = {
  subject: 'Formal Return of Website Delivery — Quality Remediation & Strict Cassette Fidelity Directive',
  salutation: 'To the Commissioned Web Builder & Lead Architect,',
  openingStatement:
    'We are formally returning the previous website delivery for full visual, architectural, and interactive remediation. The prior build fell materially short of the promised flagship standard—relying on dark low-contrast framing that obscured the Kingston Blue Mountain setting, off-proportion cassette sketches, generic icons, and flat 3D materials that did not honor the physical engineering of our 50-inch timber cassette system.',
  mandateStatement:
    'Resubmission requires 100% photographic accuracy, sunlit alabaster/travertine editorial restraint, and zero deviation from the timber cassette construction in any view, drawing, photo, or 3D viewport—under no circumstances may cassette proportions, dado joinery, concealed edge bolting, level clerestory bands, or the mono-slope zinc roof be altered for visual convenience.',
  gates: [
    {
      code: 'GATE-01',
      title: 'Zero Cassette Geometry Deviation',
      requirement:
        'Every lower bay strictly maintains 50 × 98 × 3.5 in (Live) / 50 × 90 × 3.5 in (Locked Timber) portrait geometry with 1/2" structural plywood recessed into a 0.502" inner 2×4 dado groove and zero exterior face bolts.',
    },
    {
      code: 'GATE-02',
      title: 'Strictly Level Clerestory & Mono-Slope Zinc Roof',
      requirement:
        'Upper clerestory modules remain strictly horizontal 50 × 26 × 3.5 in rectangles stacked flush over lower stiles—never sloped or tapered wall tops. Corrugated galvanized zinc roof cassettes sit cleanly above a level timber frieze with a 2% rear fall to the gutter.',
    },
    {
      code: 'GATE-03',
      title: '100% Photorealistic Studio & Site Imagery',
      requirement:
        'Eliminate sketches, distorted black casement windows, and dark muddy renders. Every cassette specimen must sit on honed travertine in soft daylight; every exterior must frame the sweeping Kingston and Blue Mountain vista.',
    },
    {
      code: 'GATE-04',
      title: '3D Orbital House & Factory Digital Twin Parity',
      requirement:
        'The interactive 3D Orbital Viewer and Mill Twin must use calibrated procedural PBR materials (oiled cedar plywood, kiln-dried 2×4 framing, corrugated galvanized zinc, board-formed concrete, crushed Kingston limestone gravel, and tropical hillside meadow), curving multi-frond palms, and rolling Blue Mountain ridges.',
    },
    {
      code: 'GATE-05',
      title: 'Sunlit Architectural Navigation & Role Separation',
      requirement:
        'Deliver effortless public customer navigation (Overview, Cassettes, 3D Studio, Design Brief, Journal, Track Order) cleanly separated from protected Staff & Mill Operations with automated first-login setup.',
    },
    {
      code: 'GATE-06',
      title: 'Honest Request-Only Commercial Ledger',
      requirement:
        'Maintain transparent JMD ex-yard totals, rule-enforced 50-inch grid-lock swapping, and explicit exclusions for site grading, hillside haulage, concrete slab/piers, and 15% GCT.',
    },
  ] as BuilderReturnGate[],
} as const;

export const ARCHITECT_TEN_PLATES: ArchitectGuidePlate[] = [
  {
    id: 'plate-01',
    plateNumber: '01 / 10',
    title: 'Base 40-ft Single-Story Compound & Detached Garage — Kingston Panorama',
    category: 'exterior',
    imageSrc: '/src/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    imageAlt:
      'Plate 01: Direct front elevation of the strictly single-story 9×7 bay modular timber-cassette house on a low concrete curb with 9 exact front bays including a flush solid oiled-cedar entry door, 9 strictly level 50×26 inch clerestories beneath exposed 2×6 rafters, and corrugated zinc roof overlooking Kingston Harbour',
    dimensionLock: 'Single-Story · 9 × 7 Bays · 50×90" Lower (98" Live) + Level 50×26" Upper · 15 ft Detached Garage',
    nonNegotiableRule:
      'Strictly single-story on a low concrete slab curb: 9 uniform lower bays (3 SO, 3 GL, 3 LV) aligned 1-to-1 beneath 9 strictly level rectangular 50×26" clerestories, exposed 2×6 rafters, mono-slope zinc roof, and a detached wood-built 2-car steel-post garage 15 ft away across lush lawn overlooking Kingston Harbour.',
    lightingAtmosphere:
      'Crisp golden morning light, warm honey oiled cedar grain, lush green Jamaican lawn, arching palms, and sweeping Kingston Harbour & Blue Mountain ridges.',
    rejectionCriteria:
      'Reject immediately if wall tops are sloped/tapered, if a second-story or stilt elevation appears, or if Kingston Harbour and the lush yard are lost.',
  },
  {
    id: 'plate-02',
    plateNumber: '02 / 10',
    title: 'Solid Wall Cassette (SO) — Honed Travertine Specimen',
    category: 'hardware',
    imageSrc: '/src/assets/images/cassette_solid_50x98_1798588423955.jpg',
    imageAlt:
      'Plate 02: Solid wall modular timber cassette SO 50x98x3.5 inches standing upright on a honed travertine plinth',
    dimensionLock: '50 × 98 × 3.5 in · 96 lbs · J$24,355 Ex-Yard',
    nonNegotiableRule:
      '1/2" structural oiled cedar-plywood recessed cleanly into a 0.502" dado groove milled around kiln-dried 2×4 perimeter stiles. Zero visible exterior face screws or bolts.',
    lightingAtmosphere:
      'Sunlit alabaster gallery wall, honed pale travertine stone plinth, gentle directional morning shadow revealing frame depth.',
    rejectionCriteria:
      'Reject if exterior face nails/screws appear, if aspect ratio turns squat/square, or if plywood sits proud of the 2×4 frame.',
  },
  {
    id: 'plate-03',
    plateNumber: '03 / 10',
    title: 'Unobstructed Glazed Wall (GL) — Single-Pane Chassis Parity',
    category: 'hardware',
    imageSrc: '/src/assets/images/cassette_gl_clear_50x98_1798671705484.jpg',
    imageAlt:
      'Plate 03: Production-accurate 50x98x3.5 inch Glazed Wall GL cassette with a single unobstructed full-height tempered glass pane in a kiln-dried 2x4 cedar frame on a honed travertine plinth',
    dimensionLock: '50 × 98 × 3.5 in Identical Chassis · Unobstructed Single Pane',
    nonNegotiableRule:
      'GL, DR, LV, and SO share the exact external 50 × 98 × 3.5 in kiln-dried 2×4 timber perimeter chassis with zero interior window cross-mullions so any bay can be unbolted and swapped decades later with a 19mm box wrench.',
    lightingAtmosphere:
      'Museum-grade studio daylight across a honed travertine plinth, crisp unobstructed single-pane clarity, natural oiled cedar tones.',
    rejectionCriteria:
      'Reject 4-pane window grids, bulky black residential vinyl/awning windows, mismatched frame heights, or non-modular door trim.',
  },
  {
    id: 'plate-04',
    plateNumber: '04 / 10',
    title: 'Upper Clerestory (UP) — Strictly Level 50×26" Band',
    category: 'hardware',
    imageSrc: '/src/assets/images/cassette_upper_50x26_v2_1798759001755.jpg',
    imageAlt:
      'Plate 04: Short horizontal upper clerestory oiled-cedar timber cassette UP 50x26x3.5 inches with square butt-jointed 2x4 stiles and ultra-slim dark-bronze anodized glazing channel on honed travertine plinth',
    dimensionLock: '50 × 26 × 3.5 in · 38 lbs · J$11,717 Ex-Yard',
    nonNegotiableRule:
      'Always a crisp horizontal rectangle stacking level across every 50-inch lower stile to establish an unbroken daylight ribbon and passive heat-stack exhaust datum.',
    lightingAtmosphere:
      'Clean architectural studio daylight showing the horizontal landscape ratio (nearly 2:1 width-to-height) on honed travertine.',
    rejectionCriteria:
      'Reject angled/trapezoidal raked clerestory panels or tall vertical proportions.',
  },
  {
    id: 'plate-05',
    plateNumber: '05 / 10',
    title: 'Floor Plywood Deck (FL) & Corrugated Zinc Roof (RF)',
    category: 'hardware',
    imageSrc: '/src/assets/images/cassette_rf_zinc_50x98_true_1798760608147.jpg',
    imageAlt:
      'Plate 05: Elongated 50×98×3.5 inch corrugated galvanized zinc roof cassette layered over 2×4 timber framing with concealed clip lap and zero exposed face screws on travertine plinth',
    dimensionLock: '50 × 98 × 3.5 in · FL J$24,355 · RF J$20,853 Ex-Yard',
    nonNegotiableRule:
      'Horizontal 26-gauge corrugated galvanized zinc roof cassettes with two-groove weather lap rest flat atop the timber frieze (2% rear slope to 6" rear gutter); FL floor cassettes use 3/4" structural CDX plywood over precision 2×4 joist ribs on a 50"×49" mid-span pier grid.',
    lightingAtmosphere:
      'Soft overhead daylight accentuating sinusoidal zinc spangle highlights and clean timber subframe joinery.',
    rejectionCriteria:
      'Reject standing-seam luxury roofs, shingled gables, or roof planes that cut into lower wall cassettes.',
  },
  {
    id: 'plate-06',
    plateNumber: '06 / 10',
    title: '0.502" CNC Dado Groove & Twin-Stile M12 × 100mm Edge Bolt',
    category: 'hardware',
    imageSrc: 'cad://twin-stile-joinery',
    imageAlt:
      'Plate 06: True-scale CAD horizontal plan section of two abutting 1.5x3.5 inch oiled cedar cassette stiles (3.0 inches combined) with 1/2-inch structural plywood captured in front 0.502 inch CNC dado grooves separated by 1.25 inches of solid timber from a horizontal M12 x 100mm HDG through-bolt clamping strictly inside the rear interior cavity',
    dimensionLock: '0.502" ±0.015" Front Dado · M12 × 100mm HDG Rear-Cavity Bolt · 28 Nm Torque',
    nonNegotiableRule:
      'Adjacent 1.5"×3.5" cassette stiles (3.0" / 76mm combined seam) clamp horizontally strictly inside the rear interior cavity—completely behind the 0.502" plywood dado plane—using 4 concealed M12 × 100mm hot-dip galvanized hex through-bolts, 36mm washers, and hex nuts per vertical seam.',
    lightingAtmosphere:
      'Honest carpentry monograph workbench lighting showing crisp end-grain twin stiles, seated 1/2" plywood dadoes, and brushed galvanized hardware completely separated from the exterior face.',
    rejectionCriteria:
      'Reject bolts passing through or obstructing the plywood dado groove, oversized 140mm bolts, exterior face screws, or external steel gusset brackets.',
  },
  {
    id: 'plate-07',
    plateNumber: '07 / 10',
    title: 'Living Hall Interior — True 50" Bays Framing Kingston Harbour',
    category: 'interior-mill',
    imageSrc: '/src/assets/images/compound_base_interior_solid_dr_1798763376741.jpg',
    imageAlt:
      'Plate 07: Sunlit interior living hall matching the 9-bay Base layout (3 LV · GL · flush solid cedar DR · GL · 3 SO) beneath level 50×26 inch clerestories wrapping cleanly around the corner, exposed 2×6 rafters, and corrugated galvanized zinc underside',
    dimensionLock: '50" Continuous Vertical Stiles · Exposed 2×6 Rafters · Corrugated Zinc Underside',
    nonNegotiableRule:
      'Interior walls honestly express uniform 50-inch flush recessed plywood cassettes (never exposed 16" wall studs) and continuous vertical 2×4 stiles every 50 inches supporting 1-to-1 level clerestories and exposed 2×6 rafters framing Kingston Harbour.',
    lightingAtmosphere:
      'Calm sunlit daylight flooding through unobstructed 50-inch GL glass and level UP clerestories onto honed concrete flooring.',
    rejectionCriteria:
      'Reject wide multi-bay gaps missing vertical 50-inch stiles, exposed 16-inch stud framing, painted drywall, or dropped ceilings.',
  },
  {
    id: 'plate-08',
    plateNumber: '08 / 10',
    title: 'Two-Person Hillside Track Carry & Bolt-Up Scale',
    category: 'exterior',
    imageSrc: '/src/assets/images/guide_hillside_two_person_carry_1798596588087.jpg',
    imageAlt:
      'Plate 08: Two Jamaican builders carrying a single 50x98x3.5 inch oiled-cedar plywood cassette up a narrow St. Andrew hillside track toward a concrete curb and limestone gravel pad',
    dimensionLock: '≤ 115 lbs per Cassette · Zero Crane · Steep St. Andrew Tracks',
    nonNegotiableRule:
      'Every module is weight-capped and sized specifically so two craftspeople can walk an entire house up steep mountain footpaths directly onto a stepped concrete block curb bedded in crushed Kingston limestone.',
    lightingAtmosphere:
      'Authentic morning documentary light on lush Jamaican hillside trails with limestone marl and distant blue ridges.',
    rejectionCriteria:
      'Reject cranes, flatbed haulers on flat suburban lawns, or oversized panels impossible for two people to carry.',
  },
  {
    id: 'plate-09',
    plateNumber: '09 / 10',
    title: 'Blue-Hour Single-Story Compound & Kingston Harbour Lights',
    category: 'exterior',
    imageSrc: '/src/assets/images/compound_base_dusk_sw_v2_1798759008206.jpg',
    imageAlt:
      'Plate 09: Strictly single-story 9-bay Jack’s Hill modular timber-cassette house glowing warmly at blue-hour dusk with 9 strictly level 50x26 inch clerestories directly beneath exposed 2x6 rafters overlooking Kingston Harbour lights',
    dimensionLock: 'Single-Story 9-Bay Lantern · 15 ft Detached Garage · Kingston Harbour',
    nonNegotiableRule:
      'At dusk, warm interior light turns the strictly aligned 1-to-1 horizontal 50×26" clerestory band into a serene single-story lantern alongside the softly lit detached 2-car garage overlooking Kingston Harbour.',
    lightingAtmosphere:
      'Polestar/Rivian dusk lighting preset: deep twilight Kingston sky balanced against warm 2700K interior timber glow and glittering harbour lights.',
    rejectionCriteria:
      'Reject tapered end-wall windows, misaligned clerestories, two-story elevations, or lost Kingston views.',
  },
  {
    id: 'plate-10',
    plateNumber: '10 / 10',
    title: 'Modular Timber Studio — Mill 01 Precision Prefab Floor',
    category: 'interior-mill',
    imageSrc: '/src/assets/images/guide_bucht_werke_mill_floor_1798596588283.jpg',
    imageAlt:
      'Plate 10: Sunlit Modular Timber Studio Mill 01 floor showing CNC 0.502 inch dado routing, stacked 2x4 cassette frames, corrugated zinc roof packs, and palms beyond open bay doors',
    dimensionLock: '±0.015 in CNC Tolerance · 4-Bay Kingston Production Flow',
    nonNegotiableRule:
      'The Factory Digital Twin and mill photography must portray an orderly, sunlit precision workshop routing 0.502" dado grooves, boring concealed M12 pockets, and staging bundled zinc roof packs.',
    lightingAtmosphere:
      'Bright clerestory daylight over honed concrete workshop floor, warm raw cedar stacks, open bay doors framing Blue Mountain palms.',
    rejectionCriteria:
      'Reject dark cyberpunk factory renders, cluttered generic warehouses, or steel-beam fabrication imagery.',
  },
];

export const TEN_WEBSITE_EXAMPLES: WebsiteDesignBenchmark[] = [
  {
    id: 'web-01',
    rank: 1,
    name: 'Apple Studio Display',
    url: 'https://www.apple.com/studio-display/',
    domain: 'apple.com/studio-display',
    category: 'digital-experience',
    specialty: 'Sunlit editorial product photography & spec precision',
    whatToBorrow:
      'Alabaster light-mode canvases, disciplined display typography, crisp hardware spec schedules, and zero visual clutter around hero imagery.',
    jacksHillAdaptation:
      'Frame the sunlit Kingston Blue Mountain vista and honed travertine cassette plates on serene #FBFBF9 alabaster surfaces with razor-sharp JMD specifications.',
  },
  {
    id: 'web-02',
    rank: 2,
    name: 'USM Modular Furniture',
    url: 'https://www.usm.com/',
    domain: 'usm.com',
    category: 'modular-systems',
    specialty: 'Grid-locked interactive 3D configurator & strict joinery rules',
    whatToBorrow:
      'Rule-enforced 3D module swapping that teaches customers the structural joint logic directly through interaction while updating live pricing.',
    jacksHillAdaptation:
      'Lock every bay resize and click-to-swap action strictly to the 50×98" and 50×26" cassette matrix, blocking invalid spans and protecting the final ingress door.',
  },
  {
    id: 'web-03',
    rank: 3,
    name: 'Koto Design',
    url: 'https://kotodesign.co.uk/',
    domain: 'kotodesign.co.uk',
    category: 'architecture-craft',
    specialty: 'Prefabricated timber modular cabins & warm editorial pacing',
    whatToBorrow:
      'Organic breathing room, unhurried architectural photography paired directly with floor-plan clarity, proving modular prefabrication feels deeply human.',
    jacksHillAdaptation:
      'Showcase oiled cedar, hillside palms, and warm living halls alongside clean architectural footprints so modular cassettes read as heirloom tropical architecture.',
  },
  {
    id: 'web-04',
    rank: 4,
    name: 'Vipp Shelter',
    url: 'https://vipp.com/en/hotel/vipp-shelter',
    domain: 'vipp.com',
    category: 'architecture-craft',
    specialty: 'Prefabricated architectural shelter elevated to industrial object',
    whatToBorrow:
      'Full-bleed architectural framing and confident single-object focus that treats a prefabricated living module with the craft of a Swiss instrument.',
    jacksHillAdaptation:
      'Elevate the 50-inch timber cassette from a construction panel into precision-milled architectural hardware worthy of honed travertine presentation.',
  },
  {
    id: 'web-05',
    rank: 5,
    name: 'MUJI House',
    url: 'https://www.muji.net/ie/',
    domain: 'muji.net/ie',
    category: 'modular-systems',
    specialty: 'Radical architectural clarity & honest material inventories',
    whatToBorrow:
      'Size-first product cards, calm anti-hype prose, and upfront commercial honesty about exact measurements, materials, and scope boundaries.',
    jacksHillAdaptation:
      'Lead every cassette card with exact 50 × 98 × 3.5 in dimensions and weight, paired with transparent JMD ex-yard totals and explicit site/haulage/tax exclusions.',
  },
  {
    id: 'web-06',
    rank: 6,
    name: 'Teenage Engineering',
    url: 'https://teenage.engineering/',
    domain: 'teenage.engineering',
    category: 'modular-systems',
    specialty: 'Tactile hardware module codes & industrial transparency',
    whatToBorrow:
      'Crisp 2-letter hardware pads, monospaced technical callouts, and playful-yet-exact engineering transparency without skeuomorphic decoration.',
    jacksHillAdaptation:
      'Map SO, GL, DR, UP, FL, RF, LV, and SV onto an instant-add hardware matrix bar that feels like selecting calibrated studio modules.',
  },
  {
    id: 'web-07',
    rank: 7,
    name: 'Vitra',
    url: 'https://www.vitra.com/',
    domain: 'vitra.com',
    category: 'architecture-craft',
    specialty: 'Archival architectural catalog & editorial monograph blend',
    whatToBorrow:
      'Seamless bridge between deep design-history monographs, typology filtering, and downloadable technical specifications for architects.',
    jacksHillAdaptation:
      'Unite the Jack’s Hill cloth-bound monograph, 0.502" dado technical papers, and clickable requisition catalog inside one cohesive architectural system.',
  },
  {
    id: 'web-08',
    rank: 8,
    name: 'Polestar Studio',
    url: 'https://www.polestar.com/',
    domain: 'polestar.com',
    category: 'digital-experience',
    specialty: 'Instant studio lighting states & pre-baked PBR configurator',
    whatToBorrow:
      'Smooth camera presets, crisp exterior/interior daylight-to-dusk lighting toggles, and pre-baked material depth that stays instant on any laptop.',
    jacksHillAdaptation:
      'Bake ambient occlusion into cedar dado seams and corrugated zinc valleys while offering instant Morning, Midday, Golden, Dusk, and Cutaway 3D views.',
  },
  {
    id: 'web-09',
    rank: 9,
    name: 'Herzog & de Meuron',
    url: 'https://www.herzogdemeuron.com/',
    domain: 'herzogdemeuron.com',
    category: 'architecture-craft',
    specialty: 'Numbered architectural project archive & elevation/section dossiers',
    whatToBorrow:
      'Disciplined numbered project index filtering, clean Plate / Elevation / Section switchers, and structured technical dossier downloads.',
    jacksHillAdaptation:
      'Organize Base, Hall, Mini, Front, Privacy Fence Kit, and Veranda Deck Kit as numbered architectural dossiers with instant elevation/section tabs.',
  },
  {
    id: 'web-10',
    rank: 10,
    name: 'Linear',
    url: 'https://linear.app/',
    domain: 'linear.app',
    category: 'digital-experience',
    specialty: 'Zero-lag operational density & keyboard-driven staff workflows',
    whatToBorrow:
      'Crisp single-line status badges, low-noise inspector panels, and instant keyboard shortcuts that make complex production queues effortless.',
    jacksHillAdaptation:
      'Power the protected Modular Timber Studio Mill Console (Gantt, CNC dado telemetry, stock alerts, and dispatch queue) with instant 1–5, C, and N keyboard controls.',
  },
];

export const ORBITAL_FIDELITY_SPEC = [
  {
    material: 'Oiled Cedar Plywood & 2×4 Structural Framing',
    spec: '512px procedural rotary cathedral grain, micro-pore bump map, and pre-baked 0.502" perimeter dado AO recess shadows with zero face bolts.',
  },
  {
    material: '26-Ga Corrugated Galvanized Zinc Roof',
    spec: 'Sinusoidal 18-wave metallic bump/roughness maps with darkened corrugation valleys, exposed 2×6 rafters, and rear 6" half-round galvanized gutter + downpipe.',
  },
  {
    material: 'Board-Formed Concrete Curb & Limestone Gravel',
    spec: 'Horizontal architectural formwork lift striations, tie-cone relief, and multi-tone crushed Kingston limestone aggregate pad draining cleanly away from timber sills.',
  },
  {
    material: 'Tropical Hillside Meadow, Curving Palms & Blue Mountains',
    spec: 'Vertex-blended lush Jamaican hillside terrain, curved-trunk 11-frond instanced tropical palms, sculpted multi-blade fern rosettes, layered misty Blue Mountain ridges, and sunlit Kingston Harbour coastal horizon.',
  },
  {
    material: 'Modular Timber Studio 3D Factory Digital Twin',
    spec: 'Honed concrete workshop floor with RoomEnvironment IBL reflections, 4-bay CNC dado routing gantry, concealed M12 boring jigs, zinc roof bundles, and sunlit clerestory sky glazing.',
  },
] as const;

export function filterArchitectPlates(category: PlateCategory): ArchitectGuidePlate[] {
  if (category === 'all') return ARCHITECT_TEN_PLATES;
  return ARCHITECT_TEN_PLATES.filter((p) => p.category === category);
}

export function filterWebsiteExamples(
  category: WebsiteBenchmarkCategory,
): WebsiteDesignBenchmark[] {
  if (category === 'all') return TEN_WEBSITE_EXAMPLES;
  return TEN_WEBSITE_EXAMPLES.filter((site) => site.category === category);
}

export function generateBuilderReturnBriefText(settings: SiteSettings): string {
  const lines: string[] = [
    '========================================================================',
    `${settings.brandName.toUpperCase()} — FORMAL BUILDER RETURN & ARCHITECT DESIGN BRIEF`,
    [settings.studioName, settings.locationLabel, settings.editionLabel].filter(Boolean).join(' · '),
    '========================================================================',
    '',
    `SUBJECT: ${BUILDER_RETURN_DIRECTIVE.subject}`,
    '',
    BUILDER_RETURN_DIRECTIVE.salutation,
    '',
    BUILDER_RETURN_DIRECTIVE.openingStatement,
    '',
    'NON-NEGOTIABLE CASSETTE FIDELITY MANDATE:',
    BUILDER_RETURN_DIRECTIVE.mandateStatement,
    '',
    '--- BINDING QA ACCEPTANCE GATES FOR RESUBMISSION ---',
    ...BUILDER_RETURN_DIRECTIVE.gates.map(
      (g) => `${g.code} | ${g.title}\n  ${g.requirement}`,
    ),
    '',
    '--- 10-PICTURE ARCHITECTURAL VISUAL GUIDE ---',
    ...ARCHITECT_TEN_PLATES.map(
      (p) =>
        `PLATE ${p.plateNumber} — ${p.title}\n` +
        `  Dimension Lock: ${p.dimensionLock}\n` +
        `  Non-Negotiable Rule: ${p.nonNegotiableRule}\n` +
        `  Lighting & Atmosphere: ${p.lightingAtmosphere}\n` +
        `  Rejection Criteria: ${p.rejectionCriteria}`,
    ),
    '',
    '--- 10 REAL WEBSITE DESIGN BENCHMARKS ---',
    ...TEN_WEBSITE_EXAMPLES.map(
      (w) =>
        `${String(w.rank).padStart(2, '0')}. ${w.name} (${w.url})\n` +
        `  Specialty: ${w.specialty}\n` +
        `  What to Borrow: ${w.whatToBorrow}\n` +
        `  Jack's Hill Adaptation: ${w.jacksHillAdaptation}`,
    ),
    '',
    '--- 3D ORBITAL HOUSE & FACTORY DIGITAL TWIN PBR PARITY ---',
    ...ORBITAL_FIDELITY_SPEC.map((s) => `* ${s.material}: ${s.spec}`),
    '',
    `Contact / Stewardship: ${settings.contactEmail} · ${settings.millName}${settings.locationLabel ? ` (${settings.locationLabel})` : ''}`,
  ];
  return lines.join('\n');
}
