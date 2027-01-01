import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Eye,
  EyeOff,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ConfigState,
  FLOOR_VARIANT_META,
  FloorBayType,
  HOUSE_PRESETS,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  ROOF_VARIANT_META,
  RoofBayType,
  SitePlacementMode,
  SunPresetId,
  UPPER_VARIANT_META,
  UpperBayType,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';
import {
  CassetteSlotKind,
  computeGenieVector,
  getDockIndexForSlot,
  getInvariantCassetteDims,
  getPresetRealityCapability,
  getRealityFacadePlane,
  REALITY_DOCK_CASSETTES,
  RealityDockItem,
} from '../lib/cassetteSwaps';
import {
  CASSETTE_STUDIO_PHOTOS,
  PRESET_EXTERIOR_PHOTOS,
  REALITY_ORBIT_FRAMES,
  REALITY_SPECIAL_VIEWS,
} from '../lib/mediaAssets';
import {
  clampPanPercent,
  clampZoomLevel,
  computeDragStationStep,
  computeHomographyMatrix3d,
  projectImageCoordToCoverViewport,
  projectQuadToCoverViewportPx,
} from '../lib/realityOrbit';
import {
  BuilderLayerVisibility,
  CameraViewMode,
  HouseViewport3D,
} from './HouseViewport3D';
import {
  FloorCassetteFace,
  LowerCassetteFace,
  RoofCassetteFace,
  UpperCassetteFace,
} from './RealityCassetteFaces';

export type RealityViewMode = 'orbit' | 'aerial' | 'inside' | 'cutaway' | 'dusk';

interface RealityViewport360Props {
  config: ConfigState;
  sunPreset: SunPresetId;
  viewMode: RealityViewMode;
  onChangeViewMode: (mode: RealityViewMode) => void;
  onClickBay: (side: WallSide, index: number) => void;
  onSetBayType?: (side: WallSide, index: number, bay: WallBayType) => void;
  onClickUpperBay?: (side: WallSide, index: number) => void;
  onSetUpperBay?: (side: WallSide, index: number, bay: UpperBayType) => void;
  onClickRoofBay?: (index: number) => void;
  onSetRoofBay?: (index: number, bay: RoofBayType) => void;
  onClickFloorBay?: (index: number) => void;
  onSetFloorBay?: (index: number, bay: FloorBayType) => void;
  onSwitchToCadMesh?: () => void;
  onSwitchToCadInside?: () => void;
  onSyncSunPreset?: (sun: SunPresetId) => void;
  onChangeCameraView?: (view: CameraViewMode) => void;
  onRequestPhotoMode?: () => void;
  onEngineActiveChange?: (isLive3D: boolean) => void;
  layers?: BuilderLayerVisibility;
  cameraView?: CameraViewMode;
  useExplicitCameraView?: boolean;
  placementMode?: SitePlacementMode;
  hillsidePitchDeg?: number;
  foundationOnly?: boolean;
  assemblyTrigger?: number;
  explodedFactor?: number;
  forceLive3D?: boolean;
  selectedBayLabel?: string | null;
}

interface ActiveGenieSwap {
  id: number;
  slotKey: string;
  slotKind: CassetteSlotKind;
  index: number;
  fromValue: string;
  toValue: string;
  outDxPx: number;
  outDyPx: number;
  outSkewDeg: number;
  inDxPx: number;
  inDyPx: number;
  inSkewDeg: number;
  outDockIdx: number;
  inDockIdx: number;
}

const BAY_LABELS: Record<WallBayType, string> = {
  SO: 'Solid Cedar Ply',
  GL: 'Full-Height Glass',
  LV: 'Cedar Louvers',
  DR: 'Inset Cedar Door',
  SV: 'Service Utility',
};

const SUN_GRADE_FILTER: Record<SunPresetId, string> = {
  morning: 'none',
  midday: 'brightness(1.03) contrast(1.02)',
  golden: 'brightness(1.01) contrast(1.03) saturate(1.05)',
  dusk: 'brightness(0.78) contrast(1.1) saturate(0.94)',
};

const MULTI_SIDE_ORBIT: readonly { side: WallSide; label: string; compass: string; angleDeg: number }[] = [
  { side: 'front', label: 'Front · S', compass: 'S · 0°', angleDeg: 0 },
  { side: 'right', label: 'Right · E', compass: 'E · 90°', angleDeg: 90 },
  { side: 'rear', label: 'Rear · N', compass: 'N · 180°', angleDeg: 180 },
  { side: 'left', label: 'Left · W', compass: 'W · 270°', angleDeg: 270 },
];

const GENIE_DURATION_MS = 640;

export function RealityViewport360({
  config,
  sunPreset,
  viewMode,
  onChangeViewMode,
  onClickBay,
  onSetBayType,
  onClickUpperBay,
  onSetUpperBay,
  onClickRoofBay,
  onSetRoofBay,
  onClickFloorBay,
  onSetFloorBay,
  onSwitchToCadInside,
  onSyncSunPreset,
  onChangeCameraView,
  onRequestPhotoMode,
  onEngineActiveChange,
  layers,
  cameraView,
  useExplicitCameraView = false,
  placementMode = 'hillside',
  hillsidePitchDeg = 6,
  foundationOnly = false,
  assemblyTrigger = 0,
  explodedFactor = 0,
  forceLive3D = false,
  selectedBayLabel,
}: RealityViewport360Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [stationIndex, setStationIndex] = useState<number>(0);
  const [presetSideIndex, setPresetSideIndex] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);
  const [showAllCassettes, setShowAllCassettes] = useState<boolean>(false);
  const [compareCurtain, setCompareCurtain] = useState<boolean>(false);
  const [comparePct, setComparePct] = useState<number>(56);
  const [viewEngineOverride, setViewEngineOverride] = useState<'auto' | 'photo' | 'live3d'>('auto');
  const [equippedDock, setEquippedDock] = useState<RealityDockItem | null>(null);
  const [dockUpperVariant, setDockUpperVariant] = useState<UpperBayType>('UL');
  const [dockRoofVariant, setDockRoofVariant] = useState<RoofBayType>('SK');
  const [dockFloorVariant, setDockFloorVariant] = useState<FloorBayType>('CD');
  const [hoveredDockIdx, setHoveredDockIdx] = useState<number | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<{
    kind: CassetteSlotKind;
    index: number;
    code: string;
    title: string;
    dims: string;
  } | null>(null);
  const [bouncingDockIdxs, setBouncingDockIdxs] = useState<number[]>([]);
  const [activeSwaps, setActiveSwaps] = useState<Record<string, ActiveGenieSwap>>({});
  const [lockedSlots, setLockedSlots] = useState<Record<string, number>>({});
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({ w: 920, h: 580 });
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [hudHidden, setHudHidden] = useState<boolean>(false);

  const swapSeqRef = useRef<number>(0);
  const dragRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    accumDx: number;
    startPanX: number;
    startPanY: number;
    startClientX: number;
    startClientY: number;
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    accumDx: 0,
    startPanX: 0,
    startPanY: 0,
    startClientX: 0,
    startClientY: 0,
  });
  const wheelAccumRef = useRef<number>(0);

  const isBaseFullOrbit = config.presetId === 'base';
  const isMultiSidePreset = !isBaseFullOrbit && config.walls.right.length > 0;
  const activePreset = HOUSE_PRESETS[config.presetId];
  const presetPlate = PRESET_EXTERIOR_PHOTOS[config.presetId];

  // Normalized cassette arrays for ALL 4 families (Lower, Upper, Roof, Floor)
  const upperWalls = useMemo(
    () => normalizeUpperWalls(config.walls, config.upperWalls),
    [config.walls, config.upperWalls],
  );
  const roofBays = useMemo(
    () => normalizeRoofBays(config.walls.front.length, config.roofBays),
    [config.walls.front.length, config.roofBays],
  );
  const floorBays = useMemo(
    () => normalizeFloorBays(config.walls.front.length, config.floorBays),
    [config.walls.front.length, config.floorBays],
  );

  // Track exact container pixel size so object-cover facade plane projection never drifts
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ w: rect.width, h: rect.height });
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  // Reset orbital state cleanly when switching presets
  useEffect(() => {
    setStationIndex(0);
    setPresetSideIndex(0);
    setAutoOrbit(false);
    setViewEngineOverride('auto');
    setCompareCurtain(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredSlot(null);
    setActiveSwaps({});
    setLockedSlots({});
  }, [config.presetId]);

  const applyZoom = (nextZoomRaw: number) => {
    const nextZoom = clampZoomLevel(nextZoomRaw);
    setZoom(nextZoom);
    if (nextZoom <= 1.02) {
      setPan({ x: 0, y: 0 });
    } else {
      setPan((prev) => ({
        x: clampPanPercent(prev.x, nextZoom),
        y: clampPanPercent(prev.y, nextZoom),
      }));
    }
  };

  // Calm auto-orbit across 360° stations (works for Base AND multi-sided presets!)
  useEffect(() => {
    if (!autoOrbit || viewMode !== 'orbit') return;
    if (!isBaseFullOrbit && !isMultiSidePreset) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAutoOrbit(false);
      return;
    }
    const timer = window.setInterval(() => {
      if (isBaseFullOrbit) {
        setStationIndex((prev) => (prev + 1) % REALITY_ORBIT_FRAMES.length);
      } else {
        setPresetSideIndex((prev) => (prev + 1) % MULTI_SIDE_ORBIT.length);
      }
    }, 2400);
    return () => window.clearInterval(timer);
  }, [autoOrbit, viewMode, isBaseFullOrbit, isMultiSidePreset]);

  // Permanently mounted photographic backdrop plates
  const mountedPlates = useMemo(() => {
    const list: { key: string; src: string; alt: string; isNativeDusk?: boolean }[] = [];
    if (isBaseFullOrbit) {
      for (const frame of REALITY_ORBIT_FRAMES) {
        list.push({ key: `orbit-${frame.id}`, src: frame.src, alt: frame.alt });
      }
      list.push({
        key: 'special-aerial',
        src: REALITY_SPECIAL_VIEWS.aerial.src,
        alt: REALITY_SPECIAL_VIEWS.aerial.alt,
      });
      list.push({
        key: 'special-dusk',
        src: REALITY_SPECIAL_VIEWS.dusk.src,
        alt: REALITY_SPECIAL_VIEWS.dusk.alt,
        isNativeDusk: true,
      });
    } else {
      list.push({
        key: `preset-${config.presetId}`,
        src: presetPlate.src,
        alt: presetPlate.alt,
      });
    }
    list.push({
      key: 'special-inside',
      src: REALITY_SPECIAL_VIEWS.inside.src,
      alt: REALITY_SPECIAL_VIEWS.inside.alt,
    });
    return list;
  }, [isBaseFullOrbit, config.presetId, presetPlate]);

  const currentStation = REALITY_ORBIT_FRAMES[stationIndex] ?? REALITY_ORBIT_FRAMES[0];
  const currentMultiSide = MULTI_SIDE_ORBIT[presetSideIndex] ?? MULTI_SIDE_ORBIT[0];

  const activePlateKey = useMemo(() => {
    if (viewMode === 'inside' || viewMode === 'cutaway') return 'special-inside';
    if (viewMode === 'aerial' && isBaseFullOrbit) return 'special-aerial';
    if (viewMode === 'dusk' && isBaseFullOrbit) return 'special-dusk';
    if (isBaseFullOrbit) return `orbit-${currentStation.id}`;
    return `preset-${config.presetId}`;
  }, [viewMode, isBaseFullOrbit, currentStation.id, config.presetId]);

  // Active perspective-mapped facade plane for the live 4-band cassette stage
  const facadePlane = useMemo(() => {
    if (viewMode === 'inside' || viewMode === 'cutaway') return null;
    const overrideSide: WallSide | undefined = isMultiSidePreset ? currentMultiSide.side : undefined;
    return getRealityFacadePlane(config.presetId, currentStation.id, viewMode, overrideSide);
  }, [config.presetId, currentStation.id, viewMode, isMultiSidePreset, currentMultiSide.side]);

  const activeSide: WallSide = facadePlane?.wallSide ?? (isMultiSidePreset ? currentMultiSide.side : 'front');
  const activeLowerBays: WallBayType[] = config.walls[activeSide]?.length
    ? config.walls[activeSide]
    : config.walls.front;
  const activeUpperBays: UpperBayType[] = upperWalls[activeSide]?.length
    ? upperWalls[activeSide]
    : upperWalls.front;
  const bayCount = Math.max(1, activeLowerBays.length);
  const activeRoofBays: RoofBayType[] = useMemo(
    () => normalizeRoofBays(bayCount, roofBays),
    [bayCount, roofBays],
  );
  const activeFloorBays: FloorBayType[] = useMemo(
    () => normalizeFloorBays(bayCount, floorBays),
    [bayCount, floorBays],
  );

  const HOMO_W = 400;
  const HOMO_H = 260;

  // Project the 4-band facade plane through exact object-cover viewport coordinates + 4-corner matrix3d homography
  const projectedStage = useMemo(() => {
    if (!facadePlane) return null;
    const totalImgH = Math.max(
      1,
      facadePlane.floorTopPct + facadePlane.floorHeightPct - facadePlane.roofTopPct,
    );
    const tl = projectImageCoordToCoverViewport(
      facadePlane.leftPct,
      facadePlane.roofTopPct,
      containerSize.w,
      containerSize.h,
      16 / 9,
    );
    const br = projectImageCoordToCoverViewport(
      facadePlane.leftPct + facadePlane.widthPct,
      facadePlane.floorTopPct + facadePlane.floorHeightPct,
      containerSize.w,
      containerSize.h,
      16 / 9,
    );
    const homographyMatrix = facadePlane.quad
      ? computeHomographyMatrix3d(
          HOMO_W,
          HOMO_H,
          projectQuadToCoverViewportPx(facadePlane.quad, containerSize.w, containerSize.h, 16 / 9),
        )
      : null;

    return {
      leftPct: tl.xPct,
      topPct: tl.yPct,
      widthPct: Math.max(8, br.xPct - tl.xPct),
      heightPct: Math.max(10, br.yPct - tl.yPct),
      homographyMatrix,
      roofSharePct: (facadePlane.roofHeightPct / totalImgH) * 100,
      upperSharePct: (facadePlane.upperHeightPct / totalImgH) * 100,
      lowerSharePct: (facadePlane.lowerHeightPct / totalImgH) * 100,
      floorSharePct: (facadePlane.floorHeightPct / totalImgH) * 100,
    };
  }, [facadePlane, containerSize.w, containerSize.h]);

  // Project optional adjacent 3/4 flank wall (Base Hero 3/4 Left Flank & Square 40x40 Left Wall)
  const secondaryPlane = facadePlane?.secondaryPlane ?? null;
  const secondarySide: WallSide | null = secondaryPlane?.wallSide ?? null;
  const secondaryLowerBays: WallBayType[] = secondarySide
    ? config.walls[secondarySide]
    : [];
  const secondaryUpperBays: UpperBayType[] = secondarySide
    ? upperWalls[secondarySide]
    : [];
  const projectedSecondaryStage = useMemo(() => {
    if (!secondaryPlane || secondaryLowerBays.length === 0) return null;
    const totalImgH = Math.max(
      1,
      secondaryPlane.floorTopPct + secondaryPlane.floorHeightPct - secondaryPlane.roofTopPct,
    );
    const tl = projectImageCoordToCoverViewport(
      secondaryPlane.leftPct,
      secondaryPlane.roofTopPct,
      containerSize.w,
      containerSize.h,
      16 / 9,
    );
    const br = projectImageCoordToCoverViewport(
      secondaryPlane.leftPct + secondaryPlane.widthPct,
      secondaryPlane.floorTopPct + secondaryPlane.floorHeightPct,
      containerSize.w,
      containerSize.h,
      16 / 9,
    );
    const homographyMatrix = secondaryPlane.quad
      ? computeHomographyMatrix3d(
          HOMO_W,
          HOMO_H,
          projectQuadToCoverViewportPx(secondaryPlane.quad, containerSize.w, containerSize.h, 16 / 9),
        )
      : null;

    return {
      leftPct: tl.xPct,
      topPct: tl.yPct,
      widthPct: Math.max(6, br.xPct - tl.xPct),
      heightPct: Math.max(10, br.yPct - tl.yPct),
      homographyMatrix,
      roofSharePct: (secondaryPlane.roofHeightPct / totalImgH) * 100,
      upperSharePct: (secondaryPlane.upperHeightPct / totalImgH) * 100,
      lowerSharePct: (secondaryPlane.lowerHeightPct / totalImgH) * 100,
      floorSharePct: (secondaryPlane.floorHeightPct / totalImgH) * 100,
    };
  }, [secondaryPlane, secondaryLowerBays.length, containerSize.w, containerSize.h]);

  // Detect ANY cassette change (from direct viewport click OR Inspector Rail) and fire macOS OS X Genie animation!
  const prevStateRef = useRef<{
    presetId: string;
    side: WallSide;
    lower: WallBayType[];
    upper: UpperBayType[];
    roof: RoofBayType[];
    floor: FloorBayType[];
  } | null>(null);

  useEffect(() => {
    const prev = prevStateRef.current;
    const nextSnapshot = {
      presetId: config.presetId,
      side: activeSide,
      lower: [...activeLowerBays],
      upper: [...activeUpperBays],
      roof: [...activeRoofBays],
      floor: [...activeFloorBays],
    };

    if (
      !prev ||
      prev.presetId !== nextSnapshot.presetId ||
      prev.side !== nextSnapshot.side ||
      prev.lower.length !== nextSnapshot.lower.length ||
      !projectedStage
    ) {
      prevStateRef.current = nextSnapshot;
      return;
    }

    const newSwaps: ActiveGenieSwap[] = [];
    const triggerSwap = (
      slotKind: CassetteSlotKind,
      index: number,
      fromValue: string,
      toValue: string,
      bandCenterYFraction: number,
    ) => {
      const bayCenterXPct =
        projectedStage.leftPct + ((index + 0.5) / bayCount) * projectedStage.widthPct;
      const bayCenterYPct =
        projectedStage.topPct + bandCenterYFraction * projectedStage.heightPct;
      const outDockIdx = getDockIndexForSlot(slotKind, fromValue);
      const inDockIdx = getDockIndexForSlot(slotKind, toValue);
      const outVec = computeGenieVector(bayCenterXPct, bayCenterYPct, outDockIdx);
      const inVec = computeGenieVector(bayCenterXPct, bayCenterYPct, inDockIdx);

      swapSeqRef.current += 1;
      newSwaps.push({
        id: swapSeqRef.current,
        slotKey: `${slotKind}-${index}`,
        slotKind,
        index,
        fromValue,
        toValue,
        outDxPx: Math.round((outVec.dxPct / 100) * containerSize.w),
        outDyPx: Math.round((outVec.dyPct / 100) * containerSize.h),
        outSkewDeg: outVec.skewDeg,
        inDxPx: Math.round((inVec.dxPct / 100) * containerSize.w),
        inDyPx: Math.round((inVec.dyPct / 100) * containerSize.h),
        inSkewDeg: inVec.skewDeg,
        outDockIdx,
        inDockIdx,
      });
    };

    const roofMid = (projectedStage.roofSharePct * 0.5) / 100;
    const upperMid = (projectedStage.roofSharePct + projectedStage.upperSharePct * 0.5) / 100;
    const lowerMid =
      (projectedStage.roofSharePct +
        projectedStage.upperSharePct +
        projectedStage.lowerSharePct * 0.5) /
      100;
    const floorMid = 1 - (projectedStage.floorSharePct * 0.5) / 100;

    for (let i = 0; i < bayCount; i++) {
      if (prev.lower[i] !== nextSnapshot.lower[i]) {
        triggerSwap('lower', i, prev.lower[i], nextSnapshot.lower[i], lowerMid);
      }
      if (prev.upper[i] !== nextSnapshot.upper[i]) {
        triggerSwap('upper', i, prev.upper[i], nextSnapshot.upper[i], upperMid);
      }
      if (prev.roof[i] !== nextSnapshot.roof[i]) {
        triggerSwap('roof', i, prev.roof[i], nextSnapshot.roof[i], roofMid);
      }
      if (prev.floor[i] !== nextSnapshot.floor[i]) {
        triggerSwap('floor', i, prev.floor[i], nextSnapshot.floor[i], floorMid);
      }
    }

    prevStateRef.current = nextSnapshot;

    if (newSwaps.length === 0) return;

    const bounceSet = new Set<number>();
    setActiveSwaps((curr) => {
      const next = { ...curr };
      for (const s of newSwaps) {
        next[s.slotKey] = s;
        bounceSet.add(s.outDockIdx);
        bounceSet.add(s.inDockIdx);
      }
      return next;
    });
    setBouncingDockIdxs(Array.from(bounceSet));

    const idsToClear = new Map(newSwaps.map((s) => [s.slotKey, s.id]));
    const clearTimer = window.setTimeout(() => {
      setActiveSwaps((curr) => {
        const next = { ...curr };
        for (const [k, id] of idsToClear.entries()) {
          if (next[k]?.id === id) delete next[k];
        }
        return next;
      });
      setLockedSlots((curr) => {
        const next = { ...curr };
        for (const [k, id] of idsToClear.entries()) {
          next[k] = id;
        }
        return next;
      });
      setBouncingDockIdxs([]);
    }, GENIE_DURATION_MS);

    const lockClearTimer = window.setTimeout(() => {
      setLockedSlots((curr) => {
        const next = { ...curr };
        for (const [k, id] of idsToClear.entries()) {
          if (next[k] === id) delete next[k];
        }
        return next;
      });
    }, GENIE_DURATION_MS + 320);

    return () => {
      window.clearTimeout(clearTimer);
      window.clearTimeout(lockClearTimer);
    };
  }, [
    config.presetId,
    activeSide,
    activeLowerBays,
    activeUpperBays,
    activeRoofBays,
    activeFloorBays,
    bayCount,
    projectedStage,
    containerSize.w,
    containerSize.h,
  ]);

  // Station / Elevation navigation
  const stepStation = (delta: number) => {
    setAutoOrbit(false);
    setHasInteracted(true);
    setHoveredSlot(null);
    onChangeViewMode('orbit');
    if (isBaseFullOrbit) {
      setStationIndex((prev) => {
        const len = REALITY_ORBIT_FRAMES.length;
        return (((prev + delta) % len) + len) % len;
      });
    } else if (isMultiSidePreset) {
      setPresetSideIndex((prev) => {
        const len = MULTI_SIDE_ORBIT.length;
        return (((prev + delta) % len) + len) % len;
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' && viewMode === 'orbit' && (isBaseFullOrbit || isMultiSidePreset)) {
      e.preventDefault();
      stepStation(1);
    } else if (
      e.key === 'ArrowLeft' &&
      viewMode === 'orbit' &&
      (isBaseFullOrbit || isMultiSidePreset)
    ) {
      e.preventDefault();
      stepStation(-1);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoom(zoom + 0.35);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      applyZoom(zoom - 0.35);
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      setHudHidden((v) => !v);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    setAutoOrbit(false);
    setHasInteracted(true);
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      lastX: e.clientX,
      lastY: e.clientY,
      accumDx: 0,
      startPanX: pan.x,
      startPanY: pan.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragRef.current;
    if (!ds.active) return;

    if (zoom > 1.02) {
      const totalDx = e.clientX - ds.startClientX;
      const totalDy = e.clientY - ds.startClientY;
      const panDeltaX = (totalDx / Math.max(200, containerSize.w)) * (100 / zoom);
      const panDeltaY = (totalDy / Math.max(200, containerSize.h)) * (100 / zoom);
      setPan({
        x: clampPanPercent(ds.startPanX + panDeltaX, zoom),
        y: clampPanPercent(ds.startPanY + panDeltaY, zoom),
      });
      return;
    }

    if (viewMode !== 'orbit' || (!isBaseFullOrbit && !isMultiSidePreset)) return;

    const frameDx = e.clientX - ds.lastX;
    ds.lastX = e.clientX;
    ds.accumDx += frameDx;

    const stepPx = Math.max(76, Math.round(containerSize.w * 0.105));
    const { steps, remainderPx } = computeDragStationStep(ds.accumDx, stepPx);
    if (steps !== 0) {
      ds.accumDx = remainderPx;
      setHoveredSlot(null);
      stepStation(steps > 0 ? 1 : -1);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragRef.current;
    if (!ds.active) return;
    ds.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released capture
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      applyZoom(zoom - e.deltaY * 0.004);
      return;
    }
    if (
      viewMode === 'orbit' &&
      (isBaseFullOrbit || isMultiSidePreset) &&
      zoom <= 1.02 &&
      Math.abs(e.deltaX) > Math.abs(e.deltaY) &&
      Math.abs(e.deltaX) > 4
    ) {
      e.preventDefault();
      setAutoOrbit(false);
      setHasInteracted(true);
      wheelAccumRef.current += e.deltaX;
      const { steps, remainderPx } = computeDragStationStep(wheelAccumRef.current, 110);
      if (steps !== 0) {
        wheelAccumRef.current = remainderPx;
        stepStation(steps > 0 ? 1 : -1);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (zoom > 1.1) {
      applyZoom(1);
    } else {
      applyZoom(1.65);
    }
  };

  const handleResetView = () => {
    setAutoOrbit(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setStationIndex(0);
    setPresetSideIndex(0);
    setHoveredSlot(null);
    setEquippedDock(null);
    onChangeViewMode('orbit');
  };

  // Click handlers for all 4 cassette bands (respects equipped macOS Dock brush or cycles)
  const handleLowerBayClick = (index: number) => {
    setHasInteracted(true);
    if (equippedDock?.slotKind === 'lower' && equippedDock.lowerType && onSetBayType) {
      if (activeLowerBays[index] === equippedDock.lowerType) {
        onClickBay(activeSide, index);
      } else {
        onSetBayType(activeSide, index, equippedDock.lowerType);
      }
      return;
    }
    onClickBay(activeSide, index);
  };

  const handleUpperBayClick = (index: number) => {
    setHasInteracted(true);
    if (equippedDock?.slotKind === 'upper' && onSetUpperBay) {
      if (activeUpperBays[index] === dockUpperVariant) {
        onClickUpperBay?.(activeSide, index);
      } else {
        onSetUpperBay(activeSide, index, dockUpperVariant);
      }
      return;
    }
    onClickUpperBay?.(activeSide, index);
  };

  const handleRoofBayClick = (index: number) => {
    setHasInteracted(true);
    if (equippedDock?.slotKind === 'roof' && onSetRoofBay) {
      if (activeRoofBays[index] === dockRoofVariant) {
        onClickRoofBay?.(index);
      } else {
        onSetRoofBay(index, dockRoofVariant);
      }
      return;
    }
    onClickRoofBay?.(index);
  };

  const handleFloorBayClick = (index: number) => {
    setHasInteracted(true);
    if (equippedDock?.slotKind === 'floor' && onSetFloorBay) {
      if (activeFloorBays[index] === dockFloorVariant) {
        onClickFloorBay?.(index);
      } else {
        onSetFloorBay(index, dockFloorVariant);
      }
      return;
    }
    onClickFloorBay?.(index);
  };

  // Determine when a bay cell should render its opaque live CassetteFace over the photograph:
  //  - Always on non-Base presets (so Mini, Hall, Front, One-Piece, 40×40 are 100% live & accurate)
  //  - Always when `showAllCassettes` is toggled ON
  //  - Always when Bay count is resized from Base default or when Spec/Roof/Upper/Floor changed
  //  - Always on any individually modified bay or actively animating Genie swap
  const presetCapability = getPresetRealityCapability(config.presetId);
  const defaultPresetSideBays = HOUSE_PRESETS[config.presetId].walls[activeSide] ?? [];
  const effectiveLayers: BuilderLayerVisibility = useMemo(
    () =>
      layers ?? {
        lower: true,
        clerestory: true,
        roof: true,
        terrain: true,
        interior: true,
        cutaway: false,
      },
    [layers],
  );
  const isResizedBase =
    config.walls.front.length !== activePreset.baysX ||
    Math.max(0, config.walls.right.length) !== activePreset.baysZ;
  const requiresLive3DLayer = Boolean(
    forceLive3D ||
      foundationOnly ||
      effectiveLayers.cutaway ||
      explodedFactor > 0.005 ||
      !effectiveLayers.lower ||
      !effectiveLayers.clerestory ||
      !effectiveLayers.roof ||
      !effectiveLayers.interior ||
      !effectiveLayers.terrain,
  );
  const isLive3DMode =
    viewMode !== 'inside' &&
    (requiresLive3DLayer ||
      viewEngineOverride === 'live3d' ||
      (viewEngineOverride === 'auto' && !facadePlane) ||
      isResizedBase);
  const isPhotoLocked = Boolean(facadePlane?.photoLocked) && !isLive3DMode;
  const isLiveSteelSpec = config.specSystem === 'jackshill-live';
  const isDuskScene = viewMode === 'dusk' || sunPreset === 'dusk';

  useEffect(() => {
    onEngineActiveChange?.(isLive3DMode);
  }, [isLive3DMode, onEngineActiveChange]);

  useEffect(() => {
    if (assemblyTrigger > 0) {
      setAutoOrbit(false);
      setCompareCurtain(false);
      setViewEngineOverride('live3d');
      if (viewMode === 'inside') {
        onChangeViewMode('orbit');
      }
    }
  }, [assemblyTrigger, viewMode, onChangeViewMode]);

  const embedded3DCameraView: CameraViewMode = useMemo(() => {
    if (useExplicitCameraView && cameraView) return cameraView;
    if (config.presetId === 'one-piece') return 'perspective';
    if (viewMode === 'aerial' || (isBaseFullOrbit && currentStation.id === 'aerial-270')) {
      return 'aerial-nw';
    }
    switch (activeSide) {
      case 'right':
        return 'right-elev';
      case 'rear':
        return 'rear-elev';
      case 'left':
        return 'left-elev';
      case 'front':
      default:
        return 'hero';
    }
  }, [useExplicitCameraView, cameraView, config.presetId, viewMode, activeSide, isBaseFullOrbit, currentStation.id]);

  const lowerDims = getInvariantCassetteDims('lower', config.specSystem);
  const upperDims = getInvariantCassetteDims('upper', config.specSystem);
  const roofDims = getInvariantCassetteDims('roof', config.specSystem);
  const floorDims = getInvariantCassetteDims('floor', config.specSystem);

  // Center of active facade plane for default Compare curtain position
  const stageCenterPct = useMemo(() => {
    if (!projectedStage) return 50;
    return Math.max(12, Math.min(88, projectedStage.leftPct + projectedStage.widthPct * 0.5));
  }, [projectedStage]);

  useEffect(() => {
    if (compareCurtain && isPhotoLocked) {
      setComparePct(stageCenterPct);
    }
  }, [compareCurtain, isPhotoLocked, stationIndex, viewMode, config.presetId, stageCenterPct]);

  const activeMeta = useMemo(() => {
    if (viewMode === 'aerial' && isBaseFullOrbit) return REALITY_SPECIAL_VIEWS.aerial;
    if (viewMode === 'inside' || viewMode === 'cutaway') return REALITY_SPECIAL_VIEWS.inside;
    if (viewMode === 'dusk' && isBaseFullOrbit) return REALITY_SPECIAL_VIEWS.dusk;
    if (isBaseFullOrbit) {
      return { title: currentStation.title, subtitle: currentStation.subtitle };
    }
    return {
      title: `${activePreset.name} · ${isMultiSidePreset ? currentMultiSide.label : 'Front Elevation'}`,
      subtitle: `${config.walls.front.length}×${Math.max(1, config.walls.right.length)} bays · ${lowerDims.label} lower · ${upperDims.label} upper`,
    };
  }, [
    viewMode,
    isBaseFullOrbit,
    currentStation,
    activePreset.name,
    isMultiSidePreset,
    currentMultiSide.label,
    config.walls.front.length,
    config.walls.right.length,
    lowerDims.label,
    upperDims.label,
  ]);

  const activeAngleDeg = isBaseFullOrbit
    ? viewMode === 'orbit'
      ? currentStation.angleDeg
      : 0
    : isMultiSidePreset
      ? currentMultiSide.angleDeg
      : 0;

  const showDuskAtmosphereOverlay =
    (sunPreset === 'dusk' || viewMode === 'dusk') && !(viewMode === 'dusk' && isBaseFullOrbit);

  const renderGhostFace = (slotKind: CassetteSlotKind, value: string) => {
    if (slotKind === 'lower') {
      return (
        <LowerCassetteFace
          type={value as WallBayType}
          isDusk={isDuskScene}
          isLiveSpec={isLiveSteelSpec}
          showCodeTag
        />
      );
    }
    if (slotKind === 'upper') {
      return (
        <UpperCassetteFace
          type={value as UpperBayType}
          isDusk={isDuskScene}
          showCodeTag
        />
      );
    }
    if (slotKind === 'roof') {
      return (
        <RoofCassetteFace
          type={value as RoofBayType}
          isDusk={isDuskScene}
          isAerial={facadePlane?.isAerial}
          showCodeTag
        />
      );
    }
    return (
      <FloorCassetteFace
        type={value as FloorBayType}
        foundation={config.floorType}
        isDusk={isDuskScene}
        showCodeTag
      />
    );
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label="Reality View 360° real-life architectural orbital studio with hot-swappable lower, upper, roof, and floor cassettes."
      data-testid="reality-360-viewport"
      data-orbit-angle={activeAngleDeg}
      data-station-id={
        viewMode === 'orbit'
          ? isBaseFullOrbit
            ? currentStation.id
            : `${config.presetId}-${activeSide}`
          : viewMode
      }
      data-view-mode={viewMode}
      data-spec-system={config.specSystem}
      data-preset-id={config.presetId}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      style={{ touchAction: zoom > 1.02 ? 'none' : 'pan-y' }}
      className={`relative w-full h-full overflow-hidden select-none bg-[#131314] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A77A] ${
        isDragging
          ? 'cursor-grabbing'
          : zoom > 1.02
            ? 'cursor-move'
            : (isBaseFullOrbit || isMultiSidePreset) && viewMode === 'orbit'
              ? 'cursor-grab'
              : 'cursor-default'
      }`}
    >
      {/* Seamless Live WebGL 3D Elevation Mode (for unphotographed sides, One-Piece, resized bay counts, or user toggle) */}
      {isLive3DMode ? (
        <div
          data-testid="reality-live3d-stage"
          className="absolute inset-0 z-[4] bg-[#131314]"
        >
          <HouseViewport3D
            config={config}
            sunPreset={sunPreset}
            cameraView={embedded3DCameraView}
            layers={effectiveLayers}
            placementMode={placementMode}
            hillsidePitchDeg={hillsidePitchDeg}
            foundationOnly={foundationOnly}
            assemblyTrigger={assemblyTrigger}
            explodedFactor={explodedFactor}
            onClickBay={onClickBay}
            onClickUpperBay={onClickUpperBay}
            onClickRoofBay={onClickRoofBay}
            onClickFloorBay={onClickFloorBay}
            selectedBayLabel={selectedBayLabel}
            hideOverlayHud
          />
        </div>
      ) : (
      /* GPU Photographic Layer Stack + Exact 4-Corner Homography Cassette Stage */
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: `scale(${zoom}) translate3d(${pan.x}%, ${pan.y}%, 0)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {mountedPlates.map((plate) => {
          const isActive = plate.key === activePlateKey;
          const plateFilter = plate.isNativeDusk ? 'none' : SUN_GRADE_FILTER[sunPreset];
          if (failedSrcs[plate.src]) {
            return isActive ? (
              <div
                key={plate.key}
                className="absolute inset-0 bg-gradient-to-br from-[#2B2D2F] to-[#131314] flex items-center justify-center text-white/80 text-sm"
              >
                {activeMeta.title}
              </div>
            ) : null;
          }
          return (
            <img
              key={plate.key}
              src={plate.src}
              alt={plate.alt}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              aria-hidden={!isActive}
              onError={() => setFailedSrcs((prev) => ({ ...prev, [plate.src]: true }))}
              style={{
                opacity: isActive ? 1 : 0,
                zIndex: isActive ? 2 : 1,
                filter: plateFilter,
                transition: `opacity ${isDragging ? 140 : 280}ms cubic-bezier(0.22, 1, 0.36, 1), filter 280ms ease`,
              }}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none will-change-[opacity]"
            />
          );
        })}

        {/* Neutral Warm-Carbon Twilight Grade when Dusk is active on daytime plates (Zero Blue) */}
        {showDuskAtmosphereOverlay && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-[#1A1D21]/45 via-[#22201E]/28 to-[#2C1F14]/25 mix-blend-multiply"
          />
        )}

        {/* Screen-space vertical compare clip wrapper guarantees razor-straight wipe line across skewed 3/4 walls */}
        {facadePlane && projectedStage && !autoOrbit && (
          <div
            style={{
              clipPath:
                compareCurtain && isPhotoLocked
                  ? `inset(0 ${100 - comparePct}% 0 0)`
                  : undefined,
            }}
            className="pointer-events-none absolute inset-0 z-[6]"
          >
            {/* LIVE 4-BAND 4-CORNER HOMOGRAPHY CASSETTE STAGE (Roof + Upper + Lower + Floor) */}
            <div
              data-testid="reality-cassette-stage"
              data-side={activeSide}
              data-bays-count={bayCount}
              data-projection={projectedStage.homographyMatrix ? 'homography-matrix3d' : 'rect'}
              style={
                projectedStage.homographyMatrix
                  ? {
                      left: 0,
                      top: 0,
                      width: `${HOMO_W}px`,
                      height: `${HOMO_H}px`,
                      transform: projectedStage.homographyMatrix,
                      transformOrigin: '0 0',
                    }
                  : {
                      left: `${projectedStage.leftPct}%`,
                      top: `${projectedStage.topPct}%`,
                      width: `${projectedStage.widthPct}%`,
                      height: `${projectedStage.heightPct}%`,
                    }
              }
              className="pointer-events-auto absolute flex flex-col overflow-visible"
            >
            {/* 3" Dark Charcoal Galvanized Steel Corner Tubes — ONLY visible in Live Spec (50×98 · 3" Tubes) */}
            {isLiveSteelSpec && (
              <>
                <div
                  aria-hidden="true"
                  data-testid="live-spec-steel-tube-left"
                  title='3×3" Galvanized Steel Corner Tube (Live Spec)'
                  style={{
                    top: `${projectedStage.roofSharePct}%`,
                    height: `${projectedStage.upperSharePct + projectedStage.lowerSharePct}%`,
                  }}
                  className="pointer-events-none absolute -left-[3px] w-[5px] bg-gradient-to-r from-[#1A1F24] via-[#3B444E] to-[#1A1F24] border-x border-white/15 z-20 shadow-md"
                />
                <div
                  aria-hidden="true"
                  data-testid="live-spec-steel-tube-right"
                  title='3×3" Galvanized Steel Corner Tube (Live Spec)'
                  style={{
                    top: `${projectedStage.roofSharePct}%`,
                    height: `${projectedStage.upperSharePct + projectedStage.lowerSharePct}%`,
                  }}
                  className="pointer-events-none absolute -right-[3px] w-[5px] bg-gradient-to-r from-[#1A1F24] via-[#3B444E] to-[#1A1F24] border-x border-white/15 z-20 shadow-md"
                />
              </>
            )}

            {/* BAND 1: DISCRETE 50" ROOF CASSETTES (RF: ZN / SK / IN) */}
            <div
              data-testid="reality-band-roof"
              style={{
                height: `${projectedStage.roofSharePct}%`,
                gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
              }}
              className="grid w-full shrink-0 gap-0 overflow-visible"
            >
              {activeRoofBays.map((roofType, idx) => {
                const slotKey = `roof-${idx}`;
                const swap = activeSwaps[slotKey];
                const isLocked = Boolean(lockedSlots[slotKey]);
                const isModified = roofType !== 'ZN' || !config.roofOn;
                const renderOpaque =
                  !isPhotoLocked ||
                  isResizedBase ||
                  showAllCassettes ||
                  compareCurtain ||
                  isModified ||
                  Boolean(swap) ||
                  equippedDock?.slotKind === 'roof';
                const meta = ROOF_VARIANT_META[roofType];
                return (
                  <button
                    key={slotKey}
                    type="button"
                    data-testid={`reality-slot-roof-${idx}`}
                    data-cassette-code={roofType}
                    data-slot-kind="roof"
                    data-invariant-dims={roofDims.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRoofBayClick(idx);
                    }}
                    onMouseEnter={() =>
                      setHoveredSlot({
                        kind: 'roof',
                        index: idx,
                        code: roofType,
                        title: `Roof Cassette RF${idx + 1} · ${meta.name}`,
                        dims: `${roofDims.label} ${roofDims.orientationLabel}`,
                      })
                    }
                    onMouseLeave={() => setHoveredSlot(null)}
                    aria-label={`Roof Cassette ${idx + 1}: ${meta.name} (${roofType}, ${roofDims.label} ${roofDims.orientationLabel}). Click to swap roof cassette`}
                    className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white overflow-visible ${
                      isLocked ? 'animate-cassette-lock' : ''
                    }`}
                  >
                    {/* Active Incoming / Resting Roof Cassette Face */}
                    <div
                      key={swap ? `in-${swap.id}` : `rest-${roofType}`}
                      style={
                        swap
                          ? ({
                              '--genie-dx': `${swap.inDxPx}px`,
                              '--genie-dy': `${swap.inDyPx}px`,
                              '--genie-skew': `${swap.inSkewDeg}deg`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`w-full h-full ${swap ? 'animate-macos-genie-in' : ''} ${
                        renderOpaque
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                      }`}
                    >
                      {config.roofOn ? (
                        <RoofCassetteFace
                          type={roofType}
                          isDusk={isDuskScene}
                          isAerial={facadePlane.isAerial}
                          showCodeTag={showAllCassettes || isModified || equippedDock?.slotKind === 'roof'}
                        />
                      ) : (
                        <div className="w-full h-full border border-dashed border-white/60 bg-black/25 flex items-center justify-center">
                          <span className="font-mono text-[7px] text-white/85">OPEN</span>
                        </div>
                      )}
                    </div>

                    {/* Outgoing macOS OS X Genie Ghost funneling down into the Dock */}
                    {swap && (
                      <div
                        key={`out-${swap.id}`}
                        aria-hidden="true"
                        data-testid={`genie-ghost-${slotKey}`}
                        style={
                          {
                            '--genie-dx': `${swap.outDxPx}px`,
                            '--genie-dy': `${swap.outDyPx}px`,
                            '--genie-skew': `${swap.outSkewDeg}deg`,
                          } as React.CSSProperties
                        }
                        className="pointer-events-none absolute inset-0 z-30 animate-macos-genie-out"
                      >
                        {renderGhostFace('roof', swap.fromValue)}
                      </div>
                    )}

                    {/* Crisp hover reticle */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 border transition-colors ${
                        equippedDock?.slotKind === 'roof'
                          ? 'border-[#D9A77A]/85 group-hover:border-white group-hover:bg-white/10'
                          : 'border-transparent group-hover:border-white/90'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* BAND 2: LEVEL 50×26" UPPER CLERESTORY CASSETTES (UP: UG / UL / US) */}
            <div
              data-testid="reality-band-upper"
              style={{
                height: `${projectedStage.upperSharePct}%`,
                gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
              }}
              className="grid w-full shrink-0 gap-0 overflow-visible"
            >
              {activeUpperBays.map((upperType, idx) => {
                const slotKey = `upper-${idx}`;
                const swap = activeSwaps[slotKey];
                const isLocked = Boolean(lockedSlots[slotKey]);
                const isModified = upperType !== 'UG' || !config.upperRow;
                const renderOpaque =
                  !isPhotoLocked ||
                  isResizedBase ||
                  showAllCassettes ||
                  compareCurtain ||
                  isModified ||
                  Boolean(swap) ||
                  equippedDock?.slotKind === 'upper';
                const meta = UPPER_VARIANT_META[upperType];
                return (
                  <button
                    key={slotKey}
                    type="button"
                    data-testid={`reality-slot-upper-${idx}`}
                    data-cassette-code={upperType}
                    data-slot-kind="upper"
                    data-invariant-dims={upperDims.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUpperBayClick(idx);
                    }}
                    onMouseEnter={() =>
                      setHoveredSlot({
                        kind: 'upper',
                        index: idx,
                        code: upperType,
                        title: `Upper Clerestory U${idx + 1} · ${meta.name}`,
                        dims: upperDims.label,
                      })
                    }
                    onMouseLeave={() => setHoveredSlot(null)}
                    aria-label={`Upper Clerestory ${idx + 1}: ${meta.name} (${upperType}, ${upperDims.label}). Click to swap upper cassette`}
                    className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white overflow-visible ${
                      isLocked ? 'animate-cassette-lock' : ''
                    }`}
                  >
                    <div
                      key={swap ? `in-${swap.id}` : `rest-${upperType}`}
                      style={
                        swap
                          ? ({
                              '--genie-dx': `${swap.inDxPx}px`,
                              '--genie-dy': `${swap.inDyPx}px`,
                              '--genie-skew': `${swap.inSkewDeg}deg`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`w-full h-full ${swap ? 'animate-macos-genie-in' : ''} ${
                        renderOpaque
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                      }`}
                    >
                      {config.upperRow ? (
                        <UpperCassetteFace
                          type={upperType}
                          isDusk={isDuskScene}
                          showCodeTag={
                            showAllCassettes || isModified || equippedDock?.slotKind === 'upper'
                          }
                        />
                      ) : (
                        <div className="w-full h-full bg-[#3A2F26]/75 border border-dashed border-white/45 flex items-center justify-center">
                          <span className="font-mono text-[7px] text-white/75">NO UP</span>
                        </div>
                      )}
                    </div>

                    {swap && (
                      <div
                        key={`out-${swap.id}`}
                        aria-hidden="true"
                        data-testid={`genie-ghost-${slotKey}`}
                        style={
                          {
                            '--genie-dx': `${swap.outDxPx}px`,
                            '--genie-dy': `${swap.outDyPx}px`,
                            '--genie-skew': `${swap.outSkewDeg}deg`,
                          } as React.CSSProperties
                        }
                        className="pointer-events-none absolute inset-0 z-30 animate-macos-genie-out"
                      >
                        {renderGhostFace('upper', swap.fromValue)}
                      </div>
                    )}

                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 border transition-colors ${
                        equippedDock?.slotKind === 'upper'
                          ? 'border-[#D9A77A]/85 group-hover:border-white group-hover:bg-white/10'
                          : 'border-transparent group-hover:border-white/90'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* BAND 3: FULL-HEIGHT 50×90" / 50×98" LOWER WALL CASSETTES (SO / GL / LV / DR / SV) */}
            <div
              data-testid="reality-band-lower"
              style={{
                height: `${projectedStage.lowerSharePct}%`,
                gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
              }}
              className="grid w-full shrink-0 gap-0 overflow-visible"
            >
              {activeLowerBays.map((bayType, idx) => {
                const slotKey = `lower-${idx}`;
                const swap = activeSwaps[slotKey];
                const isLocked = Boolean(lockedSlots[slotKey]);
                const defaultSideBay = defaultPresetSideBays[idx] ?? 'SO';
                const isModified = bayType !== defaultSideBay;
                const renderOpaque =
                  showAllCassettes ||
                  compareCurtain ||
                  isModified ||
                  Boolean(swap);
                return (
                  <button
                    key={slotKey}
                    type="button"
                    data-testid={`reality-slot-lower-${idx}`}
                    data-cassette-code={bayType}
                    data-slot-kind="lower"
                    data-invariant-dims={lowerDims.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLowerBayClick(idx);
                    }}
                    onMouseEnter={() =>
                      setHoveredSlot({
                        kind: 'lower',
                        index: idx,
                        code: bayType,
                        title: `Lower Bay ${activeSide[0].toUpperCase()}${idx + 1} · ${BAY_LABELS[bayType]}`,
                        dims: lowerDims.label,
                      })
                    }
                    onMouseLeave={() => setHoveredSlot(null)}
                    aria-label={`Lower Wall Bay ${idx + 1}: ${BAY_LABELS[bayType]} (${bayType}, ${lowerDims.label}). Click to swap lower cassette`}
                    className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white overflow-visible ${
                      isLocked ? 'animate-cassette-lock' : ''
                    }`}
                  >
                    <div
                      key={swap ? `in-${swap.id}` : `rest-${bayType}`}
                      style={
                        swap
                          ? ({
                              '--genie-dx': `${swap.inDxPx}px`,
                              '--genie-dy': `${swap.inDyPx}px`,
                              '--genie-skew': `${swap.inSkewDeg}deg`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`w-full h-full ${swap ? 'animate-macos-genie-in' : ''} ${
                        renderOpaque
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                      }`}
                    >
                      <LowerCassetteFace
                        type={bayType}
                        isDusk={isDuskScene}
                        isLiveSpec={isLiveSteelSpec}
                        showCodeTag={
                          showAllCassettes || isModified || equippedDock?.slotKind === 'lower'
                        }
                      />
                    </div>

                    {swap && (
                      <div
                        key={`out-${swap.id}`}
                        aria-hidden="true"
                        data-testid={`genie-ghost-${slotKey}`}
                        style={
                          {
                            '--genie-dx': `${swap.outDxPx}px`,
                            '--genie-dy': `${swap.outDyPx}px`,
                            '--genie-skew': `${swap.outSkewDeg}deg`,
                          } as React.CSSProperties
                        }
                        className="pointer-events-none absolute inset-0 z-30 animate-macos-genie-out"
                      >
                        {renderGhostFace('lower', swap.fromValue)}
                      </div>
                    )}

                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 border transition-colors ${
                        equippedDock?.slotKind === 'lower'
                          ? 'border-[#D9A77A]/80 group-hover:border-white group-hover:bg-white/10'
                          : 'border-transparent group-hover:border-white/90'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* BAND 4: DISCRETE 50" FLOOR CASSETTES (FL: PL / CD / CN) */}
            <div
              data-testid="reality-band-floor"
              style={{
                height: `${projectedStage.floorSharePct}%`,
                gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
              }}
              className="grid w-full shrink-0 gap-0 overflow-visible"
            >
              {activeFloorBays.map((floorType, idx) => {
                const slotKey = `floor-${idx}`;
                const swap = activeSwaps[slotKey];
                const isLocked = Boolean(lockedSlots[slotKey]);
                const isModified = floorType !== 'PL' || config.floorType === 'ply-cassettes';
                const renderOpaque =
                  !isPhotoLocked ||
                  isResizedBase ||
                  showAllCassettes ||
                  compareCurtain ||
                  isModified ||
                  Boolean(swap) ||
                  equippedDock?.slotKind === 'floor';
                const meta = FLOOR_VARIANT_META[floorType];
                return (
                  <button
                    key={slotKey}
                    type="button"
                    data-testid={`reality-slot-floor-${idx}`}
                    data-cassette-code={floorType}
                    data-slot-kind="floor"
                    data-invariant-dims={floorDims.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFloorBayClick(idx);
                    }}
                    onMouseEnter={() =>
                      setHoveredSlot({
                        kind: 'floor',
                        index: idx,
                        code: floorType,
                        title: `Floor Cassette FL${idx + 1} · ${meta.name}`,
                        dims: `${floorDims.label} ${floorDims.orientationLabel}`,
                      })
                    }
                    onMouseLeave={() => setHoveredSlot(null)}
                    aria-label={`Floor Cassette ${idx + 1}: ${meta.name} (${floorType}, ${floorDims.label} ${floorDims.orientationLabel}). Click to swap floor cassette`}
                    className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white overflow-visible ${
                      isLocked ? 'animate-cassette-lock' : ''
                    }`}
                  >
                    <div
                      key={swap ? `in-${swap.id}` : `rest-${floorType}`}
                      style={
                        swap
                          ? ({
                              '--genie-dx': `${swap.inDxPx}px`,
                              '--genie-dy': `${swap.inDyPx}px`,
                              '--genie-skew': `${swap.inSkewDeg}deg`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`w-full h-full ${swap ? 'animate-macos-genie-in' : ''} ${
                        renderOpaque
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                      }`}
                    >
                      <FloorCassetteFace
                        type={floorType}
                        foundation={config.floorType}
                        isDusk={isDuskScene}
                        showCodeTag={
                          showAllCassettes || isModified || equippedDock?.slotKind === 'floor'
                        }
                      />
                    </div>

                    {swap && (
                      <div
                        key={`out-${swap.id}`}
                        aria-hidden="true"
                        data-testid={`genie-ghost-${slotKey}`}
                        style={
                          {
                            '--genie-dx': `${swap.outDxPx}px`,
                            '--genie-dy': `${swap.outDyPx}px`,
                            '--genie-skew': `${swap.outSkewDeg}deg`,
                          } as React.CSSProperties
                        }
                        className="pointer-events-none absolute inset-0 z-30 animate-macos-genie-out"
                      >
                        {renderGhostFace('floor', swap.fromValue)}
                      </div>
                    )}

                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 border transition-colors ${
                        equippedDock?.slotKind === 'floor'
                          ? 'border-[#D9A77A]/85 group-hover:border-white group-hover:bg-white/10'
                          : 'border-transparent group-hover:border-white/90'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        )}

        {/* DUAL-WALL SECONDARY FLANK STAGE (Base Hero 3/4 Left Flank & Square 40x40 Left Wall — 4-Corner Homography) */}
        {secondaryPlane &&
          secondarySide &&
          projectedSecondaryStage &&
          !autoOrbit && (
            <div
              style={{
                clipPath:
                  compareCurtain && isPhotoLocked
                    ? `inset(0 ${100 - comparePct}% 0 0)`
                    : undefined,
              }}
              className="pointer-events-none absolute inset-0 z-[5]"
            >
            <div
              data-testid="reality-secondary-stage"
              data-side={secondarySide}
              data-bays-count={secondaryLowerBays.length}
              data-projection={projectedSecondaryStage.homographyMatrix ? 'homography-matrix3d' : 'rect'}
              style={
                projectedSecondaryStage.homographyMatrix
                  ? {
                      left: 0,
                      top: 0,
                      width: `${HOMO_W}px`,
                      height: `${HOMO_H}px`,
                      transform: projectedSecondaryStage.homographyMatrix,
                      transformOrigin: '0 0',
                    }
                  : {
                      left: `${projectedSecondaryStage.leftPct}%`,
                      top: `${projectedSecondaryStage.topPct}%`,
                      width: `${projectedSecondaryStage.widthPct}%`,
                      height: `${projectedSecondaryStage.heightPct}%`,
                    }
              }
              className="pointer-events-auto absolute flex flex-col overflow-visible"
            >
              {/* Spacer matching roof band */}
              <div style={{ height: `${projectedSecondaryStage.roofSharePct}%` }} className="w-full shrink-0" />

              {/* Secondary Upper Clerestory Band */}
              <div
                style={{
                  height: `${projectedSecondaryStage.upperSharePct}%`,
                  gridTemplateColumns: `repeat(${secondaryUpperBays.length}, minmax(0, 1fr))`,
                }}
                className="grid w-full shrink-0 gap-0"
              >
                {secondaryUpperBays.map((upperType, idx) => {
                  const isModified = upperType !== 'UG' || !config.upperRow;
                  const renderOpaque = showAllCassettes || isModified || equippedDock?.slotKind === 'upper';
                  const meta = UPPER_VARIANT_META[upperType];
                  return (
                    <button
                      key={`sec-up-${idx}`}
                      type="button"
                      data-testid={`reality-secondary-upper-${idx}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHasInteracted(true);
                        if (equippedDock?.slotKind === 'upper' && onSetUpperBay) {
                          onSetUpperBay(secondarySide, idx, dockUpperVariant);
                        } else {
                          onClickUpperBay?.(secondarySide, idx);
                        }
                      }}
                      onMouseEnter={() =>
                        setHoveredSlot({
                          kind: 'upper',
                          index: idx,
                          code: upperType,
                          title: `Left Flank Upper L${idx + 1} · ${meta.name}`,
                          dims: upperDims.label,
                        })
                      }
                      onMouseLeave={() => setHoveredSlot(null)}
                      aria-label={`Left Flank Upper ${idx + 1}: ${meta.name}. Click to swap`}
                      className="group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D9A77A]"
                    >
                      <div
                        className={`w-full h-full ${
                          renderOpaque
                            ? 'opacity-95'
                            : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                        }`}
                      >
                        <UpperCassetteFace type={upperType} isDusk={isDuskScene} showCodeTag={false} />
                      </div>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 border border-transparent group-hover:border-[#D9A77A]"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Secondary Lower Wall Band */}
              <div
                style={{
                  height: `${projectedSecondaryStage.lowerSharePct}%`,
                  gridTemplateColumns: `repeat(${secondaryLowerBays.length}, minmax(0, 1fr))`,
                }}
                className="grid w-full shrink-0 gap-0"
              >
                {secondaryLowerBays.map((bayType, idx) => {
                  const defaultSideBay = HOUSE_PRESETS[config.presetId].walls[secondarySide]?.[idx] ?? 'SO';
                  const isModified = bayType !== defaultSideBay;
                  const renderOpaque = showAllCassettes || compareCurtain || isModified;
                  return (
                    <button
                      key={`sec-lo-${idx}`}
                      type="button"
                      data-testid={`reality-secondary-lower-${idx}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHasInteracted(true);
                        if (equippedDock?.slotKind === 'lower' && equippedDock.lowerType && onSetBayType) {
                          onSetBayType(secondarySide, idx, equippedDock.lowerType);
                        } else {
                          onClickBay(secondarySide, idx);
                        }
                      }}
                      onMouseEnter={() =>
                        setHoveredSlot({
                          kind: 'lower',
                          index: idx,
                          code: bayType,
                          title: `${secondarySide.toUpperCase()} Wall Bay ${idx + 1} · ${BAY_LABELS[bayType]}`,
                          dims: lowerDims.label,
                        })
                      }
                      onMouseLeave={() => setHoveredSlot(null)}
                      aria-label={`${secondarySide} wall bay ${idx + 1}: ${BAY_LABELS[bayType]}. Click to swap`}
                      className="group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D9A77A]"
                    >
                      <div
                        className={`w-full h-full ${
                          renderOpaque
                            ? 'opacity-95'
                            : 'opacity-0 group-hover:opacity-95 transition-opacity duration-150'
                        }`}
                      >
                        <LowerCassetteFace
                          type={bayType}
                          isDusk={isDuskScene}
                          isLiveSpec={isLiveSteelSpec}
                          showCodeTag={showAllCassettes || isModified}
                        />
                      </div>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 border border-transparent group-hover:border-[#D9A77A]"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          )}
      </div>
      )}

      {/* Measured Edge Contrast Scrims (Feather-light so photograph stays indexical to Overview Hero) */}
      {!hudHidden && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 sm:h-18 z-10 bg-gradient-to-b from-black/26 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 z-10 bg-gradient-to-t from-black/38 via-black/10 to-transparent"
          />
        </>
      )}

      {/* Clean Photo Mode Restore Pill (when HUD is hidden via Eye button or H key) */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Show Reality 360 controls"
          className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 rounded-full bg-[#0E0F10]/90 border border-white/18 px-3 py-1.5 font-mono text-[11px] font-medium text-[#F2F3F1] hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
        >
          <Eye className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
          Show HUD
        </button>
      )}

      {/* Sleek Single-Row Tesla Top Bar: Minimal Identity Pill + Engine Switcher + Zoom + Clean Mode */}
      {!hudHidden && (
      <div className="absolute top-2.5 inset-x-2.5 sm:top-3.5 sm:inset-x-4 z-20 flex flex-nowrap items-center justify-between gap-2 pointer-events-none overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="pointer-events-auto shrink-0 inline-flex items-center gap-x-2 text-[10px] sm:text-[11px] font-mono text-[#F2F3F1] bg-[#0E0F10]/88 border border-white/14 rounded-full px-3 sm:px-3.5 py-1.5 shadow-lg">
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <Compass className="w-3.5 h-3.5 text-[#D9A77A] shrink-0" aria-hidden="true" />
            <span className="font-semibold tracking-tight">Reality 360°</span>
          </span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span className="tabular-nums font-medium shrink-0">
            {activePreset.name} {config.walls.front.length}×{Math.max(1, config.walls.right.length)}
          </span>
          <span aria-hidden="true" className="hidden 2xl:inline text-white/30">·</span>
          <span
            data-testid="reality-engine-badge"
            className={`hidden 2xl:inline font-mono text-[10px] font-medium shrink-0 ${
              isLive3DMode ? 'text-[#5BB974]' : 'text-[#D9A77A]'
            }`}
          >
            {isLive3DMode
              ? foundationOnly
                ? 'Site & Foundation'
                : explodedFactor > 0.005
                  ? effectiveLayers.cutaway
                    ? `Cutaway · ${Math.round(explodedFactor * 100)}%`
                    : `${Math.round(explodedFactor * 100)}%`
                  : effectiveLayers.cutaway
                    ? 'Live 3D Cutaway'
                    : isResizedBase
                      ? 'Live 3D (Resized)'
                      : 'Live 3D Reality'
              : 'Photoreal Plate'}
          </span>
          {selectedBayLabel && (
            <>
              <span aria-hidden="true" className="hidden xl:inline text-white/30">·</span>
              <span className="hidden xl:inline text-white/85 truncate max-w-[140px]">{selectedBayLabel}</span>
            </>
          )}
        </div>

        {/* Top-Right Compact Obsidian Controls */}
        <div className="pointer-events-auto shrink-0 flex items-center gap-1.5">
          {viewMode !== 'inside' && (
            <div
              className="flex items-center p-0.5 rounded-full bg-[#0E0F10]/88 border border-white/14 shadow-lg"
              role="group"
              aria-label="Reality rendering mode"
            >
              <button
                type="button"
                data-testid="reality-mode-photo"
                disabled={!facadePlane || isResizedBase}
                onClick={() => {
                  setHasInteracted(true);
                  setViewEngineOverride('photo');
                  onRequestPhotoMode?.();
                }}
                title={
                  isResizedBase
                    ? 'Resized footprint — Live 3D renders exact bay count'
                    : !facadePlane
                      ? 'Unphotographed elevation — Live 3D active'
                      : 'Switch to photorealistic architectural plate'
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed ${
                  !isLive3DMode
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:text-white'
                }`}
              >
                Plates
              </button>
              <button
                type="button"
                data-testid="reality-mode-live3d"
                onClick={() => {
                  setHasInteracted(true);
                  setAutoOrbit(false);
                  setCompareCurtain(false);
                  setViewEngineOverride('live3d');
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isLive3DMode
                    ? 'bg-[#5BB974] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:text-white'
                }`}
              >
                Live 3D
              </button>
            </div>
          )}

          {facadePlane && isPhotoLocked && (
            <>
              <button
                type="button"
                data-testid="toggle-all-cassettes"
                onClick={() => {
                  setHasInteracted(true);
                  setCompareCurtain(false);
                  setShowAllCassettes((v) => !v);
                }}
                aria-pressed={showAllCassettes}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border shadow-lg ${
                  showAllCassettes
                    ? 'bg-[#F2F3F1] text-[#0E0F10] border-[#F2F3F1] font-semibold'
                    : 'bg-[#0E0F10]/88 text-[#F2F3F1] border-white/14 hover:bg-[#1E2022]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Cassettes</span>
              </button>

              <button
                type="button"
                data-testid="toggle-compare-curtain"
                onClick={() => {
                  setHasInteracted(true);
                  setCompareCurtain((v) => {
                    const next = !v;
                    if (next) {
                      setShowAllCassettes(false);
                      setComparePct(stageCenterPct);
                    }
                    return next;
                  });
                }}
                aria-pressed={compareCurtain}
                aria-label="Compare live cassettes against photograph"
                title="Wipe divider between Live 50-inch Cassettes and Photograph"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border shadow-lg ${
                  compareCurtain
                    ? 'bg-[#D9A77A] text-[#0E0F10] border-[#D9A77A] font-semibold'
                    : 'bg-[#0E0F10]/88 text-[#F2F3F1] border-white/14 hover:bg-[#1E2022]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Compare</span>
              </button>
            </>
          )}

          {viewMode === 'orbit' && !isLive3DMode && (isBaseFullOrbit || isMultiSidePreset) && (
            <button
              type="button"
              onClick={() => {
                setHasInteracted(true);
                setAutoOrbit((v) => !v);
              }}
              aria-pressed={autoOrbit}
              aria-label={autoOrbit ? 'Pause 360 degree orbit' : 'Auto-orbit 360 degrees'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border shadow-lg ${
                autoOrbit
                  ? 'bg-[#F2F3F1] text-[#0E0F10] border-[#F2F3F1] font-semibold'
                  : 'bg-[#0E0F10]/88 text-[#F2F3F1] border-white/14 hover:bg-[#1E2022]'
              }`}
            >
              {autoOrbit ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{autoOrbit ? 'Orbiting' : '360°'}</span>
            </button>
          )}

          <div className="hidden sm:flex items-center rounded-full bg-[#0E0F10]/88 border border-white/14 overflow-hidden px-0.5 shadow-lg">
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.35)}
              disabled={zoom <= 1}
              aria-label="Zoom out"
              className="p-1.5 rounded-full text-white/90 hover:bg-white/10 disabled:opacity-35 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="px-1 font-mono text-[10px] text-[#F2F3F1] tabular-nums">
              {zoom.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.35)}
              disabled={zoom >= 2.4}
              aria-label="Zoom in"
              className="p-1.5 rounded-full text-white/90 hover:bg-white/10 disabled:opacity-35 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom > 1.1 ? 1 : 1.65)}
              aria-label="Toggle close-up detail zoom"
              className="p-1.5 rounded-full text-white/90 hover:bg-white/10 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {(zoom > 1.02 || viewMode !== 'orbit' || stationIndex !== 0 || presetSideIndex !== 0) && (
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset camera view"
                className="p-1.5 rounded-full text-white/90 hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setHudHidden(true)}
            title="Hide HUD for unobstructed view (H)"
            aria-label="Hide Reality 360 controls"
            className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#0E0F10]/88 border border-white/14 text-[#C4C7C5] hover:text-white hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
          >
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      )}

      {/* Unified Floating Bottom Camera Command Dock (Tesla Reality View Style) */}
      {!hudHidden && viewMode !== 'inside' && isLive3DMode && (
      <div className="pointer-events-auto absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-nowrap items-center gap-1 rounded-full bg-[#0E0F10]/90 border border-white/14 p-1 shadow-[0_12px_32px_rgba(0,0,0,0.55)] max-w-[95%] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {isBaseFullOrbit ? (
          REALITY_ORBIT_FRAMES.map((station, idx) => {
            const active = viewMode === 'orbit' && stationIndex === idx;
            return (
              <button
                key={station.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setAutoOrbit(false);
                  setHasInteracted(true);
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setHoveredSlot(null);
                  setStationIndex(idx);
                  onChangeViewMode('orbit');
                  if (onChangeCameraView) {
                    const stationCamMap: Record<string, CameraViewMode> = {
                      'hero-0': 'hero',
                      'front-90': 'front-elev',
                      'rear-180': 'rear-elev',
                      'aerial-270': 'aerial-nw',
                    };
                    onChangeCameraView(stationCamMap[station.id] ?? 'hero');
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:text-white hover:bg-white/10'
                }`}
              >
                {station.shortLabel}
              </button>
            );
          })
        ) : isMultiSidePreset ? (
          MULTI_SIDE_ORBIT.map((sideItem, idx) => {
            const active = viewMode === 'orbit' && presetSideIndex === idx;
            return (
              <button
                key={sideItem.side}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setAutoOrbit(false);
                  setHasInteracted(true);
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setHoveredSlot(null);
                  setPresetSideIndex(idx);
                  onChangeViewMode('orbit');
                  if (onChangeCameraView) {
                    const map: Record<WallSide, CameraViewMode> = {
                      front: 'front-elev',
                      right: 'right-elev',
                      rear: 'rear-elev',
                      left: 'left-elev',
                    };
                    onChangeCameraView(map[sideItem.side]);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:text-white hover:bg-white/10'
                }`}
              >
                {sideItem.label}
              </button>
            );
          })
        ) : (
          <button
            type="button"
            onClick={() => onChangeCameraView?.('hero')}
            className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#F2F3F1] text-[#0E0F10] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activePreset.name} Front
          </button>
        )}

        <span aria-hidden="true" className="h-4 w-px bg-white/18 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => {
            setAutoOrbit(false);
            setHasInteracted(true);
            setZoom(1);
            setPan({ x: 0, y: 0 });
            onChangeViewMode('orbit');
            onChangeCameraView?.('inside');
          }}
          className="px-3 py-1.5 rounded-full text-[11px] font-medium text-[#C4C7C5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Inside
        </button>

        <button
          type="button"
          onClick={() => {
            setAutoOrbit(false);
            setHasInteracted(true);
            onSyncSunPreset?.(sunPreset === 'dusk' ? 'golden' : 'dusk');
          }}
          className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            sunPreset === 'dusk'
              ? 'bg-[#D9A77A] text-[#0E0F10] font-semibold'
              : 'text-[#C4C7C5] hover:text-white hover:bg-white/10'
          }`}
        >
          Blue Hour
        </button>
      </div>
      )}

      {/* Compact Plates Mode Orbit Switcher (positioned cleanly above Genie dock on left) */}
      {!hudHidden && viewMode !== 'inside' && !isLive3DMode && (
      <div className="pointer-events-auto absolute bottom-[76px] left-4 z-20 hidden sm:flex items-center gap-1 rounded-full bg-[#0E0F10]/90 border border-white/14 p-0.5 shadow-lg">
        {(isBaseFullOrbit ? REALITY_ORBIT_FRAMES : []).map((station, idx) => {
          const active = viewMode === 'orbit' && stationIndex === idx;
          return (
            <button
              key={station.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setAutoOrbit(false);
                setHasInteracted(true);
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setHoveredSlot(null);
                setViewEngineOverride('auto');
                setStationIndex(idx);
                onChangeViewMode('orbit');
                if (onChangeCameraView) {
                  const stationCamMap: Record<string, CameraViewMode> = {
                    'hero-0': 'hero',
                    'front-90': 'front-elev',
                    'rear-180': 'rear-elev',
                    'aerial-270': 'aerial-nw',
                  };
                  onChangeCameraView(stationCamMap[station.id] ?? 'hero');
                }
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                  : 'text-[#C4C7C5] hover:text-white'
              }`}
            >
              {station.shortLabel}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setAutoOrbit(false);
            setHasInteracted(true);
            setZoom(1);
            setPan({ x: 0, y: 0 });
            onChangeViewMode(viewMode === 'dusk' ? 'orbit' : 'dusk');
            onSyncSunPreset?.(viewMode === 'dusk' ? 'golden' : 'dusk');
          }}
          className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            viewMode === 'dusk'
              ? 'bg-[#D9A77A] text-[#0E0F10] font-semibold'
              : 'text-[#C4C7C5] hover:text-white'
          }`}
        >
          Blue Hour
        </button>
      </div>
      )}

      {/* Left & Right Quick Orbit Arrows — Only in Plates mode */}
      {!hudHidden && viewMode === 'orbit' && !isLive3DMode && (isBaseFullOrbit || isMultiSidePreset) && (
        <>
          <button
            type="button"
            onClick={() => stepStation(-1)}
            aria-label="Orbit counterclockwise to previous angle"
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#0E0F10]/85 hover:bg-[#F2F3F1] text-[#F2F3F1] hover:text-[#0E0F10] border border-white/14 flex items-center justify-center transition-colors cursor-pointer shadow-lg"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => stepStation(1)}
            aria-label="Orbit clockwise to next angle"
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#0E0F10]/85 hover:bg-[#F2F3F1] text-[#F2F3F1] hover:text-[#0E0F10] border border-white/14 flex items-center justify-center transition-colors cursor-pointer shadow-lg"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      )}

      {/* Interactive Photo <-> Live Cassettes Split-Curtain Compare Divider */}
      {compareCurtain && facadePlane && isPhotoLocked && !autoOrbit && (
        <div
          data-testid="reality-compare-divider"
          style={{ left: `${comparePct}%` }}
          onPointerDown={(e) => {
            e.stopPropagation();
            const container = containerRef.current;
            if (!container) return;
            const updateFromClientX = (clientX: number) => {
              const rect = container.getBoundingClientRect();
              const nextPct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
              setComparePct(nextPct);
            };
            updateFromClientX(e.clientX);
            const onMove = (ev: PointerEvent) => updateFromClientX(ev.clientX);
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
          className="absolute inset-y-0 z-20 w-8 -ml-4 flex items-center justify-center cursor-ew-resize group"
          role="slider"
          aria-label="Compare live cassettes against real photograph"
          aria-valuemin={8}
          aria-valuemax={92}
          aria-valuenow={Math.round(comparePct)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setComparePct((p) => Math.max(8, p - 4));
            if (e.key === 'ArrowRight') setComparePct((p) => Math.min(92, p + 4));
          }}
        >
          <div className="w-[2px] h-full bg-[#D9A77A] shadow-[0_0_12px_rgba(217,167,122,0.65)]" />
          <div className="absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="pointer-events-none px-2.5 py-0.5 rounded-full bg-[#0E0F10]/92 border border-white/14 font-mono text-[9px] text-[#D9A77A] tracking-wider uppercase -translate-x-2">
              Cassettes
            </span>
            <div className="w-9 h-9 rounded-full bg-[#0E0F10] text-[#F2F3F1] border-2 border-[#D9A77A] flex items-center justify-center font-mono text-[11px] font-bold group-hover:scale-110 transition-transform shadow-lg">
              ⇄
            </div>
            <span className="pointer-events-none px-2.5 py-0.5 rounded-full bg-[#0E0F10]/92 border border-white/14 font-mono text-[9px] text-[#F2F3F1] tracking-wider uppercase translate-x-2">
              Photo
            </span>
          </div>
        </div>
      )}

      {/* Inside View Interactive Action Bar OR Dock Sub-Variant Picker OR Hover Readout */}
      {!hudHidden && viewMode === 'inside' ? (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 rounded-full bg-[#0E0F10]/90 border border-white/14 px-4 py-2 shadow-xl">
          <span className="font-mono text-[11px] text-[#F2F3F1] whitespace-nowrap">
            Interior Panorama · Exposed 2×6 Rafters &amp; Level 50×26&quot; Clerestories
          </span>
          {onSwitchToCadInside && (
            <button
              type="button"
              onClick={onSwitchToCadInside}
              className="px-3 py-1 rounded-full bg-[#D9A77A] hover:bg-[#E4BA94] text-[#0E0F10] font-mono text-[10px] font-semibold cursor-pointer whitespace-nowrap"
            >
              Walk Inside 3D →
            </button>
          )}
        </div>
      ) : !hudHidden && equippedDock && !isLive3DMode && (equippedDock.slotKind === 'upper' || equippedDock.slotKind === 'roof' || equippedDock.slotKind === 'floor') ? (
        <div className="absolute bottom-[82px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 rounded-full bg-[#0E0F10]/92 border border-white/14 px-3 py-1 shadow-lg">
          <span className="font-mono text-[10px] text-[#C4C7C5] pr-1.5 whitespace-nowrap">
            {equippedDock.slotKind === 'upper'
              ? 'Upper Infill:'
              : equippedDock.slotKind === 'roof'
                ? 'Roof Infill:'
                : 'Floor Infill:'}
          </span>
          {equippedDock.slotKind === 'upper' &&
            (['UG', 'UL', 'US'] as UpperBayType[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setDockUpperVariant(v)}
                className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] cursor-pointer transition-colors ${
                  dockUpperVariant === v
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:bg-white/10'
                }`}
              >
                {UPPER_VARIANT_META[v].shortLabel} ({v})
              </button>
            ))}
          {equippedDock.slotKind === 'roof' &&
            (['ZN', 'SK', 'IN'] as RoofBayType[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setDockRoofVariant(v)}
                className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] cursor-pointer transition-colors ${
                  dockRoofVariant === v
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:bg-white/10'
                }`}
              >
                {ROOF_VARIANT_META[v].shortLabel} ({v})
              </button>
            ))}
          {equippedDock.slotKind === 'floor' &&
            (['PL', 'CD', 'CN'] as FloorBayType[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setDockFloorVariant(v)}
                className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] cursor-pointer transition-colors ${
                  dockFloorVariant === v
                    ? 'bg-[#F2F3F1] text-[#0E0F10] font-semibold'
                    : 'text-[#C4C7C5] hover:bg-white/10'
                }`}
              >
                {FLOOR_VARIANT_META[v].shortLabel} ({v})
              </button>
            ))}
        </div>
      ) : (!hudHidden && !isLive3DMode && (hoveredSlot || equippedDock)) ? (
        <div className="hidden sm:block pointer-events-none absolute bottom-[74px] left-1/2 -translate-x-1/2 z-20 max-w-[92%]">
          <p className="font-mono text-[10px] sm:text-[11px] text-[#F2F3F1] bg-[#0E0F10]/88 border border-white/14 rounded-full px-3.5 py-1 text-center whitespace-nowrap shadow-md">
            {hoveredSlot
              ? `${hoveredSlot.title} · Locked ${hoveredSlot.dims} · 0.502" dado · M12 edge-bolt · Click to Genie-swap`
              : `Equipped ${equippedDock!.code} (${equippedDock!.shortName}) · Click any ${equippedDock!.targetVariantLabel} slot to Genie-swap`}
          </p>
        </div>
      ) : null}

      {/* Sculptural macOS OS X Genie Cassette Dock — Shown in Plates Mode */}
      {!hudHidden && viewMode !== 'inside' && !isLive3DMode && (
      <div
        data-testid="reality-macos-dock"
        className="hidden sm:block absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[66%] xl:max-w-[72%]"
      >
        <div className="flex items-end gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-[18px] sm:rounded-[22px] bg-[#0E0F10]/90 border border-white/14 shadow-[0_14px_34px_rgba(0,0,0,0.55)] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {REALITY_DOCK_CASSETTES.map((item) => {
            const isEquipped = equippedDock?.code === item.code;
            const isBouncing = bouncingDockIdxs.includes(item.dockIndex);
            const isHovered = hoveredDockIdx === item.dockIndex;
            const isNeighbor =
              hoveredDockIdx !== null && Math.abs(hoveredDockIdx - item.dockIndex) === 1;
            const studioPhoto = CASSETTE_STUDIO_PHOTOS[item.code];
            const itemDims = getInvariantCassetteDims(item.slotKind, config.specSystem);

            return (
              <div key={item.code} className="relative flex flex-col items-center shrink-0">
                {/* Divider between Lower Wall cassettes (0..4) and Upper/Roof/Floor cassettes (5..7) */}
                {item.dockIndex === 5 && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-1 top-1.5 bottom-2.5 w-px bg-white/20"
                  />
                )}
                <button
                  type="button"
                  data-testid={`dock-cassette-${item.code}`}
                  data-dock-bouncing={isBouncing ? 'true' : 'false'}
                  aria-pressed={isEquipped}
                  title={`${item.code} · ${item.shortName} (${itemDims.label}) — Click to equip as Genie swap brush`}
                  onClick={() => {
                    setHasInteracted(true);
                    setEquippedDock((curr) => (curr?.code === item.code ? null : item));
                  }}
                  onMouseEnter={() => setHoveredDockIdx(item.dockIndex)}
                  onMouseLeave={() => setHoveredDockIdx(null)}
                  style={{
                    transform: isHovered
                      ? 'translateY(-7px) scale(1.22)'
                      : isNeighbor
                        ? 'translateY(-3px) scale(1.08)'
                        : 'translateY(0) scale(1)',
                  }}
                  className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl overflow-hidden border transition-transform duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A77A] ${
                    isEquipped
                      ? 'border-[#D9A77A] ring-2 ring-[#D9A77A] shadow-lg'
                      : 'border-white/20 hover:border-white'
                  } ${isBouncing ? 'animate-macos-dock-bounce' : ''}`}
                >
                  <img
                    src={studioPhoto.src}
                    alt={`${item.shortName} ${itemDims.label} modular cassette`}
                    loading="eager"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-[#131314]/88 px-0.5 py-0.5 font-mono text-[8px] font-bold tracking-tight text-[#F2F3F1] text-center leading-none">
                    {item.code}
                  </span>
                </button>
                {/* Warm cedar active dot beneath equipped cassette */}
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full transition-opacity ${
                    isEquipped ? 'bg-[#D9A77A] opacity-100' : 'bg-white/35 opacity-45'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
