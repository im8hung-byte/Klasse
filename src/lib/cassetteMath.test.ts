import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeHouseMetrics,
  createInitialConfig,
  cycleWallBay,
  evaluateHillsideSite,
  formatJmd,
  generateFloorplanDxf,
  getCompatiblePresetsForPiece,
  getInteriorPartitionSegments,
  HOUSE_PRESETS,
  isPresetRotationAllowed,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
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
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import {
  buildCommandPaletteActions,
  filterCommandActions,
  parseHashToRoute,
  parseLocationToRoute,
  PRIMARY_CUSTOMER_NAV,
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

test('square-40 locked-timber computes 8x9 span, zero steel tubes, and 50/25/25 infill', () => {
  const cfg = createInitialConfig('square-40', 'locked-timber');
  const m = computeHouseMetrics(cfg);

  assert.equal(m.baysX, 8);
  assert.equal(m.baysZ, 9);
  assert.equal(m.frontSpanIn, 400);
  assert.equal(m.frontSpanFt, 33.33);
  assert.equal(m.lowerHeightIn, 90);
  assert.equal(m.cornerTubeCount, 0);
  assert.equal(m.wallBayCount, 34);
  assert.equal(m.upperCassetteCount, 34);
  assert.equal(m.roofCassetteCount, 40);
  assert.equal(m.totalCassettes, 108);
});

test('jackshill-live base switches height to 98 in, includes 4 corner tubes, full 30 uppers, and true 36 roof cassettes', () => {
  const cfg = createInitialConfig('base', 'jackshill-live');
  const m = computeHouseMetrics(cfg);

  assert.equal(m.lowerHeightIn, 98);
  assert.equal(m.cornerTubeCount, 4);
  assert.equal(m.upperCassetteCount, 30);
  assert.equal(m.roofCassetteCount, 36);
  assert.equal(m.totalCassettes, 96);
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
  const gentle = evaluateHillsideSite(22, 'block-curb', 9, 6);
  assert.equal(gentle.slopeStatus, 'PASS');
  assert.equal(gentle.carryStatus, 'PASS');

  const steep = evaluateHillsideSite(30, 'ply-cassettes', 9, 6);
  assert.equal(steep.slopeStatus, 'REVIEW');
  assert.equal(steep.carryStatus, 'REVIEW');
});

test('JMD currency formatting renders rounded comma-separated values', () => {
  assert.equal(formatJmd(2658660), 'J$2,658,660');
  assert.equal(formatJmd(24355.4), 'J$24,355');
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
  assert.equal(repurpose.length, 3); // Module 1×0, 6-Bay Privacy Fence Kit, Veranda Deck Kit
  assert.equal(filterProjectDossiers('all').length, PROJECT_DOSSIERS.length);
  assert.equal(PROJECT_DOSSIERS.length, 8);

  const baseDossier = PROJECT_DOSSIERS.find((d) => d.id === 'jh-01-base')!;
  const txt = generateProjectDossierText(baseDossier, DEFAULT_SITE_SETTINGS);
  assert.match(txt, /ARCHITECTURAL PROJECT DOSSIER/);
  assert.match(txt, /DOSSIER 01 · RESIDENCE 9×6/);
  assert.match(txt, /EXPLICIT EXCLUSIONS/);

  // Every preset-backed dossier must match live computeHouseMetrics() 1:1
  for (const dossier of PROJECT_DOSSIERS) {
    if (dossier.priceKey === 'fence' || dossier.priceKey === 'deck') continue;
    const m = computeHouseMetrics(createInitialConfig(dossier.priceKey, 'locked-timber'));
    assert.equal(dossier.baysX, m.baysX, `${dossier.id} baysX`);
    assert.equal(dossier.baysZ, m.baysZ, `${dossier.id} baysZ`);
    assert.equal(dossier.wallPieces, m.wallBayCount, `${dossier.id} wallPieces`);
    assert.equal(dossier.totalPieces, m.totalCassettes, `${dossier.id} totalPieces`);
    assert.equal(dossier.specGrid.lowerCassettes, m.wallBayCount, `${dossier.id} lower`);
    assert.equal(dossier.specGrid.upperCassettes, m.upperCassetteCount, `${dossier.id} upper`);
    assert.equal(dossier.specGrid.roofOrDeckCassettes, m.roofCassetteCount, `${dossier.id} roof`);
    assert.equal(dossier.specGrid.totalCassettes, m.totalCassettes, `${dossier.id} total`);
  }
});

test('zero-residual content removal guard: internal remediation, QA gates, prompt studios, and sync scripts are 100% absent', () => {
  const root = process.cwd();

  const deletedPaths = [
    'src/components/ArchitectGuideWorkspace.tsx',
    'src/lib/architectBrief.ts',
    'public/assets/aistudio/KLASSE-BATCH-QUICKSTART_6dfaa381.txt',
    'public/assets/aistudio/Klasse-main-completion-report_1ec25eca.md',
    'public/assets/aistudio/PRODUCTION-SYNC-INSTRUCTIONS_624ff9fd.txt',
    'public/assets/aistudio/START-KLASSE-PRODUCTION-SYNC_9a5b4968.bat',
    'public/assets/aistudio/Sync-Klasse-Production__1__e17b58a6.ps1',
    'public/assets/aistudio/Sync-Klasse-Production_fbd78f56.ps1',
  ];
  for (const rel of deletedPaths) {
    assert.equal(fs.existsSync(path.join(root, rel)), false, `Removed artifact must not exist: ${rel}`);
  }

  // Removed /brief and #brief routes must safely resolve to Overview and never expose Design Brief
  assert.deepEqual(parseHashToRoute('#brief'), { portal: 'customer', customerPage: 'overview' });
  assert.deepEqual(parseLocationToRoute('/brief', ''), { portal: 'customer', customerPage: 'overview' });
  assert.equal(PRIMARY_CUSTOMER_NAV.some((item) => /brief/i.test(item.label) || /brief/i.test(item.path)), false);
  const paletteActions = buildCommandPaletteActions(true);
  assert.equal(paletteActions.some((a) => /brief/i.test(a.title) || /brief/i.test(a.id)), false);

  const forbiddenTerms = [
    /10 Website Examples/i,
    /Formal Return of Website Delivery/i,
    /Quality Remediation & Strict Cassette Fidelity Directive/i,
    /Interactive QA Sign-Off Gates/i,
    /Website Remediation Brief/i,
    /QA Rejection Criteria/i,
    /Master Prompt Template Studio/i,
    /Master Visualization Prompt Template/i,
    /Structural Constraint Audit/i,
    /jackshill_qa_gates_v2/i,
    /jacks-hill-builder-return-and-architect-design-brief\.txt/i,
    /ArchitectGuideWorkspace/,
    /architectBrief/,
  ];

  function collectActiveFiles(dir: string, out: string[] = []): string[] {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectActiveFiles(full, out);
      } else if (
        /\.(ts|tsx|js|mjs|css|html|json|txt|md|ps1|bat|svg)$/i.test(entry.name) &&
        !entry.name.endsWith('.test.ts')
      ) {
        out.push(full);
      }
    }
    return out;
  }

  const scanTargets = [
    ...collectActiveFiles(path.join(root, 'src')),
    ...collectActiveFiles(path.join(root, 'server')),
    ...collectActiveFiles(path.join(root, 'public')),
    path.join(root, 'server.ts'),
    path.join(root, 'index.html'),
  ].filter((p) => fs.existsSync(p));

  const hits: string[] = [];
  for (const filePath of scanTargets) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pat of forbiddenTerms) {
      if (pat.test(content)) {
        hits.push(`${path.relative(root, filePath)} matched ${pat}`);
      }
    }
  }
  assert.deepEqual(hits, [], `Forbidden internal/remediation content detected:\n${hits.join('\n')}`);
});

test('Navigation hash routing and ⌘K quick-jump command palette filter accurately', () => {
  assert.deepEqual(parseHashToRoute('#studio'), { portal: 'customer', customerPage: 'builder' });
  assert.deepEqual(parseHashToRoute('#cassettes'), { portal: 'customer', customerPage: 'catalogue' });
  assert.deepEqual(parseHashToRoute('#brief'), { portal: 'customer', customerPage: 'overview' });
  assert.deepEqual(parseHashToRoute('#staff'), { portal: 'staff', customerPage: 'overview' });
  assert.equal(routeToHash({ portal: 'customer', customerPage: 'builder' }), '#studio');
  assert.equal(routeToHash({ portal: 'staff', customerPage: 'overview' }), '#staff');

  const actions = buildCommandPaletteActions(true);
  assert.ok(actions.length >= 17);
  const glMatches = filterCommandActions(actions, 'GL');
  assert.ok(glMatches.some((a) => a.id === 'cassette-GL'));
  const baseMatches = filterCommandActions(actions, '9x6 base');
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

  // Base 9x6 Locked Timber: 4 roof rows (36 RF), exact 938 sq ft, 4x10ft gutter = 40ft covering 37.5ft
  const baseCfg = createInitialConfig('base', 'locked-timber');
  const baseMetrics = computeHouseMetrics(baseCfg);
  assert.equal(computeRoofRows(baseMetrics.depthSpanIn, baseMetrics.lowerHeightIn), 4);
  assert.equal(baseMetrics.roofCassetteCount, 9 * 4);
  assert.equal(baseMetrics.footprintSqFt, Math.round((450 * 300) / 144));
  const baseGutter = baseMetrics.bomItems.find((b) => b.label.includes('gutter'));
  assert.ok(baseGutter?.label.includes('(4×10 ft)'));

  // Square 40x40 8x9 Locked Timber: MUST be 5 roof rows (40 RF), exact 1,250 sq ft
  const sqCfg = createInitialConfig('square-40', 'locked-timber');
  const sqMetrics = computeHouseMetrics(sqCfg);
  assert.equal(computeRoofRows(sqMetrics.depthSpanIn, sqMetrics.lowerHeightIn), 5);
  assert.equal(sqMetrics.roofCassetteCount, 8 * 5);
  assert.equal(sqMetrics.footprintSqFt, Math.round((400 * 450) / 144));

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

test('non-negotiable preset matrix enforces exact names, counts, zero footprint on Module 1×0, and canonical pricing', () => {
  const expected = [
    { id: 'one-piece', name: 'Module 1×0', baysX: 1, baysZ: 0, depthSpanIn: 0, wall: 1, upper: 0, roof: 0, floor: 0, total: 1, sqFt: 0, totalJmd: 24355 },
    { id: 'front', name: 'Veranda 5×0', baysX: 5, baysZ: 0, depthSpanIn: 50, wall: 5, upper: 5, roof: 5, floor: 0, total: 15, sqFt: 87, totalJmd: 407932 },
    { id: 'mini', name: 'Studio 4×3', baysX: 4, baysZ: 3, depthSpanIn: 150, wall: 14, upper: 14, roof: 8, floor: 0, total: 36, sqFt: 208, totalJmd: 828743 },
    { id: 'hall', name: 'Pavilion 6×4', baysX: 6, baysZ: 4, depthSpanIn: 200, wall: 20, upper: 20, roof: 18, floor: 0, total: 58, sqFt: 417, totalJmd: 1306119 },
    { id: 'base', name: 'Residence 9×6', baysX: 9, baysZ: 6, depthSpanIn: 300, wall: 30, upper: 30, roof: 36, floor: 0, total: 96, sqFt: 938, totalJmd: 2125003 },
    { id: 'square-40', name: 'Estate 8×9', baysX: 8, baysZ: 9, depthSpanIn: 450, wall: 34, upper: 34, roof: 40, floor: 0, total: 108, sqFt: 1250, totalJmd: 2425230 },
  ] as const;

  for (const spec of expected) {
    assert.equal(HOUSE_PRESETS[spec.id].name, spec.name, `${spec.id} official unified name`);
    const m = computeHouseMetrics(createInitialConfig(spec.id, 'locked-timber'));
    assert.equal(m.baysX, spec.baysX, `${spec.id} baysX`);
    assert.equal(m.baysZ, spec.baysZ, `${spec.id} baysZ`);
    assert.equal(m.depthSpanIn, spec.depthSpanIn, `${spec.id} depthSpanIn`);
    assert.equal(m.wallBayCount, spec.wall, `${spec.id} wallBayCount`);
    assert.equal(m.upperCassetteCount, spec.upper, `${spec.id} upperCassetteCount`);
    assert.equal(m.roofCassetteCount, spec.roof, `${spec.id} roofCassetteCount`);
    assert.equal(m.floorCassetteCount, spec.floor, `${spec.id} floorCassetteCount`);
    assert.equal(m.totalCassettes, spec.total, `${spec.id} totalCassettes`);
    assert.equal(m.footprintSqFt, spec.sqFt, `${spec.id} footprintSqFt`);
    assert.equal(m.grandTotalJmd, spec.totalJmd, `${spec.id} grandTotalJmd`);
  }
});

test('DXF exports match canonical preset dimensions and resized configs round-trip through share links', () => {
  // One Piece DXF declares standalone 50x90x3.5 in with 0 sq ft footprint
  const oneCfg = createInitialConfig('one-piece', 'locked-timber');
  const oneDxf = generateFloorplanDxf(oneCfg, computeHouseMetrics(oneCfg));
  assert.match(oneDxf, /STANDALONE PANEL \(50 IN W x 90 IN H x 3\.5 IN D/);
  assert.match(oneDxf, /0 SQ FT BUILDING FOOTPRINT/);

  // Hall 6x4 (300x200 in) & 40x40 8x9 (400x450 in) DXF exact coordinates
  const hallCfg = createInitialConfig('hall', 'locked-timber');
  const hallDxf = generateFloorplanDxf(hallCfg, computeHouseMetrics(hallCfg));
  assert.match(hallDxf, /6x4 BAYS \(300x200 IN\)/);

  const sqCfg = createInitialConfig('square-40', 'locked-timber');
  const sqDxf = generateFloorplanDxf(sqCfg, computeHouseMetrics(sqCfg));
  assert.match(sqDxf, /8x9 BAYS \(400x450 IN\)/);

  // Resized Base (10x7) round-trips through shareable URL with exact walls & totals
  const baseCfg = createInitialConfig('base', 'locked-timber');
  const resized = { ...baseCfg, walls: resizeHouseBays(baseCfg.walls, 1, 1) };
  const resizedMetrics = computeHouseMetrics(resized);
  const decoded = decodeConfigFromShareParam(encodeConfigToShareParam(resized));
  assert.ok(decoded);
  assert.equal(decoded.walls.front.length, 10);
  assert.equal(decoded.walls.right.length, 7);
  assert.equal(computeHouseMetrics(decoded).grandTotalJmd, resizedMetrics.grandTotalJmd);
});

test('all 6 canonical presets including Mini (4x3) enable full multi-angle rotation', () => {
  const allPresets: PresetId[] = ['base', 'hall', 'square-40', 'mini', 'front', 'one-piece'];
  for (const presetId of allPresets) {
    assert.equal(isPresetRotationAllowed(presetId), true, `${presetId} should allow rotation`);
    assert.equal(HOUSE_PRESETS[presetId].allowRotation, true);
  }

  // Every cassette module in the 8-piece catalogue has compatible canonical presets
  const codes = Object.keys(PIECE_CATALOGUE) as PieceCode[];
  assert.equal(codes.length, 8);
  for (const code of codes) {
    const compat = getCompatiblePresetsForPiece(code);
    assert.ok(compat.length > 0, `Piece ${code} should list compatible presets`);
    assert.ok(compat.includes('base'), `Piece ${code} should be compatible with Base`);
  }
});




