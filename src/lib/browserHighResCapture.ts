/**
 * Browser-Native High-Resolution Tiled Renderer (4K UHD 3840×2160 & 8K UHD 7680×4320)
 * and GPU-Aware Multi-Device Quality Profile Selector.
 *
 * Uses Three.js `PerspectiveCamera.setViewOffset` to render sub-frustum tiles at exact
 * native pixel coordinates and composite them directly into a verified PNG in-browser,
 * with zero external desktop rendering software required.
 */

import type * as THREE from 'three';
import {
  RenderBackendKind,
  RESOLUTION_MINIMUMS,
  ResolutionCheckResult,
  verifyImageResolution,
} from './renderEngine';

export type BrowserCaptureTier = '4k' | '8k';

export type DeviceQualityTier = 'ultra' | 'high' | 'medium' | 'low';

export interface DeviceEnvironmentInput {
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  isTouch: boolean;
  isSoftwareGl: boolean;
  backend: RenderBackendKind;
  hardwareConcurrency?: number;
}

export interface DeviceQualityProfile {
  tier: DeviceQualityTier;
  pixelRatioCap: number;
  shadowMapSize: 2048 | 1024 | 0;
  enableShadows: boolean;
  enablePostProcessing: boolean;
  maxAnisotropy: number;
  terrainSegments: number;
  maxCaptureTileEdge: number;
}

/**
 * Deterministically selects rendering cost settings across desktop, tablet, mobile,
 * and software rasterizer environments while keeping 100% identical architectural geometry.
 */
export function selectDeviceQualityProfile(
  env: DeviceEnvironmentInput,
): DeviceQualityProfile {
  const safeW = Math.max(320, Math.round(env.viewportWidth || 1280));
  const safeDpr = Math.max(1, Math.min(3, env.devicePixelRatio || 1));
  const cores = env.hardwareConcurrency ?? 8;

  if (env.isSoftwareGl) {
    return {
      tier: 'low',
      pixelRatioCap: 1,
      shadowMapSize: 0,
      enableShadows: false,
      enablePostProcessing: false,
      maxAnisotropy: 1,
      terrainSegments: 56,
      maxCaptureTileEdge: 1280,
    };
  }

  const isPhone = safeW <= 640 || (env.isTouch && safeW < 760);
  if (isPhone) {
    return {
      tier: 'medium',
      pixelRatioCap: Math.min(safeDpr, 1.5),
      shadowMapSize: 1024,
      enableShadows: true,
      enablePostProcessing: false,
      maxAnisotropy: 4,
      terrainSegments: 64,
      maxCaptureTileEdge: 1280,
    };
  }

  const isTabletOrLowCore = safeW <= 1040 || env.isTouch || cores <= 4;
  if (isTabletOrLowCore) {
    return {
      tier: 'high',
      pixelRatioCap: Math.min(safeDpr, 1.75),
      shadowMapSize: 1024,
      enableShadows: true,
      enablePostProcessing: env.backend === 'webgl2',
      maxAnisotropy: 6,
      terrainSegments: 76,
      maxCaptureTileEdge: 1600,
    };
  }

  return {
    tier: 'ultra',
    pixelRatioCap: Math.min(safeDpr, 2),
    shadowMapSize: 2048,
    enableShadows: true,
    enablePostProcessing: env.backend === 'webgl2',
    maxAnisotropy: 8,
    terrainSegments: 92,
    maxCaptureTileEdge: 1920,
  };
}

export interface TileRect {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TiledRenderPlan {
  tier: BrowserCaptureTier;
  targetWidth: number;
  targetHeight: number;
  cols: number;
  rows: number;
  tiles: TileRect[];
  estimatedRgbaMb: number;
  feasible: boolean;
  reason: string;
}

/**
 * Computes exact camera sub-frustum tile rectangles for native 4K (3840×2160) or
 * 8K (7680×4320) tiled rendering directly in the browser without exceeding GPU tile limits.
 */
export function computeTiledRenderPlan(
  tier: BrowserCaptureTier,
  options?: {
    maxTileEdge?: number;
    maxCanvasPixels?: number;
  },
): TiledRenderPlan {
  const spec = RESOLUTION_MINIMUMS[tier];
  const targetWidth = spec.width;
  const targetHeight = spec.height;
  const maxTileEdge = Math.max(512, Math.min(4096, Math.round(options?.maxTileEdge ?? 1920)));
  const maxCanvasPixels = Math.max(8_294_400, Math.round(options?.maxCanvasPixels ?? 67_108_864));

  const totalPixels = targetWidth * targetHeight;
  const estimatedRgbaMb = Number(((totalPixels * 4) / (1024 * 1024)).toFixed(1));
  const cols = Math.max(1, Math.ceil(targetWidth / maxTileEdge));
  const rows = Math.max(1, Math.ceil(targetHeight / maxTileEdge));

  const tiles: TileRect[] = [];
  let idx = 0;
  for (let row = 0; row < rows; row++) {
    const y = Math.floor((row * targetHeight) / rows);
    const nextY = Math.floor(((row + 1) * targetHeight) / rows);
    const h = nextY - y;
    for (let col = 0; col < cols; col++) {
      const x = Math.floor((col * targetWidth) / cols);
      const nextX = Math.floor(((col + 1) * targetWidth) / cols);
      const w = nextX - x;
      tiles.push({ index: idx++, col, row, x, y, w, h });
    }
  }

  if (totalPixels > maxCanvasPixels) {
    return {
      tier,
      targetWidth,
      targetHeight,
      cols,
      rows,
      tiles,
      estimatedRgbaMb,
      feasible: false,
      reason: `${spec.label} (${totalPixels.toLocaleString()} px, ~${estimatedRgbaMb} MB RGBA) exceeds this device's safe browser canvas limit (${maxCanvasPixels.toLocaleString()} px). Use 4K UHD on this device.`,
    };
  }

  return {
    tier,
    targetWidth,
    targetHeight,
    cols,
    rows,
    tiles,
    estimatedRgbaMb,
    feasible: true,
    reason: `Planned ${spec.label} tiled browser render (${cols}×${rows} = ${tiles.length} tiles, ~${estimatedRgbaMb} MB).`,
  };
}

export interface BrowserCaptureResult {
  tier: BrowserCaptureTier;
  width: number;
  height: number;
  tilesRendered: number;
  elapsedMs: number;
  filename: string;
  byteLength: number;
  verification: ResolutionCheckResult;
}

export interface CaptureRendererLike {
  domElement: HTMLCanvasElement;
  setPixelRatio: (r: number) => void;
  getPixelRatio?: () => number;
  setSize: (w: number, h: number, updateStyle?: boolean) => void;
  render: (scene: THREE.Scene, camera: THREE.Camera) => void;
}

/**
 * Renders the active Three.js scene tile-by-tile via `camera.setViewOffset`, composites
 * every tile into a native 4K or 8K offscreen canvas, verifies exact pixel dimensions,
 * and triggers a browser PNG download.
 */
export async function renderTiledHighResPng(options: {
  renderer: CaptureRendererLike;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tier: BrowserCaptureTier;
  filename: string;
  maxTileEdge?: number;
  maxCanvasPixels?: number;
  onProgress?: (pct: number, tileIdx: number, totalTiles: number) => void;
  onRestoreRender?: () => void;
}): Promise<BrowserCaptureResult> {
  const { renderer, scene, camera, tier, filename, onProgress, onRestoreRender } = options;
  const plan = computeTiledRenderPlan(tier, {
    maxTileEdge: options.maxTileEdge,
    maxCanvasPixels: options.maxCanvasPixels,
  });

  if (!plan.feasible) {
    throw new Error(plan.reason);
  }

  const startedAt = performance.now();
  const outCanvas = document.createElement('canvas');
  outCanvas.width = plan.targetWidth;
  outCanvas.height = plan.targetHeight;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Browser failed to allocate ${plan.targetWidth}×${plan.targetHeight} 2D capture surface.`);
  }

  const origW = renderer.domElement.clientWidth || renderer.domElement.width || 840;
  const origH = renderer.domElement.clientHeight || renderer.domElement.height || 540;
  const origPr = typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : Math.min(window.devicePixelRatio || 1, 2);
  const origAspect = camera.aspect;

  try {
    renderer.setPixelRatio(1);
    camera.aspect = plan.targetWidth / plan.targetHeight;

    for (let i = 0; i < plan.tiles.length; i++) {
      const tile = plan.tiles[i];
      renderer.setSize(tile.w, tile.h, false);
      camera.setViewOffset(
        plan.targetWidth,
        plan.targetHeight,
        tile.x,
        tile.y,
        tile.w,
        tile.h,
      );
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, 0, 0, tile.w, tile.h, tile.x, tile.y, tile.w, tile.h);
      onProgress?.(Math.round(((i + 1) / plan.tiles.length) * 100), i + 1, plan.tiles.length);
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
  } finally {
    camera.clearViewOffset();
    camera.aspect = origAspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(origPr);
    renderer.setSize(origW, origH, false);
    onRestoreRender?.();
  }

  const verification = verifyImageResolution(outCanvas.width, outCanvas.height, tier);
  if (!verification.valid) {
    throw new Error(verification.reason);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error(`Browser PNG encoding failed for ${outCanvas.width}×${outCanvas.height}.`));
    }, 'image/png');
  });

  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.click();
  URL.revokeObjectURL(url);

  outCanvas.width = 0;
  outCanvas.height = 0;

  return {
    tier,
    width: verification.actualWidth,
    height: verification.actualHeight,
    tilesRendered: plan.tiles.length,
    elapsedMs: Math.round(performance.now() - startedAt),
    filename: safeName,
    byteLength: blob.size,
    verification,
  };
}

type ActiveHighResCapturer = ((
  tier: BrowserCaptureTier,
  filename: string,
  onProgress?: (pct: number, tileIdx: number, totalTiles: number) => void,
) => Promise<BrowserCaptureResult>) | null;

let activeCapturer: ActiveHighResCapturer = null;

export function registerActiveHighResCapturer(fn: ActiveHighResCapturer): void {
  activeCapturer = fn;
}

export function captureActiveSceneHighRes(
  tier: BrowserCaptureTier,
  filename: string,
  onProgress?: (pct: number, tileIdx: number, totalTiles: number) => void,
): Promise<BrowserCaptureResult> | null {
  return activeCapturer ? activeCapturer(tier, filename, onProgress) : null;
}
