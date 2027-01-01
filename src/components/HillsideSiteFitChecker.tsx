import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  RotateCw,
  ShieldAlert,
} from 'lucide-react';
import { HOUSE_PRESETS, HouseMetrics, PresetId } from '../lib/cassetteMath';
import { PARCEL_PRESETS, ParcelPreset } from '../lib/configShare';
import {
  evaluateParcelSiteFit,
  ParcelSiteInputs,
  SlopeDirection,
} from '../lib/siteFitEngine';
import { api } from '../lib/apiClient';

interface HillsideSiteFitCheckerProps {
  presetId: PresetId;
  metrics: HouseMetrics;
  selectedParcel: ParcelPreset;
  onSelectParcel: (parcel: ParcelPreset) => void;
  onPitchChange?: (pitchDeg: number) => void;
}

const SLOPE_DIRECTIONS: SlopeDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function parseCoords(coordStr: string): { lat: number; lng: number } {
  const m = coordStr.match(/([\d.]+)°\s*N,\s*([\d.]+)°\s*W/i);
  if (m) {
    return { lat: Number(m[1]), lng: -Number(m[2]) };
  }
  return { lat: 18.0462, lng: -76.7689 };
}

export function HillsideSiteFitChecker({
  presetId,
  metrics,
  selectedParcel,
  onSelectParcel,
  onPitchChange,
}: HillsideSiteFitCheckerProps) {
  const preset = HOUSE_PRESETS[presetId];
  const initialCoords = parseCoords(selectedParcel.coordinates);

  const [latInput, setLatInput] = useState<string>(String(initialCoords.lat));
  const [lngInput, setLngInput] = useState<string>(String(initialCoords.lng));
  const [demLoading, setDemLoading] = useState(false);
  const [demNotice, setDemNotice] = useState<string | null>(null);

  const [parcel, setParcel] = useState<ParcelSiteInputs>({
    parcelLabel: selectedParcel.name,
    parish: selectedParcel.parish,
    widthFt: 65,
    depthFt: 85,
    setbackFrontFt: 15,
    setbackRearFt: 10,
    setbackLeftFt: 8,
    setbackRightFt: 8,
    highElevationFt: selectedParcel.elevationFt + 12,
    lowElevationFt: selectedParcel.elevationFt - 12,
    elevationRunFt: 85,
    slopeDirection: 'S',
    offsetXFt: 0,
    offsetYFt: 0,
    orientationDeg: 0,
    accessRoadWidthFt: 12,
    elevationSource: 'parcel-reference',
  });

  const houseW = Math.max(4.2, metrics.frontSpanFt);
  const houseD = Math.max(4.2, metrics.depthSpanFt || 4.2);

  const evaluation = useMemo(
    () => evaluateParcelSiteFit(parcel, houseW, houseD),
    [parcel, houseW, houseD],
  );

  useEffect(() => {
    const roundedSlope = Math.max(0, Math.min(32, Math.round(evaluation.slopeDegrees)));
    onPitchChange?.(roundedSlope);
  }, [evaluation.slopeDegrees, onPitchChange]);

  const applyPreset = (p: ParcelPreset) => {
    onSelectParcel(p);
    const coords = parseCoords(p.coordinates);
    setLatInput(String(coords.lat));
    setLngInput(String(coords.lng));
    const runFt = 85;
    const diffFt = Math.round(Math.tan((p.defaultPitchDeg * Math.PI) / 180) * runFt);
    setParcel((prev) => ({
      ...prev,
      parcelLabel: p.name,
      parish: p.parish,
      highElevationFt: Math.round(p.elevationFt + diffFt / 2),
      lowElevationFt: Math.round(p.elevationFt - diffFt / 2),
      elevationRunFt: runFt,
      elevationSource: 'parcel-reference',
    }));
    onPitchChange?.(p.defaultPitchDeg);
    setDemNotice(null);
  };

  const handleFetchDem = async () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    setDemLoading(true);
    setDemNotice(null);
    try {
      const res = await api.lookupSiteElevation(lat, lng);
      if (res.available && res.highElevationFt != null && res.lowElevationFt != null) {
        const nextHigh = res.highElevationFt;
        const nextLow = res.lowElevationFt;
        const nextRun = res.elevationRunFt ?? 130;
        const slopeDeg = Math.round(
          (Math.atan(Math.abs(nextHigh - nextLow) / Math.max(10, nextRun)) * 180) / Math.PI,
        );
        setParcel((prev) => ({
          ...prev,
          highElevationFt: nextHigh,
          lowElevationFt: nextLow,
          elevationRunFt: nextRun,
          elevationSource: 'srtm-dem-30m',
        }));
        onPitchChange?.(slopeDeg);
      }
      setDemNotice(res.note);
    } catch (err) {
      setDemNotice(err instanceof Error ? err.message : 'Unable to sample elevation.');
    } finally {
      setDemLoading(false);
    }
  };

  // Scaled SVG parcel preview
  const svgW = 540;
  const svgH = 380;
  const pad = 34;
  const scale = Math.min((svgW - pad * 2) / Math.max(20, parcel.widthFt), (svgH - pad * 2) / Math.max(20, parcel.depthFt));
  const lotPxW = parcel.widthFt * scale;
  const lotPxH = parcel.depthFt * scale;
  const lotX = (svgW - lotPxW) / 2;
  const lotY = (svgH - lotPxH) / 2;

  const sbLeftPx = parcel.setbackLeftFt * scale;
  const sbRightPx = parcel.setbackRightFt * scale;
  const sbRearPx = parcel.setbackRearFt * scale;
  const sbFrontPx = parcel.setbackFrontFt * scale;

  const houseCx = lotX + (parcel.widthFt / 2 + parcel.offsetXFt) * scale;
  const houseCy = lotY + (parcel.depthFt / 2 + parcel.offsetYFt) * scale;
  const housePxW = houseW * scale;
  const housePxH = houseD * scale;

  return (
    <div
      data-testid="hillside-site-fit-checker"
      className="rounded-3xl bg-[#FFFFFF] border border-[#E3E5E2] p-5 sm:p-7 space-y-6 shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#EFF1EE] pb-5">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] text-[#8F5B30]">
            Preliminary Site Screening · Setbacks, Orientation &amp; Hillside Slope
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#131314]">
            Hillside Parcel Slope &amp; Site-Fit Checker — {preset.name}
          </h3>
          <p className="text-xs text-[#5E6063] max-w-2xl">
            Test {preset.name} ({houseW} × {houseD} ft) against parcel dimensions, required parish setbacks, orientation, and elevation grade.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {evaluation.fitStatus === 'PRELIMINARY FIT' ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E8F3EC] text-[#1B4332] font-mono text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              PRELIMINARY FIT
            </span>
          ) : evaluation.fitStatus === 'TIGHT CLEARANCE' ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDF3E3] text-[#8F5B30] font-mono text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              TIGHT CLEARANCE / REVIEW
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FCECEB] text-[#9E2A2B] font-mono text-xs font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              CONFLICT DETECTED
            </span>
          )}
        </div>
      </div>

      {/* Parcel Preset Selector + Coordinate DEM Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div>
            <label htmlFor="sitefit-preset" className="block font-mono text-[11px] text-[#5E6063] mb-1">
              Jamaican Ridge Reference Parcel
            </label>
            <select
              id="sitefit-preset"
              value={selectedParcel.id}
              onChange={(e) => {
                const found = PARCEL_PRESETS.find((p) => p.id === e.target.value);
                if (found) applyPreset(found);
              }}
              className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2 text-xs font-medium text-[#131314]"
            >
              {PARCEL_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.parish} · ~{p.elevationFt.toLocaleString()} ft)
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-3.5 space-y-2.5">
            <p className="font-mono text-[10px] text-[#5E6063] inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#8F5B30]" aria-hidden="true" />
              Optional 30m DEM Terrain Elevation Sample (Jamaica Bounds)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.0001"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                aria-label="Parcel latitude"
                className="rounded-lg bg-[#FFFFFF] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
                placeholder="Latitude (e.g. 18.0462)"
              />
              <input
                type="number"
                step="0.0001"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                aria-label="Parcel longitude"
                className="rounded-lg bg-[#FFFFFF] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
                placeholder="Longitude (e.g. -76.7689)"
              />
            </div>
            <button
              type="button"
              onClick={handleFetchDem}
              disabled={demLoading}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-medium hover:bg-[#282A2C] disabled:opacity-50 cursor-pointer"
            >
              {demLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
              Sample Public SRTM Elevation
            </button>
            {demNotice && <p className="text-[11px] text-[#5E6063] leading-relaxed">{demNotice}</p>}
          </div>

          {/* Parcel Dimensions & Setbacks */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lot-width" className="block font-mono text-[10px] text-[#5E6063] mb-1">
                Parcel Width (ft)
              </label>
              <input
                id="lot-width"
                type="number"
                min={20}
                max={400}
                value={parcel.widthFt}
                onChange={(e) =>
                  setParcel((p) => ({ ...p, widthFt: Number(e.target.value) || 20, elevationSource: 'user-survey' }))
                }
                className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2 font-mono text-xs text-[#131314]"
              />
            </div>
            <div>
              <label htmlFor="lot-depth" className="block font-mono text-[10px] text-[#5E6063] mb-1">
                Parcel Depth (ft)
              </label>
              <input
                id="lot-depth"
                type="number"
                min={20}
                max={400}
                value={parcel.depthFt}
                onChange={(e) =>
                  setParcel((p) => ({ ...p, depthFt: Number(e.target.value) || 20, elevationSource: 'user-survey' }))
                }
                className="w-full rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2 font-mono text-xs text-[#131314]"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ['setbackFrontFt', 'Front SB'],
                ['setbackRearFt', 'Rear SB'],
                ['setbackLeftFt', 'Left SB'],
                ['setbackRightFt', 'Right SB'],
              ] as const
            ).map(([key, lbl]) => (
              <div key={key}>
                <label className="block font-mono text-[10px] text-[#5E6063] mb-1">{lbl} (ft)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={parcel[key]}
                  onChange={(e) =>
                    setParcel((p) => ({ ...p, [key]: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2 py-1.5 font-mono text-xs text-[#131314]"
                />
              </div>
            ))}
          </div>

          {/* Surveyed Elevation Spot Inputs */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-mono text-[10px] text-[#5E6063] mb-1">High Elev (ft)</label>
              <input
                type="number"
                value={parcel.highElevationFt}
                onChange={(e) => {
                  const high = Number(e.target.value) || 0;
                  setParcel((p) => ({ ...p, highElevationFt: high, elevationSource: 'user-survey' }));
                }}
                className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-[#5E6063] mb-1">Low Elev (ft)</label>
              <input
                type="number"
                value={parcel.lowElevationFt}
                onChange={(e) => {
                  const low = Number(e.target.value) || 0;
                  setParcel((p) => ({ ...p, lowElevationFt: low, elevationSource: 'user-survey' }));
                }}
                className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-[#5E6063] mb-1">Slope Run (ft)</label>
              <input
                type="number"
                min={10}
                value={parcel.elevationRunFt}
                onChange={(e) =>
                  setParcel((p) => ({ ...p, elevationRunFt: Math.max(10, Number(e.target.value) || 50) }))
                }
                className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] text-[#5E6063] mb-1">Downhill Direction</label>
              <select
                value={parcel.slopeDirection}
                onChange={(e) => setParcel((p) => ({ ...p, slopeDirection: e.target.value as SlopeDirection }))}
                className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
              >
                {SLOPE_DIRECTIONS.map((d) => (
                  <option key={d} value={d}>
                    Slopes toward {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] text-[#5E6063] mb-1">Access Lane Width (ft)</label>
              <input
                type="number"
                min={4}
                max={40}
                value={parcel.accessRoadWidthFt}
                onChange={(e) =>
                  setParcel((p) => ({ ...p, accessRoadWidthFt: Math.max(4, Number(e.target.value) || 10) }))
                }
                className="w-full rounded-lg bg-[#F7F8F7] border border-[#E3E5E2] px-2.5 py-1.5 font-mono text-xs text-[#131314]"
              />
            </div>
          </div>

          {/* Placement & Orientation Controls */}
          <div className="pt-2 border-t border-[#EFF1EE] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-[#5E6063]">
                Building Orientation ({parcel.orientationDeg}°)
              </span>
              <div className="flex items-center gap-1">
                {[0, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setParcel((p) => ({ ...p, orientationDeg: deg }))}
                    className={`px-2 py-1 rounded-full font-mono text-[10px] cursor-pointer ${
                      parcel.orientationDeg === deg
                        ? 'bg-[#131314] text-[#F2F3F1]'
                        : 'bg-[#EFF1EE] text-[#131314]'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setParcel((p) => ({ ...p, orientationDeg: (p.orientationDeg + 15) % 360 }))}
                  className="p-1 rounded-full bg-[#EFF1EE] text-[#131314] cursor-pointer"
                  aria-label="Rotate building 15 degrees"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-[#5E6063] mb-1">
                  Shift West/East ({parcel.offsetXFt >= 0 ? `+${parcel.offsetXFt}` : parcel.offsetXFt} ft)
                </label>
                <input
                  type="range"
                  min={-Math.round(parcel.widthFt / 3)}
                  max={Math.round(parcel.widthFt / 3)}
                  value={parcel.offsetXFt}
                  onChange={(e) => setParcel((p) => ({ ...p, offsetXFt: Number(e.target.value) }))}
                  className="w-full accent-[#131314]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#5E6063] mb-1">
                  Shift Rear/Front ({parcel.offsetYFt >= 0 ? `+${parcel.offsetYFt}` : parcel.offsetYFt} ft)
                </label>
                <input
                  type="range"
                  min={-Math.round(parcel.depthFt / 3)}
                  max={Math.round(parcel.depthFt / 3)}
                  value={parcel.offsetYFt}
                  onChange={(e) => setParcel((p) => ({ ...p, offsetYFt: Number(e.target.value) }))}
                  className="w-full accent-[#131314]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Parcel Diagram + Screening Summary */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#FAFBFA] border border-[#E3E5E2] p-3 overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block"
              role="img"
              aria-label={`Scaled parcel setback and footprint screening diagram for ${preset.name}`}
            >
              {/* Parcel outer boundary */}
              <rect
                x={lotX}
                y={lotY}
                width={lotPxW}
                height={lotPxH}
                fill="#EFF3EC"
                stroke="#131314"
                strokeWidth="1.8"
              />
              {/* Setback buildable envelope */}
              <rect
                x={lotX + sbLeftPx}
                y={lotY + sbRearPx}
                width={Math.max(0, lotPxW - sbLeftPx - sbRightPx)}
                height={Math.max(0, lotPxH - sbRearPx - sbFrontPx)}
                fill="#FFFFFF"
                fillOpacity="0.82"
                stroke="#8F5B30"
                strokeWidth="1.2"
                strokeDasharray="5 4"
              />
              {/* Oriented House Footprint */}
              <g transform={`translate(${houseCx}, ${houseCy}) rotate(${parcel.orientationDeg})`}>
                <rect
                  x={-housePxW / 2}
                  y={-housePxH / 2}
                  width={housePxW}
                  height={housePxH}
                  fill={evaluation.fitStatus === 'CONFLICT' ? '#F8D7D7' : '#D6B088'}
                  stroke={evaluation.fitStatus === 'CONFLICT' ? '#9E2A2B' : '#131314'}
                  strokeWidth="1.8"
                />
                <line
                  x1={-housePxW / 2}
                  y1={housePxH / 2 - 4}
                  x2={housePxW / 2}
                  y2={housePxH / 2 - 4}
                  stroke="#8F5B30"
                  strokeWidth="2.5"
                />
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  fill="#131314"
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {preset.name}
                </text>
              </g>

              {/* Boundary labels */}
              <text x={svgW / 2} y={lotY - 10} textAnchor="middle" fill="#5E6063" fontSize="10" fontFamily="JetBrains Mono, monospace">
                REAR BOUNDARY · {parcel.widthFt} FT (SB {parcel.setbackRearFt} FT · CLR {evaluation.clearancesFt.rear} FT)
              </text>
              <text x={svgW / 2} y={lotY + lotPxH + 18} textAnchor="middle" fill="#131314" fontSize="10" fontFamily="JetBrains Mono, monospace">
                FRONT / ROAD ACCESS · CLR {evaluation.clearancesFt.front} FT · SLOPE {evaluation.slopeDegrees}° ({evaluation.slopePercent}%) → {parcel.slopeDirection}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-[#F7F8F7] p-3 border border-[#E3E5E2]">
              <p className="font-mono text-[10px] text-[#5E6063]">Buildable Pad</p>
              <p className="font-mono font-semibold text-[#131314] tabular-nums mt-0.5">
                {evaluation.buildableWidthFt} × {evaluation.buildableDepthFt} ft
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F8F7] p-3 border border-[#E3E5E2]">
              <p className="font-mono text-[10px] text-[#5E6063]">Approx. Slope</p>
              <p className="font-mono font-semibold text-[#131314] tabular-nums mt-0.5">
                {evaluation.slopeDegrees}° ({evaluation.slopePercent}%)
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F8F7] p-3 border border-[#E3E5E2]">
              <p className="font-mono text-[10px] text-[#5E6063]">Elev. Drop</p>
              <p className="font-mono font-semibold text-[#131314] tabular-nums mt-0.5">
                {evaluation.elevationDiffFt} ft / {parcel.elevationRunFt} ft
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F8F7] p-3 border border-[#E3E5E2]">
              <p className="font-mono text-[10px] text-[#5E6063]">Side Clearances</p>
              <p className="font-mono font-semibold text-[#131314] tabular-nums mt-0.5">
                L {evaluation.clearancesFt.left} · R {evaluation.clearancesFt.right} ft
              </p>
            </div>
          </div>

          {evaluation.conflicts.length > 0 && (
            <div className="rounded-2xl bg-[#FFF8F2] border border-[#E8C5A5] p-4 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold text-[#8F5B30]">
                Identified Spatial &amp; Terrain Notices
              </p>
              <ul className="space-y-1 text-xs text-[#3C3E40] list-disc pl-4">
                {evaluation.conflicts.map((c, idx) => (
                  <li key={`${c.side}-${idx}`}>{c.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-4 space-y-2 text-xs text-[#5E6063]">
            <p className="text-[#131314] font-medium">
              Foundation Screening: <span className="font-normal text-[#5E6063]">{evaluation.recommendedFoundation}</span>
            </p>
            <p className="leading-relaxed">{evaluation.dataQualification}</p>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {evaluation.requiredProfessionalReviews.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
