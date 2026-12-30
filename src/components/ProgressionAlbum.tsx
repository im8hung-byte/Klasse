import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { buildMasterPrompt, SpecSystemId } from '../lib/cassetteMath';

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
    imageSrc: '/src/assets/images/stage_construction_hillside_1798583853757.jpg',
    alt: '40 by 40 foot single-story modular timber-cassette house under construction on a lush Jamaican hillside overlooking misty coastal horizon with corrugated galvanized zinc roof sheets being installed above flat roof cassettes and a strictly level clerestory band',
    caption: 'Fig. 01 — Self-supporting timber cassette shell and flat roof cassettes capped with corrugated zinc above a concrete block perimeter curb.',
    narrative:
      'Builders stage cassettes and galvanized zinc sheets directly on the compacted gravel apron, bolting uniform 50" × 90" lower bays side-to-side internally with zero steel columns and zero face fasteners.',
    details: [
      'Continuous vertical 2×4 load path from roof fascia to concrete block curb',
      'Flat modular roof cassettes capped with zinc above a clean timber frieze',
      'Two-person hillside carry; zero poured concrete walls or steel I-beams',
    ],
  },
  {
    id: 'moving-in',
    index: '02',
    title: 'Moving In',
    timeOfDay: 'Afternoon Light',
    imageSrc: '/src/assets/images/stage_moving_in_hillside_1798583856846.jpg',
    alt: 'Completed nine-bay wide 40 by 40 foot single-story modular timber-cassette house on a Jamaican hillside in warm afternoon light with a pickup truck on the gravel apron and residents carrying a rug, boxes, and chair through the open glazed inset door',
    caption: 'Fig. 02 — Nine uniform 50-inch bays across the 40-foot facade during move-in, showing the locked 50 / 25 / 25 infill rhythm.',
    narrative:
      'With the nine-bay facade closed in, the slim dark-anodized inset door opens directly onto the compacted gravel apron—allowing a utility pickup to unload furniture straight across the threshold.',
    details: [
      'Exact 9-bay elevation rhythm (9 × 50" = 37′ 6" inside the 40′ curb)',
      '50% oiled cedar ply, 25% horizontal cedar louvers, 25% glazing & doors',
      'Strictly level 26" × 50" horizontal clerestory band across all nine bays',
    ],
  },
  {
    id: 'living',
    index: '03',
    title: 'Living & Enjoying',
    timeOfDay: 'Golden Hour / Dusk',
    imageSrc: '/src/assets/images/stage_living_dusk_hillside_1798583858717.jpg',
    alt: 'Lived-in 40 by 40 foot single-story timber-cassette house at blue-hour dusk on a Jamaican hillside glowing warmly through the level clerestory and tall glazed bays with rattan furnishings inside and an evening courtyard gathering around a firepit',
    caption: 'Fig. 03 — Warm interior light reading through the level clerestory ribbon and dark-anodized glazing against coastal twilight.',
    narrative:
      'At dusk, the level clerestory band reads as a continuous lantern beneath the clean timber frieze and tight drip overhang while tropical trade winds move naturally through the louvered bays.',
    details: [
      'Single-story volume with zero loft or second-floor distortion',
      'Warm interior amber glow articulating the aligned 2×4 stile grid',
      'Indoor-outdoor hillside clearing integrated with palms and gravel terrace',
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
      className="rounded-lg border border-[#E3E1DB] bg-white py-14 px-6 sm:px-8"
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#ECEAE4]">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-[#8D592C]">
              Architectural Progression Album · 40′ × 40′ Hillside Study
            </p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0E1114]">
              From bare hillside clearing to warm evening shelter.
            </h2>
          </div>
          <div
            className="flex flex-wrap items-center gap-1 bg-[#F4F3F0] p-1 rounded-md border border-[#E3E1DB] self-start md:self-auto"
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
                  className={`px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0D1114] text-white font-semibold'
                      : 'text-[#4A4F55] hover:text-[#0E1114]'
                  }`}
                >
                  {stage.index}. {stage.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Accession Viewer */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <figure className="lg:col-span-8 flex flex-col">
            <div className="relative w-full aspect-[16/9] bg-[#DED8CA] border border-[#D4CCB9] overflow-hidden">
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
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#E4DFD2] text-[#57534E]">
                  <p className="font-serif text-xl text-[#1C1917]">{selectedStage.title}</p>
                  <p className="text-sm mt-2 max-w-md">{selectedStage.caption}</p>
                </div>
              )}
            </div>
            <figcaption className="mt-3 text-xs font-serif italic text-[#57534E]">
              {selectedStage.caption}
            </figcaption>
          </figure>

          <div className="lg:col-span-4 flex flex-col justify-between bg-[#F7F4EE] border border-[#D8D1C4] p-6">
            <div>
              <p className="font-mono text-xs text-[#57534E]">
                Stage {selectedStage.index} · {selectedStage.timeOfDay}
              </p>
              <h3 className="mt-2 text-2xl font-medium text-[#1C1917]">
                {selectedStage.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
                {selectedStage.narrative}
              </p>

              <ul className="mt-6 space-y-2.5 border-t border-[#E5DFD3] pt-5 text-xs text-[#292524]">
                {selectedStage.details.map((line) => (
                  <li key={line} className="leading-relaxed">
                    — {line}
                  </li>
                ))}
              </ul>
            </div>

            {/* Thumbnail strip to jump stages directly */}
            <div className="mt-6 pt-5 border-t border-[#E5DFD3] grid grid-cols-3 gap-2">
              {ALBUM_STAGES.map((stage) => {
                const active = stage.id === selectedStageId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setSelectedStageId(stage.id)}
                    className={`text-left border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#173B31] ring-1 ring-[#173B31]'
                        : 'border-[#D8D1C4] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="aspect-[16/9] bg-[#DED8CA] overflow-hidden">
                      <img
                        src={stage.imageSrc}
                        alt={`Thumbnail: ${stage.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="px-1.5 py-1 text-[11px] font-medium text-[#1C1917] truncate">
                      {stage.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lower Split: Constraint Verification Matrix + Ready-to-Fill Master Prompt Studio */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-[#F7F4EE] border border-[#D8D1C4] p-6">
            <h3 className="text-xl font-medium text-[#1C1917]">
              Structural Constraint Audit
            </h3>
            <p className="mt-1.5 text-xs text-[#57534E]">
              Verified visually across Construction, Moving In, and Living &amp; Enjoying plates.
            </p>
            <dl className="mt-5 divide-y divide-[#E5DFD3]">
              {VERIFICATION_CONSTRAINTS.map((item) => (
                <div key={item.criterion} className="py-3">
                  <dt className="flex items-center justify-between gap-2 text-sm font-medium text-[#1C1917]">
                    <span>{item.criterion}</span>
                    <span className="font-mono text-xs text-[#173B31]">{item.status}</span>
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#57534E]">{item.note}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7 bg-[#F7F4EE] border border-[#D8D1C4] p-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-medium text-[#1C1917]">
                    Master Prompt Template Studio
                  </h3>
                  <p className="mt-1 text-xs text-[#57534E]">
                    Swap footprint geometry or infill mix while locking every cassette chassis rule.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#173B31] text-[#F7F4EE] hover:bg-[#112C24] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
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

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="prompt-shape"
                    className="block text-xs font-medium text-[#44403C] mb-1.5"
                  >
                    Footprint Configuration
                  </label>
                  <select
                    id="prompt-shape"
                    value={shapeIdx}
                    onChange={(e) => setShapeIdx(Number(e.target.value))}
                    className="w-full bg-white border border-[#D4CCB9] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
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
                    className="block text-xs font-medium text-[#44403C] mb-1.5"
                  >
                    Structural Rule Set
                  </label>
                  <select
                    id="prompt-spec"
                    value={promptSpec}
                    onChange={(e) => setPromptSpec(e.target.value as SpecSystemId)}
                    className="w-full bg-white border border-[#D4CCB9] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                  >
                    <option value="locked-timber">Locked Timber (50×90 · Zero Steel)</option>
                    <option value="jackshill-live">Jack’s Hill Live (50×98 · 3" Tubes)</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E5DFD3]">
                <div>
                  <label
                    htmlFor="solid-ratio"
                    className="flex justify-between text-xs text-[#44403C] mb-1"
                  >
                    <span>Solid Cedar Ply</span>
                    <span className="font-mono tabular-nums">{solidPct}%</span>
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
                    className="w-full accent-[#173B31]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="louver-ratio"
                    className="flex justify-between text-xs text-[#44403C] mb-1"
                  >
                    <span>Cedar Louvers</span>
                    <span className="font-mono tabular-nums">{louverPct}%</span>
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
                    className="w-full accent-[#173B31]"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-xs text-[#44403C]">Glazing + Inset Doors</span>
                  <span className="font-mono text-sm font-medium text-[#173B31] tabular-nums mt-0.5">
                    {glazingPct}% (auto-balanced)
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 bg-white border border-[#DCD5C8] p-4">
              <p className="font-mono text-[11px] text-[#57534E] mb-2">
                Ready-to-Run Execution Line
              </p>
              <p
                className="text-xs leading-relaxed text-[#292524] font-mono select-all"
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
