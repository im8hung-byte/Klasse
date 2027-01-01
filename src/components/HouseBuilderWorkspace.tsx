import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Calculator,
  Check,
  Compass,
  Download,
  Eye,
  Factory,
  FileText,
  Layers,
  Link2,
  MapPin,
  Minus,
  Mountain,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  Redo2,
  Scissors,
  ShieldCheck,
  Sun,
  Undo2,
} from 'lucide-react';
import {
  ConfigState,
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
  getPresetRealityCapability,
} from '../lib/cassetteSwaps';
import {
  buildShareableConfigUrl,
  PARCEL_PRESETS,
  ParcelPreset,
} from '../lib/configShare';
import { downloadArchitecturalPdfProposal } from '../lib/pdfProposal';
import { getFxSnapshot } from '../lib/currency';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { computeEnvelopePerformance } from '../lib/architecturalAnalytics';
import {
  computeStructuralCalcs,
  StructuralDesignInputs,
} from '../lib/structuralEngineering';
import {
  BuilderLayerVisibility,
  CameraViewMode,
} from './HouseViewport3D';
import { InteractivePlanMinimap } from './InteractivePlanMinimap';
import { RealityViewMode, RealityViewport360 } from './RealityViewport360';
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
  onRequestBuild: () => void;
  onSendToFactory?: () => void;
  isStaff?: boolean;
  siteSettings: SiteSettings;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

const SUN_OPTIONS: { id: SunPresetId; label: string }[] = [
  { id: 'morning', label: 'Morning 08:30' },
  { id: 'midday', label: 'Midday 12:30' },
  { id: 'golden', label: 'Golden 17:15' },
  { id: 'dusk', label: 'Dusk 18:45' },
];

const CAMERA_OPTIONS: { id: CameraViewMode; label: string }[] = [
  { id: 'perspective', label: 'Perspective' },
  { id: 'hero', label: 'Photo Match' },
  { id: 'iso', label: 'Ortho / Iso' },
  { id: 'top', label: 'Top Plan' },
  { id: 'inside', label: 'Inside' },
];

const FLOOR_LABELS: Record<FloorType, string> = {
  'block-curb': 'Block Curb + Gravel',
  slab: 'Concrete Slab',
  'ply-cassettes': 'Ply Cassettes + Piers',
};

const QUICK_WALL_TYPES: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];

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
  onRequestBuild,
  onSendToFactory,
  isStaff = false,
  siteSettings,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: HouseBuilderWorkspaceProps) {
  const [builderSubMode, setBuilderSubMode] = useState<'reality' | 'house' | 'site'>('house');
  const [realityViewMode, setRealityViewMode] = useState<RealityViewMode>('orbit');
  const [inspectorStep, setInspectorStep] = useState<'baseline' | 'envelope' | 'takeoff' | 'export'>('baseline');
  const [bayFamilyTab, setBayFamilyTab] = useState<CassetteSlotKind>('lower');
  const inspectorScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (inspectorScrollRef.current) {
      inspectorScrollRef.current.scrollTop = 0;
    }
  }, [inspectorStep]);
  const [activeSide, setActiveSide] = useState<WallSide>('front');
  const [sunPreset, setSunPreset] = useState<SunPresetId>('morning');
  const [cameraView, setCameraView] = useState<CameraViewMode>('perspective');
  const [placementMode, setPlacementMode] = useState<SitePlacementMode>('hillside');
  const [hillsidePitchDeg, setHillsidePitchDeg] = useState<number>(selectedParcel.defaultPitchDeg);
  const [assemblyTrigger, setAssemblyTrigger] = useState<number>(0);
  const [explodedFactor, setExplodedFactor] = useState<number>(0);
  const [realityLive3DActive, setRealityLive3DActive] = useState<boolean>(false);
  const [factoryNotice, setFactoryNotice] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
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
  const [layers, setLayers] = useState<BuilderLayerVisibility>({
    lower: true,
    clerestory: true,
    roof: true,
    terrain: true,
    interior: true,
    cutaway: false,
  });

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
  const availableSides: WallSide[] =
    config.walls.right.length > 0 ? ['front', 'right', 'rear', 'left'] : ['front'];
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
    a.download = `${siteSettings.orderPrefix.toLowerCase()}-${config.presetId}-${metrics.baysX}x${metrics.baysZ || 1}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    downloadArchitecturalPdfProposal({
      config,
      metrics,
      siteSettings,
      hillsidePitchDeg,
      selectedParcel,
    });
    setFactoryNotice(
      `Downloaded branded 2-page PDF proposal (${activePreset.name} · ${formatMoney(metrics.grandTotalJmd, siteSettings)}).`,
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
    setFactoryNotice('Shareable 3D studio link copied — anyone opening it loads your exact bay & partition layout.');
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

  // Return to exterior Reality View when switching architectural presets
  useEffect(() => {
    if (realityViewMode !== 'cutaway') {
      setRealityViewMode('orbit');
    }
  }, [config.presetId]);

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-4 space-y-4">
      {/* Google Carbon Soft Sculptural CAD Studio Header */}
      <div className="bg-[#FFFFFF] rounded-[28px] border border-[#E3E5E2] shadow-[0_4px_20px_-8px_rgba(19,19,20,0.06)] px-5 sm:px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-medium text-[#8F5B30]">
              {siteSettings.brandName} · Real-Time 3D Architectural Configurator
            </p>
            <h1 className="font-display text-lg sm:text-xl font-semibold text-[#131314] leading-tight mt-0.5 tracking-tight">
              3D House &amp; Site Configurator
            </h1>
            <p className="font-mono text-xs text-[#5F6368] tabular-nums mt-0.5">
              {activePreset.name} · {metrics.baysX} × {metrics.baysZ || 1} Bays · {metrics.frontSpanFt} ft span ·{' '}
              {config.specSystem === 'locked-timber' ? '50×90 Locked Timber' : '50×98 Live Spec'}
            </p>
          </div>

        {/* Google Carbon Pill Mode Switcher + Cutaway + Watch Go Up + History */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div
            className="flex items-center p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2] max-w-full overflow-x-auto"
            role="tablist"
            aria-label="Builder mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'house'}
              onClick={() => {
                setBuilderSubMode('house');
                if (realityViewMode === 'inside') {
                  setRealityViewMode('orbit');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                builderSubMode === 'house'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5F6368] hover:text-[#131314]'
              }`}
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              Live 3D
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'reality'}
              onClick={() => {
                setBuilderSubMode('reality');
                setExplodedFactor(0);
                setLayers((prev) => ({
                  ...prev,
                  lower: true,
                  clerestory: true,
                  roof: true,
                  interior: true,
                  terrain: true,
                  cutaway: false,
                }));
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                builderSubMode === 'reality'
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold shadow-sm'
                  : 'text-[#5F6368] hover:text-[#131314]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Concept Plates
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'site'}
              onClick={() => {
                setBuilderSubMode('site');
                if (realityViewMode === 'inside') {
                  setRealityViewMode('orbit');
                }
                setInspectorStep('export');
                setExplodedFactor(0);
                if (cameraView === 'inside') {
                  setCameraView('perspective');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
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

          <button
            type="button"
            onClick={() => {
              if (realityViewMode === 'inside') {
                setRealityViewMode('orbit');
              }
              if (builderSubMode !== 'house') {
                setBuilderSubMode('house');
                if (cameraView === 'inside') {
                  setCameraView('perspective');
                }
                setLayers((prev) => ({
                  ...prev,
                  lower: true,
                  clerestory: true,
                  roof: true,
                  interior: true,
                  cutaway: true,
                }));
              } else {
                setLayers((prev) => ({ ...prev, cutaway: !prev.cutaway }));
              }
            }}
            aria-pressed={builderSubMode === 'house' && layers.cutaway}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              builderSubMode === 'house' && layers.cutaway
                ? 'bg-[#8F5B30] text-white border-[#8F5B30]'
                : 'bg-[#FFFFFF] text-[#131314] border-[#D6D9D5] hover:bg-[#EFF1EE]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            Cutaway
          </button>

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
            aria-pressed={showPeCalcs || (builderSubMode === 'house' && layers.cutaway)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              showPeCalcs || (builderSubMode === 'house' && layers.cutaway)
                ? 'bg-[#1F6E43] text-white border-[#1F6E43]'
                : 'bg-[#FFFFFF] text-[#131314] border-[#D6D9D5] hover:bg-[#EFF1EE]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {config.walls.right.length === 0
                ? 'PE Calcs · Open Run'
                : `PE Calcs · ${Math.round(peReport.maxUtilizationPct)}%`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBuilderSubMode('house');
              if (realityViewMode === 'inside') {
                setRealityViewMode('orbit');
              }
              setExplodedFactor(0);
              if (cameraView === 'inside' || cameraView === 'top') {
                setCameraView('perspective');
              }
              setLayers((prev) => ({
                ...prev,
                lower: true,
                clerestory: true,
                roof: true,
                interior: true,
                cutaway: false,
              }));
              setAssemblyTrigger((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            Watch Go Up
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

        {/* Unified All-Breakpoint House Size Strip synced to Reality Photo + Live 3D Capabilities */}
        <div
          data-testid="house-size-strip"
          className="pt-2.5 border-t border-[#E3E5E2] flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="House size and Reality View model switcher"
        >
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368] shrink-0 mr-1">
            House Size
          </span>
          {(['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'] as PresetId[]).map((pid) => {
            const p = HOUSE_PRESETS[pid];
            const cap = getPresetRealityCapability(pid);
            const active = config.presetId === pid;
            return (
              <button
                key={pid}
                type="button"
                data-testid={`size-pill-${pid}`}
                onClick={() => onSelectPreset(pid)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                    : 'bg-[#EFF1EE] text-[#131314] border-[#E3E5E2] hover:border-[#131314]/35'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    cap.hasFullOrbitPhotos
                      ? 'bg-[#D9A77A]'
                      : cap.hasDualWallPhoto
                        ? 'bg-[#D9A77A]'
                        : cap.photographedSides.length > 0
                          ? 'bg-[#8F5B30]'
                          : 'bg-[#5BB974]'
                  }`}
                />
                <span className="text-[11px] font-semibold">{p.name}</span>
                <span className={`font-mono text-[10px] tabular-nums ${active ? 'text-[#C4C7C5]' : 'text-[#5F6368]'}`}>
                  {p.baysX}×{p.baysZ || 1}
                </span>
                <span className={`hidden sm:inline font-mono text-[9px] ${active ? 'text-[#D9A77A]' : 'text-[#5F6368]'}`}>
                  {cap.photoLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {ruleAlert && (
        <div
          role="status"
          className={`px-5 py-3 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2 border ${
            ruleAlert.allowed
              ? 'bg-[#E7F4EC] border-[#1F6E43]/30 text-[#1F6E43]'
              : 'bg-[#FCECEC] border-[#B3261E]/30 text-[#B3261E]'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-mono text-[11px]">
            {ruleAlert.allowed ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              <strong>50&quot; Grid Lock:</strong> {ruleAlert.message}
            </span>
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

      {/* Main Split-Screen Google Carbon 3D CAD Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 or Full 12 Cols: 3D Viewport / Photorealistic Studio Plate + Bottom Tonal Toolbar */}
        <div
          className={`${
            inspectorCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'
          } flex flex-col overflow-hidden rounded-[28px] border border-[#E3E5E2] bg-[#FFFFFF] shadow-[0_8px_28px_-12px_rgba(19,19,20,0.08)] transition-all`}
        >
          <div className="aspect-[16/10] sm:aspect-auto sm:h-[490px] lg:h-[520px] xl:h-[545px] w-full relative bg-[#131314]">
            <RealityViewport360
              config={config}
              sunPreset={sunPreset}
              viewMode={realityViewMode}
              onChangeViewMode={setRealityViewMode}
              onClickBay={handleGuardedClickBay}
              onSetBayType={handleGuardedSetBay}
              onClickUpperBay={onClickUpperBay}
              onSetUpperBay={onSetUpperBay}
              onClickRoofBay={onClickRoofBay}
              onSetRoofBay={onSetRoofBay}
              onClickFloorBay={onClickFloorBay}
              onSetFloorBay={onSetFloorBay}
              onSwitchToCadInside={() => {
                setBuilderSubMode('house');
                setRealityViewMode('orbit');
                setCameraView('inside');
              }}
              onSyncSunPreset={setSunPreset}
              onChangeCameraView={setCameraView}
              onRequestPhotoMode={() => {
                setBuilderSubMode('reality');
                setExplodedFactor(0);
                setLayers({
                  lower: true,
                  clerestory: true,
                  roof: true,
                  terrain: true,
                  interior: true,
                  cutaway: false,
                });
              }}
              onEngineActiveChange={setRealityLive3DActive}
              layers={layers}
              cameraView={cameraView}
              useExplicitCameraView={builderSubMode !== 'reality'}
              placementMode={placementMode}
              hillsidePitchDeg={hillsidePitchDeg}
              foundationOnly={builderSubMode === 'site'}
              assemblyTrigger={assemblyTrigger}
              explodedFactor={explodedFactor}
              forceLive3D={builderSubMode !== 'reality'}
              selectedBayLabel={selectedBayLabel}
            />

            {/* Live Cutaway Structural Utilization Badge (positioned bottom-left so Reality capsules stay unobstructed) */}
            {builderSubMode !== 'site' && layers.cutaway && (
              <div
                data-testid="cutaway-utilization-badge"
                className="pointer-events-none absolute bottom-3.5 left-4 z-20 inline-flex items-center gap-2 rounded-full bg-[#131314]/92 backdrop-blur-md border border-white/15 px-3.5 py-1.5 font-mono text-[11px] text-[#F2F3F1] shadow-lg"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    peReport.overallStatus === 'PASS'
                      ? 'bg-[#5BB974]'
                      : peReport.overallStatus === 'MARGINAL'
                        ? 'bg-[#D9A77A]'
                        : 'bg-[#F6ABA6]'
                  }`}
                />
                <span>
                  Cutaway · {peInputs.windSpeedMph} mph · Governing{' '}
                  <strong className="tabular-nums">{peReport.maxUtilizationPct.toFixed(1)}%</strong> ({peReport.overallStatus})
                </span>
              </div>
            )}
          </div>

          {/* Bottom Google Carbon Tonal Controls Strip */}
          <div className="border-t border-[#E3E5E2] bg-[#EFF1EE] px-5 py-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sun lighting">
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
                      if (builderSubMode === 'reality') {
                        if (sun.id === 'dusk') {
                          setRealityViewMode('dusk');
                        } else if (realityViewMode === 'dusk') {
                          setRealityViewMode('orbit');
                        }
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

              {!realityLive3DActive && builderSubMode === 'reality' ? (
                <p className="font-mono text-[11px] text-[#5F6368] hidden sm:block">
                  Unified Reality View · Drag to Orbit · Press <span className="text-[#131314] font-semibold">]</span> for Full Canvas
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Camera views">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5F6368] mr-1">
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    View
                  </span>
                  {CAMERA_OPTIONS.filter(
                    (cam) => !(builderSubMode === 'site' && cam.id === 'inside'),
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => {
                        if (builderSubMode === 'reality') {
                          setBuilderSubMode('house');
                        }
                        setCameraView(cam.id);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                        cameraView === cam.id
                          ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                          : 'bg-[#FFFFFF] text-[#5F6368] border-[#E3E5E2] hover:text-[#131314] hover:border-[#131314]/35'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {builderSubMode !== 'site' && (builderSubMode === 'house' || realityLive3DActive) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-[#E3E5E2] text-xs text-[#131314]">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5F6368]">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  Layers
                </span>
                {(
                  [
                    ['lower', 'Lower Cassettes'],
                    ['clerestory', 'Clerestory'],
                    ['roof', 'Roof (Zinc)'],
                    ['interior', 'Interior'],
                    ['terrain', 'Mountain Terrain'],
                    ['cutaway', 'Cutaway Plane'],
                  ] as [keyof BuilderLayerVisibility, string][]
                ).map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={() =>
                        setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className="accent-[#131314]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
                <label className="ml-auto inline-flex items-center gap-2 font-mono text-[11px] text-[#131314] bg-[#FFFFFF] px-3 py-1.5 rounded-full border border-[#E3E5E2]">
                  <span className="text-[#5F6368]">Explode</span>
                  <input
                    type="range"
                    data-testid="exploded-slider"
                    aria-label="Exploded architectural assembly"
                    min={0}
                    max={100}
                    value={Math.round(explodedFactor * 100)}
                    onChange={(e) => setExplodedFactor(Number(e.target.value) / 100)}
                    className="w-20 accent-[#131314] cursor-pointer"
                  />
                  <span className="tabular-nums w-8 text-right text-[#8F5B30] font-semibold">
                    {Math.round(explodedFactor * 100)}%
                  </span>
                </label>
              </div>
            )}

            {builderSubMode === 'site' && (
              <div
                data-testid="site-foundation-controls"
                className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-[#E3E5E2] text-xs text-[#131314]"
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

                <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#131314]">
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

                <label className="inline-flex items-center gap-1.5 cursor-pointer ml-auto">
                  <input
                    type="checkbox"
                    checked={layers.terrain}
                    onChange={() =>
                      setLayers((prev) => ({ ...prev, terrain: !prev.terrain }))
                    }
                    className="accent-[#131314]"
                  />
                  <span>Mountain Terrain</span>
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
                  {metrics.totalCassettes} Cassettes · {metrics.footprintSqFt.toLocaleString()} sq ft
                </span>
                <span className="font-mono text-[11px] text-[#8F5B30] font-semibold">
                  Request-Only
                </span>
              </div>
              <p
                className="mt-1 font-mono text-3xl font-semibold text-[#131314] tabular-nums"
                data-testid="builder-total-jmd"
              >
                {formatMoney(metrics.grandTotalJmd, siteSettings)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#5F6368] tabular-nums">
                {formatMoney(metrics.costPerSqFtJmd, siteSettings)} / sq ft · ~{metrics.materialsSummary.estimatedShopDays} mill days ·{' '}
                {(metrics.materialsSummary.totalWeightLbs / 2000).toFixed(1)} tons total
              </p>
              {siteSettings.currencyCode !== 'JMD' && (
                <p className="mt-1 text-[10px] font-mono text-[#8F5B30]">
                  Display currency: {siteSettings.currencyCode} (
                  {getFxSnapshot().source === 'live'
                    ? 'Live FX'
                    : getFxSnapshot().source === 'cached'
                      ? 'Cached FX'
                      : 'Ref FX'}{' '}
                  · Yard settled in JMD)
                </p>
              )}
            </div>

            {/* Google Carbon Capsule Step Switcher */}
            <div className="px-4 pt-3.5 pb-2 bg-[#FFFFFF]">
              <div
                className="grid grid-cols-4 p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]"
                role="tablist"
                aria-label="Configurator steps"
              >
                {(
                  [
                    ['baseline', '1. Base'],
                    ['envelope', '2. Bays'],
                    ['takeoff', '3. BOM'],
                    ['export', '4. Site'],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={inspectorStep === tabId}
                    onClick={() => setInspectorStep(tabId)}
                    className={`py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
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
                              {preset.baysX}×{preset.baysZ || 1} bays
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Scale (+1 / -1 Bay) */}
                  <div className="pt-3 border-t border-[#E3E5E2]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] text-[#5F6368]">
                        Dynamic Scale (50&quot; Bays)
                      </span>
                      <span className="font-mono text-xs text-[#131314] tabular-nums">
                        {metrics.baysX}W × {metrics.baysZ || 1}D ({metrics.frontSpanIn} in)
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
                        disabled={config.presetId === 'one-piece'}
                        className={`px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer disabled:opacity-40 transition-colors ${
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
                              onClick={() => {
                                onSelectInteriorLayout(opt.id);
                                if (opt.id !== 'open') {
                                  setBuilderSubMode('house');
                                  setLayers((prev) => ({ ...prev, interior: true, cutaway: true }));
                                }
                              }}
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
                    ).map(([key, label]) => (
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

                  {/* Export CAD / Branded PDF Actions */}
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
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Primary Google Carbon Footer Actions */}
          <div className="p-4 border-t border-[#E3E5E2] bg-[#EFF1EE] space-y-2.5">
            <button
              type="button"
              onClick={onRequestBuild}
              className="w-full py-3 px-4 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
            >
              Submit Requisition Request ({siteSettings.currencyCode} · No Card)
            </button>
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
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D6D9D5] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Download PDF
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
          </div>
        </div>
        )}
      </div>

      {/* Collapsible ASCE 7-22 / JBC Structural Engineering PE Worksheet */}
      <div ref={pePanelAnchorRef} className="scroll-mt-24">
        {(showPeCalcs || (builderSubMode === 'house' && layers.cutaway)) && (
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
