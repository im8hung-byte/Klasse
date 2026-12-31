/**
 * Global multi-currency live FX + reference fallback utilities for Modular Timber Studio.
 * All canonical mill prices in SQLite & cassetteMath remain stored in ex-yard JMD
 * so switching display currency or updating live FX never introduces rounding drift.
 */

export type CurrencyCode = 'JMD' | 'USD' | 'CAD' | 'GBP' | 'EUR';
export type FxFeedSource = 'live' | 'cached' | 'reference';

export interface CurrencyDefinition {
  code: CurrencyCode;
  symbol: string;
  name: string;
  /** JMD per 1 unit of this currency (updated dynamically when live FX loads) */
  jmdPerUnit: number;
  /** Conversion multiplier from JMD to this currency (1 / jmdPerUnit) */
  rateFromJmd: number;
  locale: string;
}

export interface FxRatesSnapshot {
  base: 'JMD';
  /** Multipliers from 1 JMD to each target currency */
  rates: Record<CurrencyCode, number>;
  /** Exact JMD required to buy 1 unit of each currency */
  jmdPerUnit: Record<CurrencyCode, number>;
  source: FxFeedSource;
  provider: string;
  fetchedAt: string;
  updatedAtUtc: string;
}

export const REFERENCE_CURRENCIES: readonly CurrencyDefinition[] = [
  {
    code: 'JMD',
    symbol: 'J$',
    name: 'Jamaican Dollar',
    jmdPerUnit: 1,
    rateFromJmd: 1,
    locale: 'en-US',
  },
  {
    code: 'USD',
    symbol: 'US$',
    name: 'US Dollar',
    jmdPerUnit: 157.5,
    rateFromJmd: 1 / 157.5,
    locale: 'en-US',
  },
  {
    code: 'CAD',
    symbol: 'CA$',
    name: 'Canadian Dollar',
    jmdPerUnit: 114.0,
    rateFromJmd: 1 / 114.0,
    locale: 'en-CA',
  },
  {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    jmdPerUnit: 200.5,
    rateFromJmd: 1 / 200.5,
    locale: 'en-GB',
  },
  {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    jmdPerUnit: 171.0,
    rateFromJmd: 1 / 171.0,
    locale: 'en-IE',
  },
] as const;

/** Backwards-compatible reference array; prefer `getSupportedCurrencies()` for live FX rates. */
export const SUPPORTED_CURRENCIES: readonly CurrencyDefinition[] = REFERENCE_CURRENCIES;

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyDefinition> = {
  JMD: REFERENCE_CURRENCIES[0],
  USD: REFERENCE_CURRENCIES[1],
  CAD: REFERENCE_CURRENCIES[2],
  GBP: REFERENCE_CURRENCIES[3],
  EUR: REFERENCE_CURRENCIES[4],
};

/** Sanity guard bounds for JMD per 1 unit of foreign currency so malformed feeds are rejected. */
const FX_BOUNDS_JMD_PER_UNIT: Record<Exclude<CurrencyCode, 'JMD'>, [number, number]> = {
  USD: [100, 260],
  CAD: [70, 200],
  GBP: [130, 340],
  EUR: [110, 290],
};

const REFERENCE_SNAPSHOT: FxRatesSnapshot = {
  base: 'JMD',
  rates: {
    JMD: 1,
    USD: 1 / 157.5,
    CAD: 1 / 114.0,
    GBP: 1 / 200.5,
    EUR: 1 / 171.0,
  },
  jmdPerUnit: {
    JMD: 1,
    USD: 157.5,
    CAD: 114.0,
    GBP: 200.5,
    EUR: 171.0,
  },
  source: 'reference',
  provider: 'Bank of Jamaica Benchmark Band (Offline Fallback)',
  fetchedAt: new Date(0).toISOString(),
  updatedAtUtc: '',
};

let activeSnapshot: FxRatesSnapshot = REFERENCE_SNAPSHOT;
const fxListeners = new Set<() => void>();

export const CURRENCY_STORAGE_KEY = 'modular_studio_currency_v1';

export function subscribeFxUpdates(listener: () => void): () => void {
  fxListeners.add(listener);
  return () => fxListeners.delete(listener);
}

/**
 * Validates and parses a raw FX API payload (e.g. `open.er-api.com/v6/latest/JMD`
 * or our server's `/api/fx-rates` JSON) into a safe, sanity-checked `FxRatesSnapshot`.
 */
export function parseLiveFxRates(
  raw: unknown,
  fallbackMeta?: { source?: FxFeedSource; provider?: string; fetchedAt?: string; updatedAtUtc?: string },
): FxRatesSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawRates =
    obj.rates && typeof obj.rates === 'object' ? (obj.rates as Record<string, unknown>) : null;
  if (!rawRates) return null;

  const rates: Record<CurrencyCode, number> = {
    JMD: 1,
    USD: 0,
    CAD: 0,
    GBP: 0,
    EUR: 0,
  };
  const jmdPerUnit: Record<CurrencyCode, number> = {
    JMD: 1,
    USD: 0,
    CAD: 0,
    GBP: 0,
    EUR: 0,
  };

  for (const code of ['USD', 'CAD', 'GBP', 'EUR'] as const) {
    const rate = Number(rawRates[code]);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    const perUnit = 1 / rate;
    const [minBound, maxBound] = FX_BOUNDS_JMD_PER_UNIT[code];
    if (perUnit < minBound || perUnit > maxBound) return null;
    rates[code] = rate;
    jmdPerUnit[code] = Number(perUnit.toFixed(4));
  }

  const sourceCandidate = String(obj.source ?? fallbackMeta?.source ?? 'live');
  const source: FxFeedSource =
    sourceCandidate === 'live' || sourceCandidate === 'cached' || sourceCandidate === 'reference'
      ? sourceCandidate
      : 'live';

  const provider =
    typeof obj.provider === 'string' && obj.provider.trim()
      ? obj.provider.trim()
      : fallbackMeta?.provider ?? 'open.er-api.com (Mid-Market)';

  const fetchedAt =
    typeof obj.fetchedAt === 'string' && obj.fetchedAt.trim()
      ? obj.fetchedAt.trim()
      : fallbackMeta?.fetchedAt ?? new Date().toISOString();

  const updatedAtUtc =
    typeof obj.updatedAtUtc === 'string'
      ? obj.updatedAtUtc
      : typeof obj.time_last_update_utc === 'string'
        ? obj.time_last_update_utc
        : fallbackMeta?.updatedAtUtc ?? '';

  return {
    base: 'JMD',
    rates,
    jmdPerUnit,
    source,
    provider,
    fetchedAt,
    updatedAtUtc,
  };
}

export function getFxSnapshot(): FxRatesSnapshot {
  return activeSnapshot;
}

export function getReferenceFxSnapshot(): FxRatesSnapshot {
  return REFERENCE_SNAPSHOT;
}

export function applyLiveFxRates(snapshot: FxRatesSnapshot | null | undefined): FxRatesSnapshot {
  if (!snapshot) return activeSnapshot;
  const validated = parseLiveFxRates(snapshot);
  if (!validated) return activeSnapshot;
  activeSnapshot = validated;
  for (const listener of fxListeners) {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  }
  return activeSnapshot;
}

export function resetFxRatesToReference(): void {
  activeSnapshot = REFERENCE_SNAPSHOT;
  for (const listener of fxListeners) {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getSupportedCurrencies(snapshot: FxRatesSnapshot = activeSnapshot): CurrencyDefinition[] {
  return REFERENCE_CURRENCIES.map((base) => {
    if (base.code === 'JMD') return base;
    const jmdPerUnit = snapshot.jmdPerUnit[base.code] || base.jmdPerUnit;
    const rateFromJmd = snapshot.rates[base.code] || base.rateFromJmd;
    return {
      ...base,
      jmdPerUnit,
      rateFromJmd,
    };
  });
}

export function isSupportedCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCY_MAP;
}

export function getCurrencyDefinition(
  code?: string | null,
  snapshot: FxRatesSnapshot = activeSnapshot,
): CurrencyDefinition {
  const normalized = code ? code.toUpperCase() : 'JMD';
  const target: CurrencyCode = isSupportedCurrency(normalized) ? normalized : 'JMD';
  const base = CURRENCY_MAP[target];
  if (target === 'JMD') return base;
  return {
    ...base,
    jmdPerUnit: snapshot.jmdPerUnit[target] || base.jmdPerUnit,
    rateFromJmd: snapshot.rates[target] || base.rateFromJmd,
  };
}

export function loadSavedCurrency(): CurrencyCode {
  if (typeof window === 'undefined') return 'JMD';
  try {
    const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isSupportedCurrency(saved)) return saved;
  } catch {
    // ignore storage restrictions
  }
  return 'JMD';
}

export function saveSelectedCurrency(code: CurrencyCode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, code);
  } catch {
    // ignore storage restrictions
  }
}

export function convertFromJmd(
  amountJmd: number,
  currencyCode: CurrencyCode,
  snapshot: FxRatesSnapshot = activeSnapshot,
): number {
  const def = getCurrencyDefinition(currencyCode, snapshot);
  return amountJmd * def.rateFromJmd;
}

export function formatCurrencyAmount(
  amountJmd: number,
  currencyCode: CurrencyCode = 'JMD',
  customSymbol?: string,
  customRateFromJmd?: number,
): string {
  const def = getCurrencyDefinition(currencyCode);
  const symbol = customSymbol || def.symbol;
  const rate =
    typeof customRateFromJmd === 'number' && Number.isFinite(customRateFromJmd) && customRateFromJmd > 0
      ? customRateFromJmd
      : def.rateFromJmd;

  const converted = amountJmd * rate;
  const isNegative = converted < 0;
  const abs = Math.abs(converted);
  const sign = isNegative ? '-' : '';

  if (def.code !== 'JMD' && abs > 0 && abs < 50) {
    return `${sign}${symbol}${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  return `${sign}${symbol}${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatFxShortDate(snapshot: FxRatesSnapshot): string {
  if (!snapshot.updatedAtUtc && snapshot.source === 'reference') return 'Offline band';
  const raw = snapshot.updatedAtUtc || snapshot.fetchedAt;
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 'Today';
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getFxReferenceNote(
  currencyCode: CurrencyCode,
  snapshot: FxRatesSnapshot = activeSnapshot,
): string | null {
  if (currencyCode === 'JMD') {
    if (snapshot.source === 'live') {
      return `Base yard pricing in JMD · Live FX feed active (1 USD = J$${snapshot.jmdPerUnit.USD.toFixed(2)} · ${formatFxShortDate(snapshot)}).`;
    }
    return null;
  }
  const def = getCurrencyDefinition(currencyCode, snapshot);
  const tag =
    snapshot.source === 'live'
      ? `Live FX (${formatFxShortDate(snapshot)})`
      : snapshot.source === 'cached'
        ? `Cached FX (${formatFxShortDate(snapshot)})`
        : 'Reference FX';
  return `${tag}: 1 ${def.code} = J$${def.jmdPerUnit.toFixed(2)} · Canonical yard invoices settled in JMD.`;
}
