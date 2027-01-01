import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HOUSE_PRESETS, PresetId } from './cassetteMath';
import {
  BASE_ORBIT_RING_IDS,
  BASE_STREET_VIEW_NODES,
  clampStreetViewZoom,
  findStreetViewNode,
  getNodeClassification,
  getStreetViewTour,
  stepStreetViewNodeId,
} from './streetViewGraph';

test('Base Street View photographic tour has complete multi-angle coverage and every asset exists on disk', () => {
  const root = process.cwd();
  assert.ok(
    BASE_STREET_VIEW_NODES.length >= 12,
    `Expected at least 12 Base viewpoints (including material close-ups), found ${BASE_STREET_VIEW_NODES.length}`,
  );

  const ids = new Set(BASE_STREET_VIEW_NODES.map((n) => n.id));
  assert.equal(ids.size, BASE_STREET_VIEW_NODES.length, 'Every Street View node ID must be unique');

  const categories = new Set(BASE_STREET_VIEW_NODES.map((n) => n.category));
  for (const required of ['exterior', 'diagonal', 'elevated', 'interior', 'dusk', 'detail'] as const) {
    assert.ok(categories.has(required), `Base tour missing required category: ${required}`);
  }

  for (const node of BASE_STREET_VIEW_NODES) {
    const absPath = path.join(root, 'public', node.src);
    assert.ok(fs.existsSync(absPath), `Missing photographic asset on disk: ${node.src}`);
    assert.ok(node.links.length > 0, `Node ${node.id} must link to at least one adjacent viewpoint`);
    assert.ok(
      ['generated-visualization', 'studio-specimen', 'cad-blueprint'].includes(getNodeClassification(node)),
      `Node ${node.id} must declare a valid asset classification`,
    );
    for (const link of node.links) {
      assert.ok(ids.has(link.targetId), `Broken Street View link on ${node.id} -> ${link.targetId}`);
      assert.ok(link.xPct >= 0 && link.xPct <= 100, `Link xPct out of range on ${node.id}`);
      assert.ok(link.yPct >= 0 && link.yPct <= 100, `Link yPct out of range on ${node.id}`);
    }
  }
});

test('all 6 presets return valid interconnected photographic Street View tours with zero missing files', () => {
  const root = process.cwd();
  for (const presetId of Object.keys(HOUSE_PRESETS) as PresetId[]) {
    const tour = getStreetViewTour(presetId, 'SO');
    assert.ok(tour.length >= 5, `Preset ${presetId} should expose at least 5 viewpoints, found ${tour.length}`);
    const ids = new Set(tour.map((n) => n.id));
    for (const node of tour) {
      const absPath = path.join(root, 'public', node.src);
      assert.ok(fs.existsSync(absPath), `Missing asset for ${presetId}/${node.id}: ${node.src}`);
      for (const link of node.links) {
        assert.ok(ids.has(link.targetId), `Broken link in ${presetId}: ${node.id} -> ${link.targetId}`);
      }
    }
  }

  // Strictly forbid unrelated filler images (Site Carry, Mill 01 workbench, Fence Kit, Deck Kit) in ANY model tour
  const forbiddenFillerSrcs = [
    'guide_hillside_two_person_carry',
    'mill_cassette_craft',
    'fence_6bay_flush',
    'dossier_deck_veranda_kit',
  ];
  for (const presetId of Object.keys(HOUSE_PRESETS) as PresetId[]) {
    const tour = getStreetViewTour(presetId, 'SO');
    for (const node of tour) {
      for (const bad of forbiddenFillerSrcs) {
        assert.equal(
          node.src.includes(bad),
          false,
          `Preset ${presetId} node ${node.id} must NOT reuse unrelated filler photo ${bad}`,
        );
      }
    }
  }

  // Verify CAD-locked multi-angle coverage on Veranda 5x0, Studio 4x3, Pavilion 6x4, and Estate 8x9
  const frontIds = new Set(getStreetViewTour('front').map((n) => n.id));
  assert.ok(
    frontIds.has('front-elev') && frontIds.has('front-side-cad') && frontIds.has('front-plan'),
    'Veranda 5x0 must include open linear front visualization, 50" canopy section CAD, and 5x0 plan',
  );
  const miniIds = new Set(getStreetViewTour('mini').map((n) => n.id));
  assert.ok(
    miniIds.has('mini-se') && miniIds.has('mini-dusk') && miniIds.has('mini-rear-cad') && miniIds.has('mini-left-cad'),
    'Studio 4x3 must include SE 45° diagonal, Blue Hour dusk, Rear CAD, and West CAD',
  );
  const hallIds = new Set(getStreetViewTour('hall').map((n) => n.id));
  assert.ok(
    hallIds.has('hall-se') && hallIds.has('hall-rear') && hallIds.has('hall-dusk') && hallIds.has('hall-left-cad'),
    'Pavilion 6x4 must include SE 45° diagonal, Rear 180° CAD, Blue Hour dusk, and West CAD',
  );
  const estateIds = new Set(getStreetViewTour('square-40').map((n) => n.id));
  assert.ok(
    estateIds.has('sq40-rear') && estateIds.has('sq40-dusk') && estateIds.has('sq40-side-cad') && estateIds.has('sq40-left-cad'),
    'Estate 8x9 must include Rear 180° CAD, Blue Hour dusk, East 9-bay CAD, and West 9-bay CAD',
  );
});

test('Mini (4x3) and Base rotate cleanly through their Street View tours and zoom clamps cleanly', () => {
  const miniTour = getStreetViewTour('mini');
  const miniFirst = miniTour[0].id;
  const miniSecond = miniTour[1].id;
  const miniLast = miniTour[miniTour.length - 1].id;
  assert.equal(
    stepStreetViewNodeId(miniTour, miniFirst, 1),
    miniSecond,
    'Mini must rotate forward via stepStreetViewNodeId',
  );
  assert.equal(
    stepStreetViewNodeId(miniTour, miniFirst, -1),
    miniLast,
    'Mini must wrap backward via stepStreetViewNodeId',
  );
  assert.equal(miniTour[0].geometryDisclosure, undefined, 'Mini should have clean product-only copy without disclosure banners');

  const first = BASE_ORBIT_RING_IDS[0];
  const last = BASE_ORBIT_RING_IDS[BASE_ORBIT_RING_IDS.length - 1];
  assert.equal(stepStreetViewNodeId(BASE_STREET_VIEW_NODES, last, 1), first);
  assert.equal(stepStreetViewNodeId(BASE_STREET_VIEW_NODES, first, -1), last);
  assert.equal(findStreetViewNode(BASE_STREET_VIEW_NODES, 'missing').id, first);

  assert.equal(clampStreetViewZoom(0.4), 1);
  assert.equal(clampStreetViewZoom(2.15), 2.15);
  assert.equal(clampStreetViewZoom(5.0), 3.0);
});
