import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Compass,
  Download,
  Lock,
  Repeat,
  Ruler,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  createInitialConfig,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  SpecSystemId,
} from '../lib/cassetteMath';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { CASSETTE_STUDIO_PHOTOS, HOUSE_MEDIA } from '../lib/mediaAssets';
import {
  DossierCategory,
  DossierDrawingTab,
  filterProjectDossiers,
  generateProjectDossierText,
  getDossierPrice,
  ProjectDossier,
  SENSORY_MATERIALS,
} from '../lib/projectDossiers';
import { PhasedGrowthComparator } from './PhasedGrowthComparator';
import { ProgressionAlbum } from './ProgressionAlbum';

interface MonographHomeProps {
  activeSpecSystem: SpecSystemId;
  siteSettings: SiteSettings;
  onOpenBuilder: (presetId?: PresetId) => void;
  onOpenCatalogue: (code?: PieceCode) => void;
  onOpenBrief: () => void;
  onOpenLibrary: () => void;
  onOpenTrack: () => void;
  onOpenStaffPortal: () => void;
}

const HERO_PLATES = [
  {
    id: 'flagship',
    label: 'Single-Story Compound · Kingston',
    asset: HOUSE_MEDIA.baseFlagship,
  },
  {
    id: 'interior',
    label: 'Interior · 50" Cassette Hall',
    asset: HOUSE_MEDIA.interiorVista,
  },
  {
    id: 'dusk',
    label: 'Evening · Kingston Harbour',
    asset: HOUSE_MEDIA.livingDusk,
  },
];

const CORE_CASSETTES: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF'];

export function MonographHome({
  activeSpecSystem,
  siteSettings,
  onOpenBuilder,
  onOpenCatalogue,
  onOpenBrief,
  onOpenLibrary,
  onOpenTrack,
  onOpenStaffPortal,
}: MonographHomeProps) {
  const [heroIdx, setHeroIdx] = useState(0);
  const [showBlueprintDatum, setShowBlueprintDatum] = useState(false);
  const [activeChapter, setActiveChapter] = useState<string>('#section-cassettes');
  const [dossierFilter, setDossierFilter] = useState<DossierCategory>('all');
  const [drawingTabs, setDrawingTabs] = useState<Record<string, DossierDrawingTab>>({});
  const activeHero = HERO_PLATES[heroIdx];
  const visibleDossiers = filterProjectDossiers(dossierFilter);

  useEffect(() => {
    const ids = [
      'section-cassettes',
      'section-materials',
      'section-comparator',
      'section-dossiers',
      'section-progression',
      'section-mill',
    ];
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveChapter(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: '-22% 0px -58% 0px', threshold: [0.1, 0.35] },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const getDrawingTab = (id: string): DossierDrawingTab => drawingTabs[id] ?? 'photo';
  const setDrawingTab = (id: string, tab: DossierDrawingTab) =>
    setDrawingTabs((prev) => ({ ...prev, [id]: tab }));

  const handleDownloadDossier = (dossier: ProjectDossier) => {
    const content = generateProjectDossierText(dossier, siteSettings);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dossier.id}-architectural-dossier.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#F7F8F7]">
      {/* === 1. GOOGLE CARBON EXPRESSIVE HERO (SOFT ORGANIC RADII · ZERO BLUE) === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
        <div className="max-w-4xl mx-auto text-center space-y-3">
          <p className="font-mono text-xs text-[#5E6063]">
            {[siteSettings.studioName, siteSettings.locationLabel, siteSettings.editionLabel]
              .filter(Boolean)
              .join(' · ')}
          </p>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-[50px] font-bold tracking-[-0.03em] text-[#131314] leading-[1.04]">
            {siteSettings.heroHeadline}
          </h1>

          <p className="text-sm sm:text-[15px] text-[#5E6063] max-w-2xl mx-auto leading-relaxed">
            {siteSettings.heroSubheadline}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenBuilder('base')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] shadow-[0_8px_24px_-8px_rgba(19,19,20,0.4)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Box className="w-4 h-4 text-[#D9A77A]" aria-hidden="true" />
              Open 3D Configurator
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onOpenCatalogue()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold bg-[#FFFFFF] border border-[#D8DBD7] text-[#131314] hover:bg-[#EFF1EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore Cassette Index
            </button>
          </div>
        </div>

        {/* Sculptural Rounded Panorama Showcase Container */}
        <div className="mt-5 rounded-[32px] bg-[#FFFFFF] border border-[#E3E5E2] p-2 sm:p-2.5 shadow-[0_20px_56px_-28px_rgba(19,19,20,0.16)]">
          <div className="relative h-[300px] sm:h-[400px] lg:h-[475px] w-full rounded-[24px] overflow-hidden bg-[#131314]">
            <img
              src={activeHero.asset.src}
              alt={activeHero.asset.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[50%_72%] transition-opacity duration-500"
            />

            {/* Optional Architectural Blueprint Datum Overlay */}
            {showBlueprintDatum && (
              <div
                className="absolute inset-0 bg-[#131314]/35 pointer-events-none transition-opacity"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 1200 550"
                  preserveAspectRatio="none"
                  className="w-full h-full"
                >
                  {/* Vertical 50-inch bay rhythm guides */}
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
                    const x = 420 + i * 74;
                    return (
                      <line
                        key={i}
                        x1={x}
                        y1={140}
                        x2={x}
                        y2={475}
                        stroke="#F2F3F1"
                        strokeOpacity="0.45"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                      />
                    );
                  })}
                  {/* Clerestory strictly level datum line */}
                  <line
                    x1={420}
                    y1={245}
                    x2={1086}
                    y2={245}
                    stroke="#D9A77A"
                    strokeWidth="2"
                  />
                  {/* Overall span dimension bracket */}
                  <line x1={420} y1={122} x2={1086} y2={122} stroke="#F2F3F1" strokeWidth="1.5" />
                  <line x1={420} y1={114} x2={420} y2={130} stroke="#F2F3F1" strokeWidth="1.5" />
                  <line x1={1086} y1={114} x2={1086} y2={130} stroke="#F2F3F1" strokeWidth="1.5" />
                  <rect x={630} y={104} width={246} height={26} rx={13} fill="#131314" fillOpacity="0.88" />
                  <text
                    x={753}
                    y={121}
                    textAnchor="middle"
                    fill="#F2F3F1"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    9 × 50&quot; BAYS · 37.5 FT SPAN
                  </text>

                  {/* Clerestory datum callout */}
                  <rect x={770} y={214} width={274} height={24} rx={12} fill="#131314" fillOpacity="0.88" />
                  <text
                    x={907}
                    y={230}
                    textAnchor="middle"
                    fill="#D9A77A"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    STRICTLY LEVEL 50×26&quot; CLERESTORY
                  </text>

                  {/* 15-ft detached garage separation callout on flagship view */}
                  {heroIdx === 0 && (
                    <g>
                      <line x1={270} y1={390} x2={420} y2={390} stroke="#D9A77A" strokeWidth="2" />
                      <line x1={270} y1={380} x2={270} y2={400} stroke="#D9A77A" strokeWidth="2" />
                      <line x1={420} y1={380} x2={420} y2={400} stroke="#D9A77A" strokeWidth="2" />
                      <rect x={256} y={356} width={178} height={24} rx={12} fill="#131314" fillOpacity="0.88" />
                      <text
                        x={345}
                        y={372}
                        textAnchor="middle"
                        fill="#F2F3F1"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        15 FT DETACHED GARAGE
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            )}

            {/* Top-Right Blueprint Datum & Plate Counter Control */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBlueprintDatum((v) => !v)}
                aria-pressed={showBlueprintDatum}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium backdrop-blur-md transition-all cursor-pointer whitespace-nowrap ${
                  showBlueprintDatum
                    ? 'bg-[#F2F3F1] text-[#131314] font-semibold shadow-sm'
                    : 'bg-[#131314]/82 text-[#F2F3F1] border border-white/15 hover:bg-[#131314]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
                {showBlueprintDatum ? 'Hide 50" Datum' : 'Show 50" Datum'}
              </button>
              <span className="hidden sm:inline-flex items-center px-3 py-2 rounded-full bg-[#131314]/78 border border-white/12 font-mono text-[11px] text-[#F2F3F1] tabular-nums">
                0{heroIdx + 1} / 0{HERO_PLATES.length}
              </span>
            </div>
          </div>

          <div className="px-3 sm:px-5 pt-4 pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-[11px] font-medium text-[#8F5B30]">
                {activeHero.asset.dimensions}
              </p>
              <p className="text-xs sm:text-[13px] text-[#131314] font-medium leading-snug">
                {activeHero.asset.caption}
              </p>
            </div>

            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#EFF1EE] self-start lg:self-auto shrink-0"
              role="tablist"
              aria-label="Architectural gallery views"
            >
              {HERO_PLATES.map((plate, idx) => (
                <button
                  key={plate.id}
                  type="button"
                  role="tab"
                  aria-selected={heroIdx === idx}
                  onClick={() => setHeroIdx(idx)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    heroIdx === idx
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                      : 'text-[#5E6063] hover:text-[#131314]'
                  }`}
                >
                  {plate.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Floating Tonal 4-Card Metric Strip (Opposite of Hairline Spreadsheets) */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {[
            {
              value: activeSpecSystem === 'locked-timber' ? '50 × 90 × 3.5"' : '50 × 98 × 3.5"',
              label: activeSpecSystem === 'locked-timber' ? 'Locked Timber Cassette' : 'Live Spec Cassette',
              sub: '0.502" dado · KD SYP #2 frame',
            },
            {
              value: '≤ 115 lbs',
              label: 'Two-Person Hillside Carry',
              sub: 'Zero crane on steep mountain tracks',
            },
            {
              value: '0 Face Bolts',
              label: 'Concealed M12 Edge Joinery',
              sub: 'Unbroken oiled cedar face exterior',
            },
            {
              value: '100% Reversible',
              label: 'Unbolt, Swap or Relocate',
              sub: 'Bay-by-bay interchangeable hardware',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-3xl bg-[#FFFFFF] border border-[#E3E5E2] p-5 sm:p-6 space-y-1.5 shadow-[0_6px_24px_-16px_rgba(19,19,20,0.1)]"
            >
              <p className="font-mono text-base sm:text-lg font-semibold text-[#131314] tabular-nums">
                {stat.value}
              </p>
              <p className="text-xs font-semibold text-[#131314]">{stat.label}</p>
              <p className="text-[11px] text-[#5E6063]">{stat.sub}</p>
            </div>
          ))}
        </div>

        {/* Soft Tonal Chapter Wayfinder with Live Scroll-Spy */}
        <nav
          aria-label="Page sections"
          className="mt-6 rounded-full bg-[#EFF1EE] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#5E6063]"
        >
          <span className="font-mono text-[11px] font-medium text-[#8F5B30]">On this page</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              ['#section-cassettes', '01. Cassettes'],
              ['#section-materials', '02. Materials'],
              ['#section-comparator', '03. Matrix & Equity'],
              ['#section-dossiers', '04. Dossiers'],
              ['#section-progression', '05. Progression'],
              ['#section-mill', '06. Mill'],
            ].map(([href, label]) => {
              const isActive = activeChapter === href;
              return (
                <a
                  key={href}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveChapter(href);
                    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                      : 'text-[#5E6063] hover:text-[#131314] hover:bg-white/70'
                  }`}
                >
                  {label}
                </a>
              );
            })}
          </div>
        </nav>
      </section>

      {/* === 2. HARDWARE GALLERY: THE 6 CORE TIMBER CASSETTES === */}
      <section id="section-cassettes" className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-medium text-[#8F5B30]">
              Precision Architectural Hardware · Honed Specimens
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] leading-[1.08]">
              Eight modular cassettes. Infinite hillside architecture.
            </h2>
            <p className="text-sm sm:text-base text-[#5E6063] leading-relaxed">
              Six core architectural types featured below—plus Cedar Louver (LV) and Service Utility (SV) in the full 8-cassette index—all sharing one disciplined 50-inch chassis milled to ±0.015 inch tolerance.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenCatalogue()}
            className="inline-flex items-center gap-1.5 self-start md:self-auto px-5 py-3 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
          >
            View All 8 Cassettes &amp; Requisition
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CORE_CASSETTES.map((code) => {
            const piece = PIECE_CATALOGUE[code];
            const photo = CASSETTE_STUDIO_PHOTOS[code];
            const price = siteSettings.piecePrices[code] ?? piece.priceJmd;
            return (
              <article
                key={code}
                className="group rounded-[28px] bg-[#FFFFFF] border border-[#E3E5E2] p-2.5 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_42px_-24px_rgba(19,19,20,0.2)]"
              >
                <div>
                  <div
                    className={`aspect-[4/3] rounded-[20px] overflow-hidden relative ${
                      code === 'DR' || code === 'LV'
                        ? 'bg-[#EAECE9]'
                        : 'bg-[#EFF1EE]'
                    }`}
                  >
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full transition-transform duration-500 ${
                        code === 'DR' || code === 'LV'
                          ? 'object-contain group-hover:scale-[1.02]'
                          : 'object-cover group-hover:scale-[1.03]'
                      }`}
                    />
                  </div>

                  <div className="px-3 pt-4 pb-3 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-[#8F5B30]">
                          {code}
                        </span>
                        <h3 className="font-display text-base font-semibold text-[#131314]">
                          {piece.name}
                        </h3>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#131314] tabular-nums">
                        {formatMoney(price, siteSettings)}
                      </span>
                    </div>

                    <p className="font-mono text-[11px] text-[#5E6063]">
                      {photo.dimensions} · {piece.weightLbs} lbs
                    </p>

                    <p className="text-xs text-[#5E6063] leading-relaxed">
                      {photo.caption}
                    </p>
                  </div>
                </div>

                <div className="mt-2 px-4 py-3 rounded-[18px] bg-[#EFF1EE] flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#5E6063] truncate">
                    {piece.useCase}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenCatalogue(code)}
                    aria-label={`Inspect ${piece.name} (${code}) specification`}
                    className="text-xs font-semibold text-[#131314] hover:text-[#8F5B30] transition-colors cursor-pointer whitespace-nowrap ml-2"
                  >
                    Spec →
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Google Carbon Sculptural Dark Lifecycle Strip */}
        <div className="mt-8 rounded-[32px] bg-[#131314] text-[#F2F3F1] border border-white/[0.08] p-7 sm:p-10 shadow-[0_20px_52px_-24px_rgba(19,19,20,0.45)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-white/10">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#D9A77A]">
                <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                <span>100% Bolted Interchangeability</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Unbolt a fence. Build a pavilion. Move it to a new ridge.
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#C4C7C5] max-w-md leading-relaxed">
              Because every cassette bolts side-to-side internally with concealed M12 hardware, your timber equity never locks into demolition waste.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['01', 'Starter Fence Run', 'Deploy 4–6 solid cassettes along a property line or terrace privacy screen.'],
              ['02', 'Mini 20×20 Studio', 'Unbolt your fence modules and add glazed bays, door, clerestory, and zinc roof.'],
              ['03', 'Base 9×7 Residence', 'Expand along the 50-inch grid—swap solid bays for cedar louvers or panoramic glass anytime.'],
              ['04', 'Unbolt & Relocate', 'Disassemble with a 19mm box wrench and two-person carry every piece to a new lot.'],
            ].map(([step, title, desc]) => (
              <div key={step} className="rounded-2xl bg-[#1E1F20] p-5 space-y-1.5">
                <p className="font-mono text-xs font-semibold text-[#D9A77A]">{step}</p>
                <p className="font-display text-base font-semibold text-white">{title}</p>
                <p className="text-xs text-[#C4C7C5] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* === 2.5 SENSORY MATERIAL VOCABULARY === */}
      <section id="section-materials" className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pb-12">
        <div className="rounded-[32px] bg-[#EFF1EE] p-7 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
            <div className="max-w-2xl space-y-1.5">
              <p className="font-mono text-xs font-medium text-[#8F5B30]">
                Material Honesty · Primary Surfaces
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#131314] tracking-tight">
                Oiled cedar, corrugated zinc, and crushed limestone.
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#5E6063] max-w-md leading-relaxed">
              Every exterior plane is chosen for Jamaican sun, trade-wind humidity, and straightforward owner maintenance—never concealed behind disposable cladding.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SENSORY_MATERIALS.map((mat) => (
              <div key={mat.id} className="rounded-3xl bg-[#FFFFFF] border border-[#E3E5E2] p-6 space-y-3">
                <div className="flex items-center gap-3.5">
                  <span
                    className="w-11 h-11 rounded-2xl border border-[#131314]/15 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${mat.swatchHex} 0%, ${mat.accentHex} 100%)`,
                    }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-mono text-[11px] font-medium text-[#8F5B30]">
                      {mat.code}
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#131314]">
                      {mat.name}
                    </h3>
                  </div>
                </div>
                <p className="font-mono text-[11px] text-[#5E6063]">{mat.origin}</p>
                <p className="text-xs text-[#3C3E40] leading-relaxed">{mat.sensoryNote}</p>
                <p className="text-[11px] text-[#5E6063] pt-3 border-t border-[#EFF1EE] leading-relaxed">
                  <strong className="text-[#131314] font-semibold">Weathering: </strong>
                  {mat.agingBehavior}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* === 2.8 INTERACTIVE STRUCTURE MATRIX & PHASED TIMBER EQUITY SIMULATOR === */}
      <PhasedGrowthComparator
        activeSpecSystem={activeSpecSystem}
        siteSettings={siteSettings}
        onOpenBuilder={(presetId) => onOpenBuilder(presetId)}
      />

      {/* === 3. PROJECT & REPURPOSE ARCHIVE === */}
      <section id="section-dossiers" className="scroll-mt-20 py-12 sm:py-14">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-medium text-[#8F5B30]">
                Project Archive &amp; Architectural Dossiers · {siteSettings.currencyCode} Ex-Yard
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] leading-[1.08]">
                Mini, Base, Front, Hall &amp; Repurpose Kits.
              </h2>
              <p className="text-xs sm:text-sm text-[#5E6063] leading-relaxed">
                Filter complete structures or modular starter kits, inspect schematic elevations and sections, download a full dossier, or launch directly in 3D.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#EFF1EE]"
                role="tablist"
                aria-label="Filter project dossiers"
              >
                {(
                  [
                    ['all', 'All (6)'],
                    ['residence', 'Residences'],
                    ['pavilion', 'Pavilions'],
                    ['repurpose', 'Repurpose Kits'],
                  ] as const
                ).map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={dossierFilter === cat}
                    onClick={() => setDossierFilter(cat)}
                    className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      dossierFilter === cat
                        ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                        : 'text-[#5E6063] hover:text-[#131314]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onOpenBuilder('base')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
                3D Studio
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleDossiers.map((dossier) => {
              const activeTab = getDrawingTab(dossier.id);
              const photo = HOUSE_MEDIA[dossier.photoKey];
              const listedPrice = getDossierPrice(dossier, siteSettings);
              const bayCount = Math.min(9, Math.max(4, dossier.baysX));

              return (
                <article
                  key={dossier.id}
                  className="rounded-[28px] bg-[#FFFFFF] border border-[#E3E5E2] p-2.5 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_42px_-24px_rgba(19,19,20,0.18)]"
                >
                  <div>
                    {/* Visual Stage: Photo / Elevation / Section Switcher */}
                    <div className="relative aspect-[16/10] rounded-[20px] bg-[#EFF1EE] overflow-hidden">
                      {activeTab === 'photo' && (
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}

                      {activeTab === 'elevation' && (() => {
                        const isRepurpose = dossier.category === 'repurpose';
                        const isDeckKit = dossier.id === 'jh-06-deck';
                        const frontBays = isRepurpose
                          ? isDeckKit
                            ? (['LV', 'LV', 'LV', 'LV'] as const)
                            : Array.from({ length: bayCount }, () => 'SO' as const)
                          : createInitialConfig(dossier.presetId, 'locked-timber').walls.front;
                        const count = frontBays.length;
                        const bw = 310 / Math.max(1, count);
                        return (
                          <div className="w-full h-full bg-[#F7F8F7] pt-11 pb-3 px-4 flex flex-col justify-between">
                            <div className="flex items-center justify-between font-mono text-[9.5px] text-[#5E6063] px-1">
                              <span>FRONT ELEVATION · {count} × 50&quot; BAYS</span>
                              <span>
                                {isRepurpose ? 'H: 98" MODULAR KIT' : 'H: 90" + 26" LEVEL CLERESTORY'}
                              </span>
                            </div>
                            <svg
                              viewBox="0 0 360 124"
                              className="w-full h-auto max-h-[118px]"
                              role="img"
                              aria-label={`${dossier.name} true bay-by-bay front elevation`}
                            >
                              {!isRepurpose && (
                                <>
                                  {/* Strictly level mono-slope corrugated zinc roof fascia above timber frieze */}
                                  <rect x="14" y="18" width="332" height="5" fill="#8C939A" stroke="#131314" strokeWidth="1" />
                                  <rect x="20" y="23" width="320" height="5" fill="#B6804A" stroke="#7B4F28" strokeWidth="0.9" />
                                  {/* Strictly level 50×26" upper clerestory row */}
                                  {frontBays.map((_, idx) => (
                                    <rect
                                      key={`up-${idx}`}
                                      x={25 + idx * bw}
                                      y={28}
                                      width={bw - 2}
                                      height={18}
                                      fill="#DCE4E8"
                                      stroke="#7B4F28"
                                      strokeWidth="1"
                                    />
                                  ))}
                                </>
                              )}
                              {frontBays.map((code, idx) => {
                                const x = 25 + idx * bw;
                                const w = bw - 2;
                                const fill =
                                  code === 'GL'
                                    ? '#E2E9EC'
                                    : code === 'DR'
                                      ? '#B88450'
                                      : code === 'LV'
                                        ? '#C7935E'
                                        : '#D5A776';
                                return (
                                  <g key={`lw-${idx}`}>
                                    <rect
                                      x={x}
                                      y={isRepurpose ? 34 : 47}
                                      width={w}
                                      height={isRepurpose ? 70 : 57}
                                      fill={fill}
                                      stroke="#6E4420"
                                      strokeWidth="1"
                                    />
                                    {code === 'LV' &&
                                      Array.from({ length: 6 }).map((__, li) => (
                                        <line
                                          key={li}
                                          x1={x + 2}
                                          y1={(isRepurpose ? 42 : 55) + li * 8}
                                          x2={x + w - 2}
                                          y2={(isRepurpose ? 42 : 55) + li * 8}
                                          stroke="#6E4420"
                                          strokeWidth="0.85"
                                        />
                                      ))}
                                    {code === 'DR' && (
                                      <circle cx={x + w - 6} cy={isRepurpose ? 70 : 77} r="1.6" fill="#2A1D12" />
                                    )}
                                    <text
                                      x={x + w / 2}
                                      y={100}
                                      textAnchor="middle"
                                      fill="#3C2A1A"
                                      fontSize="6.5"
                                      fontWeight="600"
                                      fontFamily="monospace"
                                    >
                                      {code}
                                    </text>
                                  </g>
                                );
                              })}
                              <rect x="16" y="104" width="328" height="10" fill="#CFCBC2" stroke="#5E6063" strokeWidth="1" />
                            </svg>
                            <p className="font-mono text-[9px] text-[#5E6063] px-1 leading-snug">
                              {dossier.elevationNote}
                            </p>
                          </div>
                        );
                      })()}

                      {activeTab === 'section' && (
                        <div className="w-full h-full bg-[#F7F8F7] pt-11 pb-3.5 px-4 flex flex-col justify-between">
                          <div className="flex items-center justify-between font-mono text-[9.5px] text-[#5E6063] px-1">
                            <span>CROSS SECTION · LOAD PATH</span>
                            <span>MONO-SLOPE 2% REAR FALL</span>
                          </div>
                          <svg
                            viewBox="0 0 360 124"
                            className="w-full h-auto max-h-[120px]"
                            role="img"
                            aria-label={`${dossier.name} architectural cross section`}
                          >
                            <polygon points="44,12 318,32 318,39 44,19" fill="#9AA0A6" stroke="#131314" strokeWidth="1" />
                            <circle cx="322" cy="38" r="4" fill="#5E6063" />
                            <rect x="64" y="25" width="12" height="19" fill="#ECEEEB" stroke="#8F5B30" strokeWidth="1" />
                            <rect x="284" y="36" width="12" height="16" fill="#ECEEEB" stroke="#8F5B30" strokeWidth="1" />
                            <rect x="64" y="44" width="12" height="58" fill="#DFC39F" stroke="#7B4F28" strokeWidth="1" />
                            <rect x="284" y="52" width="12" height="50" fill="#DFC39F" stroke="#7B4F28" strokeWidth="1" />
                            <path d="M 96 78 Q 180 68 260 50" fill="none" stroke="#1F6E43" strokeWidth="1.2" strokeDasharray="4 3" />
                            <rect x="52" y="102" width="256" height="10" fill="#CFCBC2" stroke="#5E6063" strokeWidth="1" />
                            <line x1="16" y1="114" x2="344" y2="114" stroke="#8F5B30" strokeWidth="1" strokeDasharray="2 3" />
                          </svg>
                          <p className="font-mono text-[9.5px] text-[#5E6063] px-1 truncate">
                            {dossier.sectionNote}
                          </p>
                        </div>
                      )}

                      {/* Google Carbon Pill Drawing Switcher */}
                      <div className="absolute top-3 left-3 inline-flex items-center p-0.5 rounded-full bg-[#131314]/88 border border-white/15">
                        {(
                          [
                            ['photo', 'Plate'],
                            ['elevation', 'Elevation'],
                            ['section', 'Section'],
                          ] as const
                        ).map(([tabKey, tabLabel]) => (
                          <button
                            key={tabKey}
                            type="button"
                            onClick={() => setDrawingTab(dossier.id, tabKey)}
                            className={`px-3 py-1 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                              activeTab === tabKey
                                ? 'bg-[#F2F3F1] text-[#131314] font-semibold'
                                : 'text-[#C4C7C5] hover:text-white'
                            }`}
                          >
                            {tabLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Spec Card Body */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="font-mono text-[10px] font-medium text-[#8F5B30]">
                            {dossier.archiveNumber}
                          </p>
                          <h3 className="font-display text-lg font-semibold text-[#131314] mt-0.5">
                            {dossier.name}
                          </h3>
                        </div>
                        <span className="font-mono text-base font-semibold text-[#131314] tabular-nums">
                          {formatMoney(listedPrice, siteSettings)}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#EFF1EE] px-3.5 py-2.5 space-y-0.5 font-mono text-[11px]">
                        <p className="text-[#131314] font-medium">{dossier.spanLabel}</p>
                        <p className="text-[#5E6063]">
                          {dossier.wallPieces} wall pcs · {dossier.totalPieces} total · {dossier.frameRule}
                        </p>
                      </div>

                      <p className="text-xs text-[#3C3E40] leading-relaxed">
                        {dossier.summary}
                      </p>

                      <p className="text-[11px] text-[#5E6063] leading-relaxed pt-2 border-t border-[#EFF1EE]">
                        <span className="font-mono text-[10px] text-[#131314] font-semibold">
                          Exclusions:{' '}
                        </span>
                        {dossier.exclusions}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-3 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBuilder(dossier.presetId)}
                      className="flex-1 py-2.5 px-4 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
                    >
                      Configure in 3D →
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadDossier(dossier)}
                      aria-label={`Download ${dossier.name} dossier`}
                      className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Dossier
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* === 4. HILLSIDE PROGRESSION ALBUM === */}
      <section id="section-progression" className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-12">
        <ProgressionAlbum activeSpecSystem={activeSpecSystem} />
      </section>

      {/* === 5. MILL CRAFT, MONOGRAPH & CLIENT PORTAL SPLIT === */}
      <section id="section-mill" className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 relative min-h-[360px] rounded-[32px] overflow-hidden bg-[#131314] shadow-[0_18px_48px_-24px_rgba(19,19,20,0.3)]">
            <img
              src={HOUSE_MEDIA.kingstonWorkshop.src}
              alt={HOUSE_MEDIA.kingstonWorkshop.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-[#131314]/88 border border-white/10 p-4">
              <p className="font-mono text-[10px] text-[#D9A77A]">
                {siteSettings.millName} · {siteSettings.studioName}
              </p>
              <p className="text-xs text-white font-medium mt-0.5">
                {HOUSE_MEDIA.kingstonWorkshop.caption}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-[32px] bg-[#FFFFFF] border border-[#E3E5E2] p-7 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <p className="font-mono text-xs font-medium text-[#8F5B30]">
                Direct Mill-to-Site Stewardship
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] leading-tight">
                {siteSettings.locationLabel
                  ? `Milled for ${siteSettings.locationLabel}. Built for generations.`
                  : 'Milled in Jamaica. Built for generations.'}
              </h2>
              <p className="text-sm text-[#5E6063] leading-relaxed">
                Read the complete architectural monograph, inspect structural joinery drawings, track an active mill build, or enter the protected operations console.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onOpenBrief}
                className="w-full flex items-center justify-between px-5 py-3.5 rounded-full bg-[#131314] hover:bg-[#282A2C] text-xs font-semibold text-[#F2F3F1] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#D9A77A]" aria-hidden="true" />
                  10-Picture Architect Guide &amp; Builder Brief
                </span>
                <ArrowRight className="w-4 h-4 text-white/80" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenLibrary}
                className="w-full flex items-center justify-between px-5 py-3.5 rounded-full bg-[#EFF1EE] hover:bg-[#E3E5E2] text-xs font-semibold text-[#131314] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                  Read Monograph &amp; Founder Chronicle
                </span>
                <ArrowRight className="w-4 h-4 text-[#5E6063]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenTrack}
                className="w-full flex items-center justify-between px-5 py-3.5 rounded-full bg-[#EFF1EE] hover:bg-[#E3E5E2] text-xs font-semibold text-[#131314] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#1F6E43]" aria-hidden="true" />
                  Track Your Build Allotment
                </span>
                <ArrowRight className="w-4 h-4 text-[#5E6063]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenStaffPortal}
                className="w-full flex items-center justify-between px-5 py-3.5 rounded-full bg-[#FFFFFF] border border-[#D8DBD7] hover:bg-[#131314] hover:text-white hover:border-[#131314] text-xs font-medium text-[#131314] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Staff &amp; Mill Operations Console
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
