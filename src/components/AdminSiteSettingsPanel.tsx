import { useEffect, useState } from 'react';
import { Check, RotateCcw, Save, Sliders } from 'lucide-react';
import { PIECE_CATALOGUE, PieceCode } from '../lib/cassetteMath';
import { DEFAULT_PAYMENT_MILESTONES, normalizeMilestonesTo100 } from '../lib/financingEngine';
import { DEFAULT_SITE_SETTINGS, SiteSettings } from '../lib/siteSettings';

interface AdminSiteSettingsPanelProps {
  settings: SiteSettings;
  onSave: (next: Partial<SiteSettings>) => Promise<void>;
}

const PIECE_CODES: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-xs rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors';

export function AdminSiteSettingsPanel({ settings, onSave }: AdminSiteSettingsPanelProps) {
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [regionsInput, setRegionsInput] = useState(settings.regionsList.join(', '));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
    setRegionsInput(settings.regionsList.join(', '));
  }, [settings]);

  const handlePiecePriceChange = (code: PieceCode, value: string) => {
    const parsed = Math.max(0, Math.round(Number(value) || 0));
    setDraft((prev) => ({
      ...prev,
      piecePrices: {
        ...prev.piecePrices,
        [code]: parsed,
      },
    }));
  };

  const handlePresetPriceChange = (key: 'mini' | 'front' | 'hall' | 'base', value: string) => {
    const parsed = Math.max(0, Math.round(Number(value) || 0));
    setDraft((prev) => ({
      ...prev,
      presetReferencePrices: {
        ...prev.presetReferencePrices,
        [key]: parsed,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const regionsList = regionsInput
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      const normalizedMilestones = normalizeMilestonesTo100(
        draft.paymentMilestones && draft.paymentMilestones.length > 0
          ? draft.paymentMilestones
          : DEFAULT_PAYMENT_MILESTONES,
      );
      await onSave({
        ...draft,
        paymentMilestones: normalizedMilestones,
        regionsList: regionsList.length > 0 ? regionsList : draft.regionsList,
      });
      setSavedNotice('Site branding, currency, and unit pricing saved to SQL and live on storefront.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save site settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_SITE_SETTINGS, setupCompleted: true });
    setRegionsInput(DEFAULT_SITE_SETTINGS.regionsList.join(', '));
    setSavedNotice(null);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)]">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8F5B30]">
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Administrator Site Configuration · SQL Persisted</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#131314] tracking-tight mt-1">
            Brand Identity, Currency &amp; Cassette Pricing
          </h2>
          <p className="text-xs text-[#5F6368] mt-1">
            Every change saves directly to your SQL database and immediately updates the public
            storefront, 3D Studio estimates, and requisition invoices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="bg-[#E7F4EC] border border-[#C3E2CF] text-[#1F6E43] rounded-2xl px-4 py-3 text-xs flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="bg-[#FCECEC] border border-[#F3C8C5] text-[#B3261E] rounded-2xl px-4 py-3 text-xs"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 6 cols: Brand & Regional Settings */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#131314] border-b border-[#E3E5E2] pb-3">
              Brand &amp; Mill Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cfg-brand-name" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Brand / Storefront Name (always ends with ⚡)
                </label>
                <input
                  id="cfg-brand-name"
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-studio-name" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Associated Studio Name (always ends with ⚡)
                </label>
                <input
                  id="cfg-studio-name"
                  type="text"
                  value={draft.studioName}
                  onChange={(e) => setDraft((p) => ({ ...p, studioName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-mill-name" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Mill / Yard Name
                </label>
                <input
                  id="cfg-mill-name"
                  type="text"
                  value={draft.millName}
                  onChange={(e) => setDraft((p) => ({ ...p, millName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-location" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Location Label
                </label>
                <input
                  id="cfg-location"
                  type="text"
                  value={draft.locationLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, locationLabel: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-edition" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Edition Label
                </label>
                <input
                  id="cfg-edition"
                  type="text"
                  value={draft.editionLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, editionLabel: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-order-prefix" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Order Reference Prefix (2–6 chars)
                </label>
                <input
                  id="cfg-order-prefix"
                  type="text"
                  maxLength={6}
                  value={draft.orderPrefix}
                  onChange={(e) => setDraft((p) => ({ ...p, orderPrefix: e.target.value.toUpperCase() }))}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-contact-email" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                Public Desk / Contact Email
              </label>
              <input
                id="cfg-contact-email"
                type="email"
                value={draft.contactEmail}
                onChange={(e) => setDraft((p) => ({ ...p, contactEmail: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="cfg-hero-headline" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                Storefront Hero Headline
              </label>
              <input
                id="cfg-hero-headline"
                type="text"
                value={draft.heroHeadline}
                onChange={(e) => setDraft((p) => ({ ...p, heroHeadline: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="cfg-hero-sub" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                Storefront Hero Summary
              </label>
              <textarea
                id="cfg-hero-sub"
                rows={3}
                value={draft.heroSubheadline}
                onChange={(e) => setDraft((p) => ({ ...p, heroSubheadline: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#131314] border-b border-[#E3E5E2] pb-3">
              Currency, Tax &amp; Delivery Regions
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cfg-curr-symbol" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Currency Symbol
                </label>
                <input
                  id="cfg-curr-symbol"
                  type="text"
                  maxLength={6}
                  value={draft.currencySymbol}
                  onChange={(e) => setDraft((p) => ({ ...p, currencySymbol: e.target.value }))}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="cfg-curr-code" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Currency Code
                </label>
                <input
                  id="cfg-curr-code"
                  type="text"
                  maxLength={8}
                  value={draft.currencyCode}
                  onChange={(e) => setDraft((p) => ({ ...p, currencyCode: e.target.value.toUpperCase() }))}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="cfg-tax-label" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Tax Label
                </label>
                <input
                  id="cfg-tax-label"
                  type="text"
                  value={draft.taxLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, taxLabel: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-tax-rate" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Tax Rate (%)
                </label>
                <input
                  id="cfg-tax-rate"
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={draft.taxRatePct}
                  onChange={(e) => setDraft((p) => ({ ...p, taxRatePct: Number(e.target.value) || 0 }))}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-region-label" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Region Field Label
                </label>
                <input
                  id="cfg-region-label"
                  type="text"
                  value={draft.regionLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, regionLabel: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cfg-default-region" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Default Region / Parish
                </label>
                <input
                  id="cfg-default-region"
                  type="text"
                  value={draft.defaultRegion}
                  onChange={(e) => setDraft((p) => ({ ...p, defaultRegion: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-regions-list" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                Available Delivery Regions (comma-separated)
              </label>
              <textarea
                id="cfg-regions-list"
                rows={2}
                value={regionsInput}
                onChange={(e) => setRegionsInput(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="pt-3 border-t border-[#E3E5E2] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#8F5B30]">
                  Commercial USD Rate &amp; Payment Milestones
                </span>
                <span className="font-mono text-[10px] text-[#5F6368]">
                  Sum:{' '}
                  {(draft.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES).reduce(
                    (s, m) => s + Number(m.percentage || 0),
                    0,
                  )}
                  % (auto-reconciled to 100% on save)
                </span>
              </div>
              <div>
                <label htmlFor="cfg-usd-rate" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Optional Commercial USD Rate Override (JMD per 1 USD — leave blank for live FX)
                </label>
                <input
                  id="cfg-usd-rate"
                  type="number"
                  min={100}
                  max={300}
                  step="0.25"
                  value={draft.commercialUsdRate ?? ''}
                  placeholder="Blank = live market FX"
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    setDraft((p) => ({
                      ...p,
                      commercialUsdRate: raw === '' ? null : Number(raw),
                    }));
                  }}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(draft.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES).map((stage, idx) => (
                  <div key={stage.id} className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-3 space-y-1.5">
                    <label
                      htmlFor={`cfg-ms-${stage.id}`}
                      className="block font-mono text-[10px] text-[#5F6368] truncate"
                    >
                      {idx + 1}. {stage.label} (%)
                    </label>
                    <input
                      id={`cfg-ms-${stage.id}`}
                      type="number"
                      min={0}
                      max={100}
                      value={stage.percentage}
                      onChange={(e) => {
                        const pct = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                        const base = draft.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES;
                        setDraft((p) => ({
                          ...p,
                          paymentMilestones: base.map((item, i) =>
                            i === idx ? { ...item, percentage: pct } : item,
                          ),
                        }));
                      }}
                      className="w-full px-3 py-1.5 text-xs rounded-xl bg-white border border-[#E3E5E2] font-mono tabular-nums text-[#131314]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right 6 cols: Cassette Unit Rates & Published Model Reference Rates */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#131314] border-b border-[#E3E5E2] pb-3">
              Cassette Unit Pricing ({draft.currencyCode})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {PIECE_CODES.map((code) => {
                const piece = PIECE_CATALOGUE[code];
                return (
                  <div key={code}>
                    <label
                      htmlFor={`cfg-price-${code}`}
                      className="block font-mono text-[11px] text-[#5F6368] mb-1.5"
                    >
                      {code} · {piece.name} ({draft.currencySymbol})
                    </label>
                    <input
                      id={`cfg-price-${code}`}
                      type="number"
                      min={0}
                      step={1}
                      value={draft.piecePrices[code]}
                      onChange={(e) => handlePiecePriceChange(code, e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#131314] border-b border-[#E3E5E2] pb-3">
              Published Residence Edition Reference Rates ({draft.currencyCode})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(
                [
                  ['mini', 'Studio 4×3 (16.7 × 12.5 ft · 36 pcs)'],
                  ['front', 'Veranda 5×0 (20.8 × 4.2 ft · 15 pcs)'],
                  ['hall', 'Pavilion 6×4 (25.0 × 16.7 ft · 58 pcs)'],
                  ['base', 'Residence 9×6 (37.5 × 25.0 ft · 96 pcs)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label
                    htmlFor={`cfg-preset-${key}`}
                    className="block font-mono text-[11px] text-[#5F6368] mb-1.5"
                  >
                    {label} ({draft.currencySymbol})
                  </label>
                  <input
                    id={`cfg-preset-${key}`}
                    type="number"
                    min={0}
                    step={1}
                    value={draft.presetReferencePrices[key]}
                    onChange={(e) => handlePresetPriceChange(key, e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
