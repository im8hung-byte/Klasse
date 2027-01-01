import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CASSETTE_STUDIO_PHOTOS,
  HOUSE_MEDIA,
  PRESET_EXTERIOR_PHOTOS,
  REALITY_ORBIT_FRAMES,
  REALITY_SPECIAL_VIEWS,
  VERIFIED_SCHEMATICS,
} from './mediaAssets';
import type { PieceCode, PresetId } from './cassetteMath';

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

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');

    if (/\/src\/assets\/images\//.test(text)) {
      legacyRefs.push(path.relative(root, filePath));
    }

    for (const match of text.matchAll(/\/assets\/images\/[A-Za-z0-9._\-/]+\.(jpg|jpeg|png|webp|svg)/g)) {
      const publicPath = path.join(root, 'public', match[0]);
      if (!fs.existsSync(publicPath)) {
        missing.push(`${path.relative(root, filePath)} -> ${match[0]}`);
      }
    }
  }

  assert.deepEqual(legacyRefs, [], `Found forbidden legacy /src/assets/images/ references: ${legacyRefs.join(', ')}`);
  assert.deepEqual(missing, [], `Found missing image assets referenced in source: ${missing.join(', ')}`);
});

test('all 8 cassette codes and all 6 presets have valid registered media assets on disk', () => {
  const root = process.cwd();
  const pieceCodes: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];
  for (const code of pieceCodes) {
    const asset = CASSETTE_STUDIO_PHOTOS[code];
    assert.ok(asset, `Missing studio photo entry for ${code}`);
    assert.ok(fs.existsSync(path.join(root, 'public', asset.src)), `Missing file for ${code}: ${asset.src}`);
  }

  const presetIds: PresetId[] = ['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'];
  for (const pid of presetIds) {
    const photo = PRESET_EXTERIOR_PHOTOS[pid];
    assert.ok(photo, `Missing exterior photo entry for ${pid}`);
    assert.ok(fs.existsSync(path.join(root, 'public', photo.src)), `Missing exterior file for ${pid}: ${photo.src}`);

    const schematics = VERIFIED_SCHEMATICS[pid];
    assert.ok(schematics, `Missing verified schematics for ${pid}`);
    const srcs = [schematics.front.src, schematics.side.src, schematics.plan.src];
    assert.equal(new Set(srcs).size, 3, `Preset ${pid} must expose 3 distinct verified schematic SVGs`);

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

test('HOUSE_MEDIA captions and preset photos match exact model identities with zero stale or mismatched copy', () => {
  assert.match(HOUSE_MEDIA.hallPavilion.caption, /Pavilion 6×4/);
  assert.match(HOUSE_MEDIA.hallPavilion.caption, /58 cassettes/);
  assert.match(HOUSE_MEDIA.square40Pavilion.caption, /Estate 8×9/);
  assert.match(HOUSE_MEDIA.square40Pavilion.caption, /108 cassettes/);
  assert.match(HOUSE_MEDIA.frontPavilion.dimensions, /5 × 0 Bays/);
  assert.equal(/Concept Reference Plate|Non-Rotating/i.test(HOUSE_MEDIA.hallPavilion.caption), false);
  assert.equal(/Concept Reference Plate|Non-Rotating/i.test(HOUSE_MEDIA.square40Pavilion.caption), false);
  assert.equal(/Non-Rotating|Fixed Orientation/i.test(HOUSE_MEDIA.miniVeranda.caption), false);

  // Every one of the 6 presets MUST map to its own distinct exterior/specimen photograph (no reuse of Base for Hall/Estate!)
  const presetSrcs = Object.values(PRESET_EXTERIOR_PHOTOS).map((p) => p.src);
  assert.equal(
    new Set(presetSrcs).size,
    6,
    `All 6 models must have unique verified photographs; found duplicates: ${presetSrcs.join(', ')}`,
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
