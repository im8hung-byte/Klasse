import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DETACHED_GARAGE_GAP_FT,
  DETACHED_GARAGE_GAP_M,
  DETACHED_GARAGE_WIDTH_M,
  GARAGE_CLEAR_HEIGHT_M,
  buildDetachedSteelPostGarage,
  getDetachedGarageSpec,
} from './garageVehicles3D';

test('detached 2-car steel-post garage spec enforces exact 15-ft separation, 6-inch steel posts, and all 4 parked vehicles', () => {
  const spec = getDetachedGarageSpec();

  assert.equal(spec.detachedGapFt, 15);
  assert.equal(spec.detachedGapFt, DETACHED_GARAGE_GAP_FT);
  assert.ok(Math.abs(spec.detachedGapM - 4.572) < 1e-6, 'Expected 15 ft = 4.572m exact gap');
  assert.equal(spec.clearHeightM, GARAGE_CLEAR_HEIGHT_M);
  assert.ok(Math.abs(spec.steelPostSizeM - 0.1524) < 1e-6, 'Expected 6"x6" HSS steel columns');
  assert.equal(spec.postGridCols, 3);
  assert.equal(spec.postGridRows, 2);
  assert.deepEqual(spec.vehicles, [
    'Ford Police Interceptor Utility (Slick-Top)',
    'BMW G80 M3 Competition',
    'Trail Bike 1 (Red)',
    'Trail Bike 2 (Blue)',
  ]);
});

test('buildDetachedSteelPostGarage positions garage 15 ft left of house with clear untinted sedan glass and disposes cleanly', () => {
  const sharedMats = {
    cedarFrame: new THREE.MeshStandardMaterial({ color: 0xb87333 }),
    cedarPly: new THREE.MeshStandardMaterial({ color: 0xc98a4b }),
    zincRoof: new THREE.MeshStandardMaterial({ color: 0xb5bcc2 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xb0aca2 }),
    gravel: new THREE.MeshStandardMaterial({ color: 0xc6c1b7 }),
    contactShadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }),
    pendantLamp: new THREE.MeshStandardMaterial({ color: 0xffd599 }),
  };

  const houseW = 9 * 1.27;
  const houseD = 7 * 1.27;
  const result = buildDetachedSteelPostGarage(houseW, houseD, sharedMats, false, false);

  const expectedCenterX = -houseW / 2 - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M / 2;
  assert.ok(
    Math.abs(result.garageCenterX - expectedCenterX) < 1e-6,
    'Expected garage right edge to sit strictly 15 ft from house left edge',
  );

  let meshCount = 0;
  let clearGlassCount = 0;
  result.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount += 1;
      const mat = obj.material;
      if (
        mat instanceof THREE.MeshPhysicalMaterial &&
        mat.transparent &&
        mat.opacity <= 0.25 &&
        mat.clearcoat >= 0.9
      ) {
        clearGlassCount += 1;
      }
    }
  });

  assert.ok(meshCount >= 120, `Expected richly detailed detached garage & vehicles, got ${meshCount} meshes`);
  assert.ok(clearGlassCount >= 6, `Expected crystal-clear untinted glass panes on both sedans, got ${clearGlassCount}`);

  result.disposeMaterials();
  for (const m of Object.values(sharedMats)) {
    m.dispose();
  }
});
