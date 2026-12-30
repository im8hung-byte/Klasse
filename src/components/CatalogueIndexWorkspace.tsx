import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
  Download,
  Minus,
  Package,
  Plus,
  Scale,
} from 'lucide-react';
import {
  computeHouseMetrics,
  createInitialConfig,
  HOUSE_PRESETS,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  SpecSystemId,
} from '../lib/cassetteMath';
import { CASSETTE_STUDIO_PHOTOS, PRESET_EXTERIOR_PHOTOS } from '../lib/mediaAssets';
import {
  formatMoney,
  getEffectivePiecePrice,
  getEffectivePresetPrice,
  SiteSettings,
} from '../lib/siteSettings';

interface CatalogueIndexWorkspaceProps {
  specSystem: SpecSystemId;
  siteSettings: SiteSettings;
  quantities: Record<PieceCode, number>;
  onUpdateQty: (code: PieceCode, qty: number) => void;
  onOpenPresetInBuilder: (presetId: PresetId) => void;
  onSubmitCassetteRequisition: (payload: {
    clientName: string;
    email: string;
    parish: string;
    deliveryNote: string;
    totalJmd: number;
    cassetteCount: number;
    summaryTitle: string;
  }) => Promise<string>;
  onTrackSubmittedOrder?: (orderId: string, email: string) => void;
}

const ALL_PIECE_CODES: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
const COMPARE_PRESETS: PresetId[] = ['mini', 'base', 'hall', 'front', 'square-40'];

const JOINERY_SPECIMENS: {
  code: PieceCode;
  title: string;
  detail: string;
  tolerance: string;
}[] = [
  {
    code: 'SO',
    title: '0.502" Routed Inner Dado & Zero Face Bolts',
    detail:
      '1/2" structural birch-cedar plywood nests cleanly inside a continuous inner dado groove routed along all four 2×4 rails and stiles. Zero exterior screw heads penetrate the face.',
    tolerance: '±0.015 in CNC dado depth',
  },
  {
    code: 'UP',
    title: 'Strictly Level 50×26" Clerestory Band',
    detail:
      'Every upper clerestory stays rectangular and strictly horizontal over the lower stiles. The mono-slope roof floats independently on exposed rafters—never cutting a wall cassette.',
    tolerance: '50.00 × 26.00 × 3.50 in',
  },
  {
    code: 'FL',
    title: 'Open 2×4 Structural Floor Joist Pockets',
    detail:
      'Flat 50×98" floor cassettes distribute point loads across kiln-dried 2×4 internal joist ribs, allowing direct bolting over hillside concrete piers without full slab excavation.',
    tolerance: '1/2" CDX deck · 40 psf live',
  },
  {
    code: 'RF',
    title: 'Two-Groove Galvanized Zinc Weather Lap',
    detail:
      '26-gauge corrugated galvanized zinc sheets overhang a two-groove weather lap on both sides, shedding tropical downpours smoothly into a rear 6" PVC drainage gutter.',
    tolerance: '2%–5% slope · rear gutter',
  },
];

export function CatalogueIndexWorkspace({
  specSystem,
  siteSettings,
  quantities,
  onUpdateQty,
  onOpenPresetInBuilder,
  onSubmitCassetteRequisition,
  onTrackSubmittedOrder,
}: CatalogueIndexWorkspaceProps) {
  const [subView, setSubView] = useState<'index' | 'compare' | 'joinery'>('index');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'wall' | 'opening' | 'structural'>(
    'all',
  );
  const [expandedSpecs, setExpandedSpecs] = useState<Record<string, boolean>>({});
  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [parish, setParish] = useState(siteSettings.defaultRegion);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{ orderId: string; email: string } | null>(
    null,
  );

  // Side-by-side comparison state (defaults to Mini vs Base)
  const [leftPresetId, setLeftPresetId] = useState<PresetId>('mini');
  const [rightPresetId, setRightPresetId] = useState<PresetId>('base');

  const visiblePieces = useMemo(() => {
    return ALL_PIECE_CODES.filter((code) => {
      if (categoryFilter === 'all') return true;
      return PIECE_CATALOGUE[code].category === categoryFilter;
    });
  }, [categoryFilter]);

  const requisitionSummary = useMemo(() => {
    const lines = ALL_PIECE_CODES.map((code) => {
      const qty = quantities[code] || 0;
      const spec = PIECE_CATALOGUE[code];
      const unitPrice = getEffectivePiecePrice(code, siteSettings);
      return {
        code,
        spec,
        unitPrice,
        qty,
        lineTotal: qty * unitPrice,
      };
    }).filter((l) => l.qty > 0);
    const totalJmd = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const totalUnits = lines.reduce((sum, l) => sum + l.qty, 0);
    return { lines, totalJmd, totalUnits };
  }, [quantities, siteSettings]);

  const leftCompare = useMemo(() => {
    const cfg = createInitialConfig(leftPresetId, specSystem);
    return {
      cfg,
      metrics: computeHouseMetrics(cfg, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      }),
      preset: HOUSE_PRESETS[leftPresetId],
    };
  }, [leftPresetId, specSystem, siteSettings.piecePrices, siteSettings.taxRatePct]);

  const rightCompare = useMemo(() => {
    const cfg = createInitialConfig(rightPresetId, specSystem);
    return {
      cfg,
      metrics: computeHouseMetrics(cfg, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      }),
      preset: HOUSE_PRESETS[rightPresetId],
    };
  }, [rightPresetId, specSystem, siteSettings.piecePrices, siteSettings.taxRatePct]);

  const handleSubmitDrawer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (requisitionSummary.totalUnits === 0) {
      setSubmitError('Add at least one cassette to your requisition list.');
      return;
    }
    if (!clientName.trim()) {
      setSubmitError('Please enter your name for the yard requisition desk.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setSubmitError('Please enter a valid email address so we can send your JMD invoice.');
      return;
    }
    setSubmitting(true);
    try {
      const summaryTitle = `Custom Cassette Lot (${requisitionSummary.lines
        .map((l) => `${l.qty}×${l.code}`)
        .join(', ')})`;
      const trimmedEmail = email.trim();
      const orderId = await onSubmitCassetteRequisition({
        clientName: clientName.trim(),
        email: trimmedEmail,
        parish,
        deliveryNote: deliveryNote.trim() || 'Standard Kingston yard pickup / hillside scheduling',
        totalJmd: requisitionSummary.totalJmd,
        cassetteCount: requisitionSummary.totalUnits,
        summaryTitle,
      });
      setSubmittedRef({ orderId, email: trimmedEmail });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit requisition.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSpecPackage = () => {
    const lines = [
      `${siteSettings.brandName.toUpperCase()} / ${siteSettings.studioName.toUpperCase()} — CASSETTE SPECIFICATION PACKAGE`,
      `Specification System: ${
        specSystem === 'locked-timber'
          ? 'Locked Timber Chassis (50×90×3.5 in)'
          : 'Live Timber Chassis (50×98×3.5 in)'
      }`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      '',
      `ITEMIZED CASSETTES (${siteSettings.currencyCode} YARD RATES):`,
      ...requisitionSummary.lines.map(
        (l) =>
          `  - ${l.spec.name} [${l.code}] × ${l.qty} @ ${formatMoney(l.unitPrice, siteSettings)} = ${formatMoney(
            l.lineTotal,
            siteSettings,
          )}`,
      ),
      '',
      `TOTAL REQUISITION SUBTOTAL: ${formatMoney(requisitionSummary.totalJmd, siteSettings)}`,
      `${siteSettings.regionLabel.toUpperCase()}: ${parish}`,
      `DELIVERY / SITE NOTE: ${deliveryNote || 'None specified'}`,
      '',
      'JOINERY NOTES: 1/2" inner groove (0.502 in), concealed M12 galvanized edge bolts, zero face fasteners.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteSettings.orderPrefix.toLowerCase()}-cassette-spec-${requisitionSummary.totalUnits}pcs.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Dark Architectural Section Banner */}
      <div className="bg-[#0D1114] text-[#F4F3F0] rounded-lg px-6 py-6 flex flex-wrap items-center justify-between gap-4 border border-white/10">
        <div>
          <p className="font-mono text-xs text-[#C5834B]">
            {siteSettings.studioName} · Honed Travertine Specimen Index · {siteSettings.currencyCode} Yard Pricing
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            Complete Cassette Index &amp; Model Comparison
          </h1>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 bg-[#161C21] p-1 rounded-md border border-white/10"
          role="tablist"
          aria-label="Catalogue view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'index'}
            onClick={() => setSubView('index')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'index'
                ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                : 'text-[#C7C2B9] hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            Cassette Index
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'compare'}
            onClick={() => setSubView('compare')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'compare'
                ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                : 'text-[#C7C2B9] hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            Compare Models
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'joinery'}
            onClick={() => setSubView('joinery')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'joinery'
                ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                : 'text-[#C7C2B9] hover:text-white'
            }`}
          >
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            Construction &amp; Joinery
          </button>
        </div>
      </div>

      {/* === SUB-VIEW 1: PHOTOREALISTIC CASSETTE INDEX + REQUISITION DRAWER === */}
      {subView === 'index' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left 8 cols: Category Tabs + 3-col Photorealistic Travertine Plinth Grid */}
          <div className="lg:col-span-8 space-y-5">
            <div
              className="flex flex-wrap items-center gap-2 border-b border-[#DFDDD6] pb-3"
              role="tablist"
              aria-label="Cassette categories"
            >
              {(
                [
                  ['all', 'All Cassettes (8)'],
                  ['wall', 'Wall Modules'],
                  ['opening', 'Openings'],
                  ['structural', 'Clerestory / Floor / Roof'],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-[#0D1114] text-white'
                      : 'text-[#4A4F55] hover:text-[#0E1114] hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {visiblePieces.map((code) => {
                const piece = PIECE_CATALOGUE[code];
                const qty = quantities[code] || 0;
                const specOpen = !!expandedSpecs[code];
                const photo = CASSETTE_STUDIO_PHOTOS[code];
                const heightIn =
                  specSystem === 'locked-timber' ? piece.heightInLocked : piece.heightInLive;

                return (
                  <article
                    key={code}
                    className="group bg-white border border-[#E3E1DB] rounded-lg flex flex-col justify-between overflow-hidden transition-colors hover:border-[#0E1114]"
                  >
                    <div>
                      {/* Dimension-true Travertine Plinth Studio Photo + Stepper */}
                      <div className="relative aspect-[4/3] bg-[#ECE9E3] overflow-hidden">
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute top-3 left-3 bg-[#0D1114]/85 backdrop-blur-sm text-[#F4F3F0] px-2 py-0.5 rounded font-mono text-[10px] font-semibold">
                          {piece.code}
                        </div>
                        <div className="absolute top-3 right-3 flex items-center bg-white/95 backdrop-blur-sm border border-[#D4D1C8] rounded shadow-sm">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(code, Math.max(0, qty - 1))}
                            aria-label={`Decrease ${piece.name} quantity`}
                            className="p-1.5 text-[#0E1114] hover:bg-[#F4F3F0] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span
                            className="px-2.5 font-mono text-xs font-semibold text-[#0E1114] tabular-nums"
                            data-testid={`qty-${code}`}
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(code, qty + 1)}
                            aria-label={`Increase ${piece.name} quantity`}
                            className="p-1.5 text-[#0E1114] hover:bg-[#F4F3F0] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <h2 className="font-display text-base font-semibold text-[#0E1114]">
                            {piece.name}
                          </h2>
                          <span className="font-mono text-sm font-semibold text-[#0E1114] tabular-nums shrink-0">
                            {formatMoney(getEffectivePiecePrice(code, siteSettings), siteSettings)}
                          </span>
                        </div>

                        <p className="font-mono text-[11px] text-[#6B7178] tabular-nums">
                          {piece.widthIn} × {heightIn} × {piece.depthIn} in · {piece.weightLbs} lbs
                        </p>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSpecs((prev) => ({ ...prev, [code]: !prev[code] }))
                          }
                          aria-expanded={specOpen}
                          className="w-full mt-2 px-3 py-2 rounded bg-[#F7F6F3] border border-[#E6E4DE] text-left flex items-center justify-between gap-2 text-[11px] text-[#3F454C] hover:border-[#0E1114] cursor-pointer"
                        >
                          <span className="truncate font-medium">
                            Spec Sheet · {piece.specLine}
                          </span>
                          {specOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                        </button>

                        {specOpen && (
                          <div className="pt-2 text-xs text-[#4A4F55] space-y-1.5 leading-relaxed border-t border-[#F0EEE8]">
                            <p>{photo.caption}</p>
                            <p className="font-mono text-[11px] text-[#8D592C]">
                              Use case: {piece.useCase}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Right 4 cols: Sticky Requisition Drawer */}
          <aside className="lg:col-span-4 bg-white border border-[#E3E1DB] rounded-lg p-6 space-y-5 lg:sticky lg:top-20">
            <div className="border-b border-[#ECEAE4] pb-4">
              <p className="font-mono text-[11px] text-[#8D592C] uppercase">
                {siteSettings.currencyCode} YARD REQUEST ONLY · {siteSettings.millName}
              </p>
              <h2 className="font-display text-xl font-semibold text-[#0E1114] mt-0.5">
                Requisition Drawer
              </h2>
            </div>

            <div className="bg-[#F4F3F0] border border-[#E3E1DB] rounded-md px-3.5 py-2.5 text-[11px] font-mono text-[#4A4F55]">
              Request-only yard allotment · Zero online card checkout · Synced directly to{' '}
              {siteSettings.studioName} SQL desk
            </div>

            {/* Itemized Requisition Lines */}
            <div className="divide-y divide-[#F0EEE8] max-h-60 overflow-y-auto">
              {requisitionSummary.lines.length === 0 ? (
                <p className="py-4 text-xs text-[#6B7178]">
                  Use the + buttons on any cassette specimen to build your {siteSettings.currencyCode} requisition lot.
                </p>
              ) : (
                requisitionSummary.lines.map((line) => (
                  <div
                    key={line.code}
                    className="py-2.5 flex items-baseline justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[#0E1114]">{line.spec.name}</span>{' '}
                      <span className="font-mono text-[11px] text-[#6B7178]">
                        {line.code} × {line.qty}
                      </span>
                    </div>
                    <span className="font-mono font-medium text-[#0E1114] tabular-nums">
                      {formatMoney(line.lineTotal, siteSettings)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-[#0E1114] pt-3 flex items-baseline justify-between">
              <span className="text-xs font-medium text-[#4A4F55]">
                Total Requisition ({requisitionSummary.totalUnits} units)
              </span>
              <span
                className="font-mono text-xl font-semibold text-[#0E1114] tabular-nums"
                data-testid="requisition-drawer-total"
              >
                {formatMoney(requisitionSummary.totalJmd, siteSettings)}
              </span>
            </div>

            {/* Request Submission Form */}
            <form onSubmit={handleSubmitDrawer} className="space-y-3 pt-1">
              <div>
                <label
                  htmlFor="req-client-name"
                  className="block font-mono text-[11px] text-[#596068] mb-1"
                >
                  Your Name
                </label>
                <input
                  id="req-client-name"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3 py-2 rounded-md text-xs border border-[#D4D1C8] bg-[#FAF9F7] text-[#0E1114] focus:outline-none focus:border-[#0E1114]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="req-client-email"
                    className="block font-mono text-[11px] text-[#596068] mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="req-client-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3 py-2 rounded-md text-xs border border-[#D4D1C8] bg-[#FAF9F7] text-[#0E1114] focus:outline-none focus:border-[#0E1114]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="req-parish"
                    className="block font-mono text-[11px] text-[#596068] mb-1"
                  >
                    {siteSettings.regionLabel}
                  </label>
                  <select
                    id="req-parish"
                    value={parish}
                    onChange={(e) => setParish(e.target.value)}
                    className="w-full px-3 py-2 rounded-md text-xs border border-[#D4D1C8] bg-[#FAF9F7] text-[#0E1114] focus:outline-none focus:border-[#0E1114]"
                  >
                    {siteSettings.regionsList.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="req-delivery-note"
                  className="block font-mono text-[11px] text-[#596068] mb-1"
                >
                  Project Delivery Note
                </label>
                <textarea
                  id="req-delivery-note"
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Site slope, track carry access, or phase timing..."
                  className="w-full px-3 py-2 rounded-md text-xs border border-[#D4D1C8] bg-[#FAF9F7] text-[#0E1114] focus:outline-none focus:border-[#0E1114]"
                />
              </div>

              {submitError && (
                <p
                  role="alert"
                  className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2"
                >
                  {submitError}
                </p>
              )}

              {submittedRef && (
                <div className="bg-[#EEF4F1] border border-[#B8CFC4] rounded-md px-3.5 py-3 text-xs text-[#1C3D32] space-y-2">
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        Requisition {submittedRef.orderId} Logged in SQL
                      </p>
                      <p className="text-[11px] text-[#2F5347] mt-0.5">
                        Queued for Kingston Mill review. Track your fabrication status anytime.
                      </p>
                    </div>
                  </div>
                  {onTrackSubmittedOrder && (
                    <button
                      type="button"
                      onClick={() =>
                        onTrackSubmittedOrder(submittedRef.orderId, submittedRef.email)
                      }
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1C3D32] underline underline-offset-4 hover:text-[#0D1114] cursor-pointer"
                    >
                      Track Order {submittedRef.orderId}
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-md text-xs font-semibold bg-[#0D1114] text-white hover:bg-[#1C3D32] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? `Submitting to ${siteSettings.millName}...`
                  : `Submit Requisition Request (${siteSettings.currencyCode})`}
              </button>

              <button
                type="button"
                onClick={handleDownloadSpecPackage}
                className="w-full py-2.5 px-4 rounded-md text-xs font-medium border border-[#D4D1C8] text-[#0E1114] hover:border-[#0E1114] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Spec Package
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* === SUB-VIEW 2: SIDE-BY-SIDE PHOTOREALISTIC MODEL COMPARISON === */}
      {subView === 'compare' && (
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0E1114]">
              Side-by-Side Modular Pavilion Comparison
            </h2>
            <p className="text-sm text-[#596068]">
              Compare bay span, wall piece counts, raw material takeoff, and published{' '}
              {siteSettings.currencyCode} yard pricing across any two {siteSettings.brandName}{' '}
              editions.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              {
                side: 'Left',
                presetId: leftPresetId,
                setPresetId: setLeftPresetId,
                data: leftCompare,
              },
              {
                side: 'Right',
                presetId: rightPresetId,
                setPresetId: setRightPresetId,
                data: rightCompare,
              },
            ].map(({ side, presetId, setPresetId, data }) => {
              const photo = PRESET_EXTERIOR_PHOTOS[presetId];
              return (
                <article
                  key={side}
                  className="bg-white border border-[#E3E1DB] rounded-lg overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#151B20] overflow-hidden relative">
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-3 left-3 bg-[#0D1114]/85 backdrop-blur-sm text-white px-3 py-1 rounded font-mono text-[11px]">
                        {data.metrics.baysX} × {data.metrics.baysZ || 1} Bays ·{' '}
                        {data.metrics.frontSpanFt} ft span
                      </div>
                    </div>

                    <div className="p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] pb-4">
                        <div className="flex items-center gap-2">
                          <label htmlFor={`compare-${side}`} className="sr-only">
                            Select {side} model
                          </label>
                          <select
                            id={`compare-${side}`}
                            value={presetId}
                            onChange={(e) => setPresetId(e.target.value as PresetId)}
                            className="font-display text-xl font-semibold text-[#0E1114] bg-[#F4F3F0] border border-[#D4D1C8] rounded-md px-3 py-1.5 cursor-pointer"
                          >
                            {COMPARE_PRESETS.map((pid) => (
                              <option key={pid} value={pid}>
                                {siteSettings.brandName}: {HOUSE_PRESETS[pid].name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="font-mono text-xl font-semibold text-[#0E1114] tabular-nums">
                          {formatMoney(
                            getEffectivePresetPrice(
                              presetId,
                              siteSettings,
                              data.metrics.cassettesAndHardwareSubtotalJmd,
                            ),
                            siteSettings,
                          )}
                        </span>
                      </div>

                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7F6F3] rounded-md p-3.5 text-xs">
                        <div>
                          <dt className="font-mono text-[10px] text-[#6B7178]">Wall Pieces</dt>
                          <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                            {data.metrics.wallBayCount} lower / {data.metrics.upperCassetteCount} upper
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] text-[#6B7178]">Plywood</dt>
                          <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                            {data.metrics.materialsSummary.plywoodSheets} sheets
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] text-[#6B7178]">2×4×16 Timber</dt>
                          <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                            {data.metrics.materialsSummary.timberSticks2x4x16} sticks
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] text-[#6B7178]">M12 Bolts</dt>
                          <dd className="font-mono font-semibold text-[#0E1114] mt-0.5 tabular-nums">
                            {data.metrics.materialsSummary.edgeBolts} pcs
                          </dd>
                        </div>
                      </dl>

                      <ul className="space-y-2 text-xs text-[#3F454C] leading-relaxed">
                        <li>
                          — <strong className="text-[#0E1114]">Footprint:</strong>{' '}
                          {data.metrics.frontSpanFt} ft wide × {data.metrics.depthSpanFt || 4.2} ft
                          deep ({data.preset.verandaNote})
                        </li>
                        <li>
                          — <strong className="text-[#0E1114]">Roof System:</strong> Mono-slope
                          corrugated galvanized zinc ({data.metrics.materialsSummary.zincSheets}{' '}
                          sheets) draining to rear 6" PVC gutter
                        </li>
                        <li>
                          — <strong className="text-[#0E1114]">Joinery:</strong> 0.502" routed
                          inner dado, zero face bolts, 100% swappable wall bays
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenPresetInBuilder(presetId)}
                      className="w-full py-3 px-4 rounded-md text-xs font-semibold bg-[#0D1114] text-white hover:bg-[#1C3D32] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      Open {data.preset.name} in 3D Builder
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* === SUB-VIEW 3: PHOTOREALISTIC CONSTRUCTION & JOINERY STUDY === */}
      {subView === 'joinery' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {JOINERY_SPECIMENS.map((spec) => {
              const photo = CASSETTE_STUDIO_PHOTOS[spec.code];
              return (
                <article
                  key={spec.code}
                  className="bg-white border border-[#E3E1DB] rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch"
                >
                  <div className="sm:col-span-5 bg-[#ECE9E3] min-h-[180px]">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] text-[#8D592C]">
                        SPECIMEN {spec.code} · {spec.tolerance}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-[#0E1114]">
                        {spec.title}
                      </h3>
                      <p className="text-xs text-[#4A4F55] leading-relaxed">{spec.detail}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="bg-[#0D1114] text-[#F4F3F0] rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="font-mono text-xs text-[#C5834B]">
                KINGSTON MILL 02 · STRUCTURAL VERIFICATION
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Built to unbolt cleanly after 10 Jamaican hurricane seasons.
              </h2>
              <p className="text-sm text-[#C7C2B9] leading-relaxed">
                Every wall bay shares identical 50.00-inch outer stiles and matched M12 pocket bore
                heights. Swap a solid wall for a door or louver bay in under 45 minutes using a
                single 19mm box wrench—without disturbing adjacent walls or the mono-slope zinc roof.
              </p>
            </div>
            <div className="lg:col-span-7">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/15 font-mono text-[11px] text-[#9AA3AC]">
                    <th className="py-2 pr-3 font-medium">Engineering Parameter</th>
                    <th className="py-2 pr-3 font-medium">Specification</th>
                    <th className="py-2 font-medium text-right">Tolerance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-mono">
                  {[
                    ['Bay Centerline Module', '50.00 in uniform width', '±0.030 in'],
                    ['CNC Inner Dado Groove', '0.502 in depth × 0.520 in width', '±0.015 in'],
                    ['Side-to-Side Edge Fastener', '4 × M12×140mm hot-dip galvanized', '42 Nm torque'],
                    ['Upper Clerestory Alignment', 'Flush vertical 2×4 stile stack', 'Strictly 0° level'],
                    ['Mono-Slope Zinc Weather Lap', '26-ga two-groove side overlap', '2%–5% pitch'],
                  ].map(([param, val, tol]) => (
                    <tr key={param}>
                      <td className="py-2.5 pr-3 font-sans text-[#E4DFD6]">{param}</td>
                      <td className="py-2.5 pr-3 text-[#C7C2B9]">{val}</td>
                      <td className="py-2.5 text-right text-[#C5834B] tabular-nums">{tol}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
