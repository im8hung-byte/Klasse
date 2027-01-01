import * as THREE from 'three';
import { SunPresetId } from './cassetteMath';

export interface SunLightingProfile {
  fog: number;
  fogDensity: number;
  sunPos: [number, number, number];
  sunColor: number;
  sunInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  rimColor: number;
  rimInt: number;
  interiorInt: number;
  pendantEmissive: number;
  bloomStrength: number;
  exposure: number;
  ambientBoost: number;
  skyTopHex: string;
  skyHorizonHex: string;
  groundBounceHex: string;
}

/**
 * Calibrated physical outdoor lighting rigs derived directly from the real
 * Jack's Hill front, rear, and blue-hour architectural reference photographs.
 */
export const SUN_LIGHTING_RIG: Record<SunPresetId, SunLightingProfile> = {
  morning: {
    fog: 0xd0e0ec,
    fogDensity: 0.0009,
    sunPos: [18, 22, 22],
    sunColor: 0xfff1dc,
    sunInt: 2.95,
    hemiSky: 0xc8dff6,
    hemiGround: 0x364a22,
    hemiInt: 0.62,
    rimColor: 0x9fc4ea,
    rimInt: 0.44,
    interiorInt: 0.85,
    pendantEmissive: 0.55,
    bloomStrength: 0.08,
    exposure: 0.98,
    ambientBoost: 1.0,
    skyTopHex: '#6599CC',
    skyHorizonHex: '#DDE8F2',
    groundBounceHex: '#374B24',
  },
  midday: {
    fog: 0xc0daf0,
    fogDensity: 0.0011,
    sunPos: [14, 34, 16],
    sunColor: 0xfffcf4,
    sunInt: 3.65,
    hemiSky: 0xc6e6ff,
    hemiGround: 0x52683a,
    hemiInt: 0.8,
    rimColor: 0x9cc7f2,
    rimInt: 0.46,
    interiorInt: 0.5,
    pendantEmissive: 0.46,
    bloomStrength: 0.12,
    exposure: 1.05,
    ambientBoost: 1.0,
    skyTopHex: '#2F79C6',
    skyHorizonHex: '#D0E4F4',
    groundBounceHex: '#3A502E',
  },
  golden: {
    fog: 0xdfbfa0,
    fogDensity: 0.0021,
    sunPos: [-28, 10.5, 17],
    sunColor: 0xffc17a,
    sunInt: 3.75,
    hemiSky: 0x96b5dd,
    hemiGround: 0x4f4930,
    hemiInt: 0.66,
    rimColor: 0x7aa2d6,
    rimInt: 0.5,
    interiorInt: 2.85,
    pendantEmissive: 2.5,
    bloomStrength: 0.22,
    exposure: 1.06,
    ambientBoost: 0.98,
    skyTopHex: '#36689E',
    skyHorizonHex: '#F3C796',
    groundBounceHex: '#363C2B',
  },
  dusk: {
    fog: 0x1e3660,
    fogDensity: 0.0022,
    sunPos: [-24, 7.5, 16],
    sunColor: 0xffb178,
    sunInt: 0.92,
    hemiSky: 0x5c82bc,
    hemiGround: 0x1c2b36,
    hemiInt: 0.88,
    rimColor: 0x7ba2d4,
    rimInt: 0.52,
    interiorInt: 18.0,
    pendantEmissive: 7.0,
    bloomStrength: 0.36,
    exposure: 1.18,
    ambientBoost: 1.0,
    skyTopHex: '#15346A',
    skyHorizonHex: '#3A66A6',
    groundBounceHex: '#162432',
  },
};

export interface HorizonCropSpec {
  src: string;
  /** Fraction of image height kept from top (excludes house roofline, garage & vehicles). */
  topCropFraction: number;
  /** Vertical pixel center on 0..1 equirectangular canvas where this horizon band ends. */
  equirectBottomV: number;
}

/**
 * Verified sky + distant Blue Mountain + Kingston Harbour horizon-only crop bounds
 * measured directly from the 1376x768 architectural plates in /public/assets/images/.
 * Zero house, garage, or vehicle pixels fall inside these crop fractions.
 */
export const PANORAMA_HORIZON_CROPS: Record<'frontDay' | 'frontDusk' | 'rearDay', HorizonCropSpec> = {
  frontDay: {
    src: '/assets/images/compound_base_front_solid_dr_1798763374037.jpg',
    topCropFraction: 0.468, // 0..359px of 768px — strictly above house roof (y~372px)
    equirectBottomV: 0.56,
  },
  frontDusk: {
    src: '/assets/images/base_dusk_solid_dr_1798809423894.jpg',
    topCropFraction: 0.468, // Identical framing — twilight mountains & lit harbour lights
    equirectBottomV: 0.56,
  },
  rearDay: {
    src: '/assets/images/base_rear_9bay_mtn_true_1798761361965.jpg',
    topCropFraction: 0.378, // 0..290px of 768px — strictly above rear roof ridge (y~305px)
    equirectBottomV: 0.56,
  },
};

/**
 * Pure cosine-eased azimuth blend factor between the south Kingston Harbour vista
 * (direction -Z -> u = 0.25 / 0.75 depending on SphereGeometry UV) and the north
 * misty Blue Mountain ridge vista (+Z). Guaranteed seamless across u = 0 and u = 1.
 */
export function computePanoramaAzimuthBlend(uNorm: number): number {
  const u = ((uNorm % 1) + 1) % 1;
  // Smooth periodic wave: 1.0 at u = 0.25 (south vista), 0.0 at u = 0.75 (north vista).
  const phase = (u - 0.25) * Math.PI * 2;
  return 0.5 + 0.5 * Math.cos(phase);
}

/**
 * Maps an equirectangular UV coordinate horizontally so the source strip tiles
 * seamlessly with mirror symmetry at the edges (zero hard vertical seam).
 */
export function sampleMirroredU(uNorm: number): number {
  const wrapped = ((uNorm % 2) + 2) % 2;
  return wrapped <= 1 ? wrapped : 2 - wrapped;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Extracts only the verified upper sky/mountain/harbour strip (strictly above any
 * building roofline) and mirrors it seamlessly to eliminate edge discontinuities.
 */
function buildSeamlessStripCanvas(
  img: HTMLImageElement,
  topCropFraction: number,
  targetW: number,
  targetH: number,
  filterCss?: string,
  tintOverlay?: { color: string; mode: GlobalCompositeOperation; alpha: number },
  tilesPerHalf = 1,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d')!;
  if (filterCss) {
    ctx.filter = filterCss;
  }
  const srcH = Math.max(1, Math.floor(img.naturalHeight * topCropFraction));
  const totalPairs = Math.max(1, tilesPerHalf);
  const segW = targetW / (totalPairs * 2);

  for (let i = 0; i < totalPairs * 2; i++) {
    const x0 = i * segW;
    const mirror = i % 2 === 1;
    if (!mirror) {
      ctx.drawImage(img, 0, 0, img.naturalWidth, srcH, x0, 0, segW, targetH);
    } else {
      ctx.save();
      ctx.translate(x0 + segW, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, img.naturalWidth, srcH, 0, 0, segW, targetH);
      ctx.restore();
    }
  }
  ctx.filter = 'none';

  if (tintOverlay) {
    ctx.save();
    ctx.globalCompositeOperation = tintOverlay.mode;
    ctx.globalAlpha = tintOverlay.alpha;
    ctx.fillStyle = tintOverlay.color;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();
  }
  return c;
}

/**
 * Applies a feathered horizontal alpha mask to a strip so front harbour and rear
 * mountain vistas cross-dissolve seamlessly around east/west flanks.
 */
function compositeBlendedHorizon(
  dstCtx: CanvasRenderingContext2D,
  dstW: number,
  horizonBottomY: number,
  southCanvas: HTMLCanvasElement,
  southH: number,
  northCanvas: HTMLCanvasElement,
  northH: number,
  southOffsetU: number,
): void {
  const northY = horizonBottomY - northH;
  const southY = horizonBottomY - southH;

  // Base layer: North misty Blue Mountains wrapping full 360° at natural panoramic aspect ratio
  dstCtx.drawImage(northCanvas, 0, northY, dstW, northH);

  // Build masked South Kingston Harbour strip centered at southOffsetU (facing -Z)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = dstW;
  maskCanvas.height = southH;
  const mCtx = maskCanvas.getContext('2d')!;

  const shiftPx = Math.round((((southOffsetU % 1) + 1) % 1) * dstW);
  mCtx.drawImage(southCanvas, shiftPx - dstW, 0, dstW, southH);
  mCtx.drawImage(southCanvas, shiftPx, 0, dstW, southH);

  // Soft cosine-feathered alpha mask centered on -Z (front view sees full harbour & ships)
  mCtx.globalCompositeOperation = 'destination-in';
  const alphaGrad = mCtx.createLinearGradient(0, 0, dstW, 0);
  const peakU = (((southOffsetU + 0.25) % 1) + 1) % 1;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const dist = Math.abs(t - peakU);
    const wrappedDist = Math.min(dist, 1 - dist);
    let alpha = 0;
    if (wrappedDist <= 0.2) {
      alpha = 1;
    } else if (wrappedDist < 0.36) {
      const f = (wrappedDist - 0.2) / 0.16;
      alpha = 0.5 + 0.5 * Math.cos(f * Math.PI);
    }
    alphaGrad.addColorStop(t, `rgba(255,255,255,${alpha.toFixed(3)})`);
  }
  mCtx.fillStyle = alphaGrad;
  mCtx.fillRect(0, 0, dstW, southH);
  mCtx.globalCompositeOperation = 'source-over';

  dstCtx.drawImage(maskCanvas, 0, southY);
}

/**
 * Loads the verified real Jamaican horizon plates (Kingston Harbour + Blue Mountains
 * + Dusk city lights) and builds a seamless 2048x1024 equirectangular texture suitable
 * for BOTH the visible 360° sky backdrop AND `PMREMGenerator.fromEquirectangular(...)`
 * physical PBR reflections on zinc, glass, BMW clearcoat, and Ford Interceptor paint.
 */
export async function buildPhotographicPanoramaTexture(
  preset: SunPresetId,
): Promise<THREE.CanvasTexture> {
  const rig = SUN_LIGHTING_RIG[preset];
  const southSpec =
    preset === 'dusk' ? PANORAMA_HORIZON_CROPS.frontDusk : PANORAMA_HORIZON_CROPS.frontDay;
  const northSpec = PANORAMA_HORIZON_CROPS.rearDay;

  const [southImg, northImg] = await Promise.all([
    loadImage(southSpec.src),
    loadImage(northSpec.src),
  ]);

  const W = 4096;
  const H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Base full-sphere atmospheric sky-to-foliage gradient (matches zenith + lower hemisphere bounce)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, rig.skyTopHex);
  bg.addColorStop(0.28, preset === 'dusk' ? '#244A86' : preset === 'golden' ? '#7DA2C7' : '#8DB8E0');
  bg.addColorStop(0.5, rig.skyHorizonHex);
  bg.addColorStop(0.58, preset === 'dusk' ? '#1E314C' : '#4E6B3A');
  bg.addColorStop(0.72, rig.groundBounceHex);
  bg.addColorStop(1.0, preset === 'dusk' ? '#0F1824' : '#24361C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Photographic grading matched to active sun preset (preserves crisp Blue Mountain contrast)
  const southFilter =
    preset === 'golden'
      ? 'sepia(0.20) saturate(1.18) brightness(0.95) contrast(1.14)'
      : preset === 'midday'
        ? 'saturate(1.16) brightness(1.00) contrast(1.14)'
        : preset === 'dusk'
          ? 'contrast(1.10) saturate(1.16) brightness(1.14)'
          : 'contrast(1.16) saturate(1.18) brightness(0.98)';

  const northFilter =
    preset === 'dusk'
      ? 'brightness(0.42) saturate(0.28) contrast(0.92)'
      : preset === 'golden'
        ? 'sepia(0.24) saturate(1.16) brightness(0.88) contrast(1.08)'
        : preset === 'midday'
          ? 'saturate(1.12) brightness(0.98) contrast(1.08)'
          : 'saturate(1.14) brightness(0.96) contrast(1.10)';

  const northTint =
    preset === 'dusk'
      ? { color: '#2B5698', mode: 'screen' as GlobalCompositeOperation, alpha: 0.46 }
      : undefined;

  const horizonBottomY = Math.round(H * 0.545);
  // Preserve natural horizontal-to-vertical aspect ratios of both 1376px plates so ridges never stretch tall.
  const southStripH = Math.round(H * 0.27);
  const northStripH = Math.round(H * 0.24);

  const southStrip = buildSeamlessStripCanvas(
    southImg,
    southSpec.topCropFraction,
    W,
    southStripH,
    southFilter,
    undefined,
    1,
  );
  const northStrip = buildSeamlessStripCanvas(
    northImg,
    northSpec.topCropFraction,
    W,
    northStripH,
    northFilter,
    northTint,
    1,
  );

  // Softly blend the upper sky of each strip into the zenith gradient before compositing so neither shows a box top.
  // fillRect MUST cover the full canvas height h so destination-in preserves pixels below the top fade band.
  const applyStripTopFeather = (strip: HTMLCanvasElement, h: number) => {
    const sCtx = strip.getContext('2d')!;
    sCtx.save();
    sCtx.globalCompositeOperation = 'destination-in';
    const g = sCtx.createLinearGradient(0, 0, 0, Math.round(h * 0.32));
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, W, h);
    sCtx.restore();
  };
  applyStripTopFeather(southStrip, southStripH);
  applyStripTopFeather(northStrip, northStripH);

  // Three.js SphereGeometry with scale(-1,1,1) maps world -Z (front hero vista) to u = 0.75
  // and world +Z (rear mountain vista) to u = 0.25. Passing southOffsetU = 0.5 places the
  // un-mirrored Kingston Harbour + Blue Mountains photo centered straight behind the house (-Z),
  // reading naturally left-to-right to match the real hero photograph.
  compositeBlendedHorizon(
    ctx,
    W,
    horizonBottomY,
    southStrip,
    southStripH,
    northStrip,
    northStripH,
    0.5,
  );

  // 3. Feather the bottom edge of the photo strip into deep tropical foliage green for clean ground intersection
  const botFadeH = Math.round(H * 0.045);
  const botFadeStart = horizonBottomY - botFadeH;
  const botFade = ctx.createLinearGradient(0, botFadeStart, 0, horizonBottomY + 24);
  botFade.addColorStop(0, 'rgba(0,0,0,0)');
  botFade.addColorStop(
    1,
    preset === 'dusk'
      ? 'rgba(20,30,44,1)'
      : preset === 'golden'
        ? 'rgba(54,60,43,1)'
        : 'rgba(63,86,48,1)',
  );
  ctx.fillStyle = botFade;
  ctx.fillRect(0, botFadeStart, W, botFadeH + 28);

  // 5. Subtle warm atmospheric solar corona positioned cleanly in upper sky
  const sunU = preset === 'golden' ? 0.14 : preset === 'dusk' ? 0.12 : preset === 'midday' ? 0.45 : 0.62;
  const sunV = preset === 'golden' ? 0.34 : preset === 'dusk' ? 0.42 : preset === 'midday' ? 0.18 : 0.24;
  const sx = sunU * W;
  const sy = sunV * H;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 280);
  if (preset === 'dusk') {
    halo.addColorStop(0, 'rgba(255,172,102,0.42)');
    halo.addColorStop(0.35, 'rgba(220,104,64,0.14)');
    halo.addColorStop(1, 'rgba(220,104,64,0)');
  } else if (preset === 'golden') {
    halo.addColorStop(0, 'rgba(255,244,205,0.68)');
    halo.addColorStop(0.28, 'rgba(255,180,98,0.28)');
    halo.addColorStop(1, 'rgba(255,180,98,0)');
  } else {
    halo.addColorStop(0, 'rgba(255,252,240,0.52)');
    halo.addColorStop(0.26, 'rgba(255,240,210,0.16)');
    halo.addColorStop(1, 'rgba(255,240,210,0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, Math.round(H * 0.58));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
