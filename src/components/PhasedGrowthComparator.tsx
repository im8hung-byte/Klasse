import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Columns3, Eye, Layers, Repeat, Scale, Sparkles, Truck } from 'lucide-react';
import { PresetId, SpecSystemId } from '../lib/cassetteMath';
import { AUTHORITATIVE_MODELS } from '../lib/modelRegistry';
import {
  buildStructureComparisonMatrix,
  COMPARISON_PRESET_ORDER,
  computePhasedUpgradePlan,
  StructureComparisonRow,
} from '../lib/architecturalAnalytics';
import { PRESET_EXTERIOR_PHOTOS, PRESET_SECONDARY_PHOTOS, VERIFIED_SCHEMATICS } from '../lib/mediaAssets';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { PaymentFinancingEstimator } from './PaymentFinancingEstimator';

interface PhasedGrowthComparatorProps {
  activeSpecSystem: SpecSystemId;
  siteSettings: SiteSettings;
  onOpenBuilder: (presetId: PresetId) => void;
  onRequestQuote?: (presetId: PresetId) => void;
}

const STARTER_PRESET_IDS: readonly PresetId[] = ['one-piece', 'front', 'mini', 'hall'];
const TARGET_PRESET_IDS: readonly PresetId[] = ['mini', 'hall', 'base', 'square-40'];

const STARTER_PRESETS = STARTER_PRESET_IDS.map((id) => ({
  id,
  name: AUTHORITATIVE_MODELS[id].name,
}));

const TARGET_PRESETS = TARGET_PRESET_IDS.map((id) => ({
  id,
  name: AUTHORITATIVE_MODELS[id].name,
}));

const DEFAULT_COMPARE_SLOTS: [PresetId, PresetId, PresetId] = ['mini', 'hall', 'base'];

export function PhasedGrowthComparator({
  activeSpecSystem,
  siteSettings,
  onOpenBuilder,
  onRequestQuote,
}: PhasedGrowthComparatorProps) {
  const [mode, setMode] = useState<'side-by-side' | 'matrix' | 'upgrade' | 'financing'>('side-by-side');
  const [compareCount, setCompareCount] = useState<2 | 3 | 6>(3);
  const [highlightDiffs, setHighlightDiffs] = useState<boolean>(false);
  const [compareSlots, setCompareSlots] = useState<[PresetId, PresetId, PresetId]>(
    DEFAULT_COMPARE_SLOTS,
  );
  const [angleMode, setAngleMode] = useState<'front' | 'secondary' | 'plan'>('front');
  const [cardAngleOverrides, setCardAngleOverrides] = useState<
    Record<number, 'front' | 'secondary' | 'plan'>
  >({});
  const [fromPreset, setFromPreset] = useState<PresetId>('mini');
  const [toPreset, setToPreset] = useState<PresetId>('base');
  const [financePreset, setFinancePreset] = useState<PresetId>('base');

  const matrixRows = useMemo(
    () => buildStructureComparisonMatrix(siteSettings, activeSpecSystem),
    [siteSettings, activeSpecSystem],
  );

  const rowByPreset = useMemo(
    () =>
      Object.fromEntries(matrixRows.map((row) => [row.presetId, row])) as Record<
        PresetId,
        StructureComparisonRow
      >,
    [matrixRows],
  );

  const countByPreset = useMemo(
    () =>
      Object.fromEntries(matrixRows.map((row) => [row.presetId, row.totalCassettes])) as Record<
        PresetId,
        number
      >,
    [matrixRows],
  );

  const STARTER_OPTIONS = useMemo(
    () =>
      STARTER_PRESETS.map((opt) => ({
        id: opt.id,
        label: `${opt.name} (${countByPreset[opt.id] ?? 0} ${(countByPreset[opt.id] ?? 0) === 1 ? 'pc' : 'pcs'})`,
      })),
    [countByPreset],
  );

  const TARGET_OPTIONS = useMemo(
    () =>
      TARGET_PRESETS.map((opt) => ({
        id: opt.id,
        label: `${opt.name} (${countByPreset[opt.id] ?? 0} pcs)`,
      })),
    [countByPreset],
  );

  const upgradePlan = useMemo(
    () => computePhasedUpgradePlan(fromPreset, toPreset, siteSettings, activeSpecSystem),
    [fromPreset, toPreset, siteSettings, activeSpecSystem],
  );

  const equitySharePct =
    upgradePlan.targetTotalJmd > 0
      ? Math.min(
          100,
          Math.round((upgradePlan.retainedEquityJmd / upgradePlan.targetTotalJmd) * 100),
        )
      : 0;

  const activeSlots: PresetId[] =
    compareCount === 6 ? [...COMPARISON_PRESET_ORDER] : compareSlots.slice(0, compareCount);
  const baselineRow = rowByPreset[activeSlots[0]];

  const rowDiffFlags = useMemo(() => {
    const rows = activeSlots.map((id) => rowByPreset[id]).filter(Boolean);
    const hasDiff = (getter: (r: StructureComparisonRow) => string | number) =>
      new Set(rows.map(getter)).size > 1;
    return {
      footprint: hasDiff((r) => `${r.spanFeet}-${r.floorAreaSqFt}`),
      cassettes: hasDiff((r) => r.totalCassettes),
      weight: hasDiff((r) => r.totalWeightLbs),
      haulage: hasDiff((r) => `${r.flatbedLoads}-${r.crewDays}`),
      fitout: hasDiff((r) => (r.floorAreaSqFt >= 180 ? 'Full Fit-Out' : 'Structural Only')),
    };
  }, [activeSlots, rowByPreset]);

  const handleSlotChange = (index: number, nextPreset: PresetId) => {
    setCompareSlots((prev) => {
      const updated: [PresetId, PresetId, PresetId] = [...prev] as [PresetId, PresetId, PresetId];
      updated[index] = nextPreset;
      return updated;
    });
    setCardAngleOverrides((prev) => {
      if (!(index in prev)) return prev;
      const copy = { ...prev };
      delete copy[index];
      return copy;
    });
  };

  const handleGlobalAngleSwitch = (nextAngle: 'front' | 'secondary' | 'plan') => {
    setAngleMode(nextAngle);
    setCardAngleOverrides({});
  };

  const toggleCardAngle = (index: number) => {
    setCardAngleOverrides((prev) => {
      const current = prev[index] ?? angleMode;
      const next = current === 'front' ? 'secondary' : current === 'secondary' ? 'plan' : 'front';
      return { ...prev, [index]: next };
    });
  };

  return (
    <section
      id="section-comparator"
      className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-10"
    >
      <div className="rounded-[32px] bg-[#FFFFFF] border border-[#E3E5E2] p-6 sm:p-10 space-y-8 shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-medium text-[#8F5B30]">
              Model Comparison &amp; Phased Timber Equity
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#131314] leading-[1.08]">
              Compare every structure. Simulate phased expansion.
            </h2>
            <p className="text-xs sm:text-sm text-[#5E6063] leading-relaxed">
              Every figure below is computed directly from 50-inch cassette weights, 18-ft flatbed limits, concealed M12 seams, and live {siteSettings.currencyCode} yard rates.
            </p>
          </div>

          <div
            className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#EFF1EE] w-full sm:w-auto max-w-full shrink-0"
            role="tablist"
            aria-label="Engineering matrix views"
          >
            <button
              type="button"
              role="tab"
              data-testid="comparator-tab-side-by-side"
              aria-selected={mode === 'side-by-side'}
              onClick={() => setMode('side-by-side')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'side-by-side'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Side-by-Side
            </button>
            <button
              type="button"
              role="tab"
              data-testid="comparator-tab-matrix"
              aria-selected={mode === 'matrix'}
              onClick={() => setMode('matrix')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'matrix'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              All 6 Matrix
            </button>
            <button
              type="button"
              role="tab"
              data-testid="comparator-tab-upgrade"
              aria-selected={mode === 'upgrade'}
              onClick={() => setMode('upgrade')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'upgrade'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Phased Equity
            </button>
            <button
              type="button"
              role="tab"
              data-testid="comparator-tab-financing"
              aria-selected={mode === 'financing'}
              onClick={() => setMode('financing')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'financing'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Payment &amp; Financing
            </button>
          </div>
        </div>

        {mode === 'side-by-side' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFF1EE]">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#5E6063]">
                <span className="font-mono text-[11px] text-[#5E6063]">Compare</span>
                <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFF1EE]">
                  {([2, 3, 6] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setCompareCount(count)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        compareCount === count
                          ? 'bg-[#131314] text-[#F2F3F1]'
                          : 'text-[#5E6063] hover:text-[#131314]'
                      }`}
                    >
                      {count === 6 ? 'All 6' : `${count} Models`}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightDiffs((v) => !v)}
                  aria-pressed={highlightDiffs}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    highlightDiffs
                      ? 'bg-[#FDF3E3] text-[#8F5B30] border-[#E8C5A5]'
                      : 'bg-[#FFFFFF] text-[#5E6063] border-[#E3E5E2] hover:text-[#131314]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Highlight Differences
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#5E6063]">
                <span className="font-mono text-[11px] text-[#5E6063]">Visual</span>
                <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFF1EE]">
                  <button
                    type="button"
                    onClick={() => handleGlobalAngleSwitch('front')}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      angleMode === 'front'
                        ? 'bg-[#131314] text-[#F2F3F1]'
                        : 'text-[#5E6063] hover:text-[#131314]'
                    }`}
                  >
                    Front 0°
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGlobalAngleSwitch('secondary')}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      angleMode === 'secondary'
                        ? 'bg-[#131314] text-[#F2F3F1]'
                        : 'text-[#5E6063] hover:text-[#131314]'
                    }`}
                  >
                    Alternate Angle
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGlobalAngleSwitch('plan')}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      angleMode === 'plan'
                        ? 'bg-[#131314] text-[#F2F3F1]'
                        : 'text-[#5E6063] hover:text-[#131314]'
                    }`}
                  >
                    CAD Floorplan
                  </button>
                </div>
              </div>
            </div>

            <div
              data-testid="model-comparator-grid"
              className={`grid grid-cols-1 gap-6 ${
                compareCount === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {activeSlots.map((presetId, slotIndex) => {
                const row = rowByPreset[presetId];
                if (!row) return null;

                const cardAngle = cardAngleOverrides[slotIndex] ?? angleMode;
                const primaryPhoto = PRESET_EXTERIOR_PHOTOS[presetId];
                const secondaryEntry = PRESET_SECONDARY_PHOTOS[presetId];
                const planAsset = VERIFIED_SCHEMATICS[presetId].plan;
                const activePhoto =
                  cardAngle === 'plan'
                    ? planAsset
                    : cardAngle === 'secondary'
                      ? secondaryEntry.asset
                      : primaryPhoto;
                const activeViewLabel =
                  cardAngle === 'plan'
                    ? 'CAD Plan'
                    : cardAngle === 'secondary'
                      ? secondaryEntry.label
                      : 'Front 0°';

                const costDeltaJmd = baselineRow
                  ? row.exYardSubtotalJmd - baselineRow.exYardSubtotalJmd
                  : 0;
                const cassetteDelta = baselineRow
                  ? row.totalCassettes - baselineRow.totalCassettes
                  : 0;
                const pricePerSqFtJmd =
                  row.floorAreaSqFt > 0
                    ? Math.round(row.exYardSubtotalJmd / row.floorAreaSqFt)
                    : null;

                return (
                  <article
                    key={`compare-slot-${slotIndex}-${presetId}`}
                    className="flex flex-col justify-between rounded-3xl border border-[#E3E5E2] bg-[#FAFBFA] overflow-hidden"
                  >
                    <div>
                      {compareCount !== 6 && (
                        <div className="p-4 sm:p-5 border-b border-[#E3E5E2] bg-[#FFFFFF] flex items-center justify-between gap-3">
                          <label htmlFor={`compare-slot-select-${slotIndex}`} className="sr-only">
                            Select house model for column {slotIndex + 1}
                          </label>
                          <select
                            id={`compare-slot-select-${slotIndex}`}
                            data-testid={`compare-slot-select-${slotIndex}`}
                            value={presetId}
                            onChange={(e) => handleSlotChange(slotIndex, e.target.value as PresetId)}
                            className="w-full rounded-xl bg-[#F2F3F1] border border-transparent hover:border-[#D5D8D4] focus:border-[#131314] focus:bg-[#FFFFFF] px-3.5 py-2 text-sm font-display font-semibold text-[#131314] focus:outline-none cursor-pointer"
                          >
                            {COMPARISON_PRESET_ORDER.map((id) => {
                              const optionRow = rowByPreset[id];
                              return (
                                <option key={id} value={id}>
                                  {optionRow.name} · {optionRow.totalCassettes}{' '}
                                  {optionRow.totalCassettes === 1 ? 'pc' : 'pcs'}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}

                      <div className={`relative aspect-[16/10] w-full overflow-hidden ${cardAngle === 'plan' ? 'bg-[#FFFFFF]' : 'bg-[#131314]'}`}>
                        <img
                          src={activePhoto.src}
                          alt={activePhoto.alt}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full transition-opacity duration-300 ${
                            cardAngle === 'plan' ? 'object-contain p-2' : 'object-cover'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => toggleCardAngle(slotIndex)}
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#131314]/82 hover:bg-[#131314] text-[#F2F3F1] backdrop-blur-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                          aria-label={`Switch ${row.name} visual view`}
                        >
                          <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{activeViewLabel}</span>
                        </button>
                      </div>

                      <div className="p-5 sm:p-6 space-y-5">
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-xl font-semibold text-[#131314]">
                              {row.name}
                            </h3>
                            <span className="font-mono text-[11px] text-[#8F5B30] tabular-nums whitespace-nowrap">
                              {slotIndex === 0
                                ? 'Baseline'
                                : cassetteDelta === 0
                                  ? 'Same count'
                                  : `${cassetteDelta > 0 ? '+' : ''}${cassetteDelta} pcs`}
                            </span>
                          </div>
                          <p className="text-xs text-[#5E6063] leading-relaxed">{row.subtitle}</p>
                        </div>

                        <div className="pt-4 border-t border-[#E3E5E2] flex items-baseline justify-between gap-3">
                          <div>
                            <p className="font-mono text-[10px] text-[#5E6063]">
                              Ex-Yard ({siteSettings.currencyCode})
                            </p>
                            <p className="font-mono text-2xl font-semibold text-[#131314] tabular-nums mt-0.5">
                              {formatMoney(row.exYardSubtotalJmd, siteSettings)}
                            </p>
                          </div>
                          <div className="text-right font-mono text-[11px] tabular-nums">
                            {slotIndex === 0 ? (
                              <span className="text-[#5E6063]">
                                {pricePerSqFtJmd
                                  ? `${formatMoney(pricePerSqFtJmd, siteSettings)} / sq ft`
                                  : 'Single unit'}
                              </span>
                            ) : (
                              <span className={costDeltaJmd >= 0 ? 'text-[#131314]' : 'text-[#8F5B30]'}>
                                {costDeltaJmd === 0
                                  ? 'Same total'
                                  : `${costDeltaJmd > 0 ? '+' : '−'}${formatMoney(Math.abs(costDeltaJmd), siteSettings)}`}
                              </span>
                            )}
                          </div>
                        </div>

                        <dl className="divide-y divide-[#E3E5E2] border-t border-b border-[#E3E5E2] text-xs">
                          <div className={`py-2.5 flex items-baseline justify-between gap-3 ${highlightDiffs && rowDiffFlags.footprint ? 'bg-[#FDF3E3]/70 -mx-2 px-2 rounded-lg' : ''}`}>
                            <dt className="text-[#5E6063]">Footprint &amp; Span</dt>
                            <dd className="font-mono text-[#131314] tabular-nums text-right">
                              {row.spanFeet}
                              {row.floorAreaSqFt > 0
                                ? ` · ${row.floorAreaSqFt.toLocaleString()} sq ft`
                                : ''}
                            </dd>
                          </div>
                          <div className={`py-2.5 flex items-baseline justify-between gap-3 ${highlightDiffs && rowDiffFlags.cassettes ? 'bg-[#FDF3E3]/70 -mx-2 px-2 rounded-lg' : ''}`}>
                            <dt className="text-[#5E6063]">Cassettes</dt>
                            <dd className="font-mono text-[#131314] tabular-nums text-right">
                              <strong className="font-semibold">{row.totalCassettes}</strong>
                              <span className="text-[#5E6063]">
                                {' '}
                                ({row.wallCassettes}W · {row.upperCassettes}UP · {row.roofCassettes}RF)
                              </span>
                            </dd>
                          </div>
                          <div className={`py-2.5 flex items-baseline justify-between gap-3 ${highlightDiffs && rowDiffFlags.weight ? 'bg-[#FDF3E3]/70 -mx-2 px-2 rounded-lg' : ''}`}>
                            <dt className="text-[#5E6063]">Dry Weight · Bolts</dt>
                            <dd className="font-mono text-[#131314] tabular-nums text-right">
                              {row.totalWeightLbs.toLocaleString()} lbs · {row.concealedM12Bolts} M12
                            </dd>
                          </div>
                          <div className={`py-2.5 flex items-baseline justify-between gap-3 ${highlightDiffs && rowDiffFlags.haulage ? 'bg-[#FDF3E3]/70 -mx-2 px-2 rounded-lg' : ''}`}>
                            <dt className="text-[#5E6063]">Haulage · Crew</dt>
                            <dd className="font-mono text-[#131314] tabular-nums text-right">
                              {row.flatbedLoads} {row.flatbedLoads === 1 ? 'flatbed' : 'flatbeds'} ·{' '}
                              {row.crewDays} {row.crewDays === 1 ? 'day' : 'days'}
                            </dd>
                          </div>
                          <div className={`py-2.5 flex items-baseline justify-between gap-3 ${highlightDiffs && rowDiffFlags.fitout ? 'bg-[#FDF3E3]/70 -mx-2 px-2 rounded-lg' : ''}`}>
                            <dt className="text-[#5E6063]">Interior Fit-Out</dt>
                            <dd className="font-mono text-[#131314] text-right">
                              {row.floorAreaSqFt >= 180 ? 'Kitchen · Bath · Storage' : 'Structural Envelope'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 pb-5 sm:pb-6 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenBuilder(row.presetId)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Configure
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {onRequestQuote && (
                        <button
                          type="button"
                          onClick={() => onRequestQuote(row.presetId)}
                          className="px-4 py-3 rounded-full text-xs font-semibold bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Request Quote
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : mode === 'matrix' ? (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[820px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E5E2] font-mono text-[11px] text-[#5E6063]">
                  <th className="py-3 pr-4 font-medium">Structure</th>
                  <th className="py-3 px-3 font-medium">Span / Area</th>
                  <th className="py-3 px-3 font-medium text-right">Cassettes</th>
                  <th className="py-3 px-3 font-medium text-right">Dry Weight</th>
                  <th className="py-3 px-3 font-medium text-right">M12 Bolts</th>
                  <th className="py-3 px-3 font-medium text-right">Flatbeds · Crew</th>
                  <th className="py-3 px-3 font-medium text-right">
                    Ex-Yard ({siteSettings.currencyCode})
                  </th>
                  <th className="py-3 pl-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF1EE] text-xs">
                {matrixRows.map((row) => (
                  <tr
                    key={row.presetId}
                    className="group hover:bg-[#F7F8F7] transition-colors"
                  >
                    <td className="py-4 pr-4">
                      <p className="font-display text-sm font-semibold text-[#131314]">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-[#5E6063] mt-0.5">{row.subtitle}</p>
                    </td>
                    <td className="py-4 px-3 font-mono text-[#131314] tabular-nums whitespace-nowrap">
                      <p>{row.spanFeet}</p>
                      <p className="text-[11px] text-[#5E6063]">
                        ~{row.floorAreaSqFt.toLocaleString()} sq ft
                      </p>
                    </td>
                    <td className="py-4 px-3 font-mono text-right text-[#131314] tabular-nums whitespace-nowrap">
                      <p className="font-semibold">{row.totalCassettes} pcs</p>
                      <p className="text-[11px] text-[#5E6063]">{row.wallCassettes} wall</p>
                    </td>
                    <td className="py-4 px-3 font-mono text-right text-[#131314] tabular-nums whitespace-nowrap">
                      {row.totalWeightLbs.toLocaleString()} lbs
                    </td>
                    <td className="py-4 px-3 font-mono text-right text-[#5E6063] tabular-nums whitespace-nowrap">
                      {row.concealedM12Bolts}
                    </td>
                    <td className="py-4 px-3 font-mono text-right text-[#131314] tabular-nums whitespace-nowrap">
                      <p>
                        {row.flatbedLoads} {row.flatbedLoads === 1 ? 'load' : 'loads'}
                      </p>
                      <p className="text-[11px] text-[#5E6063]">{row.crewDays} days</p>
                    </td>
                    <td className="py-4 px-3 font-mono text-right text-sm font-semibold text-[#131314] tabular-nums whitespace-nowrap">
                      {formatMoney(row.exYardSubtotalJmd, siteSettings)}
                    </td>
                    <td className="py-4 pl-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenBuilder(row.presetId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#EFF1EE] text-[#131314] hover:bg-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer"
                      >
                        Reality Studio
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : mode === 'financing' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {COMPARISON_PRESET_ORDER.map((id) => {
                  const r = rowByPreset[id];
                  if (!r) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFinancePreset(id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                        financePreset === id
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'bg-[#EFF1EE] text-[#5E6063] hover:text-[#131314]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
              {onRequestQuote && (
                <button
                  type="button"
                  onClick={() => onRequestQuote(financePreset)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#8F5B30] text-white text-xs font-semibold hover:bg-[#7A4D27] cursor-pointer"
                >
                  Request Formal Quote for {rowByPreset[financePreset]?.name}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <PaymentFinancingEstimator
              key={financePreset}
              purchasePriceJmd={rowByPreset[financePreset]?.exYardSubtotalJmd ?? 2098000}
              modelLabel={`${rowByPreset[financePreset]?.name ?? 'Residence 9×6'} (${rowByPreset[financePreset]?.totalCassettes ?? 96} pcs)`}
              siteSettings={siteSettings}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-3xl bg-[#EFF1EE] p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="upgrade-from-select"
                    className="block font-mono text-[11px] text-[#5E6063] mb-1.5"
                  >
                    Phase 01 · Existing Structure You Own
                  </label>
                  <select
                    id="upgrade-from-select"
                    value={fromPreset}
                    onChange={(e) => setFromPreset(e.target.value as PresetId)}
                    className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-4 py-3 text-sm font-medium text-[#131314] focus:border-[#131314] focus:outline-none cursor-pointer"
                  >
                    {STARTER_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="upgrade-to-select"
                    className="block font-mono text-[11px] text-[#5E6063] mb-1.5"
                  >
                    Phase 02 · Future Target Residence
                  </label>
                  <select
                    id="upgrade-to-select"
                    value={toPreset}
                    onChange={(e) => setToPreset(e.target.value as PresetId)}
                    className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-4 py-3 text-sm font-medium text-[#131314] focus:border-[#131314] focus:outline-none cursor-pointer"
                  >
                    {TARGET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3E5E2] space-y-2 text-xs text-[#5E6063] leading-relaxed">
                <p>
                  Because every 50-inch cassette unbolts cleanly with a 19mm box wrench, your existing walls, glass, doors, and roof modules roll directly into the expanded footprint.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenBuilder(toPreset)}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
                >
                  Open {upgradePlan.toName} in Reality Studio
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-3xl bg-[#131314] text-[#F2F3F1] p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] text-[#D9A77A]">
                    Unbolt &amp; Expand Equity Calculation
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-white mt-1">
                    {upgradePlan.fromName} → {upgradePlan.toName}
                  </h3>
                </div>
                <span className="font-mono text-sm font-semibold text-[#D9A77A] tabular-nums">
                  {upgradePlan.reuseRatePct}% Cassette Reuse
                </span>
              </div>

              {/* Visual Equity Split Bar */}
              <div className="space-y-2">
                <div className="h-3 w-full rounded-full bg-[#282A2C] overflow-hidden flex">
                  <div
                    className="h-full bg-[#D9A77A] transition-all duration-300"
                    style={{ width: `${equitySharePct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-[#C4C7C5] tabular-nums">
                  <span>
                    Carried-Over Equity ({equitySharePct}%):{' '}
                    <strong className="text-white">
                      {formatMoney(upgradePlan.retainedEquityJmd, siteSettings)}
                    </strong>
                  </span>
                  <span>
                    Net New Cassettes:{' '}
                    <strong className="text-white">
                      {formatMoney(upgradePlan.incrementalCostJmd, siteSettings)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-[#1E1F20] p-4 space-y-1">
                  <p className="font-mono text-[10px] text-[#C4C7C5]">Reused Modules</p>
                  <p className="font-mono text-lg font-semibold text-[#D9A77A] tabular-nums">
                    {upgradePlan.reusedCassettes} pcs
                  </p>
                </div>
                <div className="rounded-2xl bg-[#1E1F20] p-4 space-y-1">
                  <p className="font-mono text-[10px] text-[#C4C7C5]">Additional Modules</p>
                  <p className="font-mono text-lg font-semibold text-white tabular-nums">
                    +{upgradePlan.addedCassettes} pcs
                  </p>
                </div>
                <div className="rounded-2xl bg-[#1E1F20] p-4 space-y-1">
                  <p className="font-mono text-[10px] text-[#C4C7C5] inline-flex items-center gap-1">
                    <Truck className="w-3 h-3" aria-hidden="true" />
                    Target Haulage
                  </p>
                  <p className="font-mono text-lg font-semibold text-white tabular-nums">
                    {upgradePlan.targetFlatbedLoads}{' '}
                    {upgradePlan.targetFlatbedLoads === 1 ? 'load' : 'loads'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#1E1F20] p-4 space-y-1">
                  <p className="font-mono text-[10px] text-[#C4C7C5] inline-flex items-center gap-1">
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    Crew Bolt-Up
                  </p>
                  <p className="font-mono text-lg font-semibold text-white tabular-nums">
                    {upgradePlan.targetCrewDays} days
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
