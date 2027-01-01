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
  getInteriorPartitionSegments,
  resizeHouseBays,
  validateBayResize,
  validateBaySwap,
} from './cassetteMath';
import {
  buildShareableConfigUrl,
  decodeConfigFromShareParam,
  encodeConfigToShareParam,
  extractCfgParamFromHash,
  PARCEL_PRESETS,
} from './configShare';
import {
  filterProjectDossiers,
  generateProjectDossierText,
  PROJECT_DOSSIERS,
} from './projectDossiers';
import {
  ARCHITECT_TEN_PLATES,
  filterArchitectPlates,
  filterWebsiteExamples,
  generateBuilderReturnBriefText,
  TEN_WEBSITE_EXAMPLES,
} from './architectBrief';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import {
  buildCommandPaletteActions,
  filterCommandActions,
  parseHashToRoute,
  routeToHash,
} from './navigationIndex';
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

test('jackshill-live base switches height to 98 in, includes 4 corner tubes, full 32 uppers, and true 36 roof cassettes', () => {
  const cfg = createInitialConfig('base', 'jackshill-live');
  const m = computeHouseMetrics(cfg);

  assert.equal(m.lowerHeightIn, 98);
  assert.equal(m.cornerTubeCount, 4);
  assert.equal(m.upperCassetteCount, 32);
  assert.equal(m.roofCassetteCount, 36);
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

test('Vitra/USM modular rules block invalid spans and protect final ingress door', () => {
  const linearRun = createInitialConfig('front', 'jackshill-live');
  const blockedDepth = validateBayResize(linearRun.walls, 0, 1);
  assert.equal(blockedDepth.allowed, false);
  assert.equal(blockedDepth.ruleCode, 'OPEN_RUN_DEPTH');

  const mini = createInitialConfig('mini', 'jackshill-live');
  // Find the single door bay on Mini and verify removing the last door is blocked
  const doorIdx = mini.walls.front.findIndex((b) => b === 'DR');
  if (doorIdx >= 0) {
    const blockedDoorRemoval = validateBaySwap(mini.walls, 'front', doorIdx, 'SO');
    assert.equal(blockedDoorRemoval.allowed, false);
    assert.equal(blockedDoorRemoval.ruleCode, 'REQUIRES_DOOR');
  }

  // Max width span (12 bays = 600 in) is blocked from expanding further
  let stretched = createInitialConfig('base', 'jackshill-live').walls;
  for (let i = 0; i < 6; i++) stretched = resizeHouseBays(stretched, 1, 0);
  const blockedMax = validateBayResize(stretched, 1, 0);
  assert.equal(blockedMax.allowed, false);
  assert.equal(blockedMax.ruleCode, 'SPAN_MAX');
});

test('OMA project dossiers filter by category and generate complete architectural dossier exports', () => {
  const repurpose = filterProjectDossiers('repurpose');
  assert.equal(repurpose.length, 2);
  assert.equal(filterProjectDossiers('all').length, PROJECT_DOSSIERS.length);

  const baseDossier = PROJECT_DOSSIERS.find((d) => d.id === 'jh-01-base')!;
  const txt = generateProjectDossierText(baseDossier, DEFAULT_SITE_SETTINGS);
  assert.match(txt, /ARCHITECTURAL PROJECT DOSSIER/);
  assert.match(txt, /DOSSIER 01 · BASE/);
  assert.match(txt, /EXPLICIT EXCLUSIONS/);
});

test('Architect brief ships 10 plates, 10 real website benchmarks, working filters, and formal return export', () => {
  assert.equal(ARCHITECT_TEN_PLATES.length, 10);
  assert.equal(TEN_WEBSITE_EXAMPLES.length, 10);
  assert.equal(filterArchitectPlates('hardware').length, 5);
  assert.equal(filterArchitectPlates('exterior').length, 3);
  assert.equal(filterArchitectPlates('interior-mill').length, 2);
  assert.equal(filterWebsiteExamples('modular-systems').length, 3);

  for (const plate of ARCHITECT_TEN_PLATES) {
    assert.ok(
      plate.imageSrc.startsWith('/src/assets/images/') ||
        plate.imageSrc === 'cad://twin-stile-joinery',
    );
    assert.ok(plate.nonNegotiableRule.length > 20);
  }
  for (const site of TEN_WEBSITE_EXAMPLES) {
    assert.ok(site.url.startsWith('https://'));
    assert.ok(site.jacksHillAdaptation.length > 20);
  }

  const briefTxt = generateBuilderReturnBriefText(DEFAULT_SITE_SETTINGS);
  assert.match(briefTxt, /FORMAL BUILDER RETURN & ARCHITECT DESIGN BRIEF/);
  assert.match(briefTxt, /GATE-01/);
  assert.match(briefTxt, /PLATE 10 \/ 10/);
  assert.match(briefTxt, /10\. Linear/);
});

test('Navigation hash routing and ⌘K quick-jump command palette filter accurately', () => {
  assert.deepEqual(parseHashToRoute('#studio'), { portal: 'customer', customerPage: 'builder' });
  assert.deepEqual(parseHashToRoute('#cassettes'), { portal: 'customer', customerPage: 'catalogue' });
  assert.deepEqual(parseHashToRoute('#brief'), { portal: 'customer', customerPage: 'brief' });
  assert.deepEqual(parseHashToRoute('#staff'), { portal: 'staff', customerPage: 'overview' });
  assert.equal(routeToHash({ portal: 'customer', customerPage: 'builder' }), '#studio');
  assert.equal(routeToHash({ portal: 'staff', customerPage: 'overview' }), '#staff');

  const actions = buildCommandPaletteActions(true);
  assert.ok(actions.length >= 18);
  const glMatches = filterCommandActions(actions, 'GL');
  assert.ok(glMatches.some((a) => a.id === 'cassette-GL'));
  const baseMatches = filterCommandActions(actions, '40x30 base');
  assert.ok(baseMatches.some((a) => a.id === 'preset-base'));
});

test('interior partition and wet-core layouts add grid-locked cassettes to BOM and DXF', () => {
  const openCfg = createInitialConfig('base', 'locked-timber');
  const openMetrics = computeHouseMetrics(openCfg);
  assert.equal(openMetrics.interiorPartitionCount, 0);

  const wetCoreCfg = { ...openCfg, interiorLayout: 'two-bedroom' as const };
  const segs = getInteriorPartitionSegments('two-bedroom', 9, 7);
  assert.ok(segs.length >= 2);

  const wetMetrics = computeHouseMetrics(wetCoreCfg);
  assert.ok(wetMetrics.interiorPartitionCount > 0);
  assert.ok(wetMetrics.grandTotalJmd > openMetrics.grandTotalJmd);
  assert.ok(wetMetrics.bomItems.some((item) => item.label.includes('Interior partition')));

  const dxf = generateFloorplanDxf(wetCoreCfg, wetMetrics);
  assert.match(dxf, /INTERIOR_PARTITIONS/);
});

test('shareable 3D config codec round-trips cleanly and rejects tampered strings', () => {
  const cfg = {
    ...createInitialConfig('hall', 'jackshill-live'),
    interiorLayout: 'studio-wetcore' as const,
    upperRow: false,
    allowances: {
      includeFoundation: true,
      includeHaulage: true,
      includeFastenersAndSealants: false,
      includeGctTax: true,
    },
  };
  const encoded = encodeConfigToShareParam(cfg);
  const url = buildShareableConfigUrl(cfg, 'https://example.com/');
  assert.match(url, /^https:\/\/example\.com\/#studio\?cfg=/);

  const extracted = extractCfgParamFromHash(url.slice(url.indexOf('#')));
  assert.equal(extracted, encoded);

  const decoded = decodeConfigFromShareParam(extracted!);
  assert.ok(decoded);
  assert.equal(decoded.presetId, 'hall');
  assert.equal(decoded.specSystem, 'jackshill-live');
  assert.equal(decoded.interiorLayout, 'studio-wetcore');
  assert.equal(decoded.upperRow, false);
  assert.equal(decoded.allowances.includeGctTax, true);
  assert.deepEqual(decoded.walls, cfg.walls);

  // Tampered or malformed values safely return null
  assert.equal(decodeConfigFromShareParam('not-valid-base64!!!'), null);
  assert.equal(decodeConfigFromShareParam(''), null);

  // Jamaican parcel presets sanity check
  assert.equal(PARCEL_PRESETS.length, 6);
  for (const parcel of PARCEL_PRESETS) {
    assert.ok(parcel.elevationFt > 100);
    assert.ok(parcel.coordinates.includes('N'));
  }
});

test('ground-up math parity: roof rows, exact inches, 10ft gutter sticks, and upper counts', async () => {
  const { computeRoofRows, ROOF_PITCH_SLOPE } = await import('./cassetteMath');
  const { getDetachedGarageLayout, DETACHED_GARAGE_GAP_M } = await import('./garageVehicles3D');

  assert.equal(ROOF_PITCH_SLOPE, 0.02);

  // Base 9x7 Locked Timber: 4 roof rows (36 RF), exact 1,094 sq ft, 4x10ft gutter = 40ft covering 37.5ft
  const baseCfg = createInitialConfig('base', 'locked-timber');
  const baseMetrics = computeHouseMetrics(baseCfg);
  assert.equal(computeRoofRows(baseMetrics.depthSpanIn, baseMetrics.lowerHeightIn), 4);
  assert.equal(baseMetrics.roofCassetteCount, 9 * 4);
  assert.equal(baseMetrics.footprintSqFt, Math.round((450 * 350) / 144));
  const baseGutter = baseMetrics.bomItems.find((b) => b.label.includes('gutter'));
  assert.ok(baseGutter?.label.includes('(4×10 ft)'));

  // Square 40x40 9x9 Locked Timber: MUST be 5 roof rows (45 RF), not 6 (54 RF)
  const sqCfg = createInitialConfig('square-40', 'locked-timber');
  const sqMetrics = computeHouseMetrics(sqCfg);
  assert.equal(computeRoofRows(sqMetrics.depthSpanIn, sqMetrics.lowerHeightIn), 5);
  assert.equal(sqMetrics.roofCassetteCount, 9 * 5);
  assert.equal(sqMetrics.footprintSqFt, Math.round((450 * 450) / 144));

  // Upper bay swap exact counting: flipping 2 front UG uppers to US lowers glazedOpenings by 2 and raises plywood
  const swappedUppers = {
    ...baseCfg,
    upperWalls: {
      ...baseCfg.upperWalls!,
      front: baseCfg.upperWalls!.front.map((u, idx) => (idx < 2 ? 'US' : u)),
    },
  };
  const swappedMetrics = computeHouseMetrics(swappedUppers);
  assert.equal(
    swappedMetrics.materialsSummary.glazedOpenings,
    baseMetrics.materialsSummary.glazedOpenings - 2,
  );
  assert.equal(
    swappedMetrics.materialsSummary.plywoodSheets,
    baseMetrics.materialsSummary.plywoodSheets + 1,
  );

  // Detached garage layout exact 15-ft gap & 6 footings
  const gLayout = getDetachedGarageLayout(450 * 0.0254, 350 * 0.0254);
  assert.equal(gLayout.gapM, DETACHED_GARAGE_GAP_M);
  assert.equal(gLayout.colPositions.length, 3);
  assert.equal(gLayout.rowPositions.length, 2);
  assert.equal(gLayout.steppingStoneXs.length, 5);
  const houseLeftEdgeX = -(450 * 0.0254) / 2;
  const garageRightEdgeX = gLayout.centerX + gLayout.widthM / 2;
  assert.ok(Math.abs(houseLeftEdgeX - garageRightEdgeX - DETACHED_GARAGE_GAP_M) < 0.0001);
});




