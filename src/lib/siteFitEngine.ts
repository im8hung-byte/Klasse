/**
 * Pure geometric engine for Preliminary Hillside Parcel Slope & Site-Fit Screening.
 * Computes exact setback clearances, rotated footprint bounding envelopes, slope grade
 * from verified or user-entered elevation differences, and explicit engineering warnings.
 * Never fabricates legal boundaries, soil reports, or building permits.
 */

export type SlopeDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface ParcelSiteInputs {
  parcelLabel: string;
  parish: string;
  widthFt: number;
  depthFt: number;
  setbackFrontFt: number;
  setbackRearFt: number;
  setbackLeftFt: number;
  setbackRightFt: number;
  /** High point elevation in feet above sea level (surveyed or DEM-sampled) */
  highElevationFt: number;
  /** Low point elevation in feet above sea level */
  lowElevationFt: number;
  /** Horizontal distance (ft) between high and low elevation sample points */
  elevationRunFt: number;
  slopeDirection: SlopeDirection;
  /** Building center offset from parcel center in feet */
  offsetXFt: number;
  offsetYFt: number;
  /** Building rotation in degrees (0, 90, 180, 270 or custom) */
  orientationDeg: number;
  /** Road access width in feet */
  accessRoadWidthFt: number;
  elevationSource: 'user-survey' | 'srtm-dem-30m' | 'parcel-reference';
}

export interface SiteFitConflict {
  side: 'front' | 'rear' | 'left' | 'right' | 'slope' | 'access';
  severity: 'conflict' | 'warning';
  message: string;
}

export interface SiteFitEvaluation {
  houseWidthFt: number;
  houseDepthFt: number;
  effectiveFootprintWidthFt: number;
  effectiveFootprintDepthFt: number;
  buildableWidthFt: number;
  buildableDepthFt: number;
  clearancesFt: {
    front: number;
    rear: number;
    left: number;
    right: number;
  };
  elevationDiffFt: number;
  slopePercent: number;
  slopeDegrees: number;
  slopeClassification: 'Gentle (< 8°)' | 'Moderate Hillside (8–15°)' | 'Steep Ridge (15–22°)' | 'Extreme (> 22°)';
  fitStatus: 'PRELIMINARY FIT' | 'TIGHT CLEARANCE' | 'CONFLICT';
  conflicts: SiteFitConflict[];
  recommendedFoundation: string;
  requiredProfessionalReviews: string[];
  dataQualification: string;
}

export function evaluateParcelSiteFit(
  parcel: ParcelSiteInputs,
  houseWidthFt: number,
  houseDepthFt: number,
): SiteFitEvaluation {
  const safeW = Math.max(15, Number(parcel.widthFt) || 60);
  const safeD = Math.max(15, Number(parcel.depthFt) || 80);
  const sbFront = Math.max(0, Number(parcel.setbackFrontFt) || 0);
  const sbRear = Math.max(0, Number(parcel.setbackRearFt) || 0);
  const sbLeft = Math.max(0, Number(parcel.setbackLeftFt) || 0);
  const sbRight = Math.max(0, Number(parcel.setbackRightFt) || 0);

  const buildableWidthFt = Math.max(0, Number((safeW - sbLeft - sbRight).toFixed(1)));
  const buildableDepthFt = Math.max(0, Number((safeD - sbFront - sbRear).toFixed(1)));

  const rad = ((parcel.orientationDeg % 360) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));

  const effectiveFootprintWidthFt = Number((houseWidthFt * cos + houseDepthFt * sin).toFixed(1));
  const effectiveFootprintDepthFt = Number((houseWidthFt * sin + houseDepthFt * cos).toFixed(1));

  // Parcel coordinate system: X in [0, safeW], Y in [0, safeD] where Y=0 is Rear (North) and Y=safeD is Front (South)
  const centerX = safeW / 2 + (Number(parcel.offsetXFt) || 0);
  const centerY = safeD / 2 + (Number(parcel.offsetYFt) || 0);

  const minX = centerX - effectiveFootprintWidthFt / 2;
  const maxX = centerX + effectiveFootprintWidthFt / 2;
  const minY = centerY - effectiveFootprintDepthFt / 2;
  const maxY = centerY + effectiveFootprintDepthFt / 2;

  const clearancesFt = {
    left: Number((minX - sbLeft).toFixed(1)),
    right: Number((safeW - sbRight - maxX).toFixed(1)),
    rear: Number((minY - sbRear).toFixed(1)),
    front: Number((safeD - sbFront - maxY).toFixed(1)),
  };

  const elevationDiffFt = Math.max(
    0,
    Number(Math.abs((Number(parcel.highElevationFt) || 0) - (Number(parcel.lowElevationFt) || 0)).toFixed(1)),
  );
  const runFt = Math.max(10, Number(parcel.elevationRunFt) || safeD);
  const slopeRatio = elevationDiffFt / runFt;
  const slopePercent = Number((slopeRatio * 100).toFixed(1));
  const slopeDegrees = Number(((Math.atan(slopeRatio) * 180) / Math.PI).toFixed(1));

  let slopeClassification: SiteFitEvaluation['slopeClassification'] = 'Gentle (< 8°)';
  if (slopeDegrees >= 22) slopeClassification = 'Extreme (> 22°)';
  else if (slopeDegrees >= 15) slopeClassification = 'Steep Ridge (15–22°)';
  else if (slopeDegrees >= 8) slopeClassification = 'Moderate Hillside (8–15°)';

  const conflicts: SiteFitConflict[] = [];
  if (clearancesFt.left < 0) {
    conflicts.push({
      side: 'left',
      severity: 'conflict',
      message: `Encroaches ${Math.abs(clearancesFt.left)} ft into left side setback (${sbLeft} ft required).`,
    });
  }
  if (clearancesFt.right < 0) {
    conflicts.push({
      side: 'right',
      severity: 'conflict',
      message: `Encroaches ${Math.abs(clearancesFt.right)} ft into right side setback (${sbRight} ft required).`,
    });
  }
  if (clearancesFt.front < 0) {
    conflicts.push({
      side: 'front',
      severity: 'conflict',
      message: `Encroaches ${Math.abs(clearancesFt.front)} ft into front setback (${sbFront} ft required).`,
    });
  }
  if (clearancesFt.rear < 0) {
    conflicts.push({
      side: 'rear',
      severity: 'conflict',
      message: `Encroaches ${Math.abs(clearancesFt.rear)} ft into rear setback (${sbRear} ft required).`,
    });
  }

  if (slopeDegrees >= 22) {
    conflicts.push({
      side: 'slope',
      severity: 'conflict',
      message: `Slope (${slopeDegrees}° / ${slopePercent}%) exceeds standard timber pier limits; structural retaining wall & geotechnical engineering mandatory.`,
    });
  } else if (slopeDegrees >= 15) {
    conflicts.push({
      side: 'slope',
      severity: 'warning',
      message: `Steep hillside (${slopeDegrees}° / ${slopePercent}%) requires stepped concrete piers, hillside drainage swales, and PEJ geotechnical review.`,
    });
  }

  if (parcel.accessRoadWidthFt > 0 && parcel.accessRoadWidthFt < 10) {
    conflicts.push({
      side: 'access',
      severity: 'warning',
      message: `Access lane (${parcel.accessRoadWidthFt} ft) is narrower than 18-ft flatbed staging; 2-person hand-carry relay required from nearest drop point.`,
    });
  }

  const hasConflict = conflicts.some((c) => c.severity === 'conflict');
  const minClearance = Math.min(
    clearancesFt.left,
    clearancesFt.right,
    clearancesFt.front,
    clearancesFt.rear,
  );
  const fitStatus: SiteFitEvaluation['fitStatus'] = hasConflict
    ? 'CONFLICT'
    : minClearance < 3 || conflicts.length > 0
      ? 'TIGHT CLEARANCE'
      : 'PRELIMINARY FIT';

  const recommendedFoundation =
    slopeDegrees < 6
      ? 'Continuous reinforced concrete block curb or 4" thickened-edge slab on compacted marl.'
      : slopeDegrees < 15
        ? 'Stepped reinforced concrete block curb or 50"×49" pier-and-beam grid with ply floor cassettes.'
        : 'Engineered stepped concrete piers with deep tie-beams and uphill French drainage swale (PEJ stamped).';

  const requiredProfessionalReviews = [
    'Commissioned Land Surveyor boundary & topographic survey (confirming legal beacons and parish setbacks).',
    'Local Municipal Corporation (KSAMC / Parish Council) planning & building permit verification.',
  ];
  if (slopeDegrees >= 10) {
    requiredProfessionalReviews.push(
      'Geotechnical soil bearing & slope stability assessment for hillside footings and stormwater runoff.',
    );
  }
  if (slopeDegrees >= 15 || houseWidthFt * houseDepthFt >= 400) {
    requiredProfessionalReviews.push(
      'Licensed Jamaica Professional Engineer (PEJ) structural foundation & wind/seismic anchorage stamp.',
    );
  }

  const sourceDesc =
    parcel.elevationSource === 'user-survey'
      ? 'User-entered site dimensions & elevations'
      : parcel.elevationSource === 'srtm-dem-30m'
        ? 'Public 30m DEM terrain sample (approximate ±5–10m vertical tolerance)'
        : 'Parish hillside reference preset (illustrative screening baseline)';

  return {
    houseWidthFt,
    houseDepthFt,
    effectiveFootprintWidthFt,
    effectiveFootprintDepthFt,
    buildableWidthFt,
    buildableDepthFt,
    clearancesFt,
    elevationDiffFt,
    slopePercent,
    slopeDegrees,
    slopeClassification,
    fitStatus,
    conflicts,
    recommendedFoundation,
    requiredProfessionalReviews,
    dataQualification: `Preliminary Site Screening Only (${sourceDesc}). This geometric check does not verify legal title boundaries, statutory parish setbacks, soil capacity, or municipal buildability.`,
  };
}
