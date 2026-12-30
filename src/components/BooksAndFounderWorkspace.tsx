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
import { formatMoney, SiteSettings } from '../lib/siteSettings';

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
      'Every exterior screw head is a future water path. In humid hillside climates, capillary moisture climbs exposed shanks, stains oiled cedar, and loosens timber fibers across wet-dry seasons. The Bucht Werke cassette eliminates face fasteners entirely by routing a continuous 1/2-inch inner groove along all four frame members.',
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
      'Above the level clerestory sits a clean timber frieze and corrugated galvanized zinc roof cassettes with a two-groove side lap. The roof sheds tropical downpours smoothly into a rear 6-inch PVC gutter without ever cutting a wall cassette.',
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
      'As family needs grow to a 9×7 Base or 40×40 Square residence, solid bays migrate outward into garden privacy fences while glazed bays slot into the new primary veranda view. Every Jamaican dollar spent on a Bucht Werke cassette remains liquid architectural hardware.',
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
      'Standardized 50-inch structural timber-cassette chassis fabricated from kiln-dried SPF #2 2×4×16 stock and 1/2" marine-grade cedar plywood.',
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
    title: '4.3 Internal Edge Bolts (Concealed)',
    summary:
      'Adjacent cassette stiles bolt horizontally via M12 × 140mm hot-dip galvanized bolts seated in countersunk inner pockets—completely hidden from exterior weathering.',
    specs: [
      ['Fastener Spec', 'M12 × 140mm HDG hex bolt + 36mm timber washer'],
      ['Bolts per Joint', '4 concealed edge bolts per cassette seam'],
      ['Alignment Tolerance', '±0.020 in boring jig (Bay 03)'],
      ['Torque Spec', '28 Nm hand-ratchet / 19mm socket'],
    ],
  },
  {
    id: '4.4',
    title: '4.4 Flush Plywood Floor Cassette',
    summary:
      'Structural 3/4-inch plywood sheathing seated flush with the top edge of 2×4 timber joists for elevated hillside pier builds.',
    specs: [
      ['Footprint', '50 × 98 × 3.5 in modular deck unit'],
      ['Live Load Rating', '40 psf residential floor diaphragm'],
      ['Support Spacing', 'Concrete piers or stepped block curb at 50" O.C.'],
      ['Unit Price', 'J$24,355 ex-yard'],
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
      '26-gauge corrugated galvanized zinc sheets with two-groove side lap draining cleanly into a rear 6-inch PVC eaves gutter.',
    specs: [
      ['Sheet Overlap', 'Two-groove side lap both edges (zero face fasteners)'],
      ['Drainage Grade', '2%–5% mono-slope toward rear gutter'],
      ['Eaves Gutter', '6" × 13 ft UV-stabilized PVC + 1m bracket spacing'],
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
      ['Assembly Time', 'Mini (26 pcs): ~2.5 days · Base (107 pcs): ~7 days'],
    ],
  },
];

const BRAND_SWATCHES = [
  { name: 'Deep Basalt', hex: '#0D1114', note: 'Architectural studio & hardware ground' },
  { name: 'Chalk Limestone', hex: '#F4F3F0', note: 'Primary gallery canvas & specification sheets' },
  { name: 'Burnished Cedar', hex: '#C5834B', note: 'Oiled cedar louvers, stiles & primary highlight' },
  { name: 'Blue Mountain Pine', hex: '#1C3D32', note: 'Confirmation actions & hillside foliage' },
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
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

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
    <section className="mx-auto max-w-[1400px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Sub-Tabs */}
      <div className="bg-[#0D1114] text-[#F4F3F0] rounded-lg border border-white/10 px-6 py-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#C5834B]">
            {siteSettings.studioName} Publications · {siteSettings.locationLabel} · {siteSettings.editionLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            Books, Technical Papers &amp; Founder
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-[#161C21] p-1 rounded-md border border-white/10" role="tablist" aria-label="Library sections">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'book'}
            onClick={() => setSubTab('book')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
              subTab === 'book' ? 'bg-[#C5834B] text-[#0D1114] font-semibold' : 'text-[#C7C2B9] hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            The Book (Monograph)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'papers'}
            onClick={() => setSubTab('papers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
              subTab === 'papers' ? 'bg-[#C5834B] text-[#0D1114] font-semibold' : 'text-[#C7C2B9] hover:text-white'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
              subTab === 'founder' ? 'bg-[#C5834B] text-[#0D1114] font-semibold' : 'text-[#C7C2B9] hover:text-white'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
              subTab === 'studio' ? 'bg-[#C5834B] text-[#0D1114] font-semibold' : 'text-[#C7C2B9] hover:text-white'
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
          {/* Left 4 cols: Cloth-Bound Edition Cover + Chapter Contents */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Tactile Cloth-Bound Book Cover Plate (matching Guide 18) */}
            <div className="bg-[#EFECE4] border border-[#DCD5C8] p-6 flex items-center gap-5">
              <div className="w-24 h-32 shrink-0 bg-[#DFD9CB] border border-[#BDB5A3] shadow-sm p-3 flex flex-col justify-between">
                <p className="font-serif text-xs leading-tight tracking-wide text-[#3F3A34] uppercase break-words">
                  {siteSettings.brandName}
                </p>
                <p className="font-mono text-[8px] text-[#6E675C] uppercase">
                  {siteSettings.studioName}
                  <br />
                  340 PP · CLOTH
                </p>
              </div>
              <div>
                <p className="font-mono text-[11px] text-[#57534E]">
                  {siteSettings.editionLabel}
                </p>
                <h2 className="font-serif text-lg font-medium text-[#1C1917] mt-0.5">
                  {siteSettings.heroHeadline}
                </h2>
                <p className="text-xs text-[#44403C] mt-1 leading-relaxed">
                  Cloth-bound monograph documenting the timber-cassette system, joinery matrices, and {siteSettings.locationLabel} builds.
                </p>
              </div>
            </div>

            {/* Chapter Index */}
            <nav
              aria-label="Monograph chapters"
              className="bg-white border border-[#DCD5C8] divide-y divide-[#ECE7DD]"
            >
              {MONOGRAPH_CHAPTERS.map((ch, idx) => {
                const active = idx === chapterIdx;
                const saved = bookmarkedIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChapterIdx(idx)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      active ? 'bg-[#173B31] text-[#F7F4EE]' : 'bg-white text-[#1C1917] hover:bg-[#FAF8F3]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] opacity-80">
                      <span>{ch.number}</span>
                      <span>
                        {ch.readTime}
                        {saved ? ' · Saved' : ''}
                      </span>
                    </div>
                    <p className="font-serif text-sm font-medium mt-1">{ch.title}</p>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right 8 cols: Asymmetric Museum Editorial Reading Canvas */}
          <article className="lg:col-span-8 bg-white border border-[#DCD5C8] p-6 sm:p-10 space-y-6">
            {/* Thin Reading Progress Bar */}
            <div className="w-full h-1 bg-[#EFECE4]">
              <div
                className="h-full bg-[#173B31] transition-all"
                style={{ width: `${((chapterIdx + 1) / MONOGRAPH_CHAPTERS.length) * 100}%` }}
              />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE7DD] pb-5">
              <div>
                <p className="font-mono text-xs text-[#57534E]">
                  {chapter.number} · {chapter.readTime} · {siteSettings.brandName} Monograph
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] mt-2 leading-tight">
                  {chapter.title}
                </h2>
                <p className="text-sm text-[#57534E] mt-2">{chapter.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => toggleBookmark(chapter.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                  isBookmarked
                    ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                    : 'bg-white text-[#292524] border-[#D4CCB9] hover:border-[#1C1917]'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                {isBookmarked ? 'Bookmarked' : 'Bookmark Chapter'}
              </button>
            </div>

            {/* Editorial Reading Body + Margin Notes */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-8 space-y-5 text-[15px] leading-[1.8] text-[#292524]">
                <p className="first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#173B31]">
                  {chapter.openingDropCap}
                </p>
                {chapter.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}

                <blockquote className="py-5 my-4 border-y border-[#DCD5C8] font-serif italic text-xl text-[#1C1917] leading-relaxed">
                  {chapter.pullQuote}
                </blockquote>
              </div>

              <aside className="md:col-span-4 space-y-4">
                <figure className="space-y-2">
                  <div className="aspect-[4/3] bg-[#EAE5DA] border border-[#DCD5C8] overflow-hidden">
                    <img
                      src={
                        chapterIdx === 0
                          ? '/src/assets/images/cassette_hillside_scale_1798583865713.jpg'
                          : chapterIdx === 1 || chapterIdx === 2
                            ? '/src/assets/images/stage_construction_hillside_1798583853757.jpg'
                            : chapterIdx === 3
                              ? '/src/assets/images/stage_living_dusk_hillside_1798583858717.jpg'
                              : '/src/assets/images/stage_moving_in_hillside_1798583856846.jpg'
                      }
                      alt={chapter.figureCaption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="font-serif italic text-xs text-[#57534E]">
                    {chapter.figureCaption}
                  </figcaption>
                </figure>

                <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 text-xs text-[#44403C] leading-relaxed">
                  <p className="font-mono text-[10px] text-[#57534E] mb-1">MARGIN NOTE</p>
                  {chapter.marginNote}
                </div>
              </aside>
            </div>

            {/* Chapter Pagination */}
            <div className="flex items-center justify-between pt-6 border-t border-[#ECE7DD]">
              <button
                type="button"
                disabled={chapterIdx === 0}
                onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 text-xs font-medium border border-[#D4CCB9] text-[#1C1917] disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
              >
                ← Previous Chapter
              </button>
              <span className="font-mono text-xs text-[#57534E] tabular-nums">
                {chapterIdx + 1} / {MONOGRAPH_CHAPTERS.length}
              </span>
              <button
                type="button"
                disabled={chapterIdx === MONOGRAPH_CHAPTERS.length - 1}
                onClick={() =>
                  setChapterIdx((i) => Math.min(MONOGRAPH_CHAPTERS.length - 1, i + 1))
                }
                className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#F7F4EE] disabled:opacity-40 hover:bg-[#173B31] cursor-pointer"
              >
                Next Chapter →
              </button>
            </div>
          </article>
        </div>
      )}

      {/* === SUB-TAB 2: TECHNICAL PAPERS & STRUCTURAL JOINERY MONOGRAPH (Guide 23) === */}
      {subTab === 'papers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Document Sections 4.1–4.7 + Downloads */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-[#DCD5C8] p-4">
              <p className="font-mono text-[11px] text-[#57534E] mb-2.5">
                DOCUMENT SECTIONS · MONOGRAPH NO. 04
              </p>
              <nav aria-label="Technical paper sections" className="space-y-1">
                {TECHNICAL_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActivePaperId(sec.id)}
                    className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                      activePaperId === sec.id
                        ? 'bg-[#EFECE4] text-[#1C1917] font-medium'
                        : 'text-[#44403C] hover:bg-[#FAF8F3]'
                    }`}
                  >
                    {sec.title}
                  </button>
                ))}
              </nav>
            </div>

            <div className="bg-white border border-[#DCD5C8] p-4 space-y-2.5">
              <p className="font-mono text-[11px] text-[#57534E]">DOWNLOADS</p>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-between px-3 py-2.5 text-xs border border-[#D4CCB9] hover:border-[#1C1917] cursor-pointer"
              >
                <span>Print Technical Paper (PDF)</span>
                <Printer className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-between px-3 py-2.5 text-xs border border-[#D4CCB9] hover:border-[#1C1917] cursor-pointer"
              >
                <span>High-Res Joinery Details Sheet</span>
                <Download className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
              </button>
            </div>
          </aside>

          {/* Right 8 cols: Cutaway Structural Joinery Blueprint + Spec Schedule */}
          <div className="lg:col-span-8 bg-white border border-[#DCD5C8] p-6 space-y-6">
            <div className="border-b border-[#ECE7DD] pb-4">
              <p className="font-mono text-xs text-[#57534E]">
                Hillside Timber Research Group · Technical Drawing Series: Detail {activePaper.id}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-1">
                {activePaper.title}
              </h2>
              <p className="text-sm text-[#44403C] mt-2 leading-relaxed">{activePaper.summary}</p>
            </div>

            {/* Technical Cutaway Architectural Blueprint SVG (matching Guide 23) */}
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4">
              <svg
                viewBox="0 0 830 320"
                className="w-full h-auto block"
                role="img"
                aria-label="Cutaway architectural diagram of Jack's Hill 2x4 timber cassette joinery, concrete curb load path, corrugated zinc roof, and two-person hillside carry"
              >
                {/* Concrete Curb Foundation */}
                <polygon points="180,245 390,295 570,225 360,178" fill="#C4BFB5" stroke="#6E6A63" strokeWidth="1.5" />
                <polygon points="180,245 390,295 390,310 180,260" fill="#9E988E" stroke="#6E6A63" strokeWidth="1.2" />
                <polygon points="390,295 570,225 570,240 390,310" fill="#8C867C" stroke="#6E6A63" strokeWidth="1.2" />

                {/* Flush Floor Cassette */}
                <polygon points="215,232 388,272 535,216 362,178" fill="#DFBC91" stroke="#8C5F33" strokeWidth="1.4" />

                {/* Vertical Timber Cassette Wall Frames (Cutaway showing studs & plywood web) */}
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

                {/* Right Timber Wall Framing */}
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

                {/* Roof Rafters & Corrugated Galvanized Zinc Lap */}
                <polygon points="210,104 398,148 566,84 378,42" fill="#C4CDD4" stroke="#52606D" strokeWidth="1.6" />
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
                      stroke={r % 2 === 0 ? '#7F8C96' : '#EFF4F8'}
                      strokeWidth="2.2"
                    />
                  );
                })}

                {/* Rear Gutter & Downpipe */}
                <line x1="382" y1="44" x2="568" y2="86" stroke="#475569" strokeWidth="5" />
                <line x1="562" y1="88" x2="562" y2="215" stroke="#475569" strokeWidth="4" />

                {/* Callout Annotations */}
                <g className="font-mono text-[10px] fill-[#1C1917]">
                  <line x1="168" y1="68" x2="255" y2="108" stroke="#1C1917" strokeWidth="1" />
                  <circle cx="255" cy="108" r="3" fill="#173B31" />
                  <text x="16" y="64" fontWeight="600">ROUTED 1/2" INNER GROOVE</text>
                  <text x="16" y="78" className="fill-[#57534E]">Compression fit · zero face screws</text>

                  <line x1="168" y1="165" x2="270" y2="178" stroke="#1C1917" strokeWidth="1" />
                  <circle cx="270" cy="178" r="3" fill="#173B31" />
                  <text x="16" y="160" fontWeight="600">CONCEALED EDGE BOLTS</text>
                  <text x="16" y="174" className="fill-[#57534E]">Internal M12 side-to-side pockets</text>

                  <line x1="510" y1="64" x2="578" y2="48" stroke="#1C1917" strokeWidth="1" />
                  <circle cx="510" cy="64" r="3" fill="#173B31" />
                  <text x="584" y="46" fontWeight="600">ZINC ROOF + REAR GUTTER</text>
                  <text x="584" y="60" className="fill-[#57534E]">Two-groove lap · 2% rear fall</text>

                  <line x1="485" y1="215" x2="578" y2="195" stroke="#1C1917" strokeWidth="1" />
                  <circle cx="485" cy="215" r="3" fill="#173B31" />
                  <text x="584" y="192" fontWeight="600">FLUSH FLOOR &amp; CURB PATH</text>
                  <text x="584" y="206" className="fill-[#57534E]">Continuous 2×4 load into curb</text>

                  <rect x="578" y="242" width="236" height="62" fill="#EFECE4" stroke="#C8C0B1" />
                  <text x="588" y="260" fontWeight="600">2-PERSON HILLSIDE CARRY</text>
                  <text x="588" y="275" className="fill-[#57534E]">Max 115 lbs (52 kg) / unit</text>
                  <text x="588" y="290" className="fill-[#57534E]">Zero crane · narrow ridge paths</text>
                </g>
              </svg>
            </div>

            {/* Section Parameter Table */}
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCD5C8] font-mono text-[11px] text-[#78716C]">
                  <th className="py-2 pr-4 font-medium">Engineering Parameter</th>
                  <th className="py-2 font-medium">Verified Specification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE3]">
                {activePaper.specs.map(([param, val]) => (
                  <tr key={param}>
                    <td className="py-2.5 pr-4 font-medium text-[#1C1917]">{param}</td>
                    <td className="py-2.5 font-mono text-[#292524]">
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
          <div className="lg:col-span-7 bg-white border border-[#DCD5C8] p-6 sm:p-10 space-y-6">
            <div>
              <p className="font-mono text-xs text-[#57534E]">
                Founder’s Note · {siteSettings.studioName} · {siteSettings.locationLabel}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] mt-2 leading-tight">
                “The shop will one day be a business. The privilege is to understand the house.”
              </h2>
            </div>

            <div className="space-y-4 text-[15px] leading-[1.8] text-[#292524]">
              <p>
                Bucht Werke began on a steep St. Andrew hillside track where concrete mixers could not turn and every sheet of plywood had to be carried by hand. Rather than fight the topography with heavy retaining structures and concealed steel, the workshop reduced the entire house to one legible timber unit—the 50-inch Neueklasse cassette.
              </p>
              <p>
                Our founder’s conviction is simple: homeowners should understand every joint in their shelter the way drivers already understand an engine bay or a bolted wheel. When every wall bay shares a uniform 2×4 compression frame, concealed M12 edge bolts, and strictly level clerestories, maintenance stops being an opaque contractor mystery and becomes straightforward stewardship.
              </p>
              <p>
                Every cassette milled in Kingston carries its cut date, batch number, and moisture reading. Whether a buyer starts with four solid cassettes for a garden screen or commissions a nine-by-seven family residence overlooking Kingston Harbour, the underlying equity remains mobile, repairable, and transparent.
              </p>
            </div>

            {/* Founding Principles Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#ECE7DD]">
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
                <div key={title} className="bg-[#FAF8F3] border border-[#E5DFD3] p-4">
                  <p className="font-serif text-base font-medium text-[#1C1917]">{title}</p>
                  <p className="text-xs text-[#44403C] mt-1.5 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <figure className="bg-white border border-[#E6E2D8] p-4 space-y-3">
              <div className="aspect-[4/3] bg-[#EAE5DA] overflow-hidden">
                <img
                  src="/src/assets/images/founder_workshop_kingston_1798587276383.jpg"
                  alt="Bucht Werke Kingston Mill sunlit timber workshop with stacked oiled-cedar cassettes"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="text-xs text-[#524E48] leading-relaxed">
                <strong>{siteSettings.studioName} · {siteSettings.millName}</strong> — Sunlit fabrication floor where oiled-cedar 50-inch cassettes are precision-milled, inspected, and staged for hillside carry.
              </figcaption>
            </figure>

            {/* Workshop Chronology */}
            <div className="bg-white border border-[#DCD5C8] p-5 space-y-3">
              <h3 className="font-serif text-lg font-medium text-[#1C1917]">
                {siteSettings.studioName} Chronology
              </h3>
              <dl className="space-y-2.5 text-xs divide-y divide-[#F0ECE3]">
                {[
                  ['2022', 'First 40×40 modular timber panel studies and Jamaican lumber yard cost models.'],
                  ['2024', 'Prototype 50-inch compression frame milled with 1/2" inner groove and concealed M12 edge bolts.'],
                  ['2025', 'Kingston Mill 02 opens four dedicated bays (Cutting, CNC Groove, Edge-Bolt Prep, Bridge-Crane QC).'],
                  ['2026', 'Neueklasse Edition 26 December 2026: Mini, Front, Hall, Base, and 40×40 Square open for islandwide yard requisition.'],
                ].map(([year, text]) => (
                  <div key={year} className="pt-2.5 first:pt-0 grid grid-cols-12 gap-2">
                    <dt className="col-span-3 font-mono font-medium text-[#173B31]">{year}</dt>
                    <dd className="col-span-9 text-[#44403C] leading-relaxed">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      )}

      {/* === SUB-TAB 4: BRAND & ASSET STUDIO (Guide 16) === */}
      {subTab === 'studio' && (
        <div className="space-y-6">
          {/* Brand Palette Swatches */}
          <div className="bg-white border border-[#DCD5C8] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                  Material &amp; Architectural Palette
                </h2>
                <p className="text-xs text-[#57534E]">
                  Click any swatch to copy its exact hex specification for architectural drawings or print brochures.
                </p>
              </div>
              {copiedHex && (
                <span className="font-mono text-xs text-[#173B31]">Copied {copiedHex}</span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {BRAND_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => handleCopyHex(sw.hex)}
                  className="text-left border border-[#DCD5C8] hover:border-[#1C1917] transition-colors cursor-pointer bg-white"
                >
                  <div className="h-20 w-full" style={{ backgroundColor: sw.hex }} />
                  <div className="p-3">
                    <p className="text-xs font-medium text-[#1C1917]">{sw.name}</p>
                    <p className="font-mono text-[11px] text-[#57534E] mt-0.5">{sw.hex}</p>
                    <p className="text-[11px] text-[#78716C] mt-1">{sw.note}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Approved Campaign Visuals */}
          <div className="bg-white border border-[#DCD5C8] p-6 space-y-4">
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              Approved Architectural Campaign Visuals
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  src: '/src/assets/images/house_base_flagship_1798588420285.jpg',
                  title: 'Base Residence (9×7 Bays · 40-ft Span)',
                  file: 'JH_Base_Flagship.jpg',
                },
                {
                  src: '/src/assets/images/house_mini_veranda_1798588422106.jpg',
                  title: 'Mini Pavilion (20×20 ft · Slab Veranda)',
                  file: 'JH_Mini_Veranda.jpg',
                },
                {
                  src: '/src/assets/images/house_cutaway_living_1798588424067.jpg',
                  title: 'Interior-Exterior Cutaway · Hillside Piers',
                  file: 'JH_Cutaway_Living.jpg',
                },
                {
                  src: '/src/assets/images/founder_workshop_kingston_1798587276383.jpg',
                  title: `${siteSettings.millName} · Timber Craftsmanship`,
                  file: 'JH_Kingston_Workshop.jpg',
                },
                {
                  src: '/src/assets/images/cassette_solid_50x98_1798588423955.jpg',
                  title: 'Specimen SO · 50×98×3.5" Solid Cassette',
                  file: 'JH_Cassette_SO_50x98.jpg',
                },
                {
                  src: '/src/assets/images/cassette_upper_50x26_1798588424519.jpg',
                  title: 'Specimen UP · 50×26×3.5" Level Clerestory',
                  file: 'JH_Cassette_UP_50x26.jpg',
                },
              ].map((asset) => (
                <figure key={asset.file} className="border border-[#E5DFD3] bg-[#FAF8F3]">
                  <div className="aspect-[16/10] overflow-hidden bg-[#EAE5DA]">
                    <img
                      src={asset.src}
                      alt={asset.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#1C1917]">{asset.title}</p>
                      <p className="font-mono text-[10px] text-[#78716C]">{asset.file}</p>
                    </div>
                    <a
                      href={asset.src}
                      download={asset.file}
                      aria-label={`Download ${asset.title}`}
                      className="p-1.5 border border-[#D4CCB9] bg-white hover:border-[#1C1917] text-[#1C1917]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          {/* Master Architectural Prompt Studio */}
          <div className="bg-white border border-[#DCD5C8] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                  Master Visualization Prompt Template
                </h2>
                <p className="text-xs text-[#57534E]">
                  Synced to your active specification ({activeSpecSystem === 'locked-timber' ? 'Locked Timber 50×90' : `${siteSettings.brandName} Live 50×98`}).
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1C1917] text-[#F7F4EE] hover:bg-[#173B31] cursor-pointer whitespace-nowrap"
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
            <p className="font-mono text-xs leading-relaxed text-[#292524] bg-[#FAF8F3] border border-[#E5DFD3] p-4">
              {masterPrompt}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
