import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  KeyRound,
  Lock,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { api, StaffUser } from '../lib/apiClient';
import { PIECE_CATALOGUE, PieceCode } from '../lib/cassetteMath';
import { DEFAULT_SITE_SETTINGS, SiteSettings } from '../lib/siteSettings';
import { HOUSE_MEDIA } from '../lib/mediaAssets';

interface StaffAuthGateProps {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  oneTimeSetupAvailable: boolean;
  setupLoginEmail: string;
  devSetupCode?: string | null;
  activeSetupToken: string | null;
  initialSiteSettings: SiteSettings;
  onAuthenticated: (
    token: string,
    user: StaffUser,
    updatedSettings?: SiteSettings,
    requiresSetup?: boolean,
  ) => void;
  onBackToStorefront: () => void;
}

const PIECE_CODES: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];

const FIELD_CLASS =
  'w-full px-4 py-2.5 text-sm rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] focus:border-[#131314] focus:bg-white focus:outline-none transition-colors';

export function StaffAuthGate({
  hasAdmin,
  envAdminConfigured,
  oneTimeSetupAvailable,
  setupLoginEmail,
  devSetupCode,
  activeSetupToken,
  initialSiteSettings,
  onAuthenticated,
  onBackToStorefront,
}: StaffAuthGateProps) {
  const [email, setEmail] = useState(
    !hasAdmin && oneTimeSetupAvailable ? setupLoginEmail || 'setup@initial.local' : '',
  );
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [recoveryMode, setRecoveryMode] = useState<'none' | 'request' | 'verify'>('none');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState<string | null>(null);

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [clearSampleData, setClearSampleData] = useState(false);
  const [draftSettings, setDraftSettings] = useState<SiteSettings>({
    ...DEFAULT_SITE_SETTINGS,
    ...initialSiteSettings,
  });
  const [regionsInput, setRegionsInput] = useState(
    (initialSiteSettings.regionsList ?? DEFAULT_SITE_SETTINGS.regionsList).join(', '),
  );

  useEffect(() => {
    if (!hasAdmin && oneTimeSetupAvailable && setupLoginEmail && !email) {
      setEmail(setupLoginEmail);
    }
  }, [hasAdmin, oneTimeSetupAvailable, setupLoginEmail, email]);

  const isInSetupWizard = Boolean(activeSetupToken);
  const isOneTimeLoginMode = !hasAdmin && !envAdminConfigured && oneTimeSetupAvailable && !isInSetupWizard;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      onAuthenticated(res.token, res.user, undefined, Boolean(res.requiresSetup));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await api.forgotPassword(resetEmail.trim());
      setNotice(res.message);
      setDevResetHint(res.devResetCode ?? null);
      setRecoveryMode('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send recovery code.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      setEmail(resetEmail.trim());
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setDevResetHint(null);
      setRecoveryMode('none');
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSetupToken) return;
    setError(null);
    setLoading(true);
    try {
      const parsedRegions = regionsInput
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const res = await api.completeSetup(activeSetupToken, {
        fullName: adminFullName,
        email: adminEmail,
        password: adminPassword,
        clearSampleData,
        settings: {
          ...draftSettings,
          regionsList: parsedRegions.length > 0 ? parsedRegions : draftSettings.regionsList,
        },
      });
      onAuthenticated(res.token, res.user, res.settings, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete first-run setup.');
    } finally {
      setLoading(false);
    }
  };

  const handlePiecePriceChange = (code: PieceCode, value: string) => {
    const parsed = Math.max(0, Math.round(Number(value) || 0));
    setDraftSettings((prev) => ({
      ...prev,
      piecePrices: {
        ...prev.piecePrices,
        [code]: parsed,
      },
    }));
  };

  const handlePresetPriceChange = (key: 'mini' | 'front' | 'hall' | 'base', value: string) => {
    const parsed = Math.max(0, Math.round(Number(value) || 0));
    setDraftSettings((prev) => ({
      ...prev,
      presetReferencePrices: {
        ...prev.presetReferencePrices,
        [key]: parsed,
      },
    }));
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#131314] flex flex-col">
      {/* Floating Google Carbon Top Navigation */}
      <div className="sticky top-0 z-30 pt-3 px-4 sm:px-8">
        <header className="mx-auto max-w-[1040px] h-14 rounded-full bg-[#131314] text-[#F2F3F1] px-5 sm:px-6 flex items-center justify-between shadow-[0_14px_34px_-18px_rgba(19,19,20,0.45)]">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium text-[#C4C7C5] hover:text-white hover:bg-[#1E1F20] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to {initialSiteSettings.brandName}
          </button>
          <span className="font-mono text-[11px] text-[#C4C7C5] hidden sm:inline">
            {isInSetupWizard
              ? 'FIRST-LOGIN CONFIGURATION · ONE-TIME SESSION'
              : isOneTimeLoginMode
                ? 'ONE-TIME SETUP LOGIN'
                : `${initialSiteSettings.studioName.toUpperCase()} · OPERATIONS`}
          </span>
        </header>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        {isInSetupWizard ? (
          /* === PHASE 2: AUTOMATED FIRST-LOGIN VARIABLE SETUP WIZARD === */
          <div className="w-full max-w-[920px] bg-white border border-[#E3E5E2] rounded-[32px] shadow-[0_24px_60px_-24px_rgba(19,19,20,0.12)] overflow-hidden">
            {/* Wizard Top Banner */}
            <div className="px-6 sm:px-10 py-7 border-b border-[#E3E5E2] bg-[#F7F8F7] flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] text-[#8F5B30] tracking-[0.14em] uppercase">
                  Authenticated One-Time Setup Session
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] tracking-tight mt-1">
                  Configure Your Deployment Variables
                </h1>
                <p className="text-xs sm:text-sm text-[#5F6368] mt-1">
                  Set your brand, currency, tax, unit rates, and permanent administrator. Your one-time setup login burns permanently upon completion.
                </p>
              </div>

              {/* Step Indicator */}
              <div className="flex items-center gap-2" aria-label="Setup progress">
                {[
                  { num: 1 as const, label: 'Brand' },
                  { num: 2 as const, label: 'Pricing' },
                  { num: 3 as const, label: 'Admin' },
                ].map((s) => (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setWizardStep(s.num)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      wizardStep === s.num
                        ? 'bg-[#131314] text-[#F2F3F1]'
                        : wizardStep > s.num
                          ? 'bg-[#E7F4EC] text-[#1F6E43]'
                          : 'bg-[#EFF1EE] text-[#5F6368]'
                    }`}
                  >
                    {wizardStep > s.num ? (
                      <Check className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-[10px]">0{s.num}</span>
                    )}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCompleteSetupSubmit} className="p-6 sm:p-10 space-y-6">
              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#131314]">
                    <Sliders className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                    <span>Step 1 of 3 — Brand, Studio &amp; Mill Identity</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="wiz-brand" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Brand / App Name (always ends with ⚡)
                      </label>
                      <input
                        id="wiz-brand"
                        type="text"
                        required
                        value={draftSettings.brandName}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, brandName: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-studio" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Associated Studio Name (always ends with ⚡)
                      </label>
                      <input
                        id="wiz-studio"
                        type="text"
                        required
                        value={draftSettings.studioName}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, studioName: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-mill" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Mill / Fabrication Yard
                      </label>
                      <input
                        id="wiz-mill"
                        type="text"
                        required
                        value={draftSettings.millName}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, millName: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-location" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Location / Region Subtitle
                      </label>
                      <input
                        id="wiz-location"
                        type="text"
                        value={draftSettings.locationLabel}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, locationLabel: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-edition" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Catalog Edition Label
                      </label>
                      <input
                        id="wiz-edition"
                        type="text"
                        value={draftSettings.editionLabel}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, editionLabel: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-prefix" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Order Reference Prefix
                      </label>
                      <input
                        id="wiz-prefix"
                        type="text"
                        maxLength={6}
                        value={draftSettings.orderPrefix}
                        onChange={(e) =>
                          setDraftSettings((p) => ({
                            ...p,
                            orderPrefix: e.target.value.toUpperCase(),
                          }))
                        }
                        className={`${FIELD_CLASS} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="wiz-contact" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Public Desk Email
                      </label>
                      <input
                        id="wiz-contact"
                        type="email"
                        value={draftSettings.contactEmail}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, contactEmail: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-headline" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Storefront Hero Headline
                      </label>
                      <input
                        id="wiz-headline"
                        type="text"
                        value={draftSettings.heroHeadline}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, heroHeadline: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="wiz-sub" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      Storefront Hero Summary
                    </label>
                    <textarea
                      id="wiz-sub"
                      rows={2}
                      value={draftSettings.heroSubheadline}
                      onChange={(e) =>
                        setDraftSettings((p) => ({ ...p, heroSubheadline: e.target.value }))
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#131314]">
                    <Sparkles className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                    <span>Step 2 of 3 — Currency, Tax, Regions &amp; Unit Pricing</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    <div>
                      <label htmlFor="wiz-curr-sym" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Currency Symbol
                      </label>
                      <input
                        id="wiz-curr-sym"
                        type="text"
                        maxLength={6}
                        value={draftSettings.currencySymbol}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, currencySymbol: e.target.value }))
                        }
                        className={`${FIELD_CLASS} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-curr-code" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Currency Code
                      </label>
                      <input
                        id="wiz-curr-code"
                        type="text"
                        maxLength={8}
                        value={draftSettings.currencyCode}
                        onChange={(e) =>
                          setDraftSettings((p) => ({
                            ...p,
                            currencyCode: e.target.value.toUpperCase(),
                          }))
                        }
                        className={`${FIELD_CLASS} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-tax-label" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Tax Label
                      </label>
                      <input
                        id="wiz-tax-label"
                        type="text"
                        value={draftSettings.taxLabel}
                        onChange={(e) =>
                          setDraftSettings((p) => ({ ...p, taxLabel: e.target.value }))
                        }
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-tax-rate" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Tax Rate (%)
                      </label>
                      <input
                        id="wiz-tax-rate"
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        value={draftSettings.taxRatePct}
                        onChange={(e) =>
                          setDraftSettings((p) => ({
                            ...p,
                            taxRatePct: Number(e.target.value) || 0,
                          }))
                        }
                        className={`${FIELD_CLASS} font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="wiz-regions" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      Delivery Parishes / Regions (comma-separated)
                    </label>
                    <input
                      id="wiz-regions"
                      type="text"
                      value={regionsInput}
                      onChange={(e) => setRegionsInput(e.target.value)}
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div className="pt-3 border-t border-[#E3E5E2]">
                    <p className="text-xs font-medium text-[#131314] mb-3">
                      Cassette Unit Rates ({draftSettings.currencyCode})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {PIECE_CODES.map((code) => (
                        <div key={code}>
                          <label
                            htmlFor={`wiz-price-${code}`}
                            className="block font-mono text-[11px] text-[#5F6368] mb-1 truncate"
                          >
                            {code} · {PIECE_CATALOGUE[code].name}
                          </label>
                          <input
                            id={`wiz-price-${code}`}
                            type="number"
                            min={0}
                            value={draftSettings.piecePrices[code]}
                            onChange={(e) => handlePiecePriceChange(code, e.target.value)}
                            className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] focus:border-[#131314] focus:bg-white focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E3E5E2]">
                    <p className="text-xs font-medium text-[#131314] mb-3">
                      Published Residence Reference Rates ({draftSettings.currencyCode})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          ['mini', 'Studio 4×3 (36 pcs)'],
                          ['front', 'Veranda 5×0 (15 pcs)'],
                          ['hall', 'Pavilion 6×4 (58 pcs)'],
                          ['base', 'Residence 9×6 (96 pcs)'],
                        ] as const
                      ).map(([k, label]) => (
                        <div key={k}>
                          <label
                            htmlFor={`wiz-preset-${k}`}
                            className="block font-mono text-[11px] text-[#5F6368] mb-1"
                          >
                            {label}
                          </label>
                          <input
                            id={`wiz-preset-${k}`}
                            type="number"
                            min={0}
                            value={draftSettings.presetReferencePrices[k]}
                            onChange={(e) => handlePresetPriceChange(k, e.target.value)}
                            className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] focus:border-[#131314] focus:bg-white focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {wizardStep === 3 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#131314]">
                    <ShieldCheck className="w-4 h-4 text-[#1F6E43]" aria-hidden="true" />
                    <span>Step 3 of 3 — Create Permanent Administrator Account</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="wiz-admin-name" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Administrator Full Name
                      </label>
                      <input
                        id="wiz-admin-name"
                        type="text"
                        required
                        value={adminFullName}
                        onChange={(e) => setAdminFullName(e.target.value)}
                        placeholder="e.g. Jordan Campbell"
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="wiz-admin-email" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                        Permanent Admin Email
                      </label>
                      <input
                        id="wiz-admin-email"
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="director@yourdomain.com"
                        className={FIELD_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="wiz-admin-password" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      Permanent Admin Password (minimum 8 characters)
                    </label>
                    <input
                      id="wiz-admin-password"
                      type="password"
                      required
                      minLength={8}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Choose a strong permanent password"
                      className={FIELD_CLASS}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#EFF1EE] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearSampleData}
                      onChange={(e) => setClearSampleData(e.target.checked)}
                      className="mt-0.5 accent-[#131314]"
                    />
                    <span className="text-xs text-[#131314] leading-relaxed">
                      <strong>Start with a clean production yard</strong> — remove sample demo orders, batches, and messages before launch.
                    </span>
                  </label>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-xs text-[#B3261E] bg-[#FCECEC] border border-[#F3C8C5] rounded-2xl px-4 py-3"
                >
                  {error}
                </p>
              )}

              {/* Footer Wizard Controls */}
              <div className="pt-5 border-t border-[#E3E5E2] flex flex-wrap items-center justify-between gap-3">
                <div>
                  {wizardStep > 1 && (
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => (s === 3 ? 2 : 1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border border-[#E3E5E2] text-[#131314] hover:bg-[#EFF1EE] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Previous Step
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {wizardStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => (s === 1 ? 2 : 3))}
                      className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
                    >
                      Continue
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      {loading
                        ? 'Finalizing & Revoking One-Time Login...'
                        : 'Save Variables, Create Admin & Launch'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        ) : (
          /* === PHASE 1: GOOGLE CARBON ARCHITECTURAL LOGIN CARD === */
          <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E3E5E2] rounded-[32px] shadow-[0_24px_60px_-24px_rgba(19,19,20,0.12)] overflow-hidden">
            {/* Left 6 Cols: Daylight Architecture Photography */}
            <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[540px] bg-[#EFF1EE]">
              <img
                src={HOUSE_MEDIA.hallPavilion.src}
                alt={HOUSE_MEDIA.hallPavilion.alt}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-[22px] bg-[#131314]/88 backdrop-blur-md border border-white/10 p-5 text-[#F2F3F1]">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#D9A77A]">
                  {initialSiteSettings.studioName} · {initialSiteSettings.millName}
                </p>
                <p className="font-display text-base font-semibold mt-0.5 text-white">
                  {isOneTimeLoginMode
                    ? 'First-Run Deployment Handover'
                    : 'Executive Mill & Requisition Console'}
                </p>
                <p className="text-xs text-[#C4C7C5] mt-1 leading-relaxed">
                  {isOneTimeLoginMode
                    ? 'Sign in once with your generated setup passcode to automatically configure branding, currency, cassette pricing, and permanent admin access.'
                    : 'PostgreSQL & SQLite backed fabrication queue, 3D mill digital twin, and client order dispatch.'}
                </p>
              </div>
            </div>

            {/* Right 6 Cols: Crisp Sign-In Surface */}
            <div className="lg:col-span-6 p-7 sm:p-11 flex flex-col justify-center">
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#8F5B30] uppercase tracking-[0.12em]">
                  {isOneTimeLoginMode ? (
                    <>
                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>One-Time First-Run Login</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Staff &amp; Administrator Sign-In</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] tracking-tight mt-2">
                  {isOneTimeLoginMode ? 'Activate Your Studio' : 'Sign in to Operations'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5F6368] mt-1.5 leading-relaxed">
                  {isOneTimeLoginMode
                    ? 'Enter your one-time setup email and passcode. Upon login, the automated variable wizard launches immediately and revokes this setup login once saved.'
                    : envAdminConfigured
                      ? 'Authenticate with your configured administrator email and environment passcode.'
                      : 'Sign in with your studio staff or administrator email and password.'}
                </p>
              </div>

              {isOneTimeLoginMode && devSetupCode && (
                <div className="mb-5 p-4 rounded-2xl bg-[#EFF1EE] border border-[#E3E5E2] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#1F6E43] font-semibold">
                      Local Preview One-Time Credentials
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(setupLoginEmail || 'setup@initial.local');
                        setPassword(devSetupCode);
                      }}
                      className="text-[11px] font-semibold text-[#131314] hover:underline cursor-pointer"
                    >
                      Auto-Fill Credentials
                    </button>
                  </div>
                  <div className="font-mono text-xs text-[#131314] space-y-0.5">
                    <p>Email: {setupLoginEmail || 'setup@initial.local'}</p>
                    <p>Code: {devSetupCode}</p>
                  </div>
                  <p className="text-[11px] text-[#5F6368]">
                    In production on Render.com, this one-time passcode is never shown in the browser—retrieve it from Render Web Service Logs or set <code className="font-mono">SETUP_PASSCODE</code>.
                  </p>
                </div>
              )}

              {isOneTimeLoginMode && !devSetupCode && (
                <div className="mb-5 p-4 rounded-2xl bg-[#EFF1EE] border border-[#E3E5E2] text-xs text-[#5F6368] leading-relaxed">
                  <strong className="text-[#131314]">Where is my one-time passcode?</strong> Open your Render.com Web Service <strong>Environment</strong> tab and copy the auto-generated <code className="font-mono text-[#131314]">SETUP_PASSCODE</code> value (or check <strong>Logs</strong> for <code className="font-mono text-[#131314]">[FIRST-RUN ONE-TIME SETUP LOGIN]</code> if it was not preset). Sign in with <code className="font-mono text-[#131314]">{setupLoginEmail || 'setup@initial.local'}</code>.
                </div>
              )}

              {notice && (
                <p
                  role="status"
                  className="mb-4 text-xs text-[#1F6E43] bg-[#E7F4EC] border border-[#C3E2CF] rounded-2xl px-4 py-3"
                >
                  {notice}
                </p>
              )}

              {recoveryMode === 'request' ? (
                <form onSubmit={handleRequestResetSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      Registered Staff or Admin Email
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@studio.com"
                      className={FIELD_CLASS}
                    />
                  </div>
                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#B3261E] bg-[#FCECEC] border border-[#F3C8C5] rounded-2xl px-4 py-3"
                    >
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-full text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loading ? 'Generating Recovery Code...' : 'Send 15-Minute Recovery Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryMode('none');
                      setError(null);
                    }}
                    className="w-full text-center text-xs font-medium text-[#5F6368] hover:text-[#131314] cursor-pointer"
                  >
                    ← Back to Staff Sign-In
                  </button>
                </form>
              ) : recoveryMode === 'verify' ? (
                <form onSubmit={handleConfirmResetSubmit} className="space-y-4">
                  {devResetHint && (
                    <div className="p-4 rounded-2xl bg-[#EFF1EE] border border-[#E3E5E2] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#1F6E43] font-semibold">
                          Local Preview Reset Code
                        </span>
                        <button
                          type="button"
                          onClick={() => setResetCode(devResetHint)}
                          className="text-[11px] font-semibold text-[#131314] hover:underline cursor-pointer"
                        >
                          Auto-Fill Code
                        </button>
                      </div>
                      <p className="font-mono text-xs text-[#131314]">{devResetHint}</p>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      Single-Use Recovery Code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="RST-XXXX-XXXX"
                      className={`${FIELD_CLASS} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      New Password (minimum 8 characters)
                    </label>
                    <input
                      id="reset-new-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new permanent password"
                      className={FIELD_CLASS}
                    />
                  </div>
                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#B3261E] bg-[#FCECEC] border border-[#F3C8C5] rounded-2xl px-4 py-3"
                    >
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-full text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loading ? 'Updating Password...' : 'Reset Password & Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryMode('none');
                      setError(null);
                    }}
                    className="w-full text-center text-xs font-medium text-[#5F6368] hover:text-[#131314] cursor-pointer"
                  >
                    ← Back to Staff Sign-In
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-[#5F6368] mb-1.5">
                      {isOneTimeLoginMode ? 'One-Time Setup Email' : 'Work Email Address'}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isOneTimeLoginMode ? 'setup@initial.local' : 'name@studio.com'}
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-[#5F6368]">
                        {isOneTimeLoginMode ? 'One-Time Setup Passcode' : 'Password'}
                      </label>
                      {!isOneTimeLoginMode && !envAdminConfigured && (
                        <button
                          type="button"
                          onClick={() => {
                            setResetEmail(email);
                            setError(null);
                            setNotice(null);
                            setRecoveryMode('request');
                          }}
                          className="text-xs font-medium text-[#8F5B30] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isOneTimeLoginMode ? 'XXXX-XXXX-XXXX' : 'Enter password'}
                      className={`${FIELD_CLASS} font-mono`}
                    />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#B3261E] bg-[#FCECEC] border border-[#F3C8C5] rounded-2xl px-4 py-3"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-4 rounded-full text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loading
                      ? 'Verifying...'
                      : isOneTimeLoginMode
                        ? 'Sign In & Launch Setup Wizard'
                        : 'Sign In to Operations'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
