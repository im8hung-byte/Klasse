/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  cycleWallBay,
  FloorType,
  HOUSE_PRESETS,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  resizeHouseBays,
  SpecSystemId,
  WallBayType,
  WallSide,
} from './lib/cassetteMath';
import { api, FactoryApiPayload, StaffRole, StaffUser } from './lib/apiClient';
import {
  DEFAULT_SITE_SETTINGS,
  formatMoney,
  SiteSettings,
} from './lib/siteSettings';
import { MonographHome } from './components/MonographHome';
import { HouseBuilderWorkspace } from './components/HouseBuilderWorkspace';
import { CatalogueIndexWorkspace } from './components/CatalogueIndexWorkspace';
import { BooksAndFounderWorkspace } from './components/BooksAndFounderWorkspace';
import { CustomerTrackOrderView } from './components/CustomerTrackOrderView';
import { StaffAuthGate } from './components/StaffAuthGate';
import { FactoryWorkspace, StaffSectionTab } from './components/FactoryWorkspace';

type CustomerPage = 'home' | 'builder' | 'catalogue' | 'monograph' | 'track';
type AppPortalMode = 'customer' | 'staff';

const FLOOR_CYCLE: FloorType[] = ['block-curb', 'slab', 'ply-cassettes'];

export default function App() {
  // Separate Customer Experience vs. Staff/Administration Portal
  const [portalMode, setPortalMode] = useState<AppPortalMode>(() =>
    window.location.hash === '#admin' ? 'staff' : 'customer',
  );
  const [customerPage, setCustomerPage] = useState<CustomerPage>('home');
  const [staffSection, setStaffSection] = useState<StaffSectionTab>('twin');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // In-memory Staff Session (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    checked: boolean;
    hasAdmin: boolean;
    envAdminConfigured: boolean;
  }>({ checked: false, hasAdmin: true, envAdminConfigured: false });
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState(false);
  const [factoryState, setFactoryState] = useState<FactoryApiPayload | null>(null);
  const [factoryBusy, setFactoryBusy] = useState(false);

  // Track-order shortcut prefill after customer submits a requisition
  const [trackedRef, setTrackedRef] = useState<{ orderId: string; email: string }>({
    orderId: '',
    email: '',
  });

  // House configurator state
  const [config, setConfig] = useState<ConfigState>(() =>
    createInitialConfig('base', 'locked-timber'),
  );
  const [selectedBayLabel, setSelectedBayLabel] = useState<string | null>(null);
  const [cassetteQuantities, setCassetteQuantities] = useState<Record<PieceCode, number>>({
    SO: 1,
    GL: 1,
    LV: 0,
    DR: 1,
    SV: 0,
    UP: 1,
    FL: 1,
    RF: 1,
  });

  // Guest-friendly Request Build Modal
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqParish, setReqParish] = useState<string>(DEFAULT_SITE_SETTINGS.defaultRegion);
  const [reqNotes, setReqNotes] = useState('');
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqConfirmed, setReqConfirmed] = useState<{ orderId: string; email: string } | null>(null);

  const metrics = useMemo(
    () =>
      computeHouseMetrics(config, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      }),
    [config, siteSettings.piecePrices, siteSettings.taxRatePct],
  );

  const refreshSiteConfig = useCallback(async () => {
    try {
      const cfg = await api.getConfig();
      setSiteSettings(cfg.settings);
      setNeedsFirstRunSetup(cfg.needsFirstRunSetup);
      setReqParish(cfg.settings.defaultRegion);
      document.title = `${cfg.settings.brandName} · ${cfg.settings.studioName}`;
    } catch {
      // keep default generic config
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus(authToken);
      setAuthStatus({
        checked: true,
        hasAdmin: status.hasAdmin,
        envAdminConfigured: status.envAdminConfigured,
      });
      if (!status.user && authToken) {
        setAuthToken(null);
        setStaffUser(null);
        setFactoryState(null);
      }
    } catch {
      setAuthStatus((prev) => ({ ...prev, checked: true }));
    }
  }, [authToken]);

  useEffect(() => {
    refreshSiteConfig();
  }, [refreshSiteConfig]);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') {
        setPortalMode('staff');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const loadFactoryState = useCallback(async (token: string) => {
    setFactoryBusy(true);
    try {
      const payload = await api.getFactoryState(token);
      setFactoryState(payload);
    } finally {
      setFactoryBusy(false);
    }
  }, []);

  const handleStaffAuthenticated = async (
    token: string,
    user: StaffUser,
    nextSettings?: SiteSettings,
  ) => {
    setAuthToken(token);
    setStaffUser(user);
    setAuthStatus((prev) => ({ ...prev, checked: true, hasAdmin: true }));
    setNeedsFirstRunSetup(false);
    if (nextSettings) {
      setSiteSettings(nextSettings);
      setReqParish(nextSettings.defaultRegion);
      document.title = `${nextSettings.brandName} · ${nextSettings.studioName}`;
    }
    setPortalMode('staff');
    setStaffSection('twin');
    await loadFactoryState(token);
  };

  const handleSaveSiteSettings = async (next: Partial<SiteSettings>) => {
    if (!authToken) return;
    const res = await api.updateSiteSettings(authToken, next);
    setSiteSettings(res.settings);
    setNeedsFirstRunSetup(false);
    setReqParish(res.settings.defaultRegion);
    document.title = `${res.settings.brandName} · ${res.settings.studioName}`;
  };

  const handleStaffSignOut = async () => {
    await api.logout(authToken).catch(() => {});
    setAuthToken(null);
    setStaffUser(null);
    setFactoryState(null);
    setPortalMode('customer');
    setCustomerPage('home');
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const navigateCustomer = (page: CustomerPage) => {
    setPortalMode('customer');
    setCustomerPage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStaffPortal = () => {
    setPortalMode('staff');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (authToken && !factoryState) {
      loadFactoryState(authToken).catch(() => {});
    }
  };

  const handleSelectPreset = (presetId: PresetId) => {
    setConfig((prev) => {
      const fresh = createInitialConfig(presetId, prev.specSystem);
      return { ...fresh, allowances: prev.allowances };
    });
    setSelectedBayLabel(null);
  };

  const handleSelectSpecSystem = (specSystem: SpecSystemId) => {
    setConfig((prev) => ({
      ...prev,
      specSystem,
      floorType:
        specSystem === 'locked-timber' && prev.presetId === 'square-40'
          ? 'block-curb'
          : prev.floorType,
    }));
  };

  const handleResizeBays = (deltaX: number, deltaZ: number) => {
    setConfig((prev) => ({
      ...prev,
      walls: resizeHouseBays(prev.walls, deltaX, deltaZ),
    }));
  };

  const handleCycleFloor = () => {
    setConfig((prev) => ({
      ...prev,
      floorType: FLOOR_CYCLE[(FLOOR_CYCLE.indexOf(prev.floorType) + 1) % FLOOR_CYCLE.length],
    }));
  };

  const handleClickBay = (side: WallSide, index: number) => {
    setConfig((prev) => {
      const current = prev.walls[side][index];
      if (!current) return prev;
      const nextType = cycleWallBay(current);
      const nextSide = [...prev.walls[side]];
      nextSide[index] = nextType;
      setSelectedBayLabel(
        `${side.charAt(0).toUpperCase() + side.slice(1)} bay #${index + 1} → ${PIECE_CATALOGUE[nextType].name}`,
      );
      return { ...prev, walls: { ...prev.walls, [side]: nextSide } };
    });
  };

  const handleSetBayType = (side: WallSide, index: number, nextType: WallBayType) => {
    setConfig((prev) => {
      if (!prev.walls[side][index]) return prev;
      const nextSide = [...prev.walls[side]];
      nextSide[index] = nextType;
      setSelectedBayLabel(
        `${side.charAt(0).toUpperCase() + side.slice(1)} bay #${index + 1} → ${PIECE_CATALOGUE[nextType].name}`,
      );
      return { ...prev, walls: { ...prev.walls, [side]: nextSide } };
    });
  };

  const handleSubmitCassetteRequisition = async (payload: {
    clientName: string;
    email: string;
    parish: string;
    deliveryNote: string;
    totalJmd: number;
    cassetteCount: number;
    summaryTitle: string;
  }): Promise<string> => {
    const res = await api.submitOrder({
      clientName: payload.clientName,
      email: payload.email,
      parish: payload.parish,
      mode: 'cassettes',
      summaryTitle: payload.summaryTitle,
      cassetteCount: payload.cassetteCount,
      totalJmd: payload.totalJmd,
      notes: payload.deliveryNote,
    });
    if (authToken) {
      loadFactoryState(authToken).catch(() => {});
    }
    return res.orderId;
  };

  const handleSubmitHouseRequestModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqEmail.includes('@')) {
      setReqError('Please enter your full name and a valid email address.');
      return;
    }
    setReqError(null);
    setReqSubmitting(true);
    try {
      const preset = HOUSE_PRESETS[config.presetId];
      const summaryTitle = `${preset.name} · ${metrics.baysX}×${metrics.baysZ || 1} Bays (${
        config.specSystem === 'locked-timber' ? '50×90 Locked Timber' : '50×98 Live'
      })`;
      const res = await api.submitOrder({
        clientName: reqName.trim(),
        email: reqEmail.trim(),
        parish: reqParish,
        mode: 'house',
        summaryTitle,
        cassetteCount: metrics.totalCassettes,
        totalJmd: metrics.grandTotalJmd,
        notes: reqNotes.trim(),
      });
      setReqConfirmed({ orderId: res.orderId, email: reqEmail.trim() });
      setReqNotes('');
      if (authToken) {
        loadFactoryState(authToken).catch(() => {});
      }
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to submit specification.');
    } finally {
      setReqSubmitting(false);
    }
  };

  // ==================== STAFF / ADMINISTRATION PORTAL SHELL ====================
  if (portalMode === 'staff') {
    if (!authToken || !staffUser) {
      return (
        <StaffAuthGate
          hasAdmin={authStatus.hasAdmin}
          envAdminConfigured={authStatus.envAdminConfigured}
          siteSettings={siteSettings}
          onAuthenticated={handleStaffAuthenticated}
          onBackToStorefront={() => navigateCustomer('home')}
        />
      );
    }

    const STAFF_NAV: { id: StaffSectionTab; label: string }[] = [
      { id: 'twin', label: '3D Mill Twin' },
      { id: 'ops', label: 'Operations' },
      { id: 'requisitions', label: 'Requisitions' },
      ...(staffUser.role === 'admin'
        ? [
            { id: 'team' as const, label: 'Team' },
            { id: 'settings' as const, label: 'Settings' },
          ]
        : []),
    ];

    return (
      <div className="min-h-screen bg-[#F4F3F0] text-[#0E1114] overflow-x-clip flex flex-col">
        {/* Distinct Deep Basalt Executive Staff Header (Strict 3-Zone Top Bar Contract) */}
        <header className="sticky top-0 z-30 bg-[#0B0E11] text-[#F4F3F0] border-b border-white/10">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setStaffSection('twin')}
              className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {siteSettings.studioName} Staff
            </button>

            <nav aria-label="Staff navigation" className="hidden md:flex items-center gap-7 text-sm text-[#A9B2BC]">
              {STAFF_NAV.map((item) => {
                const active = staffSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStaffSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-white font-semibold underline underline-offset-8 decoration-[#C5834B] decoration-2'
                        : 'hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => navigateCustomer('home')}
                className="py-1 text-[#C5834B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Storefront
              </button>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStaffSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close staff menu' : 'Open staff menu'}
                className="md:hidden p-2 text-white border border-white/20 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Mobile staff navigation"
              className="md:hidden border-t border-white/10 bg-[#14171A] px-6 py-4 flex flex-col gap-2 text-sm"
            >
              {STAFF_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setStaffSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`text-left py-2 font-medium cursor-pointer ${
                    staffSection === item.id ? 'text-[#86EFAC]' : 'text-[#E2E8F0]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateCustomer('home')}
                className="text-left py-2 text-[#A3B8AF] border-t border-white/10 mt-1 pt-3 cursor-pointer"
              >
                View Customer Storefront →
              </button>
            </nav>
          )}
        </header>

        <main className="flex-1">
          {factoryState ? (
            <FactoryWorkspace
              activeSection={staffSection}
              onChangeSection={setStaffSection}
              currentUser={staffUser}
              siteSettings={siteSettings}
              factoryState={factoryState}
              busy={factoryBusy}
              onToggleCnc={async () => setFactoryState(await api.toggleCnc(authToken))}
              onAdvanceBatch={async (batchId) =>
                setFactoryState(await api.advanceBatch(authToken, batchId))
              }
              onRestockItem={async (itemId) =>
                setFactoryState(await api.restockInventory(authToken, itemId, 250))
              }
              onReleaseDispatch={async (batchId) =>
                setFactoryState(await api.dispatchBatch(authToken, batchId))
              }
              onAddManualWorkOrder={async (title, clientName, parish, cassetteCount) =>
                setFactoryState(
                  await api.createBatch(authToken, { title, clientName, parish, cassetteCount }),
                )
              }
              onUpdateOrder={async (orderId, patch) =>
                setFactoryState(await api.updateOrder(authToken, orderId, patch))
              }
              onSendStaffMessage={async (orderId, body) => {
                await api.sendOrderMessage(orderId, body, { token: authToken });
                setFactoryState(await api.getFactoryState(authToken));
              }}
              onSyncDispatch={async () => setFactoryState(await api.syncFactory(authToken))}
              onCreateStaffMember={async (payload: {
                fullName: string;
                email: string;
                password: string;
                title: string;
                role: StaffRole;
              }) => setFactoryState(await api.createStaffMember(authToken, payload))}
              onDeleteStaffMember={async (staffId) =>
                setFactoryState(await api.deleteStaffMember(authToken, staffId))
              }
              onSaveSiteSettings={handleSaveSiteSettings}
            />
          ) : (
            <div className="mx-auto max-w-lg px-6 py-24 text-center text-sm text-[#6B665E]">
              Loading {siteSettings.millName} SQL operations...
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== PUBLIC / CUSTOMER STOREFRONT SHELL ====================
  const CUSTOMER_NAV: { id: CustomerPage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'builder', label: '3D Studio' },
    { id: 'catalogue', label: 'Catalogue' },
    { id: 'monograph', label: 'Monograph' },
    { id: 'track', label: 'Track Order' },
  ];

  return (
    <div className="min-h-screen bg-[#F4F3F0] text-[#0E1114] overflow-x-clip flex flex-col">
      {/* Guided First-Run Setup Strip — shown automatically on fresh deploys until completed or env-provisioned */}
      {needsFirstRunSetup && !authStatus.envAdminConfigured && (
        <div className="bg-[#C5834B] text-[#0D1114] border-b border-black/15">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>First-run setup pending:</strong> Customize your brand name, currency,
                cassette pricing, and primary administrator login.
              </span>
            </div>
            <button
              type="button"
              onClick={openStaffPortal}
              className="px-3.5 py-1.5 rounded bg-[#0D1114] text-white font-semibold hover:bg-[#1C3D32] transition-colors cursor-pointer whitespace-nowrap"
            >
              Run First-Time Setup →
            </button>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract — Deep Basalt Architectural Header (Customer Only) */}
      <header className="sticky top-0 z-30 bg-[#0D1114]/95 backdrop-blur-md text-[#F4F3F0] border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateCustomer('home')}
            className="font-display text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {siteSettings.brandName}
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm text-[#B8C0C8]"
          >
            {CUSTOMER_NAV.map((item) => {
              const active = customerPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateCustomer(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-white font-semibold underline underline-offset-8 decoration-[#C5834B] decoration-2'
                      : 'hover:text-white hover:underline underline-offset-8 decoration-white/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setReqConfirmed(null);
                setReqError(null);
                setRequestModalOpen(true);
              }}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-[#C5834B] text-[#0D1114] hover:bg-[#D4935B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Request Build
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-md text-white border border-white/20 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Clean Dark Architectural Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-white/10 bg-[#12171B] px-6 py-4 flex flex-col gap-2 text-sm"
          >
            {CUSTOMER_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateCustomer(item.id)}
                className={`text-left py-2 font-medium cursor-pointer ${
                  customerPage === item.id ? 'text-[#C5834B]' : 'text-[#E4DFD6]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={openStaffPortal}
              className="text-left py-2.5 mt-2 pt-3 border-t border-white/10 text-xs font-mono text-[#9AA3AC] flex items-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {staffUser ? 'Return to Staff Console' : 'Staff & Administration Login'}
            </button>
          </nav>
        )}
      </header>

      {/* Active Customer Page */}
      <main className="flex-1">
        {customerPage === 'home' && (
          <MonographHome
            specSystem={config.specSystem}
            siteSettings={siteSettings}
            onOpenBuilder={(presetId) => {
              if (presetId) handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
            onOpenCatalogue={() => navigateCustomer('catalogue')}
            onOpenBooks={() => navigateCustomer('monograph')}
            onOpenTrackOrder={() => navigateCustomer('track')}
            onRequestBuild={(presetId) => {
              handleSelectPreset(presetId);
              setReqConfirmed(null);
              setReqError(null);
              setRequestModalOpen(true);
            }}
            onSwitchSpecSystem={handleSelectSpecSystem}
          />
        )}

        {customerPage === 'builder' && (
          <HouseBuilderWorkspace
            config={config}
            metrics={metrics}
            siteSettings={siteSettings}
            selectedBayLabel={selectedBayLabel}
            isStaff={Boolean(staffUser)}
            onSelectPreset={handleSelectPreset}
            onSelectSpecSystem={handleSelectSpecSystem}
            onResizeBays={handleResizeBays}
            onCycleFloor={handleCycleFloor}
            onToggleUpper={() => setConfig((prev) => ({ ...prev, upperRow: !prev.upperRow }))}
            onToggleRoof={() => setConfig((prev) => ({ ...prev, roofOn: !prev.roofOn }))}
            onClickBay={handleClickBay}
            onSetBayType={handleSetBayType}
            onToggleAllowance={(key) =>
              setConfig((prev) => ({
                ...prev,
                allowances: { ...prev.allowances, [key]: !prev.allowances[key] },
              }))
            }
            onRequestBuild={() => {
              setReqConfirmed(null);
              setReqError(null);
              setRequestModalOpen(true);
            }}
            onSendToFactory={
              authToken
                ? () => {
                    api
                      .createBatch(authToken, {
                        title: `${HOUSE_PRESETS[config.presetId].name} (${metrics.totalCassettes} pcs)`,
                        clientName: staffUser?.fullName || 'Studio Build',
                        parish: siteSettings.defaultRegion,
                        cassetteCount: metrics.totalCassettes,
                      })
                      .then((next) => setFactoryState(next))
                      .catch(() => {});
                  }
                : undefined
            }
          />
        )}

        {customerPage === 'catalogue' && (
          <CatalogueIndexWorkspace
            specSystem={config.specSystem}
            siteSettings={siteSettings}
            quantities={cassetteQuantities}
            onUpdateQty={(code, qty) =>
              setCassetteQuantities((prev) => ({ ...prev, [code]: qty }))
            }
            onOpenPresetInBuilder={(presetId) => {
              handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
            onSubmitCassetteRequisition={handleSubmitCassetteRequisition}
            onTrackSubmittedOrder={(orderId, email) => {
              setTrackedRef({ orderId, email });
              navigateCustomer('track');
            }}
          />
        )}

        {customerPage === 'monograph' && (
          <BooksAndFounderWorkspace
            activeSpecSystem={config.specSystem}
            siteSettings={siteSettings}
          />
        )}

        {customerPage === 'track' && (
          <CustomerTrackOrderView
            siteSettings={siteSettings}
            initialOrderId={trackedRef.orderId}
            initialEmail={trackedRef.email}
            onOpenStaffPortal={openStaffPortal}
            onOpenBuilder={() => navigateCustomer('builder')}
          />
        )}
      </main>

      {/* Architectural Deep Basalt Footer with Discreet Staff Administration Portal Link */}
      <footer className="border-t border-white/10 bg-[#0D1114] text-[#A9B2BC] py-12 px-4 sm:px-6 lg:px-8 mt-10">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 text-xs">
          <div className="space-y-2 max-w-lg">
            <p className="font-display text-lg font-semibold text-white">
              {siteSettings.brandName} · {siteSettings.studioName}
            </p>
            <p className="leading-relaxed text-[#9AA3AC]">
              {siteSettings.locationLabel}. A 50-inch timber cassette you can carry, bolt, repair,
              and expand bay by bay. Request-only yard allotment; zero credit card checkout.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <span className="font-mono text-[#7C8691] whitespace-nowrap">
              {siteSettings.editionLabel}
            </span>
            <button
              type="button"
              onClick={openStaffPortal}
              className="inline-flex items-center gap-1.5 font-mono text-[#E4DFD6] hover:text-[#C5834B] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              {staffUser ? 'Staff Console (Signed In)' : 'Staff & Administration'}
            </button>
          </div>
        </div>
      </footer>

      {/* Guest-Friendly Request Build Modal (Persists directly to SQL) */}
      {requestModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Submit Build Requisition"
        >
          <div className="bg-white border border-[#141311] max-w-lg w-full p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFECE4] pb-3.5">
              <div>
                <p className="font-mono text-[11px] text-[#713F12] uppercase">
                  REQUEST-ONLY · ZERO CARD CHECKOUT · {siteSettings.millName}
                </p>
                <h2 className="font-serif text-2xl font-medium text-[#141311] mt-0.5">
                  Request {HOUSE_PRESETS[config.presetId].name} Specification
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                aria-label="Close requisition modal"
                className="p-1.5 text-[#6B665E] hover:text-[#141311] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E6E2D8] p-4 flex items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#141311]">
                  {HOUSE_PRESETS[config.presetId].name} ({metrics.baysX} × {metrics.baysZ || 1} bays)
                </p>
                <p className="font-mono text-[11px] text-[#6B665E]">
                  {metrics.totalCassettes} cassettes · {metrics.frontSpanFt} ft span ·{' '}
                  {config.specSystem === 'locked-timber' ? '50×90 Locked Timber' : '50×98 Live'}
                </p>
              </div>
              <span className="font-mono text-xl font-medium text-[#141311] tabular-nums">
                {formatMoney(metrics.grandTotalJmd, siteSettings)}
              </span>
            </div>

            <form onSubmit={handleSubmitHouseRequestModal} className="space-y-3.5">
              <div>
                <label htmlFor="modal-req-name" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Full Name
                </label>
                <input
                  id="modal-req-name"
                  type="text"
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-req-email" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    Email Address
                  </label>
                  <input
                    id="modal-req-email"
                    type="email"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                  />
                </div>
                <div>
                  <label htmlFor="modal-req-parish" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    {siteSettings.regionLabel}
                  </label>
                  <select
                    id="modal-req-parish"
                    value={reqParish}
                    onChange={(e) => setReqParish(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                  >
                    {siteSettings.regionsList.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="modal-req-notes" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Hillside Site &amp; Access Notes
                </label>
                <textarea
                  id="modal-req-notes"
                  rows={3}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Road width, carry path slope, foundation timing, or custom openings..."
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>

              {reqError && (
                <p role="alert" className="text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                  {reqError}
                </p>
              )}

              {reqConfirmed && (
                <div
                  role="status"
                  className="text-xs text-[#15372C] bg-[#F2F8F5] border border-[#B5D6C7] px-3.5 py-3 space-y-2"
                >
                  <p>
                    Specification logged as Order <strong>{reqConfirmed.orderId}</strong> at{' '}
                    {siteSettings.millName}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackedRef(reqConfirmed);
                      setRequestModalOpen(false);
                      navigateCustomer('track');
                    }}
                    className="font-mono underline font-medium cursor-pointer"
                  >
                    Track Order {reqConfirmed.orderId} →
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#DBD6CA] text-[#524E48] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="px-5 py-2 text-xs font-medium bg-[#141311] text-[#FAF9F6] hover:bg-[#15372C] disabled:opacity-60 cursor-pointer"
                >
                  {reqSubmitting ? 'Logging to Yard...' : 'Log Requisition to Yard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
