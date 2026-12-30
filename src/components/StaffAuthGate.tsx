import { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck, Sliders } from 'lucide-react';
import { api, StaffUser } from '../lib/apiClient';
import { SiteSettings } from '../lib/siteSettings';

interface StaffAuthGateProps {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  siteSettings: SiteSettings;
  onAuthenticated: (token: string, user: StaffUser, nextSettings?: SiteSettings) => void;
  onBackToStorefront: () => void;
}

export function StaffAuthGate({
  hasAdmin,
  envAdminConfigured,
  siteSettings,
  onAuthenticated,
  onBackToStorefront,
}: StaffAuthGateProps) {
  const isFirstRunSetup = !hasAdmin && !envAdminConfigured;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Customizable First-Run Site Values (generic & editable on initial setup)
  const [brandName, setBrandName] = useState(siteSettings.brandName);
  const [studioName, setStudioName] = useState(siteSettings.studioName);
  const [millName, setMillName] = useState(siteSettings.millName);
  const [locationLabel, setLocationLabel] = useState(siteSettings.locationLabel);
  const [orderPrefix, setOrderPrefix] = useState(siteSettings.orderPrefix);
  const [currencySymbol, setCurrencySymbol] = useState(siteSettings.currencySymbol);
  const [currencyCode, setCurrencyCode] = useState(siteSettings.currencyCode);
  const [taxRatePct, setTaxRatePct] = useState(siteSettings.taxRatePct);
  const [solidPrice, setSolidPrice] = useState(siteSettings.piecePrices.SO);
  const [glazedPrice, setGlazedPrice] = useState(siteSettings.piecePrices.GL);
  const [clearSampleData, setClearSampleData] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isFirstRunSetup) {
      if (fullName.trim().length < 2) {
        setError('Enter the administrator full name.');
        return;
      }
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const result = await api.setupAdmin({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          clearSampleData,
          settings: {
            brandName: brandName.trim() || siteSettings.brandName,
            studioName: studioName.trim() || siteSettings.studioName,
            millName: millName.trim() || siteSettings.millName,
            locationLabel: locationLabel.trim() || siteSettings.locationLabel,
            orderPrefix: orderPrefix.trim().toUpperCase() || siteSettings.orderPrefix,
            currencySymbol: currencySymbol.trim() || siteSettings.currencySymbol,
            currencyCode: currencyCode.trim().toUpperCase() || siteSettings.currencyCode,
            taxRatePct: Number(taxRatePct) || 0,
            contactEmail: email.trim() || siteSettings.contactEmail,
            piecePrices: {
              ...siteSettings.piecePrices,
              SO: Math.max(0, Math.round(Number(solidPrice) || siteSettings.piecePrices.SO)),
              GL: Math.max(0, Math.round(Number(glazedPrice) || siteSettings.piecePrices.GL)),
            },
          },
        });
        onAuthenticated(result.token, result.user, result.settings);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to initialize administrator.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError('Enter your staff email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.login({ email: email.trim(), password });
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D1114] text-[#F4F3F0] grid grid-cols-1 lg:grid-cols-12">
      {/* Left 6 cols: Full-bleed Mill Editorial Plate */}
      <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-screen overflow-hidden">
        <img
          src="/src/assets/images/founder_workshop_kingston_1798587276383.jpg"
          alt={`${siteSettings.studioName} sunlit timber fabrication studio`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/50 to-[#0D1114]/35" />

        <div className="relative z-10 h-full flex flex-col justify-between p-8 sm:p-12 lg:p-14">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 self-start text-xs font-medium text-[#E5E1D8] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Return to Customer Storefront
          </button>

          <div className="max-w-lg space-y-3">
            <p className="font-mono text-xs tracking-widest text-[#C5834B] uppercase">
              {siteSettings.studioName} · {siteSettings.millName} · Staff &amp; Setup
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white leading-tight">
              {isFirstRunSetup
                ? 'First-Run Workspace Setup'
                : 'Operations & Mill Administration'}
            </h1>
            <p className="text-sm text-[#D6D2C9] leading-relaxed">
              {isFirstRunSetup
                ? 'Configure your brand name, currency, tax rate, base cassette pricing, and primary administrator login once. Every setting persists to PostgreSQL / SQLite and can be updated anytime in Admin Settings.'
                : `Restricted to verified ${siteSettings.brandName} administrators, CNC operators, and project coordinators. Manage live fabrication bays, client requisitions, timber inventory, and site settings.`}
            </p>
          </div>
        </div>
      </div>

      {/* Right 6 cols: Executive Authentication / First-Run Setup Wizard */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-[#12171B] overflow-y-auto">
        <div className="w-full max-w-xl space-y-6">
          <div className="space-y-2 border-b border-white/10 pb-4">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-[#C5834B]">
              {isFirstRunSetup ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isFirstRunSetup ? 'FIRST-RUN INITIALIZATION' : 'STAFF AUTHENTICATION'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              {isFirstRunSetup
                ? 'Initialize Brand & Administrator'
                : `Sign in to ${siteSettings.millName}`}
            </h2>
            <p className="text-xs text-[#A1A7AE] leading-relaxed">
              {isFirstRunSetup
                ? 'Tip: On Render.com, you can also automate this step using BRAND_NAME, ADMIN_EMAIL, and ADMIN_PASSCODE environment variables.'
                : 'Enter your staff credentials to access the 3D Mill Twin, Operations Gantt, Requisitions Desk, and Site Settings.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Admin Account Section */}
            <div className="space-y-3">
              {isFirstRunSetup && (
                <p className="font-mono text-[11px] text-[#9AA3AC] uppercase tracking-wider">
                  1. Primary Administrator Account
                </p>
              )}

              <div className={isFirstRunSetup ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-3'}>
                {isFirstRunSetup && (
                  <div>
                    <label
                      htmlFor="admin-setup-name"
                      className="block font-mono text-xs text-[#B6BCC3] mb-1"
                    >
                      Administrator Full Name
                    </label>
                    <input
                      id="admin-setup-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full px-3 py-2 text-sm bg-[#1A2026] border border-white/15 rounded text-white placeholder-[#6D747C] focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="staff-login-email"
                    className="block font-mono text-xs text-[#B6BCC3] mb-1"
                  >
                    {isFirstRunSetup ? 'Administrator Email' : 'Staff Email Address'}
                  </label>
                  <input
                    id="staff-login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@yourdomain.com"
                    className="w-full px-3 py-2 text-sm bg-[#1A2026] border border-white/15 rounded text-white placeholder-[#6D747C] focus:outline-none focus:border-[#C5834B]"
                  />
                </div>
              </div>

              <div className={isFirstRunSetup ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-3'}>
                <div>
                  <label
                    htmlFor="staff-login-password"
                    className="block font-mono text-xs text-[#B6BCC3] mb-1"
                  >
                    Password
                  </label>
                  <input
                    id="staff-login-password"
                    type="password"
                    autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isFirstRunSetup ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full px-3 py-2 text-sm bg-[#1A2026] border border-white/15 rounded text-white placeholder-[#6D747C] focus:outline-none focus:border-[#C5834B]"
                  />
                </div>

                {isFirstRunSetup && (
                  <div>
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block font-mono text-xs text-[#B6BCC3] mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-sm bg-[#1A2026] border border-white/15 rounded text-white placeholder-[#6D747C] focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Generic Customizable Brand, Currency & Pricing Section (First-Run Only) */}
            {isFirstRunSetup && (
              <div className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#C5834B] uppercase tracking-wider">
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>2. Brand, Mill &amp; Currency Values (Editable Anytime)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-brand-name"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Brand / Storefront Name
                    </label>
                    <input
                      id="setup-brand-name"
                      type="text"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-studio-name"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Studio / Company Name
                    </label>
                    <input
                      id="setup-studio-name"
                      type="text"
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-mill-name"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Mill / Yard Name
                    </label>
                    <input
                      id="setup-mill-name"
                      type="text"
                      value={millName}
                      onChange={(e) => setMillName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-location"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Location Label
                    </label>
                    <input
                      id="setup-location"
                      type="text"
                      value={locationLabel}
                      onChange={(e) => setLocationLabel(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label
                      htmlFor="setup-currency-symbol"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Symbol
                    </label>
                    <input
                      id="setup-currency-symbol"
                      type="text"
                      maxLength={6}
                      value={currencySymbol}
                      onChange={(e) => setCurrencySymbol(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-currency-code"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Currency
                    </label>
                    <input
                      id="setup-currency-code"
                      type="text"
                      maxLength={8}
                      value={currencyCode}
                      onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-tax-rate"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Tax (%)
                    </label>
                    <input
                      id="setup-tax-rate"
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      value={taxRatePct}
                      onChange={(e) => setTaxRatePct(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-order-prefix"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Order Prefix
                    </label>
                    <input
                      id="setup-order-prefix"
                      type="text"
                      maxLength={6}
                      value={orderPrefix}
                      onChange={(e) => setOrderPrefix(e.target.value.toUpperCase())}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-so-price"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Solid Wall Unit Price ({currencySymbol})
                    </label>
                    <input
                      id="setup-so-price"
                      type="number"
                      min={0}
                      value={solidPrice}
                      onChange={(e) => setSolidPrice(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-gl-price"
                      className="block font-mono text-[11px] text-[#B6BCC3] mb-1"
                    >
                      Glazed Wall Unit Price ({currencySymbol})
                    </label>
                    <input
                      id="setup-gl-price"
                      type="number"
                      min={0}
                      value={glazedPrice}
                      onChange={(e) => setGlazedPrice(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-xs font-mono bg-[#1A2026] border border-white/15 rounded text-white focus:outline-none focus:border-[#C5834B]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#C7C2B9] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearSampleData}
                    onChange={(e) => setClearSampleData(e.target.checked)}
                    className="accent-[#C5834B]"
                  />
                  <span>Start with empty production orders (clear sample demo data)</span>
                </label>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs text-[#FCA5A5] bg-[#3B1818] border border-[#7F1D1D] rounded px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-md text-sm font-semibold bg-[#C5834B] text-[#0D1114] hover:bg-[#D4935B] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Saving Configuration...'
                : isFirstRunSetup
                  ? 'Complete Setup & Enter Administration'
                  : 'Sign In to Staff Console'}
            </button>
          </form>

          <p className="text-[11px] text-[#7A828B] leading-relaxed">
            Customers looking to check their build progress can use the public{' '}
            <button
              type="button"
              onClick={onBackToStorefront}
              className="text-[#D6D2C9] underline underline-offset-4 hover:text-white cursor-pointer"
            >
              Track Order portal
            </button>{' '}
            without a staff account.
          </p>
        </div>
      </div>
    </div>
  );
}
