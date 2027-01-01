import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Lock,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  ConfigState,
  createInitialConfig,
  computeHouseMetrics,
  cycleFloorBay,
  cycleRoofBay,
  cycleUpperBay,
  FLOOR_VARIANT_META,
  FloorBayType,
  InteriorPartitionLayout,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  resizeHouseBays,
  ROOF_VARIANT_META,
  RoofBayType,
  SpecSystemId,
  UPPER_VARIANT_META,
  UpperBayType,
  WallBayType,
  WallSide,
} from './lib/cassetteMath';
import { syncAllCassetteArrays } from './lib/cassetteSwaps';
import {
  decodeConfigFromShareParam,
  extractCfgParamFromHash,
  PARCEL_PRESETS,
  ParcelPreset,
} from './lib/configShare';
import {
  DEFAULT_SITE_SETTINGS,
  formatMoney,
  sanitizeSiteSettings,
  SiteSettings,
  withDisplayCurrency,
} from './lib/siteSettings';
import {
  applyLiveFxRates,
  CurrencyCode,
  getFxReferenceNote,
  loadSavedCurrency,
  saveSelectedCurrency,
  subscribeFxUpdates,
} from './lib/currency';
import {
  ALL_PAGE_META,
  AppPortal,
  CommandPaletteAction,
  CustomerPage,
  parseHashToRoute,
  PRIMARY_CUSTOMER_NAV,
  routeToHash,
} from './lib/navigationIndex';
import {
  api,
  FactoryApiPayload,
  StaffRole,
  StaffUser,
} from './lib/apiClient';
import { MonographHome } from './components/MonographHome';
import { HouseBuilderWorkspace } from './components/HouseBuilderWorkspace';
import { CatalogueIndexWorkspace } from './components/CatalogueIndexWorkspace';
import { FactoryWorkspace, StaffSectionTab } from './components/FactoryWorkspace';
import { BooksAndFounderWorkspace } from './components/BooksAndFounderWorkspace';
import { CustomerTrackOrderView } from './components/CustomerTrackOrderView';
import { StaffAuthGate } from './components/StaffAuthGate';
import { RequestDrawer } from './components/RequestDrawer';
import { ArchitectGuideWorkspace } from './components/ArchitectGuideWorkspace';
import { QuickJumpPalette } from './components/QuickJumpPalette';
import { CassetteEmblemIcon } from './components/BrandIcons';
import { CurrencySelector } from './components/CurrencySelector';

const STAFF_TOKEN_KEY = 'jackshill_staff_session_token_v1';

export function App() {
  const initialRoute = useMemo(
    () => (typeof window !== 'undefined' ? parseHashToRoute(window.location.hash) : { portal: 'customer' as AppPortal, customerPage: 'overview' as CustomerPage }),
    [],
  );
  const [portal, setPortal] = useState<AppPortal>(initialRoute.portal);
  const [customerPage, setCustomerPage] = useState<CustomerPage>(initialRoute.customerPage);
  const [staffSection, setStaffSection] = useState<StaffSectionTab>('twin');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [setupBannerDismissed, setSetupBannerDismissed] = useState(false);
  const [highlightedCassette, setHighlightedCassette] = useState<PieceCode | null>(null);

  // Generic SQL-persisted site settings + global display currency with live FX feed
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() => loadSavedCurrency());
  const [fxVersion, setFxVersion] = useState(0);

  const handleRefreshFxRates = useCallback(async () => {
    try {
      const snapshot = await api.getFxRates(true);
      applyLiveFxRates(snapshot);
    } catch {
      // keep existing live/cached/reference snapshot
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeFxUpdates(() => setFxVersion((v) => v + 1));
    let active = true;
    const syncFx = async () => {
      try {
        const snapshot = await api.getFxRates(false);
        if (active) applyLiveFxRates(snapshot);
      } catch {
        // gracefully retain offline reference band
      }
    };
    syncFx();
    const timer = window.setInterval(syncFx, 30 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
      unsub();
    };
  }, []);

  const handleSelectCurrency = useCallback((code: CurrencyCode) => {
    setDisplayCurrency(code);
    saveSelectedCurrency(code);
  }, []);
  const effectiveSiteSettings = useMemo(
    () => withDisplayCurrency(siteSettings, displayCurrency),
    [siteSettings, displayCurrency, fxVersion],
  );
  const fxReferenceNote = useMemo(
    () => getFxReferenceNote(displayCurrency),
    [displayCurrency, fxVersion],
  );
  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState(false);
  const [oneTimeSetupAvailable, setOneTimeSetupAvailable] = useState(false);
  const [setupLoginEmail, setSetupLoginEmail] = useState('setup@initial.local');
  const [devSetupCode, setDevSetupCode] = useState<string | null>(null);

  // House builder state (hydrates automatically from #studio?cfg=... share links) with 25-step Undo/Redo
  const [config, setConfigRaw] = useState<ConfigState>(() => {
    if (typeof window !== 'undefined') {
      const cfgParam = extractCfgParamFromHash(window.location.hash);
      if (cfgParam) {
        const decoded = decodeConfigFromShareParam(cfgParam);
        if (decoded) return decoded;
      }
    }
    return createInitialConfig('base', 'locked-timber');
  });
  const [configHistory, setConfigHistory] = useState<{ past: ConfigState[]; future: ConfigState[] }>({
    past: [],
    future: [],
  });

  const setConfig = (updater: ConfigState | ((prev: ConfigState) => ConfigState)) => {
    setConfigRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next !== prev) {
        setConfigHistory((h) => ({ past: [...h.past.slice(-24), prev], future: [] }));
      }
      return next;
    });
  };

  const handleUndoConfig = () => {
    setConfigHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setConfigRaw(previous);
      setSelectedBayLabel('Undid last cassette change');
      return { past: h.past.slice(0, -1), future: [config, ...h.future.slice(0, 24)] };
    });
  };

  const handleRedoConfig = () => {
    setConfigHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setConfigRaw(next);
      setSelectedBayLabel('Redid cassette change');
      return { past: [...h.past.slice(-24), config], future: h.future.slice(1) };
    });
  };

  const [selectedParcel, setSelectedParcel] = useState<ParcelPreset>(PARCEL_PRESETS[0]);
  const [selectedBayLabel, setSelectedBayLabel] = useState<string | null>(null);
  const [pieceBag, setPieceBag] = useState<Record<PieceCode, number>>({
    SO: 0,
    GL: 0,
    DR: 0,
    UP: 0,
    FL: 0,
    RF: 0,
    LV: 0,
    SV: 0,
  });

  // Request Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'house' | 'cassettes'>('house');
  const [lastOrderRef, setLastOrderRef] = useState<{ id: string; email: string } | null>(null);

  // Staff Authentication & SQL Factory State
  const [staffToken, setStaffToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(STAFF_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [envAdminConfigured, setEnvAdminConfigured] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [factoryState, setFactoryState] = useState<FactoryApiPayload | null>(null);
  const [factoryLoading, setFactoryLoading] = useState<boolean>(false);
  const [factoryError, setFactoryError] = useState<string | null>(null);

  const metrics = useMemo(
    () =>
      computeHouseMetrics(config, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      }),
    [config, siteSettings.piecePrices, siteSettings.taxRatePct],
  );

  const bagTotalPieces = useMemo(
    () => Object.values(pieceBag).reduce((sum, n) => sum + n, 0),
    [pieceBag],
  );

  const bagTotalJmd = useMemo(() => {
    return (Object.keys(pieceBag) as PieceCode[]).reduce(
      (sum, code) =>
        sum + pieceBag[code] * (siteSettings.piecePrices[code] ?? PIECE_CATALOGUE[code].priceJmd),
      0,
    );
  }, [pieceBag, siteSettings.piecePrices]);

  // Sync document title cleanly with configured studio name
  useEffect(() => {
    document.title = siteSettings.studioName.replace(/\s*⚡$/u, '').trim();
  }, [siteSettings.studioName]);

  // Load generic SQL site configuration & auth status on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfgRes, authRes] = await Promise.all([
          api.getConfig(),
          api.getAuthStatus(staffToken),
        ]);
        if (!active) return;

        setSiteSettings(sanitizeSiteSettings(cfgRes.settings));
        setNeedsFirstRunSetup(cfgRes.needsFirstRunSetup);
        setOneTimeSetupAvailable(cfgRes.oneTimeSetupAvailable);
        setSetupLoginEmail(cfgRes.setupLoginEmail || 'setup@initial.local');
        setDevSetupCode(cfgRes.devSetupCode ?? null);

        setHasAdmin(authRes.hasAdmin);
        setEnvAdminConfigured(authRes.envAdminConfigured);
        if (authRes.user) {
          setStaffUser(authRes.user);
        } else if (staffToken) {
          setStaffToken(null);
          try {
            sessionStorage.removeItem(STAFF_TOKEN_KEY);
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore transient startup check failure
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [staffToken]);

  const loadFactoryData = useCallback(async (token: string) => {
    setFactoryLoading(true);
    setFactoryError(null);
    try {
      const payload = await api.getFactoryState(token);
      setFactoryState(payload);
    } catch (err) {
      setFactoryError(err instanceof Error ? err.message : 'Unable to load operations database.');
    } finally {
      setFactoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (portal === 'staff' && staffToken && staffUser && staffUser.role !== 'setup') {
      loadFactoryData(staffToken);
    }
  }, [portal, staffToken, staffUser, loadFactoryData]);

  // Sync browser Back/Forward with URL hash (including shared #studio?cfg=... links)
  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashToRoute(window.location.hash);
      const cfgParam = extractCfgParamFromHash(window.location.hash);
      if (cfgParam) {
        const decoded = decodeConfigFromShareParam(cfgParam);
        if (decoded) setConfig(decoded);
      }
      setPortal(next.portal);
      setCustomerPage(next.customerPage);
      setMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Global ⌘K / Ctrl+K shortcut for Quick Jump Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --- Navigation Helpers ---
  const pushRouteHash = (nextPortal: AppPortal, nextPage: CustomerPage) => {
    const nextHash = routeToHash({ portal: nextPortal, customerPage: nextPage });
    if (typeof window !== 'undefined' && window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  };

  const navigateCustomer = (page: CustomerPage) => {
    setPortal('customer');
    setCustomerPage(page);
    setMobileMenuOpen(false);
    if (page !== 'catalogue') setHighlightedCassette(null);
    pushRouteHash('customer', page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStaffPortal = () => {
    setPortal('staff');
    setMobileMenuOpen(false);
    pushRouteHash('staff', customerPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickJumpAction = (action: CommandPaletteAction) => {
    switch (action.target.kind) {
      case 'page':
        navigateCustomer(action.target.page);
        break;
      case 'preset':
        handleSelectPreset(action.target.presetId);
        navigateCustomer('builder');
        break;
      case 'cassette':
        setHighlightedCassette(action.target.code);
        navigateCustomer('catalogue');
        break;
      case 'currency':
        handleSelectCurrency(action.target.code);
        break;
      case 'staff':
        openStaffPortal();
        break;
      case 'drawer':
        setPortal('customer');
        setDrawerMode(bagTotalPieces > 0 ? 'cassettes' : 'house');
        setDrawerOpen(true);
        break;
    }
  };

  // --- House Builder Handlers ---
  const handleSelectPreset = (presetId: PresetId) => {
    setConfig((prev) => createInitialConfig(presetId, prev.specSystem));
    setSelectedBayLabel(null);
  };

  const handleSelectSpecSystem = (specSystem: SpecSystemId) => {
    setConfig((prev) => ({ ...prev, specSystem }));
  };

  const handleSelectInteriorLayout = (interiorLayout: InteriorPartitionLayout) => {
    setConfig((prev) => ({ ...prev, interiorLayout }));
  };

  const handleResizeBays = (deltaX: number, deltaZ: number) => {
    setConfig((prev) => {
      const nextWalls = resizeHouseBays(prev.walls, deltaX, deltaZ);
      const synced = syncAllCassetteArrays({ ...prev, walls: nextWalls });
      return {
        ...prev,
        walls: nextWalls,
        upperWalls: synced.upperWalls,
        roofBays: synced.roofBays,
        floorBays: synced.floorBays,
      };
    });
  };

  const handleCycleFloor = () => {
    setConfig((prev) => {
      const order: ConfigState['floorType'][] = ['block-curb', 'slab', 'ply-cassettes'];
      const next = order[(order.indexOf(prev.floorType) + 1) % order.length];
      return { ...prev, floorType: next };
    });
  };

  const handleToggleUpper = () => {
    setConfig((prev) => ({ ...prev, upperRow: !prev.upperRow }));
  };

  const handleToggleRoof = () => {
    setConfig((prev) => ({ ...prev, roofOn: !prev.roofOn }));
  };

  const handleClickBay = (side: WallSide, index: number) => {
    const cycle: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];
    setConfig((prev) => {
      const wallArr = [...prev.walls[side]];
      if (index < 0 || index >= wallArr.length) return prev;
      const cur = wallArr[index];
      const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      wallArr[index] = next;
      setSelectedBayLabel(
        `${side.toUpperCase()} LOWER ${index + 1} → ${PIECE_CATALOGUE[next].name.toUpperCase()} (${next})`,
      );
      return {
        ...prev,
        walls: {
          ...prev.walls,
          [side]: wallArr,
        },
      };
    });
  };

  const handleSetBayType = (side: WallSide, index: number, type: WallBayType) => {
    setConfig((prev) => {
      const wallArr = [...prev.walls[side]];
      if (index < 0 || index >= wallArr.length) return prev;
      wallArr[index] = type;
      return {
        ...prev,
        walls: {
          ...prev.walls,
          [side]: wallArr,
        },
      };
    });
    setSelectedBayLabel(
      `${side.toUpperCase()} LOWER ${index + 1} → ${PIECE_CATALOGUE[type].name.toUpperCase()} (${type})`,
    );
  };

  const handleClickUpperBay = (side: WallSide, index: number) => {
    setConfig((prev) => {
      const normalized = normalizeUpperWalls(prev.walls, prev.upperWalls);
      const arr = [...normalized[side]];
      if (index < 0 || index >= arr.length) return prev;
      const next = cycleUpperBay(arr[index]);
      arr[index] = next;
      setSelectedBayLabel(
        `${side.toUpperCase()} UPPER ${index + 1} → ${UPPER_VARIANT_META[next].name.toUpperCase()} (${next})`,
      );
      return {
        ...prev,
        upperRow: true,
        upperWalls: {
          ...normalized,
          [side]: arr,
        },
      };
    });
  };

  const handleSetUpperBay = (side: WallSide, index: number, type: UpperBayType) => {
    setConfig((prev) => {
      const normalized = normalizeUpperWalls(prev.walls, prev.upperWalls);
      const arr = [...normalized[side]];
      if (index < 0 || index >= arr.length) return prev;
      arr[index] = type;
      return {
        ...prev,
        upperRow: true,
        upperWalls: {
          ...normalized,
          [side]: arr,
        },
      };
    });
    setSelectedBayLabel(
      `${side.toUpperCase()} UPPER ${index + 1} → ${UPPER_VARIANT_META[type].name.toUpperCase()} (${type})`,
    );
  };

  const handleClickRoofBay = (index: number) => {
    setConfig((prev) => {
      const arr = normalizeRoofBays(prev.walls.front.length, prev.roofBays);
      if (index < 0 || index >= arr.length) return prev;
      const next = cycleRoofBay(arr[index]);
      arr[index] = next;
      setSelectedBayLabel(
        `ROOF RF${index + 1} → ${ROOF_VARIANT_META[next].name.toUpperCase()} (${next})`,
      );
      return {
        ...prev,
        roofOn: true,
        roofBays: arr,
      };
    });
  };

  const handleSetRoofBay = (index: number, type: RoofBayType) => {
    setConfig((prev) => {
      const arr = normalizeRoofBays(prev.walls.front.length, prev.roofBays);
      if (index < 0 || index >= arr.length) return prev;
      arr[index] = type;
      return {
        ...prev,
        roofOn: true,
        roofBays: arr,
      };
    });
    setSelectedBayLabel(
      `ROOF RF${index + 1} → ${ROOF_VARIANT_META[type].name.toUpperCase()} (${type})`,
    );
  };

  const handleClickFloorBay = (index: number) => {
    setConfig((prev) => {
      const arr = normalizeFloorBays(prev.walls.front.length, prev.floorBays);
      if (index < 0 || index >= arr.length) return prev;
      const next = cycleFloorBay(arr[index]);
      arr[index] = next;
      setSelectedBayLabel(
        `FLOOR FL${index + 1} → ${FLOOR_VARIANT_META[next].name.toUpperCase()} (${next})`,
      );
      return {
        ...prev,
        floorBays: arr,
      };
    });
  };

  const handleSetFloorBay = (index: number, type: FloorBayType) => {
    setConfig((prev) => {
      const arr = normalizeFloorBays(prev.walls.front.length, prev.floorBays);
      if (index < 0 || index >= arr.length) return prev;
      arr[index] = type;
      return {
        ...prev,
        floorBays: arr,
      };
    });
    setSelectedBayLabel(
      `FLOOR FL${index + 1} → ${FLOOR_VARIANT_META[type].name.toUpperCase()} (${type})`,
    );
  };

  const handleToggleAllowance = (key: keyof ConfigState['allowances']) => {
    setConfig((prev) => ({
      ...prev,
      allowances: {
        ...prev.allowances,
        [key]: !prev.allowances[key],
      },
    }));
  };

  // --- Cassette Bag Handlers ---
  const handleAdjustBag = (code: PieceCode, delta: number) => {
    setPieceBag((prev) => ({
      ...prev,
      [code]: Math.max(0, (prev[code] ?? 0) + delta),
    }));
  };

  const handleClearBag = () => {
    setPieceBag({ SO: 0, GL: 0, DR: 0, UP: 0, FL: 0, RF: 0, LV: 0, SV: 0 });
  };

  const handleLoadStarterKit = (items: Partial<Record<PieceCode, number>>) => {
    setPieceBag({
      SO: items.SO ?? 0,
      GL: items.GL ?? 0,
      DR: items.DR ?? 0,
      UP: items.UP ?? 0,
      FL: items.FL ?? 0,
      RF: items.RF ?? 0,
      LV: items.LV ?? 0,
      SV: items.SV ?? 0,
    });
  };

  // --- Public Requisition Submission -> Persisted in SQL ---
  const handleSubmitOrder = async (payload: {
    clientName: string;
    email: string;
    parish: string;
    siteLocationDetail?: string;
    notes: string;
    siteAttachments?: { fileName: string; dataUrl: string }[];
  }) => {
    const isBag = drawerMode === 'cassettes';
    const summaryTitle = isBag
      ? `Cassette Yard Order (${bagTotalPieces} pcs)`
      : `${config.presetId.toUpperCase()} · ${metrics.baysX}×${metrics.baysZ || 1} Bays (${config.specSystem === 'locked-timber' ? '50×90 Locked' : '50×98 Live'})`;
    const cassetteCount = isBag ? Math.max(1, bagTotalPieces) : metrics.totalCassettes;
    const totalJmd = isBag ? bagTotalJmd : metrics.grandTotalJmd;

    const { orderId } = await api.submitOrder({
      clientName: payload.clientName,
      email: payload.email,
      parish: payload.parish,
      siteLocationDetail: payload.siteLocationDetail,
      mode: drawerMode,
      summaryTitle,
      cassetteCount,
      totalJmd,
      notes: payload.notes,
      siteAttachments: payload.siteAttachments,
    });

    setLastOrderRef({ id: orderId, email: payload.email });
    if (isBag) handleClearBag();
    return orderId;
  };

  // --- Staff Session & SQL Operations Handlers ---
  const handleAuthenticated = (
    token: string,
    user: StaffUser,
    updatedSettings?: SiteSettings,
    requiresSetup?: boolean,
  ) => {
    setStaffToken(token);
    setStaffUser(user);
    try {
      sessionStorage.setItem(STAFF_TOKEN_KEY, token);
    } catch {
      // ignore
    }

    if (requiresSetup || user.role === 'setup') {
      // Keep user in StaffAuthGate which automatically switches to Phase 2 (Variable Setup Wizard)
      return;
    }

    setHasAdmin(true);
    setNeedsFirstRunSetup(false);
    setOneTimeSetupAvailable(false);
    setDevSetupCode(null);
    if (updatedSettings) {
      setSiteSettings(sanitizeSiteSettings(updatedSettings));
    }
    loadFactoryData(token);
  };

  const handleSaveSiteSettings = async (next: Partial<SiteSettings>) => {
    if (!staffToken) return;
    const res = await api.updateSiteSettings(staffToken, next);
    setSiteSettings(sanitizeSiteSettings(res.settings));
    setNeedsFirstRunSetup(false);
  };

  const handleLogout = async () => {
    try {
      await api.logout(staffToken);
    } catch {
      // ignore
    }
    setStaffToken(null);
    setStaffUser(null);
    setFactoryState(null);
    try {
      sessionStorage.removeItem(STAFF_TOKEN_KEY);
    } catch {
      // ignore
    }
    setPortal('customer');
  };

  const withStaffToken = async (fn: (token: string) => Promise<FactoryApiPayload>) => {
    if (!staffToken) return;
    const next = await fn(staffToken);
    setFactoryState(next);
  };

  const handleStaffSendMessage = async (orderId: string, body: string) => {
    if (!staffToken) return;
    await api.sendOrderMessage(orderId, body, { token: staffToken });
    await loadFactoryData(staffToken);
  };

  const handleCreateStaffMember = async (payload: {
    fullName: string;
    email: string;
    password: string;
    title: string;
    role: StaffRole;
  }) => {
    if (!staffToken) return;
    const next = await api.createStaffMember(staffToken, payload);
    setFactoryState(next);
  };

  const handleDeleteStaffMember = async (id: number) => {
    if (!staffToken) return;
    const next = await api.deleteStaffMember(staffToken, id);
    setFactoryState(next);
  };

  // ==================== STAFF / ADMINISTRATION PORTAL ====================
  if (portal === 'staff') {
    if (authChecking) {
      return (
        <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center">
          <p className="font-mono text-xs text-[#5E6063]">
            Verifying {siteSettings.studioName} credentials...
          </p>
        </div>
      );
    }

    // Show login OR automated First-Login Variable Wizard when unauthenticated OR in one-time 'setup' session
    if (!staffToken || !staffUser || staffUser.role === 'setup') {
      return (
        <StaffAuthGate
          hasAdmin={hasAdmin}
          envAdminConfigured={envAdminConfigured}
          oneTimeSetupAvailable={oneTimeSetupAvailable}
          setupLoginEmail={setupLoginEmail}
          devSetupCode={devSetupCode}
          activeSetupToken={staffUser?.role === 'setup' ? staffToken : null}
          initialSiteSettings={siteSettings}
          onAuthenticated={handleAuthenticated}
          onBackToStorefront={() => navigateCustomer('overview')}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#F7F8F7] text-[#131314] flex flex-col">
        {/* Google Carbon Expressive Staff Shell Header (Zero Blue, Soft Pill Actions) */}
        <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
          <div className="mx-auto max-w-[1440px] h-14 px-4 sm:px-5 rounded-full bg-[#131314] text-[#F2F3F1] border border-white/10 shadow-[0_10px_32px_-12px_rgba(19,19,20,0.45)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <CassetteEmblemIcon className="w-5 h-5 text-[#D9A77A] shrink-0" />
              <span className="font-display text-sm font-semibold tracking-tight text-white truncate">
                {siteSettings.studioName}
              </span>
              <span className="hidden sm:inline text-xs text-[#C4C7C5] border-l border-white/15 pl-3 truncate">
                {siteSettings.millName} Operations
              </span>
            </div>

            <div className="flex items-center gap-2">
              <CurrencySelector
                value={displayCurrency}
                onChange={handleSelectCurrency}
                onRefreshRates={handleRefreshFxRates}
                variant="dark-bar"
              />
              <div className="hidden md:block text-right pr-3 border-r border-white/15">
                <p className="text-xs font-medium text-white leading-none">
                  {staffUser.fullName}
                </p>
                <p className="font-mono text-[10px] text-[#C4C7C5] uppercase mt-0.5">
                  {staffUser.role}
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigateCustomer('overview')}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#F2F3F1] bg-[#282A2C] hover:bg-[#383A3D] transition-colors cursor-pointer whitespace-nowrap"
              >
                View Storefront
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#F2F3F1] text-[#131314] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1">
          {factoryError && (
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-6">
              <div className="bg-[#FCECEC] border border-[#F2C6C4] text-[#B3261E] rounded-2xl px-5 py-3.5 text-xs flex items-center justify-between">
                <span>{factoryError}</span>
                <button
                  type="button"
                  onClick={() => loadFactoryData(staffToken)}
                  className="underline font-medium cursor-pointer"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {factoryLoading && !factoryState ? (
            <div className="py-24 text-center font-mono text-xs text-[#5E6063]">
              Loading {siteSettings.millName} database...
            </div>
          ) : factoryState ? (
            <FactoryWorkspace
              activeSection={staffSection}
              onChangeSection={setStaffSection}
              currentUser={staffUser}
              siteSettings={effectiveSiteSettings}
              baseSiteSettings={siteSettings}
              factoryState={factoryState}
              busy={factoryLoading}
              onSaveSiteSettings={handleSaveSiteSettings}
              onToggleCnc={() => withStaffToken((t) => api.toggleCnc(t))}
              onAdvanceBatch={(id) => withStaffToken((t) => api.advanceBatch(t, id))}
              onReleaseDispatch={(id) => withStaffToken((t) => api.dispatchBatch(t, id))}
              onAddManualWorkOrder={(title, clientName, parish, cassetteCount) =>
                withStaffToken((t) => api.createBatch(t, { title, clientName, parish, cassetteCount }))
              }
              onRestockItem={(id) => withStaffToken((t) => api.restockInventory(t, id, 250))}
              onUpdateOrder={(id, patch) => withStaffToken((t) => api.updateOrder(t, id, patch))}
              onSendStaffMessage={handleStaffSendMessage}
              onSyncDispatch={() => withStaffToken((t) => api.syncFactory(t))}
              onCreateStaffMember={handleCreateStaffMember}
              onDeleteStaffMember={handleDeleteStaffMember}
              onCreateMaterial={(payload) => withStaffToken((t) => api.createMaterialCost(t, payload))}
              onUpdateMaterial={(id, patch) =>
                withStaffToken((t) => api.updateMaterialCost(t, id, patch))
              }
              onDeleteMaterial={(id) => withStaffToken((t) => api.deleteMaterialCost(t, id))}
              onResetMaterials={() => withStaffToken((t) => api.resetMaterialCosts(t))}
            />
          ) : null}
        </main>
      </div>
    );
  }

  // ==================== PUBLIC CUSTOMER STOREFRONT (GOOGLE CARBON — ZERO BLUE, SOFT EXPRESSIVE RADII) ====================
  const activePageMeta = ALL_PAGE_META[customerPage];

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#131314] flex flex-col">
      {/* Floating Google Carbon Capsule Navigation Bar (Zero Blue · Soft Organic Geometry) */}
      <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5 pb-1.5 bg-[#F7F8F7]/85 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] h-14 px-3 sm:px-4 rounded-full bg-[#131314] text-[#F2F3F1] border border-white/[0.08] shadow-[0_12px_32px_-12px_rgba(19,19,20,0.42)] flex items-center justify-between gap-2 sm:gap-5">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateCustomer('overview')}
            className="flex items-center gap-2.5 pl-1.5 text-left cursor-pointer group min-w-0"
          >
            <span className="w-8 h-8 rounded-full bg-[#282A2C] flex items-center justify-center shrink-0 group-hover:bg-[#383A3D] transition-colors">
              <CassetteEmblemIcon className="w-4 h-4 text-[#D9A77A]" />
            </span>
            <span className="sm:hidden font-display text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">
              Modular Timber
            </span>
            <span className="hidden sm:inline font-display text-sm font-semibold tracking-tight text-white group-hover:text-[#D9A77A] transition-colors whitespace-nowrap">
              {siteSettings.brandName}
            </span>
          </button>

          {/* Zone 2: Soft Tonal Capsule Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[#1E1F20] shrink-0"
          >
            {PRIMARY_CUSTOMER_NAV.map((item) => {
              const active = customerPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateCustomer(item.id)}
                  className={`px-4 py-1.5 rounded-full text-[13px] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#F2F3F1] text-[#131314] font-semibold shadow-sm'
                      : 'text-[#C4C7C5] hover:text-white hover:bg-[#282A2C]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Carbon Utility Capsules & High-Contrast Alabaster Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:block">
              <CurrencySelector
                value={displayCurrency}
                onChange={handleSelectCurrency}
                onRefreshRates={handleRefreshFxRates}
                variant="dark-bar"
              />
            </div>

            <button
              type="button"
              onClick={() => setQuickJumpOpen(true)}
              aria-label="Quick jump navigation (Command K)"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 px-3 rounded-full text-xs text-[#C4C7C5] hover:text-white bg-[#1E1F20] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline font-mono text-[10px] text-[#8E918F]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerMode(bagTotalPieces > 0 ? 'cassettes' : 'house');
                setDrawerOpen(true);
              }}
              aria-label={`Open requisition bag (${bagTotalPieces} cassettes)`}
              className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-full text-xs font-medium text-[#F2F3F1] bg-[#1E1F20] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#C4C7C5]" aria-hidden="true" />
              <span className="font-mono tabular-nums">{bagTotalPieces}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (customerPage === 'builder') {
                  setDrawerMode('house');
                  setDrawerOpen(true);
                } else {
                  navigateCustomer('builder');
                }
              }}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 sm:px-4 rounded-full text-xs font-semibold bg-[#F2F3F1] text-[#131314] hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{customerPage === 'builder' ? 'Request' : '3D Studio'}</span>
              <ArrowRight className="hidden sm:block w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden h-9 w-9 rounded-full inline-flex items-center justify-center text-white bg-[#1E1F20] hover:bg-[#282A2C] cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Google Carbon Floating Rounded Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 mx-auto max-w-[1440px] rounded-3xl bg-[#131314] border border-white/10 p-2 shadow-2xl space-y-1">
            {PRIMARY_CUSTOMER_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateCustomer(item.id)}
                className={`flex items-center justify-between w-full text-left px-4 py-3 rounded-2xl text-sm cursor-pointer transition-colors ${
                  customerPage === item.id
                    ? 'bg-[#F2F3F1] text-[#131314] font-semibold'
                    : 'text-[#C4C7C5] hover:text-white hover:bg-[#282A2C]'
                }`}
              >
                <span>{item.label}</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateCustomer('track')}
              className={`flex items-center justify-between w-full text-left px-4 py-3 rounded-2xl text-sm cursor-pointer transition-colors ${
                customerPage === 'track'
                  ? 'bg-[#F2F3F1] text-[#131314] font-semibold'
                  : 'text-[#C4C7C5] hover:text-white hover:bg-[#282A2C]'
              }`}
            >
              <span>Track Order</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={openStaffPortal}
              className="flex items-center gap-2 w-full text-left px-4 py-3 rounded-2xl text-sm font-medium text-[#D9A77A] hover:bg-[#282A2C] cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {needsFirstRunSetup ? 'One-Time Setup Login' : 'Staff & Operations Portal'}
            </button>
            <CurrencySelector
              value={displayCurrency}
              onChange={handleSelectCurrency}
              onRefreshRates={handleRefreshFxRates}
              variant="mobile-grid"
            />
          </div>
        )}
      </header>

      {/* Soft Tonal Google Carbon Wayfinding Strip on Inner Workspaces */}
      {customerPage !== 'overview' && (
        <div className="px-3 sm:px-5 pt-1">
          <div className="mx-auto max-w-[1440px] rounded-2xl bg-[#EFF1EE] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => navigateCustomer('overview')}
                className="text-[#5E6063] hover:text-[#131314] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Overview
              </button>
              <span className="text-[#8E918F]" aria-hidden="true">/</span>
              <span className="font-semibold text-[#131314] whitespace-nowrap">
                {activePageMeta.label}
              </span>
              <span className="hidden md:inline text-[#8E918F]" aria-hidden="true">·</span>
              <span className="hidden md:inline text-[#5E6063] truncate">
                {activePageMeta.description}
              </span>
            </nav>

            <div className="flex items-center gap-4 shrink-0">
              {customerPage !== 'track' && (
                <button
                  type="button"
                  onClick={() => navigateCustomer('track')}
                  className="text-[#5E6063] hover:text-[#131314] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Track Order
                </button>
              )}
              {activePageMeta.nextPage && (
                <button
                  type="button"
                  onClick={() => navigateCustomer(activePageMeta.nextPage!)}
                  className="inline-flex items-center gap-1 font-semibold text-[#131314] hover:text-[#8F5B30] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Next: {activePageMeta.nextLabel}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active Customer Page with Subtle Settle Transition */}
      <main key={customerPage} className="flex-1 animate-page-enter">
        {customerPage === 'overview' && (
          <MonographHome
            activeSpecSystem={config.specSystem}
            siteSettings={effectiveSiteSettings}
            onOpenBuilder={(presetId) => {
              if (presetId) handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
            onOpenCatalogue={(code) => {
              if (code) setHighlightedCassette(code);
              navigateCustomer('catalogue');
            }}
            onOpenBrief={() => navigateCustomer('brief')}
            onOpenLibrary={() => navigateCustomer('library')}
            onOpenTrack={() => navigateCustomer('track')}
            onOpenStaffPortal={openStaffPortal}
          />
        )}

        {customerPage === 'brief' && (
          <ArchitectGuideWorkspace
            siteSettings={effectiveSiteSettings}
            onOpenBuilder={(presetId) => {
              if (presetId) handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
            onOpenCatalogue={() => navigateCustomer('catalogue')}
          />
        )}

        {customerPage === 'catalogue' && (
          <CatalogueIndexWorkspace
            bag={pieceBag}
            siteSettings={effectiveSiteSettings}
            highlightedCode={highlightedCassette}
            onAdjustBag={handleAdjustBag}
            onLoadStarterKit={handleLoadStarterKit}
            onClearBag={handleClearBag}
            onOpenRequestDrawer={() => {
              setDrawerMode('cassettes');
              setDrawerOpen(true);
            }}
            onOpenBuilderWithPreset={(presetId) => {
              handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
          />
        )}

        {customerPage === 'builder' && (
          <HouseBuilderWorkspace
            config={config}
            metrics={metrics}
            selectedBayLabel={selectedBayLabel}
            selectedParcel={selectedParcel}
            onSelectParcel={setSelectedParcel}
            onSelectPreset={handleSelectPreset}
            onSelectSpecSystem={handleSelectSpecSystem}
            onSelectInteriorLayout={handleSelectInteriorLayout}
            onResizeBays={handleResizeBays}
            onCycleFloor={handleCycleFloor}
            onToggleUpper={handleToggleUpper}
            onToggleRoof={handleToggleRoof}
            onClickBay={handleClickBay}
            onSetBayType={handleSetBayType}
            onClickUpperBay={handleClickUpperBay}
            onSetUpperBay={handleSetUpperBay}
            onClickRoofBay={handleClickRoofBay}
            onSetRoofBay={handleSetRoofBay}
            onClickFloorBay={handleClickFloorBay}
            onSetFloorBay={handleSetFloorBay}
            onToggleAllowance={handleToggleAllowance}
            onRequestBuild={() => {
              setDrawerMode('house');
              setDrawerOpen(true);
            }}
            isStaff={Boolean(staffUser && staffUser.role !== 'setup')}
            siteSettings={effectiveSiteSettings}
            canUndo={configHistory.past.length > 0}
            canRedo={configHistory.future.length > 0}
            onUndo={handleUndoConfig}
            onRedo={handleRedoConfig}
          />
        )}

        {customerPage === 'library' && (
          <BooksAndFounderWorkspace
            activeSpecSystem={config.specSystem}
            siteSettings={effectiveSiteSettings}
          />
        )}

        {customerPage === 'track' && (
          <CustomerTrackOrderView
            initialOrderId={lastOrderRef?.id}
            initialEmail={lastOrderRef?.email}
            onOpenStaffPortal={openStaffPortal}
            onOpenBuilder={() => navigateCustomer('builder')}
            siteSettings={effectiveSiteSettings}
          />
        )}
      </main>

      {/* Google Carbon Expressive Sculptural Footer */}
      <footer className="px-3 sm:px-5 pb-5 mt-16">
        <div className="mx-auto max-w-[1440px] rounded-[32px] bg-[#131314] text-[#F2F3F1] border border-white/[0.08]">
          <div className="px-6 sm:px-10 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[#282A2C] flex items-center justify-center shrink-0">
                  <CassetteEmblemIcon className="w-4 h-4 text-[#D9A77A]" />
                </span>
                <p className="font-display text-base font-semibold tracking-tight text-white">
                  {siteSettings.brandName}
                </p>
              </div>
              <p className="text-xs text-[#C4C7C5] leading-relaxed max-w-sm">
                {siteSettings.heroSubheadline}
              </p>
              <p className="font-mono text-[11px] text-[#8E918F]">
                {[siteSettings.studioName, siteSettings.millName, siteSettings.editionLabel]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="md:col-span-4 space-y-3 text-xs">
              <p className="font-mono text-[11px] text-[#8E918F]">
                Storefront &amp; Documentation
              </p>
              <div className="flex flex-col items-start gap-2.5 text-[#F2F3F1]">
                <button
                  type="button"
                  onClick={() => navigateCustomer('builder')}
                  className="hover:text-[#D9A77A] transition-colors cursor-pointer"
                >
                  3D House &amp; Site Configurator
                </button>
                <button
                  type="button"
                  onClick={() => navigateCustomer('catalogue')}
                  className="hover:text-[#D9A77A] transition-colors cursor-pointer"
                >
                  Complete Cassette Index ({effectiveSiteSettings.currencyCode})
                </button>
                <button
                  type="button"
                  onClick={() => navigateCustomer('brief')}
                  className="hover:text-[#D9A77A] transition-colors cursor-pointer"
                >
                  10-Picture Architect Guide &amp; Website Brief
                </button>
                <button
                  type="button"
                  onClick={() => navigateCustomer('library')}
                  className="hover:text-[#D9A77A] transition-colors cursor-pointer"
                >
                  Monograph, Technical Papers &amp; Founder
                </button>
                <button
                  type="button"
                  onClick={() => navigateCustomer('track')}
                  className="hover:text-[#D9A77A] transition-colors cursor-pointer"
                >
                  Track Your Build Allotment
                </button>
              </div>
            </div>

            <div className="md:col-span-3 space-y-3 text-xs">
              <p className="font-mono text-[11px] text-[#8E918F]">
                Yard Operations &amp; Tools
              </p>
              <p className="text-[#C4C7C5] leading-relaxed">
                Mill scheduling, CNC operations, and order administration are protected behind staff credentials.
              </p>
              <div className="flex flex-col items-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={openStaffPortal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#282A2C] text-[#F2F3F1] hover:bg-[#383A3D] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
                  {needsFirstRunSetup ? 'Launch One-Time Setup' : 'Staff & Admin Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickJumpOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#C4C7C5] hover:text-white transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  Quick Jump Navigation (⌘K)
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] bg-[#1E1F20] rounded-b-[32px] py-4 px-6 sm:px-10">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#C4C7C5]">
              <span>
                {fxReferenceNote
                  ? fxReferenceNote
                  : `All rates published in ${effectiveSiteSettings.currencyCode} (${effectiveSiteSettings.currencySymbol}). Request-only yard requisition.`}
              </span>
              <div className="flex items-center gap-3">
                <CurrencySelector
                  value={displayCurrency}
                  onChange={handleSelectCurrency}
                  onRefreshRates={handleRefreshFxRates}
                  variant="dark-bar"
                  direction="up"
                />
                <span className="font-mono tabular-nums text-white">
                  Active Studio Estimate: {formatMoney(metrics.grandTotalJmd, effectiveSiteSettings)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Quick Jump Command Palette (⌘K) */}
      <QuickJumpPalette
        isOpen={quickJumpOpen}
        needsFirstRunSetup={needsFirstRunSetup}
        brandName={siteSettings.brandName}
        onClose={() => setQuickJumpOpen(false)}
        onSelectAction={handleQuickJumpAction}
      />

      {/* Request-Only Requisition Drawer */}
      <RequestDrawer
        isOpen={drawerOpen}
        mode={drawerMode}
        config={config}
        metrics={metrics}
        pieceBag={pieceBag}
        selectedParcel={selectedParcel}
        siteSettings={effectiveSiteSettings}
        onClose={() => setDrawerOpen(false)}
        onSubmitOrder={handleSubmitOrder}
        onTrackOrder={(orderId, email) => {
          setLastOrderRef({ id: orderId, email });
          setDrawerOpen(false);
          navigateCustomer('track');
        }}
      />
    </div>
  );
}

export default App;
