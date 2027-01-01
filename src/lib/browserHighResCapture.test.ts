import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTiledRenderPlan,
  selectDeviceQualityProfile,
} from './browserHighResCapture.ts';
import { verifyImageResolution } from './renderEngine.ts';

test('computeTiledRenderPlan tiles 4K (3840x2160) and 8K (7680x4320) with exact full-frame coverage', () => {
  const plan4k = computeTiledRenderPlan('4k', { maxTileEdge: 1920 });
  assert.equal(plan4k.feasible, true);
  assert.equal(plan4k.targetWidth, 3840);
  assert.equal(plan4k.targetHeight, 2160);
  assert.equal(plan4k.cols, 2);
  assert.equal(plan4k.rows, 2);
  assert.equal(plan4k.tiles.length, 4);
  assert.equal(verifyImageResolution(plan4k.targetWidth, plan4k.targetHeight, '4k').valid, true);

  const area4k = plan4k.tiles.reduce((acc, t) => acc + t.w * t.h, 0);
  assert.equal(area4k, 3840 * 2160);

  const plan8k = computeTiledRenderPlan('8k', { maxTileEdge: 1920 });
  assert.equal(plan8k.feasible, true);
  assert.equal(plan8k.targetWidth, 7680);
  assert.equal(plan8k.targetHeight, 4320);
  assert.equal(plan8k.cols, 4);
  assert.equal(plan8k.rows, 3);
  assert.equal(plan8k.tiles.length, 12);
  assert.equal(verifyImageResolution(plan8k.targetWidth, plan8k.targetHeight, '8k').valid, true);

  const area8k = plan8k.tiles.reduce((acc, t) => acc + t.w * t.h, 0);
  assert.equal(area8k, 7680 * 4320);
});

test('computeTiledRenderPlan guards mobile devices when 8K exceeds safe browser canvas pixel cap', () => {
  const mobile4k = computeTiledRenderPlan('4k', { maxTileEdge: 1280, maxCanvasPixels: 16_777_216 });
  assert.equal(mobile4k.feasible, true);

  const mobile8k = computeTiledRenderPlan('8k', { maxTileEdge: 1280, maxCanvasPixels: 16_777_216 });
  assert.equal(mobile8k.feasible, false);
  assert.match(mobile8k.reason, /safe browser canvas limit/);
});

test('selectDeviceQualityProfile scales cost safely across desktop, tablet, mobile, and software WebGL', () => {
  const desktop = selectDeviceQualityProfile({
    viewportWidth: 1440,
    viewportHeight: 900,
    devicePixelRatio: 2,
    isTouch: false,
    isSoftwareGl: false,
    backend: 'webgl2',
    hardwareConcurrency: 10,
  });
  assert.equal(desktop.tier, 'ultra');
  assert.equal(desktop.shadowMapSize, 2048);
  assert.equal(desktop.enablePostProcessing, true);

  const webgpuDesktop = selectDeviceQualityProfile({
    viewportWidth: 1440,
    viewportHeight: 900,
    devicePixelRatio: 2,
    isTouch: false,
    isSoftwareGl: false,
    backend: 'webgpu',
    hardwareConcurrency: 12,
  });
  assert.equal(webgpuDesktop.tier, 'ultra');
  assert.equal(webgpuDesktop.enableShadows, true);
  assert.equal(webgpuDesktop.enablePostProcessing, false);

  const tablet = selectDeviceQualityProfile({
    viewportWidth: 768,
    viewportHeight: 1024,
    devicePixelRatio: 2,
    isTouch: true,
    isSoftwareGl: false,
    backend: 'webgl2',
    hardwareConcurrency: 6,
  });
  assert.equal(tablet.tier, 'high');
  assert.equal(tablet.shadowMapSize, 1024);

  const phone = selectDeviceQualityProfile({
    viewportWidth: 390,
    viewportHeight: 844,
    devicePixelRatio: 3,
    isTouch: true,
    isSoftwareGl: false,
    backend: 'webgl2',
    hardwareConcurrency: 6,
  });
  assert.equal(phone.tier, 'medium');
  assert.equal(phone.pixelRatioCap, 1.5);
  assert.equal(phone.enablePostProcessing, false);

  const software = selectDeviceQualityProfile({
    viewportWidth: 1440,
    viewportHeight: 900,
    devicePixelRatio: 1,
    isTouch: false,
    isSoftwareGl: true,
    backend: 'webgl2',
  });
  assert.equal(software.tier, 'low');
  assert.equal(software.enableShadows, false);
  assert.equal(software.enablePostProcessing, false);
});
