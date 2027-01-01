import { useEffect, useMemo, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import {
  adjustDepositMilestone,
  computeFinancingEstimate,
  computePaymentSchedule,
  DEFAULT_PAYMENT_MILESTONES,
  PaymentFrequency,
} from '../lib/financingEngine';
import type { SiteSettings } from '../lib/siteSettings';

interface PaymentFinancingEstimatorProps {
  purchasePriceJmd: number;
  modelLabel?: string;
  siteSettings: SiteSettings;
}

export function PaymentFinancingEstimator({
  purchasePriceJmd,
  modelLabel = 'Selected Configuration',
  siteSettings,
}: PaymentFinancingEstimatorProps) {
  const [currency, setCurrency] = useState<'JMD' | 'USD'>(
    siteSettings.currencyCode === 'USD' ? 'USD' : 'JMD',
  );
  const [customPriceJmd, setCustomPriceJmd] = useState<number | null>(null);
  const [depositPct, setDepositPct] = useState<number>(
    siteSettings.paymentMilestones?.[0]?.percentage ?? 10,
  );
  const [interestRatePct, setInterestRatePct] = useState<number>(8.5);
  const [termYears, setTermYears] = useState<number>(15);
  const [frequency, setFrequency] = useState<PaymentFrequency>('monthly');

  const activePriceJmd = customPriceJmd ?? purchasePriceJmd;

  useEffect(() => {
    setCustomPriceJmd(null);
  }, [purchasePriceJmd]);

  const adjustedStages = useMemo(
    () =>
      adjustDepositMilestone(
        siteSettings.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES,
        depositPct,
      ),
    [siteSettings.paymentMilestones, depositPct],
  );

  const schedule = useMemo(
    () =>
      computePaymentSchedule({
        totalJmd: activePriceJmd,
        currency,
        stages: adjustedStages,
        commercialUsdRateOverride: siteSettings.commercialUsdRate,
      }),
    [activePriceJmd, currency, adjustedStages, siteSettings.commercialUsdRate],
  );

  const financing = useMemo(
    () =>
      computeFinancingEstimate({
        purchasePriceJmd: activePriceJmd,
        depositPct: Math.max(10, depositPct),
        annualInterestRatePct: interestRatePct,
        termYears,
        frequency,
        currency,
        commercialUsdRateOverride: siteSettings.commercialUsdRate,
      }),
    [
      activePriceJmd,
      depositPct,
      interestRatePct,
      termYears,
      frequency,
      currency,
      siteSettings.commercialUsdRate,
    ],
  );

  const scenarios = useMemo(
    () =>
      [5, 10, 15, 20].map((yrs) =>
        computeFinancingEstimate({
          purchasePriceJmd: activePriceJmd,
          depositPct: Math.max(10, depositPct),
          annualInterestRatePct: interestRatePct,
          termYears: yrs,
          frequency,
          currency,
          commercialUsdRateOverride: siteSettings.commercialUsdRate,
        }),
      ),
    [activePriceJmd, depositPct, interestRatePct, frequency, currency, siteSettings.commercialUsdRate],
  );

  const symbol = currency === 'USD' ? 'US$' : 'J$';
  const fmt = (val: number) => `${symbol}${Math.round(val).toLocaleString('en-US')}`;

  return (
    <div
      data-testid="payment-financing-estimator"
      className="rounded-3xl bg-[#FFFFFF] border border-[#E3E5E2] p-5 sm:p-8 space-y-7 shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EFF1EE] pb-5">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] text-[#8F5B30]">
            JMD &amp; USD Financial Planning · 100% Reconciled Mill Milestones
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#131314]">
            Payment Milestones &amp; Financing Estimator
          </h3>
          <p className="text-xs text-[#5E6063]">
            Basis: <strong className="text-[#131314]">{modelLabel}</strong> · Rate: 1 USD = J$
            {schedule.fxRateJmdPerUnit.toFixed(2)} ({schedule.fxSource === 'admin-override' ? 'Approved Commercial Rate' : `${schedule.fxSource} FX`} · updated{' '}
            {schedule.fxUpdatedAt.slice(0, 10)}) · {schedule.roundingRule}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#EFF1EE] shrink-0 self-start md:self-auto">
          {(['JMD', 'USD'] as const).map((code) => (
            <button
              key={code}
              type="button"
              data-testid={`finance-currency-${code}`}
              onClick={() => setCurrency(code)}
              className={`px-4 py-1.5 rounded-full font-mono text-xs font-semibold transition-colors cursor-pointer ${
                currency === code
                  ? 'bg-[#131314] text-[#F2F3F1]'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="fin-price" className="block font-mono text-[10px] text-[#5E6063]">
              Purchase Price (Base JMD)
            </label>
            {customPriceJmd !== null && (
              <button
                type="button"
                onClick={() => setCustomPriceJmd(null)}
                className="font-mono text-[10px] text-[#8F5B30] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id="fin-price"
            type="number"
            min={50000}
            step={25000}
            value={activePriceJmd}
            onChange={(e) => setCustomPriceJmd(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2 font-mono text-xs text-[#131314] tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="fin-deposit" className="block font-mono text-[10px] text-[#5E6063] mb-1">
            Reservation / Initial Deposit ({depositPct}%)
          </label>
          <input
            id="fin-deposit"
            type="range"
            min={5}
            max={50}
            step={5}
            value={depositPct}
            onChange={(e) => setDepositPct(Number(e.target.value))}
            className="w-full mt-2 accent-[#131314]"
          />
        </div>

        <div>
          <label htmlFor="fin-rate" className="block font-mono text-[10px] text-[#5E6063] mb-1">
            Illustrative Annual Interest ({interestRatePct.toFixed(1)}%)
          </label>
          <input
            id="fin-rate"
            type="number"
            min={0}
            max={25}
            step={0.25}
            value={interestRatePct}
            onChange={(e) => setInterestRatePct(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
            className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2 font-mono text-xs text-[#131314] tabular-nums"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="fin-term" className="block font-mono text-[10px] text-[#5E6063] mb-1">
              Term (Yrs)
            </label>
            <input
              id="fin-term"
              type="number"
              min={1}
              max={30}
              value={termYears}
              onChange={(e) => setTermYears(Math.max(1, Math.min(30, Number(e.target.value) || 10)))}
              className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-2 font-mono text-xs text-[#131314] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="fin-freq" className="block font-mono text-[10px] text-[#5E6063] mb-1">
              Frequency
            </label>
            <select
              id="fin-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as PaymentFrequency)}
              className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-2 py-2 font-mono text-xs text-[#131314]"
            >
              <option value="monthly">Monthly</option>
              <option value="biweekly">Bi-Weekly</option>
            </select>
          </div>
        </div>
      </div>

      {/* Two-Column Split: Mill Payment Milestones + Illustrative Financing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-baseline justify-between">
            <h4 className="font-display text-sm font-semibold text-[#131314]">
              Mill Fabrication Payment Milestones
            </h4>
            <span className="font-mono text-[11px] text-[#1B4332] tabular-nums">
              Reconciled Total: {schedule.totalPercentage}% ({fmt(schedule.totalDisplay)})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E3E5E2] font-mono text-[10px] text-[#5E6063]">
                  <th className="py-2 pr-3 font-medium">Stage</th>
                  <th className="py-2 px-2 font-medium text-right">%</th>
                  <th className="py-2 px-2 font-medium text-right">Milestone ({currency})</th>
                  <th className="py-2 pl-2 font-medium text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF1EE]">
                {schedule.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-[#131314]">{row.label}</p>
                      <p className="text-[11px] text-[#5E6063]">{row.trigger}</p>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right text-[#131314] tabular-nums">
                      {row.percentage}%
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right font-semibold text-[#131314] tabular-nums whitespace-nowrap">
                      {fmt(row.amountDisplay)}
                    </td>
                    <td className="py-2.5 pl-2 font-mono text-right text-[#5E6063] tabular-nums whitespace-nowrap">
                      {fmt(row.remainingBalanceDisplay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl bg-[#131314] text-[#F2F3F1] p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-[10px] text-[#D9A77A] inline-flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              ILLUSTRATIVE FINANCING ESTIMATE
            </p>
            <p className="font-mono text-3xl font-semibold text-white tabular-nums">
              {fmt(financing.estimatedInstallmentDisplay)}
              <span className="text-xs font-normal text-[#C4C7C5]">
                {' '}
                / {frequency === 'monthly' ? 'mo' : 'bi-wk'}
              </span>
            </p>
            <p className="text-xs text-[#C4C7C5] tabular-nums">
              Principal {fmt(financing.principalDisplay)} after {financing.depositPct}% deposit (
              {fmt(financing.depositDisplay)})
            </p>
          </div>

          <dl className="divide-y divide-white/10 border-t border-b border-white/10 text-xs font-mono tabular-nums">
            <div className="py-2 flex justify-between">
              <dt className="text-[#C4C7C5]">Total Interest ({termYears} yrs)</dt>
              <dd className="text-white">{fmt(financing.totalInterestDisplay)}</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-[#C4C7C5]">Total Loan Repayment</dt>
              <dd className="text-[#D9A77A] font-semibold">{fmt(financing.totalRepaymentDisplay)}</dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <p className="font-mono text-[10px] text-[#C4C7C5]">Compare Term Scenarios</p>
            <div className="grid grid-cols-2 gap-2">
              {scenarios.map((sc) => (
                <button
                  key={sc.termYears}
                  type="button"
                  onClick={() => setTermYears(sc.termYears)}
                  className={`rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                    sc.termYears === termYears
                      ? 'bg-[#D9A77A] text-[#131314]'
                      : 'bg-[#1E1F20] text-[#F2F3F1] hover:bg-[#282A2C]'
                  }`}
                >
                  <p className="font-mono text-[10px] opacity-80">{sc.termYears} Years</p>
                  <p className="font-mono text-xs font-semibold tabular-nums">
                    {fmt(sc.estimatedInstallmentDisplay)}/{frequency === 'monthly' ? 'mo' : '2wk'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[10px] text-[#C4C7C5]/80 leading-relaxed flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D9A77A]" aria-hidden="true" />
            <span>{financing.disclaimer}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
