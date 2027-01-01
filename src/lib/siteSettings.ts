import { PIECE_CATALOGUE, PieceCode, PresetId } from './cassetteMath';
import { CurrencyCode, getCurrencyDefinition } from './currency';
import {
  DEFAULT_PAYMENT_MILESTONES,
  normalizeMilestonesTo100,
  PaymentMilestoneStage,
} from './financingEngine';

export interface SiteSettings {
  brandName: string;
  studioName: string;
  millName: string;
  locationLabel: string;
  editionLabel: string;
  heroHeadline: string;
  heroSubheadline: string;
  contactEmail: string;
  orderPrefix: string;
  currencySymbol: string;
  currencyCode: string;
  /** Optional runtime display FX multiplier from canonical base JMD (never persisted as mutated JMD base prices). */
  exchangeRateFromJmd?: number;
  taxLabel: string;
  taxRatePct: number;
  regionLabel: string;
  defaultRegion: string;
  regionsList: string[];
  piecePrices: Record<PieceCode, number>;
  presetReferencePrices: Record<'mini' | 'front' | 'hall' | 'base', number>;
  setupCompleted: boolean;
  commercialUsdRate?: number | null;
  paymentMilestones?: PaymentMilestoneStage[];
}

export const DEFAULT_PIECE_PRICES: Record<PieceCode, number> = {
  SO: PIECE_CATALOGUE.SO.priceJmd,
  GL: PIECE_CATALOGUE.GL.priceJmd,
  LV: PIECE_CATALOGUE.LV.priceJmd,
  DR: PIECE_CATALOGUE.DR.priceJmd,
  SV: PIECE_CATALOGUE.SV.priceJmd,
  UP: PIECE_CATALOGUE.UP.priceJmd,
  FL: PIECE_CATALOGUE.FL.priceJmd,
  RF: PIECE_CATALOGUE.RF.priceJmd,
};

export const DEFAULT_PRESET_REFERENCE_PRICES: Record<'mini' | 'front' | 'hall' | 'base', number> = {
  mini: 828743,
  front: 407932,
  hall: 1467597,
  base: 2197147,
};

export const APP_NAME_BOLT = '⚡';

export const DEFAULT_BRAND_NAME = `Modular Timber Studio ${APP_NAME_BOLT}`;
export const DEFAULT_ASSOCIATE_STUDIO_NAME = `Jack’s Hill — Neueklasse Modular Cassette Studio ${APP_NAME_BOLT}`;

/**
 * Ensures any app or associated studio name ALWAYS ends with a single lightning bolt (⚡),
 * stripping duplicate trailing bolts or extra whitespace so the global branding rule never breaks.
 */
export function ensureAppNameBolt(val: string, fallback: string = DEFAULT_BRAND_NAME): string {
  const normalized = val.trim().replace(/\s+/g, ' ');
  const stripped = normalized.replace(/(?:\s*⚡)+$/u, '').trim();
  const base = stripped || fallback.replace(/(?:\s*⚡)+$/u, '').trim();
  return `${base} ${APP_NAME_BOLT}`;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brandName: DEFAULT_BRAND_NAME,
  studioName: DEFAULT_ASSOCIATE_STUDIO_NAME,
  millName: 'Central Mill 01',
  locationLabel: '',
  editionLabel: '',
  heroHeadline: 'A house you can carry, bolt, and expand.',
  heroSubheadline:
    'Precision-milled 50-inch timber cassettes engineered for hillside tracks. Zero face bolts, strictly level 50×26" clerestories, and 100% swappable wall bays that grow from a starter fence into a 40-foot ridge residence.',
  contactEmail: 'desk@modularstudio.example',
  orderPrefix: 'MOD',
  currencySymbol: 'J$',
  currencyCode: 'JMD',
  taxLabel: 'Sales / GCT Tax',
  taxRatePct: 15,
  regionLabel: 'Parish / Region',
  defaultRegion: 'St Andrew',
  regionsList: [
    'Kingston',
    'St Andrew',
    'St Thomas',
    'Portland',
    'St Mary',
    'St Ann',
    'Trelawny',
    'St James',
    'Hanover',
    'Westmoreland',
    'St Elizabeth',
    'Manchester',
    'Clarendon',
    'St Catherine',
  ],
  piecePrices: { ...DEFAULT_PIECE_PRICES },
  presetReferencePrices: { ...DEFAULT_PRESET_REFERENCE_PRICES },
  setupCompleted: false,
};

const PIECE_CODES: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];
const PRESET_PRICE_KEYS: ('mini' | 'front' | 'hall' | 'base')[] = ['mini', 'front', 'hall', 'base'];

function cleanText(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function cleanOrderPrefix(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function cleanMoneyNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(500_000_000, Math.round(n));
}

function cleanTaxRate(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(50, Math.round(n * 100) / 100);
}

/**
 * Pure validator & merger used on both server (SQL writes & env provisioning)
 * and client so invalid or out-of-range inputs can never corrupt site configuration.
 */
export function sanitizeSiteSettings(
  input: Partial<SiteSettings> | Record<string, unknown> | null | undefined,
  base: SiteSettings = DEFAULT_SITE_SETTINGS,
): SiteSettings {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;

  const piecePrices: Record<PieceCode, number> = { ...base.piecePrices };
  const rawPieces =
    src.piecePrices && typeof src.piecePrices === 'object'
      ? (src.piecePrices as Record<string, unknown>)
      : null;
  if (rawPieces) {
    for (const code of PIECE_CODES) {
      if (rawPieces[code] !== undefined) {
        piecePrices[code] = cleanMoneyNumber(rawPieces[code], base.piecePrices[code]);
      }
    }
  }

  const presetReferencePrices: Record<'mini' | 'front' | 'hall' | 'base', number> = {
    ...base.presetReferencePrices,
  };
  const rawPresets =
    src.presetReferencePrices && typeof src.presetReferencePrices === 'object'
      ? (src.presetReferencePrices as Record<string, unknown>)
      : null;
  if (rawPresets) {
    for (const key of PRESET_PRICE_KEYS) {
      if (rawPresets[key] !== undefined) {
        presetReferencePrices[key] = cleanMoneyNumber(
          rawPresets[key],
          base.presetReferencePrices[key],
        );
      }
    }
  }

  let regionsList = [...base.regionsList];
  if (Array.isArray(src.regionsList)) {
    const cleaned = src.regionsList
      .map((r) => (typeof r === 'string' ? r.trim().slice(0, 60) : ''))
      .filter((r) => r.length > 0)
      .slice(0, 40);
    if (cleaned.length > 0) {
      regionsList = Array.from(new Set(cleaned));
    }
  }

  const defaultRegionCandidate = cleanText(src.defaultRegion, base.defaultRegion, 60);
  if (!regionsList.includes(defaultRegionCandidate)) {
    regionsList = [defaultRegionCandidate, ...regionsList];
  }

  const setupCompleted =
    typeof src.setupCompleted === 'boolean' ? src.setupCompleted : base.setupCompleted;

  const rawBrand = cleanText(src.brandName, base.brandName, 78);
  const rawStudioCandidate =
    !setupCompleted && typeof src.studioName === 'string' && src.studioName.trim() === 'Timber Cassette Works'
      ? DEFAULT_ASSOCIATE_STUDIO_NAME
      : cleanText(src.studioName, base.studioName, 78);

  return {
    brandName: ensureAppNameBolt(rawBrand, DEFAULT_BRAND_NAME),
    studioName: ensureAppNameBolt(rawStudioCandidate, DEFAULT_ASSOCIATE_STUDIO_NAME),
    millName: cleanText(src.millName, base.millName, 80),
    locationLabel:
      typeof src.locationLabel === 'string'
        ? (() => {
            const trimmed = src.locationLabel.trim().replace(/\s+/g, ' ').slice(0, 100);
            return trimmed === 'Hillside & Regional Delivery' ? '' : trimmed;
          })()
        : base.locationLabel === 'Hillside & Regional Delivery'
          ? ''
          : base.locationLabel,
    editionLabel:
      typeof src.editionLabel === 'string'
        ? (() => {
            const trimmed = src.editionLabel.trim().replace(/\s+/g, ' ').slice(0, 80);
            return trimmed === 'System Edition 2026' ? '' : trimmed;
          })()
        : base.editionLabel === 'System Edition 2026'
          ? ''
          : base.editionLabel,
    heroHeadline: cleanText(src.heroHeadline, base.heroHeadline, 140),
    heroSubheadline: cleanText(src.heroSubheadline, base.heroSubheadline, 360),
    contactEmail: cleanText(src.contactEmail, base.contactEmail, 120),
    orderPrefix: cleanOrderPrefix(src.orderPrefix, base.orderPrefix),
    currencySymbol: cleanText(src.currencySymbol, base.currencySymbol, 6),
    currencyCode: cleanText(src.currencyCode, base.currencyCode, 8).toUpperCase(),
    taxLabel: cleanText(src.taxLabel, base.taxLabel, 40),
    taxRatePct: cleanTaxRate(src.taxRatePct, base.taxRatePct),
    regionLabel: cleanText(src.regionLabel, base.regionLabel, 40),
    defaultRegion: defaultRegionCandidate,
    regionsList,
    piecePrices,
    presetReferencePrices,
    setupCompleted,
    commercialUsdRate:
      src.commercialUsdRate === null || src.commercialUsdRate === ''
        ? null
        : typeof src.commercialUsdRate === 'number' &&
            Number.isFinite(src.commercialUsdRate) &&
            src.commercialUsdRate >= 100 &&
            src.commercialUsdRate <= 300
          ? Math.round(src.commercialUsdRate * 100) / 100
          : base.commercialUsdRate ?? null,
    paymentMilestones: Array.isArray(src.paymentMilestones) && src.paymentMilestones.length >= 2
      ? normalizeMilestonesTo100(
          src.paymentMilestones
            .slice(0, 8)
            .map((m, idx) => {
              const obj = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
              return {
                id: cleanText(obj.id, `stage-${idx + 1}`, 40),
                label: cleanText(obj.label, `Stage ${idx + 1}`, 80),
                percentage: Number(obj.percentage) || 0,
                trigger: cleanText(obj.trigger, 'Milestone stage', 160),
              };
            }),
        )
      : base.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES.map((s) => ({ ...s })),
  };
}

export function formatMoney(
  amount: number,
  settings?: Pick<SiteSettings, 'currencySymbol' | 'currencyCode' | 'exchangeRateFromJmd'>,
): string {
  const code = (settings?.currencyCode || DEFAULT_SITE_SETTINGS.currencyCode).toUpperCase();
  const symbol = settings?.currencySymbol || DEFAULT_SITE_SETTINGS.currencySymbol;
  const rate =
    typeof settings?.exchangeRateFromJmd === 'number' &&
    Number.isFinite(settings.exchangeRateFromJmd) &&
    settings.exchangeRateFromJmd > 0
      ? settings.exchangeRateFromJmd
      : 1;
  const converted = amount * rate;
  const isNegative = converted < 0;
  const abs = Math.abs(converted);
  const sign = isNegative ? '-' : '';
  if (code !== 'JMD' && abs > 0 && abs < 50) {
    return `${sign}${symbol}${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${sign}${symbol}${Math.round(abs).toLocaleString('en-US')}`;
}

export function withDisplayCurrency(
  settings: SiteSettings,
  currencyCode: CurrencyCode,
): SiteSettings {
  const def = getCurrencyDefinition(currencyCode);
  return {
    ...settings,
    currencyCode: def.code,
    currencySymbol: def.symbol,
    exchangeRateFromJmd: def.rateFromJmd,
  };
}

export function getEffectivePiecePrice(code: PieceCode, settings?: SiteSettings): number {
  return settings?.piecePrices?.[code] ?? PIECE_CATALOGUE[code].priceJmd;
}

export function getEffectivePresetPrice(
  presetId: PresetId,
  settings?: SiteSettings,
  fallbackComputed?: number,
): number {
  if (
    settings &&
    (presetId === 'mini' || presetId === 'front' || presetId === 'hall' || presetId === 'base')
  ) {
    // If cassette prices were scaled or reference price explicitly customized, honor the setting
    return settings.presetReferencePrices[presetId];
  }
  return fallbackComputed ?? PIECE_CATALOGUE.SO.priceJmd;
}
