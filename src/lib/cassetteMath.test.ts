import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMasterPrompt,
  computeHouseMetrics,
  createInitialConfig,
  cycleWallBay,
  evaluateHillsideSite,
  formatJmd,
  generateFloorplanDxf,
  resizeHouseBays,
} from './cassetteMath';
import {
  advanceBatchStage,
  createSeedFactoryState,
  createWorkOrderFromConfig,
  generateFactoryCsv,
  generateShippingManifestText,
  releaseDispatchBatch,
  restockInventoryItem,
} from './factoryState';

test('square-40 locked-timber computes 9x9 span, zero steel tubes, and 50/25/25 infill', () => {
  const cfg = createInitialConfig('square-40', 'locked-timber');
  const m = computeHouseMetrics(cfg);

  assert.equal(m.baysX, 9);
  assert.equal(m.baysZ, 9);
  assert.equal(m.frontSpanIn, 450);
  assert.equal(m.frontSpanFt, 37.5);
  assert.equal(m.lowerHeightIn, 90);
  assert.equal(m.cornerTubeCount, 0);
  assert.equal(m.wallBayCount, 36);
  assert.equal(m.upperCassetteCount, 36);
});

test('jackshill-live base switches height to 98 in, includes 4 corner tubes, and 6 front uppers', () => {
  const cfg = createInitialConfig('base', 'jackshill-live');
  const m = computeHouseMetrics(cfg);

  assert.equal(m.lowerHeightIn, 98);
  assert.equal(m.cornerTubeCount, 4);
  assert.equal(m.upperCassetteCount, 6);
  assert.equal(m.roofCassetteCount, 63);
});

test('dynamic +1 / -1 bay resizing updates front/rear symmetrically and clamps limits', () => {
  const cfg = createInitialConfig('mini', 'locked-timber');
  const grown = resizeHouseBays(cfg.walls, 1, 1);
  assert.equal(grown.front.length, 5);
  assert.equal(grown.rear.length, 5);
  assert.equal(grown.right.length, 4);
  assert.equal(grown.left.length, 4);

  const shrunk = resizeHouseBays(grown, -1, -1);
  assert.equal(shrunk.front.length, 4);
  assert.equal(shrunk.right.length, 3);
});

test('clicking a wall bay cycles infill and updates BOM subtotal', () => {
  const cfg = createInitialConfig('one-piece', 'locked-timber');
  const initialTotal = computeHouseMetrics(cfg).grandTotalJmd;
  const nextType = cycleWallBay(cfg.walls.front[0]);
  assert.equal(nextType, 'GL');

  const updated = {
    ...cfg,
    walls: { ...cfg.walls, front: [nextType] },
  };
  assert.ok(computeHouseMetrics(updated).grandTotalJmd > initialTotal);
});

test('site allowances and 15% GCT tax calculate accurately', () => {
  const cfg = createInitialConfig('mini', 'locked-timber');
  const baseMetrics = computeHouseMetrics(cfg);
  const withAllowances = computeHouseMetrics({
    ...cfg,
    allowances: {
      includeFoundation: true,
      includeHaulage: true,
      includeFastenersAndSealants: true,
      includeGctTax: true,
    },
  });

  assert.ok(withAllowances.allowancesSubtotalJmd > 0);
  const expectedGct = Math.round(
    (baseMetrics.cassettesAndHardwareSubtotalJmd + withAllowances.allowancesSubtotalJmd) * 0.15,
  );
  assert.equal(withAllowances.gctTaxJmd, expectedGct);
});

test('DXF CAD export produces valid AutoCAD ASCII sections with bay coordinates', () => {
  const cfg = createInitialConfig('base', 'locked-timber');
  const m = computeHouseMetrics(cfg);
  const dxf = generateFloorplanDxf(cfg, m);

  assert.match(dxf, /SECTION\n2\nENTITIES/);
  assert.match(dxf, /BAY_GRID/);
  assert.match(dxf, /450\.00/);
  assert.match(dxf, /EOF$/);
});

test('hillside engineering check flags steep slopes above 26 degrees for review', () => {
  const gentle = evaluateHillsideSite(22, 'block-curb', 9, 7);
  assert.equal(gentle.slopeStatus, 'PASS');
  assert.equal(gentle.carryStatus, 'PASS');

  const steep = evaluateHillsideSite(30, 'ply-cassettes', 9, 7);
  assert.equal(steep.slopeStatus, 'REVIEW');
  assert.equal(steep.carryStatus, 'REVIEW');
});

test('master prompt and JMD formatting reflect spec system', () => {
  const locked = buildMasterPrompt({
    shape: 'square',
    dimensions: '40x40',
    baysPerFacade: 9,
    solidPct: 50,
    louverPct: 25,
    glazingPct: 25,
    specSystem: 'locked-timber',
    imageCount: 3,
  });
  assert.match(locked, /50" × 90"/);
  assert.match(locked, /zero metal superstructure/);
  assert.equal(formatJmd(2658660), 'J$2,658,660');
});

test('factory work order creation, batch stage progression, restock, dispatch, and exports', () => {
  const seed = createSeedFactoryState();
  const cfg = createInitialConfig('base', 'locked-timber');
  const metrics = computeHouseMetrics(cfg);

  const { nextState, batchId } = createWorkOrderFromConfig(
    seed,
    cfg,
    metrics,
    'Delgado Dixon',
    'St Andrew',
    'Hillside phase 1',
  );
  assert.equal(nextState.batches.length, seed.batches.length + 1);
  assert.equal(nextState.orders.length, seed.orders.length + 1);

  const advanced = advanceBatchStage(nextState, batchId);
  const moved = advanced.batches.find((b) => b.id === batchId)!;
  assert.equal(moved.progressPct, 35);

  const restocked = restockInventoryItem(advanced, 'inv-lumber');
  const lumber = restocked.inventory.find((i) => i.id === 'inv-lumber')!;
  assert.equal(lumber.onHandQty, 1920);

  const dispatched = releaseDispatchBatch(restocked, batchId);
  const doneBatch = dispatched.batches.find((b) => b.id === batchId)!;
  assert.equal(doneBatch.status, 'Dispatched');

  const csv = generateFactoryCsv(dispatched);
  assert.match(csv, /Batch ID,Project Ref/);
  assert.match(csv, new RegExp(batchId));

  const manifest = generateShippingManifestText(doneBatch);
  assert.match(manifest, /SHIPPING & DISPATCH MANIFEST/);
  assert.match(manifest, /Delgado Dixon/);
});
