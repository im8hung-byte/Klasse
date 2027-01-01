# HILLSIDE PARCEL SLOPE & SITE-FIT VALIDATION

This record verifies the Interactive Hillside Parcel Slope & Site-Fit Checker (`src/lib/siteFitEngine.ts`, `src/components/HillsideSiteFitChecker.tsx`, and `GET /api/site/elevation`).

## 1. Geometric & Engineering Screening Rules

- **Parcel & Setback Geometry:** User enters parcel width, parcel depth, and individual front/rear/left/right setbacks. Engine computes exact `buildableWidthFt` and `buildableDepthFt` and evaluates clearances on all four edges after applying building placement offsets (`offsetXFt`, `offsetYFt`) and building orientation (`orientationDeg`).
- **Rotation Envelope Math:** Effective rotated bounding box uses `effectiveW = W·|cos θ| + D·|sin θ|` and `effectiveD = W·|sin θ| + D·|cos θ|`. For example, rotating `Residence 9×6` (`37.5 × 25.0 ft`) by `90°` swaps its footprint to `25.0 × 37.5 ft`, allowing clean fit within a `45 ft`-wide lot with `8 ft` side setbacks (`29 ft` buildable width).
- **Slope Calculation:** Computes `elevationDiffFt = |highElevationFt - lowElevationFt|`, `slopePercent = (elevationDiffFt / elevationRunFt) × 100`, and `slopeDegrees = atan(elevationDiffFt / elevationRunFt) × 180 / π`, classifying parcels into Gentle (`< 8°`), Moderate Hillside (`8–15°`), Steep Ridge (`15–22°`), or Extreme (`> 22°`).
- **Bounded Public SRTM 30m Elevation Lookup (`GET /api/site/elevation`):**
  - Strictly validates coordinates within Jamaica geographic bounds (`17.65° <= lat <= 18.60°`, `-78.45° <= lng <= -76.10°`). Out-of-bounds coordinates are rejected with HTTP `400`.
  - Queries only the hardcoded public `https://api.open-elevation.com/api/v1/lookup` endpoint (zero user-controlled hosts — SSRF-safe) with a 4.5-second timeout and graceful degradation to manual/survey entry if offline.
- **Explicit Engineering & Legal Disclaimers:** Every on-screen screening card and Page 2 of the PDF proposal explicitly states that output is a **Preliminary Site Screening** only and never replaces a Commissioned Land Surveyor (CLS) boundary survey, geotechnical soil investigation, PEJ-stamped structural foundation engineering, or KSAMC / Municipal Corporation building permit.

## 2. Automated & Live Verification Results

| Check | Test Source | Result |
| --- | --- | --- |
| Clear setback fit on 65×85 ft parcel for Residence 9×6 (`PRELIMINARY FIT`, 0 conflicts) | `src/lib/expansionEngines.test.ts` | **PASS** |
| 90° rotation bounding swap (`37.5×25.0` -> `25.0×37.5`) resolves width conflict on 45×70 ft parcel | `src/lib/expansionEngines.test.ts` | **PASS** |
| Undersized 38×40 ft lot triggers `CONFLICT` with specific setback violation messages | `src/lib/expansionEngines.test.ts` | **PASS** |
| Out-of-bounds coordinates (`lat=51.5, lng=-0.12`) rejected with HTTP `400` on `/api/site/elevation` | `server/backend.test.ts` | **PASS** |
| Live interactive Site-Fit Checker renders cleanly in Reality Studio (`tab-site`, `hillside-site-fit-checker`) | `scripts/e2e-verify.mjs` | **PASS** |
