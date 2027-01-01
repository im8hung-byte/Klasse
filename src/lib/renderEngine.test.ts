import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ProgressiveAssetQueue,
  detectWebGpuCapability,
  selectRenderBackend,
  verifyImageResolution,
} from './renderEngine.ts';

test('detectWebGpuCapability falls back cleanly when navigator.gpu is absent', async () => {
  const res = await detectWebGpuCapability({});
  assert.equal(res.supported, false);
  assert.equal(res.reason, 'webgpu-unavailable');
  assert.equal(selectRenderBackend(res).backend, 'webgl2');
});

test('detectWebGpuCapability rejects null adapter, thrown errors, and software fallback adapters', async () => {
  const nullRes = await detectWebGpuCapability({
    gpu: { requestAdapter: async () => null },
  });
  assert.equal(nullRes.supported, false);
  assert.equal(nullRes.reason, 'webgpu-adapter-null');
  assert.equal(selectRenderBackend(nullRes).backend, 'webgl2');

  const throwRes = await detectWebGpuCapability({
    gpu: {
      requestAdapter: async () => {
        throw new Error('GPU context lost');
      },
    },
  });
  assert.equal(throwRes.supported, false);
  assert.equal(throwRes.reason, 'webgpu-init-failed');
  assert.equal(selectRenderBackend(throwRes).backend, 'webgl2');

  const swRes = await detectWebGpuCapability({
    gpu: {
      requestAdapter: async () => ({
        isFallbackAdapter: false,
        info: { description: 'Google SwiftShader Subzero' },
      }),
    },
  });
  assert.equal(swRes.supported, false);
  assert.equal(swRes.isFallbackAdapter, true);
  assert.equal(swRes.reason, 'webgpu-fallback-adapter');
  assert.equal(selectRenderBackend(swRes).backend, 'webgl2');
});

test('selectRenderBackend picks WebGPU on hardware adapter and triggers WebGL 2 on init failure or override', async () => {
  const hwRes = await detectWebGpuCapability({
    gpu: {
      requestAdapter: async () => ({
        isFallbackAdapter: false,
        info: { vendor: 'Apple', device: 'M3 Max' },
      }),
    },
  });
  assert.equal(hwRes.supported, true);
  assert.deepEqual(selectRenderBackend(hwRes), {
    backend: 'webgpu',
    reason: 'webgpu-active',
    adapterName: 'Apple M3 Max',
  });
  assert.equal(selectRenderBackend(hwRes, { webGpuInitFailed: true }).backend, 'webgl2');
  assert.equal(selectRenderBackend(hwRes, { webGpuInitFailed: true }).reason, 'webgpu-init-failed');
  assert.equal(selectRenderBackend(hwRes, { forceWebGl2: true }).reason, 'user-forced-webgl2');
});

test('verifyImageResolution strictly enforces native 4K/8K dimensions and rejects sub-4K plates', () => {
  // Current static plates on disk are 1376x768 and must NOT pass as 4K or 8K
  const sub4k = verifyImageResolution(1376, 768, '4k');
  assert.equal(sub4k.valid, false);
  assert.match(sub4k.reason, /Below native 4K/);

  assert.equal(verifyImageResolution(3840, 2160, '4k').valid, true);
  assert.equal(verifyImageResolution(3840, 2160, '8k').valid, false);
  assert.equal(verifyImageResolution(7680, 4320, '8k').valid, true);

  // Equirectangular 360° requires 2:1 aspect ratio
  assert.equal(verifyImageResolution(4096, 2048, '360-4k').valid, true);
  assert.equal(verifyImageResolution(4096, 2500, '360-4k').valid, false);
  assert.equal(verifyImageResolution(8192, 4096, '360-8k').valid, true);
});

test('ProgressiveAssetQueue runs tasks in strict priority order and continues past non-fatal errors', async () => {
  const queue = new ProgressiveAssetQueue();
  const order: string[] = [];
  const pcts: number[] = [];

  queue.enqueue({ id: 'pmrem', priority: 'reflection', run: async () => void order.push('pmrem') });
  queue.enqueue({ id: 'pano', priority: 'panorama', run: async () => { order.push('pano'); throw new Error('offline'); } });
  queue.enqueue({ id: 'frame', priority: 'critical', run: async () => void order.push('frame') });
  queue.enqueue({ id: 'cedar', priority: 'pbr', run: async () => void order.push('cedar') });

  assert.deepEqual(queue.getOrderedIds(), ['frame', 'cedar', 'pano', 'pmrem']);
  const summary = await queue.runAll((pct) => pcts.push(pct));
  assert.deepEqual(order, ['frame', 'cedar', 'pano', 'pmrem']);
  assert.deepEqual(pcts, [25, 50, 75, 100]);
  assert.deepEqual(summary, { completed: 4, total: 4, cancelled: false });
});
