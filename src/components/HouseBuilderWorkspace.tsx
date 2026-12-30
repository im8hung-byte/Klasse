import { useState } from 'react';
import {
  Box,
  Compass,
  Download,
  Eye,
  Factory,
  Layers,
  Minus,
  Mountain,
  Play,
  Plus,
  Printer,
  Scissors,
  Sun,
} from 'lucide-react';
import {
  ConfigState,
  evaluateHillsideSite,
  FloorType,
  generateFloorplanDxf,
  HOUSE_PRESETS,
  HouseMetrics,
  PIECE_CATALOGUE,
  PresetId,
  SitePlacementMode,
  SpecSystemId,
  SunPresetId,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import {
  BuilderLayerVisibility,
  CameraViewMode,
  HouseViewport3D,
} from './HouseViewport3D';
import { HOUSE_MEDIA, PRESET_EXTERIOR_PHOTOS } from '../lib/mediaAssets';

interface HouseBuilderWorkspaceProps {
  config: ConfigState;
  metrics: HouseMetrics;
  selectedBayLabel: string | null;
  onSelectPreset: (presetId: PresetId) => void;
  onSelectSpecSystem: (spec: SpecSystemId) => void;
  onResizeBays: (deltaX: number, deltaZ: number) => void;
  onCycleFloor: () => void;
  onToggleUpper: () => void;
  onToggleRoof: () => void;
  onClickBay: (side: WallSide, index: number) => void;
  onSetBayType: (side: WallSide, index: number, type: WallBayType) => void;
  onToggleAllowance: (key: keyof ConfigState['allowances']) => void;
  onRequestBuild: () => void;
  onSendToFactory?: () => void;
  isStaff?: boolean;
  siteSettings: SiteSettings;
}

const SUN_OPTIONS: { id: SunPresetId; label: string }[] = [
  { id: 'morning', label: 'Morning 08:30' },
  { id: 'midday', label: 'Midday 12:30' },
  { id: 'golden', label: 'Golden 17:15' },
  { id: 'dusk', label: 'Dusk 18:45' },
];

const CAMERA_OPTIONS: { id: CameraViewMode; label: string }[] = [
  { id: 'perspective', label: 'Perspective' },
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
  onSelectPreset,
  onSelectSpecSystem,
  onResizeBays,
  onCycleFloor,
  onToggleUpper,
  onToggleRoof,
  onClickBay,
  onSetBayType,
  onToggleAllowance,
  onRequestBuild,
  onSendToFactory,
  isStaff = false,
  siteSettings,
}: HouseBuilderWorkspaceProps) {
  const [builderSubMode, setBuilderSubMode] = useState<'house' | 'site' | 'photo'>('house');
  const [inspectorStep, setInspectorStep] = useState<'baseline' | 'envelope' | 'takeoff' | 'export'>('baseline');
  const [activeSide, setActiveSide] = useState<WallSide>('front');
  const [sunPreset, setSunPreset] = useState<SunPresetId>('golden');
  const [cameraView, setCameraView] = useState<CameraViewMode>('perspective');
  const [placementMode, setPlacementMode] = useState<SitePlacementMode>('hillside');
  const [hillsidePitchDeg, setHillsidePitchDeg] = useState<number>(22);
  const [assemblyTrigger, setAssemblyTrigger] = useState<number>(0);
  const [factoryNotice, setFactoryNotice] = useState<string | null>(null);
  const [layers, setLayers] = useState<BuilderLayerVisibility>({
    lower: true,
    clerestory: true,
    roof: true,
    terrain: true,
    interior: true,
    cutaway: false,
  });

  const siteCheck = evaluateHillsideSite(
    hillsidePitchDeg,
    config.floorType,
    metrics.baysX,
    metrics.baysZ,
  );

  const activePreset = HOUSE_PRESETS[config.presetId];
  const availableSides: WallSide[] =
    config.walls.right.length > 0 ? ['front', 'right', 'rear', 'left'] : ['front'];
  const currentSideBays = config.walls[activeSide] ?? config.walls.front;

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

  const handlePushToFactory = () => {
    if (!onSendToFactory) return;
    onSendToFactory();
    setFactoryNotice(
      `Work order queued in ${siteSettings.millName} (${metrics.totalCassettes} cassettes · ${formatMoney(metrics.grandTotalJmd, siteSettings)}).`,
    );
  };

  const activePhotoAsset = layers.cutaway
    ? HOUSE_MEDIA.cutawayLiving
    : PRESET_EXTERIOR_PHOTOS[config.presetId] ?? HOUSE_MEDIA.baseFlagship;

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 space-y-4">
      {/* Dark Architectural Studio Context Bar */}
      <div className="bg-[#0D1114] text-[#F4F3F0] rounded-lg border border-white/10 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-white leading-tight">
              3D House &amp; Site Configurator
            </h1>
            <p className="font-mono text-xs text-[#C5834B] tabular-nums mt-0.5">
              {activePreset.name} · {metrics.baysX} × {metrics.baysZ || 1} Bays · {metrics.frontSpanFt} ft span ·{' '}
              {config.specSystem === 'locked-timber' ? '50×90 Locked Timber' : '50×98 Live Spec'}
            </p>
          </div>
        </div>

        {/* Mode Switch + Cutaway + Assembly */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#161C21] p-1 rounded-md border border-white/10" role="tablist" aria-label="Builder mode">
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'house'}
              onClick={() => setBuilderSubMode('house')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                builderSubMode === 'house'
                  ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                  : 'text-[#C7C2B9] hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              Interactive 3D
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'photo'}
              onClick={() => setBuilderSubMode('photo')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                builderSubMode === 'photo'
                  ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                  : 'text-[#C7C2B9] hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Photorealistic Render
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={builderSubMode === 'site'}
              onClick={() => setBuilderSubMode('site')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                builderSubMode === 'site'
                  ? 'bg-[#C5834B] text-[#0D1114] font-semibold'
                  : 'text-[#C7C2B9] hover:text-white'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" aria-hidden="true" />
              Site &amp; Foundation
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setLayers((prev) => ({ ...prev, cutaway: !prev.cutaway }))
            }
            aria-pressed={layers.cutaway}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              layers.cutaway
                ? 'bg-[#1C3D32] text-white border-[#2E6250]'
                : 'bg-[#161C21] text-[#D8D4CC] border-white/15 hover:border-[#C5834B]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            Cutaway
          </button>

          <button
            type="button"
            onClick={() => {
              setBuilderSubMode('house');
              setAssemblyTrigger((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#161C21] border border-white/15 text-[#D8D4CC] hover:border-[#C5834B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            Watch Go Up
          </button>
        </div>
      </div>

      {factoryNotice && (
        <div
          role="status"
          className="bg-[#1C3D32] text-[#F4F3F0] rounded-md px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <span>{factoryNotice}</span>
          <button
            type="button"
            onClick={() => setFactoryNotice(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split-Screen 3D CAD Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 Cols: 3D Viewport / Photorealistic Studio Plate + Bottom Layer & Sun Bar */}
        <div className="lg:col-span-8 flex flex-col rounded-lg overflow-hidden border border-[#E3E1DB] bg-white">
          <div className="h-[430px] sm:h-[520px] lg:h-[560px] w-full relative bg-[#0D1114]">
            {builderSubMode === 'photo' ? (
              <div className="w-full h-full relative">
                <img
                  src={activePhotoAsset.src}
                  alt={activePhotoAsset.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1114]/90 via-[#0D1114]/45 to-transparent p-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] text-[#C5834B]">
                      PHOTOREALISTIC ARCHITECTURAL STUDY · {activePreset.name.toUpperCase()}
                    </p>
                    <p className="text-xs text-[#E4DFD6] mt-0.5 max-w-xl">
                      {activePhotoAsset.caption}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBuilderSubMode('house')}
                    className="px-3.5 py-2 rounded-md text-xs font-semibold bg-[#C5834B] text-[#0D1114] hover:bg-[#D4935B] cursor-pointer whitespace-nowrap"
                  >
                    Return to Live 3D Orbit
                  </button>
                </div>
              </div>
            ) : (
              <HouseViewport3D
                config={config}
                sunPreset={sunPreset}
                cameraView={cameraView}
                layers={layers}
                placementMode={placementMode}
                hillsidePitchDeg={hillsidePitchDeg}
                foundationOnly={builderSubMode === 'site'}
                onClickBay={onClickBay}
                selectedBayLabel={selectedBayLabel}
                assemblyTrigger={assemblyTrigger}
              />
            )}
          </div>

          {/* Bottom CAD Controls Strip: Camera + Sun Study + Layer Visibility */}
          <div className="border-t border-[#E3E1DB] bg-[#F8F7F4] px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Camera views">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#57534E] mr-1">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  View
                </span>
                {CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraView(cam.id)}
                    className={`px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      cameraView === cam.id
                        ? 'bg-[#1C1917] text-[#F7F4EE] border-[#1C1917]'
                        : 'bg-white text-[#44403C] border-[#D8D1C4] hover:border-[#1C1917]'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sun lighting">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#57534E] mr-1">
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Sun
                </span>
                {SUN_OPTIONS.map((sun) => (
                  <button
                    key={sun.id}
                    type="button"
                    onClick={() => setSunPreset(sun.id)}
                    className={`px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      sunPreset === sun.id
                        ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                        : 'bg-white text-[#44403C] border-[#D8D1C4] hover:border-[#1C1917]'
                    }`}
                  >
                    {sun.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-[#EAE5DA] text-xs text-[#292524]">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#57534E]">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Layers
              </span>
              {(
                [
                  ['lower', 'Lower Cassettes'],
                  ['clerestory', 'Clerestory'],
                  ['roof', 'Roof (Zinc)'],
                  ['interior', 'Interior'],
                  ['terrain', 'Terrain'],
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
                    className="accent-[#173B31]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 Cols: 4-Step Architectural Inspector Panel */}
        <div className="lg:col-span-4 bg-white border border-[#DCD5C8] flex flex-col justify-between">
          <div>
            {/* Live Price Header */}
            <div className="p-5 border-b border-[#ECE7DD] bg-[#FAF8F3]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-xs text-[#57534E]">
                  {metrics.totalCassettes} Cassettes · {metrics.footprintSqFt.toLocaleString()} sq ft
                </span>
                <span className="font-mono text-xs text-[#173B31] font-medium">
                  Request-Only
                </span>
              </div>
              <p
                className="mt-1 font-mono text-3xl font-medium text-[#1C1917] tabular-nums"
                data-testid="builder-total-jmd"
              >
                {formatMoney(metrics.grandTotalJmd, siteSettings)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#57534E] tabular-nums">
                {formatMoney(metrics.costPerSqFtJmd, siteSettings)} / sq ft · ~{metrics.materialsSummary.estimatedShopDays} mill days ·{' '}
                {(metrics.materialsSummary.totalWeightLbs / 2000).toFixed(1)} tons total
              </p>
            </div>

            {/* 4-Step Workflow Tabs */}
            <div
              className="grid grid-cols-4 border-b border-[#ECE7DD] bg-[#F7F4EE]"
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
                  className={`py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                    inspectorStep === tabId
                      ? 'border-[#173B31] text-[#173B31] bg-white'
                      : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Step Body */}
            <div className="p-5 space-y-5 max-h-[420px] overflow-y-auto">
              {inspectorStep === 'baseline' && (
                <>
                  {/* Spec System */}
                  <div>
                    <p className="font-mono text-[11px] text-[#57534E] mb-2">
                      Structural Specification
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectSpecSystem('locked-timber')}
                        className={`px-2.5 py-2 text-xs font-medium border text-left transition-colors cursor-pointer ${
                          config.specSystem === 'locked-timber'
                            ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                            : 'bg-white text-[#292524] border-[#D8D1C4]'
                        }`}
                      >
                        <span className="block font-medium">Locked Timber</span>
                        <span className="block font-mono text-[10px] opacity-80">50×90 · Zero Steel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSpecSystem('jackshill-live')}
                        className={`px-2.5 py-2 text-xs font-medium border text-left transition-colors cursor-pointer ${
                          config.specSystem === 'jackshill-live'
                            ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                            : 'bg-white text-[#292524] border-[#D8D1C4]'
                        }`}
                      >
                        <span className="block font-medium">{siteSettings.brandName} Live</span>
                        <span className="block font-mono text-[10px] opacity-80">50×98 · 3" Tubes</span>
                      </button>
                    </div>
                  </div>

                  {/* Presets */}
                  <div>
                    <p className="font-mono text-[11px] text-[#57534E] mb-2">
                      Architectural Configuration
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(HOUSE_PRESETS) as PresetId[]).map((pid) => {
                        const preset = HOUSE_PRESETS[pid];
                        const active = config.presetId === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => onSelectPreset(pid)}
                            className={`px-2.5 py-2 text-left border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1C1917] text-[#F7F4EE] border-[#1C1917]'
                                : 'bg-white text-[#292524] border-[#D8D1C4] hover:border-[#1C1917]'
                            }`}
                          >
                            <span className="block text-xs font-medium">{preset.name}</span>
                            <span className="block font-mono text-[10px] opacity-75">
                              {preset.baysX}×{preset.baysZ || 1} bays
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Scale (+1 / -1 Bay) */}
                  <div className="pt-3 border-t border-[#ECE7DD]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] text-[#57534E]">
                        Dynamic Scale (50" Bays)
                      </span>
                      <span className="font-mono text-xs text-[#1C1917] tabular-nums">
                        {metrics.baysX}W × {metrics.baysZ || 1}D ({metrics.frontSpanIn} in)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center justify-between border border-[#D8D1C4] px-2 py-1.5">
                        <span className="text-xs text-[#57534E]">Width</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onResizeBays(-1, 0)}
                            aria-label="Remove 1 width bay"
                            className="p-1 border border-[#D8D1C4] hover:bg-[#EFECE4] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onResizeBays(1, 0)}
                            aria-label="Add 1 width bay"
                            className="p-1 border border-[#D8D1C4] hover:bg-[#EFECE4] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between border border-[#D8D1C4] px-2 py-1.5">
                        <span className="text-xs text-[#57534E]">Depth</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onResizeBays(0, -1)}
                            disabled={metrics.baysZ === 0}
                            aria-label="Remove 1 depth bay"
                            className="p-1 border border-[#D8D1C4] hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onResizeBays(0, 1)}
                            disabled={metrics.baysZ === 0}
                            aria-label="Add 1 depth bay"
                            className="p-1 border border-[#D8D1C4] hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Floor / Upper / Roof Toggles */}
                  <div className="pt-3 border-t border-[#ECE7DD] space-y-2">
                    <button
                      type="button"
                      onClick={onCycleFloor}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs border border-[#D8D1C4] hover:border-[#1C1917] cursor-pointer"
                    >
                      <span className="text-[#57534E]">Foundation</span>
                      <span className="font-medium text-[#1C1917]">{FLOOR_LABELS[config.floorType]}</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={onToggleUpper}
                        className={`px-3 py-2 text-xs font-medium border cursor-pointer ${
                          config.upperRow
                            ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                            : 'bg-white text-[#292524] border-[#D8D1C4]'
                        }`}
                      >
                        Upper Row: {config.upperRow ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={onToggleRoof}
                        disabled={config.presetId === 'one-piece'}
                        className={`px-3 py-2 text-xs font-medium border cursor-pointer disabled:opacity-40 ${
                          config.roofOn
                            ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                            : 'bg-white text-[#292524] border-[#D8D1C4]'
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
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] text-[#57534E]">
                      Bay-Swap Inspector Rail
                    </p>
                    <div className="flex items-center gap-1">
                      {availableSides.map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setActiveSide(side)}
                          className={`px-2 py-1 text-[11px] capitalize border cursor-pointer ${
                            activeSide === side
                              ? 'bg-[#1C1917] text-[#F7F4EE] border-[#1C1917]'
                              : 'bg-white text-[#57534E] border-[#D8D1C4]'
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {currentSideBays.map((code, idx) => (
                      <div
                        key={`${activeSide}-${idx}`}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F0ECE3]"
                      >
                        <span className="font-mono text-xs text-[#292524] tabular-nums">
                          Bay {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          {QUICK_WALL_TYPES.map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => onSetBayType(activeSide, idx, t)}
                              aria-label={`Set ${activeSide} bay ${idx + 1} to ${PIECE_CATALOGUE[t].name}`}
                              className={`px-2 py-1 font-mono text-[11px] border cursor-pointer transition-colors ${
                                code === t
                                  ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                                  : 'bg-white text-[#57534E] border-[#DDD6C8] hover:border-[#1C1917]'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
                    Infill ratio: {metrics.infillRatios.solidPct}% Solid · {metrics.infillRatios.louverPct}% Louvers ·{' '}
                    {metrics.infillRatios.glazedAndDoorPct}% Glazed/Door
                  </p>
                </>
              )}

              {inspectorStep === 'takeoff' && (
                <>
                  {/* Material Takeoff Grid */}
                  <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                    <div className="bg-[#F7F4EE] border border-[#E5DFD3] p-2.5">
                      <span className="block text-base font-medium text-[#1C1917]">
                        {metrics.materialsSummary.plywoodSheets}
                      </span>
                      <span className="text-[11px] text-[#57534E]">Plywood sheets</span>
                    </div>
                    <div className="bg-[#F7F4EE] border border-[#E5DFD3] p-2.5">
                      <span className="block text-base font-medium text-[#1C1917]">
                        {metrics.materialsSummary.timberSticks2x4x16}
                      </span>
                      <span className="text-[11px] text-[#57534E]">Sticks 2×4×16</span>
                    </div>
                    <div className="bg-[#F7F4EE] border border-[#E5DFD3] p-2.5">
                      <span className="block text-base font-medium text-[#1C1917]">
                        {metrics.materialsSummary.edgeBolts}
                      </span>
                      <span className="text-[11px] text-[#57534E]">Concealed edge bolts</span>
                    </div>
                    <div className="bg-[#F7F4EE] border border-[#E5DFD3] p-2.5">
                      <span className="block text-base font-medium text-[#1C1917]">
                        {metrics.materialsSummary.zincSheets}
                      </span>
                      <span className="text-[11px] text-[#57534E]">Zinc roof panels</span>
                    </div>
                  </div>

                  {/* Line-by-line JMD BOM */}
                  <ul className="space-y-1.5 text-xs border-t border-[#ECE7DD] pt-3">
                    {metrics.bomItems.map((line) => (
                      <li key={line.label} className="flex items-baseline justify-between gap-2">
                        <span className="text-[#44403C]">
                          {line.quantity > 1 ? `${line.quantity} × ` : ''}
                          {line.label}
                        </span>
                        <span className="font-mono text-[#1C1917] tabular-nums shrink-0">
                          {formatMoney(line.subtotalJmd, siteSettings)}
                        </span>
                      </li>
                    ))}
                    {metrics.gctTaxJmd > 0 && (
                      <li className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#ECE7DD] font-medium">
                        <span>{siteSettings.taxLabel} ({siteSettings.taxRatePct}%)</span>
                        <span className="font-mono tabular-nums">{formatMoney(metrics.gctTaxJmd, siteSettings)}</span>
                      </li>
                    )}
                  </ul>

                  {/* Unpriced Site Allowances */}
                  <div className="pt-3 border-t border-[#ECE7DD] space-y-1.5 text-xs">
                    <p className="font-mono text-[11px] text-[#57534E]">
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
                      <label key={key} className="flex items-center gap-2 cursor-pointer text-[#292524]">
                        <input
                          type="checkbox"
                          checked={config.allowances[key]}
                          onChange={() => onToggleAllowance(key)}
                          className="accent-[#173B31]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}

              {inspectorStep === 'export' && (
                <>
                  {/* Relocate & Hillside Pitch Controls (Guide 21 & 24) */}
                  <div>
                    <p className="font-mono text-[11px] text-[#57534E] mb-2">
                      Relocate / Context Mode
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['hillside', 'deck', 'fence'] as SitePlacementMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPlacementMode(mode)}
                          className={`px-2 py-1.5 text-xs font-medium capitalize border cursor-pointer ${
                            placementMode === mode
                              ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                              : 'bg-white text-[#292524] border-[#D8D1C4]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="hillside-pitch-slider" className="text-[#57534E]">
                        Hillside Slope Pitch
                      </label>
                      <span className="font-mono font-medium text-[#1C1917] tabular-nums">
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
                      className="w-full accent-[#173B31]"
                    />
                  </div>

                  {/* Slope & Engineering Checks (Guide 24) */}
                  <div className="space-y-2 border-t border-[#ECE7DD] pt-3 text-xs">
                    <p className="font-mono text-[11px] text-[#57534E]">
                      {siteSettings.locationLabel} · Structural &amp; Site Checks
                    </p>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#44403C]">Slope Analysis ({siteCheck.pitchDeg}°)</span>
                      <span
                        className={`font-mono font-medium ${
                          siteCheck.slopeStatus === 'PASS' ? 'text-[#173B31]' : 'text-[#9A3412]'
                        }`}
                      >
                        {siteCheck.slopeStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#57534E]">{siteCheck.slopeNote}</p>
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span className="text-[#44403C]">Soil Bearing Capacity</span>
                      <span className="font-mono font-medium text-[#173B31]">{siteCheck.bearingStatus}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#44403C]">Mono-Slope Rear Drainage</span>
                      <span className="font-mono font-medium text-[#173B31]">{siteCheck.drainageStatus}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#44403C]">2-Person Track Carry</span>
                      <span
                        className={`font-mono font-medium ${
                          siteCheck.carryStatus === 'PASS' ? 'text-[#173B31]' : 'text-[#9A3412]'
                        }`}
                      >
                        {siteCheck.carryStatus}
                      </span>
                    </div>
                  </div>

                  {/* Export CAD / Print Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#ECE7DD]">
                    <button
                      type="button"
                      onClick={handleExportDxf}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#EFECE4] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Export CAD (.DXF)
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D1C4] text-[#292524] hover:border-[#1C1917] cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      Print Spec PDF
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Primary Footer Actions */}
          <div className="p-4 border-t border-[#ECE7DD] bg-[#FAF8F3] space-y-2">
            <button
              type="button"
              onClick={onRequestBuild}
              className="w-full py-2.5 px-4 text-xs font-medium bg-[#1C1917] text-[#F7F4EE] hover:bg-[#173B31] transition-colors cursor-pointer"
            >
              Submit Requisition Request ({siteSettings.currencyCode} · No Card)
            </button>
            <div className="grid grid-cols-2 gap-2">
              {isStaff && onSendToFactory ? (
                <button
                  type="button"
                  onClick={handlePushToFactory}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium border border-[#15372C] text-[#15372C] hover:bg-[#15372C] hover:text-[#FAF9F6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Factory className="w-3.5 h-3.5" aria-hidden="true" />
                  Queue in Mill
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium border border-[#DBD6CA] text-[#2E2B27] hover:border-[#141311] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Print Spec PDF
                </button>
              )}
              <button
                type="button"
                onClick={handleExportDxf}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium border border-[#DBD6CA] text-[#2E2B27] hover:border-[#141311] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Download DXF
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
