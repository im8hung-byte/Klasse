import type { PieceCode, PresetId, SpecSystemId } from '../lib/cassetteMath';

interface IsometricHouseProps {
  presetId: PresetId;
  specSystem: SpecSystemId;
  upperRow: boolean;
  className?: string;
}

/**
 * Unclipped, generous-viewBox isometric architectural drawing for each
 * configuration preset. Fixes the top roof clipping seen on the live site.
 */
export function IsometricHouseSvg({
  presetId,
  specSystem,
  upperRow,
  className = 'w-full h-48',
}: IsometricHouseProps) {
  const isLive = specSystem === 'jackshill-live';

  const bayCounts: Record<PresetId, { x: number; z: number; open?: boolean }> = {
    'one-piece': { x: 1, z: 0, open: true },
    mini: { x: 4, z: 3 },
    front: { x: 5, z: 0, open: true },
    hall: { x: 7, z: 4 },
    base: { x: 9, z: 7 },
    'square-40': { x: 9, z: 9 },
  };

  const { x: bx, z: bz, open } = bayCounts[presetId];
  const maxSpan = Math.max(bx, bz, 3);
  const unit = Math.min(26, 175 / maxSpan);
  const wallH = isLive ? unit * 1.92 : unit * 1.78;
  const upperH = upperRow ? unit * 0.52 : 0;
  const friezeH = unit * 0.24;

  // Isometric projection helpers centered with generous padding
  const cos30 = 0.866;
  const sin30 = 0.5;
  const iso = (gx: number, gy: number, gz: number) => ({
    x: 220 + (gx - gz) * cos30,
    y: 205 + (gx + gz) * sin30 - gy,
  });

  const W = bx * unit;
  const D = (open ? 1 : bz) * unit;
  const totalH = wallH + upperH;

  // Offset so center of footprint sits near (0, 0)
  const ox = -W / 2;
  const oz = -D / 2;

  const p = (lx: number, ly: number, lz: number) => iso(ox + lx, ly, oz + lz);
  const poly = (pts: { x: number; y: number }[]) =>
    pts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  // Roof overhang
  const ov = unit * 0.28;
  const slopeFrontBoost = isLive ? unit * 0.36 : unit * 0.08;

  const rf0 = p(-ov, totalH + friezeH + slopeFrontBoost, D + ov); // front-left
  const rf1 = p(W + ov, totalH + friezeH + slopeFrontBoost, D + ov); // front-right
  const rf2 = p(W + ov, totalH + friezeH, -ov); // rear-right
  const rf3 = p(-ov, totalH + friezeH, -ov); // rear-left

  const rfEdge = unit * 0.14;
  const rf0b = p(-ov, totalH + friezeH + slopeFrontBoost - rfEdge, D + ov);
  const rf1b = p(W + ov, totalH + friezeH + slopeFrontBoost - rfEdge, D + ov);
  const rf2b = p(W + ov, totalH + friezeH - rfEdge, -ov);

  // Foundation slab / curb
  const curbH = unit * 0.26;
  const curbPad = unit * 0.14;

  const frontBays = Array.from({ length: bx }, (_, i) => i);
  const rightBays = open ? [] : Array.from({ length: bz }, (_, i) => i);

  const bayFillFront = (i: number) => {
    if (i === Math.floor(bx / 2)) return '#9D6D46'; // door
    if (i % 3 === 1) return '#D5E4EA'; // glass
    if (i % 3 === 2) return '#C9A171'; // louver
    return '#D9B689'; // solid cedar
  };

  const bayFillRight = (i: number) => {
    if (i % 3 === 1) return '#C5D8E0'; // glass
    if (i % 2 === 0) return '#C49D6E'; // solid cedar shaded
    return '#B68A59'; // louver shaded
  };

  return (
    <svg
      viewBox="0 0 440 270"
      className={className}
      role="img"
      aria-label={`Isometric drawing of ${presetId} modular timber-cassette configuration`}
    >
      {/* Subtle ground shadow */}
      <polygon
        points={poly([
          p(-curbPad * 2.2, -curbH, D + curbPad * 2.2),
          p(W + curbPad * 2.2, -curbH, D + curbPad * 2.2),
          p(W + curbPad * 2.2, -curbH, -curbPad * 2.2),
          p(-curbPad * 2.2, -curbH, -curbPad * 2.2),
        ])}
        fill="#E6E0D4"
      />

      {/* Foundation curb / slab */}
      <polygon
        points={poly([
          p(-curbPad, 0, D + curbPad),
          p(W + curbPad, 0, D + curbPad),
          p(W + curbPad, -curbH, D + curbPad),
          p(-curbPad, -curbH, D + curbPad),
        ])}
        fill="#B6B0A4"
        stroke="#6B655B"
        strokeWidth="0.8"
      />
      <polygon
        points={poly([
          p(W + curbPad, 0, D + curbPad),
          p(W + curbPad, 0, -curbPad),
          p(W + curbPad, -curbH, -curbPad),
          p(W + curbPad, -curbH, D + curbPad),
        ])}
        fill="#9B958A"
        stroke="#6B655B"
        strokeWidth="0.8"
      />

      {/* Front Wall Bays (along +Z face) */}
      {frontBays.map((i) => {
        const x0 = i * unit;
        const x1 = (i + 1) * unit;
        const pad = unit * 0.1;
        return (
          <g key={`f-${i}`}>
            <polygon
              points={poly([
                p(x0, 0, D),
                p(x1, 0, D),
                p(x1, wallH, D),
                p(x0, wallH, D),
              ])}
              fill="#B98A58"
              stroke="#5A3E24"
              strokeWidth="0.9"
            />
            <polygon
              points={poly([
                p(x0 + pad, pad, D),
                p(x1 - pad, pad, D),
                p(x1 - pad, wallH - pad, D),
                p(x0 + pad, wallH - pad, D),
              ])}
              fill={bayFillFront(i)}
              stroke="#6B4B2D"
              strokeWidth="0.6"
            />
            {upperRow && (
              <>
                <polygon
                  points={poly([
                    p(x0, wallH, D),
                    p(x1, wallH, D),
                    p(x1, totalH, D),
                    p(x0, totalH, D),
                  ])}
                  fill="#A97B4D"
                  stroke="#5A3E24"
                  strokeWidth="0.8"
                />
                <polygon
                  points={poly([
                    p(x0 + pad, wallH + pad * 0.7, D),
                    p(x1 - pad, wallH + pad * 0.7, D),
                    p(x1 - pad, totalH - pad * 0.7, D),
                    p(x0 + pad, totalH - pad * 0.7, D),
                  ])}
                  fill="#E4EEF2"
                  stroke="#364147"
                  strokeWidth="0.5"
                />
              </>
            )}
          </g>
        );
      })}

      {/* Right Wall Bays (along +X face) */}
      {rightBays.map((j) => {
        const z0 = j * unit;
        const z1 = (j + 1) * unit;
        const pad = unit * 0.1;
        return (
          <g key={`r-${j}`}>
            <polygon
              points={poly([
                p(W, 0, z0),
                p(W, 0, z1),
                p(W, wallH, z1),
                p(W, wallH, z0),
              ])}
              fill="#9F7448"
              stroke="#4D341E"
              strokeWidth="0.9"
            />
            <polygon
              points={poly([
                p(W, pad, z0 + pad),
                p(W, pad, z1 - pad),
                p(W, wallH - pad, z1 - pad),
                p(W, wallH - pad, z0 + pad),
              ])}
              fill={bayFillRight(j)}
              stroke="#5A3E24"
              strokeWidth="0.6"
            />
            {upperRow && (
              <>
                <polygon
                  points={poly([
                    p(W, wallH, z0),
                    p(W, wallH, z1),
                    p(W, totalH, z1),
                    p(W, totalH, z0),
                  ])}
                  fill="#91683F"
                  stroke="#4D341E"
                  strokeWidth="0.8"
                />
                <polygon
                  points={poly([
                    p(W, wallH + pad * 0.7, z0 + pad),
                    p(W, wallH + pad * 0.7, z1 - pad),
                    p(W, totalH - pad * 0.7, z1 - pad),
                    p(W, totalH - pad * 0.7, z0 + pad),
                  ])}
                  fill="#CFDDE3"
                  stroke="#364147"
                  strokeWidth="0.5"
                />
              </>
            )}
          </g>
        );
      })}

      {/* Clean horizontal timber frieze (separates level clerestory from roof deck) */}
      <polygon
        points={poly([
          p(0, totalH, D),
          p(W, totalH, D),
          p(W, totalH + friezeH + (isLive ? slopeFrontBoost * 0.75 : 0), D),
          p(0, totalH + friezeH + (isLive ? slopeFrontBoost * 0.75 : 0), D),
        ])}
        fill="#A47649"
        stroke="#4D341E"
        strokeWidth="0.7"
      />
      {!open && (
        <polygon
          points={poly([
            p(W, totalH, D),
            p(W, totalH, 0),
            p(W, totalH + friezeH, 0),
            p(W, totalH + friezeH + (isLive ? slopeFrontBoost * 0.75 : 0), D),
          ])}
          fill="#8E643C"
          stroke="#4D341E"
          strokeWidth="0.7"
        />
      )}

      {/* Optional 3-inch Greenwood steel corner tubes (Jack's Hill Live Spec only) */}
      {isLive && !open && (
        <g>
          {[
            [0, D],
            [W, D],
            [W, 0],
          ].map(([cx, cz], idx) => {
            const top = p(cx, totalH + friezeH + (cz === D ? slopeFrontBoost * 0.7 : 0), cz);
            const bot = p(cx, 0, cz);
            return (
              <line
                key={idx}
                x1={top.x}
                y1={top.y}
                x2={bot.x}
                y2={bot.y}
                stroke="#3C464E"
                strokeWidth="3.2"
                strokeLinecap="square"
              />
            );
          })}
        </g>
      )}

      {/* Corrugated Galvanized Zinc Roof (only when not single-piece) */}
      {presetId !== 'one-piece' && (
        <g>
          <polygon
            points={poly([rf0, rf1, rf2, rf3])}
            fill="#C7CFD4"
            stroke="#4B555D"
            strokeWidth="1"
          />
          {/* Corrugation ribs */}
          {Array.from({ length: Math.min(12, bx + 2) }, (_, i) => {
            const t = (i + 1) / (Math.min(12, bx + 2) + 1);
            const a = { x: rf0.x + (rf1.x - rf0.x) * t, y: rf0.y + (rf1.y - rf0.y) * t };
            const b = { x: rf3.x + (rf2.x - rf3.x) * t, y: rf3.y + (rf2.y - rf3.y) * t };
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#9EA8AF"
                strokeWidth="0.65"
              />
            );
          })}
          {/* Roof fascia edges */}
          <polygon
            points={poly([rf0, rf1, rf1b, rf0b])}
            fill="#8D98A0"
            stroke="#4B555D"
            strokeWidth="0.8"
          />
          <polygon
            points={poly([rf1, rf2, rf2b, rf1b])}
            fill="#737E86"
            stroke="#4B555D"
            strokeWidth="0.8"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Technical SVG elevation drawing for each individual Neueklasse cassette piece.
 */
export function PieceTechnicalSvg({ code }: { code: PieceCode }) {
  if (code === 'UP') {
    return (
      <svg viewBox="0 0 200 100" className="w-full h-28" role="img" aria-label="Upper clerestory cassette 50 by 26 inches">
        <rect x="20" y="24" width="160" height="52" fill="#B98A58" stroke="#4D341E" strokeWidth="1.5" />
        <rect x="29" y="32" width="142" height="36" fill="#DCE8EE" stroke="#2D373D" strokeWidth="1.5" />
        <line x1="29" y1="68" x2="62" y2="32" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2" />
        <line x1="48" y1="68" x2="81" y2="32" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
        <text x="100" y="92" textAnchor="middle" fontSize="9" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
          50 × 26 × 3½ IN · LEVEL CLERESTORY
        </text>
      </svg>
    );
  }

  if (code === 'RF') {
    return (
      <svg viewBox="0 0 200 120" className="w-full h-28" role="img" aria-label="Corrugated zinc roof cassette">
        <polygon points="28,72 152,44 176,60 52,88" fill="#C7CFD4" stroke="#4B555D" strokeWidth="1.4" />
        <polygon points="28,72 52,88 52,96 28,80" fill="#A47649" stroke="#4D341E" strokeWidth="1" />
        <polygon points="52,88 176,60 176,68 52,96" fill="#8C6239" stroke="#4D341E" strokeWidth="1" />
        {[0.16, 0.32, 0.48, 0.64, 0.8].map((t, idx) => (
          <line
            key={idx}
            x1={28 + (152 - 28) * t}
            y1={72 + (44 - 72) * t}
            x2={52 + (176 - 52) * t}
            y2={88 + (60 - 88) * t}
            stroke="#8B969E"
            strokeWidth="1"
          />
        ))}
        <text x="100" y="112" textAnchor="middle" fontSize="9" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
          50 × 98 IN · TWO-GROOVE ZINC LAP
        </text>
      </svg>
    );
  }

  if (code === 'FL') {
    return (
      <svg viewBox="0 0 200 120" className="w-full h-28" role="img" aria-label="Flush plywood floor cassette">
        <polygon points="28,68 152,40 176,58 52,86" fill="#D9B689" stroke="#5A3E24" strokeWidth="1.4" />
        <polygon points="28,68 52,86 52,96 28,78" fill="#B58756" stroke="#4D341E" strokeWidth="1" />
        <polygon points="52,86 176,58 176,68 52,96" fill="#9A6F42" stroke="#4D341E" strokeWidth="1" />
        <line x1="65" y1="60" x2="89" y2="78" stroke="#BC9363" strokeWidth="0.9" strokeDasharray="3 2" />
        <line x1="110" y1="50" x2="134" y2="68" stroke="#BC9363" strokeWidth="0.9" strokeDasharray="3 2" />
        <text x="100" y="112" textAnchor="middle" fontSize="9" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
          50 × 98 IN · FLUSH PLY DECK
        </text>
      </svg>
    );
  }

  // Vertical wall cassettes: SO, GL, LV, DR, SV
  return (
    <svg viewBox="0 0 160 150" className="w-full h-28" role="img" aria-label={`${code} wall cassette technical elevation`}>
      {/* Outer 2x4 timber chassis */}
      <rect x="44" y="10" width="72" height="122" fill="#B98A58" stroke="#4D341E" strokeWidth="1.5" />
      {/* Inner routed compression infill */}
      {code === 'SO' && (
        <g>
          <rect x="52" y="18" width="56" height="106" fill="#DCB98E" stroke="#7A5635" strokeWidth="0.9" />
          <line x1="64" y1="20" x2="64" y2="122" stroke="#CFA97A" strokeWidth="0.7" />
          <line x1="82" y1="20" x2="82" y2="122" stroke="#CFA97A" strokeWidth="0.7" />
          <line x1="98" y1="20" x2="98" y2="122" stroke="#CFA97A" strokeWidth="0.7" />
        </g>
      )}
      {code === 'GL' && (
        <g>
          <rect x="51" y="17" width="58" height="108" fill="#2A3136" />
          <rect x="54" y="20" width="52" height="102" fill="#D9E8EE" />
          <line x1="56" y1="54" x2="88" y2="22" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" />
          <line x1="62" y1="88" x2="104" y2="44" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.4" />
        </g>
      )}
      {code === 'LV' && (
        <g>
          <rect x="52" y="18" width="56" height="106" fill="#6F4B2B" />
          {Array.from({ length: 14 }, (_, i) => (
            <rect
              key={i}
              x="54"
              y={21 + i * 7.3}
              width="52"
              height="4.4"
              fill="#CFA373"
              stroke="#5A3B20"
              strokeWidth="0.5"
            />
          ))}
        </g>
      )}
      {code === 'DR' && (
        <g>
          <rect x="51" y="17" width="58" height="115" fill="#2B3136" />
          <rect x="54" y="20" width="52" height="110" fill="#B58454" stroke="#4D341E" strokeWidth="0.8" />
          <rect x="61" y="27" width="38" height="52" fill="#D9E8EE" stroke="#2B3136" strokeWidth="1" />
          <rect x="97" y="84" width="4" height="11" rx="1" fill="#1C1917" />
        </g>
      )}
      {code === 'SV' && (
        <g>
          <rect x="52" y="18" width="56" height="106" fill="#D5B286" stroke="#7A5635" strokeWidth="0.9" />
          <rect x="56" y="76" width="48" height="42" fill="#C9A274" stroke="#6B4B2D" strokeWidth="0.8" strokeDasharray="3 2" />
          <circle cx="80" cy="92" r="2.2" fill="#5A3E24" />
          <circle cx="80" cy="104" r="2.2" fill="#5A3E24" />
        </g>
      )}
      {/* Concealed edge-bolt position ticks on outer stile */}
      <line x1="39" y1="32" x2="44" y2="32" stroke="#173B31" strokeWidth="1.5" />
      <line x1="39" y1="108" x2="44" y2="108" stroke="#173B31" strokeWidth="1.5" />
      <line x1="116" y1="32" x2="121" y2="32" stroke="#173B31" strokeWidth="1.5" />
      <line x1="116" y1="108" x2="121" y2="108" stroke="#173B31" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Horizontal section detail proving the locked chassis rule:
 * 1/2" routed compression groove + concealed side-to-side edge bolt (zero face fasteners).
 */
export function EdgeBoltJoineryDiagram() {
  return (
    <svg
      viewBox="0 0 560 175"
      className="w-full h-auto"
      role="img"
      aria-label="Horizontal cross section showing two 2 by 4 timber cassette stiles bolted side-to-side internally with routed half-inch infill grooves and zero face bolts"
    >
      {/* Clean exterior / interior face callout lines */}
      <text x="280" y="16" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
        EXTERIOR FACE — SMOOTH OILED CEDAR PLYWOOD · ZERO EXPOSED BOLTS OR SCREWS
      </text>
      <line x1="28" y1="26" x2="532" y2="26" stroke="#D6CEBE" strokeWidth="1" strokeDasharray="4 4" />

      {/* Left cassette plywood infill seated into 1/2" routed groove */}
      <rect x="28" y="42" width="166" height="22" fill="#DCB98E" stroke="#6B4B2D" strokeWidth="1.2" />
      {/* Left 2x4 stile with routed groove */}
      <path
        d="M 180 34 H 276 V 136 H 180 V 64 H 194 V 42 H 180 Z"
        fill="#B98A58"
        stroke="#4D341E"
        strokeWidth="1.5"
      />

      {/* Right 2x4 stile with mirrored routed groove */}
      <path
        d="M 284 34 H 380 V 42 H 366 V 64 H 380 V 136 H 284 Z"
        fill="#B98A58"
        stroke="#4D341E"
        strokeWidth="1.5"
      />
      {/* Right cassette infill (e.g. glazing in 6063-T5 dark anodized U-channel) */}
      <rect x="366" y="40" width="166" height="26" fill="#2A3136" />
      <rect x="372" y="45" width="160" height="16" fill="#D5E4EA" />

      {/* Seam gap line between adjacent cassettes */}
      <line x1="280" y1="30" x2="280" y2="140" stroke="#173B31" strokeWidth="1" strokeDasharray="3 3" />

      {/* Internal edge bolt + wide washers + hex nut inside cavity */}
      <rect x="220" y="88" width="120" height="10" rx="1" fill="#3F4850" stroke="#1C1917" strokeWidth="1" />
      {/* Bolt head & wide washer (left) */}
      <rect x="210" y="82" width="10" height="22" fill="#293036" stroke="#1C1917" strokeWidth="1" />
      <rect x="220" y="80" width="4" height="26" fill="#68737C" />
      {/* Wide washer & nut (right) */}
      <rect x="336" y="80" width="4" height="26" fill="#68737C" />
      <rect x="340" y="83" width="10" height="20" fill="#293036" stroke="#1C1917" strokeWidth="1" />

      {/* Labels */}
      <text x="108" y="84" textAnchor="middle" fontSize="10" fill="#4D341E" fontFamily="Plus Jakarta Sans, sans-serif">
        1/2" routed compression groove
      </text>
      <text x="280" y="158" textAnchor="middle" fontSize="10" fill="#173B31" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
        CONCEALED SIDE-TO-SIDE EDGE BOLT + WIDE WASHERS (3½" CAVITY)
      </text>
      <text x="452" y="84" textAnchor="middle" fontSize="10" fill="#2A3136" fontFamily="Plus Jakarta Sans, sans-serif">
        Swappable 6063-T5 glazing channel
      </text>
    </svg>
  );
}
