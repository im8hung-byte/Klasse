import { useState } from 'react';
import {
  computeHouseMetrics,
  createInitialConfig,
  formatJmd,
  HOUSE_PRESETS,
  PIECE_CATALOGUE,
  PieceCode,
  PresetId,
  SpecSystemId,
} from '../lib/cassetteMath';
import {
  EdgeBoltJoineryDiagram,
  IsometricHouseSvg,
  PieceTechnicalSvg,
} from './ArchitecturalDrawings';

interface CatalogueAndReconciliationProps {
  specSystem: SpecSystemId;
  onOpenInBuilder: (presetId: PresetId) => void;
  onRequestPreset: (presetId: PresetId) => void;
  onRequestPiece: (piece: PieceCode) => void;
  onSwitchSpecSystem: (spec: SpecSystemId) => void;
}

const CATALOGUE_PRESETS: PresetId[] = ['mini', 'front', 'hall', 'base', 'square-40'];
const CATALOGUE_PIECES: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];

export function CatalogueAndReconciliation({
  specSystem,
  onOpenInBuilder,
  onRequestPreset,
  onRequestPiece,
  onSwitchSpecSystem,
}: CatalogueAndReconciliationProps) {
  const [scalePhotoErr, setScalePhotoErr] = useState(false);

  return (
    <>
      {/* Section 1: The Cassette Unit & Scale Proof */}
      <section id="catalogue" className="border-t border-[#DFD9CD] bg-[#F7F4EE] py-20 px-6">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-16 border-b border-[#DFD9CD]">
            <figure className="lg:col-span-6">
              <div className="aspect-[4/3] bg-[#E4DFD2] border border-[#D8D1C4] overflow-hidden">
                {!scalePhotoErr ? (
                  <img
                    src="/src/assets/images/cassette_hillside_scale_1798583865713.jpg"
                    alt="Single 50 by 90 inch modular cedar plywood wall cassette standing upright beside a craftsperson on a narrow Jamaican hillside track"
                    referrerPolicy="no-referrer"
                    onError={() => setScalePhotoErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-sm text-[#57534E]">
                    50 × {specSystem === 'locked-timber' ? '90' : '98'} × 3½ in standalone timber cassette
                  </div>
                )}
              </div>
              <figcaption className="mt-2.5 text-xs font-serif italic text-[#57534E]">
                Fig. 04 — Human scale on a hillside track. Two people carry a complete bay where a concrete mixer cannot reach.
              </figcaption>
            </figure>

            <div className="lg:col-span-6 space-y-5">
              <p className="font-mono text-xs text-[#57534E]">
                Neueklasse Cassette Unit · 50 × {specSystem === 'locked-timber' ? '90' : '98'} × 3½ in
              </p>
              <h2 className="text-3xl md:text-4xl font-medium tracking-tight text-[#1C1917]">
                Taller than a person. Narrow enough for a hillside track.
              </h2>
              <p className="text-base leading-relaxed text-[#44403C]">
                Every bay uses the same locked four-member 2×4 perimeter chassis with a routed 1/2″ inner compression groove. Solid cedar ply, louvers, anodized glazing, or an inset door swap inside the exact same outer dimensions—bolted horizontally edge-to-edge so no fastener ever pierces the face.
              </p>
              <div className="flex flex-wrap items-baseline gap-6 pt-2">
                <div>
                  <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
                    {formatJmd(PIECE_CATALOGUE.SO.priceJmd)}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    One solid cassette (SO) · Site, carry &amp; tax excluded
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRequestPiece('SO')}
                  className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#F7F4EE] hover:bg-[#173B31] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Request Single Piece
                </button>
              </div>

              {/* Technical Edge-Bolt Joinery Section */}
              <div className="pt-5 border-t border-[#E5DFD3]">
                <p className="font-mono text-[11px] text-[#57534E] mb-2">
                  Horizontal Joinery Section — Zero Face Bolts
                </p>
                <div className="bg-white border border-[#DCD5C8] p-3">
                  <EdgeBoltJoineryDiagram />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: House Configurations with Unclipped Isometric Drawings & Transparent Pricing */}
          <div className="pt-16 pb-16 border-b border-[#DFD9CD]">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="font-mono text-xs text-[#57534E]">
                  Standard Configurations · Calculated Live From Component BOM
                </p>
                <h2 className="mt-2 text-3xl md:text-4xl font-medium tracking-tight text-[#1C1917]">
                  There is no largest one. You add the same piece.
                </h2>
                <p className="mt-2 text-sm text-[#44403C]">
                  Every listed total below reflects the active specification ({specSystem === 'locked-timber' ? 'Locked Timber · 50×90 · Zero Steel' : 'Jack’s Hill Live · 50×98 · 3" Corner Tubes'}) with upper-row status stated explicitly—eliminating silent price drift between pages.
                </p>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {CATALOGUE_PRESETS.map((pid) => {
                const preset = HOUSE_PRESETS[pid];
                const cfg = createInitialConfig(pid, specSystem);
                const m = computeHouseMetrics(cfg);

                return (
                  <article
                    key={pid}
                    className="bg-white border border-[#DCD5C8] flex flex-col justify-between"
                  >
                    <div>
                      <div className="bg-[#F3EFE6] border-b border-[#E5DFD3] px-4 pt-4 pb-2">
                        <IsometricHouseSvg
                          presetId={pid}
                          specSystem={specSystem}
                          upperRow={cfg.upperRow}
                          className="w-full h-44"
                        />
                      </div>
                      <div className="p-6">
                        <p className="font-mono text-xs text-[#57534E] tabular-nums">
                          {preset.subtitle}
                        </p>
                        <h3 className="mt-1.5 text-2xl font-medium text-[#1C1917]">
                          {preset.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
                          {preset.description}
                        </p>

                        <div className="mt-5 pt-4 border-t border-[#ECE7DD]">
                          <p className="font-mono text-xl font-medium text-[#1C1917] tabular-nums">
                            {formatJmd(m.cassettesAndHardwareSubtotalJmd)}
                          </p>
                          <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                            {m.wallBayCount} wall bays · {m.upperCassetteCount} uppers ·{' '}
                            {m.roofCassetteCount} zinc roof ·{' '}
                            {m.cornerTubeCount > 0
                              ? `${m.cornerTubeCount} corner tubes`
                              : 'zero steel corners'}
                          </p>
                          <p className="mt-1 text-[11px] text-[#78716C]">
                            {preset.referenceLiveNote}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-6 pb-6 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInBuilder(pid)}
                        className="flex-1 px-3 py-2 text-xs font-medium bg-[#1C1917] text-[#F7F4EE] hover:bg-[#173B31] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open in 3D Builder
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestPreset(pid)}
                        className="px-3.5 py-2 text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Request
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Section 3: Individual Piece Catalogue */}
          <div className="pt-16">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#57534E]">
                Modular Component Catalogue · Buy With or Without a House
              </p>
              <h2 className="mt-2 text-3xl md:text-4xl font-medium tracking-tight text-[#1C1917]">
                Every piece is the same idea.
              </h2>
              <p className="mt-2 text-sm text-[#44403C]">
                Start with a fence, an outdoor shower, or a five-bay deck wall. Next year, bolt on the room—or swap a solid panel for glass and move the solid cassette to the yard perimeter.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {CATALOGUE_PIECES.map((code) => {
                const piece = PIECE_CATALOGUE[code];
                const h =
                  specSystem === 'locked-timber'
                    ? piece.heightInLocked
                    : piece.heightInLive;
                const dimText = `${piece.widthIn} × ${h} × ${piece.depthIn} in`;
                return (
                  <div
                    key={code}
                    className="bg-white border border-[#DCD5C8] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="bg-[#F7F4EE] border border-[#EAE5DA] p-3 mb-4">
                        <PieceTechnicalSvg code={code} />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-lg font-medium text-[#1C1917]">{piece.name}</h3>
                        <span className="font-mono text-xs text-[#57534E]">{piece.code}</span>
                      </div>
                      <p className="font-mono text-xs text-[#57534E] mt-0.5 tabular-nums">
                        {dimText}
                      </p>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#44403C]">
                        {piece.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-[#ECE7DD] flex items-center justify-between gap-2">
                      <span className="font-mono text-base font-medium text-[#1C1917] tabular-nums">
                        {formatJmd(piece.priceJmd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRequestPiece(code)}
                        className="px-3 py-1.5 text-xs font-medium border border-[#D4CCB9] text-[#1C1917] hover:border-[#1C1917] hover:bg-[#F7F4EE] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Add to Request
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Spec Reconciliation & Pre-Build Engineering Audit */}
      <section
        id="audit"
        className="border-t border-[#DFD9CD] bg-[#EFECE4] py-20 px-6"
      >
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#D8D1C4]">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#57534E]">
                Pre-Build Specification Reconciliation &amp; Watch-Outs
              </p>
              <h2 className="mt-2 text-3xl md:text-4xl font-medium tracking-tight text-[#1C1917]">
                Reconcile the two specs before cutting lumber.
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSwitchSpecSystem('locked-timber')}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  specSystem === 'locked-timber'
                    ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                    : 'bg-[#F7F4EE] text-[#1C1917] border-[#D4CCB9]'
                }`}
              >
                Use Locked Timber
              </button>
              <button
                type="button"
                onClick={() => onSwitchSpecSystem('jackshill-live')}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  specSystem === 'jackshill-live'
                    ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                    : 'bg-[#F7F4EE] text-[#1C1917] border-[#D4CCB9]'
                }`}
              >
                Use Jack’s Hill Live
              </button>
            </div>
          </div>

          <div className="mt-8 overflow-x-auto bg-[#F7F4EE] border border-[#D8D1C4]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#D8D1C4] bg-[#EAE5DA] text-xs font-mono text-[#44403C]">
                  <th className="py-3.5 px-5 font-medium">Dimension / Detail</th>
                  <th className="py-3.5 px-5 font-medium">Locked Timber Chassis (Master Prompt)</th>
                  <th className="py-3.5 px-5 font-medium">Jack’s Hill Live Site (Bucht Werke)</th>
                  <th className="py-3.5 px-5 font-medium">Builder Action Before Cutting</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD3] text-[#292524]">
                <tr>
                  <td className="py-4 px-5 font-medium">Lower Cassette Height</td>
                  <td className="py-4 px-5 font-mono text-xs tabular-nums">50″ × 90″ × 3½″</td>
                  <td className="py-4 px-5 font-mono text-xs tabular-nums">50″ × 98″ × 3½″</td>
                  <td className="py-4 px-5 text-xs text-[#57534E]">
                    Confirm 8″ ceiling datum difference and stock 8 ft (96″) plywood sheet cut yield.
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-5 font-medium">Corner Framing</td>
                  <td className="py-4 px-5 text-xs">
                    All-timber continuous 2×4 load path; zero metal superstructure
                  </td>
                  <td className="py-4 px-5 text-xs">
                    Four 3″ × 3″ Greenwood steel tubes (10 ga, 20 ft, J$16,495 ea)
                  </td>
                  <td className="py-4 px-5 text-xs text-[#57534E]">
                    Verify corner shear tie-downs &amp; wind-uplift anchors on hillside exposure.
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-5 font-medium">Roof Geometry &amp; Drainage</td>
                  <td className="py-4 px-5 text-xs">
                    Flat modular roof cassettes + zinc cap over level timber frieze &amp; 6″ drip edge
                  </td>
                  <td className="py-4 px-5 text-xs">
                    Mono-slope roof (high front, rear 6″ PVC gutter &amp; 3″ downpipe)
                  </td>
                  <td className="py-4 px-5 text-xs text-[#57534E]">
                    Both avoid cutting wall cassettes; confirm minimum zinc slope for tropical rain runoff.
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-5 font-medium">40-Foot Span Math</td>
                  <td className="py-4 px-5 font-mono text-xs tabular-nums">
                    9 bays × 50″ = 37′ 6″ (inside 40′ curb)
                  </td>
                  <td className="py-4 px-5 font-mono text-xs tabular-nums">
                    Base 9 × 7 bays; Mini 4 bays = 16.7′ inside 20′ veranda
                  </td>
                  <td className="py-4 px-5 text-xs text-[#57534E]">
                    Reconcile bay-to-bay centerlines &amp; corner post widths on foundation layout drawings.
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-5 font-medium">Site &amp; Tax Exclusions</td>
                  <td className="py-4 px-5 text-xs">
                    Block curb + gravel apron, fasteners, haulage, GCT excluded from cassette subtotal
                  </td>
                  <td className="py-4 px-5 text-xs">
                    Concrete slab, carry, tax excluded; Upper row toggle explains J$171k Mini delta
                  </td>
                  <td className="py-4 px-5 text-xs text-[#57534E]">
                    Use the live Site Allowance checkboxes above to budget full turnkey landed cost.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
