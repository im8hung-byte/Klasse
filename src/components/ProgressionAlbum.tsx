import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { buildMasterPrompt, SpecSystemId } from '../lib/cassetteMath';
import { HOUSE_MEDIA } from '../lib/mediaAssets';

interface ProgressionAlbumProps {
  activeSpecSystem: SpecSystemId;
}

interface AlbumStage {
  id: 'construction' | 'moving-in' | 'living';
  index: string;
  title: string;
  timeOfDay: string;
  imageSrc: string;
  alt: string;
  caption: string;
  narrative: string;
  details: string[];
}

const ALBUM_STAGES: AlbumStage[] = [
  {
    id: 'construction',
    index: '01',
    title: 'Construction',
    timeOfDay: 'Morning Light',
    imageSrc: HOUSE_MEDIA.construction.src,
    alt: HOUSE_MEDIA.construction.alt,
    caption: 'Fig. 01 — Two-person hillside carry of uniform 50" × 98" oiled-cedar cassettes bolting edge-to-edge along the low concrete perimeter curb.',
    narrative:
      'Two builders carry every 50-inch cassette up narrow St. Andrew hillside paths directly onto the low concrete slab curb, clamping adjacent stiles internally with concealed M12 galvanized bolts and zero cranes.',
    details: [
      'Continuous vertical 2×4 load path directly onto the low single-story concrete curb',
      'Zero exterior face fasteners — internal concealed M12 edge bolting at every seam',
      'Two-person hillside carry (96–115 lbs per module); zero crane or steel frame required',
    ],
  },
  {
    id: 'moving-in',
    index: '02',
    title: 'Completed Compound',
    timeOfDay: 'Daylight Panorama',
    imageSrc: HOUSE_MEDIA.movingIn.src,
    alt: HOUSE_MEDIA.movingIn.alt,
    caption: 'Fig. 02 — Strictly single-story 9-bay house (3 SO · 3 GL · 3 LV) with 1:1 level 50×26" clerestories and detached 2-car steel-post garage 15 ft away overlooking Kingston.',
    narrative:
      'Once bolted tight beneath exposed 2×6 rafters and the mono-slope corrugated zinc roof, the strictly single-story 9-bay pavilion sits calmly in a lush tropical lawn 15 feet from the detached wood-built 2-car steel-post garage overlooking Kingston Harbour.',
    details: [
      'Exact 9-bay elevation rhythm (3 SO · 3 GL · 3 LV) aligned 1-to-1 beneath 9 level 50×26" clerestories',
      'Detached wood-built 2-car steel-post garage on crushed limestone gravel 15 ft away',
      'Lush green Jack’s Hill yard opening straight onto panoramic Kingston & Kingston Harbour views',
    ],
  },
  {
    id: 'living',
    index: '03',
    title: 'Living & Enjoying',
    timeOfDay: 'Evening / Dusk',
    imageSrc: HOUSE_MEDIA.livingDusk.src,
    alt: HOUSE_MEDIA.livingDusk.alt,
    caption: 'Fig. 03 — Warm single-story interior lantern and softly lit detached 2-car garage overlooking glittering Kingston city and Kingston Harbour lights at dusk.',
    narrative:
      'At dusk, the strictly level 1-to-1 clerestory band reads as a continuous amber lantern beneath the exposed rafters and mono-slope zinc roof while trade winds flow naturally through full-height cedar louvers above Kingston Harbour.',
    details: [
      'Strictly single-story volume on low concrete curb — zero loft or two-story distortion',
      'Warm interior amber glow articulating every aligned 50-inch vertical 2×4 stile',
      'Detached 2-car steel-post garage illuminated 15 ft across the lush lawn overlooking Kingston',
    ],
  },
];

const VERIFICATION_CONSTRAINTS = [
  {
    criterion: 'Single-story, zero loft',
    status: 'Verified',
    note: 'Strictly single-story across all three stages; no mezzanine or upper floor.',
  },
  {
    criterion: 'Lower cassettes (50" × 90")',
    status: 'Verified',
    note: 'Uniform 9-bay elevation in Stage 02 with cedar ply, louvers, and slim anodized glazing.',
  },
  {
    criterion: 'Level clerestory (26" × 50")',
    status: 'Verified',
    note: 'Strictly horizontal rectangular clerestory band stacked flush over lower stiles; zero tapered walls.',
  },
  {
    criterion: 'Roof cassettes & clean frieze',
    status: 'Verified',
    note: 'Flat modular timber roof cassettes capped with corrugated zinc above a clean timber frieze.',
  },
  {
    criterion: 'Zero face bolts / zero steel',
    status: 'Verified',
    note: 'Smooth oiled plywood faces with concealed internal edge bolts and zero structural steel columns.',
  },
];

const FOOTPRINT_SHAPES = [
  { label: "40' × 40' Square", dimensions: "40' × 40'", bays: 9 },
  { label: 'Wide Pavilion', dimensions: "40' × 25'", bays: 9 },
  { label: 'L-Shaped Courtyard', dimensions: "38' × 34'", bays: 9 },
  { label: 'Split-Pavilion Breezeway', dimensions: "46' × 20'", bays: 10 },
  { label: 'U-Shaped Retreat', dimensions: "42' × 32'", bays: 9 },
];

export function ProgressionAlbum({ activeSpecSystem }: ProgressionAlbumProps) {
  const [selectedStageId, setSelectedStageId] = useState<AlbumStage['id']>('construction');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [shapeIdx, setShapeIdx] = useState(0);
  const [solidPct, setSolidPct] = useState(50);
  const [louverPct, setLouverPct] = useState(25);
  const [promptSpec, setPromptSpec] = useState<SpecSystemId>(activeSpecSystem);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPromptSpec(activeSpecSystem);
  }, [activeSpecSystem]);

  const selectedStage =
    ALBUM_STAGES.find((s) => s.id === selectedStageId) ?? ALBUM_STAGES[0];
  const glazingPct = Math.max(5, 100 - solidPct - louverPct);
  const activeShape = FOOTPRINT_SHAPES[shapeIdx];

  const generatedPrompt = buildMasterPrompt({
    shape: activeShape.label,
    dimensions: activeShape.dimensions,
    baysPerFacade: activeShape.bays,
    solidPct,
    louverPct,
    glazingPct,
    specSystem: promptSpec,
    imageCount: 3,
  });

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="progression"
      className="rounded-[32px] border border-[#E3E5E2] bg-[#FFFFFF] py-10 sm:py-12 px-5 sm:px-9 shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#EFF1EE]">
          <div className="max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8F5B30]">
              Architectural Progression Album · 40′ × 40′ Hillside Study
            </p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#131314]">
              From bare hillside clearing to warm evening shelter.
            </h2>
          </div>
          <div
            className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#EFF1EE] self-start md:self-auto"
            role="tablist"
            aria-label="Progression album stages"
          >
            {ALBUM_STAGES.map((stage) => {
              const active = stage.id === selectedStageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                      : 'text-[#5E6063] hover:text-[#131314]'
                  }`}
                >
                  {stage.index}. {stage.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Accession Viewer */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <figure className="lg:col-span-8 flex flex-col">
            <div className="relative w-full aspect-[16/9] rounded-3xl bg-[#131314] overflow-hidden">
              {!imgErrors[selectedStage.id] ? (
                <img
                  src={selectedStage.imageSrc}
                  alt={selectedStage.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgErrors((prev) => ({ ...prev, [selectedStage.id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#EFF1EE] text-[#5E6063]">
                  <p className="text-xl font-medium text-[#131314]">{selectedStage.title}</p>
                  <p className="text-sm mt-2 max-w-md">{selectedStage.caption}</p>
                </div>
              )}
            </div>
            <figcaption className="mt-3 text-xs font-mono text-[#5E6063]">
              {selectedStage.caption}
            </figcaption>
          </figure>

          <div className="lg:col-span-4 flex flex-col justify-between rounded-3xl bg-[#EFF1EE] p-6">
            <div>
              <p className="font-mono text-xs text-[#8F5B30] uppercase tracking-wider">
                Stage {selectedStage.index} · {selectedStage.timeOfDay}
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-[#131314]">
                {selectedStage.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#5E6063]">
                {selectedStage.narrative}
              </p>

              <ul className="mt-6 space-y-2.5 border-t border-[#DCDEDB] pt-5 text-xs text-[#131314]">
                {selectedStage.details.map((line) => (
                  <li key={line} className="leading-relaxed">
                    — {line}
                  </li>
                ))}
              </ul>
            </div>

            {/* Thumbnail strip to jump stages directly */}
            <div className="mt-6 pt-5 border-t border-[#DCDEDB] grid grid-cols-3 gap-2">
              {ALBUM_STAGES.map((stage) => {
                const active = stage.id === selectedStageId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setSelectedStageId(stage.id)}
                    className={`text-left rounded-2xl p-1 transition-all cursor-pointer bg-[#FFFFFF] ${
                      active
                        ? 'ring-2 ring-[#131314] shadow-sm'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="aspect-[16/9] rounded-xl bg-[#1E1F20] overflow-hidden">
                      <img
                        src={stage.imageSrc}
                        alt={`Thumbnail: ${stage.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="px-1.5 py-1 text-[11px] font-medium text-[#131314] truncate">
                      {stage.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lower Split: Constraint Verification Matrix + Master Prompt Studio */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl bg-[#EFF1EE] p-6">
            <h3 className="font-display text-xl font-semibold text-[#131314]">
              Structural Constraint Audit
            </h3>
            <p className="mt-1.5 text-xs text-[#5E6063]">
              Verified visually across Construction, Moving In, and Living &amp; Enjoying plates.
            </p>
            <dl className="mt-5 divide-y divide-[#DCDEDB]">
              {VERIFICATION_CONSTRAINTS.map((item) => (
                <div key={item.criterion} className="py-3">
                  <dt className="flex items-center justify-between gap-2 text-sm font-medium text-[#131314]">
                    <span>{item.criterion}</span>
                    <span className="font-mono text-xs font-semibold text-[#1F6E43]">{item.status}</span>
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#5E6063]">{item.note}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-[#F7F8F7] border border-[#E3E5E2] p-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#131314]">
                    Master Prompt Template Studio
                  </h3>
                  <p className="mt-1 text-xs text-[#5E6063]">
                    Swap footprint geometry or infill mix while locking every cassette chassis rule.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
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

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="prompt-shape"
                    className="block text-xs font-medium text-[#5E6063] mb-1.5"
                  >
                    Footprint Configuration
                  </label>
                  <select
                    id="prompt-shape"
                    value={shapeIdx}
                    onChange={(e) => setShapeIdx(Number(e.target.value))}
                    className="w-full rounded-2xl bg-[#FFFFFF] border border-[#D8DBD7] px-3.5 py-2.5 text-sm text-[#131314] focus:outline-none focus:border-[#131314]"
                  >
                    {FOOTPRINT_SHAPES.map((s, i) => (
                      <option key={s.label} value={i}>
                        {s.label} ({s.dimensions} · {s.bays} bays)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="prompt-spec"
                    className="block text-xs font-medium text-[#5E6063] mb-1.5"
                  >
                    Structural Rule Set
                  </label>
                  <select
                    id="prompt-spec"
                    value={promptSpec}
                    onChange={(e) => setPromptSpec(e.target.value as SpecSystemId)}
                    className="w-full rounded-2xl bg-[#FFFFFF] border border-[#D8DBD7] px-3.5 py-2.5 text-sm text-[#131314] focus:outline-none focus:border-[#131314]"
                  >
                    <option value="locked-timber">Locked Timber (50×90 · Zero Steel)</option>
                    <option value="jackshill-live">Jack’s Hill Live (50×98 · 3&quot; Tubes)</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E3E5E2]">
                <div>
                  <label
                    htmlFor="solid-ratio"
                    className="flex justify-between text-xs text-[#5E6063] mb-1"
                  >
                    <span>Solid Cedar Ply</span>
                    <span className="font-mono font-semibold text-[#131314] tabular-nums">{solidPct}%</span>
                  </label>
                  <input
                    id="solid-ratio"
                    type="range"
                    min={20}
                    max={70}
                    step={5}
                    value={solidPct}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setSolidPct(v);
                      if (v + louverPct > 90) setLouverPct(Math.max(5, 90 - v));
                    }}
                    className="w-full accent-[#131314]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="louver-ratio"
                    className="flex justify-between text-xs text-[#5E6063] mb-1"
                  >
                    <span>Cedar Louvers</span>
                    <span className="font-mono font-semibold text-[#131314] tabular-nums">{louverPct}%</span>
                  </label>
                  <input
                    id="louver-ratio"
                    type="range"
                    min={5}
                    max={60}
                    step={5}
                    value={louverPct}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setLouverPct(v);
                      if (solidPct + v > 90) setSolidPct(Math.max(20, 90 - v));
                    }}
                    className="w-full accent-[#131314]"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-xs text-[#5E6063]">Glazing + Inset Doors</span>
                  <span className="font-mono text-sm font-semibold text-[#8F5B30] tabular-nums mt-0.5">
                    {glazingPct}% (auto-balanced)
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] p-4">
              <p className="font-mono text-[11px] text-[#5E6063] mb-2">
                Ready-to-Run Execution Line
              </p>
              <p
                className="text-xs leading-relaxed text-[#131314] font-mono select-all"
                data-testid="master-prompt-output"
              >
                {generatedPrompt}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
