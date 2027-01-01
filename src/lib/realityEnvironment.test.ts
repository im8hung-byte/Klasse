import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computePanoramaAzimuthBlend,
  PANORAMA_HORIZON_CROPS,
  sampleMirroredU,
  SUN_LIGHTING_RIG,
} from './realityEnvironment';
import { getBayWoodTint, getTerrainHorizonBlend } from './photorealShaders';

test('SUN_LIGHTING_RIG covers all four sun presets with calibrated exposure & interior balance', () => {
  const presets = ['morning', 'midday', 'golden', 'dusk'] as const;
  for (const preset of presets) {
    const rig = SUN_LIGHTING_RIG[preset];
    assert.ok(rig.sunInt > 0, `${preset} sunInt must be positive`);
    assert.ok(rig.exposure >= 0.9 && rig.exposure <= 1.2, `${preset} exposure must stay natural`);
    assert.ok(rig.fogDensity > 0 && rig.fogDensity < 0.01, `${preset} fog must stay clear`);
    assert.equal(rig.sunPos.length, 3);
  }
  assert.ok(SUN_LIGHTING_RIG.dusk.interiorInt > SUN_LIGHTING_RIG.morning.interiorInt * 5);
  assert.ok(SUN_LIGHTING_RIG.dusk.pendantEmissive > SUN_LIGHTING_RIG.midday.pendantEmissive * 5);
});

test('PANORAMA_HORIZON_CROPS point to existing local JPEG plates strictly above house rooflines', () => {
  const entries = Object.values(PANORAMA_HORIZON_CROPS);
  for (const crop of entries) {
    assert.ok(crop.topCropFraction > 0.2 && crop.topCropFraction <= 0.48);
    const fullPath = path.resolve(process.cwd(), 'public', crop.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `Missing horizon asset: ${fullPath}`);
  }
});

test('computePanoramaAzimuthBlend is periodic and seamless across wrap seam u=0/1', () => {
  assert.ok(Math.abs(computePanoramaAzimuthBlend(0) - computePanoramaAzimuthBlend(1)) < 1e-9);
  assert.ok(Math.abs(computePanoramaAzimuthBlend(0.25) - 1) < 1e-9);
  assert.ok(Math.abs(computePanoramaAzimuthBlend(0.75) - 0) < 1e-9);
  assert.ok(Math.abs(computePanoramaAzimuthBlend(-0.25) - 0) < 1e-9);
});

test('sampleMirroredU mirrors seamlessly between 0 and 1 with zero jump discontinuities', () => {
  assert.equal(sampleMirroredU(0), 0);
  assert.equal(sampleMirroredU(1), 1);
  assert.ok(Math.abs(sampleMirroredU(1.25) - 0.75) < 1e-9);
  assert.ok(Math.abs(sampleMirroredU(2) - 0) < 1e-9);
  assert.ok(Math.abs(sampleMirroredU(-0.2) - 0.2) < 1e-9);
});

test('getBayWoodTint returns deterministic subtle oiled-cedar variation within realistic range', () => {
  const t1 = getBayWoodTint('front', 0);
  const t1Repeat = getBayWoodTint('front', 0);
  assert.equal(t1, t1Repeat);
  const values = new Set<number>();
  for (let i = 0; i < 9; i++) {
    const v = getBayWoodTint('front', i);
    assert.ok(v >= 0.9 && v <= 1.08, `tint out of bounds: ${v}`);
    values.add(v);
  }
  assert.ok(values.size >= 5, 'adjacent bays should show natural wood batch variety');
});

test('getTerrainHorizonBlend stays 0 on foreground pad and eases smoothly to 1 at horizon', () => {
  assert.equal(getTerrainHorizonBlend(0), 0);
  assert.equal(getTerrainHorizonBlend(38), 0);
  assert.equal(getTerrainHorizonBlend(88), 1);
  assert.equal(getTerrainHorizonBlend(120), 1);
  const mid = getTerrainHorizonBlend(63);
  assert.ok(mid > 0.45 && mid < 0.55);
});
