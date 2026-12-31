import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPanPercent,
  clampZoomLevel,
  computeDragStationStep,
  computeFacadeBayPinCoords,
  computeOrbitBlend,
  getNearestStationAngle,
  normalizeAngleDeg,
  projectImageCoordToCoverViewport,
  shortestAngleDeltaDeg,
  stepOrbitStation,
} from './realityOrbit';

const SIX_STATIONS = [
  { id: 'hero-0', angleDeg: 0 },
  { id: 'front-60', angleDeg: 60 },
  { id: 'veranda-120', angleDeg: 120 },
  { id: 'rear-right-180', angleDeg: 180 },
  { id: 'rear-240', angleDeg: 240 },
  { id: 'rear-left-300', angleDeg: 300 },
];

test('normalizeAngleDeg wraps negative and >360 angles cleanly', () => {
  assert.equal(normalizeAngleDeg(0), 0);
  assert.equal(normalizeAngleDeg(360), 0);
  assert.equal(normalizeAngleDeg(-60), 300);
  assert.equal(normalizeAngleDeg(420), 60);
});

test('shortestAngleDeltaDeg picks shortest clockwise or counterclockwise arc', () => {
  assert.equal(shortestAngleDeltaDeg(350, 10), 20);
  assert.equal(shortestAngleDeltaDeg(10, 350), -20);
  assert.equal(shortestAngleDeltaDeg(0, 180), 180);
});

test('computeOrbitBlend interpolates smoothly across segments and 360 wrap-around', () => {
  const exact = computeOrbitBlend(60, SIX_STATIONS);
  assert.equal(exact.primaryIndex, 1);
  assert.equal(exact.blend, 0);
  assert.equal(exact.nearestIndex, 1);

  const mid = computeOrbitBlend(90, SIX_STATIONS);
  assert.equal(mid.primaryIndex, 1);
  assert.equal(mid.secondaryIndex, 2);
  assert.ok(Math.abs(mid.blend - 0.5) < 0.001);

  const wrap = computeOrbitBlend(330, SIX_STATIONS);
  assert.equal(wrap.primaryIndex, 5);
  assert.equal(wrap.secondaryIndex, 0);
  assert.ok(Math.abs(wrap.blend - 0.5) < 0.001);
});

test('getNearestStationAngle and stepOrbitStation snap and cycle around full 360 loop', () => {
  assert.equal(getNearestStationAngle(52, SIX_STATIONS), 60);
  assert.equal(getNearestStationAngle(340, SIX_STATIONS), 0);
  assert.equal(stepOrbitStation(300, 1, SIX_STATIONS), 0);
  assert.equal(stepOrbitStation(0, -1, SIX_STATIONS), 300);
});

test('computeFacadeBayPinCoords distributes 9 front bay pins evenly along facade line', () => {
  const pins = computeFacadeBayPinCoords(9, {
    startX: 8.5,
    endX: 81.5,
    startY: 60,
    endY: 60,
  });
  assert.equal(pins.length, 9);
  assert.ok(pins[0].xPct > 8.5 && pins[0].xPct < 18);
  assert.ok(pins[8].xPct > 74 && pins[8].xPct < 81.5);
  assert.equal(pins[4].xPct, 45);
  assert.equal(clampZoomLevel(0.5), 1);
  assert.equal(clampZoomLevel(5), 2.4);
});

test('computeDragStationStep returns deterministic discrete steps without velocity spikes', () => {
  assert.deepEqual(computeDragStationStep(45, 90), { steps: 0, remainderPx: 45 });
  assert.deepEqual(computeDragStationStep(95, 90), { steps: 1, remainderPx: 5 });
  assert.deepEqual(computeDragStationStep(-190, 90), { steps: -2, remainderPx: -10 });
});

test('clampPanPercent never exposes edges outside zoomed viewport bounds', () => {
  assert.equal(clampPanPercent(20, 1), 0);
  // At 2.0x zoom, max pan inside scale(2) translate(p%) is (2-1)/(2*2)*100 = 25%
  assert.equal(clampPanPercent(40, 2), 25);
  assert.equal(clampPanPercent(-40, 2), -25);
  assert.equal(clampPanPercent(12.5, 2), 12.5);
});

test('projectImageCoordToCoverViewport compensates accurately for narrow and wide object-cover containers', () => {
  // Exact 16:9 container preserves coordinates untouched
  const exact = projectImageCoordToCoverViewport(20, 60, 1600, 900, 16 / 9);
  assert.equal(exact.xPct, 20);
  assert.equal(exact.yPct, 60);
  assert.equal(exact.visible, true);

  // Center of image always stays at 50%, 50% regardless of container aspect ratio
  const narrowCenter = projectImageCoordToCoverViewport(50, 50, 900, 580, 16 / 9);
  assert.equal(narrowCenter.xPct, 50);
  assert.equal(narrowCenter.yPct, 50);

  // Narrower container crops left/right edges so x=10% shifts closer to left edge (<10%)
  const narrowLeft = projectImageCoordToCoverViewport(10, 60, 900, 580, 16 / 9);
  assert.ok(narrowLeft.xPct < 10 && narrowLeft.xPct > 0);
  assert.equal(narrowLeft.yPct, 60);
});

test('computeHomographyMatrix3d maps all 4 rectangle corners accurately onto perspective quads', async () => {
  const { computeHomographyMatrix3d, projectQuadToCoverViewportPx } = await import('./realityOrbit');

  const quad = projectQuadToCoverViewportPx(
    {
      tl: [50.4, 21.8],
      tr: [84.2, 34.4],
      br: [83.6, 71.8],
      bl: [50.4, 81.8],
    },
    1000,
    562.5,
    16 / 9,
  );
  const css = computeHomographyMatrix3d(340, 260, quad);
  assert.ok(css && css.startsWith('matrix3d('));

  // Parse column-major 4x4 entries and verify exact projective corner mapping
  const vals = css
    .slice('matrix3d('.length, -1)
    .split(',')
    .map((s) => Number(s.trim()));
  assert.equal(vals.length, 16);

  const project = (x: number, y: number): [number, number] => {
    const px = vals[0] * x + vals[4] * y + vals[12];
    const py = vals[1] * x + vals[5] * y + vals[13];
    const pw = vals[3] * x + vals[7] * y + vals[15];
    return [px / pw, py / pw];
  };

  const corners: [[number, number], readonly [number, number]][] = [
    [[0, 0], quad.tl],
    [[340, 0], quad.tr],
    [[340, 260], quad.br],
    [[0, 260], quad.bl],
  ];
  for (const [[sx, sy], [ex, ey]] of corners) {
    const [ox, oy] = project(sx, sy);
    assert.ok(Math.abs(ox - ex) < 0.05, `X mismatch: ${ox} vs ${ex}`);
    assert.ok(Math.abs(oy - ey) < 0.05, `Y mismatch: ${oy} vs ${ey}`);
  }
});


