/**
 * Authentic cinema camera sensor/LUT profiles for Reality 360°.
 * Maps each camera body to calibrated CSS optical grading, subtle lens falloff,
 * white-balance Kelvin matching the scene sun preset, and viewfinder metadata.
 */

import { SunPresetId } from './cassetteMath';

export type CameraLookId = 'sony' | 'panasonic' | 'red' | 'clean';

export interface CameraLookProfile {
  id: CameraLookId;
  shortLabel: string;
  brand: string;
  model: string;
  sensorLabel: string;
  colorPipeline: string;
  colorShort: string;
  baseFocalMm: number;
  tStop: string;
  iso: number;
  shutterLabel: string;
  fpsLabel: string;
  /** CSS filter applied cleanly over both Live 3D WebGL and static Ref. Plates */
  filter: string;
  /** Subtle optical tint gradient blended with soft-light over the frame */
  tintCss: string;
  /** Accent hex used for tally indicator and active button marker */
  accentHex: string;
  /** Vignette edge strength (0–0.45) */
  vignetteAlpha: number;
  /** Subtle fine sensor/35mm grain opacity (0–0.05) */
  grainOpacity: number;
}

export const CAMERA_LOOKS: Record<CameraLookId, CameraLookProfile> = {
  sony: {
    id: 'sony',
    shortLabel: 'Sony',
    brand: 'SONY',
    model: 'VENICE 2',
    sensorLabel: '8.6K FF',
    colorPipeline: 'S-Log3 / S-Cinetone',
    colorShort: 'S-Cinetone',
    baseFocalMm: 24,
    tStop: 'T2.0',
    iso: 800,
    shutterLabel: '1/48 · 180°',
    fpsLabel: '24.00 FPS',
    filter: 'contrast(1.06) saturate(1.08) brightness(0.99) sepia(0.03)',
    tintCss: 'linear-gradient(155deg, rgba(255,214,170,0.09) 0%, rgba(0,0,0,0) 48%, rgba(16,28,42,0.12) 100%)',
    accentHex: '#F07A3E',
    vignetteAlpha: 0.24,
    grainOpacity: 0.028,
  },
  panasonic: {
    id: 'panasonic',
    shortLabel: 'Pana',
    brand: 'PANASONIC',
    model: 'VARICAM LT',
    sensorLabel: 'S35 DUAL',
    colorPipeline: 'V-Log / V-709',
    colorShort: 'V-709',
    baseFocalMm: 28,
    tStop: 'T2.0',
    iso: 800,
    shutterLabel: '1/48 · 180°',
    fpsLabel: '24.00 FPS',
    filter: 'contrast(1.04) saturate(1.05) brightness(1.01)',
    tintCss: 'linear-gradient(180deg, rgba(182,216,245,0.06) 0%, rgba(0,0,0,0) 55%, rgba(28,36,24,0.10) 100%)',
    accentHex: '#68A8FF',
    vignetteAlpha: 0.2,
    grainOpacity: 0.022,
  },
  red: {
    id: 'red',
    shortLabel: 'RED',
    brand: 'RED',
    model: 'V-RAPTOR 8K',
    sensorLabel: '8K VV',
    colorPipeline: 'RWG / IPP2',
    colorShort: 'IPP2',
    baseFocalMm: 24,
    tStop: 'T1.8',
    iso: 640,
    shutterLabel: '1/48 · 180°',
    fpsLabel: '24.00 FPS',
    filter: 'contrast(1.11) saturate(1.13) brightness(0.97)',
    tintCss: 'linear-gradient(160deg, rgba(255,228,196,0.08) 0%, rgba(0,0,0,0) 45%, rgba(10,16,28,0.18) 100%)',
    accentHex: '#EF4444',
    vignetteAlpha: 0.3,
    grainOpacity: 0.032,
  },
  clean: {
    id: 'clean',
    shortLabel: 'Raw',
    brand: 'CLEAN',
    model: 'BYPASS',
    sensorLabel: 'Rec.709',
    colorPipeline: 'Direct Output',
    colorShort: 'Rec.709',
    baseFocalMm: 24,
    tStop: 'T2.8',
    iso: 400,
    shutterLabel: '1/48 · 180°',
    fpsLabel: '24.00 FPS',
    filter: 'none',
    tintCss: 'none',
    accentHex: '#D9A77A',
    vignetteAlpha: 0,
    grainOpacity: 0,
  },
};

export const CAMERA_LOOK_ORDER: readonly CameraLookId[] = ['red', 'sony', 'panasonic', 'clean'];

export const SUN_PRESET_KELVIN: Record<SunPresetId, string> = {
  morning: '5200K',
  midday: '5600K',
  golden: '3800K',
  dusk: '3200K',
};

/** Equivalent cine lens focal length scaled by active viewport zoom factor. */
export function getCinemaFocalLengthMm(baseFocalMm: number, zoom: number): number {
  const safeBase = Number.isFinite(baseFocalMm) && baseFocalMm > 0 ? baseFocalMm : 24;
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return Math.round(safeBase * safeZoom);
}

/** Formats a non-negative 24fps frame counter into SMPTE HH:MM:SS:FF timecode. */
export function formatTimecode24(frameOffset: number): string {
  const baseFrames = (1 * 3600 + 4 * 60 + 12) * 24; // 01:04:12:00
  const safeOffset = Number.isFinite(frameOffset) && frameOffset >= 0 ? Math.floor(frameOffset) : 0;
  const total = baseFrames + safeOffset;
  const ff = total % 24;
  const totalSec = Math.floor(total / 24);
  const ss = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const mm = totalMin % 60;
  const hh = Math.floor(totalMin / 60) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}
