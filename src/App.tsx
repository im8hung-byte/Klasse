import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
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
  HOUSE_PRESETS,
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
  encodeConfigToShareParam,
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
  loadSavedCurrency,
  saveSelectedCurrency,
  subscribeFxUpdates,
} from './lib/currency';
import {
  ALL_PAGE_META,
  AppPortal,
  CommandPaletteAction,
  CustomerPage,
  parseLocationToRoute,
  PRIMARY_CUSTOMER_NAV,
  routeToPath,
} from './lib/navigationIndex';
import {
  api,
  CustomerOrderSummary,
  CustomerUser,
  DatabaseBackupSnapshot,
  FactoryApiPayload,
  QuotationRecord,
  ReservationRecord,
  SavedProject,
  StaffRole,
  StaffUser,
} from './lib/apiClient';
import {
  CustomizationSelection,
  DEFAULT_CUSTOMIZATION,
  sanitizeCustomizationForModel,
} from './lib/customizationCatalog';
import { MonographHome } from './components/MonographHome';
import type { StaffSectionTab } from './components/FactoryWorkspace';
import { CassetteEmblemIcon } from './components/BrandIcons';
import { CurrencySelector } from './components/CurrencySelector';

const HouseBuilderWorkspace = lazy(() =>
  import('./components/HouseBuilderWorkspace').then((m) => ({ default: m.HouseBuilderWorkspace })),
);
const CatalogueIndexWorkspace = lazy(() =>
  import('./components/CatalogueIndexWorkspace').then((m) => ({ default: m.CatalogueIndexWorkspace })),
);
const FactoryWorkspace = lazy(() =>
  import('./components/FactoryWorkspace').then((m) => ({ default: m.FactoryWorkspace })),
);
const BooksAndFounderWorkspace = lazy(() =>
  import('./components/BooksAndFounderWorkspace').then((m) => ({ default: m.BooksAndFounderWorkspace })),
);
const CustomerTrackOrderView = lazy(() =>
  import('./components/CustomerTrackOrderView').then((m) => ({ default: m.CustomerTrackOrderView })),
);
const CustomerDashboardWorkspace = lazy(() =>
  import('./components/CustomerDashboardWorkspace').then((m) => ({ default: m.CustomerDashboardWorkspace })),
);
const StaffAuthGate = lazy(() =>
  import('./components/StaffAuthGate').then((m) => ({ default: m.StaffAuthGate })),
);
const RequestDrawer = lazy(() =>
  import('./components/RequestDrawer').then((m) => ({ default: m.RequestDrawer })),
);
const QuickJumpPalette = lazy(() =>
  import('./components/QuickJumpPalette').then((m) => ({ default: m.QuickJumpPalette })),
);

const STUDIO_CONFIG_STORAGE_KEY = 'jackshill_studio_config_v1';

function WorkspaceSuspenseFallback({ label = 'Loading workspace...' }: { label?: string }) {
  return (
    <div
      className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-24 flex flex-col items-center justify-center gap-3 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="w-8 h-8 rounded-full border-2 border-[#131314]/20 border-t-[#131314] animate-spin" />
      <p className="font-mono text-xs text-[#5E6063]">{label}</p>
    </div>
  );
}

export function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseLocationToRoute(window.location.pathname, window.location.hash)
        : { portal: 'customer' as AppPortal, customerPage: 'overview' as CustomerPage },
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
  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState(false);
  const [oneTimeSetupAvailable, setOneTimeSetupAvailable] = useState(false);
  const [setupLoginEmail, setSetupLoginEmail] = useState('setup@initial.local');
  const [devSetupCode, setDevSetupCode] = useState<string | null>(null);

  // House builder state (hydrates from #studio?cfg=... share links or localStorage session) with 25-step Undo/Redo
  const [config, setConfigRaw] = useState<ConfigState>(() => {
    if (typeof window !== 'undefined') {
      const searchCfg = new URLSearchParams(window.location.search).get('cfg');
      const cfgParam = searchCfg || extractCfgParamFromHash(window.location.hash);
      if (cfgParam) {
        const decoded = decodeConfigFromShareParam(cfgParam);
        if (decoded) return decoded;
      }
      try {
        const saved = window.localStorage.getItem(STUDIO_CONFIG_STORAGE_KEY);
        if (saved) {
          const decoded = decodeConfigFromShareParam(saved);
          if (decoded) return decoded;
        }
      } catch {
        // Ignore private browsing storage restrictions
      }
    }
    return createInitialConfig('base', 'locked-timber');
  });

  // Persist active configuration for seamless session continuity across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(STUDIO_CONFIG_STORAGE_KEY, encodeConfigToShareParam(config));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [config]);

  // Hydrate /studio?shared=<token> project share links into Reality Studio
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sharedToken = new URLSearchParams(window.location.search).get('shared')?.trim();
    if (!sharedToken || !/^[a-f0-9]{24,64}$/i.test(sharedToken)) return;
    let active = true;
    api
      .getSharedProject(sharedToken)
      .then(({ project }) => {
        if (!active || !project?.config) return;
        setConfigRaw({ ...project.config, ...syncAllCassetteArrays(project.config) });
        setSelectedBayLabel(`Shared project: ${project.name}`);
        setPortal('customer');
        setCustomerPage('builder');
      })
      .catch(() => {
        // Invalid or expired share token safely leaves current studio config intact
      });
    return () => {
      active = false;
    };
  }, []);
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
  const [drawerActionTab, setDrawerActionTab] = useState<'quote' | 'reserve' | 'order'>('quote');
  const [lastOrderRef, setLastOrderRef] = useState<{ id: string; email: string } | null>(null);

  // Staff Authentication & SQL Factory State (in-memory token + HttpOnly cookie persistence)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [envAdminConfigured, setEnvAdminConfigured] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [factoryState, setFactoryState] = useState<FactoryApiPayload | null>(null);
  const [factoryLoading, setFactoryLoading] = useState<boolean>(false);
  const [factoryError, setFactoryError] = useState<string | null>(null);

  // Customer Account & SQL-Persisted Projects State (in-memory token + HttpOnly cookie persistence)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [customerAuthLoading, setCustomerAuthLoading] = useState<boolean>(true);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [customerOrders, setCustomerOrders] = useState<CustomerOrderSummary[]>([]);
  const [customerQuotations, setCustomerQuotations] = useState<QuotationRecord[]>([]);
  const [customerReservations, setCustomerReservations] = useState<ReservationRecord[]>([]);
  const [projectsLoading, setProjectsLoading] = useState<boolean>(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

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

  // Sync document title & OpenGraph/meta description dynamically per route
  useEffect(() => {
    const studioTitle = siteSettings.studioName.replace(/\s*⚡$/u, '').trim();
    const pageMeta = ALL_PAGE_META[customerPage];
    const nextTitle =
      portal === 'staff'
        ? `Staff & Mill Operations · ${studioTitle}`
        : customerPage === 'overview'
          ? studioTitle
          : `${pageMeta.label} · ${studioTitle}`;
    const nextDescription =
      portal === 'staff'
        ? 'Protected mill scheduling, Jamaican material costing, audit logs, and database backup console.'
        : pageMeta.description;

    document.title = nextTitle;
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', nextDescription);
    setMeta('meta[property="og:title"]', nextTitle);
    setMeta('meta[property="og:description"]', nextDescription);
  }, [siteSettings.studioName, portal, customerPage]);

  const loadCustomerWorkspaceData = useCallback(async (token: string | null) => {
    setProjectsLoading(true);
    try {
      const [projRes, ordRes, quoteRes, resRes] = await Promise.all([
        api.listProjects(token),
        api.listCustomerOrders(token),
        api.listCustomerQuotations(token).catch(() => ({ quotations: [] })),
        api.listCustomerReservations(token).catch(() => ({ reservations: [] })),
      ]);
      setSavedProjects(projRes.projects);
      setCustomerOrders(ordRes.orders);
      setCustomerQuotations(quoteRes.quotations);
      setCustomerReservations(resRes.reservations);
    } catch {
      // ignore if session expired
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  // Load generic SQL site configuration, staff HttpOnly session, and customer HttpOnly session on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfgRes, authRes, custRes] = await Promise.all([
          api.getConfig(),
          api.getAuthStatus(staffToken),
          api.customerMe(customerToken),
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
        }

        if (custRes.user) {
          setCustomerUser(custRes.user);
          void loadCustomerWorkspaceData(customerToken);
        } else {
          setCustomerUser(null);
          setSavedProjects([]);
          setCustomerOrders([]);
          setCustomerQuotations([]);
          setCustomerReservations([]);
        }
      } catch {
        // ignore transient startup check failure
      } finally {
        if (active) {
          setAuthChecking(false);
          setCustomerAuthLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [staffToken, customerToken, loadCustomerWorkspaceData]);

  const loadFactoryData = useCallback(async (token: string | null) => {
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
    if (portal === 'staff' && staffUser && staffUser.role !== 'setup') {
      void loadFactoryData(staffToken);
    }
  }, [portal, staffToken, staffUser, loadFactoryData]);

  // Sync browser Back/Forward with clean History API URLs AND legacy #hash links (including ?cfg=...)
  useEffect(() => {
    const syncFromLocation = () => {
      const next = parseLocationToRoute(window.location.pathname, window.location.hash);
      const searchCfg = new URLSearchParams(window.location.search).get('cfg');
      const cfgParam = searchCfg || extractCfgParamFromHash(window.location.hash);
      if (cfgParam) {
        const decoded = decodeConfigFromShareParam(cfgParam);
        if (decoded) setConfig(decoded);
      }
      setPortal(next.portal);
      setCustomerPage(next.customerPage);
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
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

  // --- Navigation Helpers (Clean History API Paths) ---
  const pushRouteUrl = (nextPortal: AppPortal, nextPage: CustomerPage) => {
    const nextPath = routeToPath({ portal: nextPortal, customerPage: nextPage });
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== nextPath || window.location.hash !== '')
    ) {
      window.history.pushState(null, '', nextPath);
    }
  };

  const navigateCustomer = (page: CustomerPage) => {
    setPortal('customer');
    setCustomerPage(page);
    setMobileMenuOpen(false);
    if (page !== 'catalogue') setHighlightedCassette(null);
    pushRouteUrl('customer', page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStaffPortal = () => {
    setPortal('staff');
    setMobileMenuOpen(false);
    pushRouteUrl('staff', customerPage);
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

  const handleUpdateCustomization = (patch: Partial<CustomizationSelection>) => {
    setConfig((prev) => {
      const prevMetrics = computeHouseMetrics(prev);
      const merged: CustomizationSelection = {
        ...(prev.customization ?? DEFAULT_CUSTOMIZATION),
        ...patch,
      };
      const clean = sanitizeCustomizationForModel(merged, prev.presetId, prevMetrics.footprintSqFt);
      return {
        ...prev,
        customization: clean,
      };
    });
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
    const presetName = HOUSE_PRESETS[config.presetId].name;
    const specLabel = config.specSystem === 'locked-timber' ? '50×90 Locked' : '50×98 Live';
    const summaryTitle = isBag
      ? `Cassette Yard Order (${bagTotalPieces} pcs)`
      : config.presetId === 'one-piece'
        ? `${presetName} · 1 Standalone Cassette (${specLabel})`
        : `${presetName} · ${metrics.baysX}×${metrics.baysZ} Bays (${specLabel})`;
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
      config: isBag ? undefined : (config as unknown as Record<string, unknown>),
      cassetteQuantities: isBag ? pieceBag : undefined,
      siteAttachments: payload.siteAttachments,
    });

    setLastOrderRef({ id: orderId, email: payload.email });
    if (isBag) handleClearBag();
    if (customerUser) {
      void loadCustomerWorkspaceData(customerToken);
    }
    return orderId;
  };

  // --- Customer Account & Saved Projects Handlers ---
  const handleCustomerLogin = async (payload: { email: string; password: string }) => {
    const res = await api.customerLogin(payload);
    setCustomerToken(res.token);
    setCustomerUser(res.user);
    await loadCustomerWorkspaceData(res.token);
  };

  const handleCustomerRegister = async (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => {
    const res = await api.customerRegister(payload);
    setCustomerToken(res.token);
    setCustomerUser(res.user);
    await loadCustomerWorkspaceData(res.token);
  };

  const handleCustomerLogout = async () => {
    try {
      await api.customerLogout(customerToken);
    } catch {
      // ignore
    }
    setCustomerToken(null);
    setCustomerUser(null);
    setSavedProjects([]);
    setCustomerOrders([]);
    setCustomerQuotations([]);
    setCustomerReservations([]);
    setActiveProjectId(null);
  };

  const handleCreateNamedProject = async (name: string, notes: string) => {
    const res = await api.createProject(customerToken, { name, config, notes });
    if (res.project) {
      setActiveProjectId(res.project.id);
    }
    await loadCustomerWorkspaceData(customerToken);
  };

  const handleSaveStudioProject = async (overrideName?: string) => {
    const existing = activeProjectId
      ? savedProjects.find((p) => p.id === activeProjectId)
      : null;
    if (existing && !overrideName) {
      await api.updateProject(customerToken, existing.id, { config });
    } else {
      const defaultName =
        overrideName ||
        `${HOUSE_PRESETS[config.presetId].name} (${new Date().toLocaleDateString()})`;
      const res = await api.createProject(customerToken, { name: defaultName, config });
      if (res.project) setActiveProjectId(res.project.id);
    }
    await loadCustomerWorkspaceData(customerToken);
  };

  const handleOpenProjectInStudio = (project: SavedProject) => {
    setConfigRaw(project.config);
    setActiveProjectId(project.id);
    setSelectedBayLabel(`Loaded saved project "${project.name}" (v${project.version})`);
    navigateCustomer('builder');
  };

  const handleDuplicateProject = async (projectId: string) => {
    await api.duplicateProject(customerToken, projectId);
    await loadCustomerWorkspaceData(customerToken);
  };

  const handleDeleteProject = async (projectId: string) => {
    await api.deleteProject(customerToken, projectId);
    if (activeProjectId === projectId) setActiveProjectId(null);
    await loadCustomerWorkspaceData(customerToken);
  };

  const handleRequestQuoteForProject = (project: SavedProject) => {
    setConfigRaw(project.config);
    setActiveProjectId(project.id);
    setDrawerMode('house');
    setDrawerActionTab('quote');
    setDrawerOpen(true);
  };

  const handleOpenHouseCommercialDrawer = (tab: 'quote' | 'reserve' | 'order' = 'quote', presetId?: PresetId) => {
    if (presetId) {
      handleSelectPreset(presetId);
    }
    setDrawerMode('house');
    setDrawerActionTab(tab);
    setDrawerOpen(true);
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
    void loadFactoryData(token);
  };

  const handleSaveSiteSettings = async (next: Partial<SiteSettings>) => {
    if (!staffUser) return;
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
    setPortal('customer');
  };

  const withStaffToken = async (fn: (token: string | null) => Promise<FactoryApiPayload>) => {
    if (!staffUser) return;
    const next = await fn(staffToken);
    setFactoryState(next);
  };

  const handleStaffSendMessage = async (orderId: string, body: string) => {
    if (!staffUser) return;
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
    if (!staffUser) return;
    const next = await api.createStaffMember(staffToken, payload);
    setFactoryState(next);
  };

  const handleDeleteStaffMember = async (id: number) => {
    if (!staffUser) return;
    const next = await api.deleteStaffMember(staffToken, id);
    setFactoryState(next);
  };

  const handleRestoreBackup = async (backup: DatabaseBackupSnapshot) => {
    const res = await api.restoreBackup(staffToken, backup);
    if (res.factory) {
      setFactoryState(res.factory);
    }
    return { restoredCounts: res.restoredCounts };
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
    if (!staffUser || staffUser.role === 'setup') {
      return (
        <Suspense fallback={<WorkspaceSuspenseFallback label="Loading staff authentication portal..." />}>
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
        </Suspense>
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
            <Suspense fallback={<WorkspaceSuspenseFallback label="Loading Mill Operations Console..." />}>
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
              onFetchAuditLogs={async () => (await api.getAuditLogs(staffToken)).logs}
              onFetchSystemHealth={() => api.getSystemHealth(staffToken)}
              onDownloadBackup={() => api.downloadBackup(staffToken)}
              onRestoreBackup={handleRestoreBackup}
              onFetchStaffQuotations={async () => (await api.listStaffQuotations(staffToken)).quotations}
              onUpdateStaffQuotation={async (id, patch) =>
                (await api.updateStaffQuotation(staffToken, id, patch)).quotation
              }
              onFetchStaffReservations={async () =>
                (await api.listStaffReservations(staffToken)).reservations
              }
              onUpdateStaffReservation={async (id, status) =>
                (await api.updateStaffReservation(staffToken, id, { status })).reservation
              }
              onFetchStaffQcRecords={async (orderId) =>
                (await api.listStaffQcRecords(staffToken, orderId)).records
              }
              onCreateStaffQcRecord={async (payload) =>
                (await api.createStaffQcRecord(staffToken, payload)).record
              }
            />
            </Suspense>
          ) : null}
        </main>
      </div>
    );
  }

  // ==================== PUBLIC CUSTOMER STOREFRONT (GOOGLE CARBON — ZERO BLUE, SOFT EXPRESSIVE RADII) ====================
  const activePageMeta = ALL_PAGE_META[customerPage];

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#131314] flex flex-col">
      {/* Seamless Full-Width Obsidian Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#0E0F10] border-b border-white/[0.08] text-[#F2F3F1]">
        <div className="mx-auto max-w-[1440px] h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-5">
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
              <span>{customerPage === 'builder' ? 'Request' : 'Reality Studio'}</span>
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

      {/* Active Customer Page with Subtle Settle Transition & Route-Level Suspense */}
      <main key={customerPage} className="flex-1 animate-page-enter">
        <Suspense fallback={<WorkspaceSuspenseFallback label={`Loading ${activePageMeta.label}...`} />}>
        {customerPage === 'overview' && (
          <MonographHome
            activeSpecSystem={config.specSystem}
            siteSettings={effectiveSiteSettings}
            onOpenBuilder={(presetId) => {
              if (presetId) handleSelectPreset(presetId);
              navigateCustomer('builder');
            }}
            onRequestQuote={(presetId) => handleOpenHouseCommercialDrawer('quote', presetId)}
            onOpenCatalogue={(code) => {
              if (code) setHighlightedCassette(code);
              navigateCustomer('catalogue');
            }}
            onOpenLibrary={() => navigateCustomer('library')}
            onOpenTrack={() => navigateCustomer('track')}
            onOpenStaffPortal={openStaffPortal}
          />
        )}

        {customerPage === 'dashboard' && (
          <CustomerDashboardWorkspace
            customerUser={customerUser}
            customerAuthLoading={customerAuthLoading}
            projects={savedProjects}
            orders={customerOrders}
            quotations={customerQuotations}
            reservations={customerReservations}
            projectsLoading={projectsLoading}
            activeProjectId={activeProjectId}
            currentConfig={config}
            currentMetrics={metrics}
            siteSettings={effectiveSiteSettings}
            onLogin={handleCustomerLogin}
            onRegister={handleCustomerRegister}
            onLogout={handleCustomerLogout}
            onRefresh={() => loadCustomerWorkspaceData(customerToken)}
            onSaveCurrentAsProject={handleCreateNamedProject}
            onOpenProjectInStudio={handleOpenProjectInStudio}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onRequestQuoteForProject={handleRequestQuoteForProject}
            onOpenPresetInStudio={(presetId) => {
              handleSelectPreset(presetId);
              setActiveProjectId(null);
              navigateCustomer('builder');
            }}
            onOpenQuotationInStudio={(quotation) => {
              if (quotation.config) {
                setConfig({ ...quotation.config, ...syncAllCassetteArrays(quotation.config) });
                setActiveProjectId(null);
                setSelectedBayLabel(`Loaded ${quotation.id} · ${quotation.modelName}`);
              } else if (quotation.presetId in HOUSE_PRESETS) {
                handleSelectPreset(quotation.presetId as PresetId);
              }
              navigateCustomer('builder');
            }}
            onTrackOrder={(orderId, email) => {
              setLastOrderRef({ id: orderId, email });
              navigateCustomer('track');
            }}
            onOpenCatalogue={() => navigateCustomer('catalogue')}
            onOpenStaffPortal={openStaffPortal}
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
            onUpdateCustomization={handleUpdateCustomization}
            onRequestBuild={(tab = 'order') => handleOpenHouseCommercialDrawer(tab)}
            isStaff={Boolean(staffUser && staffUser.role !== 'setup')}
            siteSettings={effectiveSiteSettings}
            canUndo={configHistory.past.length > 0}
            canRedo={configHistory.future.length > 0}
            onUndo={handleUndoConfig}
            onRedo={handleRedoConfig}
            customerSignedIn={Boolean(customerUser)}
            activeProjectName={
              savedProjects.find((p) => p.id === activeProjectId)?.name ?? null
            }
            onSaveProject={handleSaveStudioProject}
            onOpenDashboard={() => navigateCustomer('dashboard')}
          />
        )}

        {customerPage === 'library' && (
          <BooksAndFounderWorkspace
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
        </Suspense>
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
                  Reality Street View &amp; Site Configurator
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
                Kingston Mill
              </p>
              <div className="flex flex-col items-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={openStaffPortal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#282A2C] text-[#F2F3F1] hover:bg-[#383A3D] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
                  Staff Portal
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] bg-[#1E1F20] rounded-b-[32px] py-4 px-6 sm:px-10">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#C4C7C5]">
              <CurrencySelector
                value={displayCurrency}
                onChange={handleSelectCurrency}
                onRefreshRates={handleRefreshFxRates}
                variant="dark-bar"
                direction="up"
              />
              <span className="font-mono tabular-nums text-white">
                {formatMoney(metrics.grandTotalJmd, effectiveSiteSettings)}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Quick Jump Command Palette (⌘K) */}
      {quickJumpOpen && (
        <Suspense fallback={null}>
          <QuickJumpPalette
            isOpen={quickJumpOpen}
            needsFirstRunSetup={needsFirstRunSetup}
            brandName={siteSettings.brandName}
            onClose={() => setQuickJumpOpen(false)}
            onSelectAction={handleQuickJumpAction}
          />
        </Suspense>
      )}

      {/* Request-Only Requisition, Formal Quote & Slot Reservation Drawer */}
      {drawerOpen && (
        <Suspense fallback={null}>
          <RequestDrawer
            isOpen={drawerOpen}
            mode={drawerMode}
            initialActionTab={drawerActionTab}
            config={config}
            metrics={metrics}
            pieceBag={pieceBag}
            selectedParcel={selectedParcel}
            siteSettings={effectiveSiteSettings}
            customerUser={customerUser}
            onClose={() => setDrawerOpen(false)}
            onSubmitOrder={handleSubmitOrder}
            onCommercialRecordCreated={() => {
              if (customerUser) {
                void loadCustomerWorkspaceData(customerToken);
              }
            }}
            onTrackOrder={(orderId, email) => {
              setLastOrderRef({ id: orderId, email });
              setDrawerOpen(false);
              navigateCustomer('track');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
