import {
  FloorBayType,
  FloorType,
  RoofBayType,
  UpperBayType,
  WallBayType,
} from '../lib/cassetteMath';

interface LowerFaceProps {
  type: WallBayType;
  isDusk?: boolean;
  isLiveSpec?: boolean;
  showCodeTag?: boolean;
}

function CodeTag({ code }: { code: string }) {
  return (
    <span className="pointer-events-none absolute top-0.5 left-0.5 px-1 py-[1px] rounded bg-black/72 font-mono text-[8px] font-semibold leading-none tracking-tight text-white/95 shadow-sm">
      {code}
    </span>
  );
}

/**
 * Photorealistic CSS/SVG architectural face for a 50 × 90" / 50 × 98" lower cassette.
 * Fills 100% × 100% of its locked bay cell so hot-swapping NEVER changes cassette size.
 */
export function LowerCassetteFace({
  type,
  isDusk = false,
  isLiveSpec = false,
  showCodeTag = false,
}: LowerFaceProps) {
  const frameTone = isDusk ? '#6F4A27' : '#A96E38';
  const plyTone = isDusk ? '#8A5B2E' : '#C38447';
  const innerShadow = isLiveSpec
    ? 'inset 0 0 0 1.5px rgba(34, 42, 48, 0.55)'
    : 'inset 0 0 0 2px rgba(45, 27, 12, 0.42)';

  if (type === 'SO') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          background: `linear-gradient(180deg, ${plyTone} 0%, ${isDusk ? '#6C4622' : '#AD7139'} 100%)`,
          border: `2.5px solid ${frameTone}`,
          boxShadow: innerShadow,
        }}
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(64,34,12,0.18) 0px, rgba(64,34,12,0.18) 1px, transparent 1px, transparent 5px)',
          }}
        />
        <div className="absolute inset-[3px] border border-black/20 pointer-events-none" />
        {showCodeTag && <CodeTag code="SO" />}
      </div>
    );
  }

  if (type === 'GL') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: `2.5px solid ${frameTone}`,
          background: isDusk
            ? 'linear-gradient(180deg, rgba(254,226,158,0.92) 0%, rgba(226,144,58,0.88) 54%, rgba(92,52,22,0.92) 100%)'
            : 'linear-gradient(180deg, rgba(72,54,38,0.68) 0%, rgba(114,132,140,0.48) 38%, rgba(168,148,120,0.58) 76%, rgba(102,86,68,0.72) 100%)',
          boxShadow: 'inset 0 0 0 1.5px rgba(24,24,26,0.72)',
        }}
      >
        {/* Warm sunlit interior cedar rafters & dining-hall depth visible behind clear glass */}
        <div
          className="absolute inset-x-0 top-0 h-[22%] pointer-events-none"
          style={{
            background: isDusk
              ? 'repeating-linear-gradient(90deg, rgba(94,56,22,0.45) 0px, rgba(94,56,22,0.45) 4px, transparent 4px, transparent 14px)'
              : 'repeating-linear-gradient(90deg, rgba(84,52,24,0.42) 0px, rgba(84,52,24,0.42) 3px, rgba(212,174,126,0.18) 3px, rgba(212,174,126,0.18) 12px)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[34%] pointer-events-none"
          style={{
            background: isDusk
              ? 'linear-gradient(180deg, transparent, rgba(255,204,118,0.55))'
              : 'linear-gradient(180deg, transparent, rgba(196,178,154,0.46))',
          }}
        />
        {/* Crisp architectural Fresnel sky glaze diagonal */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isDusk
              ? 'radial-gradient(circle at 50% 28%, rgba(255,244,204,0.72), transparent 64%)'
              : 'linear-gradient(122deg, rgba(214,236,248,0.34) 0%, rgba(255,255,255,0.42) 24%, rgba(255,255,255,0.08) 42%, transparent 56%)',
          }}
        />
        {showCodeTag && <CodeTag code="GL" />}
      </div>
    );
  }

  if (type === 'LV') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: `2.5px solid ${frameTone}`,
          backgroundColor: isDusk ? '#4A3018' : '#5E3D1E',
          boxShadow: innerShadow,
        }}
      >
        <div
          className="absolute inset-[1px]"
          style={{
            backgroundImage: isDusk
              ? 'repeating-linear-gradient(180deg, #9B6733 0px, #9B6733 3px, #35210F 3px, #35210F 6px)'
              : 'repeating-linear-gradient(180deg, #C7894A 0px, #C7894A 3px, #4C2F16 3px, #4C2F16 6px)',
          }}
        />
        {showCodeTag && <CodeTag code="LV" />}
      </div>
    );
  }

  if (type === 'DR') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: `2.5px solid ${frameTone}`,
          background: isDusk
            ? 'linear-gradient(180deg, #8F5E30 0%, #6D4621 100%)'
            : 'linear-gradient(180deg, #BD7F44 0%, #9E6530 100%)',
          boxShadow: 'inset 0 0 0 2px rgba(32,19,9,0.45)',
        }}
      >
        <div
          className="absolute inset-[3px] border border-black/35"
          style={{
            background: isDusk
              ? 'linear-gradient(180deg, rgba(255,196,112,0.18), transparent)'
              : 'linear-gradient(135deg, rgba(255,255,255,0.12), transparent)',
          }}
        />
        <div className="absolute right-[18%] top-[52%] w-[24%] h-[3px] rounded-full bg-[#E5E7EB] shadow-sm" />
        <div className="absolute left-[2px] top-[18%] w-[2px] h-[9%] bg-[#D1D5DB]" />
        <div className="absolute left-[2px] top-[46%] w-[2px] h-[9%] bg-[#D1D5DB]" />
        <div className="absolute left-[2px] top-[74%] w-[2px] h-[9%] bg-[#D1D5DB]" />
        {showCodeTag && <CodeTag code="DR" />}
      </div>
    );
  }

  // SV — Service Utility Wall Cassette (flush cedar + removable birch chase hatch)
  return (
    <div
      className="w-full h-full box-border relative overflow-hidden"
      style={{
        border: `2.5px solid ${frameTone}`,
        background: isDusk
          ? 'linear-gradient(180deg, #7A5430 0%, #593B1F 100%)'
          : 'linear-gradient(180deg, #B5814E 0%, #956537 100%)',
        boxShadow: innerShadow,
      }}
    >
      <div className="absolute inset-x-[14%] top-[14%] bottom-[18%] border border-dashed border-[#F3E8D8]/75 bg-black/10 flex flex-col items-center justify-center gap-0.5">
        <div className="w-[45%] h-[2px] bg-[#D9A77A]/90 rounded-full" />
        <div className="w-[45%] h-[2px] bg-[#1F6E43]/90 rounded-full" />
      </div>
      {showCodeTag && <CodeTag code="SV" />}
    </div>
  );
}

/**
 * Strictly level 50 × 26 × 3.5" Upper Clerestory cassette face (UG Glass / UL Louver / US Solid).
 */
export function UpperCassetteFace({
  type,
  isDusk = false,
  showCodeTag = false,
}: {
  type: UpperBayType;
  isDusk?: boolean;
  showCodeTag?: boolean;
}) {
  const frameTone = isDusk ? '#6F4A27' : '#A96E38';

  if (type === 'UG') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: `2.5px solid ${frameTone}`,
          background: isDusk
            ? 'linear-gradient(180deg, rgba(254,230,168,0.92) 0%, rgba(224,142,56,0.88) 100%)'
            : 'linear-gradient(170deg, rgba(58,44,32,0.72) 0%, rgba(118,112,102,0.52) 48%, rgba(188,176,158,0.58) 100%)',
          boxShadow: 'inset 0 0 0 1.5px rgba(26,24,22,0.84)',
        }}
      >
        {/* Subtle exposed 2x6 ceiling rafter depth visible behind clear clerestory glass */}
        <div
          className="absolute inset-x-0 top-0 h-[38%] pointer-events-none"
          style={{
            background: isDusk
              ? 'repeating-linear-gradient(90deg, rgba(88,48,18,0.44) 0px, rgba(88,48,18,0.44) 3px, transparent 3px, transparent 11px)'
              : 'repeating-linear-gradient(90deg, rgba(54,36,18,0.48) 0px, rgba(54,36,18,0.48) 3px, rgba(210,180,142,0.16) 3px, rgba(210,180,142,0.16) 11px)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(118deg, transparent 20%, rgba(255,252,246,0.34) 34%, transparent 50%)',
          }}
        />
        {showCodeTag && <CodeTag code="UG" />}
      </div>
    );
  }

  if (type === 'UL') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: `2.5px solid ${frameTone}`,
          backgroundColor: isDusk ? '#4A3018' : '#5E3D1E',
          boxShadow: 'inset 0 0 0 1.5px rgba(45,27,12,0.48)',
        }}
      >
        <div
          className="absolute inset-[1px]"
          style={{
            backgroundImage: isDusk
              ? 'repeating-linear-gradient(180deg, #9B6733 0px, #9B6733 2.5px, #2E1C0C 2.5px, #2E1C0C 5px)'
              : 'repeating-linear-gradient(180deg, #C78A4C 0px, #C78A4C 2.5px, #4C2F15 2.5px, #4C2F15 5px)',
          }}
        />
        {showCodeTag && <CodeTag code="UL" />}
      </div>
    );
  }

  // US Solid Cedar Clerestory (recessed 1/2" ply in 0.502" dado matching lower SO)
  return (
    <div
      className="w-full h-full box-border relative overflow-hidden"
      style={{
        border: `2.5px solid ${frameTone}`,
        background: isDusk
          ? 'linear-gradient(180deg, #875A2D 0%, #6A4520 100%)'
          : 'linear-gradient(180deg, #C28346 0%, #A46A34 100%)',
        boxShadow: 'inset 0 0 0 1.5px rgba(45,27,12,0.45)',
      }}
    >
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(64,34,12,0.18) 0px, rgba(64,34,12,0.18) 1px, transparent 1px, transparent 5px)',
        }}
      />
      <div className="absolute inset-[2px] border border-black/20 pointer-events-none" />
      {showCodeTag && <CodeTag code="US" />}
    </div>
  );
}

/**
 * Modular 50" Roof Cassette (RF) face — ZN Corrugated Zinc + Exposed 2×6 Rafter Eave /
 * SK Skylight / IN Insulated Cedar Soffit. Matches real architectural roof edge instead of a flat stripe.
 */
export function RoofCassetteFace({
  type,
  isDusk = false,
  isAerial = false,
  showCodeTag = false,
}: {
  type: RoofBayType;
  isDusk?: boolean;
  isAerial?: boolean;
  showCodeTag?: boolean;
}) {
  if (type === 'ZN') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden flex flex-col"
        style={{
          borderLeft: '1px solid rgba(58, 38, 20, 0.45)',
          borderRight: '1px solid rgba(58, 38, 20, 0.45)',
        }}
      >
        {/* Top Corrugated Galvanized Zinc Drip Edge */}
        <div
          className="w-full shrink-0"
          style={{
            height: isAerial ? '64%' : '36%',
            borderBottom: '1.5px solid rgba(51, 65, 85, 0.65)',
            backgroundImage: isDusk
              ? 'repeating-linear-gradient(90deg, #546273 0px, #708094 2.5px, #374151 2.5px, #374151 5px)'
              : 'repeating-linear-gradient(90deg, #D9E1E8 0px, #F4F7FA 2.5px, #8E9DAA 2.5px, #8E9DAA 5px)',
          }}
        />
        {/* Shaded Overhanging Eave Soffit + Exposed 2×6 Oiled-Cedar Rafter Tail Rhythm */}
        <div
          className="w-full flex-1 relative"
          style={{
            background: isDusk
              ? 'linear-gradient(180deg, #3D2613 0%, #57371B 100%)'
              : 'linear-gradient(180deg, #5A381B 0%, #7C4F28 100%)',
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: isDusk
                ? 'repeating-linear-gradient(90deg, transparent 0%, transparent 42%, #8F5D2E 42%, #8F5D2E 58%, transparent 58%, transparent 100%)'
                : 'repeating-linear-gradient(90deg, transparent 0%, transparent 42%, #B97B42 42%, #B97B42 58%, transparent 58%, transparent 100%)',
            }}
          />
        </div>
        {showCodeTag && <CodeTag code="ZN" />}
      </div>
    );
  }

  if (type === 'SK') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden flex flex-col"
        style={{
          border: '1.5px solid #64748B',
        }}
      >
        <div
          className="w-full h-[46%] shrink-0"
          style={{
            borderBottom: '1.5px solid rgba(148,163,184,0.8)',
            background: isDusk
              ? 'linear-gradient(135deg, rgba(255,214,132,0.88) 0%, rgba(125,180,220,0.72) 100%)'
              : 'linear-gradient(135deg, rgba(186,230,253,0.92) 0%, rgba(240,249,255,0.92) 50%, rgba(125,211,252,0.85) 100%)',
          }}
        />
        <div
          className="w-full flex-1"
          style={{
            background: isDusk
              ? 'linear-gradient(180deg, rgba(255,204,120,0.45), #523318)'
              : 'linear-gradient(180deg, rgba(224,242,254,0.55), #784D26)',
          }}
        />
        {showCodeTag && <CodeTag code="SK" />}
      </div>
    );
  }

  // IN — Insulated Cedar Soffit Roof Cassette
  return (
    <div
      className="w-full h-full box-border relative overflow-hidden flex flex-col"
      style={{
        border: '1.5px solid #7C4E26',
      }}
    >
      <div
        className="w-full h-[30%] shrink-0"
        style={{
          background: isDusk ? '#526071' : '#CBD5E1',
          borderBottom: '1px solid rgba(51,65,85,0.55)',
        }}
      />
      <div
        className="w-full flex-1"
        style={{
          background: isDusk
            ? 'linear-gradient(180deg, #6B4624 0%, #4C3016 100%)'
            : 'linear-gradient(180deg, #B2763D 0%, #8C5728 100%)',
        }}
      />
      {showCodeTag && <CodeTag code="IN" />}
    </div>
  );
}

/**
 * Modular 50" Floor Cassette (FL) face — respects active Foundation type:
 *  - When Concrete Slab (`block-curb`) + default `PL`, renders honed architectural concrete curb edge
 *  - When Pier Veranda (`ply-cassettes`) or `CD`, renders raised oiled-cedar deck rim & footing rhythm
 */
export function FloorCassetteFace({
  type,
  foundation = 'block-curb',
  isDusk = false,
  showCodeTag = false,
}: {
  type: FloorBayType;
  foundation?: FloorType;
  isDusk?: boolean;
  showCodeTag?: boolean;
}) {
  const isPierDeck = foundation === 'ply-cassettes';
  const pierBottom = isPierDeck ? '2px dashed rgba(212, 206, 194, 0.85)' : undefined;

  if (type === 'PL') {
    if (!isPierDeck) {
      // Concrete Slab Curb + Slim Cedar Sill Plate Joint (matches real concrete curb in photos)
      return (
        <div
          className="w-full h-full box-border relative overflow-hidden flex flex-col"
          style={{
            borderLeft: '1px solid rgba(90, 96, 102, 0.35)',
            borderRight: '1px solid rgba(90, 96, 102, 0.35)',
            borderBottom: '1.5px solid rgba(64, 68, 72, 0.55)',
          }}
        >
          <div
            className="w-full h-[22%] shrink-0"
            style={{ background: isDusk ? '#684422' : '#966130' }}
          />
          <div
            className="w-full flex-1"
            style={{
              background: isDusk
                ? 'linear-gradient(180deg, #7C828A 0%, #5B6068 100%)'
                : 'linear-gradient(180deg, #D2CEC4 0%, #B4AFA4 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
            }}
          />
          {showCodeTag && <CodeTag code="PL" />}
        </div>
      );
    }

    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: '1.5px solid #6E4927',
          borderBottom: pierBottom,
          background: isDusk
            ? 'linear-gradient(180deg, #8A643F 0%, #634529 100%)'
            : 'linear-gradient(180deg, #CFA06E 0%, #AE7F4F 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
        }}
      >
        {showCodeTag && <CodeTag code="PL" />}
      </div>
    );
  }

  if (type === 'CD') {
    return (
      <div
        className="w-full h-full box-border relative overflow-hidden"
        style={{
          border: '1.5px solid #5D3A1B',
          borderBottom: pierBottom,
          backgroundImage: isDusk
            ? 'repeating-linear-gradient(180deg, #8A582A 0px, #8A582A 2.5px, #3F2611 2.5px, #3F2611 4px)'
            : 'repeating-linear-gradient(180deg, #BD7B3F 0px, #BD7B3F 2.5px, #68401C 2.5px, #68401C 4px)',
        }}
      >
        {showCodeTag && <CodeTag code="CD" />}
      </div>
    );
  }

  // CN — Honed Limestone / Concrete Inlay Floor Cassette
  return (
    <div
      className="w-full h-full box-border relative overflow-hidden"
      style={{
        border: '1.5px solid #6B7280',
        borderBottom: pierBottom,
        background: isDusk
          ? 'linear-gradient(180deg, #8C929A 0%, #646A73 100%)'
          : 'linear-gradient(180deg, #D8D4CB 0%, #B8B3A8 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
      }}
    >
      {showCodeTag && <CodeTag code="CN" />}
    </div>
  );
}
