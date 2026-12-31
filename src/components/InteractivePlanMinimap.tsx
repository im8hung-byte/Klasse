import {
  ConfigState,
  getInteriorPartitionSegments,
  HouseMetrics,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';

interface InteractivePlanMinimapProps {
  config: ConfigState;
  metrics: HouseMetrics;
  activeSide: WallSide;
  onSelectSide: (side: WallSide) => void;
  onClickBay: (side: WallSide, index: number) => void;
}

const BAY_FILL: Record<WallBayType, { fill: string; stroke: string; text: string }> = {
  SO: { fill: '#C89B6E', stroke: '#7B4F28', text: '#131314' },
  GL: { fill: '#F7F8F7', stroke: '#131314', text: '#131314' },
  LV: { fill: '#E5D5C3', stroke: '#8F5B30', text: '#5A3A1E' },
  DR: { fill: '#131314', stroke: '#131314', text: '#F2F3F1' },
  SV: { fill: '#D5D8D4', stroke: '#5E6063', text: '#131314' },
};

/**
 * Interactive clickable 2D architectural floorplan synced 1-to-1 with the 3D house & Reality View.
 * Clicking any bay immediately cycles that cassette in the active model.
 */
export function InteractivePlanMinimap({
  config,
  metrics,
  activeSide,
  onSelectSide,
  onClickBay,
}: InteractivePlanMinimapProps) {
  const bx = Math.max(1, metrics.baysX);
  const bz = Math.max(0, metrics.baysZ);
  const isLinearRun = bz === 0;

  const pad = 42;
  const cell = Math.min(34, Math.floor(240 / Math.max(bx, Math.max(bz, 2))));
  const planW = bx * cell;
  const planH = isLinearRun ? cell * 1.4 : bz * cell;
  const svgW = planW + pad * 2;
  const svgH = planH + pad * 2 + 12;
  const wallT = 10;

  const partitions = !isLinearRun
    ? getInteriorPartitionSegments(config.interiorLayout, bx, bz)
    : [];

  const renderBayRect = (
    side: WallSide,
    index: number,
    type: WallBayType,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    const palette = BAY_FILL[type];
    const isActiveSide = activeSide === side;
    return (
      <g
        key={`${side}-${index}`}
        role="button"
        tabIndex={0}
        aria-label={`${side} bay ${index + 1}: ${type}. Click to cycle cassette.`}
        onClick={() => {
          onSelectSide(side);
          onClickBay(side, index);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectSide(side);
            onClickBay(side, index);
          }
        }}
        className="cursor-pointer focus:outline-none"
      >
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={2}
          fill={palette.fill}
          stroke={isActiveSide ? '#8F5B30' : palette.stroke}
          strokeWidth={isActiveSide ? 1.6 : 1}
        />
        {/* Door swing architectural quarter-arc */}
        {type === 'DR' && side === 'front' && (
          <path
            d={`M ${x} ${y} A ${w} ${w} 0 0 1 ${x + w} ${y - w * 0.72}`}
            fill="none"
            stroke="#8F5B30"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
        )}
        {/* Louver slat indicator */}
        {type === 'LV' && (
          <line
            x1={x + 2}
            y1={y + h / 2}
            x2={x + w - 2}
            y2={y + h / 2}
            stroke="#8F5B30"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
        )}
        <title>{`${side.toUpperCase()} Bay #${index + 1} · ${type} (click to swap)`}</title>
      </g>
    );
  };

  return (
    <div className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold text-[#8F5B30]">
            Interactive 50&quot; Plan Minimap
          </p>
          <p className="text-[11px] text-[#5E6063]">
            Click any bay on the plan to hot-swap it live in 3D.
          </p>
        </div>
        <span className="font-mono text-[10px] text-[#131314] tabular-nums shrink-0">
          {metrics.frontSpanFt.toFixed(1)}′ × {metrics.depthSpanFt.toFixed(1)}′
        </span>
      </div>

      <div className="rounded-xl bg-[#FFFFFF] border border-[#E3E5E2] p-2 flex items-center justify-center overflow-hidden">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto max-h-[220px]"
          role="img"
          aria-label={`Interactive ${bx} by ${bz || 1} bay floorplan`}
        >
          {/* Interior slab & 50-inch structural grid */}
          <rect
            x={pad}
            y={pad}
            width={planW}
            height={planH}
            fill="#F7F8F7"
            stroke="#E3E5E2"
            strokeWidth="1"
          />
          {Array.from({ length: bx - 1 }).map((_, i) => (
            <line
              key={`gx-${i}`}
              x1={pad + (i + 1) * cell}
              y1={pad}
              x2={pad + (i + 1) * cell}
              y2={pad + planH}
              stroke="#E3E5E2"
              strokeWidth="0.7"
              strokeDasharray="2 3"
            />
          ))}
          {!isLinearRun &&
            Array.from({ length: bz - 1 }).map((_, i) => (
              <line
                key={`gz-${i}`}
                x1={pad}
                y1={pad + (i + 1) * cell}
                x2={pad + planW}
                y2={pad + (i + 1) * cell}
                stroke="#E3E5E2"
                strokeWidth="0.7"
                strokeDasharray="2 3"
              />
            ))}

          {/* Interior Partition Walls */}
          {partitions.map((seg) => {
            if (seg.axis === 'z') {
              const x = pad + seg.lineIndex * cell;
              const y1 = pad + seg.startBay * cell;
              const y2 = pad + seg.endBay * cell;
              return (
                <line
                  key={seg.id}
                  x1={x}
                  y1={y1}
                  x2={x}
                  y2={y2}
                  stroke="#5E6063"
                  strokeWidth="2.5"
                />
              );
            }
            const y = pad + seg.lineIndex * cell;
            const x1 = pad + seg.startBay * cell;
            const x2 = pad + seg.endBay * cell;
            return (
              <line
                key={seg.id}
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke="#5E6063"
                strokeWidth="2.5"
              />
            );
          })}

          {/* Front Wall (bottom of plan, facing Kingston view) */}
          {config.walls.front.map((type, idx) =>
            renderBayRect(
              'front',
              idx,
              type,
              pad + idx * cell + 1,
              pad + planH - wallT / 2,
              cell - 2,
              wallT,
            ),
          )}

          {/* Rear Wall (top of plan) */}
          {!isLinearRun &&
            config.walls.rear.map((type, idx) =>
              renderBayRect(
                'rear',
                idx,
                type,
                pad + idx * cell + 1,
                pad - wallT / 2,
                cell - 2,
                wallT,
              ),
            )}

          {/* Left Wall */}
          {!isLinearRun &&
            config.walls.left.map((type, idx) =>
              renderBayRect(
                'left',
                idx,
                type,
                pad - wallT / 2,
                pad + idx * cell + 1,
                wallT,
                cell - 2,
              ),
            )}

          {/* Right Wall */}
          {!isLinearRun &&
            config.walls.right.map((type, idx) =>
              renderBayRect(
                'right',
                idx,
                type,
                pad + planW - wallT / 2,
                pad + idx * cell + 1,
                wallT,
                cell - 2,
              ),
            )}

          {/* Dimension Labels */}
          <text
            x={pad + planW / 2}
            y={pad + planH + 26}
            textAnchor="middle"
            fill={activeSide === 'front' ? '#8F5B30' : '#5E6063'}
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
            fontWeight={activeSide === 'front' ? '700' : '500'}
          >
            FRONT · {bx} × 50&quot; ({metrics.frontSpanFt.toFixed(1)} ft)
          </text>
          {!isLinearRun && (
            <text
              x={pad + planW / 2}
              y={pad - 16}
              textAnchor="middle"
              fill={activeSide === 'rear' ? '#8F5B30' : '#5E6063'}
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              REAR · {bz} DEEP ({metrics.depthSpanFt.toFixed(1)} ft)
            </text>
          )}
        </svg>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#5E6063]">
        {(
          [
            ['SO', 'Solid'],
            ['GL', 'Glass'],
            ['LV', 'Louver'],
            ['DR', 'Door'],
            ['SV', 'Service'],
          ] as const
        ).map(([code, label]) => (
          <span key={code} className="inline-flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-[3px] border"
              style={{
                backgroundColor: BAY_FILL[code].fill,
                borderColor: BAY_FILL[code].stroke,
              }}
              aria-hidden="true"
            />
            {code} {label}
          </span>
        ))}
      </div>
    </div>
  );
}
