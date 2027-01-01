import { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Palette,
  Printer,
  User,
} from 'lucide-react';
import { buildMasterPrompt, SpecSystemId } from '../lib/cassetteMath';
import { HOUSE_MEDIA } from '../lib/mediaAssets';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { TwinStileJoineryDiagram } from './TwinStileJoineryDiagram';

interface BooksAndFounderWorkspaceProps {
  activeSpecSystem: SpecSystemId;
  siteSettings: SiteSettings;
}

interface BookChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  readTime: string;
  openingDropCap: string;
  paragraphs: string[];
  marginNote: string;
  figureCaption: string;
  pullQuote: string;
}

const MONOGRAPH_CHAPTERS: BookChapter[] = [
  {
    id: 'ch-01',
    number: 'Chapter 01',
    title: 'The Privilege of Understanding a House',
    subtitle: 'Why a home should be as legible, serviceable, and repairable as a car.',
    readTime: '6 min read',
    openingDropCap:
      'People already understand a car. They know a fender can be unbolted, a gasket replaced, a pane swapped without demolishing the chassis. Yet the modern house is poured irreversibly into the hillside—concealing every joint behind plaster until rot, moisture, or a storm forces a total rebuild. Jack’s Hill begins from one timber cassette you can carry up a track, inspect with your own hands, and add to over decades.',
    paragraphs: [
      'In St. Andrew and across Jamaica’s steep limestone ridges, crane access is rare and concrete haulage consumes half a modest family’s budget before the first wall stands. When the building unit shrinks to a precision-milled 50-inch timber cassette weighing under 115 pounds, two people can walk an entire pavilion up a garden footpath.',
      'The shop will one day be a business, but the architecture comes first: an open vocabulary of solid plywood, cedar louvers, glazed daylight frames, and inset doors that share a single compression chassis. You own the pieces; you do not bury your equity in unrecoverable formwork.',
    ],
    marginNote:
      'Fig. 1.1 — Standard 50 × 90 × 3½ in oiled cedar cassette stands taller than a craftsperson yet clears narrow ridge tracks with two carriers.',
    figureCaption: 'Plate 01 · Standalone Neueklasse cassette along the Jack’s Hill track.',
    pullQuote:
      '“A house you can know: one timber piece you can carry, repair, unbolt, and pass forward.”',
  },
  {
    id: 'ch-02',
    number: 'Chapter 02',
    title: 'The 50-Inch Module & Continuous Load Paths',
    subtitle: 'Geometry derived from standard 4×8 plywood and kiln-dried 2×4×16 framing sticks.',
    readTime: '5 min read',
    openingDropCap:
      'Every dimension in the Neueklasse system traces back to raw Jamaican yard stock: the 48-inch structural plywood sheet nested inside a 1/2-inch routed perimeter groove within nominal 2×4 lumber yields an exact 50-inch outer bay width. There are no fractional offcuts, no bespoke steel fabrications, and no mystery tolerances.',
    paragraphs: [
      'Nine bays placed edge to edge span 450 inches—37 feet 6 inches—leaving a clean 15-inch drainage margin around a classic 40-foot concrete block curb. Vertical 2×4 stiles stack continuously from the upper clerestory down through the lower wall directly onto the sill plate.',
      'Because every vertical stile aligns across bays and storeys, gravity loads travel straight down timber grain without eccentric transfer beams. If a solid wall bay is later swapped for a door or louver bay, the structural rhythm never breaks.',
    ],
    marginNote:
      'Bay math verification: 9 × 50" = 450" (37.5 ft). 4 × 50" = 200" (16.67 ft) for the Mini studio line.',
    figureCaption: 'Plate 02 · Uniform 50-inch stile alignment across 9-bay elevation.',
    pullQuote:
      '“Discipline in the 50-inch grid turns custom carpentry into repeatable, zero-waste architecture.”',
  },
  {
    id: 'ch-03',
    number: 'Chapter 03',
    title: 'Compression Joinery & Zero Face Bolts',
    subtitle: 'Keeping the plywood face unbroken against tropical rain and UV cycling.',
    readTime: '7 min read',
    openingDropCap:
      'Every exterior screw head is a future water path. In humid hillside climates, capillary moisture climbs exposed shanks, stains oiled cedar, and loosens timber fibers across wet-dry seasons. The Modular Timber Studio cassette eliminates face fasteners entirely by routing a continuous 1/2-inch inner groove along all four frame members.',
    paragraphs: [
      'During mill assembly in Bay 02, the structural plywood web slides cleanly into the routed dado while polyurethane adhesive seals the perimeter shoulder. Adjacent cassettes are drawn tight in Bay 03 using concealed M12 galvanized edge bolts recessed inside internal pocket bores.',
      'From the veranda or garden, the wall reads as uninterrupted oiled cedar framed by shadow-line vertical stiles. Inside, every joint remains inspectable and reversible with a single 19mm box wrench.',
    ],
    marginNote:
      'CNC Bay 02 tolerance: groove depth 0.502 in (±0.015 in); M12 edge-bolt alignment ±0.020 in.',
    figureCaption: 'Plate 03 · Cross-section of concealed side-to-side M12 bolt & inner groove.',
    pullQuote:
      '“The bolt lives inside the timber; the plywood face stays calm and unbroken.”',
  },
  {
    id: 'ch-04',
    number: 'Chapter 04',
    title: 'Level Clerestories & Trade-Wind Ventilation',
    subtitle: 'Why the upper row never tapers and how the roof floats independently.',
    readTime: '5 min read',
    openingDropCap:
      'Nothing complicates modular timber framing faster than angled gable cuts. The moment a wall panel has to be sawed on a diagonal to match a roof pitch, interchangeability dies. In Jack’s Hill, the 50 × 26 × 3½ inch upper clerestory row stays strictly level around the entire perimeter.',
    paragraphs: [
      'Warm indoor air rises naturally toward the high clerestory band while cool hillside trade winds enter through fixed horizontal oiled-cedar louver cassettes (LV) positioned at body height. The result is continuous passive stack cooling without mechanical compressors.',
      'Above the level clerestory sits a clean timber frieze and corrugated galvanized zinc roof cassettes with a two-groove side lap. The roof sheds tropical downpours smoothly into a rear 6-inch half-round galvanized gutter without ever cutting a wall cassette.',
    ],
    marginNote:
      'Recommended tropical wall mix: 50% Solid (SO), 25% Cedar Louvers (LV), 25% Glazing & Doors (GL/DR).',
    figureCaption: 'Plate 04 · Strictly level 26-inch clerestory glowing at blue-hour dusk.',
    pullQuote:
      '“The roof does not cut a wall; every clerestory piece stays rectangular and reusable.”',
  },
  {
    id: 'ch-05',
    number: 'Chapter 05',
    title: 'Residual Equity: Unbolting & Relocating',
    subtitle: 'Starter fence → Mini room → Base family home → Relocated pavilion.',
    readTime: '4 min read',
    openingDropCap:
      'A young builder on a leased or phased hillside lot can begin with a single 50-inch starter run serving as a studio boundary fence. Twelve months later, those exact cassettes unbolt to enclose the rear wall of a 20×20 Mini pavilion—zero demolition, zero landfill.',
    paragraphs: [
      'As family needs grow to a 9×7 Base or 40×40 Square residence, solid bays migrate outward into garden privacy fences while glazed bays slot into the new primary veranda view. Every Jamaican dollar spent on a modular timber cassette remains liquid architectural hardware.',
    ],
    marginNote:
      'Lifecycle reuse rate: 100% of lower wall & upper clerestory cassettes unbolt cleanly for relocation.',
    figureCaption: 'Plate 05 · Four-phase modular lifecycle from 1-bay fence to relocated pavilion.',
    pullQuote:
      '“When your walls bolt together, your house can grow with your life—or move to a new ridge.”',
  },
];

const TECHNICAL_SECTIONS = [
  {
    id: '4.1',
    title: '4.1 System Overview',
    summary:
      'Standardized 50-inch structural timber-cassette chassis fabricated from kiln-dried treated SYP #2 2×4×16 stock and 1/2" cedar-face structural plywood (CDX).',
    specs: [
      ['Primary Module Width', '50.00 in (1,270 mm) center-to-center'],
      ['Lower Wall Height', '90.00 in (Locked Timber) / 98.00 in (Live Spec)'],
      ['Upper Clerestory', '50.00 × 26.00 × 3.50 in (strictly level)'],
      ['Max Unit Weight', '115 lbs (52 kg) — two-person hillside carry'],
    ],
  },
  {
    id: '4.2',
    title: '4.2 Routed 1/2 in Inner Groove',
    summary:
      'Continuous 1/2-inch dado groove CNC-milled along the interior face of all four 2×4 perimeter members, capturing the plywood web in compression without face screws.',
    specs: [
      ['Dado Groove Depth', '0.502 in (±0.015 in CNC tolerance)'],
      ['Dado Width', '0.515 in slip-fit for 1/2" structural ply'],
      ['Perimeter Sealant', 'Structural polyurethane adhesive + elastomeric bead'],
      ['Spindle / Feed', '16,500 RPM · 24.5 m/min (Bay 02 CNC)'],
    ],
  },
  {
    id: '4.3',
    title: '4.3 Internal Edge Bolts (Twin-Stile Rear Cavity)',
    summary:
      'Adjacent 1.5"×3.5" cassette stiles (3.0" / 76.2mm combined) bolt horizontally via M12 × 100mm hot-dip galvanized through-bolts strictly inside the rear interior cavity—completely behind the 0.502" plywood dado plane and invisible from the exterior.',
    specs: [
      ['Fastener Spec', 'M12 × 100mm HDG hex bolt + 2× 36mm timber washers + hex nut'],
      ['Clamping Stack', '76.2mm twin 1.5" stiles + 6mm washers + 10.8mm nut + 7mm thread'],
      ['Axis Offset', 'Centered in rear interior cavity (clear behind 0.502" front dado)'],
      ['Bolts per Joint', '4 concealed edge bolts per 90"/98" vertical cassette seam'],
      ['Alignment Tolerance', '±0.020 in boring jig registration (Bay 03)'],
      ['Torque Spec', '28 Nm hand-ratchet / 19mm box wrench (interior access only)'],
    ],
  },
  {
    id: '4.4',
    title: '4.4 Flush Plywood Floor Cassette',
    summary:
      'Structural 3/4-inch (19mm) exterior CDX plywood sheathing seated flush with the top edge of kiln-dried 2×4 timber joists supported on a 50"×49" mid-span pier/beam grid for L/360 stiffness.',
    specs: [
      ['Footprint', '50 × 98 × 3.5 in modular deck unit (3/4" structural ply deck)'],
      ['Live Load Rating', '40 psf residential floor diaphragm (L/360 with mid-span beam)'],
      ['Support Spacing', 'Concrete piers / sill beams at 50" × 49" O.C. grid'],
      ['Unit Price', 'Dynamic ex-yard rate'],
    ],
  },
  {
    id: '4.5',
    title: '4.5 Concrete Slab Curb Load Path',
    summary:
      'Continuous vertical 2×4 load paths transfer roof and wall gravity directly into a level concrete block perimeter curb bedded over compacted gravel.',
    specs: [
      ['Curb Bedding', '6" compacted crushed limestone marl & gravel'],
      ['Anchor Bolts', '1/2" galvanized J-bolts at 50" bay centers'],
      ['Sill Protection', 'EPDM capillary break membrane under bottom rail'],
      ['Steel Columns', 'Zero steel columns in Locked Timber spec (3" tube optional in Live)'],
    ],
  },
  {
    id: '4.6',
    title: '4.6 Corrugated Zinc Roof & Gutter',
    summary:
      '26-gauge corrugated galvanized zinc sheets with two-groove side lap draining cleanly into a rear 6-inch half-round galvanized eaves gutter.',
    specs: [
      ['Sheet Overlap', 'Two-groove side lap both edges (zero face fasteners)'],
      ['Drainage Grade', '2%–5% mono-slope toward rear gutter'],
      ['Eaves Gutter', '6" × 10 ft half-round galvanized + 1m bracket spacing'],
      ['Uplift Detailing', 'Hurricane twist-ties concealed inside frieze pockets'],
    ],
  },
  {
    id: '4.7',
    title: '4.7 Two-Person Hillside Carry Protocols',
    summary:
      'Every cassette is dimensioned and balanced for manual carry up narrow St. Andrew hillside paths without heavy crane mobilization.',
    specs: [
      ['Carry Team', '2 adults using integrated inner-frame carry cutouts'],
      ['Max Track Slope', 'Up to 28° manual carry; winch sled above 28°'],
      ['Staging Sequence', 'Floor/Curb → Rear Wall → Side Walls → Front → Clerestory → Roof'],
      ['Assembly Time', 'Mini (36 pcs): ~2.5 days · Base (100 pcs): ~5.6 days'],
    ],
  },
];

const BRAND_SWATCHES = [
  { name: 'Carbon Obsidian', hex: '#131314', note: 'Primary architectural dark surface & ink' },
  { name: 'Carbon Canvas', hex: '#F7F8F7', note: 'Primary gallery canvas & specification sheets' },
  { name: 'Tonal Ash', hex: '#EFF1EE', note: 'Soft sculptural tonal cards & controls' },
  { name: 'Oiled Cedar', hex: '#8F5B30', note: 'Cedar louvers, stiles & warm structural accent' },
  { name: 'Galvanized Zinc', hex: '#7F868B', note: '26-ga corrugated mono-slope roof & gutter' },
];

export function BooksAndFounderWorkspace({
  activeSpecSystem,
  siteSettings,
}: BooksAndFounderWorkspaceProps) {
  const [subTab, setSubTab] = useState<'book' | 'papers' | 'founder' | 'studio'>('book');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('jackshill_book_bookmarks_v1');
      return raw ? JSON.parse(raw) : ['ch-01'];
    } catch {
      return ['ch-01'];
    }
  });
  const [activePaperId, setActivePaperId] = useState('4.2');
  const [activeToleranceId, setActiveToleranceId] = useState<'dado' | 'bolt' | 'jig' | 'face'>('dado');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const TOLERANCE_CALLOUTS = {
    dado: {
      code: 'TOL-01',
      label: '0.502" Front Dado',
      spec: '0.502 in (±0.015 in) depth · 0.515 in slip-fit width',
      note: 'Continuous CNC dado routed near the exterior half of each 1.5"×3.5" stile captures 1/2" oiled cedar ply in compression (48" ply + 2×0.998" wood = 50.00" outer bay).',
    },
    bolt: {
      code: 'TOL-02',
      label: 'M12 × 100mm Bolt',
      spec: 'M12 × 100mm HDG hex bolt · 76.2mm twin 1.5" stiles · 28 Nm',
      note: 'Passes horizontally strictly through the rear interior cavity behind the plywood dado plane—clamping Cassette A & B stiles with 36mm washers and zero interference with the plywood web.',
    },
    jig: {
      code: 'TOL-03',
      label: '±0.020" Boring Jig',
      spec: '±0.020 in vertical & rear-cavity bore registration (Bay 03)',
      note: '13mm clearance bores indexed from the exterior datum ensure any SO, GL, LV, or DR cassette milled years apart bolts flush into any existing 50-inch bay.',
    },
    face: {
      code: 'TOL-04',
      label: '0 Face Fasteners',
      spec: 'Unbroken exterior cedar ply · polyurethane dado seal',
      note: 'Because the M12 bolt lives exclusively inside the rear timber cavity, zero exterior screws penetrate the cedar face—stopping capillary rain intrusion.',
    },
  } as const;

  const handleDownloadJoinerySheet = () => {
    const lines = [
      '====================================================================',
      `${siteSettings.studioName.toUpperCase()} — JOINERY & TOLERANCE SHEET`,
      '====================================================================',
      'Document: Monograph No. 04 · Twin-Stile Edge-Bolt & 0.502" Dado Detail',
      `Currency: ${siteSettings.currencyCode} (${siteSettings.currencySymbol}) · FL Cassette Ex-Yard: ${formatMoney(siteSettings.piecePrices.FL, siteSettings)}`,
      '',
      '1. PLAN CROSS-SECTION GEOMETRY (TWO ABUTTING 2x4 STILES)',
      '   - Single Stile Section : 1.500" thick x 3.500" deep (38.1mm x 88.9mm) KD treated SYP #2',
      '   - Twin-Stile Seam      : 1.500" + 1.500" = 3.000" (76.2mm) combined clamp width',
      '   - 50-Inch Module Proof : 48.000" ply + 2 x (1.500" - 0.502" dado) = 49.996" (~50.00")',
      '',
      '2. VERIFIED TOLERANCE CALLOUTS',
      ...Object.values(TOLERANCE_CALLOUTS).map(
        (t) => `   [${t.code}] ${t.label}: ${t.spec}\n            ${t.note}`,
      ),
      '',
      '3. HARDWARE & TORQUE SCHEDULE (PER VERTICAL SEAM)',
      '   - Fastener : 4x M12 x 100mm Hot-Dip Galvanized (HDG) Hex Through-Bolts',
      '   - Washers  : 8x 36mm OD x 3mm HDG Timber Fender Washers (interior faces only)',
      '   - Nuts     : 4x M12 HDG Hex Nuts (19mm wrench access from interior cavity)',
      '   - Torque   : 28 Nm hand-ratchet (no impact over-crushing timber fibers)',
      '   - Sealant  : Continuous structural polyurethane bead inside 0.502" dado shoulder',
      '====================================================================',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jacks-hill-edge-bolt-joinery-tolerances.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    try {
      localStorage.setItem('jackshill_book_bookmarks_v1', JSON.stringify(bookmarkedIds));
    } catch {
      // ignore storage errors
    }
  }, [bookmarkedIds]);

  const chapter = MONOGRAPH_CHAPTERS[chapterIdx];
  const isBookmarked = bookmarkedIds.includes(chapter.id);
  const activePaper =
    TECHNICAL_SECTIONS.find((s) => s.id === activePaperId) ?? TECHNICAL_SECTIONS[1];

  const toggleBookmark = (id: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const masterPrompt = buildMasterPrompt({
    shape: 'square',
    dimensions: '40′ × 40′',
    baysPerFacade: 9,
    solidPct: 50,
    louverPct: 25,
    glazingPct: 25,
    specSystem: activeSpecSystem,
    imageCount: 3,
  });

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // fallback ignore
    }
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1600);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(masterPrompt);
    } catch {
      // ignore
    }
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Google Carbon Editorial Header & Sub-Tabs */}
      <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6 shadow-[0_8px_28px_-14px_rgba(19,19,20,0.06)]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F5B30]">
            {[
              `${siteSettings.studioName} Publications`,
              siteSettings.locationLabel,
              siteSettings.editionLabel,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#131314] mt-2 leading-[1.06] tracking-tight">
            Books, Technical Papers &amp; Founder
          </h1>
        </div>

        <div className="inline-flex flex-wrap lg:flex-nowrap shrink-0 items-center gap-1 bg-[#EFF1EE] p-1 rounded-full border border-[#E3E5E2] self-start lg:self-auto" role="tablist" aria-label="Library sections">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'book'}
            onClick={() => setSubTab('book')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'book' ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold' : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            The Book
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'papers'}
            onClick={() => setSubTab('papers')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'papers' ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold' : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Technical Papers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'founder'}
            onClick={() => setSubTab('founder')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'founder' ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold' : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            Founder &amp; Shop
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'studio'}
            onClick={() => setSubTab('studio')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'studio' ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold' : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            Asset Studio
          </button>
        </div>
      </div>

      {/* === SUB-TAB 1: THE CLOTH-BOUND MONOGRAPH READER === */}
      {subTab === 'book' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Edition Cover + Chapter Contents */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 flex items-center gap-5">
              <div className="w-28 h-36 shrink-0 rounded-2xl bg-[#131314] text-[#F2F3F1] shadow-sm p-3.5 overflow-hidden flex flex-col justify-between">
                <p className="font-display text-[11px] font-semibold leading-tight tracking-wide uppercase line-clamp-3">
                  {siteSettings.brandName}
                </p>
                <div className="space-y-1 min-w-0">
                  <p className="font-mono text-[7px] leading-snug text-[#8E918F] uppercase line-clamp-2">
                    {siteSettings.studioName}
                  </p>
                  <p className="font-mono text-[8px] font-medium tracking-wider text-[#D9A77A] uppercase whitespace-nowrap">
                    340 PP · CLOTH
                  </p>
                </div>
              </div>
              <div>
                {siteSettings.editionLabel && (
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F5B30]">
                    {siteSettings.editionLabel}
                  </p>
                )}
                <h2 className="font-display text-lg font-semibold text-[#131314] mt-0.5">
                  {siteSettings.heroHeadline}
                </h2>
                <p className="text-xs text-[#5F6368] mt-1 leading-relaxed">
                  Cloth-bound monograph documenting the timber-cassette system, joinery matrices, and{' '}
                  {siteSettings.locationLabel ? `${siteSettings.locationLabel} builds.` : 'built works.'}
                </p>
              </div>
            </div>

            {/* Chapter Index */}
            <nav
              aria-label="Monograph chapters"
              className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] overflow-hidden divide-y divide-[#E3E5E2]"
            >
              {MONOGRAPH_CHAPTERS.map((ch, idx) => {
                const active = idx === chapterIdx;
                const saved = bookmarkedIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChapterIdx(idx)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      active ? 'bg-[#131314] text-[#F2F3F1]' : 'bg-[#FFFFFF] text-[#131314] hover:bg-[#EFF1EE]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] opacity-75">
                      <span>{ch.number}</span>
                      <span>
                        {ch.readTime}
                        {saved ? ' · Saved' : ''}
                      </span>
                    </div>
                    <p className="font-display text-sm font-semibold mt-1">{ch.title}</p>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right 8 cols: Monograph Reading Canvas */}
          <article className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-7 sm:p-12 space-y-7 shadow-[0_12px_36px_-22px_rgba(19,19,20,0.08)]">
            <div className="w-full h-1.5 rounded-full bg-[#EFF1EE] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#131314] transition-all"
                style={{ width: `${((chapterIdx + 1) / MONOGRAPH_CHAPTERS.length) * 100}%` }}
              />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E3E5E2] pb-5">
              <div>
                <p className="font-mono text-xs text-[#8F5B30]">
                  {chapter.number} · {chapter.readTime} · {siteSettings.brandName} Monograph
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] mt-2 leading-tight tracking-tight">
                  {chapter.title}
                </h2>
                <p className="text-sm text-[#5F6368] mt-2">{chapter.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => toggleBookmark(chapter.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors ${
                  isBookmarked
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                    : 'bg-[#FFFFFF] text-[#131314] border-[#D6D9D5] hover:bg-[#EFF1EE]'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                {isBookmarked ? 'Bookmarked' : 'Bookmark Chapter'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-8 space-y-5 text-[15px] leading-[1.8] text-[#2F3130]">
                <p className="first-letter:text-5xl first-letter:font-display first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#8F5B30]">
                  {chapter.openingDropCap}
                </p>
                {chapter.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}

                <blockquote className="py-5 px-6 my-4 rounded-2xl bg-[#EFF1EE] font-display text-lg font-medium text-[#131314] leading-relaxed">
                  {chapter.pullQuote}
                </blockquote>
              </div>

              <aside className="md:col-span-4 space-y-4">
                <figure className="space-y-2">
                  <div className="aspect-[4/3] rounded-2xl bg-[#EFF1EE] border border-[#E3E5E2] overflow-hidden">
                    {chapterIdx === 2 ? (
                      <TwinStileJoineryDiagram />
                    ) : (
                      <img
                        src={
                          chapterIdx === 0
                            ? HOUSE_MEDIA.singleCassetteScale.src
                            : chapterIdx === 1
                              ? HOUSE_MEDIA.baseFlagship.src
                              : chapterIdx === 3
                                ? HOUSE_MEDIA.interiorVista.src
                                : HOUSE_MEDIA.livingDusk.src
                        }
                        alt={chapter.figureCaption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <figcaption className="text-xs text-[#5F6368]">
                    {chapter.figureCaption}
                  </figcaption>
                </figure>

                <div className="bg-[#EFF1EE] rounded-2xl p-4 text-xs text-[#444746] leading-relaxed">
                  <p className="font-mono text-[10px] font-semibold text-[#8F5B30] mb-1">MARGIN NOTE</p>
                  {chapter.marginNote}
                </div>
              </aside>
            </div>

            <div className="flex items-center justify-between pt-6 border-t border-[#E3E5E2]">
              <button
                type="button"
                disabled={chapterIdx === 0}
                onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
                className="px-5 py-2.5 rounded-full text-xs font-medium border border-[#D6D9D5] text-[#131314] disabled:opacity-40 hover:bg-[#EFF1EE] transition-colors cursor-pointer"
              >
                ← Previous Chapter
              </button>
              <span className="font-mono text-xs text-[#5F6368] tabular-nums">
                {chapterIdx + 1} / {MONOGRAPH_CHAPTERS.length}
              </span>
              <button
                type="button"
                disabled={chapterIdx === MONOGRAPH_CHAPTERS.length - 1}
                onClick={() =>
                  setChapterIdx((i) => Math.min(MONOGRAPH_CHAPTERS.length - 1, i + 1))
                }
                className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] disabled:opacity-40 hover:bg-[#282A2C] transition-colors cursor-pointer"
              >
                Next Chapter →
              </button>
            </div>
          </article>
        </div>
      )}

      {/* === SUB-TAB 2: TECHNICAL PAPERS & STRUCTURAL JOINERY MONOGRAPH === */}
      {subTab === 'papers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F5B30] mb-3">
                Document Sections · Monograph No. 04
              </p>
              <nav aria-label="Technical paper sections" className="space-y-1">
                {TECHNICAL_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActivePaperId(sec.id)}
                    className={`w-full text-left px-4 py-2.5 rounded-2xl text-xs transition-colors cursor-pointer ${
                      activePaperId === sec.id
                        ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                        : 'text-[#444746] hover:bg-[#EFF1EE]'
                    }`}
                  >
                    {sec.title}
                  </button>
                ))}
              </nav>
            </div>

            <div className="bg-[#EFF1EE] border border-[#E3E5E2] rounded-[28px] p-5 space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F5B30]">
                Edge-Bolt Joinery Tolerances
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['dado', 'bolt', 'jig', 'face'] as const).map((tid) => {
                  const item = TOLERANCE_CALLOUTS[tid];
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setActiveToleranceId(tid)}
                      className={`px-3 py-2.5 rounded-2xl text-left text-[11px] font-medium transition-all cursor-pointer border ${
                        activeToleranceId === tid
                          ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm font-semibold'
                          : 'bg-[#FFFFFF] text-[#5F6368] border-transparent hover:border-[#131314]/25'
                      }`}
                    >
                      <span
                        className={`block font-mono text-[9px] ${
                          activeToleranceId === tid ? 'text-[#D9A77A]' : 'text-[#8F5B30]'
                        }`}
                      >
                        {item.code}
                      </span>
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#E3E5E2] bg-[#F5F3EE] aspect-[720/420]">
                <TwinStileJoineryDiagram />
              </div>

              {/* Interactive Dimensioned Twin-Stile Horizontal Cross-Section (Plan View) */}
              <div className="bg-[#FFFFFF] rounded-2xl border border-[#E3E5E2] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#5F6368]">
                  <span>PLAN SECTION · TWIN 2×4 SEAM</span>
                  <span>3.00&quot; (76.2mm)</span>
                </div>
                <svg
                  viewBox="0 0 320 148"
                  className="w-full h-auto block"
                  role="img"
                  aria-label="Dimensioned plan cross-section of two abutting 1.5x3.5 inch timber cassette stiles showing front 0.502 inch plywood dado grooves and rear-cavity M12 x 100mm horizontal through-bolt"
                >
                  {/* Exterior / Interior zone bands */}
                  <text x="8" y="13" className="font-mono text-[8px] fill-[#5F6368]">INTERIOR CAVITY (19mm WRENCH ACCESS)</text>
                  <text x="8" y="142" className="font-mono text-[8px] fill-[#8F5B30]" fontWeight="600">EXTERIOR FACE · ZERO BOLTS / ZERO SCREWS</text>

                  {/* Left 2x4 stile (1.5" wide x 3.5" deep) */}
                  <rect
                    x="104"
                    y="24"
                    width="54"
                    height="98"
                    rx="2"
                    fill="#DFBC91"
                    stroke={activeToleranceId === 'jig' ? '#131314' : '#8F5B30'}
                    strokeWidth={activeToleranceId === 'jig' ? '2' : '1.2'}
                  />
                  {/* Right 2x4 stile (1.5" wide x 3.5" deep) */}
                  <rect
                    x="160"
                    y="24"
                    width="54"
                    height="98"
                    rx="2"
                    fill="#D4AC7D"
                    stroke={activeToleranceId === 'jig' ? '#131314' : '#8F5B30'}
                    strokeWidth={activeToleranceId === 'jig' ? '2' : '1.2'}
                  />
                  {/* Center seam hairline */}
                  <line x1="159" y1="20" x2="159" y2="126" stroke="#131314" strokeWidth="1" strokeDasharray="3 2" />

                  {/* Front 0.502" CNC Dado grooves & 1/2" Plywood webs (completely separate from rear bolt!) */}
                  <rect
                    x="8"
                    y="92"
                    width="116"
                    height="16"
                    fill="#B8824E"
                    stroke={activeToleranceId === 'dado' || activeToleranceId === 'face' ? '#131314' : '#6E4722'}
                    strokeWidth={activeToleranceId === 'dado' || activeToleranceId === 'face' ? '2' : '1.1'}
                  />
                  <rect
                    x="194"
                    y="92"
                    width="118"
                    height="16"
                    fill="#B8824E"
                    stroke={activeToleranceId === 'dado' || activeToleranceId === 'face' ? '#131314' : '#6E4722'}
                    strokeWidth={activeToleranceId === 'dado' || activeToleranceId === 'face' ? '2' : '1.1'}
                  />
                  {/* Highlight 0.502" dado seat inside stile */}
                  <rect
                    x="104"
                    y="91"
                    width="20"
                    height="18"
                    fill="none"
                    stroke={activeToleranceId === 'dado' ? '#1F6E43' : 'transparent'}
                    strokeWidth="2"
                  />
                  <rect
                    x="194"
                    y="91"
                    width="20"
                    height="18"
                    fill="none"
                    stroke={activeToleranceId === 'dado' ? '#1F6E43' : 'transparent'}
                    strokeWidth="2"
                  />
                  <text x="16" y="103" className="font-mono text-[8px] fill-[#F7F8F7]" fontWeight="600">1/2&quot; PLY</text>
                  <text x="256" y="103" className="font-mono text-[8px] fill-[#F7F8F7]" fontWeight="600">1/2&quot; PLY</text>

                  {/* Rear-Cavity M12 x 100mm HDG Through-Bolt (strictly BEHIND plywood dado!) */}
                  <g opacity={activeToleranceId === 'bolt' || activeToleranceId === 'jig' ? 1 : 0.85}>
                    {/* 13mm bore shaft through twin stiles */}
                    <rect
                      x="92"
                      y="46"
                      width="136"
                      height="11"
                      rx="1.5"
                      fill={activeToleranceId === 'bolt' ? '#1F6E43' : '#5F6368'}
                      stroke="#131314"
                      strokeWidth="1"
                    />
                    {/* Left 36mm timber washer */}
                    <rect x="98" y="38" width="5" height="27" rx="1" fill="#C4C7C5" stroke="#131314" strokeWidth="1" />
                    {/* Left M12 hex bolt head */}
                    <rect x="86" y="42" width="12" height="19" rx="1.5" fill="#7F868B" stroke="#131314" strokeWidth="1" />
                    {/* Right 36mm timber washer */}
                    <rect x="215" y="38" width="5" height="27" rx="1" fill="#C4C7C5" stroke="#131314" strokeWidth="1" />
                    {/* Right M12 hex nut */}
                    <rect x="220" y="42" width="11" height="19" rx="1.5" fill="#7F868B" stroke="#131314" strokeWidth="1" />
                  </g>

                  {/* Dimension callouts */}
                  <text x="236" y="49" className="font-mono text-[8px] fill-[#131314]" fontWeight="600">M12×100</text>
                  <text x="236" y="60" className="font-mono text-[7.5px] fill-[#5F6368]">Rear cavity</text>
                  <text x="111" y="83" className="font-mono text-[7.5px] fill-[#131314]">1.5&quot;</text>
                  <text x="172" y="83" className="font-mono text-[7.5px] fill-[#131314]">1.5&quot;</text>
                  <text x="128" y="118" className="font-mono text-[7.5px] fill-[#1F6E43]" fontWeight="600">0.502&quot; dado</text>
                </svg>
              </div>

              <div className="bg-[#FFFFFF] rounded-2xl border border-[#E3E5E2] p-4 space-y-1">
                <p className="font-mono text-[11px] font-semibold text-[#1F6E43]">
                  {TOLERANCE_CALLOUTS[activeToleranceId].spec}
                </p>
                <p className="text-xs text-[#444746] leading-relaxed">
                  {TOLERANCE_CALLOUTS[activeToleranceId].note}
                </p>
              </div>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-5 space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                Monograph Downloads
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] hover:bg-[#E4E7E3] text-[#131314] cursor-pointer transition-colors"
              >
                <span>Print Technical Paper (PDF)</span>
                <Printer className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleDownloadJoinerySheet}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] hover:bg-[#E4E7E3] text-[#131314] cursor-pointer transition-colors"
              >
                <span>Download Joinery Tolerance Sheet (.txt)</span>
                <Download className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
              </button>
            </div>
          </aside>

          <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-7 sm:p-10 space-y-6 shadow-[0_12px_36px_-22px_rgba(19,19,20,0.08)]">
            <div className="border-b border-[#E3E5E2] pb-5">
              <p className="font-mono text-[11px] text-[#8F5B30]">
                Hillside Timber Research Group · Technical Drawing Series: Detail {activePaper.id}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#131314] mt-1.5 tracking-tight">
                {activePaper.title}
              </h2>
              <p className="text-sm text-[#444746] mt-2.5 leading-relaxed max-w-2xl">
                {activePaper.summary}
              </p>
            </div>

            {/* Technical Cutaway Architectural Blueprint SVG */}
            <div className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-2xl p-4">
              <svg
                viewBox="0 0 830 320"
                className="w-full h-auto block"
                role="img"
                aria-label="Cutaway architectural diagram of Jack's Hill 2x4 timber cassette joinery, concrete curb load path, corrugated zinc roof, and two-person hillside carry"
              >
                <polygon points="180,245 390,295 570,225 360,178" fill="#C4BFB5" stroke="#6E6A63" strokeWidth="1.5" />
                <polygon points="180,245 390,295 390,310 180,260" fill="#9E988E" stroke="#6E6A63" strokeWidth="1.2" />
                <polygon points="390,295 570,225 570,240 390,310" fill="#8C867C" stroke="#6E6A63" strokeWidth="1.2" />
                <polygon points="215,232 388,272 535,216 362,178" fill="#DFBC91" stroke="#8C5F33" strokeWidth="1.4" />
                {[0, 1, 2, 3].map((i) => {
                  const bx = 220 + i * 42;
                  const by = 228 + i * 10;
                  return (
                    <g key={`stud-l-${i}`}>
                      <rect x={bx} y={by - 120} width="10" height="120" fill="#B5834F" stroke="#6E4722" strokeWidth="1" />
                      {i < 2 && (
                        <polygon
                          points={`${bx + 10},${by - 114} ${bx + 42},${by - 104} ${bx + 42},${by} ${bx + 10},${by - 10}`}
                          fill="#E5C69D"
                          stroke="#9B6E40"
                          strokeWidth="0.9"
                        />
                      )}
                    </g>
                  );
                })}
                {[0, 1, 2, 3].map((i) => {
                  const rx = 392 + i * 44;
                  const ry = 266 - i * 17;
                  return (
                    <rect
                      key={`stud-r-${i}`}
                      x={rx}
                      y={ry - 120}
                      width="10"
                      height="120"
                      fill="#C99966"
                      stroke="#6E4722"
                      strokeWidth="1"
                    />
                  );
                })}
                <polygon points="210,104 398,148 566,84 378,42" fill="#C9CDD0" stroke="#5F6368" strokeWidth="1.6" />
                {[0, 1, 2, 3, 4, 5, 6, 7].map((r) => {
                  const t = r / 7;
                  const x1 = 220 + t * 172;
                  const y1 = 104 + t * 40;
                  return (
                    <line
                      key={`z-${r}`}
                      x1={x1}
                      y1={y1}
                      x2={x1 + 162}
                      y2={y1 - 62}
                      stroke={r % 2 === 0 ? '#7F868B' : '#F2F3F1'}
                      strokeWidth="2.2"
                    />
                  );
                })}
                <line x1="382" y1="44" x2="568" y2="86" stroke="#3C4043" strokeWidth="5" />
                <line x1="562" y1="88" x2="562" y2="215" stroke="#3C4043" strokeWidth="4" />
                <g className="font-mono text-[10px] fill-[#131314]">
                  <line x1="168" y1="68" x2="255" y2="108" stroke="#131314" strokeWidth="1" />
                  <circle cx="255" cy="108" r="3" fill="#8F5B30" />
                  <text x="16" y="64" fontWeight="600">ROUTED 1/2&quot; INNER GROOVE</text>
                  <text x="16" y="78" className="fill-[#5F6368]">Compression fit · zero face screws</text>

                  <line x1="168" y1="165" x2="270" y2="178" stroke="#131314" strokeWidth="1" />
                  <circle cx="270" cy="178" r="3" fill="#8F5B30" />
                  <text x="16" y="160" fontWeight="600">CONCEALED EDGE BOLTS</text>
                  <text x="16" y="174" className="fill-[#5F6368]">Internal M12 side-to-side pockets</text>

                  <line x1="510" y1="64" x2="578" y2="48" stroke="#131314" strokeWidth="1" />
                  <circle cx="510" cy="64" r="3" fill="#8F5B30" />
                  <text x="584" y="46" fontWeight="600">ZINC ROOF + REAR GUTTER</text>
                  <text x="584" y="60" className="fill-[#5F6368]">Two-groove lap · 2% rear fall</text>

                  <line x1="485" y1="215" x2="578" y2="195" stroke="#131314" strokeWidth="1" />
                  <circle cx="485" cy="215" r="3" fill="#8F5B30" />
                  <text x="584" y="192" fontWeight="600">FLUSH FLOOR &amp; CURB PATH</text>
                  <text x="584" y="206" className="fill-[#5F6368]">Continuous 2×4 load into curb</text>

                  <rect x="578" y="242" width="236" height="62" rx="10" fill="#EFF1EE" stroke="#D6D9D5" />
                  <text x="588" y="260" fontWeight="600">2-PERSON HILLSIDE CARRY</text>
                  <text x="588" y="275" className="fill-[#5F6368]">Max 115 lbs (52 kg) / unit</text>
                  <text x="588" y="290" className="fill-[#5F6368]">Zero crane · narrow ridge paths</text>
                </g>
              </svg>
            </div>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E3E5E2] font-mono text-[11px] text-[#5F6368]">
                  <th className="py-2.5 pr-4 font-medium">Engineering Parameter</th>
                  <th className="py-2.5 font-medium">Verified Specification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF1EE]">
                {activePaper.specs.map(([param, val]) => (
                  <tr key={param}>
                    <td className="py-3 pr-4 font-medium text-[#131314]">{param}</td>
                    <td className="py-3 font-mono text-[#444746]">
                      {param === 'Unit Price'
                        ? `${formatMoney(siteSettings.piecePrices.FL, siteSettings)} ex-yard`
                        : val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* === SUB-TAB 3: FOUNDER & BUCHT WERKE CHRONICLE === */}
      {subTab === 'founder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-7 sm:p-10 space-y-6">
            <div>
              <p className="font-mono text-xs text-[#8F5B30]">
                {['Founder’s Note', siteSettings.studioName, siteSettings.locationLabel]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] mt-2 leading-tight tracking-tight">
                “The shop will one day be a business. The privilege is to understand the house.”
              </h2>
            </div>

            <div className="space-y-4 text-[15px] leading-[1.8] text-[#2F3130]">
              <p>
                {siteSettings.studioName} began on a steep St. Andrew hillside track where concrete mixers could not turn and every sheet of plywood had to be carried by hand. Rather than fight the topography with heavy retaining structures and concealed steel, the workshop reduced the entire house to one legible timber unit—the 50-inch Neueklasse cassette.
              </p>
              <p>
                Our founder’s conviction is simple: homeowners should understand every joint in their shelter the way drivers already understand an engine bay or a bolted wheel. When every wall bay shares a uniform 2×4 compression frame, concealed M12 edge bolts, and strictly level clerestories, maintenance stops being an opaque contractor mystery and becomes straightforward stewardship.
              </p>
              <p>
                Every cassette milled in Kingston carries its cut date, batch number, and moisture reading. Whether a buyer starts with four solid cassettes for a garden screen or commissions a nine-by-seven family residence overlooking Kingston Harbour, the underlying equity remains mobile, repairable, and transparent.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E3E5E2]">
              {[
                [
                  '01. Carryable Architecture',
                  'Every component stays under 115 lbs so two builders can walk a house up any hillside footpath.',
                ],
                [
                  '02. Zero Hidden Equity',
                  'Bolted timber means your house can expand bay by bay or unbolt and relocate with zero demolition.',
                ],
                [
                  '03. Open Yard Pricing',
                  'Every cassette carries a published Jamaican-dollar rate; requests are reviewed directly with the yard.',
                ],
                [
                  '04. Climate Honesty',
                  'Oiled cedar louvers, high level clerestories, and rear-drained galvanized zinc work with Jamaica’s trade winds.',
                ],
              ].map(([title, desc]) => (
                <div key={title} className="bg-[#EFF1EE] rounded-2xl p-4">
                  <p className="font-display text-base font-semibold text-[#131314]">{title}</p>
                  <p className="text-xs text-[#5F6368] mt-1.5 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <figure className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-4 space-y-3">
              <div className="aspect-[4/3] rounded-2xl bg-[#EFF1EE] overflow-hidden">
                <img
                  src={HOUSE_MEDIA.kingstonWorkshop.src}
                  alt={HOUSE_MEDIA.kingstonWorkshop.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-1 text-xs text-[#5F6368] leading-relaxed">
                <strong className="text-[#131314]">{siteSettings.studioName} · {siteSettings.millName}</strong> — Sunlit fabrication floor where oiled-cedar 50-inch cassettes are precision-milled, inspected, and staged for hillside carry.
              </figcaption>
            </figure>

            <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#131314]">
                {siteSettings.studioName} Chronology
              </h3>
              <dl className="space-y-3 text-xs divide-y divide-[#EFF1EE]">
                {[
                  ['2022', 'First 40×40 modular timber panel studies and Jamaican lumber yard cost models.'],
                  ['2024', 'Prototype 50-inch compression frame milled with 1/2" inner groove and concealed M12 edge bolts.'],
                  ['2025', 'Mill 01 opens four dedicated bays (Cutting, CNC Groove, Edge-Bolt Prep, Bridge-Crane QC).'],
                  ['2026', 'Neueklasse Edition 26 December 2026: Mini, Front, Hall, Base, and 40×40 Square open for islandwide yard requisition.'],
                ].map(([year, text]) => (
                  <div key={year} className="pt-3 first:pt-0 grid grid-cols-12 gap-2">
                    <dt className="col-span-3 font-mono font-semibold text-[#8F5B30]">{year}</dt>
                    <dd className="col-span-9 text-[#5F6368] leading-relaxed">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      )}

      {/* === SUB-TAB 4: BRAND & ASSET STUDIO === */}
      {subTab === 'studio' && (
        <div className="space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#131314]">
                  Material &amp; Architectural Palette
                </h2>
                <p className="text-xs text-[#5F6368]">
                  Click any swatch to copy its exact hex specification for architectural drawings or print brochures.
                </p>
              </div>
              {copiedHex && (
                <span className="font-mono text-xs font-semibold text-[#1F6E43]">Copied {copiedHex}</span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
              {BRAND_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => handleCopyHex(sw.hex)}
                  className="text-left rounded-2xl overflow-hidden border border-[#E3E5E2] hover:border-[#131314] transition-all cursor-pointer bg-[#FFFFFF]"
                >
                  <div className="h-20 w-full" style={{ backgroundColor: sw.hex }} />
                  <div className="p-3.5">
                    <p className="text-xs font-semibold text-[#131314]">{sw.name}</p>
                    <p className="font-mono text-[11px] text-[#8F5B30] mt-0.5">{sw.hex}</p>
                    <p className="text-[11px] text-[#5F6368] mt-1">{sw.note}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#131314]">
              Approved Architectural Campaign Visuals
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  src: HOUSE_MEDIA.baseFlagship.src,
                  title: 'Base Residence (9×7 Bays · 40-ft Span)',
                  file: 'JH_Base_Flagship.jpg',
                  isCad: false,
                },
                {
                  src: HOUSE_MEDIA.interiorVista.src,
                  title: 'Living Hall Vista · Exposed 2×6 Rafters & Zinc',
                  file: 'JH_Interior_Vista.jpg',
                  isCad: false,
                },
                {
                  src: HOUSE_MEDIA.cassetteStudioTrio.src,
                  title: 'GL Clear Specimen (50×98×3.5")',
                  file: 'JH_Cassette_GL.jpg',
                  isCad: false,
                },
                {
                  src: '',
                  title: '0.502" CNC Dado & Rear-Cavity M12 Bolt (CAD)',
                  file: 'JH_Twin_Stile_Joinery.txt',
                  isCad: true,
                },
                {
                  src: HOUSE_MEDIA.singleCassetteScale.src,
                  title: 'Two-Person Hillside Track Carry · St. Andrew',
                  file: 'JH_Hillside_Carry.jpg',
                  isCad: false,
                },
                {
                  src: HOUSE_MEDIA.kingstonWorkshop.src,
                  title: `${siteSettings.millName} · Precision Prefab Floor`,
                  file: 'JH_Mill_01.jpg',
                  isCad: false,
                },
              ].map((asset) => (
                <figure key={asset.file} className="rounded-2xl overflow-hidden border border-[#E3E5E2] bg-[#F7F8F7]">
                  <div className="aspect-[16/10] overflow-hidden bg-[#EFF1EE]">
                    {asset.isCad ? (
                      <TwinStileJoineryDiagram />
                    ) : (
                      <img
                        src={asset.src}
                        alt={asset.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <figcaption className="p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#131314]">{asset.title}</p>
                      <p className="font-mono text-[10px] text-[#5F6368]">{asset.file}</p>
                    </div>
                    {asset.isCad ? (
                      <button
                        type="button"
                        onClick={handleDownloadJoinerySheet}
                        aria-label={`Download ${asset.title}`}
                        className="p-2 rounded-full border border-[#D6D9D5] bg-[#FFFFFF] hover:bg-[#131314] hover:text-[#F2F3F1] text-[#131314] transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        href={asset.src}
                        download={asset.file}
                        aria-label={`Download ${asset.title}`}
                        className="p-2 rounded-full border border-[#D6D9D5] bg-[#FFFFFF] hover:bg-[#131314] hover:text-[#F2F3F1] text-[#131314] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#131314]">
                  Master Visualization Prompt Template
                </h2>
                <p className="text-xs text-[#5F6368]">
                  Synced to your active specification ({activeSpecSystem === 'locked-timber' ? 'Locked Timber 50×90' : `${siteSettings.brandName} Live 50×98`}).
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap transition-colors"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Copied Prompt
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Master Prompt
                  </>
                )}
              </button>
            </div>
            <p className="font-mono text-xs leading-relaxed text-[#2F3130] bg-[#EFF1EE] rounded-2xl p-4">
              {masterPrompt}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
