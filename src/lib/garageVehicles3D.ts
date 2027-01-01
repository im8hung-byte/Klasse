/**
 * Procedural 3D architecture & vehicle builders for the DETACHED Jack's Hill
 * simple wood-built 2-car steel-post garage on crushed limestone gravel,
 * placed strictly 15 feet (4.572m) away from the single-story cassette house:
 *  - Unmarked Gloss Black Ford Police Interceptor Utility (Slick-Top, clear glass)
 *  - BMW G80 M3 Competition sedan with crystal-clear untinted glass
 *  - Two off-road trail motorcycles (Honda CRF red/white & Yamaha WR blue/white)
 *
 * Every hero prop is assembled as a multi-part composite THREE.Group pivoted at
 * bottom-center (y = 0) with varied PBR roughness/metalness and grounded contact
 * shadows. All geometries and local materials are tracked for clean disposal.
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
    padW: gw + 1.5,
    padD: gd + 3.0,
    padCenterZ: 0.95,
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
 * Houses the Gloss Black Slick-Top Ford Police Interceptor Utility (clear glass),
 * Portimao Blue BMW G80 M3 Competition (clear glass), and 2 off-road trail bikes.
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

  // Subtle concrete stepping stones crossing the 15-ft lush green yard gap
  for (const sx of layout.steppingStoneXs) {
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.06, 0.72),
      sharedMats.concrete,
    );
    stone.position.set(sx, 0.025, layout.steppingStoneZ);
    stone.castShadow = cast;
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
      envMapIntensity: 1.05,
    }),
  );

  // 1. Crushed Limestone Gravel Pad + Front Driveway Apron + Low Timber Gravel Curb
  const padW = layout.padW;
  const padD = layout.padD;
  const gravelPad = new THREE.Mesh(
    new THREE.BoxGeometry(padW, 0.08, padD),
    sharedMats.gravel,
  );
  gravelPad.position.set(0, 0.035, layout.padCenterZ);
  gravelPad.receiveShadow = recv;
  garageGroup.add(gravelPad);

  // Clean treated-cedar perimeter curb edging the gravel pad neatly against the green lawn
  const curbH = 0.09;
  const curbT = 0.09;
  const rearCurb = new THREE.Mesh(
    new THREE.BoxGeometry(padW + 0.08, curbH, curbT),
    sharedMats.cedarFrame,
  );
  rearCurb.position.set(0, curbH / 2, layout.padCenterZ - padD / 2);
  rearCurb.receiveShadow = recv;
  garageGroup.add(rearCurb);

  for (const sx of [-padW / 2, padW / 2]) {
    const sideCurb = new THREE.Mesh(
      new THREE.BoxGeometry(curbT, curbH, padD),
      sharedMats.cedarFrame,
    );
    sideCurb.position.set(sx, curbH / 2, layout.padCenterZ);
    sideCurb.receiveShadow = recv;
    garageGroup.add(sideCurb);
  }

  // 2. Dark Charcoal 6"x6" Steel Posts on Concrete Pad Footings (open front & sides)
  const colPositions: number[] = layout.colPositions;
  const [rowZRear, rowZFront] = layout.rowPositions;
  const rowPositions: number[] = layout.rowPositions;

  // Low mono-slope pitch matching the house (higher at front +Z, sloping gently to rear -Z)
  const frontBeamY = clearH + 0.42; // ~3.04m front eave underside
  const rearBeamY = clearH; // ~2.62m rear eave underside

  for (const px of colPositions) {
    for (const pz of rowPositions) {
      const isFront = pz > 0;
      const topY = isFront ? frontBeamY : rearBeamY;

      // Concrete pad footing embedded in gravel
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(layout.footingSizeM, 0.22, layout.footingSizeM),
        sharedMats.concrete,
      );
      footing.position.set(px, 0.1, pz);
      footing.castShadow = cast;
      footing.receiveShadow = recv;
      garageGroup.add(footing);

      // Steel anchor base plate
      const basePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.024, 0.26),
        steelPostMat,
      );
      basePlate.position.set(px, 0.22, pz);
      garageGroup.add(basePlate);

      // Vertical 6"x6" structural steel post supporting wood roof girder
      const postH = topY - 0.22;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(spec.steelPostSizeM, postH, spec.steelPostSizeM),
        steelPostMat,
      );
      post.position.set(px, 0.22 + postH / 2, pz);
      post.castShadow = cast;
      post.receiveShadow = recv;
      garageGroup.add(post);

      // Forged satin carbon-steel U-saddle bracket + diagonal hurricane knee braces meeting timber girder
      const saddle = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.055, 0.24),
        steelPostMat,
      );
      saddle.position.set(px, topY - 0.01, pz);
      garageGroup.add(saddle);

      // Gusseted steel collar bolts + diagonal knee brace into main cedar girder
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

  // 3. Simple Wood-Built Structural Roof Frame: Cedar Girders, Exposed 2x6 Rafters & Corrugated Zinc Roof
  const girderH = 0.22;
  const girderW = 0.16;
  for (const [pz, topY] of [
    [rowZRear, rearBeamY],
    [rowZFront, frontBeamY],
  ] as const) {
    const girder = new THREE.Mesh(
      new THREE.BoxGeometry(gw + 0.52, girderH, girderW),
      sharedMats.cedarFrame,
    );
    girder.position.set(0, topY + girderH / 2, pz);
    girder.castShadow = cast;
    girder.receiveShadow = recv;
    garageGroup.add(girder);
  }

  // Mono-slope roof plane calculations
  const roofOverhangFront = 0.52;
  const roofOverhangRear = 0.44;
  const roofOverhangSide = 0.42;
  const roofRunZ = rowZFront - rowZRear;
  const roofRiseY = frontBeamY - rearBeamY;
  const slopeAngle = Math.atan2(roofRiseY, roofRunZ); // slopes down toward -Z
  const roofTotalZ = gd + roofOverhangFront + roofOverhangRear;
  const roofSlopeLen = roofTotalZ / Math.cos(slopeAngle);
  const roofCenterZ = (roofOverhangFront - roofOverhangRear) / 2;
  const midBeamTopY = (frontBeamY + rearBeamY) / 2 + girderH;

  const roofPitchGroup = new THREE.Group();
  roofPitchGroup.position.set(0, midBeamTopY + 0.09, roofCenterZ);
  roofPitchGroup.rotation.x = -slopeAngle;
  garageGroup.add(roofPitchGroup);

  // Exposed oiled-cedar 2x6 rafters spanning front-to-back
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

  // Transverse wood roof purlins
  for (let p = 0; p < 5; p++) {
    const pz = -roofSlopeLen * 0.44 + (p / 4) * (roofSlopeLen * 0.88);
    const purlin = new THREE.Mesh(
      new THREE.BoxGeometry(gw + roofOverhangSide * 2 - 0.08, 0.05, 0.065),
      sharedMats.cedarFrame,
    );
    purlin.position.set(0, 0.105, pz);
    roofPitchGroup.add(purlin);
  }

  // Corrugated galvanized zinc roof deck
  const zincSheet = new THREE.Mesh(
    new THREE.BoxGeometry(gw + roofOverhangSide * 2, 0.036, roofSlopeLen),
    sharedMats.zincRoof,
  );
  zincSheet.position.set(0, 0.145, 0);
  zincSheet.castShadow = cast;
  zincSheet.receiveShadow = recv;
  roofPitchGroup.add(zincSheet);

  // Crisp galvanized drip-edge trim along garage zinc roof perimeter (keeps exposed cedar rafters visible)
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

  // Warm recessed under-beam LED puck lights
  for (const lx of [-gw * 0.28, gw * 0.06, gw * 0.34]) {
    const puck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12),
      sharedMats.pendantLamp,
    );
    puck.position.set(lx, frontBeamY - 0.01, rowZFront - 0.12);
    garageGroup.add(puck);
  }

  // 4. Vehicles Parked on the Crushed Limestone Gravel Base Under the Detached Garage
  const autoMats = createAutomotiveMaterialBank(track, trackTex);

  // Bay 1 (Left): Unmarked Gloss Black Ford Police Interceptor Utility (Slick-Top), CRYSTAL-CLEAR glass
  const interceptor = buildFordInterceptorSlickTop(autoMats, sharedMats.contactShadow, cast, recv);
  interceptor.position.set(-gw * 0.29, 0.076, 0.28);
  interceptor.rotation.y = 0.03;
  garageGroup.add(interceptor);

  // Bay 2 (Center): BMW G80 M3 Competition Sedan — Portimao Blue + 2x2 Twill Carbon Roof/Aero, CRYSTAL-CLEAR glass
  const g80M3 = buildBmwG80M3Competition(autoMats, sharedMats.contactShadow, cast, recv);
  g80M3.position.set(gw * 0.05, 0.076, 0.2);
  g80M3.rotation.y = -0.025;
  garageGroup.add(g80M3);

  // Bay 3 (Right Wing): Two Off-Road Trail Motorcycles (Honda Red & Yamaha Blue)
  const bike1 = buildTrailBike(autoMats.bikeRedPaint, autoMats, sharedMats.contactShadow, cast, recv);
  bike1.position.set(gw * 0.32, 0.076, 0.42);
  bike1.rotation.y = 0.22;
  garageGroup.add(bike1);

  const bike2 = buildTrailBike(autoMats.bikeBluePaint, autoMats, sharedMats.contactShadow, cast, recv);
  bike2.position.set(gw * 0.42, 0.076, 0.26);
  bike2.rotation.y = 0.12;
  garageGroup.add(bike2);

  return {
    group: root,
    garageCenterX,
    garageCenterZ,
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
  tireRubber: THREE.MeshStandardMaterial;
  silverAlloy: THREE.MeshStandardMaterial;
  blackForgedAlloy: THREE.MeshStandardMaterial;
  glossBlackTrim: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  tanLeather: THREE.MeshStandardMaterial;
  creamLeather: THREE.MeshStandardMaterial;
  darkDash: THREE.MeshStandardMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  taillightRed: THREE.MeshStandardMaterial;
  brakeCaliperRed: THREE.MeshStandardMaterial;
  bikeRedPaint: THREE.MeshPhysicalMaterial;
  bikeBluePaint: THREE.MeshPhysicalMaterial;
  bikeWhitePlastic: THREE.MeshStandardMaterial;
  forkGold: THREE.MeshStandardMaterial;
}

/**
 * Generates procedural 2×2 twill weave carbon-fiber PBR textures (albedo + bump + roughness)
 * on a tileable 256×256 offscreen canvas so the BMW G80 M3 Competition carbon roof, splitter,
 * mirror caps, trunk lip, and rear diffuser read with crisp diagonal weave sheen.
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
  const cell = 16; // 4-cell 2×2 twill period across 256px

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

      // Subtle directional sheen gradient per carbon tow bundle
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

      // Height/bump & roughness contrast between warp and weft carbon bundles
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
        color: 0x14171c, // Agate Black Metallic — unmarked slick-top Ford Police Interceptor Utility
        metalness: 0.56,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.035,
        envMapIntensity: 1.85,
      }),
    ),
    m3Blue: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1748a3, // Portimao Blue Metallic
        metalness: 0.7,
        roughness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
      }),
    ),
    carbonRoof: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: carbonMaps?.map ?? null,
        bumpMap: carbonMaps?.bumpMap ?? null,
        bumpScale: 0.008,
        roughnessMap: carbonMaps?.roughnessMap ?? null,
        metalness: 0.36,
        roughness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.55,
      }),
    ),
    // 100% CRYSTAL-CLEAR UNTINTED AUTOMOTIVE GLASS (interior seats & steering wheel clearly visible)
    clearAutoGlass: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xebf5fc,
        roughness: 0.03,
        metalness: 0.04,
        transparent: true,
        opacity: 0.22,
        ior: 1.52,
        reflectivity: 0.88,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.65,
        depthWrite: false,
      }),
    ),
    tireRubber: track(
      new THREE.MeshStandardMaterial({
        color: 0x202224,
        roughness: 0.88,
        metalness: 0.04,
      }),
    ),
    silverAlloy: track(
      new THREE.MeshStandardMaterial({
        color: 0xd5dae0,
        roughness: 0.22,
        metalness: 0.88,
        envMapIntensity: 1.4,
      }),
    ),
    blackForgedAlloy: track(
      new THREE.MeshStandardMaterial({
        color: 0x23262b,
        roughness: 0.28,
        metalness: 0.82,
        envMapIntensity: 1.3,
      }),
    ),
    glossBlackTrim: track(
      new THREE.MeshStandardMaterial({
        color: 0x16181b,
        roughness: 0.24,
        metalness: 0.45,
      }),
    ),
    chrome: track(
      new THREE.MeshStandardMaterial({
        color: 0xe6eaee,
        roughness: 0.14,
        metalness: 0.95,
        envMapIntensity: 1.6,
      }),
    ),
    tanLeather: track(
      new THREE.MeshStandardMaterial({
        color: 0xb67442, // Rich Kyalami / Cognac M bucket interior visible through clear M3 glass
        roughness: 0.68,
        metalness: 0.02,
      }),
    ),
    creamLeather: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b4047, // Heavy-duty dark slate-charcoal Police Interceptor cloth/vinyl pursuit seats
        roughness: 0.78,
        metalness: 0.04,
      }),
    ),
    darkDash: track(
      new THREE.MeshStandardMaterial({
        color: 0x1e2024,
        roughness: 0.74,
        metalness: 0.08,
      }),
    ),
    headlightLed: track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xeef6ff,
        emissiveIntensity: 0.7,
        roughness: 0.12,
        metalness: 0.2,
      }),
    ),
    taillightRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xc4181f,
        emissive: 0x991015,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.15,
      }),
    ),
    brakeCaliperRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xc92222,
        roughness: 0.32,
        metalness: 0.45,
      }),
    ),
    bikeRedPaint: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xc82222,
        roughness: 0.26,
        metalness: 0.18,
        clearcoat: 0.85,
      }),
    ),
    bikeBluePaint: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x194fc7,
        roughness: 0.26,
        metalness: 0.22,
        clearcoat: 0.85,
      }),
    ),
    bikeWhitePlastic: track(
      new THREE.MeshStandardMaterial({
        color: 0xf0f2f4,
        roughness: 0.34,
        metalness: 0.05,
      }),
    ),
    forkGold: track(
      new THREE.MeshStandardMaterial({
        color: 0xc7a34b,
        roughness: 0.24,
        metalness: 0.85,
      }),
    ),
  };
}

/**
 * Showroom 4-wheel automotive assembly with low-profile tire, recessed dark barrel,
 * brushed metallic brake rotor, multi-spoke forged wheel face, center hub, and optional red caliper.
 */
function buildAutoWheel(
  radius: number,
  width: number,
  rimMat: THREE.Material,
  mats: AutoMaterialBank,
  cast: boolean,
  withRedCaliper: boolean,
): THREE.Group {
  const wheel = new THREE.Group();

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    mats.tireRubber,
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = cast;
  wheel.add(tire);

  // Dark inner barrel so spokes & brake rotor read with true depth
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.69, radius * 0.69, width * 0.9, 20),
    mats.darkDash,
  );
  barrel.rotation.z = Math.PI / 2;
  wheel.add(barrel);

  // Outer machined/forged lip ring
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.66, radius * 0.055, 8, 22),
      rimMat,
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * (width * 0.45);
    wheel.add(lip);
  }

  // Brushed metallic brake rotor disc inside the barrel
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.42, 18),
    mats.silverAlloy,
  );
  rotor.rotation.z = Math.PI / 2;
  wheel.add(rotor);

  // 5-pair Y-spoke / pursuit-slot forged face
  const spokeCount = withRedCaliper ? 10 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.012, radius * 0.56, withRedCaliper ? 0.022 : 0.044),
      rimMat,
    );
    spoke.position.set(0, Math.sin(angle) * radius * 0.3, Math.cos(angle) * radius * 0.3);
    spoke.rotation.x = angle;
    wheel.add(spoke);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.024, 14),
    mats.chrome,
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  if (withRedCaliper) {
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.46, radius * 0.36, radius * 0.22),
      mats.brakeCaliperRed,
    );
    caliper.position.set(0, radius * 0.14, radius * 0.34);
    wheel.add(caliper);
  }

  return wheel;
}

/**
 * Builds an open-cabin 4-door sedan interior (front seats + headrests, rear bench,
 * dashboard, steering wheel) clearly visible through crystal-clear untinted windows.
 */
function buildVisibleSedanCabin(
  seatMat: THREE.Material,
  mats: AutoMaterialBank,
  cabinW: number,
  floorY: number,
): THREE.Group {
  const cabin = new THREE.Group();

  // Floor pan + center console
  const pan = new THREE.Mesh(new THREE.BoxGeometry(cabinW, 0.06, 2.05), mats.darkDash);
  pan.position.set(0, floorY, -0.05);
  cabin.add(pan);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.3), mats.darkDash);
  consoleBox.position.set(0, floorY + 0.19, 0.25);
  cabin.add(consoleBox);

  // Dashboard + steering wheel (RHD Jamaican market!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.08, 0.26, 0.42), mats.darkDash);
  dash.position.set(0, floorY + 0.48, 0.82);
  cabin.add(dash);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.02, 8, 18),
    mats.darkDash,
  );
  steeringWheel.position.set(-cabinW * 0.24, floorY + 0.56, 0.56);
  steeringWheel.rotation.x = 0.32;
  cabin.add(steeringWheel);

  // Front left & right seats + bright headrests (immediately legible through clear windshield)
  for (const sx of [-cabinW * 0.26, cabinW * 0.26]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.48), seatMat);
    cushion.position.set(sx, floorY + 0.16, 0.16);
    cabin.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.11), seatMat);
    backrest.position.set(sx, floorY + 0.44, -0.04);
    backrest.rotation.x = -0.18;
    cabin.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.09), seatMat);
    headrest.position.set(sx, floorY + 0.77, -0.09);
    cabin.add(headrest);
  }

  // Rear bench seat + twin rear headrests
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.12, 0.14, 0.48), seatMat);
  rearSeat.position.set(0, floorY + 0.18, -0.68);
  cabin.add(rearSeat);

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(cabinW - 0.12, 0.46, 0.12), seatMat);
  rearBack.position.set(0, floorY + 0.44, -0.92);
  rearBack.rotation.x = -0.16;
  cabin.add(rearBack);

  for (const rx of [-cabinW * 0.26, cabinW * 0.26]) {
    const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), seatMat);
    rHead.position.set(rx, floorY + 0.72, -0.96);
    cabin.add(rHead);
  }

  return cabin;
}

/**
 * Extrudes a 2D automotive side profile (in Z-Y plane, centered on X=0) with smooth
 * chamfered body-side bevels so vehicles read as sculpted modern bodywork rather than raw boxes.
 */
function createSculptedCarProfile(
  pts: [number, number][],
  width: number,
  bevelSize = 0.08,
  bevelThickness = 0.09,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.2, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  // ExtrudeGeometry builds shape in (X, Y) extruded along +Z.
  // Rotate -90° around Y so shape X maps to car +Z (nose -> tail) and extrusion spans car width along X.
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Unmarked Ford Police Interceptor Utility (6th Gen Explorer Interceptor · Slick-Top) —
 * Sculpted beveled Glossy Agate Black Metallic SUV hull, completely smooth SLICK ROOF
 * (zero lightbar, zero roof rails), recessed black wheel wells with heavy-duty steel pursuit
 * wheels & chrome center hubcaps, honeycomb Interceptor grille, and 100% CRYSTAL-CLEAR
 * UNTINTED GLASS revealing the dark charcoal pursuit cabin.
 */
function buildFordInterceptorSlickTop(
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const suv = new THREE.Group();
  const len = 5.02;
  const wid = 2.02;

  // Ground contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(wid + 0.65, len + 0.65), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  suv.add(shadow);

  // 1. Sculpted beveled lower SUV hull (Z = +2.51 front bumper to -2.51 rear bumper)
  const lowerHullGeo = createSculptedCarProfile(
    [
      [-2.42, 0.34],
      [2.42, 0.34],
      [2.5, 0.56],
      [2.46, 0.96],
      [2.26, 1.12],
      [1.14, 1.19],
      [-2.18, 1.18],
      [-2.46, 1.06],
      [-2.5, 0.58],
    ],
    wid - 0.04,
    0.07,
    0.09,
  );
  const lowerHull = new THREE.Mesh(lowerHullGeo, mats.interceptorBlack);
  lowerHull.castShadow = cast;
  lowerHull.receiveShadow = recv;
  suv.add(lowerHull);

  // Black matte lower rocker skirt cladding & wheel-well arches
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.02, 0.14, len - 0.32), mats.glossBlackTrim);
  rocker.position.set(0, 0.34, 0);
  suv.add(rocker);

  // Dark inner wheel-well housings so tires nest cleanly into the fenders
  for (const wx of [-wid / 2 + 0.18, wid / 2 - 0.18]) {
    for (const wz of [1.54, -1.5]) {
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.34, 16),
        mats.darkDash,
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(wx, 0.42, wz);
      suv.add(well);
    }
  }

  // 2. Visible dark-charcoal pursuit cabin seated at SUV ride height
  const cabin = buildVisibleSedanCabin(mats.creamLeather, mats, wid - 0.36, 0.62);
  suv.add(cabin);

  // 3. Sculpted beveled COMPLETELY SMOOTH SLICK ROOF CAP (zero lightbar, zero roof rails)
  const roofCapGeo = createSculptedCarProfile(
    [
      [-1.96, 1.68],
      [0.64, 1.72],
      [0.78, 1.68],
      [0.68, 1.61],
      [-1.98, 1.59],
    ],
    wid - 0.34,
    0.045,
    0.06,
  );
  const slickRoof = new THREE.Mesh(roofCapGeo, mats.interceptorBlack);
  slickRoof.castShadow = cast;
  slickRoof.receiveShadow = recv;
  suv.add(slickRoof);

  // Dark acoustic headliner under slick roof (prevents any bright sky bleed through clear windows)
  const headliner = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.36, 0.035, 2.52), mats.darkDash);
  headliner.position.set(0, 1.59, -0.62);
  suv.add(headliner);

  // Subtle sculpted Interceptor body-side shoulder crease
  for (const sx of [-(wid - 0.03) / 2, (wid - 0.03) / 2]) {
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 3.65), mats.glossBlackTrim);
    beltTrim.position.set(sx, 1.15, -0.1);
    suv.add(beltTrim);
  }

  // Contoured SUV A/B/C/D pillars + side mirrors framing the crystal-clear greenhouse
  for (const sx of [-(wid - 0.32) / 2, (wid - 0.32) / 2]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.66, 0.085), mats.interceptorBlack);
    aPillar.position.set(sx, 1.42, 0.94);
    aPillar.rotation.x = -0.46;
    suv.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.11), mats.glossBlackTrim);
    bPillar.position.set(sx, 1.41, 0.06);
    suv.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.56, 0.18), mats.interceptorBlack);
    cPillar.position.set(sx, 1.41, -0.94);
    suv.add(cPillar);

    const dPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.6, 0.15), mats.glossBlackTrim);
    dPillar.position.set(sx, 1.4, -1.98);
    dPillar.rotation.x = 0.28;
    suv.add(dPillar);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.14), mats.interceptorBlack);
    mirror.position.set(sx * 1.24, 1.18, 0.68);
    suv.add(mirror);
  }

  // 4. CRYSTAL-CLEAR UNTINTED WINDSHIELD, REAR LIFTGATE GLASS & SIDE GREENHOUSE
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.38, 0.66, 0.018), mats.clearAutoGlass);
  windshield.position.set(0, 1.42, 0.94);
  windshield.rotation.x = -0.46;
  suv.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.4, 0.58, 0.018), mats.clearAutoGlass);
  rearGlass.position.set(0, 1.4, -2.02);
  rearGlass.rotation.x = 0.28;
  suv.add(rearGlass);

  for (const sx of [-(wid - 0.3) / 2, (wid - 0.3) / 2]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.5, 2.74), mats.clearAutoGlass);
    sideGlass.position.set(sx, 1.41, -0.5);
    suv.add(sideGlass);
  }

  // 5. Ford Police Interceptor Honeycomb Front Grille + Slim LED Headlights + Clean Rear Liftgate
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 0.07), mats.glossBlackTrim);
  frontGrille.position.set(0, 0.86, len / 2 - 0.02);
  suv.add(frontGrille);

  const ovalBadge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.075), mats.chrome);
  ovalBadge.position.set(0, 0.88, len / 2);
  suv.add(ovalBadge);

  const lowerFascia = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.2, 0.07), mats.glossBlackTrim);
  lowerFascia.position.set(0, 0.52, len / 2 - 0.01);
  suv.add(lowerFascia);

  for (const sx of [-0.74, 0.74]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.08), mats.headlightLed);
    headlight.position.set(sx, 0.94, len / 2 - 0.04);
    suv.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.06), mats.taillightRed);
    taillight.position.set(sx * 1.04, 0.92, -len / 2 + 0.01);
    suv.add(taillight);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.16, 10), mats.chrome);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(sx * 0.82, 0.36, -len / 2 - 0.02);
    suv.add(exhaust);
  }

  // 6. 4 Heavy-Duty 18" Black Steel Pursuit Wheels with Chrome Center Hubcaps
  const wheelY = 0.39;
  for (const wx of [-wid / 2 + 0.13, wid / 2 - 0.13]) {
    for (const wz of [1.54, -1.5]) {
      const wheel = buildAutoWheel(0.39, 0.26, mats.blackForgedAlloy, mats, cast, false);
      wheel.position.set(wx, wheelY, wz);
      const hubcap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 14), mats.chrome);
      hubcap.rotation.z = Math.PI / 2;
      wheel.add(hubcap);
      suv.add(wheel);
    }
  }

  return suv;
}

/**
 * BMW G80 M3 Competition Sedan — Sculpted beveled Portimao Blue Metallic wide-body
 * fastback silhouette, signature tall vertical black twin kidney grilles, flared fenders,
 * exposed carbon roof, quad exhausts, forged black M wheels with red calipers, and
 * 100% CRYSTAL-CLEAR UNTINTED GLASS revealing Kyalami-tan M bucket seats.
 */
function buildBmwG80M3Competition(
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const car = new THREE.Group();
  const len = 4.78;
  const wid = 1.92;

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(wid + 0.62, len + 0.62), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  car.add(shadow);

  // 1. Sculpted beveled athletic G80 M3 wide-body hull
  const lowerHullGeo = createSculptedCarProfile(
    [
      [-2.32, 0.26],
      [2.32, 0.26],
      [2.4, 0.44],
      [2.34, 0.72],
      [1.96, 0.84],
      [1.04, 0.92],
      [-1.36, 0.94],
      [-2.24, 0.92],
      [-2.38, 0.72],
      [-2.36, 0.36],
    ],
    wid - 0.04,
    0.065,
    0.085,
  );
  const lowerHull = new THREE.Mesh(lowerHullGeo, mats.m3Blue);
  lowerHull.castShadow = cast;
  lowerHull.receiveShadow = recv;
  car.add(lowerHull);

  // Flared muscular rear fender haunches + gloss-black M side skirts + inner wheel wells
  for (const sx of [-wid / 2 + 0.03, wid / 2 - 0.03]) {
    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 1.38), mats.m3Blue);
    rearHaunch.position.set(sx, 0.56, -1.32);
    car.add(rearHaunch);

    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 2.38), mats.glossBlackTrim);
    sideSkirt.position.set(sx, 0.26, 0);
    car.add(sideSkirt);
  }

  for (const wx of [-wid / 2 + 0.17, wid / 2 - 0.17]) {
    for (const wz of [1.44, -1.42]) {
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 0.32, 16),
        mats.darkDash,
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(wx, 0.36, wz);
      car.add(well);
    }
  }

  // 2×2 Twill Carbon Fiber M Performance trunk lip spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.34, 0.045, 0.12), mats.carbonRoof);
  spoiler.position.set(0, 0.96, -2.26);
  car.add(spoiler);

  // Sculpted G80 M3 twin hood power-dome strakes leading back from the twin kidney grilles
  for (const hx of [-0.26, 0.26]) {
    const powerDome = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 1.15), mats.m3Blue);
    powerDome.position.set(hx, 0.895, 1.56);
    powerDome.rotation.x = 0.06;
    car.add(powerDome);
  }

  // 2. Visible Kyalami-tan leather M bucket cabin + dark headliner
  car.add(buildVisibleSedanCabin(mats.tanLeather, mats, wid - 0.34, 0.41));

  const m3Headliner = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.46, 0.028, 1.52), mats.darkDash);
  m3Headliner.position.set(0, 1.33, -0.18);
  car.add(m3Headliner);

  // 3. Sculpted beveled 2×2 TWILL CARBON FIBER M ROOF + twin aerodynamic roof strakes + fastback pillars
  const carbonRoofGeo = createSculptedCarProfile(
    [
      [-0.98, 1.39],
      [0.54, 1.41],
      [0.64, 1.36],
      [-1.02, 1.33],
    ],
    wid - 0.44,
    0.04,
    0.055,
  );
  const roof = new THREE.Mesh(carbonRoofGeo, mats.carbonRoof);
  roof.castShadow = cast;
  car.add(roof);

  for (const rx of [-0.42, 0.42]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 1.36), mats.carbonRoof);
    strake.position.set(rx, 1.415, -0.2);
    car.add(strake);
  }

  for (const sx of [-(wid - 0.42) / 2, (wid - 0.42) / 2]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.07), mats.m3Blue);
    aPillar.position.set(sx, 1.12, 0.82);
    aPillar.rotation.x = -0.64;
    car.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.09), mats.glossBlackTrim);
    bPillar.position.set(sx, 1.12, -0.1);
    car.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.58, 0.16), mats.m3Blue);
    cPillar.position.set(sx, 1.12, -1.16);
    cPillar.rotation.x = 0.68;
    car.add(cPillar);

    // Signature M Carbon Fiber twin-stalk aerodynamic mirror caps
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.13), mats.carbonRoof);
    mirror.position.set(sx * 1.24, 0.93, 0.62);
    car.add(mirror);
  }

  // 4. CRYSTAL-CLEAR UNTINTED WINDSHIELD, REAR GLASS & SIDE WINDOWS
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.48, 0.62, 0.018), mats.clearAutoGlass);
  windshield.position.set(0, 1.12, 0.82);
  windshield.rotation.x = -0.64;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.48, 0.58, 0.018), mats.clearAutoGlass);
  rearGlass.position.set(0, 1.12, -1.16);
  rearGlass.rotation.x = 0.68;
  car.add(rearGlass);

  for (const sx of [-(wid - 0.4) / 2, (wid - 0.4) / 2]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.45, 1.72), mats.clearAutoGlass);
    sideGlass.position.set(sx, 1.11, -0.14);
    car.add(sideGlass);
  }

  // 5. Signature G80 M3 Tall Frameless Vertical Twin Kidney Grilles + Side Intakes + 2×2 Twill Carbon Front Splitter
  for (const gx of [-0.19, 0.19]) {
    const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.06), mats.glossBlackTrim);
    kidney.position.set(gx, 0.53, len / 2 - 0.01);
    car.add(kidney);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.04, 0.045, 0.2), mats.carbonRoof);
  splitter.position.set(0, 0.25, len / 2 + 0.02);
  car.add(splitter);

  for (const sx of [-0.66, 0.66]) {
    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.05), mats.carbonRoof);
    sideIntake.position.set(sx, 0.43, len / 2 - 0.01);
    car.add(sideIntake);

    // Sharp G80 Laserlight housing + twin LED DRL signature pods
    const headlightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.105, 0.08), mats.glossBlackTrim);
    headlightHousing.position.set(sx, 0.68, len / 2 - 0.045);
    headlightHousing.rotation.y = sx > 0 ? -0.14 : 0.14;
    car.add(headlightHousing);

    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.085), mats.headlightLed);
    headlight.position.set(sx, 0.67, len / 2 - 0.038);
    headlight.rotation.y = sx > 0 ? -0.14 : 0.14;
    car.add(headlight);

    // L-shaped G80 LED taillights
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.06), mats.taillightRed);
    taillight.position.set(sx, 0.72, -len / 2 + 0.01);
    car.add(taillight);
  }

  // 6. Aggressive 2×2 Twill Carbon Fiber Rear Diffuser + Vertical Aero Fins + Quad M Competition Exhaust Tips
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.22, 0.1), mats.carbonRoof);
  diffuser.position.set(0, 0.34, -len / 2);
  car.add(diffuser);

  for (const fx of [-0.14, 0, 0.14]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.13), mats.carbonRoof);
    fin.position.set(fx, 0.31, -len / 2 - 0.02);
    car.add(fin);
  }

  for (const ex of [-0.46, -0.33, 0.33, 0.46]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 12), mats.blackForgedAlloy);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.31, -len / 2 - 0.03);
    car.add(tip);
  }

  // 7. 4 Forged 826M Multi-Spoke Gloss-Black Competition Wheels with Metallic Rotors & Red Brake Calipers
  const wheelY = 0.34;
  for (const wx of [-wid / 2 + 0.12, wid / 2 - 0.12]) {
    for (const wz of [1.44, -1.42]) {
      const wheel = buildAutoWheel(0.34, 0.26, mats.blackForgedAlloy, mats, cast, true);
      wheel.position.set(wx, wheelY, wz);
      car.add(wheel);
    }
  }

  return car;
}

/**
 * Off-Road Dual-Sport Trail Motorcycle (Honda CRF / Yamaha WR proportions,
 * knobby tires, inverted forks, high mudguard, perimeter frame, tank, seat,
 * upright handlebars, and upswept muffler) leaning naturally on its kickstand.
 */
function buildTrailBike(
  bodyPaint: THREE.Material,
  mats: AutoMaterialBank,
  contactShadowMat: THREE.MeshBasicMaterial,
  cast: boolean,
  recv: boolean,
): THREE.Group {
  const bikeRoot = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.25), contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  bikeRoot.add(shadow);

  const bike = new THREE.Group();
  bike.rotation.z = 0.11; // natural parked lean on side kickstand

  // Front 21" & Rear 18" knobby off-road wheels
  const wheelPositions: [number, number][] = [
    [0.74, 0.34], // front
    [-0.72, 0.32], // rear
  ];
  for (const [wz, r] of wheelPositions) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r - 0.055, 0.058, 10, 20), mats.tireRubber);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(0, r, wz);
    tire.castShadow = cast;
    bike.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.09, 0.022, 8, 18), mats.silverAlloy);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, r, wz);
    bike.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), mats.silverAlloy);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, r, wz);
    bike.add(hub);

    // Metallic slotted brake rotor & wire cross-spokes
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.014, 14), mats.chrome);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0.05, r, wz);
    bike.add(disc);

    for (let s = 0; s < 4; s++) {
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.012, (r - 0.09) * 1.92, 0.012), mats.silverAlloy);
      wire.position.set(0, r, wz);
      wire.rotation.x = (s / 4) * Math.PI;
      bike.add(wire);
    }
  }

  // Engine crankcase + cylinder head + skid frame
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.42), mats.silverAlloy);
  engine.position.set(0, 0.48, -0.02);
  engine.castShadow = cast;
  engine.receiveShadow = recv;
  bike.add(engine);

  // Rear swingarm + upswept exhaust pipe
  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.62), mats.silverAlloy);
  swingarm.position.set(0, 0.36, -0.42);
  bike.add(swingarm);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.56, 10), mats.chrome);
  exhaust.rotation.x = Math.PI / 2 - 0.24;
  exhaust.position.set(0.13, 0.68, -0.52);
  bike.add(exhaust);

  // Twin inverted front fork tubes (gold anodized)
  for (const fx of [-0.085, 0.085]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.86, 10), mats.forkGold);
    fork.position.set(fx, 0.72, 0.56);
    fork.rotation.x = 0.42;
    fork.castShadow = cast;
    bike.add(fork);
  }

  // High motocross front fender + headlight cowl
  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.48), bodyPaint);
  frontFender.position.set(0, 0.82, 0.72);
  frontFender.rotation.x = 0.14;
  bike.add(frontFender);

  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), mats.bikeWhitePlastic);
  cowl.position.set(0, 0.96, 0.48);
  cowl.rotation.x = 0.28;
  bike.add(cowl);

  // Wide upright handlebars + grips + enduro handguards
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.78, 8), mats.glossBlackTrim);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.12, 0.36);
  bike.add(handlebar);

  for (const hx of [-0.34, 0.34]) {
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.045), mats.bikeWhitePlastic);
    guard.position.set(hx, 1.12, 0.42);
    bike.add(guard);
  }

  // Sculpted fuel tank + radiator shrouds + motocross seat + high rear tail
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.44), bodyPaint);
  tank.position.set(0, 0.84, 0.18);
  tank.rotation.x = -0.18;
  tank.castShadow = cast;
  bike.add(tank);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.74), mats.glossBlackTrim);
  seat.position.set(0, 0.88, -0.22);
  seat.rotation.x = 0.06;
  bike.add(seat);

  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.46), mats.bikeWhitePlastic);
  rearFender.position.set(0, 0.86, -0.78);
  rearFender.rotation.x = -0.22;
  bike.add(rearFender);

  // Side kickstand
  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.38, 6), mats.glossBlackTrim);
  kickstand.position.set(-0.14, 0.19, -0.06);
  kickstand.rotation.z = 0.34;
  bike.add(kickstand);

  bikeRoot.add(bike);
  return bikeRoot;
}
