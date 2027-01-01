import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Camera,
  Check,
  Compass,
  Download,
  Factory,
  FileText,
  Link2,
  MapPin,
  Minus,
  Mountain,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  Ruler,
  Save,
  Sun,
  Undo2,
} from 'lucide-react';
import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  cycleWallBay,
  evaluateHillsideSite,
  FLOOR_BAY_CYCLE,
  FLOOR_VARIANT_META,
  FloorBayType,
  FloorType,
  generateFloorplanDxf,
  getInteriorPartitionSegments,
  HOUSE_PRESETS,
  HouseMetrics,
  INTERIOR_LAYOUT_OPTIONS,
  InteriorPartitionLayout,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  PIECE_CATALOGUE,
  PresetId,
  ROOF_BAY_CYCLE,
  ROOF_VARIANT_META,
  RoofBayType,
  SitePlacementMode,
  SpecSystemId,
  SunPresetId,
  UPPER_BAY_CYCLE,
  UPPER_VARIANT_META,
  UpperBayType,
  validateBayResize,
  validateBaySwap,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';
import {
  CassetteSlotKind,
  getInvariantCassetteDims,
} from '../lib/cassetteSwaps';
import {
  buildShareableConfigUrl,
  PARCEL_PRESETS,
  ParcelPreset,
} from '../lib/configShare';
import { downloadArchitecturalPdfProposal } from '../lib/pdfProposal';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { computeEnvelopePerformance } from '../lib/architecturalAnalytics';
import {
  computeStructuralCalcs,
  StructuralDesignInputs,
} from '../lib/structuralEngineering';
import {
  CustomizationSelection,
  DEFAULT_CUSTOMIZATION,
  EXTERIOR_FINISH_OPTIONS,
  INTERIOR_FLOOR_FINISH_OPTIONS,
  INTERIOR_WALL_FINISH_OPTIONS,
  isUpgradeEligibleForModel,
  ROOF_FINISH_OPTIONS,
  sanitizeCustomizationForModel,
  UPGRADE_OPTIONS,
  UpgradeOptionId,
} from '../lib/customizationCatalog';
import { HOUSE_MEDIA, VERIFIED_SCHEMATICS } from '../lib/mediaAssets';
import { findStreetViewNode, getStreetViewTour } from '../lib/streetViewGraph';
import { HillsideSiteFitChecker } from './HillsideSiteFitChecker';
import { InteractiveCadViewer } from './InteractiveCadViewer';
import { InteractivePlanMinimap } from './InteractivePlanMinimap';
import { PaymentFinancingEstimator } from './PaymentFinancingEstimator';
import { RealityViewport360 } from './RealityViewport360';
import { StructuralEngineeringPanel } from './StructuralEngineeringPanel';

interface HouseBuilderWorkspaceProps {
  config: ConfigState;
  metrics: HouseMetrics;
  selectedBayLabel: string | null;
  selectedParcel: ParcelPreset;
  onSelectParcel: (parcel: ParcelPreset) => void;
  onSelectPreset: (presetId: PresetId) => void;
  onSelectSpecSystem: (spec: SpecSystemId) => void;
  onSelectInteriorLayout: (layout: InteriorPartitionLayout) => void;
  onResizeBays: (deltaX: number, deltaZ: number) => void;
  onCycleFloor: () => void;
  onToggleUpper: () => void;
  onToggleRoof: () => void;
  onClickBay: (side: WallSide, index: number) => void;
  onSetBayType: (side: WallSide, index: number, type: WallBayType) => void;
  onClickUpperBay: (side: WallSide, index: number) => void;
  onSetUpperBay: (side: WallSide, index: number, type: UpperBayType) => void;
  onClickRoofBay: (index: number) => void;
  onSetRoofBay: (index: number, type: RoofBayType) => void;
  onClickFloorBay: (index: number) => void;
  onSetFloorBay: (index: number, type: FloorBayType) => void;
  onToggleAllowance: (key: keyof ConfigState['allowances']) => void;
  onUpdateCustomization?: (patch: Partial<CustomizationSelection>) => void;
  onRequestBuild: (tab?: 'quote' | 'reserve' | 'order') => void;
  onSendToFactory?: () => void;
  isStaff?: boolean;
  siteSettings: SiteSettings;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  customerSignedIn?: boolean;
  activeProjectName?: string | null;
  onSaveProject?: (name?: string) => Promise<void>;
  onOpenDashboard?: () => void;
}

const SUN_OPTIONS: { id: SunPresetId; label: string }[] = [
  { id: 'morning', label: 'Morning 08:30' },
  { id: 'midday', label: 'Midday 12:30' },
  { id: 'golden', label: 'Golden 17:15' },
  { id: 'dusk', label: 'Blue Hour 18:45' },
];

const FLOOR_LABELS: Record<FloorType, string> = {
  'block-curb': 'Block Curb + Gravel',
  slab: 'Concrete Slab',
  'ply-cassettes': 'Ply Cassettes + Piers',
};

const QUICK_WALL_TYPES: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];

const SITE_CONTEXT_MEDIA: Record<
  SitePlacementMode,
  {
    src: string;
    alt: string;
    title: string;
    note: string;
  }
> = {
  hillside: {
    src: HOUSE_MEDIA.construction.src,
    alt: HOUSE_MEDIA.construction.alt,
    title: 'Hillside Pier & Block Curb Assembly',
    note: '2-person hand-carry ridge erection on stepped piers or poured concrete slab without heavy crane access.',
  },
  deck: {
    src: HOUSE_MEDIA.deckRepurpose.src,
    alt: HOUSE_MEDIA.deckRepurpose.alt,
    title: 'Terrace & Cantilevered Deck Configuration',
    note: '50-inch timber floor cassettes bolt down onto pier beams for hillside viewing decks and veranda extensions.',
  },
  fence: {
    src: HOUSE_MEDIA.fenceRepurpose.src,
    alt: HOUSE_MEDIA.fenceRepurpose.alt,
    title: 'Boundary Screen & Wind-Break Repurpose',
    note: 'Louvered and solid 50×90 cassettes unbolt cleanly to form perimeter privacy screens or sheltered courtyards.',
  },
};

export function HouseBuilderWorkspace({
  config,
  metrics,
  selectedBayLabel,
  selectedParcel,
  onSelectParcel,
  onSelectPreset,
  onSelectSpecSystem,
  onSelectInteriorLayout,
  onResizeBays,
  onCycleFloor,
  onToggleUpper,
  onToggleRoof,
  onClickBay,
  onSetBayType,
  onClickUpperBay,
  onSetUpperBay,
  onClickRoofBay,
  onSetRoofBay,
  onClickFloorBay,
  onSetFloorBay,
  onToggleAllowance,
  onUpdateCustomization,
  onRequestBuild,
  onSendToFactory,
  isStaff = false,
  siteSettings,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  customerSignedIn = false,
  activeProjectName = null,
  onSaveProject,
  onOpenDashboard,
}: HouseBuilderWorkspaceProps) {
  const [builderSubMode, setBuilderSubMode] = useState<'streetview' | 'blueprints' | 'site'>('streetview');
  const [cadRenderMode, setCadRenderMode] = useState<'interactive' | 'sheets'>('interactive');
  const [siteViewMode, setSiteViewMode] = useState<'checker' | 'photo'>('checker');
  const [activeBlueprintSheet, setActiveBlueprintSheet] = useState<'front' | 'side' | 'plan'>('front');
  const [inspectorStep, setInspectorStep] = useState<'baseline' | 'envelope' | 'finishes' | 'takeoff' | 'export'>('baseline');
  const [bayFamilyTab, setBayFamilyTab] = useState<CassetteSlotKind>('lower');
  const inspectorScrollRef = useRef<HTMLDivElement | null>(null);
  const [showPaymentEstimator, setShowPaymentEstimator] = useState<boolean>(false);
  const paymentAnchorRef = useRef<HTMLDivElement | null>(null);

  const streetViewNodes = useMemo(
    () => getStreetViewTour(config.presetId, config.walls.front[0]),
    [config.presetId, config.walls.front],
  );
  const defaultNodeId = streetViewNodes[0]?.id ?? 'south-overview';
  const [activeNodeId, setActiveNodeId] = useState<string>(defaultNodeId);
  const activeStreetNode = useMemo(
    () => findStreetViewNode(streetViewNodes, activeNodeId),
    [streetViewNodes, activeNodeId],
  );

  useEffect(() => {
    if (!streetViewNodes.some((n) => n.id === activeNodeId)) {
      setActiveNodeId(defaultNodeId);
    }
  }, [streetViewNodes, activeNodeId, defaultNodeId]);

  useEffect(() => {
    if (inspectorScrollRef.current) {
      inspectorScrollRef.current.scrollTop = 0;
    }
  }, [inspectorStep]);

  const [activeSide, setActiveSide] = useState<WallSide>('front');
  const [sunPreset, setSunPreset] = useState<SunPresetId>('morning');
  const [placementMode, setPlacementMode] = useState<SitePlacementMode>('hillside');
  const [hillsidePitchDeg, setHillsidePitchDeg] = useState<number>(selectedParcel.defaultPitchDeg);
  const [factoryNotice, setFactoryNotice] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [projectSaving, setProjectSaving] = useState<boolean>(false);
  const [projectSavedFeedback, setProjectSavedFeedback] = useState<string | null>(null);
  const [inspectorCollapsed, setInspectorCollapsed] = useState<boolean>(false);
  const [showPeCalcs, setShowPeCalcs] = useState<boolean>(false);
  const [peInputs, setPeInputs] = useState<StructuralDesignInputs>({
    windSpeedMph: 155,
    exposure: 'C',
    soilBearingPsf: 2000,
    seismicSds: 0.85,
    slopePitchDeg: selectedParcel.defaultPitchDeg,
    enclosureClass: 'enclosed',
  });
  const pePanelAnchorRef = useRef<HTMLDivElement | null>(null);
  const [ruleAlert, setRuleAlert] = useState<{ allowed: boolean; message: string } | null>(null);

  // Figma-style `]` rail toggle + Cmd/Ctrl+Z Undo & Redo shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === ']') {
        setInspectorCollapsed((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo?.();
        } else {
          onUndo?.();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo]);

  const handleGuardedResize = (deltaX: number, deltaZ: number) => {
    const check = validateBayResize(config.walls, deltaX, deltaZ);
    setRuleAlert({ allowed: check.allowed, message: check.message });
    if (check.allowed) {
      onResizeBays(deltaX, deltaZ);
    }
  };

  const handleGuardedSetBay = (side: WallSide, index: number, nextType: WallBayType) => {
    const check = validateBaySwap(config.walls, side, index, nextType);
    setRuleAlert({ allowed: check.allowed, message: check.message });
    if (check.allowed) {
      onSetBayType(side, index, nextType);
    }
  };

  const handleGuardedClickBay = (side: WallSide, index: number) => {
    const current = config.walls[side]?.[index];
    if (!current) return;
    let next = cycleWallBay(current);
    const check = validateBaySwap(config.walls, side, index, next);
    if (!check.allowed) {
      setRuleAlert({ allowed: false, message: check.message });
      return;
    }
    setRuleAlert({ allowed: true, message: check.message });
    onClickBay(side, index);
  };

  const siteCheck = evaluateHillsideSite(
    hillsidePitchDeg,
    config.floorType,
    metrics.baysX,
    metrics.baysZ,
  );
  const envelopePerf = computeEnvelopePerformance(config, metrics);
  const peReport = computeStructuralCalcs(config, metrics, {
    ...peInputs,
    slopePitchDeg: hillsidePitchDeg,
  });

  const activePreset = HOUSE_PRESETS[config.presetId];
  const isOnePiece = config.presetId === 'one-piece';
  const isFrontOnly = !isOnePiece && config.walls.right.length === 0;
  const availableSides: WallSide[] =
    !isOnePiece && config.walls.right.length > 0 ? ['front', 'right', 'rear', 'left'] : ['front'];
  const currentSideBays = config.walls[activeSide] ?? config.walls.front;
  const normalizedUpperWalls = normalizeUpperWalls(config.walls, config.upperWalls);
  const currentSideUppers = normalizedUpperWalls[activeSide] ?? normalizedUpperWalls.front;
  const currentRoofBays = normalizeRoofBays(config.walls.front.length, config.roofBays);
  const currentFloorBays = normalizeFloorBays(config.walls.front.length, config.floorBays);
  const activeFamilyDims = getInvariantCassetteDims(bayFamilyTab, config.specSystem);

  const handleExportDxf = () => {
    const dxf = generateFloorplanDxf(config, metrics);
    const blob = new Blob([dxf], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteSettings.orderPrefix.toLowerCase()}-${config.presetId}-${isOnePiece ? '1pc' : `${metrics.baysX}x${metrics.baysZ}`}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCustomization = useMemo(
    () =>
      sanitizeCustomizationForModel(
        config.customization ?? DEFAULT_CUSTOMIZATION,
        config.presetId,
        metrics.footprintSqFt,
      ),
    [config.customization, config.presetId, metrics.footprintSqFt],
  );

  const handleToggleUpgrade = (id: UpgradeOptionId) => {
    if (!onUpdateCustomization) return;
    const exists = activeCustomization.upgrades.includes(id);
    const nextUpgrades = exists
      ? activeCustomization.upgrades.filter((u) => u !== id)
      : [...activeCustomization.upgrades, id];
    onUpdateCustomization({ upgrades: nextUpgrades });
  };

  const handleDownloadPdf = async () => {
    await downloadArchitecturalPdfProposal({
      config,
      metrics,
      siteSettings,
      hillsidePitchDeg,
      selectedParcel,
    });
    setFactoryNotice(
      `Downloaded branded 3-page PDF proposal (${activePreset.name} · ${formatMoney(metrics.grandTotalJmd, siteSettings)}).`,
    );
  };

  const handleDownloadActivePhoto = () => {
    const a = document.createElement('a');
    a.href = activeStreetNode.src;
    a.download = `${siteSettings.orderPrefix.toLowerCase()}-${config.presetId}-${activeStreetNode.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setFactoryNotice(
      `Downloaded full-resolution photograph (${activePreset.name} · ${activeStreetNode.title}).`,
    );
  };

  const handleCopyShareLink = async () => {
    const url = buildShareableConfigUrl(config, window.location.href);
    window.history.replaceState(null, '', url.slice(url.indexOf('#')));
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard fallback: URL hash is already updated in browser address bar
    }
    setShareCopied(true);
    setFactoryNotice('Shareable Reality Studio link copied — anyone opening it loads your exact bay & partition layout.');
    window.setTimeout(() => setShareCopied(false), 2600);
  };

  const handleSelectParcelPreset = (parcel: ParcelPreset) => {
    onSelectParcel(parcel);
    setHillsidePitchDeg(parcel.defaultPitchDeg);
  };

  const handlePushToFactory = () => {
    if (!onSendToFactory) return;
    onSendToFactory();
    setFactoryNotice(
      `Work order queued in ${siteSettings.millName} (${metrics.totalCassettes} cassettes · ${formatMoney(metrics.grandTotalJmd, siteSettings)}).`,
    );
  };

  const interiorSegments = getInteriorPartitionSegments(
    config.interiorLayout,
    metrics.baysX,
    metrics.baysZ,
  );

  // Reset Street View viewpoint cleanly when switching architectural presets
  useEffect(() => {
    const nextTour = getStreetViewTour(config.presetId, config.walls.front[0]);
    setActiveNodeId(nextTour[0]?.id ?? 'south-overview');
    if (config.presetId === 'one-piece') {
      if (builderSubMode === 'site') {
        setBuilderSubMode('streetview');
      }
      setBayFamilyTab('lower');
      setActiveSide('front');
      setShowPeCalcs(false);
    }
  }, [config.presetId]);

  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8 py-3 space-y-3">
      {/* Sleek Single-Row Studio Command Header */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E3E5E2] shadow-[0_2px_14px_-6px_rgba(19,19,20,0.06)] px-4 sm:px-5 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-base sm:text-lg font-semibold text-[#131314] leading-tight tracking-tight whitespace-nowrap">
              Reality Street View
            </h1>
            <span className="hidden md:inline text-[#D6D9D5]">|</span>
            <p className="hidden md:inline font-mono text-[11px] text-[#5F6368] tabular-nums truncate">
              {isOnePiece
                ? `Module 1×0 · 50 × ${config.specSystem === 'locked-timber' ? 90 : 98} in`
                : `${activePreset.name} · ${metrics.baysX}×${metrics.baysZ} Bays · ${metrics.frontSpanFt} ft`}
            </p>
          </div>

          {/* Primary Photographic / CAD / Site Switcher + PE Calcs + History */}
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div
              className="flex items-center p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2] max-w-full overflow-x-auto"
              role="tablist"
              aria-label="Studio workspace view"
            >
              <button
                type="button"
                role="tab"
                data-testid="tab-streetview"
                aria-selected={builderSubMode === 'streetview'}
                onClick={() => setBuilderSubMode('streetview')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  builderSubMode === 'streetview'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Street View
              </button>
              <button
                type="button"
                role="tab"
                data-testid="tab-blueprints"
                aria-selected={builderSubMode === 'blueprints'}
                onClick={() => setBuilderSubMode('blueprints')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  builderSubMode === 'blueprints'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sm:hidden">CAD</span>
                <span className="hidden sm:inline">Blueprints (CAD)</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="tab-site"
                aria-selected={builderSubMode === 'site'}
                disabled={isOnePiece}
                title={
                  isOnePiece
                    ? 'Standalone Module 1×0 cassette has no building foundation or site footprint'
                    : 'Inspect foundation piers, deck, fence, and hillside pitch'
                }
                onClick={() => {
                  setBuilderSubMode('site');
                  setInspectorStep('export');
                }}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
                  builderSubMode === 'site'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Mountain className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sm:hidden">Site</span>
                <span className="hidden sm:inline">Site &amp; Foundation</span>
              </button>
            </div>

            {!isOnePiece && !isFrontOnly && (
              <button
                type="button"
                data-testid="toggle-pe-calcs"
                onClick={() => {
                  setShowPeCalcs((prev) => {
                    const next = !prev;
                    if (next) {
                      window.setTimeout(() => {
                        pePanelAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 60);
                    }
                    return next;
                  });
                }}
                aria-pressed={showPeCalcs}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  showPeCalcs
                    ? 'bg-[#1F6E43] text-white border-[#1F6E43]'
                    : 'bg-[#FFFFFF] text-[#131314] border-[#D6D9D5] hover:bg-[#EFF1EE]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Engineering</span>
              </button>
            )}

            <button
              type="button"
              data-testid="toggle-payment-estimator"
              onClick={() => {
                setShowPaymentEstimator((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => {
                      paymentAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 60);
                  }
                  return next;
                });
              }}
              aria-pressed={showPaymentEstimator}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                showPaymentEstimator
                  ? 'bg-[#8F5B30] text-white border-[#8F5B30]'
                  : 'bg-[#FFFFFF] text-[#131314] border-[#D6D9D5] hover:bg-[#EFF1EE]'
              }`}
            >
              <span>Financing</span>
            </button>

            <div
              className="inline-flex items-center p-0.5 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]"
              role="group"
              aria-label="Swap history"
            >
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo cassette change (⌘Z)"
                aria-label="Undo cassette change"
                data-testid="studio-undo"
                className="p-1.5 rounded-full text-[#131314] hover:bg-[#FFFFFF] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo cassette change (⌘⇧Z)"
                aria-label="Redo cassette change"
                data-testid="studio-redo"
                className="p-1.5 rounded-full text-[#131314] hover:bg-[#FFFFFF] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                shareCopied
                  ? 'bg-[#E7F4EC] text-[#1F6E43] border-[#1F6E43]/40'
                  : 'bg-[#FFFFFF] text-[#131314] border-[#E3E5E2] hover:bg-[#EFF1EE]'
              }`}
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Link Copied
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Share Link
                </>
              )}
            </button>

            {(onSaveProject || onOpenDashboard) && (
              <button
                type="button"
                data-testid="studio-save-project-btn"
                disabled={projectSaving}
                onClick={async () => {
                  if (!customerSignedIn) {
                    onOpenDashboard?.();
                    return;
                  }
                  if (!onSaveProject) return;
                  setProjectSaving(true);
                  try {
                    await onSaveProject();
                    setProjectSavedFeedback(activeProjectName ? `Updated "${activeProjectName}"` : 'Saved to My Projects');
                    window.setTimeout(() => setProjectSavedFeedback(null), 2600);
                  } catch {
                    setProjectSavedFeedback('Save failed — check Dashboard');
                    window.setTimeout(() => setProjectSavedFeedback(null), 2600);
                  } finally {
                    setProjectSaving(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  projectSavedFeedback
                    ? 'bg-[#E7F4EC] text-[#1F6E43] border-[#1F6E43]/40'
                    : 'bg-[#131314] text-[#F2F3F1] border-[#131314] hover:bg-[#282A2C]'
                }`}
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {projectSaving
                    ? 'Saving...'
                    : projectSavedFeedback
                      ? projectSavedFeedback
                      : customerSignedIn
                        ? activeProjectName
                          ? `Save (${activeProjectName.slice(0, 14)})`
                          : 'Save Project'
                        : 'Sign In to Save'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setInspectorCollapsed((prev) => !prev)}
              aria-pressed={inspectorCollapsed}
              title="Toggle right inspector rail (])"
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] border border-[#E3E5E2] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
            >
              {inspectorCollapsed ? (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  Show Inspector
                </>
              ) : (
                <>
                  <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
                  Hide Rail
                </>
              )}
            </button>
          </div>
        </div>

        {/* Compact Inline House Size Strip */}
        <div
          data-testid="house-size-strip"
          className="pt-2 border-t border-[#E3E5E2]/80 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="House size and Street View model switcher"
        >
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368] shrink-0 mr-1">
            Model
          </span>
          {(['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'] as PresetId[]).map((pid) => {
            const p = HOUSE_PRESETS[pid];
            const active = config.presetId === pid;
            const pieceCount = computeHouseMetrics(
              createInitialConfig(pid, config.specSystem),
            ).totalCassettes;
            return (
              <button
                key={pid}
                type="button"
                data-testid={`size-pill-${pid}`}
                onClick={() => onSelectPreset(pid)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                    : 'bg-[#EFF1EE] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/35'
                }`}
              >
                <span className="text-[11px] font-semibold">{p.name}</span>
                <span className={`font-mono text-[10px] tabular-nums ${active ? 'text-[#C4C7C5]' : 'text-[#5F6368]'}`}>
                  {pieceCount === 1 ? '1 pc' : `${pieceCount} pcs`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {ruleAlert && !ruleAlert.allowed && (
        <div
          role="status"
          className="px-5 py-3 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2 border bg-[#FCECEC] border-[#B3261E]/30 text-[#B3261E]"
        >
          <span className="inline-flex items-center gap-2 font-mono text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{ruleAlert.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setRuleAlert(null)}
            className="underline cursor-pointer text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {factoryNotice && (
        <div
          role="status"
          className="bg-[#F6EFE8] border border-[#8F5B30]/35 text-[#6F4320] rounded-2xl px-5 py-3 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <span>{factoryNotice}</span>
          <button
            type="button"
            onClick={() => setFactoryNotice(null)}
            className="underline cursor-pointer font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split-Screen Photographic Street View + Configurator Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 or Full 12 Cols: Photographic Street View / Blueprints / Site Context + Filmstrip & Telemetry */}
        <div
          className={`${
            inspectorCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'
          } flex flex-col overflow-hidden rounded-[28px] border border-[#E3E5E2] bg-[#FFFFFF] shadow-[0_8px_28px_-12px_rgba(19,19,20,0.08)] transition-all`}
        >
          {builderSubMode === 'streetview' && (
            <div className="aspect-[16/10] sm:aspect-auto sm:h-[540px] lg:h-[590px] xl:h-[620px] w-full relative bg-[#0E0F10]">
              <RealityViewport360
                config={config}
                sunPreset={sunPreset}
                activeNodeId={activeNodeId}
                onSelectNode={(nextId) => {
                  setActiveNodeId(nextId);
                  if (nextId === 'blue-hour') {
                    setSunPreset('dusk');
                  } else if (sunPreset === 'dusk') {
                    setSunPreset('morning');
                  }
                }}
                onSyncSunPreset={setSunPreset}
                onClickBay={handleGuardedClickBay}
                onSetBayType={handleGuardedSetBay}
                onClickUpperBay={onClickUpperBay}
                onSetUpperBay={onSetUpperBay}
                onClickRoofBay={onClickRoofBay}
                onSetRoofBay={onSetRoofBay}
                onClickFloorBay={onClickFloorBay}
                onSetFloorBay={onSetFloorBay}
                onToggleUpper={onToggleUpper}
                onToggleRoof={onToggleRoof}
                summaryLabel={`${metrics.totalCassettes} pcs · ${formatMoney(metrics.grandTotalJmd, siteSettings)}`}
                selectedBayLabel={selectedBayLabel}
              />
            </div>
          )}

          {builderSubMode === 'blueprints' && (() => {
            const sheets = VERIFIED_SCHEMATICS[config.presetId];
            const activeSheet = sheets[activeBlueprintSheet];
            return (
              <div
                data-testid="blueprints-cad-viewer"
                className="w-full min-h-[460px] bg-[#F7F8F7] flex flex-col justify-between"
              >
                <div className="px-4 sm:px-5 py-3 border-b border-[#E3E5E2] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                    <button
                      type="button"
                      data-testid="cad-mode-interactive"
                      onClick={() => setCadRenderMode('interactive')}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                        cadRenderMode === 'interactive'
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      Interactive CAD (Live)
                    </button>
                    <button
                      type="button"
                      data-testid="cad-mode-sheets"
                      onClick={() => setCadRenderMode('sheets')}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                        cadRenderMode === 'sheets'
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      Orthographic Sheets
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                      {activePreset.name} · {metrics.totalCassettes} pcs
                    </span>
                    <button
                      type="button"
                      onClick={handleExportDxf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      DXF
                    </button>
                  </div>
                </div>

                {cadRenderMode === 'interactive' ? (
                  <div className="p-3 sm:p-4">
                    <InteractiveCadViewer
                      config={config}
                      metrics={metrics}
                      siteSettings={siteSettings}
                      onSetBayType={handleGuardedSetBay}
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex-1 p-4 sm:p-6 flex items-center justify-center overflow-hidden min-h-[360px]">
                      <img
                        src={activeSheet.src}
                        alt={activeSheet.alt}
                        className="max-w-full max-h-[420px] object-contain rounded-xl bg-[#FFFFFF] border border-[#E3E5E2] p-3 shadow-sm"
                      />
                    </div>
                    <div className="px-5 py-3 border-t border-[#E3E5E2] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5" role="tablist" aria-label="Blueprint orthographic sheets">
                        {(
                          [
                            ['front', 'Front Elevation'],
                            ['side', 'Side Elevation'],
                            ['plan', 'Floorplan'],
                          ] as const
                        ).map(([sheetKey, label]) => (
                          <button
                            key={sheetKey}
                            type="button"
                            role="tab"
                            aria-selected={activeBlueprintSheet === sheetKey}
                            data-testid={`blueprint-sheet-${sheetKey}`}
                            onClick={() => setActiveBlueprintSheet(sheetKey)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors border ${
                              activeBlueprintSheet === sheetKey
                                ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                                : 'bg-[#EFF1EE] text-[#5F6368] border-[#E3E5E2] hover:text-[#131314]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <span className="font-mono text-[10px] text-[#5F6368]">
                        {activeSheet.dimensions} · {metrics.totalCassettes} total pcs
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {builderSubMode === 'site' && (() => {
            const sitePhoto = SITE_CONTEXT_MEDIA[placementMode];
            return (
              <div className="w-full bg-[#F7F8F7] flex flex-col">
                <div className="px-4 sm:px-5 py-3 border-b border-[#E3E5E2] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                    <button
                      type="button"
                      data-testid="site-mode-checker"
                      onClick={() => setSiteViewMode('checker')}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                        siteViewMode === 'checker'
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      Parcel Slope &amp; Setback Checker
                    </button>
                    <button
                      type="button"
                      data-testid="site-mode-photo"
                      onClick={() => setSiteViewMode('photo')}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                        siteViewMode === 'photo'
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      Site Context Photography
                    </button>
                  </div>
                  <span className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    {selectedParcel.name} · {hillsidePitchDeg}° · {FLOOR_LABELS[config.floorType]}
                  </span>
                </div>

                {siteViewMode === 'checker' ? (
                  <div className="p-3 sm:p-4">
                    <HillsideSiteFitChecker
                      presetId={config.presetId}
                      metrics={metrics}
                      selectedParcel={selectedParcel}
                      onSelectParcel={handleSelectParcelPreset}
                      onPitchChange={setHillsidePitchDeg}
                    />
                  </div>
                ) : (
                  <div
                    data-testid="site-photo-viewer"
                    className="aspect-[16/10] sm:aspect-auto sm:h-[520px] w-full relative bg-[#0E0F10] overflow-hidden"
                  >
                    <img
                      src={sitePhoto.src}
                      alt={sitePhoto.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-5 pt-12 pb-5 text-white">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="max-w-xl">
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D9A77A] font-semibold">
                            {selectedParcel.name} · {selectedParcel.parish} · {selectedParcel.elevationFt.toLocaleString()} ft elev
                          </p>
                          <h2 className="font-display text-lg sm:text-xl font-semibold text-white mt-0.5">
                            {sitePhoto.title}
                          </h2>
                          <p className="text-xs text-[#E3E5E2] mt-1 leading-relaxed">
                            {sitePhoto.note}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#0E0F10]/85 border border-white/15 backdrop-blur-md px-3.5 py-2 font-mono text-[11px] tabular-nums">
                          <span className="text-[#C4C7C5]">Slope {hillsidePitchDeg}° · </span>
                          <span className={siteCheck.slopeStatus === 'PASS' ? 'text-[#5BB974] font-semibold' : 'text-[#F6ABA6] font-semibold'}>
                            {siteCheck.slopeStatus}
                          </span>
                          <span className="text-[#C4C7C5]"> · {FLOOR_LABELS[config.floorType]}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Bottom Tonal Strip: Street View Viewpoint Filmstrip + Lighting / Site Controls + Envelope Metrics */}
          <div className="border-t border-[#E3E5E2] bg-[#EFF1EE] px-4 sm:px-5 py-3.5 space-y-3">
            {builderSubMode === 'streetview' && (
              <>
                {/* Photographic Multi-Angle Filmstrip */}
                <div>
                  <div
                    data-testid="streetview-filmstrip"
                    className="flex items-stretch gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    role="listbox"
                    aria-label="Photographic Street View angles"
                  >
                    {streetViewNodes.map((node) => {
                      const active = node.id === activeStreetNode.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-testid={`filmstrip-node-${node.id}`}
                          onClick={() => {
                            setActiveNodeId(node.id);
                            if (node.id === 'blue-hour') {
                              setSunPreset('dusk');
                            } else if (sunPreset === 'dusk') {
                              setSunPreset('morning');
                            }
                          }}
                          className={`group shrink-0 w-[112px] sm:w-[126px] rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#131314] ring-2 ring-[#131314]/20 bg-[#131314] text-[#F2F3F1] shadow-sm'
                              : 'border-[#E3E5E2] bg-[#FFFFFF] text-[#131314] hover:border-[#131314]/45'
                          }`}
                        >
                          <div className="relative h-[58px] sm:h-[64px] w-full overflow-hidden bg-[#0E0F10]">
                            <img
                              src={node.src}
                              alt={node.shortLabel}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <span
                              className={`absolute top-1 left-1 rounded px-1.5 py-0.5 font-mono text-[8.5px] font-semibold leading-none ${
                                active
                                  ? 'bg-[#D9A77A] text-[#131314]'
                                  : 'bg-[#0E0F10]/75 text-[#F2F3F1]'
                              }`}
                            >
                              {node.compass}
                            </span>
                          </div>
                          <div className="px-2 py-1.5">
                            <p className="text-[10.5px] font-semibold leading-tight truncate">
                              {node.shortLabel}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Lighting & High-Res Photo Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E3E5E2]">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lighting atmosphere">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5F6368] mr-1">
                      <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                      Lighting
                    </span>
                    {SUN_OPTIONS.map((sun) => (
                      <button
                        key={sun.id}
                        type="button"
                        onClick={() => {
                          setSunPreset(sun.id);
                          const hasBlueHour = streetViewNodes.some((n) => n.id === 'blue-hour');
                          if (sun.id === 'dusk' && hasBlueHour) {
                            setActiveNodeId('blue-hour');
                          } else if (sun.id !== 'dusk' && activeNodeId === 'blue-hour') {
                            setActiveNodeId(defaultNodeId);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                          sunPreset === sun.id
                            ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                            : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:text-[#131314] hover:border-[#131314]/35'
                        }`}
                      >
                        {sun.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadActivePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#FFFFFF] text-[#131314] border border-[#D6D9D5] hover:bg-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    Download Photo
                  </button>
                </div>
              </>
            )}

            {builderSubMode === 'site' && (
              <div
                data-testid="site-foundation-controls"
                className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#131314]"
              >
                <button
                  type="button"
                  onClick={onCycleFloor}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#D6D9D5] hover:bg-[#E4E7E3] font-medium text-xs cursor-pointer"
                >
                  <span className="text-[#5F6368]">Foundation:</span>
                  <span>{FLOOR_LABELS[config.floorType]}</span>
                </button>

                <div className="flex items-center p-0.5 rounded-full border border-[#E3E5E2] bg-[#FFFFFF]">
                  {(['hillside', 'deck', 'fence'] as SitePlacementMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPlacementMode(mode)}
                      className={`px-3 py-1 rounded-full text-xs capitalize cursor-pointer transition-colors ${
                        placementMode === mode
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#131314] ml-auto">
                  <span className="text-[#5F6368]">Slope {hillsidePitchDeg}°</span>
                  <input
                    type="range"
                    aria-label="Site hillside slope pitch"
                    min={0}
                    max={32}
                    value={hillsidePitchDeg}
                    onChange={(e) => setHillsidePitchDeg(Number(e.target.value))}
                    className="w-24 accent-[#131314]"
                  />
                  <span
                    className={`font-semibold ${
                      siteCheck.slopeStatus === 'PASS' ? 'text-[#1F6E43]' : 'text-[#B3261E]'
                    }`}
                  >
                    {siteCheck.slopeStatus}
                  </span>
                </label>
              </div>
            )}

            {/* Live Physics-Derived Envelope Climate & Hillside Logistics Strip */}
            <div className="mt-3 pt-3 border-t border-[#E3E5E2] grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 text-[11px]">
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">Daylight Ratio</p>
                <p className="font-mono text-xs font-semibold text-[#131314] tabular-nums mt-0.5">
                  {envelopePerf.daylightRatioPct}% · {envelopePerf.climateRating}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">Cross-Breeze</p>
                <p className="font-mono text-xs font-semibold text-[#131314] tabular-nums mt-0.5">
                  {envelopePerf.ventilationOpennessPct}% open
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">Dry Weight</p>
                <p className="font-mono text-xs font-semibold text-[#131314] tabular-nums mt-0.5">
                  {envelopePerf.totalWeightLbs.toLocaleString()} lbs
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">M12 Edge Bolts</p>
                <p className="font-mono text-xs font-semibold text-[#8F5B30] tabular-nums mt-0.5">
                  {envelopePerf.concealedM12Bolts} concealed
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">18′ Flatbeds</p>
                <p className="font-mono text-xs font-semibold text-[#131314] tabular-nums mt-0.5">
                  {envelopePerf.flatbedLoads} {envelopePerf.flatbedLoads === 1 ? 'load' : 'loads'} ({envelopePerf.flatbedUtilizationPct}%)
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2">
                <p className="font-mono text-[10px] text-[#5F6368]">4-Crew Bolt-Up</p>
                <p className="font-mono text-xs font-semibold text-[#1F6E43] tabular-nums mt-0.5">
                  ~{envelopePerf.estimatedCrewDays} days
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Google Carbon Soft Sculptural 4-Step Inspector Rail */}
        {!inspectorCollapsed && (
        <div className="lg:col-span-4 bg-[#FFFFFF] rounded-[28px] border border-[#E3E5E2] shadow-[0_8px_28px_-12px_rgba(19,19,20,0.08)] overflow-hidden flex flex-col justify-between">
          <div>
            {/* Live Price Header */}
            <div className="p-5 border-b border-[#E3E5E2] bg-[#EFF1EE]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-xs text-[#5F6368]">
                  {isOnePiece
                    ? '1 Standalone Cassette · 50 in'
                    : `${metrics.totalCassettes} Cassettes · ${metrics.footprintSqFt.toLocaleString()} sq ft`}
                </span>
              </div>
              <p
                className="mt-1 font-mono text-3xl font-semibold text-[#131314] tabular-nums"
                data-testid="builder-total-jmd"
              >
                {formatMoney(metrics.grandTotalJmd, siteSettings)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#5F6368] tabular-nums">
                {isOnePiece
                  ? `~${metrics.materialsSummary.estimatedShopDays} mill day · ${metrics.materialsSummary.totalWeightLbs} lbs`
                  : `${formatMoney(metrics.costPerSqFtJmd, siteSettings)} / sq ft · ~${metrics.materialsSummary.estimatedShopDays} mill days · ${(metrics.materialsSummary.totalWeightLbs / 2000).toFixed(1)} tons`}
              </p>
            </div>

            {/* Google Carbon Capsule 5-Step Switcher */}
            <div className="px-4 pt-3.5 pb-2 bg-[#FFFFFF]">
              <div
                className="grid grid-cols-5 p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]"
                role="tablist"
                aria-label="Configurator steps"
              >
                {(
                  [
                    ['baseline', 'Base'],
                    ['envelope', 'Bays'],
                    ['finishes', 'Finish'],
                    ['takeoff', 'BOM'],
                    ['export', 'Site'],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    data-testid={`inspector-tab-${tabId}`}
                    aria-selected={inspectorStep === tabId}
                    onClick={() => setInspectorStep(tabId)}
                    className={`py-2 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                      inspectorStep === tabId
                        ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                        : 'text-[#5F6368] hover:text-[#131314]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step Body */}
            <div ref={inspectorScrollRef} className="p-5 pt-3 space-y-5 max-h-[430px] overflow-y-auto">
              {inspectorStep === 'baseline' && (
                <>
                  {/* Spec System */}
                  <div>
                    <p className="font-mono text-[11px] text-[#5F6368] mb-2">
                      Structural Specification
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectSpecSystem('locked-timber')}
                        className={`px-3.5 py-3 rounded-2xl text-xs font-medium border text-left transition-all cursor-pointer ${
                          config.specSystem === 'locked-timber'
                            ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                            : 'bg-[#EFF1EE] text-[#131314] border-transparent hover:border-[#131314]/30'
                        }`}
                      >
                        <span className="block font-semibold">Locked Timber</span>
                        <span className="block font-mono text-[10px] opacity-80">50×90 · Zero Steel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSpecSystem('jackshill-live')}
                        className={`px-3.5 py-3 rounded-2xl text-xs font-medium border text-left transition-all cursor-pointer ${
                          config.specSystem === 'jackshill-live'
                            ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                            : 'bg-[#EFF1EE] text-[#131314] border-transparent hover:border-[#131314]/30'
                        }`}
                      >
                        <span className="block font-semibold">{siteSettings.brandName} Live</span>
                        <span className="block font-mono text-[10px] opacity-80">50×98 · 3&quot; Tubes</span>
                      </button>
                    </div>
                  </div>

                  {/* Presets */}
                  <div>
                    <p className="font-mono text-[11px] text-[#5F6368] mb-2">
                      Architectural Configuration
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(Object.keys(HOUSE_PRESETS) as PresetId[]).map((pid) => {
                        const preset = HOUSE_PRESETS[pid];
                        const active = config.presetId === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => onSelectPreset(pid)}
                            className={`px-3.5 py-3 rounded-2xl text-left border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                                : 'bg-[#EFF1EE] text-[#131314] border-transparent hover:border-[#131314]/30'
                            }`}
                          >
                            <span className="block text-xs font-semibold">{preset.name}</span>
                            <span className="block font-mono text-[10px] opacity-75">
                              {pid === 'one-piece' ? '1 standalone cassette' : `${preset.baysX}×${preset.baysZ} bays`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Scale (+1 / -1 Bay) & Envelope Toggles — Hidden on Standalone One Piece */}
                  {isOnePiece ? (
                    <div
                      data-testid="one-piece-scope-note"
                      className="pt-3 border-t border-[#E3E5E2]"
                    >
                      <div className="rounded-2xl bg-[#EFF1EE] border border-[#E3E5E2] px-4 py-3 text-xs text-[#5F6368] leading-relaxed">
                        <span className="block font-mono text-[11px] font-semibold text-[#131314] mb-1">
                          Standalone Panel Scope
                        </span>
                        Module 1×0 is a single upright 50 in × {config.specSystem === 'locked-timber' ? 90 : 98} in × 3.5 in cassette with zero building depth, floor, foundation, upper clerestory, or roof. Switch preset to resize a full assembly.
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="pt-3 border-t border-[#E3E5E2]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono text-[11px] text-[#5F6368]">
                            Dynamic Scale (50&quot; Bays)
                          </span>
                          <span className="font-mono text-xs text-[#131314] tabular-nums">
                            {metrics.baysX}W × {metrics.baysZ}D ({metrics.frontSpanIn} in)
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="flex items-center justify-between bg-[#EFF1EE] rounded-2xl px-3.5 py-2">
                            <span className="text-xs text-[#5F6368]">Width</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleGuardedResize(-1, 0)}
                                aria-label="Remove 1 width bay"
                                className="p-1.5 rounded-full bg-[#FFFFFF] border border-[#E3E5E2] hover:border-[#131314] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleGuardedResize(1, 0)}
                                aria-label="Add 1 width bay"
                                className="p-1.5 rounded-full bg-[#FFFFFF] border border-[#E3E5E2] hover:border-[#131314] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between bg-[#EFF1EE] rounded-2xl px-3.5 py-2">
                            <span className="text-xs text-[#5F6368]">Depth</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleGuardedResize(0, -1)}
                                aria-label="Remove 1 depth bay"
                                className="p-1.5 rounded-full bg-[#FFFFFF] border border-[#E3E5E2] hover:border-[#131314] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleGuardedResize(0, 1)}
                                aria-label="Add 1 depth bay"
                                className="p-1.5 rounded-full bg-[#FFFFFF] border border-[#E3E5E2] hover:border-[#131314] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Floor / Upper / Roof Toggles */}
                      <div className="pt-3 border-t border-[#E3E5E2] space-y-2.5">
                        <button
                          type="button"
                          onClick={onCycleFloor}
                          className="w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-xs bg-[#EFF1EE] hover:bg-[#E4E7E3] transition-colors cursor-pointer"
                        >
                          <span className="text-[#5F6368]">Foundation</span>
                          <span className="font-medium text-[#131314]">{FLOOR_LABELS[config.floorType]}</span>
                        </button>
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={onToggleUpper}
                            className={`px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                              config.upperRow
                                ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                : 'bg-[#FFFFFF] text-[#131314] border-[#E3E5E2] hover:bg-[#EFF1EE]'
                            }`}
                          >
                            Upper Row: {config.upperRow ? 'On' : 'Off'}
                          </button>
                          <button
                            type="button"
                            onClick={onToggleRoof}
                            className={`px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                              config.roofOn
                                ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                : 'bg-[#FFFFFF] text-[#131314] border-[#E3E5E2] hover:bg-[#EFF1EE]'
                            }`}
                          >
                            Zinc Roof: {config.roofOn ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {inspectorStep === 'envelope' && (
                <>
                  {/* 4-Family Hot-Swap Selector: Lower, Upper, Roof, Floor — Never Changes Size */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] text-[#5F6368]">
                        Hot-Swap Cassette Family
                      </p>
                      <span className="font-mono text-[10px] font-semibold text-[#8F5B30] tabular-nums">
                        Locked {activeFamilyDims.label}
                      </span>
                    </div>
                    {!isOnePiece && (
                      <div className="grid grid-cols-4 p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                        {(
                          [
                            ['lower', 'Lower'],
                            ['upper', 'Upper'],
                            ['roof', 'Roof'],
                            ['floor', 'Floor'],
                          ] as const
                        ).map(([familyId, label]) => (
                          <button
                            key={familyId}
                            type="button"
                            data-testid={`inspector-family-${familyId}`}
                            onClick={() => setBayFamilyTab(familyId)}
                            className={`py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                              bayFamilyTab === familyId
                                ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                                : 'text-[#5F6368] hover:text-[#131314]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {(bayFamilyTab === 'lower' || bayFamilyTab === 'upper') && (
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] text-[#5F6368]">
                        {bayFamilyTab === 'lower' ? 'Lower Wall Elevation' : 'Upper 50×26" Clerestory'}
                      </p>
                      <div className="flex items-center p-0.5 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                        {availableSides.map((side) => (
                          <button
                            key={side}
                            type="button"
                            onClick={() => setActiveSide(side)}
                            className={`px-2.5 py-1 rounded-full text-[11px] capitalize cursor-pointer transition-colors ${
                              activeSide === side
                                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                                : 'text-[#5F6368] hover:text-[#131314]'
                            }`}
                          >
                            {side}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {bayFamilyTab === 'lower' && (
                    <div className="space-y-3">
                      <InteractivePlanMinimap
                        config={config}
                        metrics={metrics}
                        activeSide={activeSide}
                        onSelectSide={setActiveSide}
                        onClickBay={handleGuardedClickBay}
                      />

                      <div className="space-y-1.5">
                        {currentSideBays.map((code, idx) => (
                        <div
                          key={`${activeSide}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2]"
                        >
                          <span className="font-mono text-xs text-[#131314] tabular-nums">
                            Bay {idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {QUICK_WALL_TYPES.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => handleGuardedSetBay(activeSide, idx, t)}
                                aria-label={`Set ${activeSide} bay ${idx + 1} to ${PIECE_CATALOGUE[t].name}`}
                                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer transition-colors ${
                                  code === t
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:border-[#131314]/40 hover:text-[#131314]'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {bayFamilyTab === 'upper' && (
                    <div className="space-y-1.5">
                      {currentSideUppers.map((code, idx) => (
                        <div
                          key={`up-${activeSide}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2]"
                        >
                          <span className="font-mono text-xs text-[#131314] tabular-nums">
                            U{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {UPPER_BAY_CYCLE.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => onSetUpperBay(activeSide, idx, t)}
                                aria-label={`Set ${activeSide} upper ${idx + 1} to ${UPPER_VARIANT_META[t].name}`}
                                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer transition-colors ${
                                  code === t
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:border-[#131314]/40 hover:text-[#131314]'
                                }`}
                              >
                                {UPPER_VARIANT_META[t].shortLabel} ({t})
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {bayFamilyTab === 'roof' && (
                    <div className="space-y-1.5">
                      {currentRoofBays.map((code, idx) => (
                        <div
                          key={`rf-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2]"
                        >
                          <span className="font-mono text-xs text-[#131314] tabular-nums">
                            RF{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {ROOF_BAY_CYCLE.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => onSetRoofBay(idx, t)}
                                aria-label={`Set roof bay ${idx + 1} to ${ROOF_VARIANT_META[t].name}`}
                                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer transition-colors ${
                                  code === t
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:border-[#131314]/40 hover:text-[#131314]'
                                }`}
                              >
                                {ROOF_VARIANT_META[t].shortLabel} ({t})
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {bayFamilyTab === 'floor' && (
                    <div className="space-y-1.5">
                      {currentFloorBays.map((code, idx) => (
                        <div
                          key={`fl-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2]"
                        >
                          <span className="font-mono text-xs text-[#131314] tabular-nums">
                            FL{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {FLOOR_BAY_CYCLE.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => onSetFloorBay(idx, t)}
                                aria-label={`Set floor bay ${idx + 1} to ${FLOOR_VARIANT_META[t].name}`}
                                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer transition-colors ${
                                  code === t
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:border-[#131314]/40 hover:text-[#131314]'
                                }`}
                              >
                                {FLOOR_VARIANT_META[t].shortLabel} ({t})
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    Infill ratio: {metrics.infillRatios.solidPct}% Solid · {metrics.infillRatios.louverPct}% Louvers ·{' '}
                    {metrics.infillRatios.glazedAndDoorPct}% Glazed/Door
                  </p>

                  {/* Interior Partitions & Wet-Core Layout (Locked to 50" Grid) */}
                  {metrics.baysZ >= 2 && (
                    <div className="pt-4 border-t border-[#E3E5E2] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-[11px] text-[#5F6368]">
                          Interior Partitions &amp; Wet-Core
                        </p>
                        <span className="font-mono text-[10px] font-semibold text-[#8F5B30]">
                          {metrics.interiorPartitionCount > 0
                            ? `+${metrics.interiorPartitionCount} pcs`
                            : 'Open Span'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {INTERIOR_LAYOUT_OPTIONS.map((opt) => {
                          const active = (config.interiorLayout ?? 'open') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onSelectInteriorLayout(opt.id)}
                              className={`px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer border ${
                                active
                                  ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                  : 'bg-[#EFF1EE] text-[#131314] border-transparent hover:border-[#131314]/30'
                              }`}
                            >
                              <span className="block text-xs font-semibold">{opt.label}</span>
                              <span className="block text-[10px] opacity-80 leading-snug mt-0.5">
                                {opt.summary}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Live 2D 50-inch Grid Plan Preview */}
                      <div className="bg-[#EFF1EE] rounded-2xl p-3.5">
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#5F6368] mb-2">
                          <span>50&quot; Bay Plan ({metrics.baysX}×{metrics.baysZ})</span>
                          <span>Rear / Wet-Core Top</span>
                        </div>
                        <svg
                          viewBox={`-4 -4 ${metrics.baysX * 20 + 8} ${metrics.baysZ * 20 + 8}`}
                          className="w-full max-h-32 mx-auto"
                          role="img"
                          aria-label="Schematic 50-inch floorplan with interior partitions"
                        >
                          {Array.from({ length: metrics.baysX + 1 }).map((_, gx) => (
                            <line
                              key={`vx-${gx}`}
                              x1={gx * 20}
                              y1={0}
                              x2={gx * 20}
                              y2={metrics.baysZ * 20}
                              stroke="#D3D6D2"
                              strokeWidth="0.8"
                            />
                          ))}
                          {Array.from({ length: metrics.baysZ + 1 }).map((_, gz) => (
                            <line
                              key={`hz-${gz}`}
                              x1={0}
                              y1={gz * 20}
                              x2={metrics.baysX * 20}
                              y2={gz * 20}
                              stroke="#D3D6D2"
                              strokeWidth="0.8"
                            />
                          ))}
                          <rect
                            x={0}
                            y={0}
                            width={metrics.baysX * 20}
                            height={metrics.baysZ * 20}
                            rx={2}
                            fill="none"
                            stroke="#131314"
                            strokeWidth="2.4"
                          />
                          {interiorSegments.map((seg) =>
                            seg.axis === 'x' ? (
                              <line
                                key={seg.id}
                                x1={seg.startBay * 20}
                                y1={seg.lineIndex * 20}
                                x2={seg.endBay * 20}
                                y2={seg.lineIndex * 20}
                                stroke="#8F5B30"
                                strokeWidth="3"
                                strokeLinecap="round"
                              />
                            ) : (
                              <line
                                key={seg.id}
                                x1={seg.lineIndex * 20}
                                y1={seg.startBay * 20}
                                x2={seg.lineIndex * 20}
                                y2={seg.endBay * 20}
                                stroke="#8F5B30"
                                strokeWidth="3"
                                strokeLinecap="round"
                              />
                            ),
                          )}
                        </svg>
                      </div>
                    </div>
                  )}
                </>
              )}

              {inspectorStep === 'finishes' && (
                <div className="space-y-5" data-testid="inspector-finishes-panel">
                  <div className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] px-3.5 py-2.5 text-[11px] text-[#5F6368] leading-relaxed">
                    <span className="font-semibold text-[#131314]">Finish Disclosure: </span>
                    Standard finishes match studio photography directly. Optional finishes use calibrated technical swatches and update pricing, quotes, and PDFs live.
                  </div>

                  {/* Exterior Cladding Finish */}
                  <div className="space-y-2">
                    <p className="font-mono text-[11px] text-[#5F6368]">Exterior Timber Finish</p>
                    <div className="space-y-1.5">
                      {EXTERIOR_FINISH_OPTIONS.map((opt) => {
                        const active = activeCustomization.exteriorFinish === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`finish-ext-${opt.id}`}
                            onClick={() => onUpdateCustomization?.({ exteriorFinish: opt.id })}
                            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: opt.swatchHex }}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{opt.label}</p>
                                <p className={`text-[10px] truncate ${active ? 'text-[#C4C7C5]' : 'text-[#5F6368]'}`}>
                                  {opt.visualBasis === 'photographic-standard' ? 'Photographic Standard' : 'Technical Swatch'}
                                </p>
                              </div>
                            </div>
                            <span className={`font-mono text-[10.5px] shrink-0 tabular-nums ${active ? 'text-[#D9A77A]' : 'text-[#5F6368]'}`}>
                              {opt.unitPriceJmd === 0 ? 'Included' : `+${formatMoney(opt.unitPriceJmd, siteSettings)}/bay`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Roof Finish */}
                  {!isOnePiece && (
                    <div className="space-y-2 pt-3 border-t border-[#E3E5E2]">
                      <p className="font-mono text-[11px] text-[#5F6368]">Roof Sheet Specification</p>
                      <div className="space-y-1.5">
                        {ROOF_FINISH_OPTIONS.map((opt) => {
                          const active = activeCustomization.roofFinish === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`finish-roof-${opt.id}`}
                              onClick={() => onUpdateCustomization?.({ roofFinish: opt.id })}
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                  : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: opt.swatchHex }}
                                  aria-hidden="true"
                                />
                                <p className="text-xs font-semibold truncate">{opt.label}</p>
                              </div>
                              <span className={`font-mono text-[10.5px] shrink-0 tabular-nums ${active ? 'text-[#D9A77A]' : 'text-[#5F6368]'}`}>
                                {opt.unitPriceJmd === 0 ? 'Included' : `+${formatMoney(opt.unitPriceJmd, siteSettings)}/rf`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Interior Wall & Floor Finishes (Enclosed Residences Only) */}
                  {!isOnePiece && !isFrontOnly && (
                    <>
                      <div className="space-y-2 pt-3 border-t border-[#E3E5E2]">
                        <p className="font-mono text-[11px] text-[#5F6368]">Interior Wall Liner</p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {INTERIOR_WALL_FINISH_OPTIONS.map((opt) => {
                            const active = activeCustomization.interiorWallFinish === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onUpdateCustomization?.({ interiorWallFinish: opt.id })}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border text-left transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                    : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/40'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2 text-xs font-medium truncate">
                                  <span className="w-4 h-4 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: opt.swatchHex }} />
                                  {opt.label}
                                </span>
                                <span className="font-mono text-[10px] shrink-0 tabular-nums opacity-80">
                                  {opt.unitPriceJmd === 0 ? 'Std' : `+${formatMoney(opt.unitPriceJmd, siteSettings)}/bay`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-[#E3E5E2]">
                        <p className="font-mono text-[11px] text-[#5F6368]">Interior Flooring</p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {INTERIOR_FLOOR_FINISH_OPTIONS.map((opt) => {
                            const active = activeCustomization.interiorFloorFinish === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onUpdateCustomization?.({ interiorFloorFinish: opt.id })}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border text-left transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                                    : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/40'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2 text-xs font-medium truncate">
                                  <span className="w-4 h-4 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: opt.swatchHex }} />
                                  {opt.label}
                                </span>
                                <span className="font-mono text-[10px] shrink-0 tabular-nums opacity-80">
                                  {opt.unitPriceJmd === 0 ? 'Std' : `+${formatMoney(opt.unitPriceJmd, siteSettings)}/sf`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Interior Fit-Out Upgrades */}
                  <div className="space-y-2 pt-3 border-t border-[#E3E5E2]">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[11px] text-[#5F6368]">Interior Fit-Out Upgrades</p>
                      <span className="font-mono text-[10px] font-semibold text-[#8F5B30] tabular-nums">
                        {metrics.customizationSubtotalJmd > 0
                          ? `+${formatMoney(metrics.customizationSubtotalJmd, siteSettings)}`
                          : 'Standard'}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {UPGRADE_OPTIONS.map((upg) => {
                        const elig = isUpgradeEligibleForModel(upg.id, config.presetId, metrics.footprintSqFt);
                        const checked = activeCustomization.upgrades.includes(upg.id);
                        return (
                          <label
                            key={upg.id}
                            className={`flex items-start justify-between gap-2.5 p-3 rounded-2xl border text-xs transition-colors ${
                              !elig.eligible
                                ? 'bg-[#F7F8F7] border-[#E3E5E2] opacity-55 cursor-not-allowed'
                                : checked
                                  ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] cursor-pointer'
                                  : 'bg-[#FFFFFF] border-[#E3E5E2] hover:border-[#131314]/40 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!elig.eligible}
                                onChange={() => handleToggleUpgrade(upg.id)}
                                className="mt-0.5 accent-[#8F5B30]"
                              />
                              <div className="min-w-0">
                                <span className="block font-semibold">{upg.label}</span>
                                <span className={`block text-[10.5px] leading-snug mt-0.5 ${checked ? 'text-[#C4C7C5]' : 'text-[#5F6368]'}`}>
                                  {elig.eligible ? upg.shortSpec : elig.reason}
                                </span>
                              </div>
                            </div>
                            <span className={`font-mono text-[10.5px] font-semibold shrink-0 tabular-nums ${checked ? 'text-[#D9A77A]' : 'text-[#131314]'}`}>
                              +{formatMoney(upg.priceJmd, siteSettings)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {inspectorStep === 'takeoff' && (
                <>
                  {/* Tonal Material Takeoff Cards */}
                  <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                    <div className="bg-[#EFF1EE] rounded-2xl p-3">
                      <span className="block text-base font-semibold text-[#131314]">
                        {metrics.materialsSummary.plywoodSheets}
                      </span>
                      <span className="text-[11px] text-[#5F6368]">Plywood sheets</span>
                    </div>
                    <div className="bg-[#EFF1EE] rounded-2xl p-3">
                      <span className="block text-base font-semibold text-[#131314]">
                        {metrics.materialsSummary.timberSticks2x4x16}
                      </span>
                      <span className="text-[11px] text-[#5F6368]">Sticks 2×4×16</span>
                    </div>
                    <div className="bg-[#EFF1EE] rounded-2xl p-3">
                      <span className="block text-base font-semibold text-[#131314]">
                        {metrics.materialsSummary.edgeBolts}
                      </span>
                      <span className="text-[11px] text-[#5F6368]">Concealed edge bolts</span>
                    </div>
                    <div className="bg-[#EFF1EE] rounded-2xl p-3">
                      <span className="block text-base font-semibold text-[#131314]">
                        {metrics.materialsSummary.zincSheets}
                      </span>
                      <span className="text-[11px] text-[#5F6368]">Zinc roof panels</span>
                    </div>
                  </div>

                  {/* Line-by-line JMD BOM */}
                  <ul className="space-y-1.5 text-xs border-t border-[#E3E5E2] pt-3">
                    {metrics.bomItems.map((line) => (
                      <li key={line.label} className="flex items-baseline justify-between gap-2">
                        <span className="text-[#5F6368]">
                          {line.quantity > 1 ? `${line.quantity} × ` : ''}
                          {line.label}
                        </span>
                        <span className="font-mono text-[#131314] tabular-nums shrink-0">
                          {formatMoney(line.subtotalJmd, siteSettings)}
                        </span>
                      </li>
                    ))}
                    {metrics.gctTaxJmd > 0 && (
                      <li className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#E3E5E2] font-semibold text-[#131314]">
                        <span>{siteSettings.taxLabel} ({siteSettings.taxRatePct}%)</span>
                        <span className="font-mono tabular-nums">{formatMoney(metrics.gctTaxJmd, siteSettings)}</span>
                      </li>
                    )}
                  </ul>

                  {/* Unpriced Site Allowances */}
                  <div className="pt-3 border-t border-[#E3E5E2] space-y-2 text-xs">
                    <p className="font-mono text-[11px] text-[#5F6368]">
                      Include Site &amp; Tax Allowances
                    </p>
                    {(
                      [
                        ['includeFoundation', 'Slab / block perimeter curb'],
                        ['includeHaulage', 'Hillside haulage & 2-person carry'],
                        ['includeFastenersAndSealants', 'Bolts, uplift ties & sealants'],
                        ['includeGctTax', `${siteSettings.taxLabel} (${siteSettings.taxRatePct}%)`],
                      ] as [keyof ConfigState['allowances'], string][]
                    )
                      .filter(([key]) => !(isOnePiece && key === 'includeFoundation'))
                      .map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 cursor-pointer text-[#131314]">
                          <input
                            type="checkbox"
                            checked={config.allowances[key]}
                            onChange={() => onToggleAllowance(key)}
                            className="accent-[#131314]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                  </div>
                </>
              )}

              {inspectorStep === 'export' && (
                <>
                  {/* Jamaican Ridge / Parish Parcel Selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5F6368]">
                        <MapPin className="w-3.5 h-3.5 text-[#8F5B30]" aria-hidden="true" />
                        Jamaican Ridge Parcel Preset
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-[#131314] tabular-nums">
                        {selectedParcel.elevationFt.toLocaleString()} ft elev
                      </span>
                    </div>
                    <select
                      aria-label="Select Jamaican ridge parcel preset"
                      value={selectedParcel.id}
                      onChange={(e) => {
                        const found = PARCEL_PRESETS.find((p) => p.id === e.target.value);
                        if (found) handleSelectParcelPreset(found);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl text-xs bg-[#EFF1EE] border border-[#E3E5E2] text-[#131314] focus:outline-none focus:border-[#131314]"
                    >
                      {PARCEL_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.parish} · {p.defaultPitchDeg}°)
                        </option>
                      ))}
                    </select>
                    <p className="font-mono text-[10px] text-[#5F6368] tabular-nums">
                      GPS {selectedParcel.coordinates} · ~{selectedParcel.carryDistanceFt} ft track carry
                    </p>
                    <p className="text-[11px] text-[#5F6368] leading-snug">
                      {selectedParcel.accessNote}
                    </p>
                  </div>

                  {/* Relocate & Hillside Pitch Controls */}
                  <div className="pt-3 border-t border-[#E3E5E2]">
                    <p className="font-mono text-[11px] text-[#5F6368] mb-2">
                      Relocate / Context Mode
                    </p>
                    <div className="grid grid-cols-3 p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                      {(['hillside', 'deck', 'fence'] as SitePlacementMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPlacementMode(mode)}
                          className={`px-2 py-1.5 rounded-full text-xs font-medium capitalize cursor-pointer transition-colors ${
                            placementMode === mode
                              ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                              : 'text-[#5F6368] hover:text-[#131314]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="hillside-pitch-slider" className="text-[#5F6368]">
                        Hillside Slope Pitch
                      </label>
                      <span className="font-mono font-semibold text-[#131314] tabular-nums">
                        {hillsidePitchDeg}°
                      </span>
                    </div>
                    <input
                      id="hillside-pitch-slider"
                      type="range"
                      min={0}
                      max={32}
                      value={hillsidePitchDeg}
                      onChange={(e) => setHillsidePitchDeg(Number(e.target.value))}
                      className="w-full accent-[#131314]"
                    />
                  </div>

                  {/* Slope & Engineering Checks */}
                  <div className="space-y-2 border-t border-[#E3E5E2] pt-3 text-xs">
                    <p className="font-mono text-[11px] text-[#5F6368]">
                      {selectedParcel.parish} · Structural &amp; Site Checks
                    </p>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#5F6368]">Slope Analysis ({siteCheck.pitchDeg}°)</span>
                      <span
                        className={`font-mono font-semibold ${
                          siteCheck.slopeStatus === 'PASS' ? 'text-[#1F6E43]' : 'text-[#B3261E]'
                        }`}
                      >
                        {siteCheck.slopeStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5F6368]">{siteCheck.slopeNote}</p>
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span className="text-[#5F6368]">Soil Bearing Capacity</span>
                      <span className="font-mono font-semibold text-[#1F6E43]">{siteCheck.bearingStatus}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#5F6368]">Mono-Slope Rear Drainage</span>
                      <span className="font-mono font-semibold text-[#1F6E43]">{siteCheck.drainageStatus}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#5F6368]">2-Person Track Carry</span>
                      <span
                        className={`font-mono font-semibold ${
                          siteCheck.carryStatus === 'PASS' ? 'text-[#1F6E43]' : 'text-[#B3261E]'
                        }`}
                      >
                        {siteCheck.carryStatus}
                      </span>
                    </div>
                  </div>

                  {/* Export CAD / Branded PDF / Full-Res Photo Actions */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E3E5E2]">
                    <button
                      type="button"
                      onClick={handleExportDxf}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium border border-[#D6D9D5] text-[#131314] hover:bg-[#EFF1EE] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Export CAD (.DXF)
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Download PDF
                    </button>
                    <button
                      type="button"
                      data-testid="download-fullres-photo"
                      onClick={handleDownloadActivePhoto}
                      title="Download full-resolution photograph for the active Street View angle"
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border border-[#8F5B30]/40 text-[#8F5B30] hover:bg-[#8F5B30]/10 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      Download Full-Res Photo ({activeStreetNode.shortLabel})
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Primary Google Carbon Footer Actions */}
          <div className="p-4 border-t border-[#E3E5E2] bg-[#EFF1EE] space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="studio-request-quote-btn"
                onClick={() => onRequestBuild('quote')}
                className="py-3 px-3 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
              >
                Request Quote
              </button>
              <button
                type="button"
                data-testid="studio-reserve-slot-btn"
                onClick={() => onRequestBuild('reserve')}
                className="py-3 px-3 rounded-full text-xs font-semibold bg-[#8F5B30] text-white hover:bg-[#7A4D27] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reserve Mill Slot
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {isStaff && onSendToFactory ? (
                <button
                  type="button"
                  onClick={handlePushToFactory}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-medium border border-[#8F5B30] text-[#8F5B30] hover:bg-[#8F5B30] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Factory className="w-3.5 h-3.5" aria-hidden="true" />
                  Queue in Mill
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="studio-download-pdf-btn"
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D6D9D5] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  PDF Proposal
                </button>
              )}
              <button
                type="button"
                onClick={handleExportDxf}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D6D9D5] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download DXF
              </button>
            </div>
            <button
              type="button"
              data-testid="footer-download-photo"
              onClick={handleDownloadActivePhoto}
              title="Download full-resolution photograph for the active Street View angle"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-medium border border-[#8F5B30]/40 text-[#8F5B30] hover:bg-[#8F5B30]/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Download Full-Res Photo
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Collapsible Payment Milestones & Illustrative Financing Estimator */}
      <div ref={paymentAnchorRef} className="scroll-mt-24">
        {showPaymentEstimator && (
          <PaymentFinancingEstimator
            purchasePriceJmd={metrics.grandTotalJmd}
            modelLabel={`${activePreset.name} (${metrics.totalCassettes} ${metrics.totalCassettes === 1 ? 'cassette' : 'cassettes'})`}
            siteSettings={siteSettings}
          />
        )}
      </div>

      {/* Collapsible ASCE 7-22 / JBC Structural Engineering PE Worksheet */}
      <div ref={pePanelAnchorRef} className="scroll-mt-24">
        {!isOnePiece && !isFrontOnly && showPeCalcs && (
          <StructuralEngineeringPanel
            config={config}
            metrics={metrics}
            inputs={{ ...peInputs, slopePitchDeg: hillsidePitchDeg }}
            report={peReport}
            siteSettings={siteSettings}
            onChangeInputs={(next) => {
              setPeInputs(next);
              if (next.slopePitchDeg !== hillsidePitchDeg) {
                setHillsidePitchDeg(next.slopePitchDeg);
              }
            }}
          />
        )}
      </div>
    </section>
  );
}
