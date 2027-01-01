/**
 * Authoritative Payment Milestone & Illustrative Financing Estimator (JMD & USD).
 * Enforces exact 100% milestone reconciliation, transparent FX rate sourcing,
 * and standard amortized installment math clearly qualified as illustrative.
 */

import { CurrencyCode, getFxSnapshot } from './currency';

export interface PaymentMilestoneStage {
  id: string;
  label: string;
  percentage: number;
  trigger: string;
}

export const DEFAULT_PAYMENT_MILESTONES: PaymentMilestoneStage[] = [
  {
    id: 'reservation',
    label: 'Reservation & Slot Hold',
    percentage: 10,
    trigger: 'Locks mill fabrication slot & pricing for 30 days',
  },
  {
    id: 'contract-approval',
    label: 'Contract & Specification Sign-Off',
    percentage: 25,
    trigger: 'Releases kiln-dried timber & glazing procurement',
  },
  {
    id: 'mill-commencement',
    label: 'CNC Milling Commencement',
    percentage: 30,
    trigger: 'Starts 50-inch dado routing & cassette assembly',
  },
  {
    id: 'qc-completion',
    label: 'Mill QC Sign-Off & Dispatch Prep',
    percentage: 25,
    trigger: 'Post-inspection release for flatbed loading',
  },
  {
    id: 'final-handover',
    label: 'Delivery & Final Handover',
    percentage: 10,
    trigger: 'Upon site delivery & bolt-up verification',
  },
];

export interface ComputedMilestoneRow extends PaymentMilestoneStage {
  amountJmd: number;
  amountDisplay: number;
  cumulativePct: number;
  remainingBalanceJmd: number;
  remainingBalanceDisplay: number;
}

export interface PaymentScheduleResult {
  totalJmd: number;
  totalDisplay: number;
  currency: CurrencyCode;
  fxRateJmdPerUnit: number;
  fxSource: 'live' | 'cached' | 'reference' | 'admin-override';
  fxUpdatedAt: string;
  roundingRule: string;
  totalPercentage: number;
  reconciledTo100: boolean;
  rows: ComputedMilestoneRow[];
}

export type PaymentFrequency = 'monthly' | 'biweekly';

export interface FinancingInputs {
  purchasePriceJmd: number;
  depositPct: number;
  annualInterestRatePct: number;
  termYears: number;
  frequency: PaymentFrequency;
  currency: CurrencyCode;
  commercialUsdRateOverride?: number | null;
}

export interface FinancingEstimateResult {
  isIllustrative: true;
  disclaimer: string;
  currency: CurrencyCode;
  fxRateJmdPerUnit: number;
  fxSource: 'live' | 'cached' | 'reference' | 'admin-override';
  fxUpdatedAt: string;
  purchasePriceDisplay: number;
  depositPct: number;
  depositDisplay: number;
  principalDisplay: number;
  annualInterestRatePct: number;
  termYears: number;
  frequency: PaymentFrequency;
  numberOfPayments: number;
  estimatedInstallmentDisplay: number;
  totalInterestDisplay: number;
  totalRepaymentDisplay: number;
}

export function resolveExchangeRate(
  currency: CurrencyCode,
  commercialUsdRateOverride?: number | null,
): {
  jmdPerUnit: number;
  source: 'live' | 'cached' | 'reference' | 'admin-override';
  updatedAt: string;
  roundingRule: string;
} {
  const snap = getFxSnapshot();
  if (currency === 'JMD') {
    return {
      jmdPerUnit: 1,
      source: snap.source,
      updatedAt: snap.updatedAtUtc,
      roundingRule: 'Rounded to nearest whole JMD',
    };
  }
  if (
    currency === 'USD' &&
    typeof commercialUsdRateOverride === 'number' &&
    Number.isFinite(commercialUsdRateOverride) &&
    commercialUsdRateOverride >= 100 &&
    commercialUsdRateOverride <= 300
  ) {
    return {
      jmdPerUnit: commercialUsdRateOverride,
      source: 'admin-override',
      updatedAt: snap.updatedAtUtc,
      roundingRule: 'Rounded to nearest whole USD (approved commercial rate)',
    };
  }
  const jmdPerUnit = snap.jmdPerUnit[currency] || 156.5;
  return {
    jmdPerUnit,
    source: snap.source,
    updatedAt: snap.updatedAtUtc,
    roundingRule: `Rounded to nearest whole ${currency} (base JMD ÷ ${jmdPerUnit.toFixed(2)})`,
  };
}

/**
 * Normalizes any custom milestone list so stages always sum to exactly 100%.
 * If a user edits the reservation deposit, the remaining stages scale proportionally
 * and any integer rounding residual is applied to the final stage.
 */
export function normalizeMilestonesTo100(
  stages: PaymentMilestoneStage[],
): PaymentMilestoneStage[] {
  if (stages.length === 0) return DEFAULT_PAYMENT_MILESTONES.map((s) => ({ ...s }));
  const cleaned = stages.map((s) => ({
    ...s,
    percentage: Math.max(0, Math.min(100, Math.round(Number(s.percentage) || 0))),
  }));
  const sum = cleaned.reduce((acc, s) => acc + s.percentage, 0);
  if (sum === 100) return cleaned;
  if (sum === 0) {
    return DEFAULT_PAYMENT_MILESTONES.map((s) => ({ ...s }));
  }

  let running = 0;
  return cleaned.map((stage, idx) => {
    if (idx === cleaned.length - 1) {
      return { ...stage, percentage: Math.max(0, 100 - running) };
    }
    const scaled = Math.round((stage.percentage / sum) * 100);
    const bounded = Math.min(scaled, Math.max(0, 100 - running));
    running += bounded;
    return { ...stage, percentage: bounded };
  });
}

/**
 * Adjusts the initial reservation/deposit percentage (5%–50%) while scaling remaining
 * milestones proportionally so the schedule strictly reconciles to 100%.
 */
export function adjustDepositMilestone(
  stages: PaymentMilestoneStage[],
  depositPct: number,
): PaymentMilestoneStage[] {
  const base = stages.length >= 2 ? stages : DEFAULT_PAYMENT_MILESTONES;
  const clampedDeposit = Math.max(5, Math.min(50, Math.round(depositPct)));
  const rest = base.slice(1);
  const restTotal = rest.reduce((sum, s) => sum + Math.max(1, s.percentage), 0);
  const remainingTarget = 100 - clampedDeposit;

  let assigned = clampedDeposit;
  const adjustedRest = rest.map((stage, idx) => {
    if (idx === rest.length - 1) {
      return { ...stage, percentage: Math.max(0, 100 - assigned) };
    }
    const share = Math.round((Math.max(1, stage.percentage) / restTotal) * remainingTarget);
    const bounded = Math.min(share, Math.max(0, 100 - assigned));
    assigned += bounded;
    return { ...stage, percentage: bounded };
  });

  return [{ ...base[0], percentage: clampedDeposit }, ...adjustedRest];
}

export function computePaymentSchedule(options: {
  totalJmd: number;
  currency: CurrencyCode;
  stages?: PaymentMilestoneStage[];
  commercialUsdRateOverride?: number | null;
}): PaymentScheduleResult {
  const totalJmd = Math.max(0, Math.round(options.totalJmd));
  const fx = resolveExchangeRate(options.currency, options.commercialUsdRateOverride);
  const totalDisplay =
    options.currency === 'JMD' ? totalJmd : Math.round(totalJmd / fx.jmdPerUnit);

  const stages = normalizeMilestonesTo100(options.stages ?? DEFAULT_PAYMENT_MILESTONES);

  let cumulativePct = 0;
  let allocatedJmd = 0;
  let allocatedDisplay = 0;

  const rows: ComputedMilestoneRow[] = stages.map((stage, idx) => {
    const isLast = idx === stages.length - 1;
    const amountJmd = isLast
      ? Math.max(0, totalJmd - allocatedJmd)
      : Math.round((totalJmd * stage.percentage) / 100);
    const amountDisplay = isLast
      ? Math.max(0, totalDisplay - allocatedDisplay)
      : Math.round((totalDisplay * stage.percentage) / 100);

    allocatedJmd += amountJmd;
    allocatedDisplay += amountDisplay;
    cumulativePct += stage.percentage;

    return {
      ...stage,
      amountJmd,
      amountDisplay,
      cumulativePct,
      remainingBalanceJmd: Math.max(0, totalJmd - allocatedJmd),
      remainingBalanceDisplay: Math.max(0, totalDisplay - allocatedDisplay),
    };
  });

  const totalPercentage = rows.reduce((sum, r) => sum + r.percentage, 0);

  return {
    totalJmd,
    totalDisplay,
    currency: options.currency,
    fxRateJmdPerUnit: fx.jmdPerUnit,
    fxSource: fx.source,
    fxUpdatedAt: fx.updatedAt,
    roundingRule: fx.roundingRule,
    totalPercentage,
    reconciledTo100: totalPercentage === 100,
    rows,
  };
}

export function computeFinancingEstimate(inputs: FinancingInputs): FinancingEstimateResult {
  const fx = resolveExchangeRate(inputs.currency, inputs.commercialUsdRateOverride);
  const purchasePriceJmd = Math.max(0, Math.round(inputs.purchasePriceJmd));
  const purchasePriceDisplay =
    inputs.currency === 'JMD'
      ? purchasePriceJmd
      : Math.round(purchasePriceJmd / fx.jmdPerUnit);

  const depositPct = Math.max(5, Math.min(80, Number(inputs.depositPct) || 20));
  const annualInterestRatePct = Math.max(0, Math.min(25, Number(inputs.annualInterestRatePct) || 0));
  const termYears = Math.max(1, Math.min(30, Math.round(Number(inputs.termYears) || 10)));
  const periodsPerYear = inputs.frequency === 'biweekly' ? 26 : 12;
  const numberOfPayments = termYears * periodsPerYear;

  const depositDisplay = Math.round((purchasePriceDisplay * depositPct) / 100);
  const principalDisplay = Math.max(0, purchasePriceDisplay - depositDisplay);

  const periodicRate = annualInterestRatePct / 100 / periodsPerYear;
  let installment = 0;
  if (principalDisplay > 0) {
    if (periodicRate === 0) {
      installment = principalDisplay / numberOfPayments;
    } else {
      const factor = Math.pow(1 + periodicRate, numberOfPayments);
      installment = (principalDisplay * (periodicRate * factor)) / (factor - 1);
    }
  }

  const estimatedInstallmentDisplay = Math.round(installment);
  const totalRepaymentDisplay = Math.round(installment * numberOfPayments);
  const totalInterestDisplay = Math.max(0, totalRepaymentDisplay - principalDisplay);

  return {
    isIllustrative: true,
    disclaimer:
      'Illustrative financing estimate only. Figures do not constitute a loan approval, credit commitment, or binding financing offer. Confirm actual terms with a licensed Jamaican or international mortgage lender.',
    currency: inputs.currency,
    fxRateJmdPerUnit: fx.jmdPerUnit,
    fxSource: fx.source,
    fxUpdatedAt: fx.updatedAt,
    purchasePriceDisplay,
    depositPct,
    depositDisplay,
    principalDisplay,
    annualInterestRatePct,
    termYears,
    frequency: inputs.frequency,
    numberOfPayments,
    estimatedInstallmentDisplay,
    totalInterestDisplay,
    totalRepaymentDisplay,
  };
}
