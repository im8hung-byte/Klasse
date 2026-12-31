import { useMemo, useState } from 'react';
import { ArrowRight, Layers, Repeat, Scale, Truck } from 'lucide-react';
import { PresetId, SpecSystemId } from '../lib/cassetteMath';
import {
  buildStructureComparisonMatrix,
  computePhasedUpgradePlan,
} from '../lib/architecturalAnalytics';
import { formatMoney, SiteSettings } from '../lib/siteSettings';

interface PhasedGrowthComparatorProps {
  activeSpecSystem: SpecSystemId;
  siteSettings: SiteSettings;
  onOpenBuilder: (presetId: PresetId) => void;
}

const STARTER_PRESETS: { id: PresetId; name: string }[] = [
  { id: 'one-piece', name: 'One-Piece Starter' },
  { id: 'front', name: 'Front 5-Bay Veranda Run' },
  { id: 'mini', name: 'Mini 4×3 Studio' },
  { id: 'hall', name: 'Hall 7×4 Residence' },
];

const TARGET_PRESETS: { id: PresetId; name: string }[] = [
  { id: 'mini', name: 'Mini 4×3 Studio' },
  { id: 'hall', name: 'Hall 7×4 Residence' },
  { id: 'base', name: 'Base 9×7 Residence' },
  { id: 'square-40', name: 'Square 40′ × 40′ Residence' },
];

export function PhasedGrowthComparator({
  activeSpecSystem,
  siteSettings,
  onOpenBuilder,
}: PhasedGrowthComparatorProps) {
  const [mode, setMode] = useState<'matrix' | 'upgrade'>('matrix');
  const [fromPreset, setFromPreset] = useState<PresetId>('mini');
  const [toPreset, setToPreset] = useState<PresetId>('base');

  const matrixRows = useMemo(
    () => buildStructureComparisonMatrix(siteSettings, activeSpecSystem),
    [siteSettings, activeSpecSystem],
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

  return (
    <section
      id="section-comparator"
      className="scroll-mt-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-10"
    >
      <div className="rounded-[32px] bg-[#FFFFFF] border border-[#E3E5E2] p-6 sm:p-10 space-y-8 shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-medium text-[#8F5B30]">
              Interactive Engineering Matrix · Real Logistics &amp; Bolted Timber Equity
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
              aria-selected={mode === 'matrix'}
              onClick={() => setMode('matrix')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'matrix'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Structure Matrix (6)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upgrade'}
              onClick={() => setMode('upgrade')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                mode === 'upgrade'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
              Phased Equity Simulator
            </button>
          </div>
        </div>

        {mode === 'matrix' ? (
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
                      <p>{row.flatbedLoads} {row.flatbedLoads === 1 ? 'load' : 'loads'}</p>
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
                        3D Studio
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  Open {upgradePlan.toName} in 3D Studio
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
                    {upgradePlan.targetFlatbedLoads} {upgradePlan.targetFlatbedLoads === 1 ? 'load' : 'loads'}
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
