import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHouseMetrics,
  createInitialConfig,
  cycleFloorBay,
  cycleRoofBay,
  cycleUpperBay,
  cycleWallBay,
  HOUSE_PRESETS,
  PresetId,
  resizeHouseBays,
  SpecSystemId,
} from './cassetteMath';
import {
  computeGenieVector,
  getInvariantCassetteDims,
  getRealityFacadePlane,
  REALITY_DOCK_CASSETTES,
  syncAllCassetteArrays,
} from './cassetteSwaps';
import {
  decodeConfigFromShareParam,
  encodeConfigToShareParam,
} from './configShare';

test('upper, lower, roof, and floor cassettes keep strictly invariant dimensions across hot swaps', () => {
  for (const spec of ['locked-timber', 'jackshill-live'] as SpecSystemId[]) {
    const expectedFullH = spec === 'locked-timber' ? 90 : 98;
    const lowerBefore = getInvariantCassetteDims('lower', spec);
    const upperBefore = getInvariantCassetteDims('upper', spec);
    const roofBefore = getInvariantCassetteDims('roof', spec);
    const floorBefore = getInvariantCassetteDims('floor', spec);

    assert.equal(lowerBefore.widthIn, 50);
    assert.equal(lowerBefore.heightIn, expectedFullH);
    assert.equal(lowerBefore.depthIn, 3.5);

    // Upper clerestory is ALWAYS strictly 50 × 26 × 3.5" regardless of spec or infill
    assert.equal(upperBefore.widthIn, 50);
    assert.equal(upperBefore.heightIn, 26);
    assert.equal(upperBefore.depthIn, 3.5);

    // Roof & Floor cassettes strictly match modular 50" chassis
    assert.equal(roofBefore.widthIn, 50);
    assert.equal(roofBefore.heightIn, expectedFullH);
    assert.equal(floorBefore.widthIn, 50);
    assert.equal(floorBefore.heightIn, expectedFullH);

    // Cycling every cassette family never mutates physical chassis dimensions
    assert.equal(cycleWallBay('SO'), 'GL');
    assert.equal(cycleUpperBay('UG'), 'UL');
    assert.equal(cycleUpperBay('UL'), 'US');
    assert.equal(cycleUpperBay('US'), 'UG');
    assert.equal(cycleRoofBay('ZN'), 'SK');
    assert.equal(cycleRoofBay('SK'), 'IN');
    assert.equal(cycleRoofBay('IN'), 'ZN');
    assert.equal(cycleFloorBay('PL'), 'CD');
    assert.equal(cycleFloorBay('CD'), 'CN');
    assert.equal(cycleFloorBay('CN'), 'PL');

    assert.equal(lowerBefore.orientationLabel, 'Upright Wall');
    assert.equal(upperBefore.orientationLabel, 'Level Clerestory');
    assert.equal(roofBefore.orientationLabel, 'Flat Roof Deck');
    assert.equal(floorBefore.orientationLabel, 'Flat Floor Deck');

    assert.deepEqual(getInvariantCassetteDims('lower', spec), lowerBefore);
    assert.deepEqual(getInvariantCassetteDims('upper', spec), upperBefore);
    assert.deepEqual(getInvariantCassetteDims('roof', spec), roofBefore);
    assert.deepEqual(getInvariantCassetteDims('floor', spec), floorBefore);
  }
});

test('all 6 architectural configurations and both specs initialize synchronized cassette arrays and Reality planes', () => {
  const presets = Object.keys(HOUSE_PRESETS) as PresetId[];
  const specs: SpecSystemId[] = ['locked-timber', 'jackshill-live'];

  for (const presetId of presets) {
    for (const spec of specs) {
      const cfg = createInitialConfig(presetId, spec);
      const synced = syncAllCassetteArrays(cfg);
      assert.equal(synced.upperWalls.front.length, cfg.walls.front.length);
      assert.equal(synced.upperWalls.right.length, cfg.walls.right.length);
      assert.equal(synced.upperWalls.rear.length, cfg.walls.rear.length);
      assert.equal(synced.upperWalls.left.length, cfg.walls.left.length);
      assert.equal(synced.roofBays.length, cfg.walls.front.length);
      assert.equal(synced.floorBays.length, cfg.walls.front.length);

      const plane = getRealityFacadePlane(presetId, 'hero-0', 'orbit', 'front');
      if (presetId === 'one-piece') {
        assert.equal(plane, null, 'one-piece should signal seamless Live 3D mode in Reality View');
        continue;
      }

      assert.ok(plane, `Expected calibrated Reality facade plane for ${presetId}`);
      assert.ok(plane.quad, `Expected 4-corner homography quad for ${presetId}`);
      assert.ok(plane.widthPct > 15);
      assert.ok(plane.lowerHeightPct > 10);
      assert.ok(plane.upperHeightPct > 3);
      assert.ok(plane.roofHeightPct > 2);
      assert.ok(plane.floorHeightPct > 2);
      assert.equal(plane.photoLocked, true, `Expected ${presetId} front elevation to be photo-locked`);

      if (presetId === 'square-40') {
        assert.ok(plane.secondaryPlane, `Expected dual-wall secondary left flank plane on ${presetId}`);
        assert.ok(plane.secondaryPlane.quad, `Expected 4-corner quad on ${presetId} secondaryPlane`);
        assert.equal(plane.secondaryPlane.wallSide, 'left');
        assert.equal(
          Number((plane.secondaryPlane.leftPct + plane.secondaryPlane.widthPct).toFixed(1)),
          Number(plane.leftPct.toFixed(1)),
          `Secondary left flank right edge must meet primary front plane left corner cleanly on ${presetId}`,
        );
      }

      if (presetId === 'base') {
        const aerialPlane = getRealityFacadePlane(presetId, 'aerial-270', 'orbit', 'rear');
        assert.ok(aerialPlane?.secondaryPlane, 'Expected dual-wall secondary left flank plane on base aerial-270');
        assert.ok(aerialPlane.secondaryPlane.quad, 'Expected 4-corner quad on base aerial-270 secondaryPlane');
        assert.equal(aerialPlane.secondaryPlane.wallSide, 'left');
        assert.equal(
          Number((aerialPlane.leftPct + aerialPlane.widthPct).toFixed(1)),
          Number(aerialPlane.secondaryPlane.leftPct.toFixed(1)),
          'Base aerial-270 rear wall right edge must meet left flank left corner cleanly',
        );
      }

      if (presetId === 'mini' || presetId === 'hall' || presetId === 'square-40') {
        assert.equal(
          getRealityFacadePlane(presetId, 'hero-0', 'orbit', 'right'),
          null,
          `Unphotographed right side of ${presetId} must signal Live 3D elevation`,
        );
      }
    }
  }
});

test('dynamic resizing and BOM updates remain synchronized for upper, roof, and floor cassette swaps', () => {
  const cfg = createInitialConfig('base', 'locked-timber');
  const baseTotal = computeHouseMetrics(cfg).grandTotalJmd;

  // Swap upper bay to Cedar Louver (UL), roof bay to Skylight (SK), floor to ply-cassettes + Cedar Deck (CD)
  const swapped = {
    ...cfg,
    floorType: 'ply-cassettes' as const,
    upperWalls: {
      ...cfg.upperWalls!,
      front: cfg.upperWalls!.front.map((u, i) => (i === 0 ? 'UL' : u)),
    },
    roofBays: cfg.roofBays!.map((r, i) => (i === 1 ? 'SK' : r)),
    floorBays: cfg.floorBays!.map((f, i) => (i === 2 ? 'CD' : f)),
  };

  const swappedMetrics = computeHouseMetrics(swapped);
  assert.ok(swappedMetrics.grandTotalJmd > baseTotal);
  assert.ok(swappedMetrics.floorCassetteCount > 0);

  // Round-trip share link preserves upperWalls, roofBays, floorBays
  const encoded = encodeConfigToShareParam(swapped);
  const decoded = decodeConfigFromShareParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded.upperWalls?.front[0], 'UL');
  assert.equal(decoded.roofBays?.[1], 'SK');
  assert.equal(decoded.floorBays?.[2], 'CD');

  // Resizing keeps all arrays synchronized
  const resizedWalls = resizeHouseBays(swapped.walls, 1, 0);
  const synced = syncAllCassetteArrays({ ...swapped, walls: resizedWalls });
  assert.equal(synced.upperWalls.front.length, 10);
  assert.equal(synced.roofBays.length, 10);
  assert.equal(synced.floorBays.length, 10);
});

test('Reality Dock exposes all 8 cassette types and macOS Genie vectors aim cleanly at dock tiles', () => {
  const codes = REALITY_DOCK_CASSETTES.map((d) => d.code);
  assert.deepEqual(codes, ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'RF', 'FL']);

  const leftVec = computeGenieVector(20, 55, 7, 8);
  assert.ok(leftVec.dxPct > 30, 'Bay on left should funnel right toward Dock index 7');
  assert.ok(leftVec.dyPct > 20, 'Bay should funnel downward toward bottom Dock');

  const rightVec = computeGenieVector(82, 55, 0, 8);
  assert.ok(rightVec.dxPct < -30, 'Bay on right should funnel left toward Dock index 0');
});
