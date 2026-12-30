import { useState } from 'react';
import { ArrowRight, BookOpen, Compass, Layers, Repeat, Ruler, ShieldCheck } from 'lucide-react';
import {
  HOUSE_PRESETS,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  SpecSystemId,
} from '../lib/cassetteMath';
import { CASSETTE_STUDIO_PHOTOS, HOUSE_MEDIA } from '../lib/mediaAssets';
import {
  formatMoney,
  getEffectivePiecePrice,
  getEffectivePresetPrice,
  SiteSettings,
} from '../lib/siteSettings';
import { ProgressionAlbum } from './ProgressionAlbum';

interface MonographHomeProps {
  specSystem: SpecSystemId;
  siteSettings: SiteSettings;
  onOpenBuilder: (presetId?: PresetId) => void;
  onOpenCatalogue: () => void;
  onOpenBooks: () => void;
  onOpenTrackOrder: () => void;
  onRequestBuild: (presetId: PresetId) => void;
  onSwitchSpecSystem: (spec: SpecSystemId) => void;
}

const HERO_PLATES: {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  presetId: PresetId;
  src: string;
  alt: string;
  dims: string;
}[] = [
  {
    id: 'base',
    index: '01',
    title: 'Base Residence',
    subtitle: '9 × 7 Bays · 40-ft Span',
    priceLabel: 'J$2,658,660',
    presetId: 'base',
    src: HOUSE_MEDIA.baseFlagship.src,
    alt: HOUSE_MEDIA.baseFlagship.alt,
    dims: '38 wall pieces · 6 upper clerestories · mono-slope zinc',
  },
  {
    id: 'mini',
    index: '02',
    title: 'Mini Pavilion',
    subtitle: '20 × 20 ft · Veranda Slab',
    priceLabel: 'J$830,578',
    presetId: 'mini',
    src: HOUSE_MEDIA.miniVeranda.src,
    alt: HOUSE_MEDIA.miniVeranda.alt,
    dims: '14 wall pieces · 26 pieces total · slab or pier base',
  },
  {
    id: 'cutaway',
    index: '03',
    title: 'Cutaway Living',
    subtitle: '7 × 4 Hall · Pier Elevation',
    priceLabel: 'J$1,532,944',
    presetId: 'hall',
    src: HOUSE_MEDIA.cutawayLiving.src,
    alt: HOUSE_MEDIA.cutawayLiving.alt,
    dims: '29 wall pieces · open birch interior · trade-wind louvers',
  },
];

const ANATOMY_CODES: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF'];

const INTERCHANGE_PHASES = [
  {
    step: '01',
    label: 'Starter Fence',
    detail: 'Bolt 3–5 solid cassettes edge-to-edge as a working perimeter wall on day one.',
  },
  {
    step: '02',
    label: 'Mini Pavilion (20×20)',
    detail: 'Unbolt the fence panels to enclose a 14-piece studio with level 50×26" clerestory.',
  },
  {
    step: '03',
    label: 'Base Residence (40-ft)',
    detail: 'Swap solid bays for louvers or glazing and add bays without cutting the zinc roof.',
  },
  {
    step: '04',
    label: 'Zero-Waste Relocation',
    detail: 'Remove internal M12 edge bolts with a 19mm wrench; carry every cassette to a new ridge.',
  },
];

const FEATURED_COLLECTION: {
  presetId: PresetId;
  photo: string;
  alt: string;
  tag: string;
  priceJmd: number;
  dims: string;
  pieces: string;
  takeoff: string;
  note: string;
}[] = [
  {
    presetId: 'mini',
    photo: HOUSE_MEDIA.miniVeranda.src,
    alt: HOUSE_MEDIA.miniVeranda.alt,
    tag: '20 × 20 ft Studio',
    priceJmd: 830578,
    dims: '20 × 20 ft inside veranda',
    pieces: '14 wall pieces · 26 total',
    takeoff: '10 ply sheets · 22 sticks 2×4×16 · 56 M12 bolts · 12 zinc sheets',
    note: 'Compact four-bay studio on concrete slab curb or piers. Flush plywood, clear glass, and inset entry door aligned under a level 50×26" clerestory.',
  },
  {
    presetId: 'hall',
    photo: HOUSE_MEDIA.cutawayLiving.src,
    alt: HOUSE_MEDIA.cutawayLiving.alt,
    tag: '7 × 4 Daylit Hall',
    priceJmd: 1532944,
    dims: '29.2 × 16.7 ft clear hall',
    pieces: '29 wall pieces · long glass facade',
    takeoff: '22 ply sheets · 46 sticks 2×4×16 · 116 M12 bolts · 20 zinc sheets',
    note: 'Generous open-plan kitchen, dining, and studio pavilion with full-height hillside glazing, horizontal cedar louvers, and exposed 2×6 rafters.',
  },
  {
    presetId: 'base',
    photo: HOUSE_MEDIA.baseFlagship.src,
    alt: HOUSE_MEDIA.baseFlagship.alt,
    tag: '9 × 7 Flagship Home',
    priceJmd: 2658660,
    dims: '40-ft span · 9 × 7 bays',
    pieces: '38 wall pieces · 6 front uppers',
    takeoff: '34 ply sheets · 72 sticks 2×4×16 · 152 M12 bolts · 28 zinc sheets',
    note: 'Our complete ridge family residence. Alternating oiled-cedar louvers, dark-anodized glass, and solid bays under a mono-slope galvanized zinc roof.',
  },
];

export function MonographHome({
  specSystem,
  siteSettings,
  onOpenBuilder,
  onOpenCatalogue,
  onOpenBooks,
  onOpenTrackOrder,
  onRequestBuild,
  onSwitchSpecSystem,
}: MonographHomeProps) {
  const [activePlateIdx, setActivePlateIdx] = useState(0);
  const [selectedPieceCode, setSelectedPieceCode] = useState<PieceCode>('SO');

  const activePlate = HERO_PLATES[activePlateIdx] ?? HERO_PLATES[0];
  const selectedPiece = PIECE_CATALOGUE[selectedPieceCode];
  const selectedPiecePrice = getEffectivePiecePrice(selectedPieceCode, siteSettings);
  const activePlatePrice = getEffectivePresetPrice(activePlate.presetId, siteSettings);
  const selectedPhoto = CASSETTE_STUDIO_PHOTOS[selectedPieceCode];
  const pieceHeightIn =
    specSystem === 'locked-timber'
      ? selectedPiece.heightInLocked
      : selectedPiece.heightInLive;

  return (
    <div className="space-y-20 pb-16">
      {/* === 1. MONUMENTAL DEEP BASALT ARCHITECTURAL HERO === */}
      <section className="bg-[#0D1114] text-[#F4F3F0] border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-6 pb-8">
          <div className="relative w-full h-[540px] sm:h-[620px] lg:h-[680px] overflow-hidden rounded-lg bg-[#151B20] border border-white/10">
            <img
              src={activePlate.src}
              alt={activePlate.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center transition-opacity duration-500"
            />
            {/* Measured architectural scrim for guaranteed 4.5:1+ legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/40 to-[#0D1114]/25" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D1114]/85 via-[#0D1114]/30 to-transparent" />

            {/* Top Overlay: Quiet Edition Line + Interactive Plate Switcher */}
            <div className="absolute top-5 left-5 right-5 sm:top-7 sm:left-8 sm:right-8 flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[11px] tracking-widest text-[#E4DFD6] uppercase">
                {siteSettings.brandName} · {siteSettings.locationLabel} · {siteSettings.studioName}
              </p>
              <div
                className="flex flex-wrap items-center gap-1 max-w-full bg-[#0D1114]/75 backdrop-blur-md p-1 rounded-md border border-white/15"
                role="tablist"
                aria-label="Hero architectural views"
              >
                {HERO_PLATES.map((plate, idx) => {
                  const active = idx === activePlateIdx;
                  const shortWord = plate.title.split(' ')[0];
                  const restWords = plate.title.slice(shortWord.length);
                  return (
                    <button
                      key={plate.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActivePlateIdx(idx)}
                      className={`px-2.5 sm:px-3 py-1.5 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                          : 'text-[#D3CEC5] hover:text-white'
                      }`}
                    >
                      {plate.index} {shortWord}
                      <span className="hidden sm:inline">{restWords}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Overlay: Monumental Headline + Live Model Specification */}
            <div className="absolute bottom-6 left-5 right-5 sm:bottom-9 sm:left-8 sm:right-8 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-2xl space-y-4">
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-semibold text-white leading-[1.03] tracking-tight">
                  {siteSettings.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#DDD8CF] leading-relaxed max-w-xl">
                  {siteSettings.heroSubheadline}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenBuilder(activePlate.presetId)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-md text-xs sm:text-sm font-semibold bg-[#C5834B] text-[#0D1114] hover:bg-[#D4935B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Launch 3D Builder
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCatalogue}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-md text-xs sm:text-sm font-medium border border-white/30 bg-[#0D1114]/60 backdrop-blur-sm text-white hover:bg-white hover:text-[#0D1114] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Explore 6 Cassettes
                  </button>
                </div>
              </div>

              {/* Right Active Model Architectural Card */}
              <div className="hidden md:block bg-[#0D1114]/82 backdrop-blur-md border border-white/15 rounded-md p-4 min-w-[290px] space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-mono text-[11px] text-[#C5834B]">
                    {activePlate.subtitle}
                  </span>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {formatMoney(activePlatePrice, siteSettings)}
                  </span>
                </div>
                <p className="text-xs text-[#C7C2B9] leading-relaxed">{activePlate.dims}</p>
                <button
                  type="button"
                  onClick={() => onRequestBuild(activePlate.presetId)}
                  className="text-xs font-medium text-white underline underline-offset-4 hover:text-[#C5834B] transition-colors cursor-pointer"
                >
                  Request yard allotment for {activePlate.title} →
                </button>
              </div>
            </div>
          </div>

          {/* 4-Column Structural Specification Ribbon + Spec System Toggle */}
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-4 border-t border-white/10">
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="font-mono text-sm font-semibold text-white tabular-nums">
                  50 × {specSystem === 'locked-timber' ? '90' : '98'} × 3.5"
                </p>
                <p className="text-[11px] text-[#9AA3AC] mt-0.5">Lower vertical wall bay</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-white tabular-nums">
                  50 × 26 × 3.5"
                </p>
                <p className="text-[11px] text-[#9AA3AC] mt-0.5">Level upper clerestory</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-[#C5834B] tabular-nums">
                  0.502" dado
                </p>
                <p className="text-[11px] text-[#9AA3AC] mt-0.5">Concealed M12 edge bolts</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-white tabular-nums">
                  ≤ 115 lbs
                </p>
                <p className="text-[11px] text-[#9AA3AC] mt-0.5">Two-person hillside carry</p>
              </div>
            </div>

            <div className="lg:col-span-4 flex lg:justify-end">
              <div
                className="inline-flex items-center bg-[#161C21] p-1 rounded-md border border-white/10"
                role="tablist"
                aria-label="Timber chassis specification"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={specSystem === 'locked-timber'}
                  onClick={() => onSwitchSpecSystem('locked-timber')}
                  className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    specSystem === 'locked-timber'
                      ? 'bg-[#F4F3F0] text-[#0D1114] font-semibold'
                      : 'text-[#A2AAB2] hover:text-white'
                  }`}
                >
                  Locked Timber (50×90)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={specSystem === 'jackshill-live'}
                  onClick={() => onSwitchSpecSystem('jackshill-live')}
                  className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    specSystem === 'jackshill-live'
                      ? 'bg-[#F4F3F0] text-[#0D1114] font-semibold'
                      : 'text-[#A2AAB2] hover:text-white'
                  }`}
                >
                  Jack’s Hill Live (50×98)
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === 2. INTERACTIVE CASSETTE ANATOMY & INTERCHANGEABILITY SHOWCASE === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DFDDD6] pb-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#8D592C]">
              Modular Hardware · 100% Photorealistic Specimen Study
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#0E1114]">
              One structural frame. Six interchangeable cassettes.
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenCatalogue}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E1114] hover:text-[#8D592C] transition-colors cursor-pointer whitespace-nowrap"
          >
            Open Full {siteSettings.currencyCode} Cassette Index &amp; Requisition
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left 6 cols: Large Dimension-True Travertine Studio Specimen Photo */}
          <div className="lg:col-span-6 bg-white border border-[#E3E1DB] rounded-lg overflow-hidden flex flex-col">
            <div className="relative aspect-[4/3] bg-[#EAE7E1] overflow-hidden">
              <img
                src={selectedPhoto.src}
                alt={selectedPhoto.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 bg-[#0D1114]/85 backdrop-blur-sm text-white px-3 py-1.5 rounded font-mono text-[11px] tabular-nums">
                {selectedPiece.code} · {selectedPiece.widthIn} × {pieceHeightIn} ×{' '}
                {selectedPiece.depthIn} in · {formatMoney(selectedPiecePrice, siteSettings)}
              </div>
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-2xl font-semibold text-[#0E1114]">
                    {selectedPiece.name}
                  </h3>
                  <span className="font-mono text-base font-semibold text-[#8D592C] tabular-nums">
                    {formatMoney(selectedPiecePrice, siteSettings)}
                  </span>
                </div>
                <p className="text-sm text-[#4A4F55] leading-relaxed">{selectedPhoto.caption}</p>
              </div>
              <dl className="grid grid-cols-3 gap-3 pt-4 border-t border-[#ECEAE4] text-xs">
                <div>
                  <dt className="font-mono text-[10px] text-[#6B7178]">Outer Module</dt>
                  <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                    {selectedPiece.widthIn}×{pieceHeightIn}×{selectedPiece.depthIn}"
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] text-[#6B7178]">Carry Weight</dt>
                  <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                    {selectedPiece.weightLbs} lbs (2 adults)
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] text-[#6B7178]">Joinery Spec</dt>
                  <dd className="font-mono font-semibold text-[#0E1114] mt-0.5">
                    0.502" Dado · M12
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Right 6 cols: Interactive 6-Cassette Switcher + Interchangeability Lifecycle */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="font-mono text-xs text-[#61676F]">
                Select any production cassette to inspect exact proportions &amp; joinery
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="tablist" aria-label="Cassette specimen selector">
                {ANATOMY_CODES.map((code) => {
                  const item = PIECE_CATALOGUE[code];
                  const thumb = CASSETTE_STUDIO_PHOTOS[code];
                  const active = code === selectedPieceCode;
                  const h =
                    specSystem === 'locked-timber' ? item.heightInLocked : item.heightInLive;
                  return (
                    <button
                      key={code}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedPieceCode(code)}
                      className={`group text-left rounded-md overflow-hidden border transition-all cursor-pointer bg-white ${
                        active
                          ? 'border-[#0D1114] ring-1 ring-[#0D1114]'
                          : 'border-[#E3E1DB] hover:border-[#8D592C]'
                      }`}
                    >
                      <div className="aspect-[4/3] bg-[#EAE7E1] overflow-hidden">
                        <img
                          src={thumb.src}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-[#0E1114] truncate">
                            {item.shortLabel}
                          </span>
                          <span className="font-mono text-[10px] text-[#8D592C] font-semibold">
                            {code}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] text-[#6B7178] tabular-nums mt-0.5">
                          {item.widthIn}×{h}" ·{' '}
                          {formatMoney(getEffectivePiecePrice(code, siteSettings), siteSettings)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4-Phase Interchangeability Strip */}
            <div className="bg-[#0D1114] text-[#F4F3F0] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-[#C5834B]" aria-hidden="true" />
                  <h3 className="font-display text-base font-semibold text-white">
                    True Bay-for-Bay Interchangeability
                  </h3>
                </div>
                <span className="font-mono text-[10px] text-[#9AA3AC]">ZERO DEMOLITION</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {INTERCHANGE_PHASES.map((phase) => (
                  <div key={phase.step} className="space-y-1">
                    <p className="font-mono text-[11px] text-[#C5834B]">
                      {phase.step}. {phase.label}
                    </p>
                    <p className="text-xs text-[#C7C2B9] leading-relaxed">{phase.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === 3. ARCHITECTURAL EDITIONS COLLECTION (MINI / HALL / BASE) === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFDDD6] pb-5">
          <div>
            <p className="font-mono text-xs text-[#8D592C]">
              Pre-Engineered Pavilions · Published {siteSettings.currencyCode} Yard Rates
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#0E1114]">
              The Residence Collection
            </h2>
          </div>
          <p className="text-xs text-[#596068] max-w-sm">
            Every edition ships flat-packed from {siteSettings.millName} with full M12 bolt
            hardware, corrugated zinc roof sheets, and rear gutter. Excludes site prep &amp;{' '}
            {siteSettings.taxLabel}.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          {FEATURED_COLLECTION.map((item) => {
            const preset = HOUSE_PRESETS[item.presetId];
            const editionPrice = getEffectivePresetPrice(
              item.presetId,
              siteSettings,
              item.priceJmd,
            );
            return (
              <article
                key={item.presetId}
                className="group bg-white border border-[#E3E1DB] rounded-lg overflow-hidden flex flex-col justify-between transition-all hover:border-[#0E1114]"
              >
                <div>
                  <div className="aspect-[16/10] overflow-hidden bg-[#151B20]">
                    <img
                      src={item.photo}
                      alt={item.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#6B7178]">
                      <span>{item.tag}</span>
                      <span>{item.pieces}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-2xl font-semibold text-[#0E1114]">
                        {preset.name}
                      </h3>
                      <span className="font-mono text-base font-semibold text-[#0E1114] tabular-nums">
                        {formatMoney(editionPrice, siteSettings)}
                      </span>
                    </div>
                    <p className="text-sm text-[#4A4F55] leading-relaxed">{item.note}</p>
                    <p className="pt-2 border-t border-[#F0EEE8] font-mono text-[11px] text-[#6B7178]">
                      {item.takeoff}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenBuilder(item.presetId)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold bg-[#0D1114] text-white hover:bg-[#1C3D32] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    Configure in 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestBuild(item.presetId)}
                    className="px-4 py-2.5 rounded-md text-xs font-medium border border-[#D4D1C8] text-[#0E1114] hover:border-[#0E1114] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Request Build
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* === 4. MILL EDITORIAL SPLIT === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-lg overflow-hidden bg-[#0D1114] text-[#F4F3F0] border border-white/10 items-stretch">
          <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-[460px] overflow-hidden">
            <img
              src={HOUSE_MEDIA.kingstonWorkshop.src}
              alt={HOUSE_MEDIA.kingstonWorkshop.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="font-mono text-xs text-[#C5834B]">
                {siteSettings.studioName} · {siteSettings.millName} · Fabrication Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight">
                Engineered for hillside tracks, not highway cranes.
              </h2>
              <p className="text-sm text-[#C7C2B9] leading-relaxed">
                Every cassette is milled to ±0.015 inch across four dedicated Kingston production
                bays — from 2×4×16 stick cutting and 0.502" dado routing to concealed M12 edge-bolt
                boring and bridge-crane QC — before flat-packing directly to your St. Andrew or
                islandwide lot.
              </p>
              <ul className="space-y-2 pt-2 text-xs text-[#DDD8CF] font-mono">
                <li className="flex items-center gap-2">
                  <Ruler className="w-3.5 h-3.5 text-[#C5834B] shrink-0" aria-hidden="true" />
                  Continuous vertical 2×4 load paths · zero structural steel columns
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5834B] shrink-0" aria-hidden="true" />
                  Two-groove corrugated zinc lap draining into a rear 6" PVC gutter
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={onOpenBooks}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-[#F4F3F0] text-[#0D1114] hover:bg-[#C5834B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Read the Monograph
              </button>
              <button
                type="button"
                onClick={onOpenTrackOrder}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-medium border border-white/25 text-white hover:border-[#C5834B] hover:text-[#C5834B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Track Existing Build
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* === 5. THREE-STAGE HILLSIDE PROGRESSION ALBUM === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <ProgressionAlbum activeSpecSystem={specSystem} />
      </section>
    </div>
  );
}
