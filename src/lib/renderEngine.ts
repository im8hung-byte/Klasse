/**
 * Dual-Engine Browser Rendering Architecture:
 *  - Primary:  Three.js WebGPU (`three/webgpu` WebGPURenderer, lazily imported)
 *  - Fallback: Three.js WebGL 2 (`THREE.WebGLRenderer`) with automatic error/adapter guard
 *
 * Also provides strict resolution verification so sub-4K plates are never misrepresented
 * as genuine 4K/8K production renders, plus a priority-ordered progressive asset loader.
 */

export type RenderBackendKind = 'webgpu' | 'webgl2';

export type FallbackReason =
  | 'webgpu-active'
  | 'webgpu-unavailable'
  | 'webgpu-adapter-null'
  | 'webgpu-fallback-adapter'
  | 'webgpu-init-failed'
  | 'software-rasterizer-compat'
  | 'user-forced-webgl2';

export interface WebGpuAdapterLike {
  isFallbackAdapter?: boolean;
  info?: {
    vendor?: string;
    architecture?: string;
    device?: string;
    description?: string;
  };
}

export interface NavigatorGpuLike {
  gpu?: {
    requestAdapter: (opts?: { powerPreference?: string }) => Promise<WebGpuAdapterLike | null>;
  };
}

export interface WebGpuCapabilityResult {
  supported: boolean;
  isFallbackAdapter: boolean;
  adapterName: string;
  reason: FallbackReason;
}

export interface BackendSelectionResult {
  backend: RenderBackendKind;
  reason: FallbackReason;
  adapterName: string;
}

const SOFTWARE_ADAPTER_REGEX = /swiftshader|llvmpipe|software|warp|subzero/i;

/**
 * Probes WebGPU availability safely with a timeout guard and rejects missing,
 * null, throwing, or software-fallback adapters so initialization never stalls.
 */
export async function detectWebGpuCapability(
  nav: NavigatorGpuLike | undefined = typeof navigator !== 'undefined' ? (navigator as unknown as NavigatorGpuLike) : undefined,
  timeoutMs = 1500,
): Promise<WebGpuCapabilityResult> {
  if (!nav || !nav.gpu || typeof nav.gpu.requestAdapter !== 'function') {
    return {
      supported: false,
      isFallbackAdapter: false,
      adapterName: '',
      reason: 'webgpu-unavailable',
    };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const adapter = await Promise.race<WebGpuAdapterLike | null>([
      nav.gpu.requestAdapter({ powerPreference: 'high-performance' }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    if (timer) clearTimeout(timer);

    if (!adapter) {
      return {
        supported: false,
        isFallbackAdapter: false,
        adapterName: '',
        reason: 'webgpu-adapter-null',
      };
    }

    const nameParts = [
      adapter.info?.vendor,
      adapter.info?.architecture,
      adapter.info?.device,
      adapter.info?.description,
    ].filter(Boolean);
    const adapterName = nameParts.join(' ').trim() || 'WebGPU Hardware Adapter';
    const isSoftware = Boolean(adapter.isFallbackAdapter) || SOFTWARE_ADAPTER_REGEX.test(adapterName);

    if (isSoftware) {
      return {
        supported: false,
        isFallbackAdapter: true,
        adapterName,
        reason: 'webgpu-fallback-adapter',
      };
    }

    return {
      supported: true,
      isFallbackAdapter: false,
      adapterName,
      reason: 'webgpu-active',
    };
  } catch {
    if (timer) clearTimeout(timer);
    return {
      supported: false,
      isFallbackAdapter: false,
      adapterName: '',
      reason: 'webgpu-init-failed',
    };
  }
}

/**
 * Pure deterministic selection policy: WebGPU primary when a hardware adapter is
 * available, WebGL 2 automatic compatibility fallback otherwise.
 */
export function selectRenderBackend(
  capability: WebGpuCapabilityResult,
  options?: { forceWebGl2?: boolean; webGpuInitFailed?: boolean },
): BackendSelectionResult {
  if (options?.forceWebGl2) {
    return {
      backend: 'webgl2',
      reason: 'user-forced-webgl2',
      adapterName: capability.adapterName,
    };
  }
  if (options?.webGpuInitFailed) {
    return {
      backend: 'webgl2',
      reason: 'webgpu-init-failed',
      adapterName: capability.adapterName,
    };
  }
  if (capability.supported && !capability.isFallbackAdapter) {
    return {
      backend: 'webgpu',
      reason: 'webgpu-active',
      adapterName: capability.adapterName,
    };
  }
  return {
    backend: 'webgl2',
    reason: capability.reason === 'webgpu-active' ? 'webgpu-unavailable' : capability.reason,
    adapterName: capability.adapterName,
  };
}

export type ResolutionTier = '4k' | '8k' | '360-4k' | '360-8k';

export const RESOLUTION_MINIMUMS: Record<
  ResolutionTier,
  { width: number; height: number; panoramic: boolean; label: string }
> = {
  '4k': { width: 3840, height: 2160, panoramic: false, label: '4K UHD (3840×2160)' },
  '8k': { width: 7680, height: 4320, panoramic: false, label: '8K UHD (7680×4320)' },
  '360-4k': { width: 4096, height: 2048, panoramic: true, label: '4K 360° Equirectangular (4096×2048)' },
  '360-8k': { width: 8192, height: 4096, panoramic: true, label: '8K 360° Equirectangular (8192×4096)' },
};

export interface ResolutionCheckResult {
  valid: boolean;
  tier: ResolutionTier;
  actualWidth: number;
  actualHeight: number;
  requiredWidth: number;
  requiredHeight: number;
  panoramic: boolean;
  reason: string;
}

/**
 * Strictly validates that an image meets genuine native 4K/8K dimensions
 * (and exact 2:1 aspect ratio for equirectangular 360° deliverables).
 * Prevents sub-4K assets or upscaled thumbnails from being misrepresented as 4K/8K.
 */
export function verifyImageResolution(
  actualWidth: number,
  actualHeight: number,
  tier: ResolutionTier,
): ResolutionCheckResult {
  const req = RESOLUTION_MINIMUMS[tier];
  const validDims =
    Number.isFinite(actualWidth) &&
    Number.isFinite(actualHeight) &&
    actualWidth >= req.width &&
    actualHeight >= req.height;
  const aspectOk = !req.panoramic || Math.abs(actualWidth / Math.max(1, actualHeight) - 2) < 0.02;

  if (!validDims) {
    return {
      valid: false,
      tier,
      actualWidth,
      actualHeight,
      requiredWidth: req.width,
      requiredHeight: req.height,
      panoramic: req.panoramic,
      reason: `Below native ${req.label}: got ${actualWidth}×${actualHeight}. Use the in-browser 4K/8K tiled renderer to output genuine ${req.width}×${req.height}+ frames.`,
    };
  }
  if (!aspectOk) {
    return {
      valid: false,
      tier,
      actualWidth,
      actualHeight,
      requiredWidth: req.width,
      requiredHeight: req.height,
      panoramic: req.panoramic,
      reason: `Panoramic 360° asset must have 2:1 equirectangular ratio; got ${actualWidth}×${actualHeight}.`,
    };
  }
  return {
    valid: true,
    tier,
    actualWidth,
    actualHeight,
    requiredWidth: req.width,
    requiredHeight: req.height,
    panoramic: req.panoramic,
    reason: `Meets native ${req.label} (${actualWidth}×${actualHeight}).`,
  };
}

export type AssetPriority = 'critical' | 'pbr' | 'panorama' | 'reflection';

export interface ProgressiveTask {
  id: string;
  priority: AssetPriority;
  run: () => Promise<void>;
}

const PRIORITY_RANK: Record<AssetPriority, number> = {
  critical: 0,
  pbr: 1,
  panorama: 2,
  reflection: 3,
};

/**
 * Priority-ordered progressive asset loading queue for interactive 3D scenes.
 * Ensures critical geometry/procedural base draws immediately while higher-res PBR
 * maps and equirectangular panoramas stream in sequentially without frame stalls.
 */
export class ProgressiveAssetQueue {
  private readonly tasks: ProgressiveTask[] = [];

  enqueue(task: ProgressiveTask): void {
    this.tasks.push(task);
  }

  getOrderedIds(): string[] {
    return [...this.tasks]
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
      .map((t) => t.id);
  }

  async runAll(
    onProgress?: (pct: number, completedId: string, total: number) => void,
    isCancelled?: () => boolean,
  ): Promise<{ completed: number; total: number; cancelled: boolean }> {
    const ordered = [...this.tasks].sort(
      (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
    );
    const total = ordered.length;
    let completed = 0;

    for (const task of ordered) {
      if (isCancelled?.()) {
        return { completed, total, cancelled: true };
      }
      try {
        await task.run();
      } catch {
        // Non-fatal progressive task failure keeps scene responsive with fallback asset
      }
      completed += 1;
      onProgress?.(Math.round((completed / Math.max(1, total)) * 100), task.id, total);
    }

    return { completed, total, cancelled: false };
  }
}

export interface WebGpuInitAttemptResult {
  renderer: unknown | null;
  reason: FallbackReason;
  adapterName: string;
}

/**
 * Attempts to dynamically import and initialize Three.js `WebGPURenderer` (`three/webgpu`).
 * On any missing adapter, software fallback, or init error, returns `{ renderer: null, reason }`
 * so the caller seamlessly initializes the WebGL 2 compatibility fallback.
 */
export async function attemptCreateWebGpuRenderer(options: {
  width: number;
  height: number;
  pixelRatio: number;
  forceWebGl2?: boolean;
  nav?: NavigatorGpuLike;
}): Promise<WebGpuInitAttemptResult> {
  const cap = await detectWebGpuCapability(options.nav);
  const selection = selectRenderBackend(cap, { forceWebGl2: options.forceWebGl2 });

  if (selection.backend !== 'webgpu') {
    return {
      renderer: null,
      reason: selection.reason,
      adapterName: selection.adapterName,
    };
  }

  try {
    const webgpuModule = await import('three/webgpu');
    const WebGPURendererCtor = webgpuModule.WebGPURenderer;
    const renderer = new WebGPURendererCtor({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(options.pixelRatio);
    renderer.setSize(options.width, options.height);
    await renderer.init();

    // Verify we genuinely obtained a WebGPU backend rather than an internal fallback
    const backendObj = renderer.backend as { isWebGPUBackend?: boolean } | undefined;
    if (!backendObj || backendObj.isWebGPUBackend !== true) {
      renderer.dispose?.();
      return {
        renderer: null,
        reason: 'webgpu-init-failed',
        adapterName: selection.adapterName,
      };
    }

    return {
      renderer,
      reason: 'webgpu-active',
      adapterName: selection.adapterName,
    };
  } catch {
    return {
      renderer: null,
      reason: 'webgpu-init-failed',
      adapterName: selection.adapterName,
    };
  }
}
