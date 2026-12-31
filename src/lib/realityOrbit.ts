/**
 * Pure orbital turntable mathematics for the Tesla-style Reality View 360° studio.
 * Decoupled from React/DOM so frame blending, angular wrap-around, snapping,
 * parallax offsets, and bay hotspot projection can be deterministically unit-tested.
 */

export interface OrbitStation {
  id: string;
  angleDeg: number;
}

export interface OrbitBlendResult {
  primaryIndex: number;
  secondaryIndex: number;
  /** Blend progress from primaryIndex (0) toward secondaryIndex (1) */
  blend: number;
  /** Normalized angular offset (-1..1) used for subtle 3D optical parallax drift */
  parallaxRatio: number;
  /** Nearest station index for HUD readout & keyboard stepping */
  nearestIndex: number;
}

/**
 * Normalizes any angle in degrees cleanly into the [0, 360) range.
 */
export function normalizeAngleDeg(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Computes shortest signed angular delta from `fromDeg` to `toDeg` in (-180, 180].
 */
export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  const a = normalizeAngleDeg(fromDeg);
  const b = normalizeAngleDeg(toDeg);
  let diff = b - a;
  if (diff > 180) diff -= 360;
  if (diff <= -180) diff += 360;
  return diff;
}

/**
 * Given a continuous orbital angle (0..360) and a sorted list of calibrated orbital stations,
 * returns the two surrounding real-life plates, smoothstep blend weight, subtle optical parallax,
 * and nearest snapped station index.
 */
export function computeOrbitBlend(
  angleDeg: number,
  stations: readonly OrbitStation[],
): OrbitBlendResult {
  if (stations.length === 0) {
    return {
      primaryIndex: 0,
      secondaryIndex: 0,
      blend: 0,
      parallaxRatio: 0,
      nearestIndex: 0,
    };
  }
  if (stations.length === 1) {
    return {
      primaryIndex: 0,
      secondaryIndex: 0,
      blend: 0,
      parallaxRatio: 0,
      nearestIndex: 0,
    };
  }

  const norm = normalizeAngleDeg(angleDeg);
  const n = stations.length;

  let primaryIndex = n - 1;
  let secondaryIndex = 0;

  for (let i = 0; i < n; i++) {
    const curr = normalizeAngleDeg(stations[i].angleDeg);
    const next = normalizeAngleDeg(stations[(i + 1) % n].angleDeg);
    if (i < n - 1) {
      if (norm >= curr && norm < next) {
        primaryIndex = i;
        secondaryIndex = i + 1;
        break;
      }
    } else {
      // Wrap-around segment from last station across 360° -> 0°
      primaryIndex = i;
      secondaryIndex = 0;
    }
  }

  const startDeg = normalizeAngleDeg(stations[primaryIndex].angleDeg);
  const rawEndDeg = normalizeAngleDeg(stations[secondaryIndex].angleDeg);
  const spanDeg = rawEndDeg > startDeg ? rawEndDeg - startDeg : rawEndDeg + 360 - startDeg;
  const elapsedDeg = norm >= startDeg ? norm - startDeg : norm + 360 - startDeg;
  const linearT = spanDeg > 0.0001 ? Math.max(0, Math.min(1, elapsedDeg / spanDeg)) : 0;

  // Smoothstep optical crossfade curve so photos dwell crisp near exact angles and glide smoothly between
  const smoothBlend = linearT * linearT * (3 - 2 * linearT);

  // Nearest station for crisp HUD metadata & bay hotspot visibility
  let nearestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(shortestAngleDeltaDeg(norm, stations[i].angleDeg));
    if (d < bestDist) {
      bestDist = d;
      nearestIndex = i;
    }
  }

  // Optical parallax ratio (-0.5..+0.5) centered on each segment
  const parallaxRatio = linearT - 0.5;

  return {
    primaryIndex,
    secondaryIndex,
    blend: smoothBlend,
    parallaxRatio,
    nearestIndex,
  };
}

/**
 * Returns the target snap angle (nearest calibrated photographic station) when a user releases drag.
 */
export function getNearestStationAngle(
  angleDeg: number,
  stations: readonly OrbitStation[],
): number {
  if (stations.length === 0) return 0;
  const { nearestIndex } = computeOrbitBlend(angleDeg, stations);
  return normalizeAngleDeg(stations[nearestIndex].angleDeg);
}

/**
 * Steps cleanly to the previous or next orbital station around the 360° loop.
 */
export function stepOrbitStation(
  currentAngleDeg: number,
  direction: 1 | -1,
  stations: readonly OrbitStation[],
): number {
  if (stations.length === 0) return 0;
  const { nearestIndex } = computeOrbitBlend(currentAngleDeg, stations);
  const nextIndex = (nearestIndex + direction + stations.length) % stations.length;
  return normalizeAngleDeg(stations[nextIndex].angleDeg);
}

/**
 * Computes evenly distributed 2D screen percentages (x%, y%) for interactive lower bay pins
 * along a photographed facade elevation line.
 */
export function computeFacadeBayPinCoords(
  bayCount: number,
  bounds: { startX: number; endX: number; startY: number; endY: number },
): { index: number; xPct: number; yPct: number }[] {
  const count = Math.max(1, bayCount);
  const coords: { index: number; xPct: number; yPct: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : (i + 0.5) / count;
    coords.push({
      index: i,
      xPct: Number((bounds.startX + (bounds.endX - bounds.startX) * t).toFixed(2)),
      yPct: Number((bounds.startY + (bounds.endY - bounds.startY) * t).toFixed(2)),
    });
  }
  return coords;
}

/**
 * Clamps optical zoom level cleanly between 1.0x and 2.4x.
 */
export function clampZoomLevel(zoom: number): number {
  return Math.max(1, Math.min(2.4, Number(zoom.toFixed(2))));
}

/**
 * Converts accumulated horizontal drag distance (px) into deterministic discrete
 * station steps so dragging a photographic 360° turntable never flickers, flings, or drifts.
 */
export function computeDragStationStep(
  accumulatedDxPx: number,
  stepPx: number,
): { steps: number; remainderPx: number } {
  const safeStep = Math.max(24, stepPx);
  const steps =
    accumulatedDxPx >= 0
      ? Math.floor(accumulatedDxPx / safeStep)
      : Math.ceil(accumulatedDxPx / safeStep);
  const remainderPx = accumulatedDxPx - steps * safeStep;
  return { steps, remainderPx };
}

/**
 * Computes exact mathematically safe pan percentage for `scale(zoom) translate3d(panX%, panY%, 0)`
 * so the zoomed image can never expose dark background edges outside the frame.
 */
export function clampPanPercent(panPct: number, zoom: number): number {
  if (zoom <= 1.01) return 0;
  const maxPan = ((zoom - 1) / (2 * zoom)) * 100;
  return Math.max(-maxPan, Math.min(maxPan, Number(panPct.toFixed(3))));
}

/**
 * Projects a normalized (0–100%) coordinate on a source photograph (default 16:9)
 * into exact visible viewport percentages inside an `object-cover` container of arbitrary aspect ratio.
 */
export function projectImageCoordToCoverViewport(
  imgXPct: number,
  imgYPct: number,
  containerW: number,
  containerH: number,
  imageAspect = 16 / 9,
): { xPct: number; yPct: number; visible: boolean } {
  if (containerW <= 0 || containerH <= 0) {
    return { xPct: imgXPct, yPct: imgYPct, visible: true };
  }
  const containerAspect = containerW / containerH;
  let xPct = imgXPct;
  let yPct = imgYPct;

  if (containerAspect < imageAspect) {
    // Container is taller/narrower than image: height matches, left & right edges are cropped symmetrically
    const renderedWidthRatio = imageAspect / containerAspect;
    const cropEachSide = (renderedWidthRatio - 1) / 2;
    xPct = ((imgXPct / 100) * renderedWidthRatio - cropEachSide) * 100;
  } else if (containerAspect > imageAspect) {
    // Container is wider than image: width matches, top & bottom edges are cropped symmetrically
    const renderedHeightRatio = containerAspect / imageAspect;
    const cropEachSide = (renderedHeightRatio - 1) / 2;
    yPct = ((imgYPct / 100) * renderedHeightRatio - cropEachSide) * 100;
  }

  const visible = xPct >= 3 && xPct <= 97 && yPct >= 6 && yPct <= 94;
  return {
    xPct: Number(xPct.toFixed(2)),
    yPct: Number(yPct.toFixed(2)),
    visible,
  };
}

export type Point2D = readonly [number, number];

export interface Quad2D {
  tl: Point2D;
  tr: Point2D;
  br: Point2D;
  bl: Point2D;
}

/**
 * Projects a 4-corner image-space quad (0..100% of a source photograph) into
 * container pixel coordinates inside an `object-cover` viewport.
 */
export function projectQuadToCoverViewportPx(
  quadPct: Quad2D,
  containerW: number,
  containerH: number,
  imageAspect = 16 / 9,
): { tl: Point2D; tr: Point2D; br: Point2D; bl: Point2D } {
  const mapPt = (pt: Point2D): Point2D => {
    const projected = projectImageCoordToCoverViewport(
      pt[0],
      pt[1],
      containerW,
      containerH,
      imageAspect,
    );
    return [
      (projected.xPct / 100) * containerW,
      (projected.yPct / 100) * containerH,
    ];
  };
  return {
    tl: mapPt(quadPct.tl),
    tr: mapPt(quadPct.tr),
    br: mapPt(quadPct.br),
    bl: mapPt(quadPct.bl),
  };
}

function solveLinear8x8(matrix: number[][], rhs: number[]): number[] | null {
  const n = 8;
  const a = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(a[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(a[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmp;
    }

    const pivot = a[col][col];
    for (let c = col; c <= n; c++) a[col][c] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        a[r][c] -= factor * a[col][c];
      }
    }
  }

  return a.map((row) => row[n]);
}

/**
 * Computes the exact CSS `matrix3d(...)` projective homography mapping a local
 * rectangle of dimensions `(srcW, srcH)` anchored at `transform-origin: 0 0`
 * onto any arbitrary convex 4-corner destination quad in viewport pixels.
 */
export function computeHomographyMatrix3d(
  srcW: number,
  srcH: number,
  dst: { tl: Point2D; tr: Point2D; br: Point2D; bl: Point2D },
): string | null {
  if (srcW <= 1 || srcH <= 1) return null;

  const srcPts: Point2D[] = [
    [0, 0],
    [srcW, 0],
    [srcW, srcH],
    [0, srcH],
  ];
  const dstPts: Point2D[] = [dst.tl, dst.tr, dst.br, dst.bl];

  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = srcPts[i];
    const [dx, dy] = dstPts[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const h = solveLinear8x8(A, b);
  if (!h || h.some((v) => !Number.isFinite(v))) return null;

  const [h11, h12, h13, h21, h22, h23, h31, h32] = h;
  // Column-major 4x4 CSS matrix3d representation
  const fmt = (n: number) => (Math.abs(n) < 1e-9 ? '0' : n.toFixed(6));
  return `matrix3d(${fmt(h11)}, ${fmt(h21)}, 0, ${fmt(h31)}, ${fmt(h12)}, ${fmt(h22)}, 0, ${fmt(h32)}, 0, 0, 1, 0, ${fmt(h13)}, ${fmt(h23)}, 0, 1)`;
}


