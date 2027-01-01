/**
 * Procedural 3D architecture & showroom-grade vehicle builders for the DETACHED
 * Jack's Hill wood-built 2-car steel-post garage on crushed limestone gravel,
 * placed strictly 15 feet (4.572m) left of the single-story cassette house:
 *  - Unmarked Gloss Black Ford Police Interceptor Utility (6th Gen Explorer Slick-Top, clear glass)
 *  - Portimao Blue BMW G80 M3 Competition sedan (exposed 2×2 twill carbon roof/aero, clear glass)
 *  - Two off-road dual-sport trail motorcycles (Honda CRF red/white & Yamaha WR blue/white)
 *
 * Every vehicle is constructed from mathematically verified outward-winding lofted
 * double-curved bodywork with TRUE circular wheel-arch cutouts, recessed matte liners,
 * rounded LatheGeometry tires with concave multi-spoke forged rims, flush tumblehome
 * greenhouses whose pillars and glass quads share exact 3D corner coordinates, and
 * full interior seating/dashboard/RHD steering wheel visible through clear auto glass.
 * Every hero prop pivots at bottom-center (y = 0) and tracks all local materials/textures
 * for clean GPU disposal.
 */

import * as THREE from 'three';

export interface GarageWoodMaterials {
  cedarFrame: THREE.MeshStandardMaterial;
  cedarPly: THREE.MeshStandardMaterial;
  zincRoof: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  pendantLamp: THREE.MeshStandardMaterial;
}

export interface GarageAssemblyResult {
  group: THREE.Group;
  garageCenterX: number;
  garageCenterZ: number;
  setLightingMode: (preset: 'morning' | 'midday' | 'golden' | 'dusk') => void;
  disposeMaterials: () => void;
}

export const DETACHED_GARAGE_GAP_FT = 15;
export const DETACHED_GARAGE_GAP_M = 4.572; // Strictly 15 feet between house left edge and garage right edge
export const DETACHED_GARAGE_WIDTH_M = 8.4; // Generous 2-car + 2-trail-bike clear span (~27.5 ft)
export const DETACHED_GARAGE_DEPTH_M = 5.6; // ~18.4 ft deep
export const GARAGE_CLEAR_HEIGHT_M = 2.62; // ~8'-7" clear beneath wood beams

export interface DetachedGarageSpec {
  detachedGapFt: number;
  detachedGapM: number;
  widthM: number;
  depthM: number;
  clearHeightM: number;
  steelPostSizeM: number;
  postGridCols: number;
  postGridRows: number;
  vehicles: readonly [
    'Ford Police Interceptor Utility (Slick-Top)',
    'BMW G80 M3 Competition',
    'Trail Bike 1 (Red)',
    'Trail Bike 2 (Blue)',
  ];
}

export function getDetachedGarageSpec(): DetachedGarageSpec {
  return {
    detachedGapFt: DETACHED_GARAGE_GAP_FT,
    detachedGapM: DETACHED_GARAGE_GAP_M,
    widthM: DETACHED_GARAGE_WIDTH_M,
    depthM: DETACHED_GARAGE_DEPTH_M,
    clearHeightM: GARAGE_CLEAR_HEIGHT_M,
    steelPostSizeM: 0.1524, // 6" x 6" HSS structural steel column
    postGridCols: 3,
    postGridRows: 2,
    vehicles: [
      'Ford Police Interceptor Utility (Slick-Top)',
      'BMW G80 M3 Competition',
      'Trail Bike 1 (Red)',
      'Trail Bike 2 (Blue)',
    ],
  };
}

export interface DetachedGarageLayout {
  gapM: number;
  widthM: number;
  depthM: number;
  clearHeightM: number;
  steelPostSizeM: number;
  centerX: number;
  centerZ: number;
  padW: number;
  padD: number;
  padCenterZ: number;
  colPositions: [number, number, number];
  rowPositions: [number, number];
  footingSizeM: number;
  steppingStoneXs: number[];
  steppingStoneZ: number;
}

/** Single geometric source of truth for the detached 15-ft 2-car steel-post garage footprint & footings. */
export function getDetachedGarageLayout(
  houseWidthM: number,
  houseDepthM: number,
): DetachedGarageLayout {
  const gw = DETACHED_GARAGE_WIDTH_M;
  const gd = DETACHED_GARAGE_DEPTH_M;
  const houseLeftEdgeX = -houseWidthM / 2;
  const garageRightEdgeX = houseLeftEdgeX - DETACHED_GARAGE_GAP_M;
  const centerX = garageRightEdgeX - gw / 2;
  const centerZ = Math.max(0.15, (houseDepthM - gd) * 0.1);
  const insetX = 0.28;
  const spanX = gw - insetX * 2;
  const steppingStoneXs: number[] = [];
  for (let i = 0; i < 5; i++) {
    steppingStoneXs.push(garageRightEdgeX + ((i + 0.5) / 5) * DETACHED_GARAGE_GAP_M);
  }
  return {
    gapM: DETACHED_GARAGE_GAP_M,
    widthM: gw,
    depthM: gd,
    clearHeightM: GARAGE_CLEAR_HEIGHT_M,
    steelPostSizeM: 0.1524,
    centerX,
    centerZ,
    padW: gw + 0.65,
    padD: gd + 5.8,
    padCenterZ: 2.65,
    colPositions: [-spanX / 2, -gw * 0.11, spanX / 2],
    rowPositions: [-gd / 2 + 0.28, gd / 2 - 0.28],
    footingSizeM: 0.42,
    steppingStoneXs,
    steppingStoneZ: centerZ + gd * 0.22,
  };
}

/**
 * Builds the detached simple wood-built 2-car steel-post garage strictly 15 ft
 * (4.572m) left of the single-story modular cassette house, sitting on its own
 * crushed limestone gravel base across a lush green lawn gap with stepping stones.
 */
export function buildDetachedSteelPostGarage(
  houseWidthM: number,
  houseDepthM: number,
  sharedMats: GarageWoodMaterials,
  cast: boolean,
  recv: boolean,
): GarageAssemblyResult {
  const root = new THREE.Group();
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    localMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    localTextures.push(t);
    return t;
  };

  const spec = getDetachedGarageSpec();
  const layout = getDetachedGarageLayout(houseWidthM, houseDepthM);
  const gw = layout.widthM;
  const gd = layout.depthM;
  const clearH = layout.clearHeightM;
  const garageCenterX = layout.centerX;
  const garageCenterZ = layout.centerZ;

  // Subtle concrete stepping stones kept recessed below lawn turf in live view (shown in Site & Foundation)
  for (const sx of layout.steppingStoneXs) {
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.015, 0.62),
      sharedMats.concrete,
    );
    stone.position.set(sx, -0.095, layout.steppingStoneZ);
    stone.receiveShadow = recv;
    root.add(stone);
  }

  const garageGroup = new THREE.Group();
  garageGroup.position.set(garageCenterX, 0, garageCenterZ);
  root.add(garageGroup);

  const steelPostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262b2f,
      roughness: 0.42,
      metalness: 0.74,
      envMapIntensity: 0.9,
    }),
  );

  // 1. Crushed Limestone Gravel Driveway Pad + Raised Pale Concrete Kerb Edging (hero photo 1:1)
  const padW = layout.padW;
  const padD = layout.padD;
  const driveGravelMat = track(sharedMats.gravel.clone());
  driveGravelMat.color.setHex(0xe8e0d2);
  driveGravelMat.normalScale = new THREE.Vector2(2.1, 2.1);
  if (driveGravelMat.map) {
    const driveMap = trackTex(driveGravelMat.map.clone());
    driveMap.repeat.set(Math.max(2, padW / 2.1), Math.max(2, padD / 2.1));
    driveMap.needsUpdate = true;
    driveGravelMat.map = driveMap;
  }
  if (driveGravelMat.normalMap) {
    const driveNormal = trackTex(driveGravelMat.normalMap.clone());
    driveNormal.repeat.set(Math.max(2, padW / 2.1), Math.max(2, padD / 2.1));
    driveNormal.needsUpdate = true;
    driveGravelMat.normalMap = driveNormal;
  }
  const gravelPad = new THREE.Mesh(
    new THREE.BoxGeometry(padW, 0.045, padD),
    driveGravelMat,
  );
  gravelPad.position.set(0, 0.005, layout.padCenterZ);
  gravelPad.receiveShadow = recv;
  garageGroup.add(gravelPad);

  // Soft carport overhead shade tint on the gravel directly beneath the roof canopy
  const canopyShade = new THREE.Mesh(
    new THREE.PlaneGeometry(gw + 0.5, gd + 0.5),
    sharedMats.contactShadow,
  );
  canopyShade.rotation.x = -Math.PI / 2;
  canopyShade.position.set(0, 0.032, 0.08);
  garageGroup.add(canopyShade);

  // Slim flush pale architectural concrete kerb strips framing the limestone driveway (hero photo 1:1)
  const curbH = 0.062;
  const curbT = 0.095;
  const rearCurb = new THREE.Mesh(
    new THREE.BoxGeometry(padW + curbT * 2, curbH, curbT),
    sharedMats.concrete,
  );
  rearCurb.position.set(0, curbH / 2 - 0.015, layout.padCenterZ - padD / 2 - curbT * 0.2);
  rearCurb.castShadow = cast;
  rearCurb.receiveShadow = recv;
  garageGroup.add(rearCurb);

  for (const sx of [-padW / 2 - curbT * 0.2, padW / 2 + curbT * 0.2]) {
    const sideCurb = new THREE.Mesh(
      new THREE.BoxGeometry(curbT, curbH, padD),
      sharedMats.concrete,
    );
    sideCurb.position.set(sx, curbH / 2 - 0.015, layout.padCenterZ);
    sideCurb.castShadow = cast;
    sideCurb.receiveShadow = recv;
    garageGroup.add(sideCurb);
  }

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(padW + curbT * 2 + 0.08, 0.03, 0.28),
    sharedMats.concrete,
  );
  apron.position.set(0, 0.002, layout.padCenterZ + padD / 2 + 0.1);
  apron.receiveShadow = recv;
  garageGroup.add(apron);

  // 2. Dark Charcoal 6"x6" Steel Posts on Concrete Pad Footings
  const colPositions: number[] = layout.colPositions;
  const [rowZRear, rowZFront] = layout.rowPositions;
  const rowPositions: number[] = layout.rowPositions;

  const frontBeamY = clearH + 0.42; // ~3.04m front eave underside
  const rearBeamY = clearH; // ~2.62m rear eave underside

  for (const px of colPositions) {
    for (const pz of rowPositions) {
      const isFront = pz > 0;
      const topY = isFront ? frontBeamY : rearBeamY;

      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(layout.footingSizeM, 0.22, layout.footingSizeM),
        sharedMats.concrete,
      );
      footing.position.set(px, 0.1, pz);
      footing.castShadow = cast;
      footing.receiveShadow = recv;
      garageGroup.add(footing);

      const basePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.024, 0.26),
        steelPostMat,
      );
      basePlate.position.set(px, 0.22, pz);
      garageGroup.add(basePlate);

      const postH = topY - 0.22;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(spec.steelPostSizeM, postH, spec.steelPostSizeM),
        steelPostMat,
      );
      post.position.set(px, 0.22 + postH / 2, pz);
      post.castShadow = cast;
      post.receiveShadow = recv;
      garageGroup.add(post);

      const saddle = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.055, 0.24),
        steelPostMat,
      );
      saddle.position.set(px, topY - 0.01, pz);
      garageGroup.add(saddle);

      const braceDir = px < 0 ? 1 : -1;
      const kneeBrace = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.44, 0.055),
        steelPostMat,
      );
      kneeBrace.position.set(px + braceDir * 0.19, topY - 0.17, pz);
      kneeBrace.rotation.z = braceDir * (Math.PI / 4);
      kneeBrace.castShadow = cast;
      garageGroup.add(kneeBrace);
    }
  }

  // 3. Wood-Built Structural Roof Frame: Deep Oiled-Cedar Girders, Exposed 2×6 Rafters & Corrugated Zinc Roof
  const girderH = 0.30;
  const girderW = 0.18;
  for (const [pz, topY] of [
    [rowZRear, rearBeamY],
    [rowZFront, frontBeamY],
  ] as const) {
    const girder = new THREE.Mesh(
      new THREE.BoxGeometry(gw + 0.56, girderH, girderW),
      sharedMats.cedarFrame,
    );
    girder.position.set(0, topY + girderH / 2, pz);
    girder.castShadow = cast;
    girder.receiveShadow = recv;
    garageGroup.add(girder);
  }

  const roofOverhangFront = 0.52;
  const roofOverhangRear = 0.44;
  const roofOverhangSide = 0.42;
  const roofRunZ = rowZFront - rowZRear;
  const roofRiseY = frontBeamY - rearBeamY;
  const slopeAngle = Math.atan2(roofRiseY, roofRunZ);
  const roofTotalZ = gd + roofOverhangFront + roofOverhangRear;
  const roofSlopeLen = roofTotalZ / Math.cos(slopeAngle);
  const roofCenterZ = (roofOverhangFront - roofOverhangRear) / 2;
  const midBeamTopY = (frontBeamY + rearBeamY) / 2 + girderH;

  const roofPitchGroup = new THREE.Group();
  roofPitchGroup.position.set(0, midBeamTopY + 0.09, roofCenterZ);
  roofPitchGroup.rotation.x = -slopeAngle;
  garageGroup.add(roofPitchGroup);

  const rafterCount = 13;
  const rafterSpanX = gw + roofOverhangSide * 1.4;
  for (let i = 0; i < rafterCount; i++) {
    const rx = -rafterSpanX / 2 + (i / (rafterCount - 1)) * rafterSpanX;
    const rafter = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.16, roofSlopeLen - 0.06),
      sharedMats.cedarFrame,
    );
    rafter.position.set(rx, 0, 0);
    rafter.castShadow = cast;
    rafter.receiveShadow = recv;
    roofPitchGroup.add(rafter);
  }

  for (let p = 0; p < 5; p++) {
    const pz = -roofSlopeLen * 0.44 + (p / 4) * (roofSlopeLen * 0.88);
    const purlin = new THREE.Mesh(
      new THREE.BoxGeometry(gw + roofOverhangSide * 2 - 0.08, 0.05, 0.065),
      sharedMats.cedarFrame,
    );
    purlin.position.set(0, 0.105, pz);
    roofPitchGroup.add(purlin);
  }

  const zincSheet = new THREE.Mesh(
    new THREE.BoxGeometry(gw + roofOverhangSide * 2, 0.036, roofSlopeLen),
    sharedMats.zincRoof,
  );
  zincSheet.position.set(0, 0.145, 0);
  zincSheet.castShadow = cast;
  zincSheet.receiveShadow = recv;
  roofPitchGroup.add(zincSheet);

  const frontFascia = new THREE.Mesh(
    new THREE.BoxGeometry(gw + roofOverhangSide * 2 + 0.04, 0.055, 0.035),
    sharedMats.zincRoof,
  );
  frontFascia.position.set(0, 0.125, roofSlopeLen / 2 + 0.012);
  roofPitchGroup.add(frontFascia);

  const rearFascia = new THREE.Mesh(
    new THREE.BoxGeometry(gw + roofOverhangSide * 2 + 0.04, 0.055, 0.035),
    sharedMats.zincRoof,
  );
  rearFascia.position.set(0, 0.125, -roofSlopeLen / 2 - 0.012);
  roofPitchGroup.add(rearFascia);

  for (const lx of [-gw * 0.28, gw * 0.06, gw * 0.34]) {
    const puck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12),
      sharedMats.pendantLamp,
    );
    puck.position.set(lx, frontBeamY - 0.01, rowZFront - 0.12);
    garageGroup.add(puck);
  }

  // 4. Showroom-Grade Vehicles Parked on the Crushed Limestone Gravel Pad (y = 0.028 top)
  const autoMats = createAutomotiveMaterialBank(track, trackTex);
  const padTopY = 0.028;

  // Bay 1 (Left, Ford Interceptor Utility Slick-Top centered under left bay)
  const interceptor = buildFordInterceptorSlickTop(autoMats, sharedMats.contactShadow, cast, recv);
  interceptor.position.set(-2.35, padTopY, 0.25);
  interceptor.rotation.y = 0.04;
  garageGroup.add(interceptor);

  // Bay 2 (Center-Right, Portimao Blue BMW G80 M3 Competition centered right beside Interceptor)
  const g80M3 = buildBmwG80M3Competition(autoMats, sharedMats.contactShadow, cast, recv);
  g80M3.position.set(1.25, padTopY, 0.22);
  g80M3.rotation.y = -0.02;
  garageGroup.add(g80M3);

  // Trail Bikes tucked tightly side-by-side just right of the garage's right steel post (hero photo 1:1!)
  const bike1 = buildTrailBike(autoMats.bikeRedPaint, autoMats, sharedMats.contactShadow, cast, recv);
  bike1.position.set(4.56, 0.0, 1.32);
  bike1.rotation.y = 0.22;
  garageGroup.add(bike1);

  const bike2 = buildTrailBike(autoMats.bikeBluePaint, autoMats, sharedMats.contactShadow, cast, recv);
  bike2.position.set(5.26, 0.0, 1.18);
  bike2.rotation.y = 0.14;
  garageGroup.add(bike2);

  // Warm 2700K soffit bounce light under the cedar rafters (subtle day glow, dramatic dusk hero match)
  const carportBounce = new THREE.PointLight(0xffb562, 0.25, 16, 1.4);
  carportBounce.position.set(-0.6, frontBeamY - 0.18, 0.3);
  garageGroup.add(carportBounce);

  const setLightingMode = (preset: 'morning' | 'midday' | 'golden' | 'dusk') => {
    if (preset === 'dusk') {
      autoMats.headlightLed.emissiveIntensity = 3.6;
      autoMats.taillightRed.emissiveIntensity = 2.8;
      carportBounce.intensity = 6.2;
    } else if (preset === 'golden') {
      autoMats.headlightLed.emissiveIntensity = 1.8;
      autoMats.taillightRed.emissiveIntensity = 1.35;
      carportBounce.intensity = 1.9;
    } else {
      autoMats.headlightLed.emissiveIntensity = 0.72;
      autoMats.taillightRed.emissiveIntensity = 0.5;
      carportBounce.intensity = 0.15;
    }
  };

  return {
    group: root,
    garageCenterX,
    garageCenterZ,
    setLightingMode,
    disposeMaterials: () => {
      for (const m of localMaterials) m.dispose();
      for (const t of localTextures) t.dispose();
    },
  };
}

interface AutoMaterialBank {
  interceptorBlack: THREE.MeshPhysicalMaterial;
  m3Blue: THREE.MeshPhysicalMaterial;
  carbonRoof: THREE.MeshPhysicalMaterial;
  clearAutoGlass: THREE.MeshPhysicalMaterial;
  glassFrit: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  wellLiner: THREE.MeshStandardMaterial;
  silverAlloy: THREE.MeshStandardMaterial;
  blackForgedAlloy: THREE.MeshStandardMaterial;
  glossBlackTrim: THREE.MeshStandardMaterial;
  matteBlackTrim: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  fordOvalBlue: THREE.MeshStandardMaterial;
  tanLeather: THREE.MeshStandardMaterial;
  darkCloth: THREE.MeshStandardMaterial;
  darkDash: THREE.MeshStandardMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  headlightHousing: THREE.MeshStandardMaterial;
  taillightRed: THREE.MeshStandardMaterial;
  amberSignal: THREE.MeshStandardMaterial;
  brakeCaliperRed: THREE.MeshStandardMaterial;
  rotorSteel: THREE.MeshStandardMaterial;
  bikeRedPaint: THREE.MeshPhysicalMaterial;
  bikeBluePaint: THREE.MeshPhysicalMaterial;
  bikeWhitePlastic: THREE.MeshStandardMaterial;
  forkGold: THREE.MeshStandardMaterial;
  exhaustMetal: THREE.MeshStandardMaterial;
}

/**
 * Procedural 2×2 twill weave carbon-fiber PBR textures for the BMW G80 M3 roof,
 * splitter, mirror caps, trunk lip spoiler, and rear diffuser.
 */
function createCarbonFiberPbrTextures(
  trackTex: <T extends THREE.Texture>(t: T) => T,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const cell = 16;

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return null;

  cCtx.fillStyle = '#14161a';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, size);

  const count = size / cell;
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const phase = (col + row) % 4;
      const isWarp = phase === 0 || phase === 1;
      const x = col * cell;
      const y = row * cell;
      const grad = isWarp
        ? cCtx.createLinearGradient(x, y, x + cell, y)
        : cCtx.createLinearGradient(x, y, x, y + cell);
      if (isWarp) {
        grad.addColorStop(0, '#181b20');
        grad.addColorStop(0.5, '#353a42');
        grad.addColorStop(1, '#15181d');
      } else {
        grad.addColorStop(0, '#101216');
        grad.addColorStop(0.5, '#252930');
        grad.addColorStop(1, '#0e1014');
      }
      cCtx.fillStyle = grad;
      cCtx.fillRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2);
      bCtx.fillStyle = isWarp ? '#d2d2d2' : '#787878';
      bCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      rCtx.fillStyle = isWarp ? '#3c3c3c' : '#6e6e6e';
      rCtx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = trackTex(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(colorCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}

function createAutomotiveMaterialBank(
  track: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T,
): AutoMaterialBank {
  const carbonMaps = createCarbonFiberPbrTextures(trackTex);

  return {
    interceptorBlack: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x030406, // Deep obsidian jet black Ford Interceptor matching hero photo
        metalness: 0.26,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.025,
        envMapIntensity: 0.52,
      }),
    ),
    m3Blue: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0a2e85, // Deep saturated metallic Portimao Blue G80 M3 matching hero photo
        metalness: 0.78,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.028,
        envMapIntensity: 1.05,
      }),
    ),
    carbonRoof: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e2228, // Dark exposed 2×2 twill carbon fiber under gloss clearcoat
        map: carbonMaps?.map ?? null,
        bumpMap: carbonMaps?.bumpMap ?? null,
        bumpScale: 0.008,
        roughnessMap: carbonMaps?.roughnessMap ?? null,
        metalness: 0.34,
        roughness: 0.28,
        clearcoat: 0.9,
        clearcoatRoughness: 0.06,
        envMapIntensity: 0.56,
      }),
    ),
    // Crystal-clear untinted laminated auto glass (opacity <= 0.25, clearcoat >= 0.9)
    clearAutoGlass: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x080f18,
        roughness: 0.03,
        metalness: 0.14,
        transparent: true,
        opacity: 0.25,
        ior: 1.52,
        reflectivity: 0.82,
        clearcoat: 0.98,
        clearcoatRoughness: 0.025,
        envMapIntensity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
    glassFrit: track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0d10,
        roughness: 0.35,
        metalness: 0.25,
        side: THREE.DoubleSide,
      }),
    ),
    tireRubber: track(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c1f,
        roughness: 0.92,
        metalness: 0.02,
      }),
    ),
    wellLiner: track(
      new THREE.MeshStandardMaterial({
        color: 0x101215,
        roughness: 0.95,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    ),
    silverAlloy: track(
      new THREE.MeshStandardMaterial({
        color: 0xcbd1d8,
        roughness: 0.24,
        metalness: 0.86,
        envMapIntensity: 1.0,
      }),
    ),
    blackForgedAlloy: track(
      new THREE.MeshStandardMaterial({
        color: 0x1c1f24,
        roughness: 0.32,
        metalness: 0.74,
        envMapIntensity: 0.75,
      }),
    ),
    glossBlackTrim: track(
      new THREE.MeshStandardMaterial({
        color: 0x111317,
        roughness: 0.22,
        metalness: 0.38,
        envMapIntensity: 0.42,
      }),
    ),
    matteBlackTrim: track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1d21,
        roughness: 0.82,
        metalness: 0.08,
      }),
    ),
    chrome: track(
      new THREE.MeshStandardMaterial({
        color: 0xdce2e8,
        roughness: 0.16,
        metalness: 0.92,
        envMapIntensity: 1.05,
      }),
    ),
    fordOvalBlue: track(
      new THREE.MeshStandardMaterial({
        color: 0x0a397e,
        roughness: 0.24,
        metalness: 0.35,
      }),
    ),
    tanLeather: track(
      new THREE.MeshStandardMaterial({
        color: 0xb8642b, // Rich Kyalami Orange / Cognac M bucket seats
        roughness: 0.66,
        metalness: 0.02,
      }),
    ),
    darkCloth: track(
      new THREE.MeshStandardMaterial({
        color: 0x353a42, // Heavy-duty Police Interceptor pursuit seats
        roughness: 0.82,
        metalness: 0.03,
      }),
    ),
    darkDash: track(
      new THREE.MeshStandardMaterial({
        color: 0x17191d,
        roughness: 0.78,
        metalness: 0.06,
      }),
    ),
    headlightLed: track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xeef6ff,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        metalness: 0.15,
      }),
    ),
    headlightHousing: track(
      new THREE.MeshStandardMaterial({
        color: 0x12151a,
        roughness: 0.2,
        metalness: 0.6,
      }),
    ),
    taillightRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xc4161e,
        emissive: 0x990e14,
        emissiveIntensity: 0.5,
        roughness: 0.18,
        metalness: 0.15,
      }),
    ),
    amberSignal: track(
      new THREE.MeshStandardMaterial({
        color: 0xd97d1c,
        emissive: 0xb85e0a,
        emissiveIntensity: 0.25,
        roughness: 0.24,
        metalness: 0.1,
      }),
    ),
    brakeCaliperRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xc41d1d,
        roughness: 0.34,
        metalness: 0.38,
      }),
    ),
    rotorSteel: track(
      new THREE.MeshStandardMaterial({
        color: 0x9ca3ab,
        roughness: 0.32,
        metalness: 0.85,
      }),
    ),
    bikeRedPaint: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xc41c1c,
        roughness: 0.24,
        metalness: 0.16,
        clearcoat: 0.8,
        envMapIntensity: 0.6,
      }),
    ),
    bikeBluePaint: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x144bc4,
        roughness: 0.24,
        metalness: 0.2,
        clearcoat: 0.8,
        envMapIntensity: 0.6,
      }),
    ),
    bikeWhitePlastic: track(
      new THREE.MeshStandardMaterial({
        color: 0xedeff2,
        roughness: 0.36,
        metalness: 0.04,
      }),
    ),
    forkGold: track(
      new THREE.MeshStandardMaterial({
        color: 0xc79f44,
        roughness: 0.24,
        metalness: 0.84,
      }),
    ),
    exhaustMetal: track(
      new THREE.MeshStandardMaterial({
        color: 0xb7bdc4,
        roughness: 0.28,
        metalness: 0.88,
      }),
    ),
  };
}

/* ============================================================================
 *  MATHEMATICAL LOFT & STRUCTURAL GEOMETRY HELPERS (Outward-Verified Normals)
 * ========================================================================== */

interface BodyStation {
  z: number;
  halfWBot: number;
  halfWMid: number;
  halfWShoulder: number;
  halfWTop: number;
  yBot: number;
  yMid: number;
  yShoulder: number;
  yTopEdge: number;
  yCenter: number;
}

/**
 * Generates a watertight, outward-winding lofted automotive coachwork BufferGeometry
 * from rear (-Z) to front (+Z). Each cross-section wraps bottom-center -> right side
 * -> hood/deck center -> left side -> bottom-center. Triangles are ordered for strictly
 * outward normals (`tU × tZ` on sides, `+Z` front cap, `-Z` rear cap).
 */
function buildLoftedBody(stations: BodyStation[]): THREE.BufferGeometry {
  const sampleRing = (s: BodyStation): [number, number, number][] => {
    const z = s.z;
    const crownMid = (s.yTopEdge + s.yCenter) * 0.5 + 0.014;
    const rightSide: [number, number, number][] = [
      [0, s.yBot, z],
      [s.halfWBot * 0.62, s.yBot, z],
      [s.halfWBot, s.yBot + 0.02, z],
      [s.halfWMid, s.yMid, z],
      [s.halfWShoulder, s.yShoulder, z],
      [s.halfWTop, s.yTopEdge, z],
      [s.halfWTop * 0.52, crownMid, z],
      [0, s.yCenter, z],
    ];
    // Mirror left side (skipping top-center and bottom-center duplicates)
    const leftSide: [number, number, number][] = [];
    for (let k = rightSide.length - 2; k >= 1; k--) {
      leftSide.push([-rightSide[k][0], rightSide[k][1], z]);
    }
    return [...rightSide, ...leftSide];
  };

  const rings = stations.map(sampleRing);
  const ringLen = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const ring of rings) {
    for (const p of ring) {
      positions.push(p[0], p[1], p[2]);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    const rowA = i * ringLen;
    const rowB = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      const a = rowA + j;
      const b = rowA + jn;
      const c = rowB + j;
      const d = rowB + jn;
      // Verified outward winding: (b - a) × (c - a) = tU × tZ = outward
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Rear cap (-Z normal)
  const rearCenterIdx = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.yBot + s0.yCenter) * 0.5, s0.z - 0.03);
  for (let j = 0; j < ringLen; j++) {
    const jn = (j + 1) % ringLen;
    indices.push(rearCenterIdx, jn, j);
  }

  // Front cap (+Z normal)
  const lastRow = (rings.length - 1) * ringLen;
  const frontCenterIdx = positions.length / 3;
  const sLast = stations[stations.length - 1];
  positions.push(0, (sLast.yBot + sLast.yCenter) * 0.5, sLast.z + 0.03);
  for (let j = 0; j < ringLen; j++) {
    const jn = (j + 1) % ringLen;
    indices.push(frontCenterIdx, lastRow + j, lastRow + jn);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Computes wheel-arch cutout lift height at a given station z. */
function computeArchLift(
  z: number,
  frontAxleZ: number,
  rearAxleZ: number,
  archR: number,
  wheelCenterY: number,
  baseSillY: number,
): number {
  let y = baseSillY;
  for (const axleZ of [rearAxleZ, frontAxleZ]) {
    const dz = z - axleZ;
    if (Math.abs(dz) < archR) {
      const h = wheelCenterY + Math.sqrt(Math.max(0, archR * archR - dz * dz));
      if (h > y) y = h;
    }
  }
  return y;
}

/** Generates sorted longitudinal Z samples with tight cosine density around both wheel arches. */
function generateVehicleZStations(
  rearZ: number,
  frontZ: number,
  rearAxleZ: number,
  frontAxleZ: number,
  archR: number,
  extras: number[] = [],
): number[] {
  const zs: number[] = [rearZ, frontZ, ...extras];
  for (const axleZ of [rearAxleZ, frontAxleZ]) {
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI;
      zs.push(axleZ - Math.cos(theta) * archR);
    }
  }
  zs.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const z of zs) {
    if (deduped.length === 0 || Math.abs(z - deduped[deduped.length - 1]) > 0.015) {
      deduped.push(z);
    }
  }
  return deduped;
}

/** Builds a flush oriented rectangular beam connecting exact 3D points p0 → p1. */
function buildBeamBetween(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  thicknessX: number,
  thicknessZ: number,
  mat: THREE.Material,
  cast = false,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(thicknessX, len, thicknessZ),
    mat,
  );
  mesh.position.copy(p0).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = cast;
  return mesh;
}

/** Builds a planar quad matching 4 exact 3D corners (zero overhang spikes on side glass). */
function buildQuadFromCorners(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        p0.x, p0.y, p0.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z,
        p3.x, p3.y, p3.z,
      ],
      3,
    ),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Builds a smoothly bowed windshield or rear glass pane spanning exact corner rails. */
function buildCurvedGlassRibbon(
  botLeft: THREE.Vector3,
  botRight: THREE.Vector3,
  topLeft: THREE.Vector3,
  topRight: THREE.Vector3,
  bowZ: number,
  mat: THREE.Material,
  segs = 6,
): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const crown = Math.sin(t * Math.PI) * bowZ;
    const b = new THREE.Vector3().lerpVectors(botLeft, botRight, t);
    const tp = new THREE.Vector3().lerpVectors(topLeft, topRight, t);
    b.z += crown;
    tp.z += crown * 0.85;
    positions.push(b.x, b.y, b.z, tp.x, tp.y, tp.z);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1);
    indices.push(a + 2, a + 3, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Builds a recessed dark matte wheel-well liner shell + outer fender arch trim lip. */
function buildWheelArchLiner(
  xOuter: number,
  wheelY: number,
  axleZ: number,
  archR: number,
  depthX: number,
  isRightSide: boolean,
  linerMat: THREE.Material,
  lipMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const sign = isRightSide ? 1 : -1;

  // Half-cylinder dark inner arch tunnel
  const archGeo = new THREE.CylinderGeometry(
    archR - 0.008,
    archR - 0.008,
    depthX,
    18,
    1,
    true,
    0,
    Math.PI,
  );
  archGeo.rotateZ(Math.PI / 2);
  archGeo.rotateX(-Math.PI / 2);
  const archMesh = new THREE.Mesh(archGeo, linerMat);
  archMesh.position.set(xOuter - sign * (depthX * 0.5), wheelY, axleZ);
  g.add(archMesh);

  // Dark inner back wall closing the wheel well so you never see daylight through the car
  const backWall = new THREE.Mesh(
    new THREE.CircleGeometry(archR, 18, 0, Math.PI),
    linerMat,
  );
  backWall.rotation.y = isRightSide ? Math.PI / 2 : -Math.PI / 2;
  backWall.position.set(xOuter - sign * depthX, wheelY, axleZ);
  g.add(backWall);

  // Clean outer arch trim lip hugging the body cutout
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(archR, 0.022, 8, 22, Math.PI),
    lipMat,
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.set(xOuter, wheelY, axleZ);
  g.add(lip);

  return g;
}

/**
 * Builds a realistic rounded-sidewall tire via LatheGeometry, concave dark inner barrel,
 * brushed metallic brake rotor, brake caliper, and multi-spoke forged or steel pursuit wheel.
 */
function buildAutoWheel(
  radius: number,
  width: number,
  rimMat: THREE.Material,
  mats: AutoMaterialBank,
  cast: boolean,
  style: 'm3-forged' | 'pursuit-steel',
): THREE.Group {
  const wheel = new THREE.Group();
  const hw = width * 0.5;
  const rimR = radius * 0.67;

  // Rounded realistic tire profile revolved around Y, then rotated onto X axle
  const tirePts = [
    new THREE.Vector2(rimR - 0.01, -hw * 0.86),
    new THREE.Vector2(rimR + 0.025, -hw * 0.96),
    new THREE.Vector2(radius - 0.035, -hw),
    new THREE.Vector2(radius - 0.008, -hw * 0.84),
    new THREE.Vector2(radius, -hw * 0.64),
    new THREE.Vector2(radius, hw * 0.64),
    new THREE.Vector2(radius - 0.008, hw * 0.84),
    new THREE.Vector2(radius - 0.035, hw),
    new THREE.Vector2(rimR + 0.025, hw * 0.96),
    new THREE.Vector2(rimR - 0.01, hw * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.tireRubber);
  tire.castShadow = cast;
  wheel.add(tire);

  // Dark inner barrel recessed behind the wheel face
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR, width * 0.84, 22),
    mats.darkDash,
  );
  barrel.rotation.z = Math.PI / 2;
  wheel.add(barrel);

  // Outer & inner rim flange rings
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(rimR - 0.006, 0.018, 8, 24),
      rimMat,
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * (hw * 0.84);
    wheel.add(lip);
  }

  // Brushed metallic brake rotor
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.34, 20),
    mats.rotorSteel,
  );
  rotor.rotation.z = Math.PI / 2;
  wheel.add(rotor);

  if (style === 'm3-forged') {
    // 5 twin Y-spokes (10 angled forged spokes) recessed slightly for concave M stance
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const spread of [-0.17, 0.17]) {
        const angle = baseAngle + spread;
        const spokeLen = rimR * 0.84;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, spokeLen, 0.024),
          rimMat,
        );
        const midR = rimR * 0.54;
        spoke.position.set(0, Math.sin(angle) * midR, Math.cos(angle) * midR);
        spoke.rotation.x = angle;
        wheel.add(spoke);
        const spoke2 = new THREE.Mesh(
          new THREE.BoxGeometry(0.024, spokeLen * 0.9, 0.022),
          rimMat,
        );
        spoke2.position.set(hw * 0.56, Math.sin(angle) * midR, Math.cos(angle) * midR);
        spoke2.rotation.x = angle;
        wheel.add(spoke2);
      }
    }
    const spokeOuterFace = new THREE.Mesh(
      new THREE.CylinderGeometry(rimR * 0.22, rimR * 0.24, width * 0.72, 16),
      rimMat,
    );
    spokeOuterFace.rotation.z = Math.PI / 2;
    wheel.add(spokeOuterFace);

    // Red 6-piston Brembo M caliper positioned forward-upward inside wheel barrel
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.44, rimR * 0.5, rimR * 0.28),
      mats.brakeCaliperRed,
    );
    caliper.position.set(0, rimR * 0.16, rimR * 0.52);
    wheel.add(caliper);
  } else {
    // Heavy-duty black steel pursuit wheel with concave face & chrome dog-dish center cap
    const steelDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(rimR * 0.92, rimR * 0.92, width * 0.56, 20),
      mats.blackForgedAlloy,
    );
    steelDisc.rotation.z = Math.PI / 2;
    wheel.add(steelDisc);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const slot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 0.016, 10),
          mats.darkDash,
        );
        slot.rotation.z = Math.PI / 2;
        slot.position.set(side * (width * 0.29), Math.sin(a) * rimR * 0.68, Math.cos(a) * rimR * 0.68);
        wheel.add(slot);
      }
      const dogDish = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, 0.04, 16),
        mats.chrome,
      );
      dogDish.rotation.z = Math.PI / 2;
      dogDish.position.x = side * (width * 0.31);
      wheel.add(dogDish);
    }
  }

  return wheel;
}

/**
 * Builds an open-cabin interior (floor pan, center console, dash, infotainment screen,
 * RHD steering wheel on right/-X side, bucket front seats + headrests, rear bench).
 */
function buildVisibleCabin(
  seatMat: THREE.Material,
  mats: AutoMaterialBank,
  cabinW: number,
  floorY: number,
  isSuv: boolean,
): THREE.Group {
  const cabin = new THREE.Group();
  const seatBackH = isSuv ? 0.56 : 0.52;

  const pan = new THREE.Mesh(new THREE.BoxGeometry(cabinW, 0.06, isSuv ? 2.55 : 2.0), mats.darkDash);
  pan.position.set(0, floorY, isSuv ? -0.25 : -0.05);
  cabin.add(pan);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 1.32), mats.darkDash);
  consoleBox.position.set(0, floorY + 0.16, 0.22);
  cabin.add(consoleBox);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.08, 0.28, 0.44), mats.darkDash);
  dash.position.set(0, floorY + 0.44, 0.8);
  cabin.add(dash);

  // RHD Jamaican-market steering wheel (right side looking toward +Z = -X)
  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.022, 8, 18),
    mats.matteBlackTrim,
  );
  steeringWheel.position.set(-cabinW * 0.24, floorY + 0.54, 0.54);
  steeringWheel.rotation.x = 0.36;
  cabin.add(steeringWheel);

  // Front sport/pursuit seats + side bolsters + headrests
  for (const sx of [-cabinW * 0.25, cabinW * 0.25]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.48), seatMat);
    cushion.position.set(sx, floorY + 0.15, 0.14);
    cabin.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, seatBackH, 0.11), seatMat);
    backrest.position.set(sx, floorY + 0.42, -0.06);
    backrest.rotation.x = -0.2;
    cabin.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.09), seatMat);
    headrest.position.set(sx, floorY + 0.42 + seatBackH * 0.58, -0.12);
    cabin.add(headrest);
  }

  // Rear bench seat
  const rearZ = isSuv ? -0.92 : -0.72;
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.14, 0.14, 0.46), seatMat);
  rearSeat.position.set(0, floorY + 0.17, rearZ);
  cabin.add(rearSeat);

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.14, 0.48, 0.12), seatMat);
  rearBack.position.set(0, floorY + 0.44, rearZ - 0.24);
  rearBack.rotation.x = -0.16;
  cabin.add(rearBack);

  for (const rx of [-cabinW * 0.26, cabinW * 0.26]) {
    const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.15, 0.08), seatMat);
    rHead.position.set(rx, floorY + 0.72, rearZ - 0.28);
    cabin.add(rHead);
  }

  return cabin;
}

/* ============================================================================
 *  1. FORD POLICE INTERCEPTOR UTILITY (6th Gen Explorer · Slick-Top · Black)
 * ========================================================================== */

function buildFordInterceptorSlickTop(
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const suv = new THREE.Group();
  const len = 5.02;
  const wid = 2.02;
  const hw = wid * 0.5;
  const rearZ = -len * 0.5;
  const frontZ = len * 0.5;
  const rearAxleZ = -1.5;
  const frontAxleZ = 1.54;
  const wheelR = 0.39;
  const archR = 0.465;

  // Ground contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(wid + 0.72, len + 0.72), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  suv.add(shadow);

  // 1. Double-curved lofted lower body WITH true circular wheel-arch cutouts
  const zStations = generateVehicleZStations(
    rearZ,
    frontZ,
    rearAxleZ,
    frontAxleZ,
    archR,
    [-2.44, -2.3, -2.05, -0.5, 0.6, 1.1, 1.24, 2.05, 2.34, 2.45],
  );
  const bodyStations: BodyStation[] = zStations.map((z) => {
    // Taper corners neatly at front and rear bumpers
    let taper = 1.0;
    if (z > 2.0) taper = 1 - Math.pow((z - 2.0) / 0.52, 2.0) * 0.22;
    else if (z < -2.0) taper = 1 - Math.pow((-2.0 - z) / 0.52, 2.0) * 0.16;

    // Subtle fender flare bulge over axles
    let flare = 0;
    for (const ax of [rearAxleZ, frontAxleZ]) {
      const d = Math.abs(z - ax);
      if (d < archR + 0.18) {
        flare = Math.max(flare, Math.cos((d / (archR + 0.18)) * Math.PI * 0.5) * 0.045);
      }
    }

    // Beltline & hood/deck profile
    let yShoulder = 1.18;
    let yCenter = 1.2;
    if (z > 1.16) {
      const t = (z - 1.16) / (frontZ - 1.16);
      yShoulder = 1.18 - t * 0.14 - Math.pow(t, 3.2) * 0.12;
      yCenter = 1.23 - t * 0.12 - Math.pow(t, 3.2) * 0.12;
    } else if (z < -2.2) {
      const t = (-2.2 - z) / 0.32;
      yShoulder = 1.18 - t * 0.09;
      yCenter = 1.19 - t * 0.08;
    }

    const baseSillY = z > 2.2 ? 0.34 : z < -2.2 ? 0.38 : 0.28;
    const yBot = computeArchLift(z, frontAxleZ, rearAxleZ, archR, wheelR, baseSillY);
    const yMid = Math.max(yBot + 0.06, 0.72 + (z > 2.1 ? 0.06 : 0));

    return {
      z,
      halfWBot: (hw - 0.08 + flare * 0.35) * taper,
      halfWMid: (hw + flare) * taper,
      halfWShoulder: (hw - 0.04 + flare * 0.3) * taper,
      halfWTop: (hw - 0.12) * taper,
      yBot,
      yMid,
      yShoulder,
      yTopEdge: yShoulder + 0.015,
      yCenter,
    };
  });

  const lowerBody = new THREE.Mesh(buildLoftedBody(bodyStations), mats.interceptorBlack);
  lowerBody.castShadow = cast;
  lowerBody.receiveShadow = recv;
  suv.add(lowerBody);

  // Dark matte underbody sill skirt between axles & recessed wheel-arch liners
  const underbodyPan = new THREE.Mesh(
    new THREE.BoxGeometry(wid - 0.26, 0.08, len - 0.65),
    mats.darkDash,
  );
  underbodyPan.position.set(0, 0.3, 0);
  suv.add(underbodyPan);

  for (const side of [1, -1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 2.02), mats.matteBlackTrim);
    sill.position.set(side * (hw - 0.08), 0.31, 0.02);
    suv.add(sill);

    for (const ax of [frontAxleZ, rearAxleZ]) {
      suv.add(
        buildWheelArchLiner(
          side * (hw - 0.03),
          wheelR,
          ax,
          archR,
          0.34,
          side === 1,
          mats.wellLiner,
          mats.matteBlackTrim,
        ),
      );
    }
  }

  // 2. Visible Dark-Charcoal Pursuit Cabin Interior
  suv.add(buildVisibleCabin(mats.darkCloth, mats, wid - 0.36, 0.56, true));

  // 3. Flush Tumblehome Greenhouse — Exact Shared Corner Coordinates
  const beltW = hw - 0.12; // 0.89m
  const roofW = hw - 0.25; // 0.76m (subtle modern SUV tumblehome)
  const roofY = 1.72;
  const beltY = 1.18;

  // Sculpted smooth slick-top roof panel (zero lightbar, zero roof rails)
  const roofStations: BodyStation[] = [
    { z: -2.02, halfWBot: roofW, halfWMid: roofW + 0.02, halfWShoulder: roofW, halfWTop: roofW - 0.04, yBot: roofY - 0.08, yMid: roofY - 0.03, yShoulder: roofY, yTopEdge: roofY + 0.015, yCenter: roofY + 0.035 },
    { z: -1.4, halfWBot: roofW, halfWMid: roofW + 0.025, halfWShoulder: roofW, halfWTop: roofW - 0.04, yBot: roofY - 0.05, yMid: roofY - 0.01, yShoulder: roofY + 0.025, yTopEdge: roofY + 0.04, yCenter: roofY + 0.068 },
    { z: 0.2, halfWBot: roofW, halfWMid: roofW + 0.025, halfWShoulder: roofW, halfWTop: roofW - 0.04, yBot: roofY - 0.05, yMid: roofY - 0.01, yShoulder: roofY + 0.025, yTopEdge: roofY + 0.04, yCenter: roofY + 0.066 },
    { z: 0.68, halfWBot: roofW - 0.02, halfWMid: roofW, halfWShoulder: roofW - 0.02, halfWTop: roofW - 0.06, yBot: roofY - 0.06, yMid: roofY - 0.02, yShoulder: roofY, yTopEdge: roofY + 0.01, yCenter: roofY + 0.032 },
  ];
  const slickRoof = new THREE.Mesh(buildLoftedBody(roofStations), mats.interceptorBlack);
  slickRoof.castShadow = cast;
  slickRoof.receiveShadow = recv;
  suv.add(slickRoof);

  // Subtle rear liftgate spoiler lip + slick shark-fin antenna
  const liftSpoiler = new THREE.Mesh(new THREE.BoxGeometry(roofW * 1.9, 0.05, 0.22), mats.interceptorBlack);
  liftSpoiler.position.set(0, roofY + 0.01, -2.06);
  suv.add(liftSpoiler);

  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.14), mats.interceptorBlack);
  sharkFin.position.set(0, roofY + 0.06, -1.62);
  sharkFin.rotation.x = 0.24;
  suv.add(sharkFin);

  // Dark acoustic headliner inside roof so clear glass shows realistic shaded interior
  const headliner = new THREE.Mesh(new THREE.BoxGeometry(roofW * 1.92, 0.03, 2.6), mats.darkDash);
  headliner.position.set(0, roofY - 0.055, -0.68);
  suv.add(headliner);

  // Exact corners for A/B/C/D pillars and side glass quads
  for (const s of [1, -1]) {
    const pABot = new THREE.Vector3(s * beltW, beltY, 1.12);
    const pATop = new THREE.Vector3(s * roofW, roofY - 0.02, 0.64);
    const pBBot = new THREE.Vector3(s * beltW, beltY, 0.08);
    const pBTop = new THREE.Vector3(s * roofW, roofY - 0.02, 0.04);
    const pCBot = new THREE.Vector3(s * beltW, beltY, -1.04);
    const pCTop = new THREE.Vector3(s * roofW, roofY - 0.02, -1.06);
    const pDBot = new THREE.Vector3(s * beltW * 0.96, beltY - 0.02, -2.26);
    const pDTop = new THREE.Vector3(s * roofW, roofY - 0.03, -1.98);

    suv.add(buildBeamBetween(pABot, pATop, 0.075, 0.08, mats.interceptorBlack, cast));
    suv.add(buildBeamBetween(pBBot, pBTop, 0.058, 0.095, mats.glossBlackTrim));
    suv.add(buildBeamBetween(pCBot, pCTop, 0.065, 0.14, mats.glossBlackTrim));
    suv.add(buildBeamBetween(pDBot, pDTop, 0.085, 0.16, mats.glossBlackTrim, cast));

    // Exact fitted side window quads (zero protruding spikes!)
    suv.add(buildQuadFromCorners(pABot, pBBot, pBTop, pATop, mats.clearAutoGlass));
    suv.add(buildQuadFromCorners(pBBot, pCBot, pCTop, pBTop, mats.clearAutoGlass));
    suv.add(buildQuadFromCorners(pCBot, pDBot, pDTop, pCTop, mats.clearAutoGlass));

    // Black door-frame beltline molding
    suv.add(buildBeamBetween(pABot, pDBot, 0.028, 0.028, mats.glossBlackTrim));

    // Aerodynamic side mirrors on angled stalks
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, 0.065), mats.matteBlackTrim);
    stalk.position.set(s * (beltW + 0.07), beltY + 0.04, 0.72);
    suv.add(stalk);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.12), mats.interceptorBlack);
    mirrorCap.position.set(s * (beltW + 0.15), beltY + 0.08, 0.7);
    suv.add(mirrorCap);

    // Flush body-side door handles
    for (const hz of [0.34, -0.74]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.038, 0.17), mats.interceptorBlack);
      handle.position.set(s * (hw + 0.005), 1.02, hz);
      suv.add(handle);
    }
  }

  // Bowed windshield & rear liftgate glass matching exact pillar corners
  const wsBL = new THREE.Vector3(-beltW + 0.02, beltY + 0.01, 1.13);
  const wsBR = new THREE.Vector3(beltW - 0.02, beltY + 0.01, 1.13);
  const wsTL = new THREE.Vector3(-roofW + 0.02, roofY - 0.02, 0.65);
  const wsTR = new THREE.Vector3(roofW - 0.02, roofY - 0.02, 0.65);
  suv.add(buildCurvedGlassRibbon(wsBL, wsBR, wsTL, wsTR, 0.09, mats.clearAutoGlass));

  const rgBL = new THREE.Vector3(-beltW * 0.94, beltY - 0.01, -2.27);
  const rgBR = new THREE.Vector3(beltW * 0.94, beltY - 0.01, -2.27);
  const rgTL = new THREE.Vector3(-roofW + 0.02, roofY - 0.03, -1.99);
  const rgTR = new THREE.Vector3(roofW - 0.02, roofY - 0.03, -1.99);
  suv.add(buildCurvedGlassRibbon(rgBL, rgBR, rgTL, rgTR, -0.06, mats.clearAutoGlass));

  // 4. Ford Police Interceptor Honeycomb Grille, Recessed LED Headlamps, Bumper Intakes & Rear Trim
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.3, 0.08), mats.glossBlackTrim);
  grilleRecess.position.set(0, 0.87, frontZ - 0.02);
  suv.add(grilleRecess);

  for (const gy of [0.8, 0.87, 0.94]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.022, 0.09), mats.matteBlackTrim);
    slat.position.set(0, gy, frontZ - 0.008);
    suv.add(slat);
  }

  // Ford oval badge (blue center + chrome ring)
  const badgeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 16), mats.chrome);
  badgeRing.scale.set(1.5, 1, 0.65);
  badgeRing.rotation.x = Math.PI / 2;
  badgeRing.position.set(0, 0.875, frontZ + 0.025);
  suv.add(badgeRing);
  const badgeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.024, 16), mats.fordOvalBlue);
  badgeCore.scale.set(1.5, 1, 0.65);
  badgeCore.rotation.x = Math.PI / 2;
  badgeCore.position.set(0, 0.875, frontZ + 0.027);
  suv.add(badgeCore);

  // Lower bumper air dam & silver skid lip
  const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.16, 0.08), mats.matteBlackTrim);
  lowerGrille.position.set(0, 0.5, frontZ - 0.01);
  suv.add(lowerGrille);

  const skidLip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.055, 0.09), mats.blackForgedAlloy);
  skidLip.position.set(0, 0.37, frontZ - 0.01);
  suv.add(skidLip);

  for (const s of [-1, 1]) {
    // Swept dark headlamp housing with recessed twin LED projector blades
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.135, 0.1), mats.headlightHousing);
    hlHousing.position.set(s * 0.68, 0.91, frontZ - 0.09);
    hlHousing.rotation.y = s * -0.22;
    suv.add(hlHousing);

    const hlDrl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.04), mats.headlightLed);
    hlDrl.position.set(s * 0.68, 0.94, frontZ - 0.04);
    hlDrl.rotation.y = s * -0.22;
    suv.add(hlDrl);

    const hlProj = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.04), mats.headlightLed);
    hlProj.position.set(s * 0.64, 0.89, frontZ - 0.045);
    hlProj.rotation.y = s * -0.22;
    suv.add(hlProj);

    const amber = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), mats.amberSignal);
    amber.position.set(s * 0.82, 0.89, frontZ - 0.13);
    amber.rotation.y = s * -0.28;
    suv.add(amber);

    // Side vertical air-curtain fog intakes
    const fogPocket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.08), mats.glossBlackTrim);
    fogPocket.position.set(s * 0.72, 0.56, frontZ - 0.11);
    fogPocket.rotation.y = s * -0.22;
    suv.add(fogPocket);

    // Vertical C-shaped red LED taillights on rear liftgate
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.07), mats.taillightRed);
    tail.position.set(s * 0.72, 0.94, rearZ + 0.02);
    tail.rotation.y = s * 0.18;
    suv.add(tail);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), mats.chrome);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(s * 0.58, 0.39, rearZ - 0.01);
    suv.add(exhaust);
  }

  // Gloss-black rear Explorer liftgate light bar trim + chrome plate recess
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 0.06), mats.glossBlackTrim);
  rearBar.position.set(0, 0.96, rearZ + 0.01);
  suv.add(rearBar);

  // 5. Four Heavy-Duty 18" Black Steel Pursuit Wheels with Chrome Center Hubcaps
  for (const wx of [-(hw - 0.16), hw - 0.16]) {
    for (const wz of [frontAxleZ, rearAxleZ]) {
      const wheel = buildAutoWheel(wheelR, 0.265, mats.blackForgedAlloy, mats, cast, 'pursuit-steel');
      wheel.position.set(wx, wheelR, wz);
      suv.add(wheel);
    }
  }

  return suv;
}

/* ============================================================================
 *  2. BMW G80 M3 COMPETITION SEDAN (Portimao Blue · 2×2 Twill Carbon Roof)
 * ========================================================================== */

function buildBmwG80M3Competition(
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const car = new THREE.Group();
  const len = 4.78;
  const wid = 1.92;
  const hw = wid * 0.5;
  const rearZ = -len * 0.5;
  const frontZ = len * 0.5;
  const rearAxleZ = -1.42;
  const frontAxleZ = 1.44;
  const wheelR = 0.34;
  const archR = 0.405;

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(wid + 0.66, len + 0.66), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  car.add(shadow);

  // 1. Sculpted Wide-Body G80 M3 Lofted Coachwork WITH True Circular Wheel-Arch Cutouts
  const zStations = generateVehicleZStations(
    rearZ,
    frontZ,
    rearAxleZ,
    frontAxleZ,
    archR,
    [-2.32, -2.18, -1.9, -0.4, 0.5, 0.96, 1.12, 1.92, 2.24, 2.34],
  );
  const bodyStations: BodyStation[] = zStations.map((z) => {
    let taper = 1.0;
    if (z > 1.88) taper = 1 - Math.pow((z - 1.88) / 0.52, 1.9) * 0.24;
    else if (z < -1.92) taper = 1 - Math.pow((-1.92 - z) / 0.48, 1.9) * 0.19;

    // Muscular wide-body G80 front & rear fender flares
    let flare = 0;
    const fDist = Math.abs(z - frontAxleZ);
    const rDist = Math.abs(z - rearAxleZ);
    if (fDist < archR + 0.22) {
      flare = Math.max(flare, Math.cos((fDist / (archR + 0.22)) * Math.PI * 0.5) * 0.06);
    }
    if (rDist < archR + 0.28) {
      flare = Math.max(flare, Math.cos((rDist / (archR + 0.28)) * Math.PI * 0.5) * 0.085);
    }

    // Sleek sweeping hood & subtle ducktail trunk deck
    let yShoulder = 0.94;
    let yCenter = 0.96;
    if (z > 0.92) {
      const t = (z - 0.92) / (frontZ - 0.92);
      yShoulder = 0.94 - t * 0.19 - Math.pow(t, 3.0) * 0.12;
      yCenter = 0.97 - t * 0.16 - Math.pow(t, 3.0) * 0.12;
    } else if (z < -1.52) {
      const t = (-1.52 - z) / 0.88;
      yShoulder = 0.95 - t * 0.09;
      yCenter = 0.96 - t * 0.06;
    }

    const baseSillY = z > 2.1 ? 0.24 : z < -2.1 ? 0.28 : 0.21;
    const yBot = computeArchLift(z, frontAxleZ, rearAxleZ, archR, wheelR, baseSillY);
    const yMid = Math.max(yBot + 0.05, 0.56);

    return {
      z,
      halfWBot: (hw - 0.08 + flare * 0.4) * taper,
      halfWMid: (hw - 0.02 + flare) * taper,
      halfWShoulder: (hw - 0.06 + flare * 0.45) * taper,
      halfWTop: (hw - 0.15) * taper,
      yBot,
      yMid,
      yShoulder,
      yTopEdge: yShoulder + 0.014,
      yCenter,
    };
  });

  const lowerBody = new THREE.Mesh(buildLoftedBody(bodyStations), mats.m3Blue);
  lowerBody.castShadow = cast;
  lowerBody.receiveShadow = recv;
  car.add(lowerBody);

  // Underbody pan + gloss-black M Performance rocker side skirts + wheel-arch liners
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.24, 0.07, len - 0.6), mats.darkDash);
  underbody.position.set(0, 0.22, 0);
  car.add(underbody);

  for (const s of [1, -1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 1.98), mats.glossBlackTrim);
    skirt.position.set(s * (hw - 0.05), 0.23, 0.01);
    car.add(skirt);

    for (const ax of [frontAxleZ, rearAxleZ]) {
      car.add(
        buildWheelArchLiner(
          s * (hw - 0.01),
          wheelR,
          ax,
          archR,
          0.32,
          s === 1,
          mats.wellLiner,
          mats.m3Blue,
        ),
      );
    }

    // Twin hood power-dome sculpted creases
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 1.04), mats.m3Blue);
    dome.position.set(s * 0.24, 0.875, 1.5);
    dome.rotation.x = 0.12;
    car.add(dome);
  }

  // 2. Visible Kyalami-Orange/Tan Leather M Carbon Bucket Interior (RHD)
  car.add(buildVisibleCabin(mats.tanLeather, mats, wid - 0.36, 0.36, false));

  // 3. Exposed 2×2 Twill Carbon Fiber Fastback Roof & Flush Tumblehome Greenhouse
  const beltW = hw - 0.14; // 0.82m
  const roofW = hw - 0.31; // 0.65m (athletic BMW fastback tumblehome)
  const beltY = 0.94;
  const roofY = 1.4;

  const roofStations: BodyStation[] = [
    { z: -0.98, halfWBot: roofW, halfWMid: roofW + 0.02, halfWShoulder: roofW, halfWTop: roofW - 0.04, yBot: roofY - 0.07, yMid: roofY - 0.025, yShoulder: roofY, yTopEdge: roofY + 0.012, yCenter: roofY + 0.032 },
    { z: -0.2, halfWBot: roofW, halfWMid: roofW + 0.025, halfWShoulder: roofW, halfWTop: roofW - 0.04, yBot: roofY - 0.04, yMid: roofY, yShoulder: roofY + 0.028, yTopEdge: roofY + 0.04, yCenter: roofY + 0.068 },
    { z: 0.56, halfWBot: roofW - 0.02, halfWMid: roofW, halfWShoulder: roofW - 0.02, halfWTop: roofW - 0.06, yBot: roofY - 0.06, yMid: roofY - 0.02, yShoulder: roofY, yTopEdge: roofY + 0.012, yCenter: roofY + 0.03 },
  ];
  const carbonRoof = new THREE.Mesh(buildLoftedBody(roofStations), mats.carbonRoof);
  carbonRoof.castShadow = cast;
  car.add(carbonRoof);

  const headliner = new THREE.Mesh(new THREE.BoxGeometry(roofW * 1.88, 0.028, 1.48), mats.darkDash);
  headliner.position.set(0, roofY - 0.055, -0.21);
  car.add(headliner);

  // Subtle shark-fin antenna + carbon trunk lip spoiler
  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.13), mats.glossBlackTrim);
  sharkFin.position.set(0, roofY + 0.055, -0.78);
  sharkFin.rotation.x = 0.25;
  car.add(sharkFin);

  const lipSpoiler = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.42, 0.042, 0.11), mats.carbonRoof);
  lipSpoiler.position.set(0, 0.91, rearZ + 0.09);
  car.add(lipSpoiler);

  for (const s of [1, -1]) {
    const pABot = new THREE.Vector3(s * beltW, beltY - 0.01, 1.0);
    const pATop = new THREE.Vector3(s * roofW, roofY - 0.02, 0.52);
    const pBBot = new THREE.Vector3(s * beltW, beltY, -0.1);
    const pBTop = new THREE.Vector3(s * roofW, roofY - 0.02, -0.16);
    const pCBot = new THREE.Vector3(s * beltW * 0.96, beltY, -1.52);
    const pCTop = new THREE.Vector3(s * roofW, roofY - 0.02, -0.96);

    car.add(buildBeamBetween(pABot, pATop, 0.062, 0.072, mats.m3Blue, cast));
    car.add(buildBeamBetween(pBBot, pBTop, 0.048, 0.088, mats.glossBlackTrim));
    car.add(buildBeamBetween(pCBot, pCTop, 0.08, 0.15, mats.m3Blue, cast));

    // Exact fitted side window quads (zero overhangs!)
    car.add(buildQuadFromCorners(pABot, pBBot, pBTop, pATop, mats.clearAutoGlass));
    car.add(buildQuadFromCorners(pBBot, pCBot, pCTop, pBTop, mats.clearAutoGlass));

    // Shadowline gloss-black window trim
    car.add(buildBeamBetween(pABot, pCBot, 0.024, 0.024, mats.glossBlackTrim));

    // Signature M Carbon twin-stalk aerodynamic mirror caps
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.055), mats.glossBlackTrim);
    stalk.position.set(s * (beltW + 0.06), beltY + 0.02, 0.64);
    car.add(stalk);
    const mCap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.11), mats.carbonRoof);
    mCap.position.set(s * (beltW + 0.13), beltY + 0.05, 0.62);
    car.add(mCap);

    // Flush door handles
    for (const hz of [0.18, -0.66]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.15), mats.m3Blue);
      handle.position.set(s * (hw - 0.01), 0.78, hz);
      car.add(handle);
    }
  }

  // Bowed windshield & sloped fastback rear glass
  car.add(
    buildCurvedGlassRibbon(
      new THREE.Vector3(-beltW + 0.02, beltY, 1.01),
      new THREE.Vector3(beltW - 0.02, beltY, 1.01),
      new THREE.Vector3(-roofW + 0.02, roofY - 0.02, 0.53),
      new THREE.Vector3(roofW - 0.02, roofY - 0.02, 0.53),
      0.085,
      mats.clearAutoGlass,
    ),
  );
  car.add(
    buildCurvedGlassRibbon(
      new THREE.Vector3(-beltW * 0.94, beltY + 0.01, -1.53),
      new THREE.Vector3(beltW * 0.94, beltY + 0.01, -1.53),
      new THREE.Vector3(-roofW + 0.02, roofY - 0.02, -0.97),
      new THREE.Vector3(roofW - 0.02, roofY - 0.02, -0.97),
      -0.075,
      mats.clearAutoGlass,
    ),
  );

  // 4. Sculpted Frameless G80 Twin Vertical Kidney Grilles (with horizontal slats!)
  const kidneyShape = new THREE.Shape();
  kidneyShape.moveTo(-0.11, -0.2);
  kidneyShape.quadraticCurveTo(0, -0.23, 0.11, -0.2);
  kidneyShape.quadraticCurveTo(0.15, 0, 0.12, 0.2);
  kidneyShape.quadraticCurveTo(0, 0.23, -0.12, 0.2);
  kidneyShape.quadraticCurveTo(-0.15, 0, -0.11, -0.2);
  const kidneyGeo = new THREE.ExtrudeGeometry(kidneyShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });

  for (const s of [-1, 1]) {
    const kidney = new THREE.Mesh(kidneyGeo, mats.glossBlackTrim);
    kidney.position.set(s * 0.165, 0.49, frontZ - 0.045);
    kidney.rotation.y = s * -0.1;
    car.add(kidney);

    for (const sy of [0.36, 0.43, 0.5, 0.57, 0.63]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.014, 0.03), mats.matteBlackTrim);
      slat.position.set(s * 0.165, sy, frontZ + 0.015);
      slat.rotation.y = s * -0.1;
      car.add(slat);
    }

    // Deep recessed outer M air intakes
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.24, 0.09), mats.glossBlackTrim);
    intake.position.set(s * 0.56, 0.42, frontZ - 0.1);
    intake.rotation.y = s * -0.28;
    car.add(intake);

    // Laserlight housing + iconic double-L LED DRL tubes
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.095, 0.09), mats.headlightHousing);
    hlHousing.position.set(s * 0.58, 0.64, frontZ - 0.1);
    hlHousing.rotation.y = s * -0.24;
    car.add(hlHousing);

    for (const ox of [-0.08, 0.09]) {
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.038), mats.headlightLed);
      drl.position.set(s * (0.56 + ox * 0.9), 0.62, frontZ - 0.06);
      drl.rotation.y = s * -0.24;
      car.add(drl);
    }

    // Sculpted L-shaped LED taillights
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.07), mats.taillightRed);
    tail.position.set(s * 0.56, 0.72, rearZ + 0.03);
    tail.rotation.y = s * 0.16;
    car.add(tail);
  }

  // Roundel hood badge
  const roundel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 16), mats.chrome);
  roundel.position.set(0, 0.73, frontZ - 0.14);
  roundel.rotation.x = 0.28;
  car.add(roundel);

  // 2×2 twill carbon front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.28, 0.038, 0.22), mats.carbonRoof);
  splitter.position.set(0, 0.23, frontZ - 0.05);
  car.add(splitter);

  // Rear carbon diffuser + vertical aero strakes + quad M Competition exhausts
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 0.1), mats.carbonRoof);
  diffuser.position.set(0, 0.34, rearZ + 0.02);
  car.add(diffuser);
  for (const fx of [-0.14, 0, 0.14]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.13), mats.carbonRoof);
    fin.position.set(fx, 0.31, rearZ);
    car.add(fin);
  }
  for (const ex of [-0.46, -0.34, 0.34, 0.46]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.15, 14), mats.blackForgedAlloy);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.31, rearZ - 0.02);
    car.add(tip);
  }

  // 5. Four Forged 826M Multi-Spoke Competition Wheels with Red Calipers
  for (const wx of [-(hw - 0.15), hw - 0.15]) {
    for (const wz of [frontAxleZ, rearAxleZ]) {
      const wheel = buildAutoWheel(wheelR, 0.26, mats.blackForgedAlloy, mats, cast, 'm3-forged');
      wheel.position.set(wx, wheelR, wz);
      car.add(wheel);
    }
  }

  return car;
}

/* ============================================================================
 *  3. OFF-ROAD DUAL-SPORT TRAIL MOTORCYCLE (Curved Tubes & Sculpted Fairings)
 * ========================================================================== */

function buildTrailBike(
  bodyPaint: THREE.Material,
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const bikeRoot = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.25), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  bikeRoot.add(shadow);

  const bike = new THREE.Group();
  bike.rotation.z = 0.095; // natural kickstand lean

  // Front 21" & Rear 18" spoked knobby off-road wheels
  const wheelDefs: [number, number][] = [
    [0.74, 0.35],
    [-0.72, 0.32],
  ];
  for (const [wz, r] of wheelDefs) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r - 0.052, 0.052, 12, 24), mats.tireRubber);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(0, r, wz);
    tire.castShadow = cast;
    bike.add(tire);

    // Subtle knobby tread lugs around tire perimeter
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.028), mats.tireRubber);
      lug.position.set(0, r + Math.sin(a) * r, wz + Math.cos(a) * r);
      lug.rotation.x = -a;
      bike.add(lug);
    }

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.088, 0.018, 8, 22), mats.silverAlloy);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, r, wz);
    bike.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 12), mats.silverAlloy);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, r, wz);
    bike.add(hub);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.012, 16), mats.rotorSteel);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0.06, r, wz);
    bike.add(disc);

    for (let s = 0; s < 6; s++) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, (r - 0.088) * 1.96, 6), mats.silverAlloy);
      wire.position.set(0, r, wz);
      wire.rotation.x = (s / 6) * Math.PI;
      bike.add(wire);
    }
  }

  // Twin-spar perimeter aluminum frame rails
  for (const fx of [-0.085, 0.085]) {
    const sparCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx * 0.55, 0.94, 0.38),
      new THREE.Vector3(fx, 0.72, 0.05),
      new THREE.Vector3(fx * 0.92, 0.48, -0.22),
      new THREE.Vector3(fx * 0.85, 0.36, -0.28),
    ]);
    const spar = new THREE.Mesh(new THREE.TubeGeometry(sparCurve, 12, 0.022, 8, false), mats.silverAlloy);
    spar.castShadow = cast;
    bike.add(spar);

    // Inverted anodized-gold front fork tubes
    const forkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx, 0.35, 0.74),
      new THREE.Vector3(fx, 0.98, 0.4),
    ]);
    const fork = new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 6, 0.022, 10, false), mats.forkGold);
    fork.castShadow = cast;
    bike.add(fork);

    // White lower fork guard
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.32, 8), mats.bikeWhitePlastic);
    guard.position.set(fx, 0.5, 0.66);
    guard.rotation.x = 0.47;
    bike.add(guard);

    // Aluminum swingarm legs
    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.058, 0.56), mats.silverAlloy);
    swing.position.set(fx * 1.12, 0.34, -0.45);
    bike.add(swing);
  }

  // Engine block + ribbed cylinder head
  const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), mats.silverAlloy);
  crankcase.rotation.z = Math.PI / 2;
  crankcase.position.set(0, 0.44, -0.02);
  crankcase.castShadow = cast;
  crankcase.receiveShadow = recv;
  bike.add(crankcase);

  const cylinder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.18), mats.exhaustMetal);
  cylinder.position.set(0, 0.62, 0.05);
  cylinder.rotation.x = 0.14;
  bike.add(cylinder);

  // Curved exhaust header -> upswept brushed silencer muffler
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.07, 0.58, 0.18),
    new THREE.Vector3(0.15, 0.52, 0.05),
    new THREE.Vector3(0.15, 0.64, -0.26),
    new THREE.Vector3(0.14, 0.82, -0.68),
  ]);
  const headerPipe = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 16, 0.024, 8, false), mats.exhaustMetal);
  bike.add(headerPipe);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.34, 12), mats.exhaustMetal);
  muffler.rotation.x = Math.PI / 2 - 0.38;
  muffler.position.set(0.14, 0.86, -0.76);
  bike.add(muffler);

  // Curved motocross front fender
  const fFenderCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.84, 0.44),
    new THREE.Vector3(0, 0.84, 0.66),
    new THREE.Vector3(0, 0.78, 0.94),
  ]);
  const fFender = new THREE.Mesh(new THREE.TubeGeometry(fFenderCurve, 12, 0.055, 8, false), bodyPaint);
  fFender.scale.set(1.2, 0.36, 1);
  bike.add(fFender);

  // Sculpted fuel tank + side shrouds + contoured motocross seat + curved rear tail
  const bodySideShape = new THREE.Shape();
  bodySideShape.moveTo(-0.88, 0.88);
  bodySideShape.quadraticCurveTo(-0.46, 0.86, -0.1, 0.83);
  bodySideShape.quadraticCurveTo(0.14, 0.94, 0.36, 0.9);
  bodySideShape.lineTo(0.32, 0.74);
  bodySideShape.lineTo(0.05, 0.72);
  bodySideShape.quadraticCurveTo(-0.42, 0.74, -0.84, 0.81);
  bodySideShape.closePath();
  const tankShroudGeo = new THREE.ExtrudeGeometry(bodySideShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelThickness: 0.03,
    bevelSegments: 2,
  });
  tankShroudGeo.translate(0, 0, -0.1);
  tankShroudGeo.rotateY(-Math.PI / 2);
  const tankShroud = new THREE.Mesh(tankShroudGeo, bodyPaint);
  tankShroud.castShadow = cast;
  bike.add(tankShroud);

  // Curved saddle top
  const seatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.94, 0.22),
    new THREE.Vector3(0, 0.86, -0.14),
    new THREE.Vector3(0, 0.9, -0.58),
  ]);
  const seat = new THREE.Mesh(new THREE.TubeGeometry(seatCurve, 10, 0.072, 8, false), mats.glossBlackTrim);
  seat.scale.set(1.1, 0.58, 1);
  bike.add(seat);

  // White rear tail fender & front headlight number plate cowl
  const rTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.9, -0.56),
    new THREE.Vector3(0, 0.94, -0.82),
    new THREE.Vector3(0, 0.92, -1.04),
  ]);
  const rTail = new THREE.Mesh(new THREE.TubeGeometry(rTailCurve, 10, 0.052, 8, false), mats.bikeWhitePlastic);
  rTail.scale.set(1.25, 0.34, 1);
  bike.add(rTail);

  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.2, 0.09), mats.bikeWhitePlastic);
  cowl.position.set(0, 0.98, 0.44);
  cowl.rotation.x = 0.34;
  bike.add(cowl);

  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), mats.headlightLed);
  lens.position.set(0, 0.96, 0.48);
  lens.rotation.x = 0.34;
  bike.add(lens);

  // Curved handlebars + grips + handguards
  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.37, 1.14, 0.31),
    new THREE.Vector3(-0.2, 1.16, 0.34),
    new THREE.Vector3(0, 1.09, 0.35),
    new THREE.Vector3(0.2, 1.16, 0.34),
    new THREE.Vector3(0.37, 1.14, 0.31),
  ]);
  bike.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 16, 0.013, 8, false), mats.glossBlackTrim));
  for (const hx of [-0.31, 0.31]) {
    const hGuard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.068, 0.042), mats.bikeWhitePlastic);
    hGuard.position.set(hx, 1.14, 0.38);
    bike.add(hGuard);
  }

  // Side kickstand
  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 0.36, 6), mats.glossBlackTrim);
  kickstand.position.set(-0.14, 0.18, -0.06);
  kickstand.rotation.z = 0.32;
  bike.add(kickstand);

  bikeRoot.add(bike);
  return bikeRoot;
}
