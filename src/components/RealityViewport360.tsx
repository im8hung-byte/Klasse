import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  Compass,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ConfigState,
  FLOOR_VARIANT_META,
  FloorBayType,
  HOUSE_PRESETS,
  isPresetRotationAllowed,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  ROOF_VARIANT_META,
  RoofBayType,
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
  getRealityFacadePlane,
  REALITY_DOCK_CASSETTES,
  RealityDockItem,
} from '../lib/cassetteSwaps';
import { CASSETTE_STUDIO_PHOTOS } from '../lib/mediaAssets';
import {
  clampPanPercent,
  computeDragStationStep,
  computeHomographyMatrix3d,
  projectImageCoordToCoverViewport,
  projectQuadToCoverViewportPx,
} from '../lib/realityOrbit';
import {
  ASSET_CLASSIFICATION_LABELS,
  clampStreetViewZoom,
  findStreetViewNode,
  getNodeClassification,
  getStreetViewTour,
  stepStreetViewNodeId,
  STREET_VIEW_MAX_ZOOM,
  StreetViewLink,
  StreetViewNode,
} from '../lib/streetViewGraph';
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
  activeNodeId?: string;
  onSelectNode?: (nodeId: string) => void;
  onActiveNodeChange?: (node: StreetViewNode) => void;
  onSyncSunPreset?: (sun: SunPresetId) => void;
  onClickBay: (side: WallSide, index: number) => void;
  onSetBayType?: (side: WallSide, index: number, bay: WallBayType) => void;
  onClickUpperBay?: (side: WallSide, index: number) => void;
  onSetUpperBay?: (side: WallSide, index: number, bay: UpperBayType) => void;
  onClickRoofBay?: (index: number) => void;
  onSetRoofBay?: (index: number, bay: RoofBayType) => void;
  onClickFloorBay?: (index: number) => void;
  onSetFloorBay?: (index: number, bay: FloorBayType) => void;
  onToggleUpper?: () => void;
  onToggleRoof?: () => void;
  summaryLabel?: string;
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

type DollyDirection = 'in' | 'out' | 'left' | 'right' | 'fade';

const BAY_LABELS: Record<WallBayType, string> = {
  SO: 'Solid Cedar Ply',
  GL: 'Full-Height Glass',
  LV: 'Cedar Louvers',
  DR: 'Flush Cedar Door',
  SV: 'Service Utility',
};

const SUN_GRADE_FILTER: Record<SunPresetId, string> = {
  morning: 'none',
  midday: 'brightness(1.03) contrast(1.02)',
  golden: 'brightness(1.01) contrast(1.04) saturate(1.08) sepia(0.06)',
  dusk: 'brightness(0.76) contrast(1.12) saturate(0.95)',
};

const GENIE_DURATION_MS = 640;
const DOLLY_DURATION_MS = 340;
const HOMO_W = 400;
const HOMO_H = 260;

export function RealityViewport360({
  config,
  sunPreset,
  activeNodeId,
  onSelectNode,
  onActiveNodeChange,
  onSyncSunPreset,
  onClickBay,
  onSetBayType,
  onClickUpperBay,
  onSetUpperBay,
  onClickRoofBay,
  onSetRoofBay,
  onClickFloorBay,
  onSetFloorBay,
  onToggleUpper,
  onToggleRoof,
  summaryLabel,
  selectedBayLabel,
}: RealityViewport360Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeOnePieceCode: WallBayType = config.walls.front[0] ?? 'SO';

  const tourNodes = useMemo(
    () => getStreetViewTour(config.presetId, activeOnePieceCode),
    [config.presetId, activeOnePieceCode],
  );

  const [internalNodeId, setInternalNodeId] = useState<string>(tourNodes[0]?.id ?? 'south-overview');
  const resolvedNodeId = activeNodeId && tourNodes.some((n) => n.id === activeNodeId)
    ? activeNodeId
    : tourNodes.some((n) => n.id === internalNodeId)
      ? internalNodeId
      : (tourNodes[0]?.id ?? 'south-overview');

  const activeNode = useMemo(
    () => findStreetViewNode(tourNodes, resolvedNodeId),
    [tourNodes, resolvedNodeId],
  );

  const [outgoingTransition, setOutgoingTransition] = useState<{
    nodeId: string;
    direction: DollyDirection;
  } | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragParallaxPx, setDragParallaxPx] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [showWalkArrows, setShowWalkArrows] = useState<boolean>(true);
  const [showMiniMap, setShowMiniMap] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) {
        setShowMiniMap(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [showAllCassettes, setShowAllCassettes] = useState<boolean>(false);
  const [builderMode, setBuilderMode] = useState<boolean>(false);
  const [builderWall, setBuilderWall] = useState<WallSide>('front');
  const [compareCurtain, setCompareCurtain] = useState<boolean>(false);
  const [comparePct, setComparePct] = useState<number>(56);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [loadedSrcs, setLoadedSrcs] = useState<Record<string, boolean>>({});
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({ w: 920, h: 580 });

  // Cassette hot-swap dock state
  const [equippedDock, setEquippedDock] = useState<RealityDockItem | null>(null);
  const [dockUpperVariant, setDockUpperVariant] = useState<UpperBayType>('UL');
  const [dockRoofVariant, setDockRoofVariant] = useState<RoofBayType>('SK');
  const [dockFloorVariant, setDockFloorVariant] = useState<FloorBayType>('CD');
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

  const swapSeqRef = useRef<number>(0);
  const transitionTimerRef = useRef<number | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    lastX: number;
    accumDx: number;
    startPanX: number;
    startPanY: number;
    startClientX: number;
    startClientY: number;
  }>({
    active: false,
    lastX: 0,
    accumDx: 0,
    startPanX: 0,
    startPanY: 0,
    startClientX: 0,
    startClientY: 0,
  });

  const activePreset = HOUSE_PRESETS[config.presetId];
  const isBaseCompound = config.presetId === 'base';
  const isOnePiece = config.presetId === 'one-piece';
  const rotationAllowed = isPresetRotationAllowed(config.presetId);
  const isLiveSteelSpec = config.specSystem === 'jackshill-live';

  // Notify parent whenever the active Street View node changes
  useEffect(() => {
    onActiveNodeChange?.(activeNode);
  }, [activeNode, onActiveNodeChange]);

  // Measure container accurately so Street View ground arrows and cassette overlays lock to object-cover coordinates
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
  }, [isFullscreen]);

  // Reset cleanly on preset change
  useEffect(() => {
    const firstId = tourNodes[0]?.id ?? 'south-overview';
    setInternalNodeId(firstId);
    onSelectNode?.(firstId);
    setAutoTour(false);
    setCompareCurtain(false);
    setShowAllCassettes(false);
    setBuilderMode(false);
    setBuilderWall('front');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDragParallaxPx(0);
    setHoveredSlot(null);
    setActiveSwaps({});
    setLockedSlots({});
    setEquippedDock(null);
  }, [config.presetId]);

  // Sync native Blue Hour node automatically whenever the active model includes a dusk viewpoint
  useEffect(() => {
    const duskNode = tourNodes.find((n) => n.isNativeDusk);
    if (!duskNode) return;
    if (sunPreset === 'dusk' && activeNode.id !== duskNode.id) {
      setInternalNodeId(duskNode.id);
      onSelectNode?.(duskNode.id);
    } else if (sunPreset !== 'dusk' && activeNode.id === duskNode.id) {
      const homeId = tourNodes[0]?.id ?? 'south-overview';
      setInternalNodeId(homeId);
      onSelectNode?.(homeId);
    }
  }, [sunPreset, tourNodes]);

  // Lock body scroll in fullscreen lightbox and close on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const navigateToNode = useCallback(
    (targetId: string, direction: DollyDirection = 'in') => {
      if (!tourNodes.some((n) => n.id === targetId)) return;
      if (targetId === activeNode.id) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (!prefersReduced) {
        if (transitionTimerRef.current) {
          window.clearTimeout(transitionTimerRef.current);
        }
        setOutgoingTransition({ nodeId: activeNode.id, direction });
        transitionTimerRef.current = window.setTimeout(() => {
          setOutgoingTransition(null);
        }, DOLLY_DURATION_MS);
      }

      setInternalNodeId(targetId);
      onSelectNode?.(targetId);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setDragParallaxPx(0);
      setHoveredSlot(null);
      setCompareCurtain(false);

      const targetNode = tourNodes.find((n) => n.id === targetId);
      if (targetNode?.isNativeDusk) {
        onSyncSunPreset?.('dusk');
      } else if (activeNode.isNativeDusk && sunPreset === 'dusk') {
        onSyncSunPreset?.('morning');
      }
    },
    [activeNode.id, activeNode.isNativeDusk, onSelectNode, onSyncSunPreset, sunPreset, tourNodes],
  );

  const stepOrbit = useCallback(
    (delta: 1 | -1) => {
      if (!rotationAllowed) return;
      setAutoTour(false);
      const nextId = stepStreetViewNodeId(tourNodes, activeNode.id, delta);
      navigateToNode(nextId, delta > 0 ? 'right' : 'left');
    },
    [activeNode.id, navigateToNode, rotationAllowed, tourNodes],
  );

  // Calm automated Street View tour across viewpoints (disabled when preset rotation is locked)
  useEffect(() => {
    if (!autoTour || !rotationAllowed) {
      if (autoTour && !rotationAllowed) setAutoTour(false);
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAutoTour(false);
      return;
    }
    const timer = window.setInterval(() => {
      const nextId = stepStreetViewNodeId(tourNodes, activeNode.id, 1);
      navigateToNode(nextId, 'right');
    }, 3200);
    return () => window.clearInterval(timer);
  }, [autoTour, activeNode.id, navigateToNode, rotationAllowed, tourNodes]);

  const applyZoom = useCallback((nextZoomRaw: number) => {
    const nextZoom = clampStreetViewZoom(nextZoomRaw);
    setZoom(nextZoom);
    if (nextZoom <= 1.02) {
      setPan({ x: 0, y: 0 });
    } else {
      setPan((prev) => ({
        x: clampPanPercent(prev.x, nextZoom),
        y: clampPanPercent(prev.y, nextZoom),
      }));
    }
  }, []);

  const handleResetView = useCallback(() => {
    setAutoTour(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDragParallaxPx(0);
    setHoveredSlot(null);
    setEquippedDock(null);
    setCompareCurtain(false);
    setShowAllCassettes(false);
    const homeId = tourNodes[0]?.id ?? 'south-overview';
    if (activeNode.id !== homeId) {
      navigateToNode(homeId, 'out');
    }
  }, [activeNode.id, navigateToNode, tourNodes]);

  const handleDownloadActivePhoto = useCallback(() => {
    const ext = activeNode.src.endsWith('.svg') ? 'svg' : 'jpg';
    const link = document.createElement('a');
    link.href = activeNode.src;
    link.download = `modular-timber-${config.presetId}-${activeNode.id}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [activeNode.id, activeNode.src, config.presetId]);

  // Normalized cassette arrays for optional live 4-band overlay on calibrated plates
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

  const isResizedFromPreset =
    config.walls.front.length !== activePreset.baysX ||
    Math.max(0, config.walls.right.length) !== activePreset.baysZ;

  const facadePlane = useMemo(() => {
    if (!activeNode.facadeStationId || activeNode.category === 'interior') return null;
    const viewModeArg = activeNode.category === 'dusk' ? 'dusk' : 'orbit';
    return getRealityFacadePlane(config.presetId, activeNode.facadeStationId, viewModeArg);
  }, [activeNode.category, activeNode.facadeStationId, config.presetId]);

  const activeSide: WallSide = facadePlane?.wallSide ?? 'front';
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

  // Trigger Genie swap animation whenever a bay changes while viewing a calibrated elevation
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

  // Keyboard Street View navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepOrbit(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepOrbit(-1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const forwardLink =
        activeNode.links.find((l) => Math.abs(l.arrowDeg) <= 45) ?? activeNode.links[0];
      if (forwardLink) navigateToNode(forwardLink.targetId, 'in');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const backLink = activeNode.links.find((l) => Math.abs(l.arrowDeg) >= 135);
      if (backLink) navigateToNode(backLink.targetId, 'out');
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoom(zoom + 0.35);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      applyZoom(zoom - 0.35);
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      handleResetView();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      setIsFullscreen((v) => !v);
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      setHudHidden((v) => !v);
    }
  };

  // Pointer + multi-touch pinch-to-zoom + smooth 2D pan + horizontal Street View drag orbit
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [role="slider"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(10, dist), zoom };
      dragRef.current.active = false;
      setIsDragging(false);
      return;
    }

    setAutoTour(false);
    setIsDragging(true);
    dragRef.current = {
      active: true,
      lastX: e.clientX,
      accumDx: 0,
      startPanX: pan.x,
      startPanY: pan.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch-to-zoom on touch screens
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStartRef.current.dist;
      applyZoom(pinchStartRef.current.zoom * ratio);
      return;
    }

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

    if (!rotationAllowed) {
      return;
    }

    const frameDx = e.clientX - ds.lastX;
    ds.lastX = e.clientX;
    ds.accumDx += frameDx;

    const stepPx = Math.max(82, Math.round(containerSize.w * 0.11));
    // Tactile optical parallax feedback while dragging toward the next angle
    setDragParallaxPx(Math.max(-22, Math.min(22, (ds.accumDx / stepPx) * 18)));

    const { steps, remainderPx } = computeDragStationStep(ds.accumDx, stepPx);
    if (steps !== 0) {
      ds.accumDx = remainderPx;
      setDragParallaxPx(0);
      stepOrbit(steps > 0 ? -1 : 1);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    const ds = dragRef.current;
    if (ds.active) {
      ds.active = false;
      setIsDragging(false);
      setDragParallaxPx(0);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released pointer
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || zoom > 1.02) {
      e.preventDefault();
      applyZoom(zoom - e.deltaY * 0.0028);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [role="slider"]')) return;
    applyZoom(zoom > 1.15 ? 1 : 1.85);
  };

  // Cassette bay click handlers (for optional photo-overlay bay editing)
  const handleLowerBayClick = (index: number) => {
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

  const lowerDims = getInvariantCassetteDims('lower', config.specSystem);
  const upperDims = getInvariantCassetteDims('upper', config.specSystem);
  const roofDims = getInvariantCassetteDims('roof', config.specSystem);
  const floorDims = getInvariantCassetteDims('floor', config.specSystem);
  const defaultPresetSideBays = HOUSE_PRESETS[config.presetId].walls[activeSide] ?? [];
  const isDuskScene = Boolean(activeNode.isNativeDusk) || sunPreset === 'dusk';
  const stageCenterPct = projectedStage
    ? Math.max(12, Math.min(88, projectedStage.leftPct + projectedStage.widthPct * 0.5))
    : 50;

  const availableBuilderWalls: WallSide[] = activePreset.isOpenRun
    ? ['front']
    : (['front', 'right', 'rear', 'left'] as WallSide[]).filter(
        (s) => (config.walls[s]?.length ?? 0) > 0,
      );
  const effectiveBuilderWall: WallSide = availableBuilderWalls.includes(builderWall)
    ? builderWall
    : 'front';
  const builderWallBays = config.walls[effectiveBuilderWall] ?? [];

  const handleToggleBuildMode = (enable: boolean) => {
    setBuilderMode(enable);
    setCompareCurtain(false);
    if (enable) {
      setAutoTour(false);
      setShowAllCassettes(Boolean(facadePlane));
      if (availableBuilderWalls.includes(activeSide)) {
        setBuilderWall(activeSide);
      }
    } else {
      setShowAllCassettes(false);
      setEquippedDock(null);
    }
  };

  const handleBuilderStripBayClick = (index: number) => {
    if (equippedDock?.slotKind === 'lower' && equippedDock.lowerType && onSetBayType) {
      if (builderWallBays[index] === equippedDock.lowerType) {
        onClickBay(effectiveBuilderWall, index);
      } else {
        onSetBayType(effectiveBuilderWall, index, equippedDock.lowerType);
      }
      return;
    }
    onClickBay(effectiveBuilderWall, index);
  };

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
      return <UpperCassetteFace type={value as UpperBayType} isDusk={isDuskScene} showCodeTag />;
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

  const getLinkTransitionDir = (link: StreetViewLink): DollyDirection => {
    if (link.kind === 'door' || link.kind === 'drone') return 'in';
    if (Math.abs(link.arrowDeg) >= 135) return 'out';
    if (link.arrowDeg <= -35) return 'left';
    if (link.arrowDeg >= 35) return 'right';
    return 'in';
  };

  const showDuskTint = sunPreset === 'dusk' && !activeNode.isNativeDusk;
  const activeLoaded = Boolean(loadedSrcs[activeNode.src]);
  const showCassetteDock = Boolean(builderMode || (facadePlane && (showAllCassettes || compareCurtain || equippedDock)));

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={`Reality Street View — ${activeNode.title}`}
      data-testid="reality-360-viewport"
      data-view-mode={builderMode ? 'build' : 'explore'}
      data-orbit-angle={activeNode.angleDeg}
      data-station-id={activeNode.id}
      data-preset-id={config.presetId}
      data-spec-system={config.specSystem}
      data-rotation-allowed={rotationAllowed ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      style={{ touchAction: zoom > 1.02 ? 'none' : 'pan-y' }}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[80] w-screen h-screen rounded-none'
          : 'relative w-full h-full'
      } overflow-hidden select-none bg-[#0B0C0D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A77A] ${
        isDragging
          ? 'cursor-grabbing'
          : zoom > 1.02
            ? 'cursor-move'
            : rotationAllowed
              ? 'cursor-grab'
              : 'cursor-zoom-in'
      }`}
    >
      {/* Direct Hero-Guided Photographic Stage */}
      <div
        data-testid="reality-cinema-stage"
        className="absolute inset-0"
      >
        {/* GPU-Accelerated Photographic Multi-Angle Layer Stack */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            transform: `scale(${zoom}) translate3d(${pan.x}%, ${pan.y}%, 0) translateX(${dragParallaxPx}px)`,
            transition: isDragging
              ? 'none'
              : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {tourNodes.map((node) => {
            const isActive = node.id === activeNode.id;
            const isOutgoing = outgoingTransition?.nodeId === node.id;
            const plateFilter = node.isNativeDusk ? 'none' : SUN_GRADE_FILTER[sunPreset];

            let nodeTransform = 'scale(1)';
            if (isOutgoing && outgoingTransition) {
              if (outgoingTransition.direction === 'in') nodeTransform = 'scale(1.06)';
              else if (outgoingTransition.direction === 'out') nodeTransform = 'scale(0.95)';
              else if (outgoingTransition.direction === 'right') nodeTransform = 'translateX(-2.2%) scale(1.02)';
              else if (outgoingTransition.direction === 'left') nodeTransform = 'translateX(2.2%) scale(1.02)';
            }

            if (failedSrcs[node.src]) {
              return isActive ? (
                <div
                  key={node.id}
                  className="absolute inset-0 bg-gradient-to-br from-[#232629] to-[#111214] flex flex-col items-center justify-center gap-2 text-white/85 p-6 text-center"
                >
                  <Compass className="w-8 h-8 text-[#D9A77A]" aria-hidden="true" />
                  <p className="font-display text-base font-semibold">{node.title}</p>
                  <p className="text-xs text-white/65 max-w-md">{node.subtitle}</p>
                </div>
              ) : null;
            }

            return (
              <img
                key={node.id}
                src={node.src}
                alt={node.alt}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                draggable={false}
                aria-hidden={!isActive}
                onLoad={() => setLoadedSrcs((prev) => ({ ...prev, [node.src]: true }))}
                onError={() => setFailedSrcs((prev) => ({ ...prev, [node.src]: true }))}
                style={{
                  opacity: isActive ? 1 : 0,
                  zIndex: isActive ? 3 : isOutgoing ? 2 : 1,
                  transform: nodeTransform,
                  filter: plateFilter,
                  transition: `opacity ${DOLLY_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${DOLLY_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), filter 280ms ease`,
                }}
                className={`absolute inset-0 w-full h-full pointer-events-none select-none will-change-[opacity,transform] ${
                  node.src.endsWith('.svg')
                    ? 'object-contain bg-[#F6F7F5] p-2 sm:p-4'
                    : isOnePiece && node.category === 'detail'
                      ? 'object-contain bg-[#EAE6DF]'
                      : 'object-cover'
                }`}
              />
            );
          })}

          {/* Subtle shimmer only while the initial high-res photo is decoding */}
          {!activeLoaded && !failedSrcs[activeNode.src] && (
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[4] bg-[#141618] flex items-center justify-center"
            >
              <span className="font-mono text-xs text-white/70">
                Loading architectural view…
              </span>
            </div>
          )}

          {/* Dusk twilight grade on daytime plates when Dusk lighting is chosen on non-Base presets */}
          {showDuskTint && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[4] bg-gradient-to-b from-[#161B22]/45 via-[#201E1C]/26 to-[#2B1F14]/24 mix-blend-multiply"
            />
          )}

          {/* Optional Interactive 4-Band Cassette Hot-Swap Stage (Only shown when editing bays / comparing) */}
          {facadePlane && projectedStage && !autoTour && (showAllCassettes || compareCurtain || equippedDock || Object.keys(activeSwaps).length > 0) && (
            <div
              style={{
                clipPath:
                  compareCurtain
                    ? `inset(0 ${100 - comparePct}% 0 0)`
                    : undefined,
              }}
              className="pointer-events-none absolute inset-0 z-[6]"
            >
              <div
                data-testid="reality-cassette-stage"
                data-side={activeSide}
                data-bays-count={bayCount}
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
                {/* Roof Band */}
                <div
                  style={{
                    height: `${projectedStage.roofSharePct}%`,
                    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
                  }}
                  className="grid w-full shrink-0 gap-0"
                >
                  {activeRoofBays.map((roofType, idx) => {
                    const slotKey = `roof-${idx}`;
                    const swap = activeSwaps[slotKey];
                    const isLocked = Boolean(lockedSlots[slotKey]);
                    const isModified = roofType !== 'ZN' || !config.roofOn;
                    const renderOpaque =
                      isResizedFromPreset ||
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
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRoofBayClick(idx);
                        }}
                        onMouseEnter={() =>
                          setHoveredSlot({
                            kind: 'roof',
                            index: idx,
                            code: roofType,
                            title: `Roof RF${idx + 1} · ${meta.name}`,
                            dims: `${roofDims.label} ${roofDims.orientationLabel}`,
                          })
                        }
                        onMouseLeave={() => setHoveredSlot(null)}
                        aria-label={`Roof bay ${idx + 1}: ${meta.name}. Click to swap`}
                        className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer ${
                          isLocked ? 'animate-cassette-lock' : ''
                        }`}
                      >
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
                            renderOpaque ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                          }`}
                        >
                          <RoofCassetteFace
                            type={roofType}
                            isDusk={isDuskScene}
                            isAerial={facadePlane.isAerial}
                            showCodeTag={showAllCassettes || isModified}
                          />
                        </div>
                        {swap && (
                          <div
                            aria-hidden="true"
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
                      </button>
                    );
                  })}
                </div>

                {/* Upper Clerestory Band */}
                <div
                  style={{
                    height: `${projectedStage.upperSharePct}%`,
                    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
                  }}
                  className="grid w-full shrink-0 gap-0"
                >
                  {activeUpperBays.map((upperType, idx) => {
                    const slotKey = `upper-${idx}`;
                    const swap = activeSwaps[slotKey];
                    const isLocked = Boolean(lockedSlots[slotKey]);
                    const isModified = upperType !== 'UG' || !config.upperRow;
                    const renderOpaque =
                      isResizedFromPreset ||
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
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpperBayClick(idx);
                        }}
                        onMouseEnter={() =>
                          setHoveredSlot({
                            kind: 'upper',
                            index: idx,
                            code: upperType,
                            title: `Upper U${idx + 1} · ${meta.name}`,
                            dims: `${upperDims.label} ${upperDims.orientationLabel}`,
                          })
                        }
                        onMouseLeave={() => setHoveredSlot(null)}
                        aria-label={`Upper bay ${idx + 1}: ${meta.name}. Click to swap`}
                        className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer ${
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
                            renderOpaque ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                          }`}
                        >
                          <UpperCassetteFace
                            type={upperType}
                            isDusk={isDuskScene}
                            showCodeTag={showAllCassettes || isModified}
                          />
                        </div>
                        {swap && (
                          <div
                            aria-hidden="true"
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
                      </button>
                    );
                  })}
                </div>

                {/* Lower Wall Band */}
                <div
                  style={{
                    height: `${projectedStage.lowerSharePct}%`,
                    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
                  }}
                  className="grid w-full shrink-0 gap-0"
                >
                  {activeLowerBays.map((bayType, idx) => {
                    const slotKey = `lower-${idx}`;
                    const swap = activeSwaps[slotKey];
                    const isLocked = Boolean(lockedSlots[slotKey]);
                    const isModified = bayType !== (defaultPresetSideBays[idx] ?? bayType);
                    const renderOpaque =
                      isResizedFromPreset ||
                      showAllCassettes ||
                      compareCurtain ||
                      isModified ||
                      Boolean(swap) ||
                      equippedDock?.slotKind === 'lower';
                    return (
                      <button
                        key={slotKey}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLowerBayClick(idx);
                        }}
                        onMouseEnter={() =>
                          setHoveredSlot({
                            kind: 'lower',
                            index: idx,
                            code: bayType,
                            title: `${activeSide.toUpperCase()} Bay ${idx + 1} · ${BAY_LABELS[bayType]}`,
                            dims: `${lowerDims.label} ${lowerDims.orientationLabel}`,
                          })
                        }
                        onMouseLeave={() => setHoveredSlot(null)}
                        aria-label={`Lower wall bay ${idx + 1}: ${BAY_LABELS[bayType]}. Click to swap`}
                        className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer ${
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
                            renderOpaque ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                          }`}
                        >
                          <LowerCassetteFace
                            type={bayType}
                            isDusk={isDuskScene}
                            isLiveSpec={isLiveSteelSpec}
                            showCodeTag={showAllCassettes || isModified}
                          />
                        </div>
                        {swap && (
                          <div
                            aria-hidden="true"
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
                      </button>
                    );
                  })}
                </div>

                {/* Floor Band */}
                <div
                  style={{
                    height: `${projectedStage.floorSharePct}%`,
                    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
                  }}
                  className="grid w-full shrink-0 gap-0"
                >
                  {activeFloorBays.map((floorType, idx) => {
                    const slotKey = `floor-${idx}`;
                    const swap = activeSwaps[slotKey];
                    const isLocked = Boolean(lockedSlots[slotKey]);
                    const isModified = floorType !== 'PL';
                    const renderOpaque =
                      isResizedFromPreset ||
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
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFloorBayClick(idx);
                        }}
                        onMouseEnter={() =>
                          setHoveredSlot({
                            kind: 'floor',
                            index: idx,
                            code: floorType,
                            title: `Floor FL${idx + 1} · ${meta.name}`,
                            dims: `${floorDims.label} ${floorDims.orientationLabel}`,
                          })
                        }
                        onMouseLeave={() => setHoveredSlot(null)}
                        aria-label={`Floor bay ${idx + 1}: ${meta.name}. Click to swap`}
                        className={`group relative w-full h-full p-0 border-0 bg-transparent cursor-pointer ${
                          isLocked ? 'animate-cassette-lock' : ''
                        }`}
                      >
                        <div
                          key={swap ? `in-${swap.id}` : `rest-${floorType}`}
                          className={`w-full h-full ${swap ? 'animate-macos-genie-in' : ''} ${
                            renderOpaque ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                          }`}
                        >
                          <FloorCassetteFace
                            type={floorType}
                            foundation={config.floorType}
                            isDusk={isDuskScene}
                            showCodeTag={showAllCassettes || isModified}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Street View Ground Navigation Arrows */}
          {!hudHidden && !builderMode && showWalkArrows && !showAllCassettes && !compareCurtain && zoom <= 1.15 && (
            <div className="pointer-events-none absolute inset-0 z-[9]">
              {activeNode.links.map((link) => {
                const projected = projectImageCoordToCoverViewport(
                  link.xPct,
                  link.yPct,
                  containerSize.w,
                  containerSize.h,
                  16 / 9,
                );
                if (!projected.visible) return null;

                return (
                  <button
                    key={`${activeNode.id}-${link.targetId}`}
                    type="button"
                    data-testid={`streetview-link-${link.targetId}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setAutoTour(false);
                      navigateToNode(link.targetId, getLinkTransitionDir(link));
                    }}
                    aria-label={link.label}
                    style={{
                      left: `${projected.xPct}%`,
                      top: `${projected.yPct}%`,
                    }}
                    className="pointer-events-auto group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                  >
                    <span className="mb-1.5 px-2.5 py-1 rounded-md bg-[#0B0C0D]/90 border border-white/16 text-[11px] font-medium text-white whitespace-nowrap shadow-xl opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition-all duration-150 pointer-events-none">
                      {link.label}
                    </span>

                    {link.kind === 'walk' ? (
                      <span
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/86 hover:bg-white text-[#131314] border-2 border-[#131314]/20 shadow-[0_10px_24px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform duration-150 group-hover:scale-110"
                        style={{
                          transform: `perspective(240px) rotateX(48deg) rotateZ(${link.arrowDeg}deg)`,
                        }}
                      >
                        <ChevronUp className="w-7 h-7 stroke-[2.6]" aria-hidden="true" />
                      </span>
                    ) : link.kind === 'door' ? (
                      <span className="w-10 h-10 rounded-full bg-[#0B0C0D]/84 hover:bg-[#D9A77A] text-white hover:text-[#0B0C0D] border border-white/40 shadow-[0_8px_22px_rgba(0,0,0,0.5)] flex items-center justify-center transition-all duration-150 group-hover:scale-110">
                        <DoorOpen className="w-4.5 h-4.5" aria-hidden="true" />
                      </span>
                    ) : link.kind === 'drone' ? (
                      <span className="px-3 py-1.5 rounded-full bg-[#0B0C0D]/84 hover:bg-white text-white hover:text-[#0B0C0D] border border-white/30 shadow-[0_8px_22px_rgba(0,0,0,0.5)] inline-flex items-center gap-1.5 text-[11px] font-medium transition-all duration-150 group-hover:scale-105">
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Aerial</span>
                      </span>
                    ) : (
                      <span className="px-3 py-1.5 rounded-full bg-[#0B0C0D]/84 hover:bg-[#D9A77A] text-white hover:text-[#0B0C0D] border border-white/30 shadow-[0_8px_22px_rgba(0,0,0,0.5)] inline-flex items-center gap-1.5 text-[11px] font-medium transition-all duration-150 group-hover:scale-105 whitespace-nowrap">
                        <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{activeNode.isNativeDusk ? 'Daylight' : 'Blue Hour'}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Top & Bottom Readability Scrims */}
      {!hudHidden && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 z-[11] bg-gradient-to-b from-black/55 via-black/18 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 z-[11] bg-gradient-to-t from-black/62 via-black/18 to-transparent"
          />
        </>
      )}

      {/* Restore HUD button when Clean Feed is active */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Show Street View controls"
          className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 rounded-lg bg-[#0B0C0D]/90 border border-white/20 px-3 py-2 text-xs font-medium text-white hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
        >
          <Eye className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
          Show Controls
        </button>
      )}

      {/* Top Bar: Viewpoint Title + Explore / Build Controls */}
      {!hudHidden && (
        <div className="absolute top-3 inset-x-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
          {/* Top-Left: Clean Viewpoint Header */}
          <div
            data-testid="streetview-location-card"
            title={ASSET_CLASSIFICATION_LABELS[getNodeClassification(activeNode)]}
            className="pointer-events-auto max-w-[46%] sm:max-w-[48%] rounded-xl bg-[#0B0C0D]/82 backdrop-blur-md border border-white/15 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-white shadow-lg"
          >
            <div className="flex items-center gap-2 text-xs font-semibold leading-tight">
              <span className="truncate">{activeNode.title}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-x-2 text-[11px] font-mono text-white/75 tabular-nums whitespace-nowrap overflow-hidden">
              <span className="shrink-0">{activeNode.compass}</span>
              <span aria-hidden="true" className="shrink-0">·</span>
              <span className="truncate">
                {isOnePiece
                  ? `Module 1×0 (${activeOnePieceCode})`
                  : isResizedFromPreset
                    ? `${activePreset.name} (${config.walls.front.length}×${config.walls.right.length})`
                    : activePreset.name}
              </span>
              {selectedBayLabel && (
                <>
                  <span aria-hidden="true" className="hidden xl:inline shrink-0">·</span>
                  <span className="hidden xl:inline text-[#D9A77A] truncate max-w-[160px]">
                    {selectedBayLabel}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top-Right: Explore / Build Mode Switcher & Camera Controls */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            {/* Primary Explore / Build Switcher */}
            <div
              role="group"
              aria-label="Viewer mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0C0D]/86 backdrop-blur-md border border-white/18 shadow-lg"
            >
              <button
                type="button"
                data-testid="mode-explore"
                aria-pressed={!builderMode}
                onClick={() => handleToggleBuildMode(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  !builderMode
                    ? 'bg-white text-[#0B0C0D] font-semibold'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explore</span>
              </button>
              <button
                type="button"
                data-testid="mode-build"
                aria-pressed={builderMode}
                onClick={() => handleToggleBuildMode(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  builderMode
                    ? 'bg-[#D9A77A] text-[#0B0C0D] font-semibold'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Build</span>
              </button>
            </div>

            {!builderMode && (
              <button
                type="button"
                data-testid="toggle-walk-arrows"
                onClick={() => setShowWalkArrows((v) => !v)}
                aria-pressed={showWalkArrows}
                title="Navigation arrows"
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shadow-lg backdrop-blur-md ${
                  showWalkArrows
                    ? 'bg-white text-[#0B0C0D] border-white'
                    : 'bg-[#0B0C0D]/82 text-white/85 border-white/15 hover:bg-[#1E2022]'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Arrows</span>
              </button>
            )}

            {builderMode && facadePlane && (
              <button
                type="button"
                data-testid="toggle-compare-curtain"
                onClick={() => {
                  setCompareCurtain((v) => {
                    const next = !v;
                    if (next) {
                      setShowAllCassettes(false);
                      setComparePct(stageCenterPct);
                    } else {
                      setShowAllCassettes(true);
                    }
                    return next;
                  });
                }}
                aria-pressed={compareCurtain}
                title="Compare against hero photograph"
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shadow-lg backdrop-blur-md ${
                  compareCurtain
                    ? 'bg-[#D9A77A] text-[#0B0C0D] border-[#D9A77A] font-semibold'
                    : 'bg-[#0B0C0D]/82 text-white/85 border-white/15 hover:bg-[#1E2022]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Compare</span>
              </button>
            )}

            {/* 360° Tour Button (active across all models) */}
            {!builderMode && rotationAllowed && (
              <button
                type="button"
                data-testid="toggle-auto-tour"
                onClick={() => setAutoTour((v) => !v)}
                aria-pressed={autoTour}
                aria-label={autoTour ? 'Pause 360 degree tour' : 'Play 360 degree tour'}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shadow-lg backdrop-blur-md ${
                  autoTour
                    ? 'bg-white text-[#0B0C0D] border-white font-semibold'
                    : 'bg-[#0B0C0D]/82 text-white/85 border-white/15 hover:bg-[#1E2022]'
                }`}
              >
                {autoTour ? (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden lg:inline">{autoTour ? 'Pause' : '360° Tour'}</span>
              </button>
            )}

            {/* Zoom Controls (1.0x – 3.0x) */}
            <div className="hidden sm:flex items-center rounded-lg bg-[#0B0C0D]/82 backdrop-blur-md border border-white/15 overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={() => applyZoom(zoom - 0.35)}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="p-2 text-white/90 hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid="streetview-zoom-readout"
                className="hidden sm:inline px-1.5 font-mono text-[11px] text-white tabular-nums"
              >
                {zoom.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={() => applyZoom(zoom + 0.35)}
                disabled={zoom >= STREET_VIEW_MAX_ZOOM}
                aria-label="Zoom in"
                className="p-2 text-white/90 hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {(zoom > 1.02 || activeNode.id !== tourNodes[0]?.id) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset view"
                  title="Reset view (R)"
                  className="p-2 text-white/90 hover:bg-white/10 cursor-pointer border-l border-white/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Download Full-Res View */}
            <button
              type="button"
              data-testid="download-active-photo"
              onClick={handleDownloadActivePhoto}
              title="Download full-resolution architectural view"
              aria-label="Download full-resolution architectural view"
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B0C0D]/82 backdrop-blur-md border border-white/15 text-white/85 hover:text-white hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {/* Fullscreen Lightbox Toggle */}
            <button
              type="button"
              data-testid="toggle-fullscreen"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Inspect fullscreen (F)'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Open fullscreen high-resolution view'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B0C0D]/82 backdrop-blur-md border border-white/15 text-white/85 hover:text-white hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {/* Clean Feed Toggle */}
            <button
              type="button"
              onClick={() => setHudHidden(true)}
              title="Hide controls for unobstructed view (H)"
              aria-label="Hide controls"
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B0C0D]/82 backdrop-blur-md border border-white/15 text-white/85 hover:text-white hover:bg-[#1E2022] transition-colors cursor-pointer shadow-lg"
            >
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {isFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                aria-label="Close fullscreen view"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white text-[#0B0C0D] hover:bg-white/90 transition-colors cursor-pointer shadow-lg"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Left & Right Smooth Compass Orbit Buttons (hidden when preset rotation is locked, e.g. Mini) */}
      {!hudHidden && rotationAllowed && tourNodes.length > 1 && (
        <>
          <button
            type="button"
            data-testid="streetview-prev-angle"
            onClick={() => stepOrbit(-1)}
            aria-label="Previous viewing angle"
            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0B0C0D]/78 hover:bg-white text-white hover:text-[#0B0C0D] border border-white/20 backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shadow-lg"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="streetview-next-angle"
            onClick={() => stepOrbit(1)}
            aria-label="Next viewing angle"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0B0C0D]/78 hover:bg-white text-white hover:text-[#0B0C0D] border border-white/20 backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shadow-lg"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      )}

      {/* Google Street View-Style Architectural Site Mini-Map & Live Compass Cone (Bottom-Left) */}
      {!hudHidden && isBaseCompound && !showCassetteDock && (
        <div className="absolute bottom-3 left-3 z-20 flex flex-col items-start gap-1.5">
          {showMiniMap ? (
            <div
              data-testid="streetview-minimap"
              className="w-[168px] sm:w-[196px] rounded-xl bg-[#0B0C0D]/86 backdrop-blur-md border border-white/18 p-2 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-1.5 px-0.5">
                <span className="font-mono text-[10px] font-semibold text-white/90">
                  Site Map · Jack&apos;s Hill
                </span>
                <button
                  type="button"
                  onClick={() => setShowMiniMap(false)}
                  aria-label="Collapse site mini-map"
                  className="text-white/60 hover:text-white cursor-pointer p-0.5"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
              <div className="relative w-full aspect-[16/11] rounded-lg bg-[#1A2418] border border-white/10 overflow-hidden">
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full"
                  role="img"
                  aria-label="Interactive site mini-map showing house, carport, and camera viewpoints"
                >
                  {/* Kingston Harbour water edge at top (North/Vista reference) */}
                  <rect x="0" y="0" width="100" height="10" fill="#23425E" opacity="0.55" />
                  <text x="5" y="7.5" fill="#9BC2E0" fontSize="5" fontFamily="monospace">
                    HARBOUR VISTA
                  </text>
                  <text x="89" y="8" fill="#D9A77A" fontSize="5.5" fontFamily="monospace" fontWeight="bold">
                    N↑
                  </text>

                  {/* Gravel Driveway + Detached 2-Car Carport */}
                  <rect x="11" y="42" width="24" height="52" rx="1.5" fill="#9B968B" opacity="0.45" />
                  <rect x="12" y="42" width="22" height="18" rx="1" fill="#5A4532" stroke="#D9A77A" strokeWidth="1" />
                  <text x="23" y="53" textAnchor="middle" fill="#F2F3F1" fontSize="4.6" fontFamily="monospace">
                    CARPORT
                  </text>

                  {/* 9x6 Modular Timber House Footprint */}
                  <rect x="44" y="34" width="42" height="28" rx="1" fill="#8F5B30" stroke="#F2D4B2" strokeWidth="1.2" />
                  <text x="65" y="50" textAnchor="middle" fill="#FFFFFF" fontSize="5" fontFamily="monospace" fontWeight="bold">
                    9×6
                  </text>

                  {/* Active Camera Live Field-of-View Radar Cone */}
                  <g
                    transform={`translate(${activeNode.mapX}, ${activeNode.mapY}) rotate(${activeNode.headingDeg})`}
                  >
                    <path
                      d="M 0 0 L -13 -24 A 27 27 0 0 1 13 -24 Z"
                      fill="#D9A77A"
                      opacity="0.34"
                    />
                  </g>
                </svg>

                {/* Clickable Street View Camera Nodes */}
                {tourNodes.map((node) => {
                  const isCurrent = node.id === activeNode.id;
                  return (
                    <button
                      key={`pin-${node.id}`}
                      type="button"
                      data-testid={`minimap-pin-${node.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setAutoTour(false);
                        navigateToNode(node.id, 'in');
                      }}
                      title={`${node.shortLabel} — ${node.title}`}
                      aria-label={`Jump to ${node.title}`}
                      style={{
                        left: `${node.mapX}%`,
                        top: `${node.mapY}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform cursor-pointer ${
                        isCurrent
                          ? 'w-3.5 h-3.5 bg-[#D9A77A] ring-2 ring-white scale-110 z-10'
                          : 'w-2.5 h-2.5 bg-white/85 hover:bg-[#D9A77A] hover:scale-125 ring-1 ring-[#0B0C0D]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowMiniMap(true)}
              aria-label="Open interactive site mini-map"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B0C0D]/84 backdrop-blur-md border border-white/18 text-xs font-medium text-white hover:bg-[#1E2022] cursor-pointer shadow-lg"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
              Site Map
            </button>
          )}
        </div>
      )}

      {/* Split-Curtain Compare Slider (when Compare Wipe is active) */}
      {compareCurtain && facadePlane && !autoTour && (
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
          aria-label="Compare cassette layout against photograph"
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
          <div className="absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0E0F10] text-white border-2 border-[#D9A77A] flex items-center justify-center font-mono text-xs font-bold group-hover:scale-110 transition-transform shadow-lg">
            ⇄
          </div>
        </div>
      )}

      {/* Interactive Photorealistic House Builder & Configurator Dock (Build Mode — All Models) */}
      {!hudHidden && showCassetteDock && (
        <div
          data-testid="reality-builder-bar"
          className="absolute bottom-3 inset-x-3 z-20 flex flex-col items-center gap-2 pointer-events-none"
        >
          {(hoveredSlot || equippedDock) && (
            <div className="hidden sm:block pointer-events-none max-w-[92%]">
              <p className="font-mono text-[11px] text-white bg-[#0B0C0D]/90 border border-white/15 rounded-lg px-3.5 py-1 text-center whitespace-nowrap shadow-lg">
                {hoveredSlot
                  ? `${hoveredSlot.title} · ${hoveredSlot.dims}`
                  : `${equippedDock!.code} · ${equippedDock!.shortName}`}
              </p>
            </div>
          )}

          {equippedDock &&
            (equippedDock.slotKind === 'upper' ||
              equippedDock.slotKind === 'roof' ||
              equippedDock.slotKind === 'floor') && (
              <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-[#0B0C0D]/92 border border-white/15 px-3 py-1.5 shadow-lg">
                {equippedDock.slotKind === 'upper' &&
                  (['UG', 'UL', 'US'] as UpperBayType[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setDockUpperVariant(v)}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                        dockUpperVariant === v
                          ? 'bg-white text-[#0B0C0D] font-semibold'
                          : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {UPPER_VARIANT_META[v].shortLabel}
                    </button>
                  ))}
                {equippedDock.slotKind === 'roof' &&
                  (['ZN', 'SK', 'IN'] as RoofBayType[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setDockRoofVariant(v)}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                        dockRoofVariant === v
                          ? 'bg-white text-[#0B0C0D] font-semibold'
                          : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {ROOF_VARIANT_META[v].shortLabel}
                    </button>
                  ))}
                {equippedDock.slotKind === 'floor' &&
                  (['PL', 'CD', 'CN'] as FloorBayType[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setDockFloorVariant(v)}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                        dockFloorVariant === v
                          ? 'bg-white text-[#0B0C0D] font-semibold'
                          : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {FLOOR_VARIANT_META[v].shortLabel}
                    </button>
                  ))}
              </div>
            )}

          <div
            data-testid="reality-macos-dock"
            className="pointer-events-auto w-full max-w-[920px] rounded-2xl bg-[#0B0C0D]/90 backdrop-blur-md border border-white/16 px-3 py-2.5 shadow-2xl space-y-2"
          >
            {/* Row 1: Wall Selector + Structure Toggles + Live Total */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-1">
                {availableBuilderWalls.map((side) => (
                  <button
                    key={side}
                    type="button"
                    data-testid={`builder-wall-${side}`}
                    onClick={() => setBuilderWall(side)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      effectiveBuilderWall === side
                        ? 'bg-white text-[#0B0C0D] font-semibold'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {side} ({config.walls[side].length})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!isOnePiece && onToggleUpper && (
                  <button
                    type="button"
                    data-testid="builder-toggle-upper"
                    onClick={onToggleUpper}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                      config.upperRow
                        ? 'bg-[#D9A77A] text-[#0B0C0D] border-[#D9A77A] font-semibold'
                        : 'text-white/80 border-white/18 hover:bg-white/10'
                    }`}
                  >
                    Clerestory
                  </button>
                )}
                {!isOnePiece && onToggleRoof && (
                  <button
                    type="button"
                    data-testid="builder-toggle-roof"
                    onClick={onToggleRoof}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                      config.roofOn
                        ? 'bg-[#D9A77A] text-[#0B0C0D] border-[#D9A77A] font-semibold'
                        : 'text-white/80 border-white/18 hover:bg-white/10'
                    }`}
                  >
                    Zinc Roof
                  </button>
                )}
                {summaryLabel && (
                  <span className="hidden md:inline font-mono text-[11px] text-white/90 tabular-nums pl-1">
                    {summaryLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Row 2: Live Interactive Elevation Bay Strip (click any bay to swap) */}
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {builderWallBays.map((code, idx) => {
                const photo = CASSETTE_STUDIO_PHOTOS[code];
                return (
                  <button
                    key={`${effectiveBuilderWall}-${idx}`}
                    type="button"
                    data-testid={`builder-bay-${effectiveBuilderWall}-${idx}`}
                    onClick={() => handleBuilderStripBayClick(idx)}
                    title={`Bay ${idx + 1} · ${BAY_LABELS[code]}`}
                    className="group flex-1 min-w-[46px] flex flex-col items-center gap-0.5 p-1 rounded-lg bg-white/8 hover:bg-white/18 border border-white/14 hover:border-[#D9A77A] transition-colors cursor-pointer"
                  >
                    <img
                      src={photo.src}
                      alt={BAY_LABELS[code]}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded object-cover"
                    />
                    <span className="font-mono text-[9.5px] font-semibold text-white">
                      {idx + 1}·{code}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Row 3: Cassette Brush Picker */}
            <div className="flex items-center justify-between gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-0.5">
              <div className="flex items-center gap-1">
                {REALITY_DOCK_CASSETTES.filter((item) =>
                  facadePlane ? true : item.slotKind === 'lower',
                ).map((item) => {
                  const isEquipped = equippedDock?.code === item.code;
                  const isBouncing = bouncingDockIdxs.includes(item.dockIndex);
                  const photo = CASSETTE_STUDIO_PHOTOS[item.code];
                  return (
                    <button
                      key={item.code}
                      type="button"
                      data-testid={`builder-brush-${item.code}`}
                      onClick={() => setEquippedDock((curr) => (curr?.code === item.code ? null : item))}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        isEquipped
                          ? 'bg-[#D9A77A] text-[#0B0C0D] font-semibold'
                          : 'bg-white/6 text-white/85 hover:bg-white/14'
                      } ${isBouncing ? 'animate-bounce' : ''}`}
                    >
                      <img
                        src={photo.src}
                        alt={item.shortName}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded object-cover"
                      />
                      <span className="font-mono text-[10px] font-semibold">
                        {item.code}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => handleToggleBuildMode(false)}
                className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
