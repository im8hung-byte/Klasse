import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Columns3,
  Layers,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  getCompatiblePresetsForPiece,
  HOUSE_PRESETS,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
} from '../lib/cassetteMath';
import {
  CATALOGUE_STARTER_KITS,
  computeBagLogistics,
} from '../lib/architecturalAnalytics';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { CASSETTE_STUDIO_PHOTOS } from '../lib/mediaAssets';

interface CatalogueIndexWorkspaceProps {
  bag: Record<PieceCode, number>;
  siteSettings: SiteSettings;
  highlightedCode?: PieceCode | null;
  onAdjustBag: (code: PieceCode, delta: number) => void;
  onLoadStarterKit?: (items: Partial<Record<PieceCode, number>>) => void;
  onClearBag: () => void;
  onOpenRequestDrawer: () => void;
  onOpenBuilderWithPreset: (presetId: PresetId) => void;
}

type CategoryFilter = 'all' | 'wall' | 'openings' | 'horizontal';

const ALL_CODES: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];

const CATEGORY_MAP: Record<PieceCode, CategoryFilter> = {
  SO: 'wall',
  LV: 'wall',
  SV: 'wall',
  GL: 'openings',
  DR: 'openings',
  UP: 'openings',
  FL: 'horizontal',
  RF: 'horizontal',
};

export function CatalogueIndexWorkspace({
  bag,
  siteSettings,
  highlightedCode = null,
  onAdjustBag,
  onLoadStarterKit,
  onClearBag,
  onOpenRequestDrawer,
  onOpenBuilderWithPreset,
}: CatalogueIndexWorkspaceProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [compareCodes, setCompareCodes] = useState<PieceCode[]>([]);
  const [expandedCode, setExpandedCode] = useState<PieceCode | null>(highlightedCode);
  const [loadedKitName, setLoadedKitName] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedCode) return;
    setFilter('all');
    setSearchQuery('');
    setExpandedCode(highlightedCode);
    window.setTimeout(() => {
      document.getElementById(`cassette-card-${highlightedCode}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  }, [highlightedCode]);

  const toggleCompare = (code: PieceCode) => {
    setCompareCodes((prev) =>
      prev.includes(code)
        ? prev.filter((c) => c !== code)
        : prev.length >= 4
          ? [...prev.slice(1), code]
          : [...prev, code],
    );
  };

  const visibleCodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_CODES.filter((code) => {
      if (filter !== 'all' && CATEGORY_MAP[code] !== filter) return false;
      if (!q) return true;
      const p = PIECE_CATALOGUE[code];
      const hay = `${code} ${p.name} ${p.shortLabel} ${p.specLine} ${p.description} ${p.useCase} ${p.rValue}`.toLowerCase();
      return hay.includes(q);
    });
  }, [filter, searchQuery]);

  const bagItems = ALL_CODES.filter((code) => (bag[code] ?? 0) > 0);
  const bagLogistics = computeBagLogistics(bag, siteSettings);
  const bagCount = bagLogistics.totalPieces;
  const bagTotal = bagLogistics.totalCostJmd;

  const handleApplyStarterKit = (
    name: string,
    items: Partial<Record<PieceCode, number>>,
  ) => {
    if (onLoadStarterKit) {
      onLoadStarterKit(items);
    } else {
      for (const [code, qty] of Object.entries(items) as [PieceCode, number][]) {
        if (qty > 0) onAdjustBag(code, qty);
      }
    }
    setLoadedKitName(name);
    window.setTimeout(() => setLoadedKitName(null), 2600);
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Google Carbon Editorial Header */}
      <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6 shadow-[0_8px_28px_-14px_rgba(19,19,20,0.06)]">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs font-medium text-[#8F5B30]">
            {siteSettings.brandName} · Modular Hardware Specimen Index
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#131314] leading-[1.06] tracking-tight">
            Complete Cassette Index
          </h1>
          <p className="text-sm sm:text-base text-[#5F6368] leading-relaxed">
            Production-accurate 50-inch modular timber cassettes priced ex-yard in {siteSettings.currencyCode}. Select individual pieces for fencing, veranda expansions, or full pavilion requisitions.
          </p>
        </div>

        {/* Search + Category Filter Tabs */}
        <div className="flex flex-col items-stretch sm:items-end gap-3 self-start lg:self-auto w-full lg:w-auto">
          <div className="relative w-full sm:w-72">
            <Search
              className="w-3.5 h-3.5 text-[#5F6368] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="catalogue-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, material, or spec (e.g. GL, zinc)..."
              aria-label="Search cassettes by code, material, or specification"
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-xs text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314]"
            />
          </div>
          <div
            className="inline-flex flex-wrap items-center gap-1 bg-[#EFF1EE] p-1 rounded-2xl sm:rounded-full border border-[#E3E5E2]"
            role="tablist"
            aria-label="Filter cassette categories"
          >
            {(
              [
                ['all', 'All Cassettes (8)'],
                ['wall', 'Wall Modules'],
                ['openings', 'Glazing & Doors'],
                ['horizontal', 'Floor & Roof'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  filter === id
                    ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Side-by-Side Cassette Comparison Panel (appears when 2+ cassettes are selected) */}
      {compareCodes.length > 0 && (
        <div
          data-testid="catalogue-compare-panel"
          className="bg-[#FFFFFF] border border-[#131314]/20 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-[0_12px_36px_-18px_rgba(19,19,20,0.12)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Columns3 className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#131314]">
                Side-by-Side Cassette Comparison ({compareCodes.length}/4 selected)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setCompareCodes([])}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium text-[#5F6368] hover:text-[#131314] bg-[#EFF1EE] cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              Clear Compare
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E3E5E2] font-mono text-[10px] uppercase text-[#5F6368]">
                  <th className="py-2 pr-4">Specification</th>
                  {compareCodes.map((code) => (
                    <th key={`cmp-h-${code}`} className="py-2 px-3 text-[#131314]">
                      {code} · {PIECE_CATALOGUE[code].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E2] font-mono text-[11px]">
                <tr>
                  <td className="py-2 pr-4 text-[#5F6368]">Dimensions (Locked / Live)</td>
                  {compareCodes.map((code) => {
                    const p = PIECE_CATALOGUE[code];
                    return (
                      <td key={`cmp-dim-${code}`} className="py-2 px-3 text-[#131314] tabular-nums">
                        {p.widthIn}×{p.heightInLocked}&quot; / {p.widthIn}×{p.heightInLive}&quot; × {p.depthIn}&quot;
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-2 pr-4 text-[#5F6368]">Unit Price ({siteSettings.currencyCode})</td>
                  {compareCodes.map((code) => (
                    <td key={`cmp-p-${code}`} className="py-2 px-3 font-semibold text-[#131314] tabular-nums">
                      {formatMoney(siteSettings.piecePrices[code] ?? PIECE_CATALOGUE[code].priceJmd, siteSettings)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 text-[#5F6368]">Dry Weight</td>
                  {compareCodes.map((code) => (
                    <td key={`cmp-w-${code}`} className="py-2 px-3 text-[#131314] tabular-nums">
                      {PIECE_CATALOGUE[code].weightLbs} lbs
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 text-[#5F6368]">Envelope / Performance</td>
                  {compareCodes.map((code) => (
                    <td key={`cmp-r-${code}`} className="py-2 px-3 text-[#131314]">
                      {PIECE_CATALOGUE[code].rValue}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 text-[#5F6368]">Compatible Presets</td>
                  {compareCodes.map((code) => (
                    <td key={`cmp-pr-${code}`} className="py-2 px-3 text-[#5F6368]">
                      {getCompatiblePresetsForPiece(code).map((id) => HOUSE_PRESETS[id].name).join(', ')}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tactile Hardware Module Matrix Bar */}
      <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-5 sm:p-6 space-y-3.5 shadow-[0_6px_24px_-14px_rgba(19,19,20,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] text-[#5F6368]">
            Hardware Module Matrix · Click any code to add +1 to requisition
          </p>
          <p className="font-mono text-[11px] text-[#8F5B30]">
            Chassis Datum: 50&quot; Module · 0.502&quot; Dado · Zero Face Bolts
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {ALL_CODES.map((code) => {
            const piece = PIECE_CATALOGUE[code];
            const qty = bag[code] ?? 0;
            const frameDim = code === 'UP' ? '50×26"' : '50×90/98"';
            return (
              <button
                key={`pad-${code}`}
                type="button"
                onClick={() => onAdjustBag(code, 1)}
                className={`group rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                  qty > 0
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                    : 'bg-[#F7F8F7] text-[#131314] border-[#D6D9D5] hover:border-[#131314] hover:bg-[#FFFFFF]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold tracking-wider">{code}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      qty > 0 ? 'text-[#D9A77A] font-semibold' : 'text-[#5F6368]'
                    }`}
                  >
                    {qty > 0 ? `×${qty}` : '+1'}
                  </span>
                </div>
                <p
                  className={`font-mono text-[10px] mt-1 ${
                    qty > 0 ? 'text-[#C4C7C5]' : 'text-[#5F6368]'
                  }`}
                >
                  {frameDim}
                </p>
                <p
                  className={`font-mono text-[10px] mt-0.5 tabular-nums ${
                    qty > 0 ? 'text-[#D9A77A] font-semibold' : 'text-[#8F5B30]'
                  }`}
                >
                  {piece.shortLabel}
                </p>
              </button>
            );
          })}
        </div>

        {/* One-Click Starter Hardware Kits */}
        <div className="pt-4 border-t border-[#E3E5E2] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] text-[#5F6368] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#8F5B30]" aria-hidden="true" />
              One-Click Modular Starter Kits · Load directly into your requisition bag
            </p>
            {loadedKitName && (
              <span className="font-mono text-[11px] font-semibold text-[#1F6E43]">
                Loaded: {loadedKitName}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CATALOGUE_STARTER_KITS.map((kit) => {
              const kitCost = (Object.entries(kit.items) as [PieceCode, number][]).reduce(
                (sum, [code, qty]) =>
                  sum + qty * (siteSettings.piecePrices[code] ?? PIECE_CATALOGUE[code].priceJmd),
                0,
              );
              return (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => handleApplyStarterKit(kit.name, kit.items)}
                  className="rounded-2xl bg-[#F7F8F7] hover:bg-[#EFF1EE] border border-[#E3E5E2] hover:border-[#131314]/35 p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#131314]">{kit.name}</p>
                    <p className="text-[11px] text-[#5F6368] leading-snug">{kit.tagline}</p>
                  </div>
                  <div className="pt-2 border-t border-[#E3E5E2] space-y-1">
                    <p className="font-mono text-[10px] text-[#8F5B30] leading-snug">
                      {kit.spanLabel}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#5F6368]">Click to load kit</span>
                      <span className="font-mono text-xs font-semibold text-[#131314] tabular-nums shrink-0">
                        {formatMoney(kitCost, siteSettings)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split: 8-Col Specimen Gallery + 4-Col Sticky Requisition Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Cols: Soft Sculptural Specimen Cards */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
          {visibleCodes.map((code) => {
            const piece = PIECE_CATALOGUE[code];
            const photo = CASSETTE_STUDIO_PHOTOS[code];
            const qty = bag[code] ?? 0;
            const unitPrice = siteSettings.piecePrices[code] ?? piece.priceJmd;
            const isExpanded = expandedCode === code;

            return (
              <article
                id={`cassette-card-${code}`}
                key={code}
                className={`bg-[#FFFFFF] border rounded-[28px] overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_18px_44px_-22px_rgba(19,19,20,0.14)] ${
                  highlightedCode === code
                    ? 'border-[#131314] ring-2 ring-[#8F5B30]/35'
                    : 'border-[#E3E5E2]'
                }`}
              >
                <div>
                  <div
                    className={`relative aspect-[4/3] overflow-hidden ${
                      code === 'DR' || code === 'LV' || code === 'SV'
                        ? 'bg-[#EAECE9]'
                        : 'bg-[#EFF1EE]'
                    }`}
                  >
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full ${
                        code === 'DR' || code === 'LV' || code === 'SV'
                          ? 'object-contain'
                          : 'object-cover'
                      }`}
                    />
                    {/* Crisp Corner Quantity Stepper */}
                    <div className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E3E5E2] rounded-full px-1.5 py-1 shadow-sm">
                      <button
                        type="button"
                        onClick={() => onAdjustBag(code, -1)}
                        disabled={qty === 0}
                        aria-label={`Remove one ${piece.name}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#131314] hover:bg-[#EFF1EE] disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span
                        className="min-w-[20px] text-center font-mono text-xs font-semibold tabular-nums text-[#131314]"
                        data-testid={`bag-qty-${code}`}
                      >
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustBag(code, 1)}
                        aria-label={`Add one ${piece.name}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center bg-[#131314] text-[#F2F3F1] hover:bg-[#8F5B30] cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 space-y-2.5">
                    {/* Size-First Hardware Metadata (Zero Pill Clutter) */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E3E5E2]">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-[#8F5B30] tracking-wider">{code}</span>
                        <span aria-hidden="true" className="text-[#C4C7C5]">·</span>
                        <span className="font-semibold text-[#131314] tabular-nums">
                          {photo.dimensions}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                        {piece.weightLbs} lbs
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-base font-semibold text-[#131314]">
                        {piece.name}
                      </h2>
                      <span className="font-mono text-sm font-semibold text-[#131314] tabular-nums">
                        {formatMoney(unitPrice, siteSettings)}
                      </span>
                    </div>

                    <p className="text-xs text-[#5F6368] leading-relaxed">
                      {piece.specLine}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setExpandedCode(isExpanded ? null : code)}
                        className="flex-1 flex items-center justify-between px-4 py-2.5 rounded-full bg-[#EFF1EE] hover:bg-[#E4E7E3] text-xs font-medium text-[#131314] transition-colors cursor-pointer"
                      >
                        <span>Spec Sheet &amp; Joinery Notes</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid={`compare-cassette-${code}`}
                        aria-pressed={compareCodes.includes(code)}
                        onClick={() => toggleCompare(code)}
                        className={`px-3.5 py-2.5 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          compareCodes.includes(code)
                            ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                            : 'bg-white text-[#5F6368] border-[#E3E5E2] hover:border-[#131314] hover:text-[#131314]'
                        }`}
                      >
                        {compareCodes.includes(code) ? 'Comparing' : 'Compare'}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="pt-2.5 space-y-2.5 text-xs text-[#5F6368] leading-relaxed">
                        <p>{photo.caption}</p>
                        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-3 font-mono text-[10.5px]">
                          <div>
                            <span className="text-[#5F6368] block">Thermal / Envelope</span>
                            <span className="text-[#131314] font-semibold">{piece.rValue}</span>
                          </div>
                          <div>
                            <span className="text-[#5F6368] block">Carry Spec</span>
                            <span className="text-[#131314] font-semibold">
                              {piece.weightLbs} lbs · 2-person
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5F6368] block">Joinery Lock</span>
                            <span className="text-[#131314] font-semibold">0.502&quot; Dado · M12</span>
                          </div>
                          <div>
                            <span className="text-[#5F6368] block">Mill Availability</span>
                            <span className="text-[#1F6E43] font-semibold">Made-to-Order · 5–10d</span>
                          </div>
                        </div>
                        <p className="font-mono text-[11px] text-[#5F6368]">
                          Compatible Configs:{' '}
                          <span className="text-[#131314]">
                            {getCompatiblePresetsForPiece(code)
                              .map((id) => HOUSE_PRESETS[id].name)
                              .join(' · ')}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-[#8F5B30]">
                          Interchangeability: {piece.useCase}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          {visibleCodes.length === 0 && (
            <div className="sm:col-span-2 bg-white border border-[#E3E5E2] rounded-[28px] p-10 text-center space-y-2">
              <p className="font-display text-base font-semibold text-[#131314]">
                No cassettes matched &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                }}
                className="text-xs font-semibold text-[#8F5B30] hover:underline cursor-pointer"
              >
                Reset search &amp; category filter
              </button>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sticky Google Carbon Requisition Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-7 space-y-5 shadow-[0_12px_36px_-20px_rgba(19,19,20,0.1)]">
          <div className="flex items-center justify-between border-b border-[#E3E5E2] pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#131314]">
                Requisition Summary ({siteSettings.currencyCode})
              </h2>
            </div>
            {bagCount > 0 && (
              <button
                type="button"
                onClick={onClearBag}
                aria-label="Clear requisition bag"
                className="p-2 rounded-full text-[#5F6368] hover:text-[#B3261E] hover:bg-[#FCECEC] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {bagItems.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <ShoppingBag className="w-7 h-7 mx-auto text-[#C4C7C5]" aria-hidden="true" />
              <p className="text-xs text-[#5F6368] leading-relaxed max-w-xs mx-auto">
                Add individual cassettes using the <strong className="text-[#131314]">+</strong> controls on any specimen, or jump directly into a complete pavilion configuration.
              </p>
              <button
                type="button"
                onClick={() => onOpenBuilderWithPreset('mini')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8F5B30] hover:underline cursor-pointer"
              >
                Load Studio 4×3 (16.7 × 12.5 ft · 36 pcs) in Reality Studio →
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <ul className="divide-y divide-[#E3E5E2] max-h-[300px] overflow-y-auto pr-1">
                {bagItems.map((code) => {
                  const piece = PIECE_CATALOGUE[code];
                  const qty = bag[code];
                  const unitPrice = siteSettings.piecePrices[code] ?? piece.priceJmd;
                  return (
                    <li key={code} className="py-2.5 flex items-baseline justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-[#131314]">
                          {piece.name}{' '}
                          <span className="font-mono text-[10px] text-[#8F5B30]">{code}</span>
                        </p>
                        <p className="font-mono text-[11px] text-[#5F6368]">
                          {qty} × {formatMoney(unitPrice, siteSettings)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#131314] tabular-nums">
                        {formatMoney(qty * unitPrice, siteSettings)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 border-t border-[#E3E5E2] flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#5F6368]">
                  Estimated Yard Total ({bagCount} pcs)
                </span>
                <span className="font-mono text-2xl font-semibold text-[#131314] tabular-nums">
                  {formatMoney(bagTotal, siteSettings)}
                </span>
              </div>

              {/* Live Carry & Flatbed Logistics Telemetry */}
              <div className="rounded-2xl bg-[#131314] text-[#F2F3F1] p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#D9A77A]">
                    <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                    18′ Flatbed Load ({bagLogistics.flatbedLoads} {bagLogistics.flatbedLoads === 1 ? 'trip' : 'trips'})
                  </span>
                  <span className="tabular-nums text-white">
                    {bagLogistics.flatbedUtilizationPct}% capacity
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#282A2C] overflow-hidden">
                  <div
                    className="h-full bg-[#D9A77A] transition-all duration-300"
                    style={{ width: `${bagLogistics.flatbedUtilizationPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[10.5px] tabular-nums">
                  <div>
                    <span className="text-[#C4C7C5] block">Dry Weight</span>
                    <span className="text-white font-semibold">
                      {bagLogistics.totalWeightLbs.toLocaleString()} lbs
                    </span>
                  </div>
                  <div>
                    <span className="text-[#C4C7C5] block">M12 Bolts</span>
                    <span className="text-white font-semibold">
                      {bagLogistics.concealedM12Bolts} pcs
                    </span>
                  </div>
                  <div>
                    <span className="text-[#C4C7C5] block">Est. Bolt-Up</span>
                    <span className="text-white font-semibold">
                      ~{bagLogistics.estimatedAssemblyHours} hrs
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={bagCount === 0}
            onClick={onOpenRequestDrawer}
            className="w-full py-3.5 px-5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-40 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <span>Submit Requisition to Yard</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </aside>
      </div>
    </section>
  );
}
