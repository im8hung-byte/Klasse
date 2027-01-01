import * as THREE from 'three';

export interface PhotoCedarSet {
  plyMap: THREE.CanvasTexture;
  plyNormal: THREE.CanvasTexture;
  plyRoughness: THREE.CanvasTexture;
  frameMap: THREE.CanvasTexture;
  frameNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Generates an OpenGL tangent-space Sobel normal map directly from a real
 * photographic luminance buffer so micro wood pores catch physical sun highlights.
 */
function buildSobelNormalFromCanvas(
  srcCanvas: HTMLCanvasElement,
  strength = 2.0,
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sCtx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const luma = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    const i = (wy * w + wx) * 4;
    return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = luma(x - 1, y - 1);
      const t = luma(x, y - 1);
      const tr = luma(x + 1, y - 1);
      const l = luma(x - 1, y);
      const r = luma(x + 1, y);
      const bl = luma(x - 1, y + 1);
      const b = luma(x, y + 1);
      const br = luma(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.hypot(-dX, -dY, 1.0);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dX * inv) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dY * inv) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return out;
}

/**
 * Extracts real photographic wood grain from the unobstructed center web of the
 * shipped studio solid cassette photo, shifts it into rich oiled walnut-cedar
 * matching the Jack's Hill hero compound photograph, bakes crisp dado-recess
 * edge ambient occlusion, and generates paired Sobel normal + roughness maps.
 */
export async function loadPhotoBackedCedarPbr(anisotropy = 4): Promise<PhotoCedarSet> {
  const img = await loadImg('/assets/images/cassette_solid_50x98_1798588423955.jpg');
  const size = 512;

  // Clean unobstructed center interior panel of the studio photo (zero frame edges)
  const sx = Math.floor(img.naturalWidth * 0.435);
  const sy = Math.floor(img.naturalHeight * 0.23);
  const sw = Math.floor(img.naturalWidth * 0.145);
  const sh = Math.floor(img.naturalHeight * 0.39);

  // 1. Oiled cedar plywood panel albedo (rich amber-walnut tone matching hero photo)
  const plyCanvas = document.createElement('canvas');
  plyCanvas.width = size;
  plyCanvas.height = size;
  const pCtx = plyCanvas.getContext('2d', { willReadFrequently: true })!;
  // Mirror horizontally across center so grain has zero tile edge
  pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, size / 2, size);
  pCtx.save();
  pCtx.translate(size, 0);
  pCtx.scale(-1, 1);
  pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, size / 2, size);
  pCtx.restore();

  const imgData = pCtx.getImageData(0, 0, size, size);
  const px = imgData.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const roughData = rCtx.createImageData(size, size);
  const rx = roughData.data;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const edgeY = Math.min(ny, 1 - ny);
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const edgeX = Math.min(nx, 1 - nx);
      const edge = Math.min(edgeX, edgeY);
      // Deep crisp recessed dado-groove ambient occlusion around perimeter matching real hero photo
      const ao = edge < 0.11 ? 0.52 + (edge / 0.11) * 0.48 : 1.0;

      const i = (y * size + x) * 4;
      const r0 = px[i] / 255;
      const g0 = px[i + 1] / 255;
      const b0 = px[i + 2] / 255;
      const lum = r0 * 0.299 + g0 * 0.587 + b0 * 0.114;

      // Warm golden-amber oiled Jamaican cedar matched to hero photograph (not dark mahogany)
      const contrastLum = THREE.MathUtils.clamp((lum - 0.5) * 1.26 + 0.58, 0.24, 0.96);
      const warmR = Math.pow(contrastLum, 0.86) * 218 * ao;
      const warmG = Math.pow(contrastLum, 1.02) * 144 * ao;
      const warmB = Math.pow(contrastLum, 1.22) * 76 * ao;

      px[i] = THREE.MathUtils.clamp(warmR, 0, 255);
      px[i + 1] = THREE.MathUtils.clamp(warmG, 0, 255);
      px[i + 2] = THREE.MathUtils.clamp(warmB, 0, 255);

      // Satin tung oil: dense wood grain fibers reflect gently warmer highlights
      const rVal = THREE.MathUtils.clamp(Math.round(128 + (1 - contrastLum) * 54), 94, 192);
      rx[i] = rx[i + 1] = rx[i + 2] = rVal;
      rx[i + 3] = 255;
    }
  }
  pCtx.putImageData(imgData, 0, 0);
  rCtx.putImageData(roughData, 0, 0);

  // 2. Slightly richer straight-grain 2x4 framing cedar for crisp architectural relief without turning maroon
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = size;
  frameCanvas.height = size;
  const fCtx = frameCanvas.getContext('2d', { willReadFrequently: true })!;
  fCtx.filter = 'contrast(1.1) brightness(0.88) saturate(1.1)';
  fCtx.drawImage(plyCanvas, 0, 0, size, size);
  fCtx.filter = 'none';

  // Darken frame borders slightly so stile/rail joints read with deep architectural crispness
  const fBorder = fCtx.createLinearGradient(0, 0, size, 0);
  fBorder.addColorStop(0, 'rgba(32, 16, 6, 0.36)');
  fBorder.addColorStop(0.1, 'rgba(32, 16, 6, 0)');
  fBorder.addColorStop(0.9, 'rgba(32, 16, 6, 0)');
  fBorder.addColorStop(1, 'rgba(32, 16, 6, 0.36)');
  fCtx.fillStyle = fBorder;
  fCtx.fillRect(0, 0, size, size);

  const plyNormalCanvas = buildSobelNormalFromCanvas(plyCanvas, 2.2);
  const frameNormalCanvas = buildSobelNormalFromCanvas(frameCanvas, 2.4);

  const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const plyMap = makeTex(plyCanvas, true);
  const plyNormal = makeTex(plyNormalCanvas, false);
  const plyRoughness = makeTex(roughCanvas, false);
  const frameMap = makeTex(frameCanvas, true);
  const frameNormal = makeTex(frameNormalCanvas, false);

  return {
    plyMap,
    plyNormal,
    plyRoughness,
    frameMap,
    frameNormal,
    dispose: () => {
      plyMap.dispose();
      plyNormal.dispose();
      plyRoughness.dispose();
      frameMap.dispose();
      frameNormal.dispose();
    },
  };
}
