import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CASSETTE_STUDIO_PHOTOS,
  getAssetMasterRecord,
  HOUSE_MEDIA,
  IMAGE_MASTER_REGISTRY,
  PRESET_EXTERIOR_PHOTOS,
  REALITY_ORBIT_FRAMES,
  REALITY_SPECIAL_VIEWS,
  VERIFIED_SCHEMATICS,
} from './mediaAssets';
import { HOUSE_PRESETS, type PieceCode, type PresetId } from './cassetteMath';
import { getStreetViewTour } from './streetViewGraph';

const FORBIDDEN_LEGACY_IMAGES = [
  'base_rear_9bay_mtn_true_1798761361965.jpg',
  'base_ne_225_verified.jpg',
  'base_aerial_nw_verified.jpg',
  'streetview_base_front_closeup_1798806919085.jpg',
  'streetview_base_sw_45_1798806917523.jpg',
  'studio_4x3_se_diagonal_verified.jpg',
  'pavilion_6x4_se_diagonal_verified.jpg',
  'pavilion_6x4_rear_verified.jpg',
  'estate_8x9_rear_verified.jpg',
  'preset_front_5bay_true_1798761356604.jpg',
  'veranda_5x0_dusk_verified.jpg',
] as const;

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, out);
    } else if (/\.(ts|tsx|css|html)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

test('every image path referenced across src/, server.ts, and index.html exists on disk in public/', () => {
  const root = process.cwd();
  const files = [
    ...collectSourceFiles(path.join(root, 'src')),
    path.join(root, 'server.ts'),
    path.join(root, 'index.html'),
  ];

  const missing: string[] = [];
  const legacyRefs: string[] = [];
  const forbiddenHits: string[] = [];

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');

    if (/\/src\/assets\/images\//.test(text)) {
      legacyRefs.push(path.relative(root, filePath));
    }

    for (const bad of FORBIDDEN_LEGACY_IMAGES) {
      if (text.includes(bad)) {
        forbiddenHits.push(`${path.relative(root, filePath)} -> ${bad}`);
      }
    }

    for (const match of text.matchAll(/\/assets\/images\/[A-Za-z0-9._\-/]+\.(jpg|jpeg|png|webp|svg)/g)) {
      const publicPath = path.join(root, 'public', match[0]);
      if (!fs.existsSync(publicPath)) {
        missing.push(`${path.relative(root, filePath)} -> ${match[0]}`);
      }
    }
  }

  assert.deepEqual(legacyRefs, [], `Found forbidden legacy /src/assets/images/ references: ${legacyRefs.join(', ')}`);
  assert.deepEqual(forbiddenHits, [], `Found references to deleted mismatched legacy images: ${forbiddenHits.join(', ')}`);
  assert.deepEqual(missing, [], `Found missing image assets referenced in source: ${missing.join(', ')}`);

  for (const bad of FORBIDDEN_LEGACY_IMAGES) {
    assert.equal(
      fs.existsSync(path.join(root, 'public', 'assets', 'images', bad)),
      false,
      `Deleted mismatched legacy image still exists on disk: ${bad}`,
    );
  }
});

test('all 8 cassette codes and all 6 presets have valid registered media assets and complete orthographic CAD schematics on disk', () => {
  const root = process.cwd();
  const pieceCodes: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
  for (const code of pieceCodes) {
    const asset = CASSETTE_STUDIO_PHOTOS[code];
    assert.ok(asset, `Missing studio photo entry for ${code}`);
    assert.ok(fs.existsSync(path.join(root, 'public', asset.src)), `Missing file for ${code}: ${asset.src}`);
  }

  const presetIds: PresetId[] = ['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'];
  const enclosedIds: PresetId[] = ['mini', 'hall', 'base', 'square-40'];

  for (const pid of presetIds) {
    const photo = PRESET_EXTERIOR_PHOTOS[pid];
    assert.ok(photo, `Missing exterior photo entry for ${pid}`);
    assert.ok(fs.existsSync(path.join(root, 'public', photo.src)), `Missing exterior file for ${pid}: ${photo.src}`);

    const schematics = VERIFIED_SCHEMATICS[pid];
    assert.ok(schematics, `Missing verified schematics for ${pid}`);
    const srcs = [
      schematics.front.src,
      schematics.side.src,
      schematics.plan.src,
      ...(schematics.rear ? [schematics.rear.src] : []),
      ...(schematics.left ? [schematics.left.src] : []),
    ];

    if (enclosedIds.includes(pid)) {
      assert.equal(srcs.length, 5, `Enclosed preset ${pid} must expose 5 distinct orthographic CAD SVGs (front, side, rear, left, plan)`);
      assert.equal(new Set(srcs).size, 5, `Enclosed preset ${pid} schematics must all be unique`);
    } else {
      assert.equal(new Set(srcs).size, 3, `Preset ${pid} must expose 3 distinct verified schematic SVGs`);
    }

    for (const src of srcs) {
      const svgPath = path.join(root, 'public', src);
      assert.ok(fs.existsSync(svgPath), `Missing schematic SVG: ${src}`);
      const svgContent = fs.readFileSync(svgPath, 'utf8');
      assert.ok(!svgContent.includes('undefined'), `Schematic ${src} contains undefined`);
      assert.ok(!svgContent.includes('NaN'), `Schematic ${src} contains NaN`);
    }
  }

  for (const entry of Object.values(HOUSE_MEDIA)) {
    assert.ok(fs.existsSync(path.join(root, 'public', entry.src)), `Missing HOUSE_MEDIA asset: ${entry.src}`);
  }
  for (const frame of REALITY_ORBIT_FRAMES) {
    assert.ok(fs.existsSync(path.join(root, 'public', frame.src)), `Missing orbit frame asset: ${frame.src}`);
  }
  for (const view of Object.values(REALITY_SPECIAL_VIEWS)) {
    assert.ok(fs.existsSync(path.join(root, 'public', view.src)), `Missing special view asset: ${view.src}`);
  }
});

test('permanent IMAGE_MASTER_REGISTRY covers 100% of active images on disk and every Street View / media entry', () => {
  const root = process.cwd();
  const publicImagesDir = path.join(root, 'public', 'assets', 'images');

  // 1. Every registry entry exists on disk and carries VERIFIED status + non-empty masterReference
  for (const [key, rec] of Object.entries(IMAGE_MASTER_REGISTRY)) {
    assert.equal(key, rec.src, `Registry key mismatch for ${key}`);
    assert.equal(rec.approvalStatus, 'VERIFIED', `Asset ${key} must have VERIFIED approvalStatus`);
    assert.ok(rec.masterReference.trim().length > 10, `Asset ${key} missing masterReference`);
    assert.ok(fs.existsSync(path.join(root, 'public', rec.src)), `Registry asset missing on disk: ${rec.src}`);
  }

  // 2. Every file in public/assets/images/ is registered in IMAGE_MASTER_REGISTRY
  const unregisteredOnDisk: string[] = [];
  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(jpg|jpeg|png|webp|svg)$/i.test(entry.name)) {
        const relUrl = '/' + path.relative(path.join(root, 'public'), full).replaceAll(path.sep, '/');
        if (!getAssetMasterRecord(relUrl)) {
          unregisteredOnDisk.push(relUrl);
        }
      }
    }
  }
  walk(publicImagesDir);
  assert.deepEqual(
    unregisteredOnDisk,
    [],
    `Found images on disk NOT registered in IMAGE_MASTER_REGISTRY: ${unregisteredOnDisk.join(', ')}`,
  );

  // 3. Every Street View node across all 6 presets resolves to a VERIFIED Master Registry record
  for (const pid of Object.keys(HOUSE_PRESETS) as PresetId[]) {
    for (const node of getStreetViewTour(pid)) {
      const rec = getAssetMasterRecord(node.src);
      assert.ok(rec, `Street View node ${pid}/${node.id} (${node.src}) missing from IMAGE_MASTER_REGISTRY`);
      assert.equal(rec.approvalStatus, 'VERIFIED');
    }
  }
});

test('HOUSE_MEDIA captions and preset photos match exact model identities with zero stale or mismatched copy', () => {
  assert.match(HOUSE_MEDIA.hallPavilion.caption, /Pavilion 6×4/);
  assert.match(HOUSE_MEDIA.hallPavilion.caption, /58 cassettes/);
  assert.match(HOUSE_MEDIA.hallDiagonal.caption, /SO·LV·GL·SO/);
  assert.match(HOUSE_MEDIA.hallRear.caption, /SO · SV · SV · SO · LV · SO/);
  assert.match(HOUSE_MEDIA.square40Pavilion.caption, /Estate 8×9/);
  assert.match(HOUSE_MEDIA.square40Pavilion.caption, /108 cassettes/);
  assert.match(HOUSE_MEDIA.square40Rear.caption, /SO · SO · LV · SV · DR · SV · SO · SO/);
  assert.match(HOUSE_MEDIA.frontPavilion.dimensions, /5 × 0 Bays/);
  assert.equal(/Concept Reference Plate|Non-Rotating/i.test(HOUSE_MEDIA.hallPavilion.caption), false);
  assert.equal(/Concept Reference Plate|Non-Rotating/i.test(HOUSE_MEDIA.square40Pavilion.caption), false);
  assert.equal(/Non-Rotating|Fixed Orientation/i.test(HOUSE_MEDIA.miniVeranda.caption), false);

  // Every one of the 6 presets MUST map to its own distinct exterior/specimen image
  const presetSrcs = Object.values(PRESET_EXTERIOR_PHOTOS).map((p) => p.src);
  assert.equal(
    new Set(presetSrcs).size,
    6,
    `All 6 models must have unique verified images; found duplicates: ${presetSrcs.join(', ')}`,
  );

  // Verify zero stale/false model strings remain across active UI components
  const checkedFiles = [
    'src/components/BooksAndFounderWorkspace.tsx',
    'src/components/MonographHome.tsx',
    'src/components/FactoryWorkspace.tsx',
    'src/components/ProgressionAlbum.tsx',
    'src/components/StaffAuthGate.tsx',
    'src/components/AdminSiteSettingsPanel.tsx',
    'src/lib/projectDossiers.ts',
  ];
  const forbiddenPatterns = [
    /Base \(100 pcs\)/,
    /Mini 20×20/,
    /20×20 Mini/,
    /Mini Pavilion \(20×20\)/,
    /Mini \(20×20\)/,
    /14 wall \+ 12 roof/,
    /3 SO,\s*3 GL,\s*3 LV/,
    /3 SO · 3 GL · 3 LV/,
    /5 × 1 Bays/,
  ];
  for (const rel of checkedFiles) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    for (const pat of forbiddenPatterns) {
      assert.equal(pat.test(src), false, `Forbidden stale copy ${pat} found in ${rel}`);
    }
  }
});

test('asset hygiene: zero orphaned or unreferenced images exist in public/assets/images/ or src/assets/images/', () => {
  const root = process.cwd();
  assert.equal(
    fs.existsSync(path.join(root, 'src', 'assets', 'images')),
    false,
    'Dead src/assets/images/ directory must not exist',
  );

  const referencedPaths = new Set<string>();
  const scanFiles = [
    ...collectSourceFiles(path.join(root, 'src')),
    path.join(root, 'server.ts'),
    path.join(root, 'index.html'),
  ];
  for (const filePath of scanFiles) {
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');
    for (const match of text.matchAll(/\/assets\/images\/[A-Za-z0-9._\-/]+\.(jpg|jpeg|png|webp|svg)/g)) {
      referencedPaths.add(match[0]);
    }
  }

  const publicImagesDir = path.join(root, 'public', 'assets', 'images');
  const orphaned: string[] = [];

  function walkImages(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkImages(full);
      } else if (/\.(jpg|jpeg|png|webp|svg)$/i.test(entry.name)) {
        const relUrl = '/' + path.relative(path.join(root, 'public'), full).replaceAll(path.sep, '/');
        if (!referencedPaths.has(relUrl)) {
          orphaned.push(relUrl);
        }
      }
    }
  }

  walkImages(publicImagesDir);
  assert.deepEqual(
    orphaned,
    [],
    `Found orphaned unreferenced image files in public/assets/images/: ${orphaned.join(', ')}`,
  );
});
