/**
 * Pure domain math for invariant hot-swappable cassettes (Lower, Upper, Roof, Floor),
 * perspective facade plane calibration across all 6 architectural configurations & both
 * structural specifications, and Apple macOS OS X Genie window-swap animation vectors.
 */

import {
  BAY_WIDTH_IN,
  CASSETTE_DEPTH_IN,
  ConfigState,
  FloorBayType,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  PieceCode,
  PresetId,
  RoofBayType,
  SpecSystemId,
  UPPER_HEIGHT_IN,
  UpperBayType,
  WallBayType,
  WallSide,
} from './cassetteMath';
import { Quad2D } from './realityOrbit';

export type CassetteSlotKind = 'lower' | 'upper' | 'roof' | 'floor';

export interface InvariantCassetteDims {
  widthIn: number;
  heightIn: number;
  depthIn: number;
  label: string;
  orientationLabel: string;
}

/**
 * Returns locked, invariant physical dimensions for any cassette slot kind under a given
 * structural specification. Swapping infill within a slot NEVER alters these dimensions.
 */
export function getInvariantCassetteDims(
  slotKind: CassetteSlotKind,
  specSystem: SpecSystemId,
): InvariantCassetteDims {
  const fullLengthIn = specSystem === 'locked-timber' ? 90 : 98;
  switch (slotKind) {
    case 'lower':
      return {
        widthIn: BAY_WIDTH_IN,
        heightIn: fullLengthIn,
        depthIn: CASSETTE_DEPTH_IN,
        label: `${BAY_WIDTH_IN} × ${fullLengthIn} × ${CASSETTE_DEPTH_IN}"`,
        orientationLabel: 'Upright Wall',
      };
    case 'upper':
      return {
        widthIn: BAY_WIDTH_IN,
        heightIn: UPPER_HEIGHT_IN,
        depthIn: CASSETTE_DEPTH_IN,
        label: `${BAY_WIDTH_IN} × ${UPPER_HEIGHT_IN} × ${CASSETTE_DEPTH_IN}"`,
        orientationLabel: 'Level Clerestory',
      };
    case 'roof':
      return {
        widthIn: BAY_WIDTH_IN,
        heightIn: fullLengthIn,
        depthIn: CASSETTE_DEPTH_IN,
        label: `${BAY_WIDTH_IN} × ${fullLengthIn} × ${CASSETTE_DEPTH_IN}"`,
        orientationLabel: 'Flat Roof Deck',
      };
    case 'floor':
      return {
        widthIn: BAY_WIDTH_IN,
        heightIn: fullLengthIn,
        depthIn: CASSETTE_DEPTH_IN,
        label: `${BAY_WIDTH_IN} × ${fullLengthIn} × ${CASSETTE_DEPTH_IN}"`,
        orientationLabel: 'Flat Floor Deck',
      };
  }
}

export interface RealityDockItem {
  code: PieceCode;
  dockIndex: number;
  slotKind: CassetteSlotKind;
  shortName: string;
  targetVariantLabel: string;
  /** Default variant value applied when user equips this dock cassette as a brush */
  lowerType?: WallBayType;
  upperType?: UpperBayType;
  roofType?: RoofBayType;
  floorType?: FloorBayType;
}

/**
 * Complete 8-cassette macOS Dock strip shown in Reality View 360° so every single
 * modular cassette type in the system (SO, GL, LV, DR, SV, UP, RF, FL) is live & swappable.
 */
export const REALITY_DOCK_CASSETTES: readonly RealityDockItem[] = [
  { code: 'SO', dockIndex: 0, slotKind: 'lower', shortName: 'Solid', targetVariantLabel: 'Lower Wall', lowerType: 'SO' },
  { code: 'GL', dockIndex: 1, slotKind: 'lower', shortName: 'Glass', targetVariantLabel: 'Lower Wall', lowerType: 'GL' },
  { code: 'LV', dockIndex: 2, slotKind: 'lower', shortName: 'Louver', targetVariantLabel: 'Lower Wall', lowerType: 'LV' },
  { code: 'DR', dockIndex: 3, slotKind: 'lower', shortName: 'Door', targetVariantLabel: 'Lower Wall', lowerType: 'DR' },
  { code: 'SV', dockIndex: 4, slotKind: 'lower', shortName: 'Service', targetVariantLabel: 'Lower Wall', lowerType: 'SV' },
  { code: 'UP', dockIndex: 5, slotKind: 'upper', shortName: 'Upper', targetVariantLabel: '50×26" Clerestory', upperType: 'UG' },
  { code: 'RF', dockIndex: 6, slotKind: 'roof', shortName: 'Roof', targetVariantLabel: '50" Roof Cassette', roofType: 'ZN' },
  { code: 'FL', dockIndex: 7, slotKind: 'floor', shortName: 'Floor', targetVariantLabel: '50" Floor Cassette', floorType: 'PL' },
] as const;

export function getDockIndexForSlot(slotKind: CassetteSlotKind, value: string): number {
  if (slotKind === 'lower') {
    const found = REALITY_DOCK_CASSETTES.find((d) => d.code === value);
    return found ? found.dockIndex : 0;
  }
  if (slotKind === 'upper') return 5;
  if (slotKind === 'roof') return 6;
  return 7;
}

export interface GenieVector {
  /** Horizontal travel in % of viewport width from bay center to Dock tile */
  dxPct: number;
  /** Vertical travel in % of viewport height from bay center down to Dock */
  dyPct: number;
  /** Subtle perspective skew angle matching horizontal pull direction */
  skewDeg: number;
  /** Dock icon center X% */
  dockXPct: number;
}

/**
 * Computes exact Apple macOS OS X Genie funnel travel vector between a cassette bay's
 * screen position and its corresponding cassette icon in the bottom macOS Dock.
 */
export function computeGenieVector(
  bayCenterXPct: number,
  bayCenterYPct: number,
  dockIndex: number,
  totalDockItems: number = REALITY_DOCK_CASSETTES.length,
): GenieVector {
  const safeCount = Math.max(1, totalDockItems);
  const clampedIdx = Math.max(0, Math.min(safeCount - 1, dockIndex));
  // Dock spans centered 26%..74% of viewport width at y = 89%
  const dockStartX = 27;
  const dockEndX = 73;
  const dockXPct =
    safeCount === 1
      ? 50
      : dockStartX + ((dockEndX - dockStartX) * (clampedIdx + 0.5)) / safeCount;
  const dockYPct = 89;

  const dxPct = Number((dockXPct - bayCenterXPct).toFixed(2));
  const dyPct = Number(Math.max(14, dockYPct - bayCenterYPct).toFixed(2));
  const skewDeg = Number(Math.max(-18, Math.min(18, dxPct * 0.28)).toFixed(2));

  return {
    dxPct,
    dyPct,
    skewDeg,
    dockXPct: Number(dockXPct.toFixed(2)),
  };
}

/**
 * Normalized elevation facade rectangle on the source 16:9 image (0-100%)
 * with optional CSS perspective tilt so cassettes sit cleanly on 3/4 and straight facades.
 */
export interface RealityFacadePlane {
  /** Which wall side of the house is shown along this primary elevation */
  wallSide: WallSide;
  /** Left edge X% on the 16:9 source image */
  leftPct: number;
  /** Width % on the 16:9 source image */
  widthPct: number;
  /** Top Y% of the Roof Cassette band */
  roofTopPct: number;
  /** Height % of the Roof Cassette band */
  roofHeightPct: number;
  /** Top Y% of the Upper Clerestory (50×26") band */
  upperTopPct: number;
  /** Height % of the Upper Clerestory band */
  upperHeightPct: number;
  /** Top Y% of the Lower Wall (50×90"/98") band */
  lowerTopPct: number;
  /** Height % of the Lower Wall band */
  lowerHeightPct: number;
  /** Top Y% of the Floor Cassette (50" FL) band */
  floorTopPct: number;
  /** Height % of the Floor Cassette band */
  floorHeightPct: number;
  /** Optional 3D perspective skewY (degrees) matching camera vanishing line */
  skewYDeg: number;
  /** Optional subtle perspective Y-rotation (degrees) for 3/4 angled walls */
  rotateYDeg: number;
  /** Whether the photo is an elevated aerial view (highlights Roof cassettes prominently) */
  isAerial?: boolean;
  /** Whether the photo is twilight/blue-hour (adds warm interior backlit glow to glass/louver bays) */
  isDusk?: boolean;
  /** True when the elevation plane locks directly onto the unblurred real architectural photograph */
  photoLocked?: boolean;
  /** Exact 4-corner perspective destination quad in 0..100% source 16:9 image space for CSS matrix3d homography */
  quad?: Quad2D;
  /** Transform origin for 3D perspective lock (defaults to 'left center') */
  transformOrigin?: 'left center' | 'right center';
  /** Optional calibrated adjacent flank wall visible in 3/4 hero views */
  secondaryPlane?: Omit<RealityFacadePlane, 'secondaryPlane'>;
}

export interface PresetRealityCapability {
  presetId: PresetId;
  photoLabel: string;
  hasFullOrbitPhotos: boolean;
  hasDualWallPhoto: boolean;
  photographedSides: readonly WallSide[];
}

export function getPresetRealityCapability(presetId: PresetId): PresetRealityCapability {
  switch (presetId) {
    case 'base':
      return {
        presetId,
        photoLabel: '13-Angle Street View',
        hasFullOrbitPhotos: true,
        hasDualWallPhoto: true,
        photographedSides: ['front', 'left', 'rear', 'right'],
      };
    case 'square-40':
      return {
        presetId,
        photoLabel: 'Photo Tour + CAD',
        hasFullOrbitPhotos: false,
        hasDualWallPhoto: false,
        photographedSides: ['front'],
      };
    case 'mini':
    case 'hall':
      return {
        presetId,
        photoLabel: 'Photo Tour + CAD',
        hasFullOrbitPhotos: false,
        hasDualWallPhoto: false,
        photographedSides: ['front'],
      };
    case 'front':
    case 'one-piece':
    default:
      return {
        presetId,
        photoLabel: presetId === 'front' ? 'Photo Tour + CAD' : 'Studio Plinth Photo',
        hasFullOrbitPhotos: false,
        hasDualWallPhoto: false,
        photographedSides: presetId === 'front' ? ['front'] : [],
      };
  }
}

/**
 * Returns calibrated 4-corner perspective elevation plane bounds for ANY architectural preset
 * and calibrated photographic Street View station.
 */
export function getRealityFacadePlane(
  presetId: PresetId,
  stationId: string,
  viewMode: string,
  activeSideOverride?: WallSide,
): RealityFacadePlane | null {
  if (viewMode === 'inside') return null;

  // Base 9×6 Compound — 4-corner quads mapped directly onto verified architectural photographs.
  if (presetId === 'base') {
    if (stationId === 'hero-0' && viewMode !== 'dusk') {
      return {
        wallSide: 'front',
        leftPct: 43.1,
        widthPct: 48.9,
        roofTopPct: 49.4,
        roofHeightPct: 4.0,
        upperTopPct: 53.4,
        upperHeightPct: 5.4,
        lowerTopPct: 58.8,
        lowerHeightPct: 15.6,
        floorTopPct: 74.4,
        floorHeightPct: 2.8,
        skewYDeg: 0,
        rotateYDeg: 0,
        photoLocked: true,
        quad: {
          tl: [43.1, 49.4],
          tr: [92.0, 49.4],
          br: [92.0, 76.4],
          bl: [43.1, 76.4],
        },
      };
    }

    if (stationId === 'front-closeup') {
      return {
        wallSide: 'front',
        leftPct: 21.6,
        widthPct: 67.6,
        roofTopPct: 41.2,
        roofHeightPct: 7.4,
        upperTopPct: 48.6,
        upperHeightPct: 8.6,
        lowerTopPct: 57.2,
        lowerHeightPct: 21.4,
        floorTopPct: 78.6,
        floorHeightPct: 3.0,
        skewYDeg: 0,
        rotateYDeg: 0,
        photoLocked: true,
        quad: {
          tl: [21.6, 41.2],
          tr: [89.2, 41.2],
          br: [89.2, 81.6],
          bl: [21.6, 81.6],
        },
      };
    }

    if (viewMode === 'dusk' || stationId === 'front-90') {
      const isDusk = viewMode === 'dusk';
      return {
        wallSide: 'front',
        leftPct: 43.1,
        widthPct: 48.9,
        roofTopPct: 49.4,
        roofHeightPct: 4.0,
        upperTopPct: 53.4,
        upperHeightPct: 5.4,
        lowerTopPct: 58.8,
        lowerHeightPct: 15.6,
        floorTopPct: 74.4,
        floorHeightPct: 2.8,
        skewYDeg: 0,
        rotateYDeg: 0,
        isDusk,
        photoLocked: true,
        quad: {
          tl: [43.1, 49.4],
          tr: [92.0, 49.4],
          br: [92.0, 76.4],
          bl: [43.1, 76.4],
        },
      };
    }

    if (stationId === 'east-90') {
      return {
        wallSide: 'right',
        leftPct: 12.6,
        widthPct: 75.2,
        roofTopPct: 22.0,
        roofHeightPct: 11.5,
        upperTopPct: 33.5,
        upperHeightPct: 11.5,
        lowerTopPct: 45.0,
        lowerHeightPct: 35.5,
        floorTopPct: 80.5,
        floorHeightPct: 4.5,
        skewYDeg: 0,
        rotateYDeg: 0,
        photoLocked: true,
        quad: {
          tl: [12.6, 22.0],
          tr: [87.8, 22.0],
          br: [87.8, 85.0],
          bl: [12.6, 85.0],
        },
      };
    }

    if (stationId === 'rear-180') {
      return {
        wallSide: 'rear',
        leftPct: 12.0,
        widthPct: 62.4,
        roofTopPct: 31.5,
        roofHeightPct: 16.5,
        upperTopPct: 48.0,
        upperHeightPct: 8.5,
        lowerTopPct: 56.5,
        lowerHeightPct: 25.5,
        floorTopPct: 82.0,
        floorHeightPct: 3.0,
        skewYDeg: 0,
        rotateYDeg: 0,
        photoLocked: true,
        quad: {
          tl: [12.0, 31.5],
          tr: [74.4, 31.5],
          br: [74.4, 85.0],
          bl: [12.0, 85.0],
        },
      };
    }

    if (stationId === 'aerial-270' || viewMode === 'aerial') {
      const aerialFlankPlane: Omit<RealityFacadePlane, 'secondaryPlane'> = {
        wallSide: 'left',
        leftPct: 52.8,
        widthPct: 16.8,
        roofTopPct: 38.0,
        roofHeightPct: 8.2,
        upperTopPct: 46.2,
        upperHeightPct: 6.8,
        lowerTopPct: 53.0,
        lowerHeightPct: 24.5,
        floorTopPct: 77.5,
        floorHeightPct: 3.7,
        skewYDeg: 0,
        rotateYDeg: 0,
        isAerial: true,
        photoLocked: true,
        quad: {
          tl: [52.8, 46.8],
          tr: [69.6, 38.0],
          br: [69.6, 63.2],
          bl: [52.8, 81.2],
        },
      };
      return {
        wallSide: 'rear',
        leftPct: 13.2,
        widthPct: 39.6,
        roofTopPct: 40.5,
        roofHeightPct: 5.7,
        upperTopPct: 46.2,
        upperHeightPct: 6.8,
        lowerTopPct: 53.0,
        lowerHeightPct: 24.5,
        floorTopPct: 77.5,
        floorHeightPct: 3.7,
        skewYDeg: 0,
        rotateYDeg: 0,
        isAerial: true,
        photoLocked: true,
        quad: {
          tl: [13.2, 40.5],
          tr: [52.8, 46.8],
          br: [52.8, 81.2],
          bl: [13.4, 70.0],
        },
        secondaryPlane: aerialFlankPlane,
      };
    }
  }

  const side: WallSide = activeSideOverride ?? 'front';

  switch (presetId) {
    case 'one-piece':
      return null; // Always rendered cleanly in Live 3D / clean photo toggle
    case 'mini':
      if (side !== 'front') return null; // Right/Rear/Left seamlessly render Live 3D elevation
      return {
        wallSide: 'front',
        leftPct: 25.2,
        widthPct: 49.6,
        roofTopPct: 23.8,
        roofHeightPct: 8.2,
        upperTopPct: 32.0,
        upperHeightPct: 11.2,
        lowerTopPct: 43.2,
        lowerHeightPct: 35.8,
        floorTopPct: 79.0,
        floorHeightPct: 3.5,
        skewYDeg: 0,
        rotateYDeg: 0,
        isDusk: viewMode === 'dusk',
        photoLocked: true,
        quad: {
          tl: [25.2, 23.8],
          tr: [74.8, 23.8],
          br: [74.8, 82.5],
          bl: [25.2, 82.5],
        },
      };
    case 'front':
      if (side !== 'front') return null;
      return {
        wallSide: 'front',
        leftPct: 9.0,
        widthPct: 82.0,
        roofTopPct: 17.5,
        roofHeightPct: 6.5,
        upperTopPct: 24.0,
        upperHeightPct: 14.2,
        lowerTopPct: 38.2,
        lowerHeightPct: 49.0,
        floorTopPct: 87.2,
        floorHeightPct: 4.3,
        skewYDeg: 0,
        rotateYDeg: 0,
        isDusk: viewMode === 'dusk',
        photoLocked: true,
        quad: {
          tl: [9.0, 17.5],
          tr: [91.0, 17.5],
          br: [91.0, 91.5],
          bl: [9.0, 91.5],
        },
      };
    case 'hall':
      if (side !== 'front') return null; // Right/Rear/Left seamlessly render Live 3D elevation
      return {
        wallSide: 'front',
        leftPct: 12.2,
        widthPct: 75.4,
        roofTopPct: 25.0,
        roofHeightPct: 9.0,
        upperTopPct: 34.0,
        upperHeightPct: 12.8,
        lowerTopPct: 46.8,
        lowerHeightPct: 33.7,
        floorTopPct: 80.5,
        floorHeightPct: 4.5,
        skewYDeg: 0,
        rotateYDeg: 0,
        isDusk: viewMode === 'dusk',
        photoLocked: true,
        quad: {
          tl: [12.2, 25.0],
          tr: [87.6, 25.0],
          br: [87.6, 85.0],
          bl: [12.2, 85.0],
        },
      };
    case 'square-40':
    default:
      if (side !== 'front') return null;
      return {
        wallSide: 'front',
        leftPct: 16.4,
        widthPct: 67.2,
        roofTopPct: 28.5,
        roofHeightPct: 7.0,
        upperTopPct: 35.5,
        upperHeightPct: 8.7,
        lowerTopPct: 44.2,
        lowerHeightPct: 34.2,
        floorTopPct: 78.4,
        floorHeightPct: 3.1,
        skewYDeg: 0,
        rotateYDeg: 0,
        isDusk: viewMode === 'dusk',
        photoLocked: true,
        quad: {
          tl: [16.4, 28.5],
          tr: [83.6, 28.5],
          br: [83.6, 81.5],
          bl: [16.4, 81.5],
        },
      };
  }
}

/**
 * Keeps upperWalls, roofBays, and floorBays 100% length-synchronized whenever
 * a configuration is resized or loaded from a legacy payload.
 */
export function syncAllCassetteArrays(config: ConfigState): {
  upperWalls: Record<WallSide, UpperBayType[]>;
  roofBays: RoofBayType[];
  floorBays: FloorBayType[];
} {
  return {
    upperWalls: normalizeUpperWalls(config.walls, config.upperWalls),
    roofBays: normalizeRoofBays(config.walls.front.length, config.roofBays),
    floorBays: normalizeFloorBays(config.walls.front.length, config.floorBays),
  };
}
