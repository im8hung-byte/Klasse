import React from 'react';

interface TwinStileJoineryDiagramProps {
  className?: string;
}

/**
 * Mathematically exact horizontal plan-section CAD detail of the twin 2×4 stile seam.
 * Replaces AI-generated macro renders that erroneously ran the M12 bolt through the plywood dado.
 *
 * Coordinate scale: 1 inch = 48 SVG units (left/right symmetric around seam centerline x = 360).
 *  - Each stile: 1.50" wide (72u) × 3.50" deep (168u) → combined twin seam = 3.00" (144u).
 *  - Exterior face datum: y = 96.
 *  - Front 0.502" CNC dado groove: y = 108..132 (0.25"–0.752" from exterior face), 0.50" ply seated flush.
 *  - Solid unbroken timber web separating dado from bolt: y = 132..192 (1.25" of solid timber!).
 *  - Horizontal M12 × 100mm HDG through-bolt centerline: y = 212 (2.42" from exterior face — rear cavity).
 *  - Interior face datum: y = 264.
 */
export const TwinStileJoineryDiagram: React.FC<TwinStileJoineryDiagramProps> = ({ className = '' }) => {
  return (
    <div
      className={`relative w-full h-full bg-[#F5F3EE] text-[#131314] flex flex-col justify-between overflow-hidden select-none ${className}`}
    >
      <svg
        viewBox="0 0 720 420"
        className="w-full h-full"
        role="img"
        aria-label="Exact plan-section CAD detail: two 1.5x3.5 inch vertical stiles clamped strictly behind the 0.502 inch plywood dado plane by one horizontal M12x100mm galvanized bolt"
      >
        <defs>
          <pattern id="draftGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E0DCD2" strokeWidth="0.7" />
          </pattern>
          <linearGradient id="woodStile" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D7A778" />
            <stop offset="100%" stopColor="#BA8350" />
          </linearGradient>
          <linearGradient id="plyFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E4C19B" />
            <stop offset="100%" stopColor="#C9986B" />
          </linearGradient>
          <linearGradient id="hdgSteel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C7CDD2" />
            <stop offset="45%" stopColor="#8E969E" />
            <stop offset="100%" stopColor="#5C636A" />
          </linearGradient>
        </defs>

        {/* Drafting grid backdrop */}
        <rect width="720" height="420" fill="#F5F3EE" />
        <rect width="720" height="420" fill="url(#draftGrid)" />

        {/* Bottom metadata header placed clear of top card overlay badges */}
        <text x="32" y="342" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#8F5B30" letterSpacing="1.1">
          PLAN SECTION A–A · TRUE SCALE 1:1.6 (CAD)
        </text>
        <text x="688" y="342" textAnchor="end" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#5E6063">
          SEAM: 3.00&quot; (76 mm)
        </text>

        {/* Exterior side label & weather arrow */}
        <line x1="80" y1="96" x2="640" y2="96" stroke="#8F5B30" strokeWidth="1" strokeDasharray="5 4" />
        <text x="360" y="76" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="700" fill="#131314" letterSpacing="1.4">
          EXTERIOR FACE — ZERO EXPOSED FASTENERS
        </text>

        {/* Left & Right 1/2" structural cedar-face plywood sheets seated inside 0.502" dado */}
        <rect x="64" y="109" width="256" height="22" fill="url(#plyFace)" stroke="#6B4423" strokeWidth="1.2" />
        <rect x="400" y="109" width="256" height="22" fill="url(#plyFace)" stroke="#6B4423" strokeWidth="1.2" />
        {/* Ply veneer lamination lines */}
        <line x1="64" y1="114.5" x2="320" y2="114.5" stroke="#8E5A2E" strokeWidth="0.6" strokeOpacity="0.6" />
        <line x1="64" y1="120" x2="320" y2="120" stroke="#6B4423" strokeWidth="0.6" strokeOpacity="0.7" />
        <line x1="64" y1="125.5" x2="320" y2="125.5" stroke="#8E5A2E" strokeWidth="0.6" strokeOpacity="0.6" />
        <line x1="400" y1="114.5" x2="656" y2="114.5" stroke="#8E5A2E" strokeWidth="0.6" strokeOpacity="0.6" />
        <line x1="400" y1="120" x2="656" y2="120" stroke="#6B4423" strokeWidth="0.6" strokeOpacity="0.7" />
        <line x1="400" y1="125.5" x2="656" y2="125.5" stroke="#8E5A2E" strokeWidth="0.6" strokeOpacity="0.6" />

        {/* Left vertical 1.5x3.5" stile (notched with 0.502" dado groove on left face) */}
        <path
          d="M 288 96 L 359 96 L 359 264 L 288 264 L 288 132 L 320 132 L 320 108 L 288 108 Z"
          fill="url(#woodStile)"
          stroke="#59381C"
          strokeWidth="1.6"
        />
        {/* Right vertical 1.5x3.5" stile (notched with 0.502" dado groove on right face) */}
        <path
          d="M 432 96 L 361 96 L 361 264 L 432 264 L 432 132 L 400 132 L 400 108 L 432 108 Z"
          fill="url(#woodStile)"
          stroke="#59381C"
          strokeWidth="1.6"
        />

        {/* End-grain growth arc texture hints */}
        <path d="M 304 176 Q 328 164 352 178" fill="none" stroke="#8E5A2E" strokeWidth="0.8" strokeOpacity="0.45" />
        <path d="M 298 242 Q 328 228 354 244" fill="none" stroke="#8E5A2E" strokeWidth="0.8" strokeOpacity="0.45" />
        <path d="M 368 178 Q 392 164 416 176" fill="none" stroke="#8E5A2E" strokeWidth="0.8" strokeOpacity="0.45" />
        <path d="M 366 244 Q 392 228 422 242" fill="none" stroke="#8E5A2E" strokeWidth="0.8" strokeOpacity="0.45" />

        {/* Unbroken solid-timber separation ligament highlight */}
        <rect x="289" y="133" width="142" height="58" fill="#1F6E43" fillOpacity="0.09" stroke="none" />
        <text x="360" y="167" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#1F6E43">
          1.25&quot; SOLID TIMBER SEPARATION (ZERO BOLT CONTACT)
        </text>

        {/* Twin stile seam line */}
        <line x1="360" y1="90" x2="360" y2="274" stroke="#131314" strokeWidth="1" strokeDasharray="3 3" />

        {/* M12 × 100mm HDG horizontal through-bolt STRICTLY in the solid rear zone */}
        {/* Hex head (left) */}
        <rect x="266" y="198" width="16" height="28" rx="2" fill="url(#hdgSteel)" stroke="#2F3438" strokeWidth="1.2" />
        {/* Left 36mm fender washer */}
        <rect x="282" y="186" width="6" height="52" rx="1" fill="#B4BCC3" stroke="#2F3438" strokeWidth="1.1" />
        {/* Threaded M12 shaft through BOTH solid wood stiles */}
        <rect x="288" y="203" width="166" height="18" fill="url(#hdgSteel)" stroke="#2F3438" strokeWidth="1.1" />
        {/* Thread hatching on exposed right tail */}
        {[438, 443, 448, 453, 458].map((tx) => (
          <line key={tx} x1={tx} y1="204" x2={tx + 3} y2="220" stroke="#373D42" strokeWidth="0.9" />
        ))}
        {/* Right 36mm fender washer */}
        <rect x="432" y="186" width="6" height="52" rx="1" fill="#B4BCC3" stroke="#2F3438" strokeWidth="1.1" />
        {/* Hex nut (right) */}
        <rect x="438" y="198" width="15" height="28" rx="2" fill="url(#hdgSteel)" stroke="#2F3438" strokeWidth="1.2" />

        {/* Interior side datum line */}
        <line x1="80" y1="264" x2="640" y2="264" stroke="#5E6063" strokeWidth="1" strokeDasharray="5 4" />
        <text x="360" y="286" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#5E6063" letterSpacing="1.2">
          INTERIOR CAVITY — ACCESSIBLE WITH 19 mm SOCKET
        </text>

        {/* Dimension callout: 3.5" total stile depth on left */}
        <line x1="234" y1="96" x2="234" y2="264" stroke="#131314" strokeWidth="1.2" />
        <line x1="227" y1="96" x2="241" y2="96" stroke="#131314" strokeWidth="1.2" />
        <line x1="227" y1="264" x2="241" y2="264" stroke="#131314" strokeWidth="1.2" />
        <text x="222" y="184" textAnchor="end" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#131314">
          3.50&quot;
        </text>

        {/* Dimension callout: 0.502" dado on right */}
        <line x1="472" y1="108" x2="472" y2="132" stroke="#8F5B30" strokeWidth="1.2" />
        <line x1="466" y1="108" x2="478" y2="108" stroke="#8F5B30" strokeWidth="1.2" />
        <line x1="466" y1="132" x2="478" y2="132" stroke="#8F5B30" strokeWidth="1.2" />
        <text x="484" y="117" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#8F5B30">
          0.502&quot; CNC Dado
        </text>
        <text x="484" y="130" fontSize="9" fontFamily="JetBrains Mono, monospace" fill="#5E6063">
          (½&quot; cedar-face ply)
        </text>

        {/* Dimension callout: bolt spec bottom */}
        <line x1="266" y1="308" x2="453" y2="308" stroke="#131314" strokeWidth="1.2" />
        <line x1="266" y1="301" x2="266" y2="315" stroke="#131314" strokeWidth="1.2" />
        <line x1="453" y1="301" x2="453" y2="315" stroke="#131314" strokeWidth="1.2" />
        <text x="360" y="328" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="700" fill="#131314">
          M12 × 100 mm HDG Through-Bolt · 36 mm Fender Washers · 28 Nm
        </text>

        {/* Left & Right plywood labels */}
        <text x="64" y="152" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#5E6063">
          BAY N — ½&quot; PLY
        </text>
        <text x="656" y="152" textAnchor="end" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#5E6063">
          BAY N+1 — ½&quot; PLY
        </text>

        {/* Bottom engineering note bar */}
        <rect x="32" y="352" width="656" height="44" rx="10" fill="#FFFFFF" stroke="#DCD8CE" strokeWidth="1" />
        <text x="48" y="371" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="600" fill="#131314">
          4× M12 bolts per 90&quot;/98&quot; vertical seam · Clamps KD treated SYP #2 stiles (1.5&quot; + 1.5&quot; = 3.0&quot;)
        </text>
        <text x="48" y="386" fontSize="9" fontFamily="JetBrains Mono, monospace" fill="#5E6063">
          Plywood dado sits 0.25&quot; behind exterior face. Bolt axis sits 2.42&quot; behind face — 100% isolated from ply edge.
        </text>
      </svg>
    </div>
  );
};
