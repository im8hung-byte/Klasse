import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMERA_LOOK_ORDER,
  CAMERA_LOOKS,
  formatTimecode24,
  getCinemaFocalLengthMm,
  SUN_PRESET_KELVIN,
} from './cameraLooks';

test('cinema camera profiles expose Sony, Panasonic, RED, and clean bypass', () => {
  assert.deepEqual(CAMERA_LOOK_ORDER, ['red', 'sony', 'panasonic', 'clean']);
  assert.equal(CAMERA_LOOKS.sony.brand, 'SONY');
  assert.equal(CAMERA_LOOKS.panasonic.brand, 'PANASONIC');
  assert.equal(CAMERA_LOOKS.red.brand, 'RED');
  assert.equal(CAMERA_LOOKS.clean.filter, 'none');
  assert.equal(CAMERA_LOOKS.clean.vignetteAlpha, 0);
  assert.equal(CAMERA_LOOKS.clean.grainOpacity, 0);
});

test('getCinemaFocalLengthMm scales focal length linearly with zoom', () => {
  assert.equal(getCinemaFocalLengthMm(24, 1), 24);
  assert.equal(getCinemaFocalLengthMm(24, 1.65), 40);
  assert.equal(getCinemaFocalLengthMm(28, 2.4), 67);
  assert.equal(getCinemaFocalLengthMm(0, -1), 24);
});

test('formatTimecode24 emits valid SMPTE 24fps timecode strings', () => {
  assert.equal(formatTimecode24(0), '01:04:12:00');
  assert.equal(formatTimecode24(23), '01:04:12:23');
  assert.equal(formatTimecode24(24), '01:04:13:00');
  assert.equal(formatTimecode24(48 * 24 + 7), '01:05:00:07');
});

test('SUN_PRESET_KELVIN maps all four lighting states monotonically', () => {
  assert.equal(SUN_PRESET_KELVIN.midday, '5600K');
  assert.equal(SUN_PRESET_KELVIN.morning, '5200K');
  assert.equal(SUN_PRESET_KELVIN.golden, '3800K');
  assert.equal(SUN_PRESET_KELVIN.dusk, '3200K');
});
