import { useEffect, useState } from 'react';
import { Check, RotateCcw, Save, Sliders } from 'lucide-react';
import { PIECE_CATALOGUE, PieceCode } from '../lib/cassetteMath';
import { DEFAULT_SITE_SETTINGS, SiteSettings } from '../lib/siteSettings';

interface AdminSiteSettingsPanelProps {
  settings: SiteSettings;
  onSave: (next: Partial<SiteSettings>) => Promise<void>;
}

const PIECE_CODES: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];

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
      await onSave({
        ...draft,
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
      <div className="bg-white border border-[#E6E2D8] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#8D592C]">
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ADMINISTRATOR SITE CONFIGURATION · SQL PERSISTED</span>
          </div>
          <h2 className="font-serif text-2xl font-medium text-[#141311] mt-1">
            Brand Identity, Currency &amp; Cassette Pricing
          </h2>
          <p className="text-xs text-[#6B665E] mt-1">
            Every change saves directly to your SQL database and immediately updates the public
            storefront, 3D Studio estimates, and requisition invoices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DBD6CA] text-[#524E48] hover:border-[#141311] hover:text-[#141311] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#141311] text-[#FAF9F6] hover:bg-[#15372C] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="bg-[#EEF4F1] border border-[#B8CFC4] text-[#15372C] px-4 py-3 text-xs flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#9A3412] px-4 py-3 text-xs"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 6 cols: Brand & Regional Settings */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E6E2D8] p-6 space-y-4">
            <h3 className="font-serif text-lg font-medium text-[#141311] border-b border-[#EFECE4] pb-2">
              Brand &amp; Mill Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cfg-brand-name" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Brand / Storefront Name
                </label>
                <input
                  id="cfg-brand-name"
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-studio-name" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Studio / Fabricator Name
                </label>
                <input
                  id="cfg-studio-name"
                  type="text"
                  value={draft.studioName}
                  onChange={(e) => setDraft((p) => ({ ...p, studioName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-mill-name" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Mill / Yard Name
                </label>
                <input
                  id="cfg-mill-name"
                  type="text"
                  value={draft.millName}
                  onChange={(e) => setDraft((p) => ({ ...p, millName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-location" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Location Label
                </label>
                <input
                  id="cfg-location"
                  type="text"
                  value={draft.locationLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, locationLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-edition" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Edition Label
                </label>
                <input
                  id="cfg-edition"
                  type="text"
                  value={draft.editionLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, editionLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-order-prefix" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Order Reference Prefix (2–6 chars)
                </label>
                <input
                  id="cfg-order-prefix"
                  type="text"
                  maxLength={6}
                  value={draft.orderPrefix}
                  onChange={(e) => setDraft((p) => ({ ...p, orderPrefix: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-contact-email" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                Public Desk / Contact Email
              </label>
              <input
                id="cfg-contact-email"
                type="email"
                value={draft.contactEmail}
                onChange={(e) => setDraft((p) => ({ ...p, contactEmail: e.target.value }))}
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
              />
            </div>

            <div>
              <label htmlFor="cfg-hero-headline" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                Storefront Hero Headline
              </label>
              <input
                id="cfg-hero-headline"
                type="text"
                value={draft.heroHeadline}
                onChange={(e) => setDraft((p) => ({ ...p, heroHeadline: e.target.value }))}
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
              />
            </div>

            <div>
              <label htmlFor="cfg-hero-sub" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                Storefront Hero Summary
              </label>
              <textarea
                id="cfg-hero-sub"
                rows={3}
                value={draft.heroSubheadline}
                onChange={(e) => setDraft((p) => ({ ...p, heroSubheadline: e.target.value }))}
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E2D8] p-6 space-y-4">
            <h3 className="font-serif text-lg font-medium text-[#141311] border-b border-[#EFECE4] pb-2">
              Currency, Tax &amp; Delivery Regions
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cfg-curr-symbol" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Currency Symbol
                </label>
                <input
                  id="cfg-curr-symbol"
                  type="text"
                  maxLength={6}
                  value={draft.currencySymbol}
                  onChange={(e) => setDraft((p) => ({ ...p, currencySymbol: e.target.value }))}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-curr-code" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Currency Code
                </label>
                <input
                  id="cfg-curr-code"
                  type="text"
                  maxLength={8}
                  value={draft.currencyCode}
                  onChange={(e) => setDraft((p) => ({ ...p, currencyCode: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-tax-label" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Tax Label
                </label>
                <input
                  id="cfg-tax-label"
                  type="text"
                  value={draft.taxLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, taxLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-tax-rate" className="block font-mono text-[11px] text-[#6B665E] mb-1">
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
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-region-label" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Region Field Label
                </label>
                <input
                  id="cfg-region-label"
                  type="text"
                  value={draft.regionLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, regionLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="cfg-default-region" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Default Region / Parish
                </label>
                <input
                  id="cfg-default-region"
                  type="text"
                  value={draft.defaultRegion}
                  onChange={(e) => setDraft((p) => ({ ...p, defaultRegion: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-regions-list" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                Available Delivery Regions (comma-separated)
              </label>
              <textarea
                id="cfg-regions-list"
                rows={2}
                value={regionsInput}
                onChange={(e) => setRegionsInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
              />
            </div>
          </div>
        </div>

        {/* Right 6 cols: Cassette Unit Rates & Published Model Reference Rates */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E6E2D8] p-6 space-y-4">
            <h3 className="font-serif text-lg font-medium text-[#141311] border-b border-[#EFECE4] pb-2">
              Cassette Unit Pricing ({draft.currencyCode})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {PIECE_CODES.map((code) => {
                const piece = PIECE_CATALOGUE[code];
                return (
                  <div key={code}>
                    <label
                      htmlFor={`cfg-price-${code}`}
                      className="block font-mono text-[11px] text-[#6B665E] mb-1"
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
                      className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA] tabular-nums"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E6E2D8] p-6 space-y-4">
            <h3 className="font-serif text-lg font-medium text-[#141311] border-b border-[#EFECE4] pb-2">
              Published Residence Edition Reference Rates ({draft.currencyCode})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(
                [
                  ['mini', 'Mini Pavilion (20×20)'],
                  ['front', 'Front Veranda Run (5 Bays)'],
                  ['hall', 'Hall Pavilion (7×4 Bays)'],
                  ['base', 'Base Residence (9×7 Bays)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label
                    htmlFor={`cfg-preset-${key}`}
                    className="block font-mono text-[11px] text-[#6B665E] mb-1"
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
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F6] border border-[#DBD6CA] tabular-nums"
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
