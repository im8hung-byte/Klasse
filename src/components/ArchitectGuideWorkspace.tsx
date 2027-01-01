import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ARCHITECT_TEN_PLATES,
  ArchitectGuidePlate,
  BUILDER_RETURN_DIRECTIVE,
  filterArchitectPlates,
  filterWebsiteExamples,
  generateBuilderReturnBriefText,
  ORBITAL_FIDELITY_SPEC,
  PlateCategory,
  TEN_WEBSITE_EXAMPLES,
  WebsiteBenchmarkCategory,
} from '../lib/architectBrief';
import { PresetId } from '../lib/cassetteMath';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { ClerestoryRoofIcon, DadoJointIcon } from './BrandIcons';
import { TwinStileJoineryDiagram } from './TwinStileJoineryDiagram';

interface ArchitectGuideWorkspaceProps {
  siteSettings: SiteSettings;
  onOpenBuilder: (preset?: PresetId) => void;
  onOpenCatalogue: () => void;
}

export function ArchitectGuideWorkspace({
  siteSettings,
  onOpenBuilder,
  onOpenCatalogue,
}: ArchitectGuideWorkspaceProps) {
  const [plateFilter, setPlateFilter] = useState<PlateCategory>('all');
  const [siteFilter, setSiteFilter] = useState<WebsiteBenchmarkCategory>('all');
  const [lightboxPlate, setLightboxPlate] = useState<ArchitectGuidePlate | null>(null);
  const [copiedLetter, setCopiedLetter] = useState(false);
  const [verifiedGates, setVerifiedGates] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('jackshill_qa_gates_v2');
      return raw
        ? JSON.parse(raw)
        : Object.fromEntries(BUILDER_RETURN_DIRECTIVE.gates.map((g) => [g.code, false]));
    } catch {
      return Object.fromEntries(BUILDER_RETURN_DIRECTIVE.gates.map((g) => [g.code, false]));
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('jackshill_qa_gates_v2', JSON.stringify(verifiedGates));
    } catch {
      // ignore storage errors
    }
  }, [verifiedGates]);

  const toggleGate = (code: string) =>
    setVerifiedGates((prev) => ({ ...prev, [code]: !prev[code] }));

  const verifiedCount = BUILDER_RETURN_DIRECTIVE.gates.filter((g) => verifiedGates[g.code]).length;
  const visiblePlates = filterArchitectPlates(plateFilter);
  const visibleSites = filterWebsiteExamples(siteFilter);

  useEffect(() => {
    if (!lightboxPlate) return;
    const onKey = (e: KeyboardEvent) => {
      const idx = ARCHITECT_TEN_PLATES.findIndex((p) => p.plateNumber === lightboxPlate.plateNumber);
      if (e.key === 'Escape') {
        setLightboxPlate(null);
      } else if (e.key === 'ArrowRight' && idx >= 0) {
        setLightboxPlate(ARCHITECT_TEN_PLATES[(idx + 1) % ARCHITECT_TEN_PLATES.length]);
      } else if (e.key === 'ArrowLeft' && idx >= 0) {
        setLightboxPlate(
          ARCHITECT_TEN_PLATES[(idx - 1 + ARCHITECT_TEN_PLATES.length) % ARCHITECT_TEN_PLATES.length],
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxPlate]);

  const stepLightbox = (delta: number) => {
    if (!lightboxPlate) return;
    const idx = ARCHITECT_TEN_PLATES.findIndex((p) => p.plateNumber === lightboxPlate.plateNumber);
    if (idx < 0) return;
    const nextIdx = (idx + delta + ARCHITECT_TEN_PLATES.length) % ARCHITECT_TEN_PLATES.length;
    setLightboxPlate(ARCHITECT_TEN_PLATES[nextIdx]);
  };

  const formatPlateDimensionLock = (text: string) =>
    text.replace(/J\$([\d,]+)/g, (_match, rawNum: string) => {
      const n = Number(rawNum.replace(/,/g, ''));
      return Number.isFinite(n) ? formatMoney(n, siteSettings) : _match;
    });

  const handleCopyBrief = async () => {
    const text = generateBuilderReturnBriefText(siteSettings);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedLetter(true);
    window.setTimeout(() => setCopiedLetter(false), 2400);
  };

  const handleDownloadBrief = () => {
    const text = generateBuilderReturnBriefText(siteSettings);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jacks-hill-builder-return-and-architect-design-brief.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#F7F8F7]">
      {/* === 1. FORMAL BUILDER RETURN & CASSETTE FIDELITY DIRECTIVE === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 space-y-8">
        <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 shadow-[0_8px_28px_-14px_rgba(19,19,20,0.06)]">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-[11px] font-medium tracking-[0.1em] uppercase text-[#8F5B30]">
              {siteSettings.brandName} · Commissioned Builder Return &amp; Architect Visual Brief
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#131314] leading-[1.06] text-balance">
              10-Picture Architect Guide &amp; Website Remediation Brief.
            </h1>
            <p className="text-sm sm:text-base text-[#5F6368] leading-relaxed">
              Formal quality return directive establishing zero-deviation 50-inch timber cassette fidelity, 10 photorealistic reference plates for the architect, 10 benchmark website systems, and full 3D orbital PBR parity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] border border-[#E3E5E2] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLetter ? (
                <Check className="w-3.5 h-3.5 text-[#1F6E43]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
              )}
              {copiedLetter ? 'Brief Copied' : 'Copy Return Brief'}
            </button>
            <button
              type="button"
              onClick={handleDownloadBrief}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Complete Brief (.txt)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D6D9D5] text-[#131314] hover:bg-[#EFF1EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#5F6368]" aria-hidden="true" />
              Print
            </button>
          </div>
        </div>

        {/* Executive Reworded Return Letter & 6 Binding QA Acceptance Gates */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-7 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#5F6368] font-mono">
                <span>Formal Return Notice</span>
                <span>Zero Cassette Deviation</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#131314] leading-snug">
                {BUILDER_RETURN_DIRECTIVE.subject}
              </h2>
              <p className="text-sm font-medium text-[#131314]">
                {BUILDER_RETURN_DIRECTIVE.salutation}
              </p>
              <p className="text-sm text-[#444746] leading-relaxed">
                {BUILDER_RETURN_DIRECTIVE.openingStatement}
              </p>
              <div className="rounded-2xl bg-[#EFF1EE] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8F5B30]">
                  <DadoJointIcon className="w-4 h-4 shrink-0" />
                  <span>Non-Negotiable Cassette Construction Lock</span>
                </div>
                <p className="text-xs text-[#444746] leading-relaxed">
                  {BUILDER_RETURN_DIRECTIVE.mandateStatement}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E3E5E2] flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenBuilder('base')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                Inspect 3D Orbital Twin
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenCatalogue}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
              >
                Inspect 8 Cassette Specimens
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-7 sm:p-9 space-y-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#E3E5E2] pb-4">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#131314]">
                  Interactive QA Sign-Off Gates
                </h2>
                <p className="text-xs text-[#5F6368] mt-0.5">
                  Click any gate to toggle inspector verification before final sign-off.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#1F6E43] tabular-nums shrink-0">
                {verifiedCount} / {BUILDER_RETURN_DIRECTIVE.gates.length} Verified
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BUILDER_RETURN_DIRECTIVE.gates.map((gate) => {
                const checked = Boolean(verifiedGates[gate.code]);
                return (
                  <button
                    key={gate.code}
                    type="button"
                    onClick={() => toggleGate(gate.code)}
                    aria-pressed={checked}
                    className={`rounded-2xl p-4 space-y-1.5 text-left border transition-all cursor-pointer ${
                      checked
                        ? 'bg-[#EFF1EE] border-[#1F6E43]/30 hover:border-[#1F6E43]'
                        : 'bg-[#FFFFFF] border-[#E3E5E2] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold tracking-wider text-[#8F5B30]">
                        {gate.code}
                      </span>
                      {checked ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1F6E43]" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#8E918F]" aria-hidden="true" />
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#131314]">{gate.title}</h3>
                    <p className="text-xs text-[#5F6368] leading-relaxed">{gate.requirement}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* === 2. THE 10-PICTURE ARCHITECTURAL VISUAL GUIDE === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-10 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F5B30]">
                Visual Specification · 10 Production-Accurate Directive Plates
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] leading-tight tracking-tight">
                10-Picture Guide for the Architect &amp; Builder.
              </h2>
              <p className="text-sm text-[#5F6368]">
                Every plate locks the physical proportions, wood joinery, glazing rhythm, hillside scale, and daylight mood. Click any plate to inspect full-frame.
              </p>
            </div>

            <div
              className="inline-flex flex-wrap items-center gap-1 bg-[#EFF1EE] p-1 rounded-full border border-[#E3E5E2] self-start lg:self-auto"
              role="tablist"
              aria-label="Filter 10 architectural guide plates"
            >
              {(
                [
                  ['all', `All Plates (${ARCHITECT_TEN_PLATES.length})`],
                  ['exterior', `Exterior & Ridge (${filterArchitectPlates('exterior').length})`],
                  ['hardware', `Cassette Hardware (${filterArchitectPlates('hardware').length})`],
                  ['interior-mill', `Interior & Mill (${filterArchitectPlates('interior-mill').length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={plateFilter === key}
                  onClick={() => setPlateFilter(key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    plateFilter === key
                      ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold'
                      : 'text-[#5F6368] hover:text-[#131314]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {visiblePlates.map((plate) => (
              <article
                key={plate.id}
                className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-[28px] overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-[0_18px_40px_-24px_rgba(19,19,20,0.14)]"
              >
                <div>
                  <div
                    className={`relative aspect-[16/10] overflow-hidden border-b border-[#E3E5E2] group ${
                      plate.id === 'plate-02-solid-so' ? 'bg-[#EAECE9]' : 'bg-[#EFF1EE]'
                    }`}
                  >
                    {plate.id === 'plate-06' ? (
                      <TwinStileJoineryDiagram />
                    ) : (
                      <img
                        src={plate.imageSrc}
                        alt={plate.imageAlt}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.02] ${
                          plate.id === 'plate-02-solid-so' ? 'object-contain' : 'object-cover'
                        }`}
                      />
                    )}
                    <span className="absolute top-3.5 left-4 font-mono text-[10px] font-semibold text-[#F2F3F1] bg-[#131314]/75 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                      Plate {plate.plateNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLightboxPlate(plate)}
                      aria-label={`Inspect Plate ${plate.plateNumber}: ${plate.title}`}
                      className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E3E5E2] rounded-full px-3.5 py-1.5 text-[11px] font-medium text-[#131314] hover:bg-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" aria-hidden="true" />
                      Inspect
                    </button>
                  </div>

                  <div className="p-6 space-y-3.5">
                    <div className="space-y-1">
                      <p className="font-mono text-[11px] text-[#8F5B30]">
                        {formatPlateDimensionLock(plate.dimensionLock)}
                      </p>
                      <h3 className="font-display text-xl font-semibold text-[#131314]">
                        {plate.title}
                      </h3>
                    </div>

                    <p className="text-xs text-[#444746] leading-relaxed">
                      <strong className="text-[#131314] font-semibold">Preserve Strictly: </strong>
                      {plate.nonNegotiableRule}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#E3E5E2] text-[11px]">
                      <div className="space-y-0.5">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#1F6E43] font-semibold">
                          Lighting &amp; Material Mood
                        </p>
                        <p className="text-[#5F6368] leading-relaxed">{plate.lightingAtmosphere}</p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#B3261E] font-semibold">
                          QA Rejection Criteria
                        </p>
                        <p className="text-[#5F6368] leading-relaxed">{plate.rejectionCriteria}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* === 3. 10 REAL WEBSITE DESIGN EXAMPLES & ADAPTATION GUIDE === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F5B30]">
              External Benchmark Reference · 10 Verified Global Websites
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] leading-tight tracking-tight">
              10 Website Examples &amp; Design Guide.
            </h2>
            <p className="text-sm text-[#5F6368]">
              Real-world modular architecture, industrial hardware, and editorial configurator leaders paired with exact rules for {siteSettings.brandName}.
            </p>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 bg-[#EFF1EE] p-1 rounded-full border border-[#E3E5E2] self-start lg:self-auto"
            role="tablist"
            aria-label="Filter 10 website design examples"
          >
            {(
              [
                ['all', `All 10 Sites (${TEN_WEBSITE_EXAMPLES.length})`],
                ['modular-systems', 'Modular Systems'],
                ['architecture-craft', 'Architecture & Craft'],
                ['digital-experience', 'Digital Experience'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={siteFilter === key}
                onClick={() => setSiteFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  siteFilter === key
                    ? 'bg-[#131314] text-[#F2F3F1] shadow-sm font-semibold'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] overflow-hidden divide-y divide-[#E3E5E2]">
          {visibleSites.map((site) => (
            <div
              key={site.id}
              className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start hover:bg-[#F7F8F7] transition-colors"
            >
              <div className="lg:col-span-3 space-y-1">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#5F6368]">
                  <span className="font-semibold text-[#131314] tabular-nums">
                    {String(site.rank).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{site.domain}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#131314]">
                  {site.name}
                </h3>
                <p className="text-xs text-[#5F6368]">{site.specialty}</p>
                <a
                  href={site.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-[#8F5B30] hover:underline"
                >
                  Visit Reference
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>

              <div className="lg:col-span-4 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                  What to Borrow
                </p>
                <p className="text-xs text-[#444746] leading-relaxed">{site.whatToBorrow}</p>
              </div>

              <div className="lg:col-span-5 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F5B30]">
                  Strict {siteSettings.brandName} Adaptation Rule
                </p>
                <p className="text-xs text-[#131314] leading-relaxed font-medium">
                  {site.jacksHillAdaptation}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* === 4. UPGRADED 3D ORBITAL HOUSE & FACTORY TWIN PBR PARITY SPEC === */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#8F5B30]">
                <ClerestoryRoofIcon className="w-4 h-4" />
                <span>3D Orbital House &amp; Factory Digital Twin Specification</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] tracking-tight">
                Procedural PBR Materials, Curving Palms &amp; Blue Mountain Ridges.
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onOpenBuilder('base')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              Launch Live 3D Orbital House
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {ORBITAL_FIDELITY_SPEC.map((item, idx) => (
              <div
                key={item.material}
                className="rounded-2xl bg-[#EFF1EE] p-5 space-y-2"
              >
                <p className="font-mono text-[10px] font-semibold text-[#8F5B30]">PBR-0{idx + 1}</p>
                <h3 className="text-sm font-semibold text-[#131314] leading-snug">
                  {item.material}
                </h3>
                <p className="text-xs text-[#5F6368] leading-relaxed">{item.spec}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* === FULL-FRAME PLATE LIGHTBOX === */}
      {lightboxPlate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Plate ${lightboxPlate.plateNumber}: ${lightboxPlate.title}`}
          className="fixed inset-0 z-50 bg-[#131314]/80 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center"
          onClick={() => setLightboxPlate(null)}
        >
          <div
            className="bg-[#FFFFFF] rounded-[28px] max-w-5xl w-full overflow-hidden shadow-2xl border border-[#E3E5E2]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E3E5E2]">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F5B30] truncate">
                  Plate {lightboxPlate.plateNumber} / 10 ·{' '}
                  {formatPlateDimensionLock(lightboxPlate.dimensionLock)}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#131314] truncate">
                  {lightboxPlate.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stepLightbox(-1)}
                  aria-label="Previous plate"
                  className="p-2 rounded-full bg-[#EFF1EE] hover:bg-[#E3E5E2] text-[#131314] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLightbox(1)}
                  aria-label="Next plate"
                  className="p-2 rounded-full bg-[#EFF1EE] hover:bg-[#E3E5E2] text-[#131314] cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxPlate(null)}
                  aria-label="Close plate preview"
                  className="p-2 rounded-full hover:bg-[#EFF1EE] text-[#131314] cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-[#EFF1EE] max-h-[62vh] overflow-hidden flex items-center justify-center">
              {lightboxPlate.id === 'plate-06' ? (
                <div className="w-full max-w-4xl aspect-[720/420]">
                  <TwinStileJoineryDiagram />
                </div>
              ) : (
                <img
                  src={lightboxPlate.imageSrc}
                  alt={lightboxPlate.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full max-h-[62vh] object-contain"
                />
              )}
            </div>
            <div className="px-6 py-4 bg-[#F7F8F7] flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                <p className="text-[#444746] leading-relaxed">
                  <strong className="text-[#131314]">Non-Negotiable Rule: </strong>
                  {lightboxPlate.nonNegotiableRule}
                </p>
                <p className="text-[#5F6368] leading-relaxed">
                  <strong className="text-[#B3261E]">Rejection Criteria: </strong>
                  {lightboxPlate.rejectionCriteria}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const text = `${lightboxPlate.id} ${lightboxPlate.title}`.toLowerCase();
                  const target: PresetId = text.includes('square')
                    ? 'square-40'
                    : text.includes('mini')
                      ? 'mini'
                      : text.includes('hall')
                        ? 'hall'
                        : 'base';
                  setLightboxPlate(null);
                  onOpenBuilder(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
              >
                Open in 3D
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
