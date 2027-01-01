import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  dispose: () => void;
}

export interface AlphaTextureAsset {
  map: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a true OpenGL tangent-space Normal Map (linear data) from a grayscale height canvas
 * using a 3x3 Sobel filter with seamless wrap-around sampling.
 */
function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.4,
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  oCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Rich oiled Jamaican cedar plywood PBR texture set (512x512) with cathedral grain,
 * satin tung-oil roughness micro-variation, subtle recessed dado-edge ambient occlusion,
 * and Sobel tangent-space normal map.
 */
export function createCedarPlywoodPbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(4211);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d', { willReadFrequently: true })!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d', { willReadFrequently: true })!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d', { willReadFrequently: true })!;

  // Rich warm honey-amber oiled Jamaican cedar base gradient (matched to Move-In & Base plates)
  const baseGrad = cCtx.createLinearGradient(0, 0, size, size * 0.35);
  baseGrad.addColorStop(0, '#B07541');
  baseGrad.addColorStop(0.32, '#BD834C');
  baseGrad.addColorStop(0.66, '#A86D3A');
  baseGrad.addColorStop(1, '#B57A45');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#8E8E8E'; // satin oiled wood (~0.55 roughness)
  rCtx.fillRect(0, 0, size, size);

  // Authentic rotary-cut cedar plywood cathedral figure & organic fiber lines
  const imgData = cCtx.getImageData(0, 0, size, size);
  const bumpData = bCtx.getImageData(0, 0, size, size);
  const roughData = rCtx.getImageData(0, 0, size, size);
  const pC = imgData.data;
  const pB = bumpData.data;
  const pR = roughData.data;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      // Smooth cathedral figure wave
      const warp =
        Math.sin(ny * Math.PI * 2 + Math.sin(nx * Math.PI * 4) * 0.85) * 0.45 +
        Math.cos(nx * Math.PI * 6 + ny * Math.PI * 2) * 0.22;
      const ringCoord = (nx - 0.5) * 14 + warp * 4.5 + Math.sin(ny * Math.PI * 4) * 1.4;
      const cathedral = Math.sin(ringCoord * Math.PI) * 0.5 + 0.5;
      const fineFiber = Math.sin(x * 0.85 + Math.sin(y * 0.045) * 3.2) * 0.5 + 0.5;
      const poreNoise = Math.sin(x * 3.1 + y * 0.17) * Math.cos(x * 1.7 - y * 0.09);

      const grain = cathedral * 0.58 + fineFiber * 0.3 + poreNoise * 0.12;
      const delta = (grain - 0.5) * 34;

      // Subtle baked dado-recess edge AO around panel perimeter
      const edgeX = Math.min(nx, 1 - nx);
      const edgeY = Math.min(ny, 1 - ny);
      const edgeDist = Math.min(edgeX, edgeY);
      const edgeAo = edgeDist < 0.065 ? 0.78 + (edgeDist / 0.065) * 0.22 : 1.0;

      const idx = (y * size + x) * 4;
      pC[idx] = THREE.MathUtils.clamp((pC[idx] + delta * 1.08) * edgeAo, 0, 255);
      pC[idx + 1] = THREE.MathUtils.clamp((pC[idx + 1] + delta * 0.82) * edgeAo, 0, 255);
      pC[idx + 2] = THREE.MathUtils.clamp((pC[idx + 2] + delta * 0.52) * edgeAo, 0, 255);

      const bVal = THREE.MathUtils.clamp(128 + (fineFiber - 0.5) * 70 + (cathedral - 0.5) * 40, 0, 255);
      pB[idx] = pB[idx + 1] = pB[idx + 2] = bVal;

      const rVal = THREE.MathUtils.clamp(134 + (1 - cathedral) * 42 + poreNoise * 16, 86, 215);
      pR[idx] = pR[idx + 1] = pR[idx + 2] = rVal;
    }
  }
  cCtx.putImageData(imgData, 0, 0);
  bCtx.putImageData(bumpData, 0, 0);
  rCtx.putImageData(roughData, 0, 0);

  // Subtle natural cedar pin knots
  for (let k = 0; k < 4; k++) {
    const kx = 72 + rand() * (size - 144);
    const ky = 72 + rand() * (size - 144);
    const rx = 5 + rand() * 8;
    const ry = 13 + rand() * 18;
    const grad = cCtx.createRadialGradient(kx, ky, 1, kx, ky, ry);
    grad.addColorStop(0, 'rgba(72, 41, 18, 0.52)');
    grad.addColorStop(0.45, 'rgba(118, 72, 34, 0.24)');
    grad.addColorStop(1, 'rgba(118, 72, 34, 0)');
    cCtx.save();
    cCtx.translate(kx, ky);
    cCtx.scale(rx / ry, 1);
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(0, 0, ry, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 2.2);
  const map = configureTexture(colorCanvas, true, 1, 1, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 1, 1, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 1, 1, anisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 1, 1, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Kiln-dried 2x4 structural cedar framing lumber (stiles, rails, exposed 2x6 rafters)
 * with straight tight vertical grain, subtle warm amber oil sheen, and normal map.
 */
export function createCedarFramePbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(8842);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#AD723E';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9C9C9C';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 3.2;
    const dark = rand() > 0.45;
    cCtx.fillStyle = dark
      ? `rgba(112, 66, 28, ${0.1 + rand() * 0.2})`
      : `rgba(222, 174, 118, ${0.09 + rand() * 0.16})`;
    cCtx.fillRect(x, 0, w, size);

    bCtx.fillStyle = dark
      ? `rgba(82, 82, 82, ${0.18 + rand() * 0.2})`
      : `rgba(182, 182, 182, ${0.16 + rand() * 0.18})`;
    bCtx.fillRect(x, 0, w, size);

    rCtx.fillStyle = dark ? 'rgba(180,180,180,0.18)' : 'rgba(120,120,120,0.16)';
    rCtx.fillRect(x, 0, w, size);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 2.0);
  const map = configureTexture(colorCanvas, true, 1, 1, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 1, 1, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 1, 1, anisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 1, 1, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * 26-gauge corrugated galvanized zinc roof sheet with high-contrast sinusoidal wave normal map,
 * crystalline zinc spangle micro-facets, and subtle two-groove sheet overlap shadow.
 */
export function createCorrugatedZincPbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(3197);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const ridges = 22;
  for (let x = 0; x < size; x++) {
    const phase = (x / size) * ridges * Math.PI * 2;
    const wave = Math.sin(phase) * 0.5 + 0.5;
    const shade = Math.round(118 + wave * 78);
    const cool = Math.round(shade * 1.05);
    cCtx.fillStyle = `rgb(${shade}, ${Math.min(255, shade + 6)}, ${Math.min(255, cool + 10)})`;
    cCtx.fillRect(x, 0, 1, size);

    const hVal = Math.round(18 + wave * 220);
    bCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
    bCtx.fillRect(x, 0, 1, size);

    // Sunlit ridges carry tighter metallic sheen while valleys sit slightly rougher
    const rVal = Math.round(122 - wave * 54);
    rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
    rCtx.fillRect(x, 0, 1, size);
  }

  // Authentic crystalline galvanized zinc spangle micro-facets
  for (let i = 0; i < 620; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 3 + rand() * 12;
    const bright = rand() > 0.48;
    cCtx.fillStyle = bright
      ? `rgba(240, 246, 252, ${0.07 + rand() * 0.12})`
      : `rgba(98, 108, 118, ${0.06 + rand() * 0.11})`;
    cCtx.fillRect(x, y, s, s * (0.45 + rand() * 0.9));

    rCtx.fillStyle = bright ? 'rgba(65,65,65,0.22)' : 'rgba(145,145,145,0.22)';
    rCtx.fillRect(x, y, s, s);
  }

  // Subtle rainwater streak patina running down the slope
  for (let s = 0; s < 40; s++) {
    const x = rand() * size;
    cCtx.fillStyle = `rgba(90, 98, 106, ${0.03 + rand() * 0.05})`;
    cCtx.fillRect(x, 0, 1 + rand() * 2, size);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 3.8);
  const map = configureTexture(colorCanvas, true, 3, 2, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 3, 2, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 3, 2, anisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 3, 2, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Board-formed Jamaican concrete slab & perimeter curb with formwork plank seams,
 * tie-cone recesses, limestone aggregate speckle, and base moisture weathering.
 */
export function createArchitecturalConcretePbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(5503);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#B9B3A9');
  grad.addColorStop(0.75, '#ADA79D');
  grad.addColorStop(1, '#969084'); // subtle ground moisture darkening
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#DCDBD9';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal formwork board impressions
  for (let row = 0; row < 4; row++) {
    const y = (row / 4) * size;
    cCtx.fillStyle = `rgba(92, 88, 80, ${0.14 + (row % 2) * 0.05})`;
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = 'rgba(42, 42, 42, 0.55)';
    bCtx.fillRect(0, y, size, 3);
  }

  // Natural mineral aggregate & air-pocket texture
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 3.0;
    const v = 132 + Math.round(rand() * 68);
    cCtx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 10}, ${0.18 + rand() * 0.22})`;
    cCtx.fillRect(x, y, r, r);

    const bv = 86 + Math.round(rand() * 88);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.34)`;
    bCtx.fillRect(x, y, r, r);
  }

  // Architectural formwork tie-cone dimples
  for (const ty of [size * 0.25, size * 0.75]) {
    for (const tx of [size * 0.25, size * 0.75]) {
      cCtx.fillStyle = 'rgba(72, 68, 62, 0.32)';
      cCtx.beginPath();
      cCtx.arc(tx, ty, 4.5, 0, Math.PI * 2);
      cCtx.fill();
      bCtx.fillStyle = 'rgba(35, 35, 35, 0.7)';
      bCtx.beginPath();
      bCtx.arc(tx, ty, 4.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 2.2);
  const map = configureTexture(colorCanvas, true, 3, 1, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 3, 1, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 3, 1, anisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 3, 1, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Polished industrial mill workshop epoxy-sealed concrete floor with expansion joints,
 * subtle aggregate flecks, and calibrated satin roughness for FactoryDigitalTwin3D.
 */
export function createPolishedWorkshopFloorPbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(5519);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#D6D4CE';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6C6C6C';
  rCtx.fillRect(0, 0, size, size);

  // Trowel cloud mottling
  for (let i = 0; i < 36; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 35 + rand() * 80;
    const shade = 194 + Math.round(rand() * 28);
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, `rgba(${shade}, ${shade - 2}, ${shade - 5}, 0.22)`);
    g.addColorStop(1, 'rgba(210, 208, 202, 0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();

    const rv = 84 + Math.round(rand() * 58);
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.28)`;
    rCtx.beginPath();
    rCtx.arc(px, py, pr * 0.85, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Saw-cut concrete slab expansion joints
  cCtx.fillStyle = 'rgba(115, 112, 106, 0.55)';
  bCtx.fillStyle = 'rgba(42, 42, 42, 0.8)';
  rCtx.fillStyle = 'rgba(220, 220, 220, 0.85)';
  cCtx.fillRect(0, 0, size, 3);
  cCtx.fillRect(0, 0, 3, size);
  bCtx.fillRect(0, 0, size, 3);
  bCtx.fillRect(0, 0, 3, size);
  rCtx.fillRect(0, 0, size, 3);
  rCtx.fillRect(0, 0, 3, size);

  // Subtle mineral speckles
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 165 + Math.round(rand() * 58);
    cCtx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 4}, 0.25)`;
    cCtx.fillRect(x, y, 1.5, 1.5);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 1.4);
  const map = configureTexture(colorCanvas, true, 6, 4, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 6, 4, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 6, 4, anisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 6, 4, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Calibrated crushed Kingston limestone gravel apron with multi-scale angular stones,
 * dark inter-pebble occlusion crevices (prevents stark white blowout under ACES Filmic),
 * and high-frequency tangent-space normal map.
 */
export function createLimestoneGravelPbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(9017);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Warm shadowed limestone marl bed underneath pebbles
  cCtx.fillStyle = '#736C62';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  // Subtle organic earth/moisture patches across the gravel apron
  for (let p = 0; p < 24; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 40 + rand() * 82;
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(98, 92, 82, 0.30)' : 'rgba(208, 200, 186, 0.24)');
    g.addColorStop(1, 'rgba(130, 124, 114, 0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();
  }

  const stonePalette = ['#DED8CC', '#CBC4B6', '#B3ABA0', '#E6E0D4', '#8F877B', '#C2BAAE', '#A2998C'];

  // 4,600 chunky angular crushed limestone chips with dark shadow rims so pebbles survive mipmapping cleanly
  for (let i = 0; i < 4600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 3.0 + rand() * 7.2;
    const ry = 2.4 + rand() * 5.6;
    const rot = rand() * Math.PI;
    const col = stonePalette[Math.floor(rand() * stonePalette.length)];

    // Inter-stone contact shadow
    cCtx.save();
    cCtx.translate(x + 1.5, y + 1.8);
    cCtx.rotate(rot);
    cCtx.fillStyle = 'rgba(34, 30, 26, 0.56)';
    cCtx.fillRect(-rx * 0.5, -ry * 0.5, rx, ry);
    cCtx.restore();

    // Stone chip body
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(rot);
    cCtx.fillStyle = col;
    cCtx.fillRect(-rx * 0.5, -ry * 0.5, rx, ry);
    cCtx.restore();

    // Heightmap chip peak
    const bv = 132 + Math.round(rand() * 120);
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(rot);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(-rx * 0.5, -ry * 0.5, rx, ry);
    bCtx.restore();
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 3.6);
  const map = configureTexture(colorCanvas, true, 5, 5, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 5, 5, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 7, 7, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Rich St. Andrew Jamaican tropical hillside meadow with multi-tone guinea grass,
 * mossy limestone outcrops, warm soil flecks, and organic blade normal map.
 */
export function createHillsideMeadowPbr(anisotropy = 4): PbrTextureSet {
  const size = 512;
  const rand = makeSeededRandom(6151);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#5A7F3E';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Broad natural hillside variation patches (sunlit olive grass, deep fern shadow, warm loam soil)
  for (let p = 0; p < 55; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 26 + rand() * 76;
    const roll = rand();
    const tint =
      roll < 0.42
        ? 'rgba(116, 138, 72, 0.28)'
        : roll < 0.78
          ? 'rgba(42, 68, 36, 0.34)'
          : 'rgba(112, 94, 68, 0.24)';
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();
  }

  const grassTones = ['#5A7542', '#476136', '#728B4E', '#3A532F', '#849758', '#685E45'];
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 8;
    const w = 1 + rand() * 1.8;
    const ang = rand() * Math.PI * 2;
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(ang);
    cCtx.fillStyle = grassTones[Math.floor(rand() * grassTones.length)];
    cCtx.fillRect(-w * 0.5, -len * 0.5, w, len);
    cCtx.restore();

    const bv = 80 + Math.round(rand() * 140);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.45)`;
    bCtx.fillRect(x, y, 2.2, 2.2);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 2.4);
  const map = configureTexture(colorCanvas, true, 14, 14, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 14, 14, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 14, 14, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Photorealistic ringed Jamaican coconut/royal palm trunk bark PBR set.
 */
export function createPalmBarkPbr(anisotropy = 4): PbrTextureSet {
  const size = 256;
  const rand = makeSeededRandom(7331);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#7E7264';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Horizontal palm trunk growth rings
  for (let y = 0; y < size; y += 12) {
    const jitter = (rand() - 0.5) * 3;
    cCtx.fillStyle = 'rgba(58, 50, 42, 0.45)';
    cCtx.fillRect(0, y + jitter, size, 3);
    cCtx.fillStyle = 'rgba(154, 142, 128, 0.32)';
    cCtx.fillRect(0, y + jitter + 3, size, 2.5);

    bCtx.fillStyle = 'rgba(38, 38, 38, 0.8)';
    bCtx.fillRect(0, y + jitter, size, 3);
    bCtx.fillStyle = 'rgba(195, 195, 195, 0.7)';
    bCtx.fillRect(0, y + jitter + 3, size, 3);
  }

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 90 + Math.round(rand() * 55);
    cCtx.fillStyle = `rgba(${v}, ${v - 8}, ${v - 16}, 0.25)`;
    cCtx.fillRect(x, y, 2, 5);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 2.5);
  const map = configureTexture(colorCanvas, true, 1, 6, anisotropy);
  const normalMap = configureTexture(normalCanvas, false, 1, 6, anisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 1, 6, anisotropy);

  return {
    map,
    normalMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Pinnate tropical palm frond alpha-cutout texture (512x512) with sunlit central rachis
 * and 34 pairs of tapering feathery leaflets so palm crowns silhouette like real photographs.
 */
export function createPalmFrondAlphaTexture(anisotropy = 4): AlphaTextureAsset {
  const w = 512;
  const h = 512;
  const rand = makeSeededRandom(2049);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Central pale yellow-green rachis spine along x = w/2, running bottom (stem y=h) to tip (y=0)
  const spineGrad = ctx.createLinearGradient(0, h, 0, 0);
  spineGrad.addColorStop(0, '#6F8B3E');
  spineGrad.addColorStop(0.5, '#86A44B');
  spineGrad.addColorStop(1, '#5E7C36');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 4);
  ctx.lineTo(w / 2, 18);
  ctx.stroke();

  // 34 pairs of feathered pinnate leaflets radiating outward & forward toward tip
  const pairs = 34;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const yBase = h - 22 - t * (h - 42);
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const leafletLen = Math.max(22, envelope * (w * 0.48));
    const leafletW = 5.5 + (1 - t) * 4.5;

    for (const side of [-1, 1]) {
      const droop = (rand() - 0.5) * 8;
      const tipX = w / 2 + side * leafletLen;
      const tipY = yBase - leafletLen * (0.28 + t * 0.24) + droop;
      const ctrlX = w / 2 + side * leafletLen * 0.55;
      const ctrlY = yBase - leafletLen * 0.24 - 6;

      const shade = rand();
      const colA = shade > 0.5 ? '#3C6B32' : '#4C7E3B';
      const colB = shade > 0.5 ? '#6B9948' : '#7BA852';
      const lg = ctx.createLinearGradient(w / 2, yBase, tipX, tipY);
      lg.addColorStop(0, colA);
      lg.addColorStop(0.65, colB);
      lg.addColorStop(1, '#4C7738');

      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(w / 2, yBase + leafletW * 0.42);
      ctx.quadraticCurveTo(ctrlX, ctrlY + leafletW * 0.55, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX, ctrlY - leafletW * 0.55, w / 2, yBase - leafletW * 0.42);
      ctx.closePath();
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Alpha-cutout tropical hillside grass & fern tuft texture for natural ground border transitions.
 */
export function createTropicalTuftAlphaTexture(anisotropy = 4): AlphaTextureAsset {
  const w = 256;
  const h = 256;
  const rand = makeSeededRandom(3119);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  for (let b = 0; b < 26; b++) {
    const startX = w * 0.28 + rand() * w * 0.44;
    const lean = (startX / w - 0.5) * 185 + (rand() - 0.5) * 45;
    const topY = 22 + rand() * 88;
    const baseW = 5 + rand() * 7;

    const lg = ctx.createLinearGradient(startX, h, startX + lean, topY);
    lg.addColorStop(0, '#2F4D27');
    lg.addColorStop(0.55, rand() > 0.4 ? '#4F7A3B' : '#658F46');
    lg.addColorStop(1, '#85AB56');

    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(startX - baseW * 0.5, h);
    ctx.quadraticCurveTo(startX + lean * 0.45, (h + topY) * 0.52, startX + lean, topY);
    ctx.quadraticCurveTo(startX + lean * 0.45 + baseW * 0.5, (h + topY) * 0.56, startX + baseW * 0.5, h);
    ctx.closePath();
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Fine directional ocean wave normal map for distant Kingston Harbour Caribbean Sea shimmer.
 */
export function createSeaWaveNormalTexture(anisotropy = 4): AlphaTextureAsset {
  const size = 256;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const ctx = hCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const wave =
        Math.sin(nx * 6 + ny * 2) * 0.4 +
        Math.sin(nx * 11 - ny * 4) * 0.3 +
        Math.cos(ny * 9 + nx * 3) * 0.3;
      const v = Math.round((wave * 0.5 + 0.5) * 255);
      const idx = (y * size + x) * 4;
      d[idx] = d[idx + 1] = d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const normalCanvas = heightCanvasToNormalCanvas(hCanvas, 1.8);
  const map = configureTexture(normalCanvas, false, 18, 10, anisotropy);
  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Photorealistic alpha-cutout tropical broadleaf rainforest canopy sprig cluster (512x512).
 * Replaces low-poly faceted tree spheres with natural sunlit/shaded overlapping tropical leaves.
 */
export function createTropicalCanopyClusterAlphaTexture(anisotropy = 4): AlphaTextureAsset {
  const size = 512;
  const rand = makeSeededRandom(8421);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle central branching woody stems
  ctx.strokeStyle = '#3C3226';
  ctx.lineCap = 'round';
  for (let b = 0; b < 7; b++) {
    const ang = -Math.PI * 0.88 + (b / 6) * Math.PI * 0.76 + (rand() - 0.5) * 0.14;
    const len = 110 + rand() * 80;
    ctx.lineWidth = 4 + rand() * 3;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.84);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.cos(ang) * len * 0.5,
      size * 0.72 + Math.sin(ang) * len * 0.5,
      size * 0.5 + Math.cos(ang) * len,
      size * 0.62 + Math.sin(ang) * len,
    );
    ctx.stroke();
  }

  // 165 overlapping elliptical/lanceolate tropical leaves layered dark-back to sunlit-front
  const darkPalette = ['#1F3B1F', '#274724', '#2F5229', '#234222'];
  const midPalette = ['#38622E', '#447234', '#3D6A32', '#4F7E39'];
  const litPalette = ['#5D8E40', '#6E9D48', '#7FAD52', '#52833A'];

  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 60 : layer === 1 ? 65 : 48;
    const pal = layer === 0 ? darkPalette : layer === 1 ? midPalette : litPalette;

    for (let i = 0; i < count; i++) {
      const r = Math.pow(rand(), 0.62) * (layer === 2 ? 175 : 210);
      const theta = rand() * Math.PI * 2;
      const cx = size * 0.5 + Math.cos(theta) * r;
      const cy = size * (layer === 2 ? 0.44 : 0.5) + Math.sin(theta) * r * 0.86;
      const lw = 16 + rand() * 22;
      const lh = 34 + rand() * 44;
      const rot = theta + (rand() - 0.5) * 0.9;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      const baseCol = pal[Math.floor(rand() * pal.length)];
      const lg = ctx.createLinearGradient(0, -lh * 0.5, 0, lh * 0.5);
      lg.addColorStop(0, layer === 2 ? '#8EBA5A' : baseCol);
      lg.addColorStop(0.55, baseCol);
      lg.addColorStop(1, '#1E381D');

      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, -lh * 0.5);
      ctx.bezierCurveTo(lw * 0.65, -lh * 0.22, lw * 0.6, lh * 0.28, 0, lh * 0.5);
      ctx.bezierCurveTo(-lw * 0.6, lh * 0.28, -lw * 0.65, -lh * 0.22, 0, -lh * 0.5);
      ctx.closePath();
      ctx.fill();

      // Subtle central leaf vein
      ctx.strokeStyle = 'rgba(180, 215, 130, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -lh * 0.42);
      ctx.lineTo(0, lh * 0.42);
      ctx.stroke();

      ctx.restore();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Broad arching Jamaican banana / wild ginger leaf alpha-cutout texture (256x512)
 * with wind-split notches and sunlit lime-emerald central rib for authentic hillside foregrounds.
 */
export function createBananaLeafAlphaTexture(anisotropy = 4): AlphaTextureAsset {
  const w = 256;
  const h = 512;
  const rand = makeSeededRandom(5591);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Leaf lamina silhouette
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#36652A');
  grad.addColorStop(0.45, '#528738');
  grad.addColorStop(0.85, '#6EA346');
  grad.addColorStop(1, '#4C7B33');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h - 10);
  ctx.bezierCurveTo(w * 0.96, h * 0.78, w * 0.94, h * 0.22, w * 0.5, 16);
  ctx.bezierCurveTo(w * 0.06, h * 0.22, w * 0.04, h * 0.78, w * 0.5, h - 10);
  ctx.closePath();
  ctx.fill();

  // Parallel lateral leaf veins
  ctx.strokeStyle = 'rgba(202, 232, 145, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 52; y < h - 42; y += 16) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w * 0.9, y - 16);
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w * 0.1, y - 16);
    ctx.stroke();
  }

  // Natural wind-split edge notches typical of Caribbean hillside banana leaves
  ctx.globalCompositeOperation = 'destination-out';
  for (let n = 0; n < 7; n++) {
    const side = n % 2 === 0 ? 1 : -1;
    const ny = 95 + n * 50 + (rand() - 0.5) * 14;
    const depth = 36 + rand() * 38;
    ctx.beginPath();
    ctx.moveTo(side > 0 ? w : 0, ny - 6);
    ctx.lineTo(side > 0 ? w - depth : depth, ny + 8);
    ctx.lineTo(side > 0 ? w : 0, ny + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Bright central structural midrib
  ctx.strokeStyle = '#89B555';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h - 4);
  ctx.lineTo(w * 0.5, 24);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Soft rounded-rectangle ambient occlusion contact shadow decal texture (256x256)
 * so the concrete slab curb, veranda deck, and entry step anchor tightly into the gravel pad
 * on both GPU and software WebGL renderers.
 */
export function createRectContactShadowTexture(): AlphaTextureAsset {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Layered feathered rounded-rectangle ambient occlusion skirt
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1); // 0 = outermost faint skirt, 1 = crisp dark core under curb
    const pad = 8 + t * 28;
    const rad = 28 - t * 14;
    const alpha = 0.032 + Math.pow(t, 1.8) * 0.075;
    ctx.fillStyle = `rgba(18, 17, 15, ${alpha.toFixed(4)})`;
    ctx.beginPath();
    ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, rad);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.needsUpdate = true;
  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * High-resolution 1024x512 physical atmospheric Caribbean Blue Mountain sky dome texture
 * with Rayleigh/Mie horizon scattering, volumetric backlit cumulus cloud decks,
 * solar corona halo, and warm coastal humidity mist.
 */
export function createSkyDomeTexture(
  preset: 'morning' | 'midday' | 'golden' | 'dusk',
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const rand = makeSeededRandom(
    preset === 'morning' ? 101 : preset === 'midday' ? 202 : preset === 'golden' ? 303 : 404,
  );
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<
    typeof preset,
    {
      stops: [number, string][];
      sunU: number;
      sunV: number;
      sunCore: string;
      sunHalo: string;
      cloudTop: string;
      cloudShadow: string;
      cloudAlpha: number;
    }
  > = {
    morning: {
      stops: [
        [0.0, '#2F6FB3'],
        [0.2, '#5796CF'],
        [0.39, '#93C1E4'],
        [0.5, '#D4E6F2'],
        [0.57, '#E6EEF2'],
        [0.68, '#5E7E4B'],
        [1.0, '#3C5730'],
      ],
      sunU: 0.72,
      sunV: 0.34,
      sunCore: 'rgba(255, 250, 236, 0.96)',
      sunHalo: 'rgba(255, 232, 188, 0.42)',
      cloudTop: 'rgba(255, 255, 255, 0.96)',
      cloudShadow: 'rgba(132, 158, 188, 0.48)',
      cloudAlpha: 0.9,
    },
    midday: {
      stops: [
        [0.0, '#12468E'],
        [0.22, '#2B72BE'],
        [0.42, '#6BAEE5'],
        [0.51, '#BCE0F6'],
        [0.58, '#DCE8EE'],
        [0.68, '#527856'],
        [1.0, '#324B34'],
      ],
      sunU: 0.56,
      sunV: 0.22,
      sunCore: 'rgba(255, 255, 248, 0.98)',
      sunHalo: 'rgba(225, 244, 255, 0.38)',
      cloudTop: 'rgba(255, 255, 255, 0.96)',
      cloudShadow: 'rgba(128, 156, 188, 0.54)',
      cloudAlpha: 0.92,
    },
    golden: {
      stops: [
        [0.0, '#18447E'],
        [0.18, '#3B6EA8'],
        [0.34, '#8BA6C4'],
        [0.45, '#EDB988'],
        [0.52, '#F9C98E'],
        [0.59, '#B68A6E'],
        [1.0, '#344138'],
      ],
      sunU: 0.24,
      sunV: 0.41,
      sunCore: 'rgba(255, 242, 198, 0.98)',
      sunHalo: 'rgba(255, 174, 92, 0.58)',
      cloudTop: 'rgba(255, 224, 180, 0.95)',
      cloudShadow: 'rgba(92, 86, 114, 0.58)',
      cloudAlpha: 0.92,
    },
    dusk: {
      stops: [
        [0.0, '#0B1630'],
        [0.2, '#142950'],
        [0.37, '#2E4775'],
        [0.47, '#8E5A6C'],
        [0.53, '#EA8D5B'],
        [0.6, '#333B52'],
        [1.0, '#111824'],
      ],
      sunU: 0.21,
      sunV: 0.48,
      sunCore: 'rgba(255, 180, 112, 0.9)',
      sunHalo: 'rgba(235, 106, 62, 0.48)',
      cloudTop: 'rgba(250, 154, 108, 0.8)',
      cloudShadow: 'rgba(22, 30, 56, 0.72)',
      cloudAlpha: 0.88,
    },
  };

  const p = palettes[preset];
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of p.stops) {
    skyGrad.addColorStop(stop, color);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Mie solar glow & crisp sun disc
  const sx = p.sunU * w;
  const sy = p.sunV * h;
  const mie = ctx.createRadialGradient(sx, sy, 4, sx, sy, 230);
  mie.addColorStop(0, p.sunCore);
  mie.addColorStop(0.14, p.sunHalo);
  mie.addColorStop(0.5, 'rgba(255, 224, 185, 0.12)');
  mie.addColorStop(1, 'rgba(255, 224, 185, 0)');
  ctx.fillStyle = mie;
  ctx.fillRect(0, 0, w, h * 0.65);

  // High wispy Caribbean trade-wind cirrus streaks
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const cx = rand() * w;
    const cy = 58 + rand() * 110;
    const rw = 90 + rand() * 170;
    const rh = 6 + rand() * 14;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, p.cloudTop);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, (rand() - 0.5) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Volumetric multi-puff trade-wind cumulus banks above the Blue Mountain horizon
  ctx.save();
  for (let bank = 0; bank < 16; bank++) {
    const baseX = (bank / 16) * w + (rand() - 0.5) * 55;
    const baseY = 148 + rand() * 88;
    const bankSpan = 55 + rand() * 95;
    const puffCount = 5 + Math.floor(rand() * 5);

    // Underside shadow first
    for (let k = 0; k < puffCount; k++) {
      const px = baseX + (k / puffCount - 0.5) * bankSpan;
      const py = baseY + 8 + (rand() - 0.5) * 10;
      const pr = 18 + rand() * 28;
      const sg = ctx.createRadialGradient(px, py, 2, px, py, pr * 1.45);
      sg.addColorStop(0, p.cloudShadow);
      sg.addColorStop(1, 'rgba(120,130,145,0)');
      ctx.globalAlpha = p.cloudAlpha * 0.65;
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.5, pr * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sunlit billowing cloud crown above
    for (let k = 0; k < puffCount; k++) {
      const px = baseX + (k / puffCount - 0.5) * bankSpan;
      const py = baseY - 4 - Math.sin((k / puffCount) * Math.PI) * 16 + (rand() - 0.5) * 8;
      const pr = 16 + rand() * 26;
      const tg = ctx.createRadialGradient(px, py - pr * 0.2, 2, px, py, pr * 1.35);
      tg.addColorStop(0, p.cloudTop);
      tg.addColorStop(0.55, p.cloudTop);
      tg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = p.cloudAlpha * 0.78;
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.35, pr * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
