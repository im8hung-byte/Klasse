import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUTHORITATIVE_KITS,
  AUTHORITATIVE_MODEL_LIST,
  AUTHORITATIVE_MODELS,
  CANONICAL_MODEL_ORDER,
  CHASSIS_SPEC,
  getAuthoritativeKitPrice,
  getAuthoritativeModelPrice,
} from './modelRegistry';
import { computeHouseMetrics, createInitialConfig, HOUSE_PRESETS } from './cassetteMath';
import { PROJECT_DOSSIERS } from './projectDossiers';

test('AUTHORITATIVE_MODELS enforces 1:1 lockstep across all 6 canonical models, exact counts, dimensions, and pricing', () => {
  assert.equal(AUTHORITATIVE_MODEL_LIST.length, 6);
  assert.deepEqual(
    AUTHORITATIVE_MODEL_LIST.map((m) => m.id),
    [...CANONICAL_MODEL_ORDER],
  );

  const expected = [
    {
      id: 'one-piece',
      name: 'Module 1×0',
      baysX: 1,
      baysZ: 0,
      lower: 1,
      upper: 0,
      roof: 0,
      total: 1,
      sqFt: 0,
      baseExYardJmd: 24355,
      frontSequence: 'SO',
    },
    {
      id: 'front',
      name: 'Veranda 5×0',
      baysX: 5,
      baysZ: 0,
      lower: 5,
      upper: 5,
      roof: 5,
      total: 15,
      sqFt: 87,
      baseExYardJmd: 407932,
      frontSequence: 'SO · GL · DR · GL · LV',
    },
    {
      id: 'mini',
      name: 'Studio 4×3',
      baysX: 4,
      baysZ: 3,
      lower: 14,
      upper: 14,
      roof: 8,
      total: 36,
      sqFt: 208,
      baseExYardJmd: 828743,
      frontSequence: 'GL · DR · GL · LV',
    },
    {
      id: 'hall',
      name: 'Pavilion 6×4',
      baysX: 6,
      baysZ: 4,
      lower: 20,
      upper: 20,
      roof: 18,
      total: 58,
      sqFt: 417,
      baseExYardJmd: 1306119,
      frontSequence: 'GL · GL · DR · GL · LV · SO',
    },
    {
      id: 'base',
      name: 'Residence 9×6',
      baysX: 9,
      baysZ: 6,
      lower: 30,
      upper: 30,
      roof: 36,
      total: 96,
      sqFt: 938,
      baseExYardJmd: 2125003,
      frontSequence: 'SO · SO · SO · GL · DR · GL · LV · LV · LV',
    },
    {
      id: 'square-40',
      name: 'Estate 8×9',
      baysX: 8,
      baysZ: 9,
      lower: 34,
      upper: 34,
      roof: 40,
      total: 108,
      sqFt: 1250,
      baseExYardJmd: 2425230,
      frontSequence: 'SO · LV · SO · DR · GL · GL · LV · SO',
    },
  ] as const;

  const root = process.cwd();

  for (const exp of expected) {
    const model = AUTHORITATIVE_MODELS[exp.id];
    const preset = HOUSE_PRESETS[exp.id];
    const liveMetrics = computeHouseMetrics(createInitialConfig(exp.id, 'locked-timber'));

    assert.equal(model.name, exp.name);
    assert.equal(preset.name, exp.name);
    assert.equal(model.baysX, exp.baysX);
    assert.equal(model.baysZ, exp.baysZ);
    assert.equal(model.counts.lower, exp.lower);
    assert.equal(model.counts.upper, exp.upper);
    assert.equal(model.counts.roof, exp.roof);
    assert.equal(model.counts.total, exp.total);
    assert.equal(model.counts.lower + model.counts.upper + model.counts.floor + model.counts.roof, model.counts.total);
    assert.equal(model.footprintSqFt, exp.sqFt);
    assert.equal(model.frontSequence, exp.frontSequence);
    assert.equal(model.baseExYardJmd, exp.baseExYardJmd);
    assert.equal(getAuthoritativeModelPrice(exp.id), liveMetrics.cassettesAndHardwareSubtotalJmd);
    assert.equal(model.walls.front.length, exp.baysX);

    if (exp.baysZ > 0) {
      assert.equal(model.walls.rear.length, exp.baysX);
      assert.equal(model.walls.left.length, exp.baysZ);
      assert.equal(model.walls.right.length, exp.baysZ);
    } else {
      assert.equal(model.walls.rear.length, 0);
      assert.equal(model.walls.left.length, 0);
      assert.equal(model.walls.right.length, 0);
    }

    assert.ok(fs.existsSync(path.join(root, 'public', model.heroPhoto.src)));
    assert.ok(fs.existsSync(path.join(root, 'public', model.schematics.front.src)));
    assert.ok(fs.existsSync(path.join(root, 'public', model.schematics.side.src)));
    assert.ok(fs.existsSync(path.join(root, 'public', model.schematics.plan.src)));
  }

  assert.equal(CHASSIS_SPEC.bayWidthIn, 50);
  assert.equal(CHASSIS_SPEC.lowerHeightLockedIn, 90);
  assert.equal(CHASSIS_SPEC.lowerHeightLiveIn, 98);
  assert.equal(CHASSIS_SPEC.upperHeightIn, 26);
  assert.equal(CHASSIS_SPEC.depthIn, 3.5);
});

test('AUTHORITATIVE_KITS and PROJECT_DOSSIERS remain strictly synchronized with the registry', () => {
  assert.equal(AUTHORITATIVE_KITS.length, 3);
  const fence = AUTHORITATIVE_KITS.find((k) => k.id === 'fence-6bay')!;
  const deck = AUTHORITATIVE_KITS.find((k) => k.id === 'deck-veranda')!;
  const shell = AUTHORITATIVE_KITS.find((k) => k.id === 'studio-shell')!;

  assert.equal(fence.totalCassettes, 6);
  assert.equal(getAuthoritativeKitPrice(fence), 24355 * 6);
  assert.equal(deck.totalCassettes, 12);
  assert.equal(getAuthoritativeKitPrice(deck), 24355 * 8 + 34800 * 4);
  assert.equal(shell.totalCassettes, 14);

  for (const model of AUTHORITATIVE_MODEL_LIST) {
    const dossier = PROJECT_DOSSIERS.find((d) => d.priceKey === model.id);
    assert.ok(dossier, `Missing dossier for canonical model ${model.id}`);
    assert.equal(dossier.name, model.name);
    assert.equal(dossier.baysX, model.baysX);
    assert.equal(dossier.baysZ, model.baysZ);
    assert.equal(dossier.totalPieces, model.counts.total);
    assert.equal(dossier.specGrid.lowerCassettes, model.counts.lower);
    assert.equal(dossier.specGrid.upperCassettes, model.counts.upper);
    assert.equal(dossier.specGrid.roofOrDeckCassettes, model.counts.roof);
    assert.equal(dossier.specGrid.totalCassettes, model.counts.total);
  }
});
