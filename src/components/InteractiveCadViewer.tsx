import { MouseEvent, useMemo, useState } from 'react';
import { Maximize2, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BAY_WIDTH_IN,
  ConfigState,
  getInteriorPartitionSegments,
  HOUSE_PRESETS,
  HouseMetrics,
  normalizeUpperWalls,
  PIECE_CATALOGUE,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';
import { formatMoney, getEffectivePiecePrice, SiteSettings } from '../lib/siteSettings';

export type CadViewId = 'front' | 'rear' | 'left' | 'right' | 'floorplan' | 'roof';

interface InteractiveCadViewerProps {
  config: ConfigState;
  metrics: HouseMetrics;
  siteSettings: SiteSettings;
  onSetBayType?: (side: WallSide, index: number, type: WallBayType) => void;
}

const CAD_TABS: { id: CadViewId; label: string }[] = [
  { id: 'front', label: 'Front Elev' },
  { id: 'rear', label: 'Rear Elev' },
  { id: 'left', label: 'Left Elev' },
  { id: 'right', label: 'Right Elev' },
  { id: 'floorplan', label: 'Floorplan' },
  { id: 'roof', label: 'Roof Plan' },
];

const BAY_FILL: Record<WallBayType, string> = {
  SO: '#D6B088',
  GL: '#E3EEF0',
  LV: '#C69764',
  DR: '#A87443',
  SV: '#D5D2CA',
};

const SWAP_TYPES: WallBayType[] = ['SO', 'GL', 'LV', 'DR', 'SV'];

export function InteractiveCadViewer({
  config,
  metrics,
  siteSettings,
  onSetBayType,
}: InteractiveCadViewerProps) {
  const [view, setView] = useState<CadViewId>('front');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedBay, setSelectedBay] = useState<{ side: WallSide; index: number } | null>({
    side: 'front',
    index: 0,
  });

  const preset = HOUSE_PRESETS[config.presetId];
  const isOnePiece = config.presetId === 'one-piece';
  const normUppers = useMemo(
    () => normalizeUpperWalls(config.walls, config.upperWalls),
    [config.walls, config.upperWalls],
  );
  const partitionSegments = useMemo(
    () => getInteriorPartitionSegments(config.interiorLayout, metrics.baysX, metrics.baysZ),
    [config.interiorLayout, metrics.baysX, metrics.baysZ],
  );

  const activeSelection = useMemo(() => {
    if (!selectedBay) return null;
    const arr = config.walls[selectedBay.side];
    if (!arr || arr.length === 0) return null;
    const idx = Math.min(selectedBay.index, arr.length - 1);
    const code = arr[idx];
    const spec = PIECE_CATALOGUE[code];
    return {
      side: selectedBay.side,
      index: idx,
      code,
      spec,
      priceJmd: getEffectivePiecePrice(code, siteSettings),
    };
  }, [selectedBay, config.walls, siteSettings]);

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    setDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const limit = (zoom - 1) * 220;
    const nx = Math.max(-limit, Math.min(limit, e.clientX - dragOrigin.x));
    const ny = Math.max(-limit, Math.min(limit, e.clientY - dragOrigin.y));
    setPan({ x: nx, y: ny });
  };
  const stopDrag = () => setDragging(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const renderElevation = (side: WallSide) => {
    const bays = config.walls[side];
    const upperBays = normUppers[side];
    const hasSideWall = bays.length > 0;

    if (!hasSideWall) {
      return (
        <g>
          <text
            x={460}
            y={215}
            textAnchor="middle"
            fill="#5E6063"
            fontSize="14"
            fontFamily="JetBrains Mono, monospace"
          >
            {preset.name} has zero return walls on the {side} elevation (open linear / standalone).
          </text>
          <text
            x={460}
            y={240}
            textAnchor="middle"
            fill="#8F5B30"
            fontSize="12"
            fontFamily="JetBrains Mono, monospace"
          >
            Nominal wall cassette thickness: 3.5 in (89 mm) · Height: {metrics.lowerHeightIn} in
          </text>
        </g>
      );
    }

    const totalSpanIn = bays.length * BAY_WIDTH_IN;
    const totalSpanFt = Number((totalSpanIn / 12).toFixed(1));
    const maxDrawW = 720;
    const bayW = Math.min(92, maxDrawW / bays.length);
    const drawW = bayW * bays.length;
    const startX = (920 - drawW) / 2;
    const lowerH = Math.round(bayW * (metrics.lowerHeightIn / BAY_WIDTH_IN));
    const clampedLowerH = Math.min(185, Math.max(105, lowerH));
    const upperH = config.upperRow ? Math.round(clampedLowerH * (26 / metrics.lowerHeightIn)) : 0;
    const curbY = 342;
    const lowerY = curbY - clampedLowerH;
    const upperY = lowerY - upperH;

    return (
      <g>
        {/* Ground datum & concrete curb */}
        <line x1={60} y1={curbY + 10} x2={860} y2={curbY + 10} stroke="#C8CCC6" strokeWidth="1" />
        <rect
          x={startX - 10}
          y={curbY}
          width={drawW + 20}
          height={10}
          fill="#D4D6D2"
          stroke="#6A6D70"
          strokeWidth="1"
        />

        {/* Mono-slope corrugated zinc roof + rafters */}
        {config.roofOn && !isOnePiece && (
          <g>
            <rect
              x={startX - 12}
              y={upperY - 12}
              width={drawW + 24}
              height={7}
              fill="#B28455"
              stroke="#463322"
              strokeWidth="1"
            />
            <rect
              x={startX - 18}
              y={upperY - 21}
              width={drawW + 36}
              height={9}
              fill="#9AA2A9"
              stroke="#3B3F43"
              strokeWidth="1"
            />
            {side === 'rear' && (
              <rect
                x={startX - 16}
                y={upperY - 13}
                width={drawW + 32}
                height={5}
                rx={2.5}
                fill="#7D868E"
              />
            )}
          </g>
        )}

        {/* Interactive lower & upper bays */}
        {bays.map((code, idx) => {
          const bx = startX + idx * bayW;
          const isSelected = selectedBay?.side === side && selectedBay?.index === idx;
          const uCode = upperBays[idx] ?? 'UG';
          return (
            <g
              key={`${side}-${idx}`}
              onClick={() => setSelectedBay({ side, index: idx })}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Inspect ${side} bay ${idx + 1}: ${PIECE_CATALOGUE[code].name}`}
            >
              <rect
                x={bx}
                y={lowerY}
                width={bayW}
                height={clampedLowerH}
                fill={BAY_FILL[code]}
                stroke={isSelected ? '#131314' : '#4C3927'}
                strokeWidth={isSelected ? 2.8 : 1.15}
              />
              {code === 'GL' && (
                <rect
                  x={bx + 6}
                  y={lowerY + 6}
                  width={bayW - 12}
                  height={clampedLowerH - 12}
                  fill="#F3F8F9"
                  stroke="#3E494D"
                  strokeWidth="0.9"
                />
              )}
              {code === 'LV' &&
                Array.from({ length: 10 }, (_, lIdx) => {
                  const ly = lowerY + 12 + lIdx * ((clampedLowerH - 24) / 9);
                  return (
                    <line
                      key={lIdx}
                      x1={bx + 6}
                      y1={ly}
                      x2={bx + bayW - 6}
                      y2={ly}
                      stroke="#6E4925"
                      strokeWidth="1"
                    />
                  );
                })}
              {code === 'DR' && (
                <g>
                  <rect
                    x={bx + 7}
                    y={lowerY + 6}
                    width={bayW - 14}
                    height={clampedLowerH - 6}
                    fill="none"
                    stroke="#3C2918"
                    strokeWidth="1"
                  />
                  <circle cx={bx + bayW - 14} cy={lowerY + clampedLowerH * 0.54} r="2.6" fill="#232426" />
                </g>
              )}
              <text
                x={bx + bayW / 2}
                y={lowerY + clampedLowerH / 2 + 4}
                textAnchor="middle"
                fill="#131314"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {code}
              </text>
              <text
                x={bx + bayW / 2}
                y={curbY + 25}
                textAnchor="middle"
                fill="#5E6063"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                B{idx + 1} · 50&quot;
              </text>

              {config.upperRow && !isOnePiece && (
                <g>
                  <rect
                    x={bx}
                    y={upperY}
                    width={bayW}
                    height={upperH}
                    fill={uCode === 'UG' ? '#EAF2F4' : uCode === 'UL' ? '#C99E6F' : '#D6B088'}
                    stroke="#4C3927"
                    strokeWidth="1"
                  />
                  <text
                    x={bx + bayW / 2}
                    y={upperY + upperH / 2 + 3.5}
                    textAnchor="middle"
                    fill="#131314"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {uCode}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Top overall span dimension line */}
        <line x1={startX} y1={upperY - 40} x2={startX + drawW} y2={upperY - 40} stroke="#131314" strokeWidth="1" />
        <line x1={startX} y1={upperY - 46} x2={startX} y2={upperY - 34} stroke="#131314" strokeWidth="1" />
        <line x1={startX + drawW} y1={upperY - 46} x2={startX + drawW} y2={upperY - 34} stroke="#131314" strokeWidth="1" />
        <rect x={460 - 115} y={upperY - 52} width={230} height={22} rx={4} fill="#FAFBFA" />
        <text
          x={460}
          y={upperY - 37}
          textAnchor="middle"
          fill="#131314"
          fontSize="11"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {bays.length} × 50&quot; = {totalSpanIn}&quot; ({totalSpanFt} FT)
        </text>

        {/* Left height dimension */}
        <line x1={startX - 36} y1={lowerY} x2={startX - 36} y2={curbY} stroke="#8F5B30" strokeWidth="1" />
        <text
          x={startX - 44}
          y={lowerY + clampedLowerH / 2 + 4}
          textAnchor="end"
          fill="#8F5B30"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {metrics.lowerHeightIn}&quot;
        </text>
        {config.upperRow && !isOnePiece && (
          <text
            x={startX - 44}
            y={upperY + upperH / 2 + 3}
            textAnchor="end"
            fill="#5E6063"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            26&quot;
          </text>
        )}
      </g>
    );
  };

  const renderFloorplan = () => {
    if (isOnePiece) {
      return (
        <g>
          <rect x={280} y={198} width={360} height={24} fill="#D6B088" stroke="#131314" strokeWidth="1.5" />
          <text x={460} y={180} textAnchor="middle" fill="#131314" fontSize="12" fontFamily="JetBrains Mono, monospace">
            50.0 in WIDTH × 3.5 in DEPTH (STANDALONE MODULE 1×0)
          </text>
          <text x={460} y={248} textAnchor="middle" fill="#5E6063" fontSize="11" fontFamily="JetBrains Mono, monospace">
            0 sq ft enclosed floor area · Concealed M12 edge-bolt channel along both 90&quot; vertical stiles
          </text>
        </g>
      );
    }

    const cols = Math.max(1, metrics.baysX);
    const rows = Math.max(1, metrics.baysZ);
    const cell = Math.min(62, 620 / cols, 260 / rows);
    const w = cell * cols;
    const h = cell * rows;
    const px = (920 - w) / 2;
    const py = (410 - h) / 2;

    return (
      <g>
        {/* 50-inch structural grid */}
        {Array.from({ length: cols + 1 }, (_, i) => (
          <line
            key={`gx-${i}`}
            x1={px + i * cell}
            y1={py}
            x2={px + i * cell}
            y2={py + h}
            stroke="#E1E4DF"
            strokeWidth="1"
          />
        ))}
        {Array.from({ length: rows + 1 }, (_, j) => (
          <line
            key={`gz-${j}`}
            x1={px}
            y1={py + j * cell}
            x2={px + w}
            y2={py + j * cell}
            stroke="#E1E4DF"
            strokeWidth="1"
          />
        ))}

        {/* Perimeter walls clickable by bay */}
        {config.walls.front.map((code, idx) => (
          <rect
            key={`fp-f-${idx}`}
            x={px + idx * cell}
            y={py + h - 7}
            width={cell}
            height={10}
            fill={BAY_FILL[code]}
            stroke={selectedBay?.side === 'front' && selectedBay.index === idx ? '#131314' : '#4C3927'}
            strokeWidth={selectedBay?.side === 'front' && selectedBay.index === idx ? 2.4 : 1}
            className="cursor-pointer"
            onClick={() => setSelectedBay({ side: 'front', index: idx })}
          />
        ))}
        {config.walls.rear.map((code, idx) => (
          <rect
            key={`fp-r-${idx}`}
            x={px + idx * cell}
            y={py - 3}
            width={cell}
            height={10}
            fill={BAY_FILL[code]}
            stroke={selectedBay?.side === 'rear' && selectedBay.index === idx ? '#131314' : '#4C3927'}
            strokeWidth={selectedBay?.side === 'rear' && selectedBay.index === idx ? 2.4 : 1}
            className="cursor-pointer"
            onClick={() => setSelectedBay({ side: 'rear', index: idx })}
          />
        ))}
        {config.walls.left.map((code, idx) => (
          <rect
            key={`fp-l-${idx}`}
            x={px - 3}
            y={py + idx * cell}
            width={10}
            height={cell}
            fill={BAY_FILL[code]}
            stroke={selectedBay?.side === 'left' && selectedBay.index === idx ? '#131314' : '#4C3927'}
            strokeWidth={selectedBay?.side === 'left' && selectedBay.index === idx ? 2.4 : 1}
            className="cursor-pointer"
            onClick={() => setSelectedBay({ side: 'left', index: idx })}
          />
        ))}
        {config.walls.right.map((code, idx) => (
          <rect
            key={`fp-rt-${idx}`}
            x={px + w - 7}
            y={py + idx * cell}
            width={10}
            height={cell}
            fill={BAY_FILL[code]}
            stroke={selectedBay?.side === 'right' && selectedBay.index === idx ? '#131314' : '#4C3927'}
            strokeWidth={selectedBay?.side === 'right' && selectedBay.index === idx ? 2.4 : 1}
            className="cursor-pointer"
            onClick={() => setSelectedBay({ side: 'right', index: idx })}
          />
        ))}

        {/* Interior partition runs */}
        {partitionSegments.map((seg) =>
          seg.axis === 'x' ? (
            <line
              key={seg.id}
              x1={px + seg.startBay * cell}
              y1={py + seg.lineIndex * cell}
              x2={px + seg.endBay * cell}
              y2={py + seg.lineIndex * cell}
              stroke="#1B4332"
              strokeWidth="4.5"
              strokeLinecap="square"
            />
          ) : (
            <line
              key={seg.id}
              x1={px + seg.lineIndex * cell}
              y1={py + seg.startBay * cell}
              x2={px + seg.lineIndex * cell}
              y2={py + seg.endBay * cell}
              stroke="#1B4332"
              strokeWidth="4.5"
              strokeLinecap="square"
            />
          ),
        )}

        {/* Center room & area annotation */}
        <text
          x={px + w / 2}
          y={py + h / 2 - 4}
          textAnchor="middle"
          fill="#131314"
          fontSize="13"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {preset.name.toUpperCase()} · {metrics.footprintSqFt.toLocaleString()} SQ FT
        </text>
        <text
          x={px + w / 2}
          y={py + h / 2 + 16}
          textAnchor="middle"
          fill="#5E6063"
          fontSize="10.5"
          fontFamily="JetBrains Mono, monospace"
        >
          {metrics.frontSpanFt} FT × {metrics.depthSpanFt} FT · {partitionSegments.length} INTERIOR RUN
          {partitionSegments.length === 1 ? '' : 'S'}
        </text>

        {/* Compass & span annotations */}
        <text x={px + w / 2} y={py - 18} textAnchor="middle" fill="#5E6063" fontSize="10" fontFamily="JetBrains Mono, monospace">
          NORTH / REAR ELEVATION · {metrics.frontSpanFt} FT ({metrics.baysX} BAYS)
        </text>
        <text x={px + w / 2} y={py + h + 28} textAnchor="middle" fill="#8F5B30" fontSize="10" fontFamily="JetBrains Mono, monospace">
          SOUTH / HARBOUR FRONT ELEVATION · CLICK ANY BAY TO INSPECT OR SWAP
        </text>
      </g>
    );
  };

  const renderRoofPlan = () => {
    if (isOnePiece || !config.roofOn) {
      return (
        <text x={460} y={210} textAnchor="middle" fill="#5E6063" fontSize="13" fontFamily="JetBrains Mono, monospace">
          Roof deck is currently disabled or not applicable to Module 1×0.
        </text>
      );
    }

    const cols = Math.max(1, metrics.baysX);
    const roofRows = Math.max(1, Math.round(metrics.roofCassetteCount / cols));
    const cellW = Math.min(68, 640 / cols);
    const cellH = Math.min(58, 250 / roofRows);
    const w = cellW * cols;
    const h = cellH * roofRows;
    const rx = (920 - w) / 2;
    const ry = (410 - h) / 2;

    return (
      <g>
        <rect x={rx} y={ry} width={w} height={h} fill="#ECEFF1" stroke="#2D3236" strokeWidth="1.5" />
        {/* 6" Rear Gutter along North edge */}
        <rect x={rx - 6} y={ry - 10} width={w + 12} height={9} rx={3} fill="#7A838C" stroke="#2D3236" strokeWidth="1" />
        <text x={rx + w / 2} y={ry - 18} textAnchor="middle" fill="#131314" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          6&quot; HALF-ROUND GALVANIZED REAR GUTTER (2% MONO-SLOPE FALL TOWARD NORTH)
        </text>

        {Array.from({ length: cols }, (_, c) =>
          Array.from({ length: roofRows }, (_, r) => (
            <g key={`rf-${c}-${r}`}>
              <rect
                x={rx + c * cellW}
                y={ry + r * cellH}
                width={cellW}
                height={cellH}
                fill="none"
                stroke="#8D959D"
                strokeWidth="0.9"
                strokeDasharray="4 3"
              />
              <text
                x={rx + c * cellW + cellW / 2}
                y={ry + r * cellH + cellH / 2 + 3}
                textAnchor="middle"
                fill="#5E6063"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                RF {c + 1}.{r + 1}
              </text>
            </g>
          )),
        )}

        <text x={rx + w / 2} y={ry + h + 26} textAnchor="middle" fill="#8F5B30" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          {metrics.roofCassetteCount} ROOF CASSETTES ({cols} COLUMNS × {roofRows} ROWS) · 26-GA CORRUGATED ZINC
        </text>
      </g>
    );
  };

  return (
    <div
      data-testid="interactive-cad-viewer"
      className="rounded-3xl bg-[#FFFFFF] border border-[#E3E5E2] overflow-hidden shadow-[0_14px_40px_-24px_rgba(19,19,20,0.12)]"
    >
      {/* Top Toolbar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#E3E5E2] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#EFF1EE]" role="tablist" aria-label="Architectural CAD views">
          {CAD_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`cad-tab-${tab.id}`}
              aria-selected={view === tab.id}
              onClick={() => {
                setView(tab.id);
                if (tab.id === 'front' || tab.id === 'rear' || tab.id === 'left' || tab.id === 'right') {
                  if (config.walls[tab.id].length > 0) {
                    setSelectedBay({ side: tab.id, index: 0 });
                  }
                }
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === tab.id
                  ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                  : 'text-[#5E6063] hover:text-[#131314]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            className="p-2 rounded-full bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
            aria-label="Zoom out CAD drawing"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="font-mono text-[11px] text-[#131314] tabular-nums w-11 text-center">
            {zoom.toFixed(2)}×
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            className="p-2 rounded-full bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
            aria-label="Zoom in CAD drawing"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-2 rounded-full bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
            aria-label="Reset CAD zoom and pan"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive Vector Canvas */}
      <div
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        className={`relative bg-[#FAFBFA] overflow-hidden select-none ${
          zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragging ? 'none' : 'transform 160ms ease-out',
          }}
        >
          <svg
            viewBox="0 0 920 420"
            className="w-full h-auto max-h-[440px] block"
            role="img"
            aria-label={`Interactive CAD ${view} drawing for ${preset.name}`}
          >
            <defs>
              <pattern id="cad-micro-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ECEEEB" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width="920" height="420" fill="url(#cad-micro-grid)" />
            {view === 'floorplan'
              ? renderFloorplan()
              : view === 'roof'
                ? renderRoofPlan()
                : renderElevation(view)}
          </svg>
        </div>

        {zoom > 1 && (
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#131314]/80 text-[#F2F3F1] text-[10px] font-mono pointer-events-none">
            <Move className="w-3 h-3" aria-hidden="true" />
            Drag to pan
          </div>
        )}
      </div>

      {/* Synchronized Component Inspector Bar */}
      {activeSelection && (
        <div className="px-4 sm:px-6 py-4 border-t border-[#E3E5E2] bg-[#FFFFFF] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] text-[#8F5B30] uppercase">
              Selected Structural Component · {activeSelection.side} Bay #{activeSelection.index + 1}
            </p>
            <p className="text-sm font-semibold text-[#131314]">
              {activeSelection.spec.code} — {activeSelection.spec.name}{' '}
              <span className="font-mono text-xs font-normal text-[#5E6063] tabular-nums">
                (50 × {metrics.lowerHeightIn} × 3.5 in · {activeSelection.spec.weightLbs} lbs ·{' '}
                {formatMoney(activeSelection.priceJmd, siteSettings)})
              </span>
            </p>
            <p className="text-xs text-[#5E6063]">{activeSelection.spec.specLine}</p>
          </div>

          {onSetBayType && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] text-[#5E6063] mr-1 inline-flex items-center gap-1">
                <Maximize2 className="w-3 h-3" aria-hidden="true" />
                Swap Bay:
              </span>
              {SWAP_TYPES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSetBayType(activeSelection.side, activeSelection.index, code)}
                  className={`px-2.5 py-1.5 rounded-full font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    activeSelection.code === code
                      ? 'bg-[#131314] text-[#F2F3F1]'
                      : 'bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
