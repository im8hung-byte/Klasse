import { Download, ShieldAlert, ShieldCheck, Wind } from 'lucide-react';
import { ConfigState, HouseMetrics } from '../lib/cassetteMath';
import { SiteSettings } from '../lib/siteSettings';
import {
  CheckStatus,
  EnclosureClass,
  ExposureCategory,
  generatePeCalcSheetText,
  SeismicSds,
  SoilBearingPsf,
  StructuralCalcReport,
  StructuralDesignInputs,
  WindSpeedMph,
} from '../lib/structuralEngineering';

interface StructuralEngineeringPanelProps {
  config: ConfigState;
  metrics: HouseMetrics;
  inputs: StructuralDesignInputs;
  report: StructuralCalcReport;
  siteSettings: SiteSettings;
  onChangeInputs: (next: StructuralDesignInputs) => void;
}

const WIND_OPTIONS: WindSpeedMph[] = [115, 135, 155, 175];
const EXPOSURE_OPTIONS: ExposureCategory[] = ['B', 'C', 'D'];
const SOIL_OPTIONS: SoilBearingPsf[] = [1500, 2000, 3000, 4500];
const SEISMIC_OPTIONS: SeismicSds[] = [0.45, 0.85, 1.15];
const ENCLOSURE_OPTIONS: { id: EnclosureClass; label: string }[] = [
  { id: 'enclosed', label: 'Encl. +0.18' },
  { id: 'partially-enclosed', label: 'Part. +0.55' },
];

function statusStyles(status: CheckStatus) {
  if (status === 'PASS') {
    return {
      bar: 'bg-[#1F6E43]',
      pill: 'bg-[#E7F4EC] text-[#1F6E43] border-[#1F6E43]/30',
      label: 'PASS',
    };
  }
  if (status === 'MARGINAL') {
    return {
      bar: 'bg-[#8F5B30]',
      pill: 'bg-[#F6EFE8] text-[#6F4320] border-[#8F5B30]/35',
      label: 'MARGINAL',
    };
  }
  return {
    bar: 'bg-[#B3261E]',
    pill: 'bg-[#FCECEC] text-[#B3261E] border-[#B3261E]/35',
    label: 'REVIEW',
  };
}

export function StructuralEngineeringPanel({
  config,
  metrics,
  inputs,
  report,
  siteSettings,
  onChangeInputs,
}: StructuralEngineeringPanelProps) {
  const overall = statusStyles(report.overallStatus);
  const windArrowScale = 0.72 + ((inputs.windSpeedMph - 115) / 60) * 0.52;
  const upliftArrowScale = Math.min(1.3, 0.6 + report.netRoofUpliftLbs / 18000);

  const handleDownloadSheet = () => {
    const txt = generatePeCalcSheetText(config, metrics, report, siteSettings);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteSettings.orderPrefix.toLowerCase()}-pe-calcs-${config.presetId}-${inputs.windSpeedMph}mph.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      data-testid="structural-pe-panel"
      className="rounded-[28px] border border-[#E3E5E2] bg-[#FFFFFF] shadow-[0_8px_28px_-12px_rgba(19,19,20,0.08)] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-5 sm:px-6 py-4 bg-[#131314] text-[#F2F3F1] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Wind className="w-4 h-4 text-[#D9A77A]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold tracking-tight">
              ASCE 7-22 / JBC Structural Engineering Worksheet
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold border ${
                report.overallStatus === 'PASS'
                  ? 'bg-[#1F6E43]/25 text-[#5BB974] border-[#5BB974]/35'
                  : report.overallStatus === 'MARGINAL'
                    ? 'bg-[#8F5B30]/25 text-[#D9A77A] border-[#D9A77A]/35'
                    : 'bg-[#B3261E]/25 text-[#F6ABA6] border-[#F6ABA6]/35'
              }`}
            >
              {report.overallStatus === 'PASS' ? (
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              )}
              Governing {report.maxUtilizationPct.toFixed(1)}% · {report.overallStatus}
            </span>
          </div>
          <p className="font-mono text-[11px] text-[#C4C7C5]">
            Live Demand/Capacity model for {metrics.baysX}×{metrics.baysZ || 1} bays ({metrics.footprintSqFt} sq ft) ·{' '}
            {config.specSystem === 'jackshill-live' ? '50×98" Steel-Corner Spec' : '50×90" Locked Timber'} · Site slope {inputs.slopePitchDeg}° (Kzt {report.kzt})
          </p>
        </div>

        <button
          type="button"
          data-testid="download-pe-calc-sheet"
          onClick={handleDownloadSheet}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#D9A77A] hover:bg-[#E4BA94] text-[#131314] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download PE Calc Sheet (.txt)
        </button>
      </div>

      {/* Controls Strip */}
      <div className="px-5 sm:px-6 py-3.5 bg-[#EFF1EE] border-b border-[#E3E5E2] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
            Wind Speed (3-sec Gust)
          </span>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Design wind speed">
            {WIND_OPTIONS.map((w) => (
              <button
                key={w}
                type="button"
                data-testid={`pe-wind-${w}`}
                onClick={() => onChangeInputs({ ...inputs, windSpeedMph: w })}
                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border transition-colors cursor-pointer ${
                  inputs.windSpeedMph === w
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#D6D9D5] hover:text-[#131314]'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
            Exposure Category (Kz {report.kz})
          </span>
          <div className="flex gap-1" role="group" aria-label="Exposure category">
            {EXPOSURE_OPTIONS.map((exp) => (
              <button
                key={exp}
                type="button"
                data-testid={`pe-exposure-${exp}`}
                onClick={() => onChangeInputs({ ...inputs, exposure: exp })}
                className={`px-3 py-1 rounded-full font-mono text-[11px] border transition-colors cursor-pointer ${
                  inputs.exposure === exp
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#D6D9D5] hover:text-[#131314]'
                }`}
              >
                Exp {exp}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
            Soil Bearing (psf)
          </span>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Allowable soil bearing">
            {SOIL_OPTIONS.map((soil) => (
              <button
                key={soil}
                type="button"
                data-testid={`pe-soil-${soil}`}
                onClick={() => onChangeInputs({ ...inputs, soilBearingPsf: soil })}
                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border transition-colors cursor-pointer ${
                  inputs.soilBearingPsf === soil
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#D6D9D5] hover:text-[#131314]'
                }`}
              >
                {soil}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
            Seismic SDS (g) · Cs {report.seismicCs}
          </span>
          <div className="flex gap-1" role="group" aria-label="Seismic spectral acceleration SDS">
            {SEISMIC_OPTIONS.map((sds) => (
              <button
                key={sds}
                type="button"
                data-testid={`pe-sds-${sds}`}
                onClick={() => onChangeInputs({ ...inputs, seismicSds: sds })}
                className={`px-2.5 py-1 rounded-full font-mono text-[11px] border transition-colors cursor-pointer ${
                  inputs.seismicSds === sds
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                    : 'bg-[#FFFFFF] text-[#5F6368] border-[#D6D9D5] hover:text-[#131314]'
                }`}
              >
                {sds}g
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
            Enclosure (GCpi +{report.gcpi.toFixed(2)})
          </span>
          <div className="flex flex-wrap gap-1" role="group" aria-label="ASCE 7-22 enclosure classification">
            {ENCLOSURE_OPTIONS.map((enc) => {
              const active = report.enclosureClass === enc.id;
              return (
                <button
                  key={enc.id}
                  type="button"
                  data-testid={`pe-enclosure-${enc.id}`}
                  onClick={() => onChangeInputs({ ...inputs, enclosureClass: enc.id })}
                  className={`px-2.5 py-1 rounded-full font-mono text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] font-semibold'
                      : 'bg-[#FFFFFF] text-[#5F6368] border-[#D6D9D5] hover:text-[#131314]'
                  }`}
                >
                  {enc.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Louver Bay Storm-Shutter Uplift Advisory */}
      {report.louverBayCount > 0 && report.enclosureClass === 'enclosed' && (
        <div
          data-testid="louver-enclosure-notice"
          className="px-5 sm:px-6 py-2 bg-[#F6EFE8] border-b border-[#8F5B30]/25 font-mono text-[11px] text-[#6F4320] flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            <strong>Uplift Check:</strong> Config has {report.louverBayCount} cedar louver bay{report.louverBayCount > 1 ? 's' : ''} (LV). Enclosed GCpi (+0.18) requires hurricane shutters/baffles; otherwise switch to <strong>Part. +0.55</strong>.
          </span>
          <button
            type="button"
            onClick={() => onChangeInputs({ ...inputs, enclosureClass: 'partially-enclosed' })}
            className="underline font-semibold cursor-pointer whitespace-nowrap"
          >
            Test Part. +0.55
          </button>
        </div>
      )}

      {/* Body: Live Free-Body Load-Path Diagram + 8 D/C Utilization Checks */}
      <div className="p-5 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Free-Body Diagram SVG */}
        <div className="xl:col-span-5 space-y-3">
          <div className="rounded-2xl border border-[#E3E5E2] bg-[#F7F8F7] p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[11px] font-semibold text-[#131314]">
                Free-Body Load Path (ASD)
              </span>
              <span className="font-mono text-[10px] text-[#8F5B30] font-semibold">
                {report.governingLateralMode} Governs · {report.governingBaseShearLbs.toLocaleString()} lbs
              </span>
            </div>

            <svg
              viewBox="0 0 360 220"
              role="img"
              aria-label="Free-body structural load path diagram showing windward lateral pressure, roof uplift vectors, seismic inertia, M12 seam shear, and pier soil bearing."
              className="w-full h-auto"
            >
              {/* Ground datum line */}
              <line x1="20" y1="186" x2="340" y2="186" stroke="#131314" strokeWidth="1.5" strokeDasharray="4 3" />
              <text x="24" y="206" fill="#5F6368" fontSize="9" fontFamily="monospace">
                GRADE · {inputs.soilBearingPsf.toLocaleString()} PSF · {report.recommendedPierCount} PIERS ({report.recommendedFootingWidthIn}×{report.recommendedFootingWidthIn}&quot;)
              </text>

              {/* Spread Footings / Piers */}
              <rect x="96" y="168" width="32" height="18" rx="2" fill="#D6D9D5" stroke="#131314" strokeWidth="1.2" />
              <rect x="232" y="168" width="32" height="18" rx="2" fill="#D6D9D5" stroke="#131314" strokeWidth="1.2" />

              {/* Modular Cassette Envelope Section */}
              <rect x="108" y="88" width="144" height="80" fill="#EFF1EE" stroke="#131314" strokeWidth="2" rx="1" />
              {/* Strictly level 50×26" upper clerestory band with aligned 1:1 framed bays */}
              <rect x="108" y="88" width="144" height="20" fill="#FFFFFF" stroke="#8F5B30" strokeWidth="1.4" />
              <line x1="144" y1="88" x2="144" y2="108" stroke="#8F5B30" strokeWidth="1.2" />
              <line x1="180" y1="88" x2="180" y2="108" stroke="#8F5B30" strokeWidth="1.2" />
              <line x1="216" y1="88" x2="216" y2="108" stroke="#8F5B30" strokeWidth="1.2" />
              {/* Subtle 2% tapered cedar rafter heel strictly above level top plate */}
              <polygon points="108,88 252,82 252,88" fill="#C49461" stroke="#8F5B30" strokeWidth="0.8" />
              {/* Sleek 2% Mono-Pitch Corrugated Zinc Roof seated directly on rafters */}
              <polygon points="94,84 266,77 266,82 94,89" fill="#131314" />

              {/* Twin-Stile M12 Seam Callout */}
              <circle cx="108" cy="128" r="4" fill="#8F5B30" />
              <circle cx="252" cy="128" r="4" fill="#8F5B30" />
              <text x="180" y="132" textAnchor="middle" fill="#131314" fontSize="9" fontWeight="600" fontFamily="monospace">
                M12 SEAM SHEAR
              </text>
              <text x="180" y="145" textAnchor="middle" fill="#5F6368" fontSize="8.2" fontFamily="monospace">
                SF = {report.overturningSafetyFactor.toFixed(2)} (D={Math.round(report.totalDeadLoadLbs / 1000)}k+{Math.round(report.foundationBallastLbs / 1000)}k fdn)
              </text>

              {/* Windward Lateral Pressure Arrows (scaled) */}
              {[98, 126, 154].map((yPos, idx) => (
                <g key={idx}>
                  <line
                    x1={104 - 46 * windArrowScale}
                    y1={yPos}
                    x2={100}
                    y2={yPos}
                    stroke="#8F5B30"
                    strokeWidth="2.4"
                  />
                  <polygon
                    points={`${104},${yPos} ${96},${yPos - 4} ${96},${yPos + 4}`}
                    fill="#8F5B30"
                  />
                </g>
              ))}
              <text x="20" y="84" fill="#6F4320" fontSize="9" fontWeight="600" fontFamily="monospace">
                W: {report.windLatPressureAsdPsf} psf
              </text>

              {/* Roof Uplift Arrows (scaled) */}
              {[130, 180, 230].map((xPos, idx) => (
                <g key={idx}>
                  <line
                    x1={xPos}
                    y1={76}
                    x2={xPos}
                    y2={Math.max(18, 76 - 38 * upliftArrowScale)}
                    stroke="#B3261E"
                    strokeWidth="2.2"
                  />
                  <polygon
                    points={`${xPos},${Math.max(14, 72 - 38 * upliftArrowScale)} ${xPos - 4},${Math.max(22, 80 - 38 * upliftArrowScale)} ${xPos + 4},${Math.max(22, 80 - 38 * upliftArrowScale)}`}
                    fill="#B3261E"
                  />
                </g>
              ))}
              <text x="180" y="13" textAnchor="middle" fill="#B3261E" fontSize="8.6" fontWeight="600" fontFamily="monospace">
                UPLIFT: {report.netRoofUpliftPsf} psf net · Z3 {report.ccZone3NetPsf} psf ({report.netRoofUpliftLbs.toLocaleString()} lb)
              </text>

              {/* Pier Reaction Upward Arrows */}
              <polygon points="112,188 107,196 117,196" fill="#1F6E43" />
              <polygon points="248,188 243,196 253,196" fill="#1F6E43" />
              <text x="296" y="139" textAnchor="middle" fill="#131314" fontSize="8.5" fontWeight="600" fontFamily="monospace">
                E: {Math.round(report.seismicBaseShearLbs / 1000 * 10) / 10}k lb
              </text>
              <line x1="258" y1="146" x2="334" y2="146" stroke="#131314" strokeWidth="1.5" strokeDasharray="3 2" />
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
            <div className="rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2">
              <div className="text-[#5F6368]">qz Pressure</div>
              <div className="text-sm font-semibold text-[#131314] tabular-nums">{report.qzPsf} psf</div>
            </div>
            <div className="rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2">
              <div className="text-[#5F6368]">Wind Shear</div>
              <div className="text-sm font-semibold text-[#131314] tabular-nums">{report.windBaseShearLbs.toLocaleString()} lb</div>
            </div>
            <div className="rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] px-3 py-2">
              <div className="text-[#5F6368]">Seismic Shear</div>
              <div className="text-sm font-semibold text-[#131314] tabular-nums">{report.seismicBaseShearLbs.toLocaleString()} lb</div>
            </div>
          </div>
        </div>

        {/* 8 Engineering Checks */}
        <div className="xl:col-span-7 space-y-3">
          {report.checks.map((check) => {
            const st = statusStyles(check.status);
            const barWidth = Math.min(100, Math.max(4, check.utilizationPct));
            return (
              <div
                key={check.id}
                className="rounded-2xl border border-[#E3E5E2] bg-[#F7F8F7] px-4 py-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#131314]">{check.label}</span>
                    <span className="ml-2 font-mono text-[10px] text-[#5F6368]">{check.standard}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-[#131314] tabular-nums font-medium">
                      {check.id === 'overturning'
                        ? `Act ${check.capacity.toFixed(2)} / Min ${check.demand.toFixed(2)} ${check.unit}`
                        : `${check.demand} / ${check.capacity} ${check.unit}`}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${st.pill}`}>
                      {check.utilizationPct.toFixed(1)}% · {st.label}
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E3E5E2] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#5F6368]">{check.note}</p>
              </div>
            );
          })}

          {/* Honest PE Stamp Boundary Notice */}
          <div className={`rounded-2xl border px-4 py-3 text-[11px] flex items-start gap-2.5 ${overall.pill}`}>
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Engineer-of-Record Scope:</strong> Calculations follow ASCE 7-22, JBC, NDS 2024 ASD, and ACI 318
              preliminary methods. Legal permit stamping requires final review, soil-boring verification, and physical
              seal by a licensed <strong>PERB Jamaica Professional Engineer (PEJ)</strong>. Exported <code>.txt</code>{' '}
              package includes a blank PEJ sign-off block ready for engineer review.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
