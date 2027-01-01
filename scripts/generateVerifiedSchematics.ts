import fs from 'node:fs';
import path from 'node:path';
import {
  BAY_WIDTH_IN,
  computeHouseMetrics,
  createInitialConfig,
  HOUSE_PRESETS,
  PresetId,
  WallBayType,
} from '../src/lib/cassetteMath.ts';

const OUT_DIR = path.resolve('public/assets/images/verified');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BAY_COLORS: Record<WallBayType, { fill: string; stroke: string; label: string }> = {
  SO: { fill: '#C8A57E', stroke: '#4E3924', label: 'SO' },
  GL: { fill: '#C9DCE6', stroke: '#2F434E', label: 'GL' },
  LV: { fill: '#B68A5C', stroke: '#4E3924', label: 'LV' },
  DR: { fill: '#7B5433', stroke: '#2A1D12', label: 'DR' },
  SV: { fill: '#94989B', stroke: '#323639', label: 'SV' },
};

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function headerSvg(title: string, subtitle: string, w: number): string {
  return `
  <rect x="0" y="0" width="${w}" height="64" fill="#131314"/>
  <text x="28" y="29" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" fill="#F2F3F1">${esc(title)}</text>
  <text x="28" y="49" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" fill="#C4C7C5">${esc(subtitle)}</text>
  <text x="${w - 28}" y="29" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="600" fill="#D9A77A">DIMENSIONED TECHNICAL SCHEMATIC</text>
  <text x="${w - 28}" y="47" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" fill="#9AA0A6">NOT A PHOTOGRAPH · DERIVED FROM cassetteMath.ts</text>`;
}

function renderElevation(
  presetId: PresetId,
  viewLabel: 'FRONT ELEVATION' | 'SIDE ELEVATION (RIGHT)',
  bays: WallBayType[],
  upperCount: number,
  isOnePiece: boolean,
  lowerIn: number,
  upperIn: number,
  roofOn: boolean,
  roofRows: number,
  totalSummary: string,
): string {
  const W = 960;
  const H = 520;
  const padX = 110;
  const baseLineY = 412;
  const n = Math.max(1, bays.length);
  const drawSpanIn = isOnePiece ? BAY_WIDTH_IN : Math.max(BAY_WIDTH_IN, n * BAY_WIDTH_IN);
  const totalHeightIn = lowerIn + (upperCount > 0 ? upperIn : 0) + (roofOn ? 18 : 0);
  const scaleX = (W - padX * 2) / drawSpanIn;
  const scaleY = 260 / Math.max(100, totalHeightIn);
  const scale = isOnePiece ? Math.min(scaleX * 0.45, scaleY) : Math.min(scaleX, scaleY);

  const widthPx = (viewLabel.startsWith('SIDE') && isOnePiece ? 3.5 : drawSpanIn) * scale;
  const startX = (W - widthPx) / 2;
  const lowerH = lowerIn * scale;
  const upperH = upperCount > 0 ? upperIn * scale : 0;
  const roofH = roofOn ? 18 * scale : 0;
  const lowerY = baseLineY - lowerH;
  const upperY = lowerY - upperH;
  const roofY = upperY - roofH;

  let body = '';

  // Ground line
  body += `<line x1="60" y1="${baseLineY}" x2="${W - 60}" y2="${baseLineY}" stroke="#131314" stroke-width="2"/>`;

  if (viewLabel.startsWith('SIDE') && isOnePiece) {
    // True-scale thin panel edge (3.5 in nominal thickness)
    body += `<rect x="${startX}" y="${lowerY}" width="${Math.max(8, widthPx)}" height="${lowerH}" fill="#C8A57E" stroke="#131314" stroke-width="2"/>`;
    body += `<text x="${W / 2}" y="${lowerY - 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#131314">3.5 in nominal thickness (zero building depth)</text>`;
  } else {
    const bayW = widthPx / n;
    for (let i = 0; i < n; i++) {
      const code = bays[i];
      const st = BAY_COLORS[code];
      const bx = startX + i * bayW;
      body += `<rect x="${bx.toFixed(1)}" y="${lowerY.toFixed(1)}" width="${bayW.toFixed(1)}" height="${lowerH.toFixed(1)}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.5"/>`;
      if (code === 'LV') {
        for (let l = 1; l <= 7; l++) {
          const ly = lowerY + (l / 8) * lowerH;
          body += `<line x1="${(bx + 3).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(bx + bayW - 3).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#5E4025" stroke-width="1"/>`;
        }
      } else if (code === 'GL') {
        body += `<line x1="${(bx + 6).toFixed(1)}" y1="${(lowerY + 10).toFixed(1)}" x2="${(bx + bayW - 10).toFixed(1)}" y2="${(lowerY + lowerH - 12).toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2" opacity="0.65"/>`;
      } else if (code === 'DR') {
        body += `<rect x="${(bx + bayW * 0.14).toFixed(1)}" y="${(lowerY + lowerH * 0.08).toFixed(1)}" width="${(bayW * 0.72).toFixed(1)}" height="${(lowerH * 0.92).toFixed(1)}" fill="#5E3C20" stroke="#24170D" stroke-width="1.2"/>`;
      }
      body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(lowerY + lowerH / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${code === 'DR' ? '#F2F3F1' : '#131314'}">${code}</text>`;
      body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(baseLineY + 18).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="#5F6368">${i + 1}</text>`;
    }

    if (upperCount > 0) {
      for (let i = 0; i < n; i++) {
        const bx = startX + i * bayW;
        body += `<rect x="${bx.toFixed(1)}" y="${upperY.toFixed(1)}" width="${bayW.toFixed(1)}" height="${upperH.toFixed(1)}" fill="#DCE8EF" stroke="#2F434E" stroke-width="1.2"/>`;
        body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(upperY + upperH / 2 + 3).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" fill="#1E2930">UP</text>`;
      }
    }

    if (roofOn) {
      const overhang = 10;
      body += `<rect x="${(startX - overhang).toFixed(1)}" y="${roofY.toFixed(1)}" width="${(widthPx + overhang * 2).toFixed(1)}" height="${roofH.toFixed(1)}" fill="#4A5056" stroke="#131314" stroke-width="1.5"/>`;
      body += `<text x="${W / 2}" y="${(roofY - 10).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#5F6368">Corrugated Zinc Roof · ${roofRows} roof row${roofRows === 1 ? '' : 's'} deep</text>`;
    }

    // Overall width dimension line
    const dimY = baseLineY + 42;
    body += `<line x1="${startX.toFixed(1)}" y1="${dimY}" x2="${(startX + widthPx).toFixed(1)}" y2="${dimY}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<line x1="${startX.toFixed(1)}" y1="${dimY - 7}" x2="${startX.toFixed(1)}" y2="${dimY + 7}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<line x1="${(startX + widthPx).toFixed(1)}" y1="${dimY - 7}" x2="${(startX + widthPx).toFixed(1)}" y2="${dimY + 7}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<text x="${W / 2}" y="${dimY + 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">${n} bay${n === 1 ? '' : 's'} × 50 in = ${n * 50} in (${((n * 50) / 12).toFixed(1)} ft)</text>`;
  }

  // Height dimension on left
  const hDimX = Math.max(46, startX - 38);
  const topY = roofOn ? roofY : upperCount > 0 ? upperY : lowerY;
  body += `<line x1="${hDimX}" y1="${topY.toFixed(1)}" x2="${hDimX}" y2="${baseLineY}" stroke="#131314" stroke-width="1.2"/>`;
  body += `<text x="${hDimX - 8}" y="${((topY + baseLineY) / 2).toFixed(1)}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="#131314">${lowerIn}"</text>`;

  const preset = HOUSE_PRESETS[presetId];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#F6F7F5"/>
  ${headerSvg(`${preset.name} — ${viewLabel}`, totalSummary, W)}
  ${body}
  <text x="28" y="${H - 18}" font-family="ui-monospace, monospace" font-size="9.5" fill="#5F6368">Legend: SO Solid · GL Glass · LV Louvers · DR Door · SV Service · UP Clerestory (50×26 in)</text>
</svg>
`;
}

function renderPlan(presetId: PresetId): string {
  const config = createInitialConfig(presetId);
  const metrics = computeHouseMetrics(config);
  const preset = HOUSE_PRESETS[presetId];
  const isOnePiece = presetId === 'one-piece';
  const W = 960;
  const H = 560;

  const summary = isOnePiece
    ? `1 standalone cassette · 50 in W × 3.5 in D · 0 sq ft building footprint`
    : `${metrics.baysX}×${metrics.baysZ} bays · ${metrics.frontSpanFt} × ${metrics.depthSpanFt} ft · ${metrics.footprintSqFt} sq ft · ${metrics.totalCassettes} total (${metrics.wallBayCount} lower + ${metrics.upperCassetteCount} upper + ${metrics.roofCassetteCount} roof)`;

  let body = '';

  if (isOnePiece) {
    const pw = 360;
    const ph = 26;
    const px = (W - pw) / 2;
    const py = 270;
    body += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="#C8A57E" stroke="#131314" stroke-width="2.5"/>`;
    body += `<text x="${W / 2}" y="${py - 20}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" font-weight="700" fill="#131314">Standalone Module 1×0 Cassette (Top View)</text>`;
    body += `<text x="${W / 2}" y="${py + ph + 28}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="12" fill="#8F5B30" font-weight="700">50 in wide × 3.5 in nominal thickness</text>`;
    body += `<text x="${W / 2}" y="${py + ph + 54}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" fill="#5F6368">No return walls · No floor · No upper row · No roof · 0 sq ft building footprint</text>`;
  } else {
    const cols = Math.max(1, metrics.baysX);
    const rows = Math.max(1, metrics.baysZ);
    const cell = Math.min(620 / cols, 300 / rows);
    const drawW = cols * cell;
    const drawH = rows * cell;
    const ox = (W - drawW) / 2;
    const oy = 135;

    // 50" grid
    for (let x = 0; x <= cols; x++) {
      body += `<line x1="${(ox + x * cell).toFixed(1)}" y1="${oy}" x2="${(ox + x * cell).toFixed(1)}" y2="${(oy + drawH).toFixed(1)}" stroke="#D6D9D5" stroke-width="1"/>`;
    }
    for (let z = 0; z <= rows; z++) {
      body += `<line x1="${ox}" y1="${(oy + z * cell).toFixed(1)}" x2="${(ox + drawW).toFixed(1)}" y2="${(oy + z * cell).toFixed(1)}" stroke="#D6D9D5" stroke-width="1"/>`;
    }

    // Perimeter wall ticks
    if (metrics.baysZ > 0) {
      body += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#FFFFFF" fill-opacity="0.7" stroke="#131314" stroke-width="3"/>`;
    }

    const drawRun = (
      side: 'front' | 'rear' | 'left' | 'right',
      bays: WallBayType[],
    ) => {
      bays.forEach((code, idx) => {
        const col = BAY_COLORS[code];
        if (side === 'front' || side === 'rear') {
          const y = side === 'front' ? oy + drawH : oy;
          const x = ox + idx * cell;
          body += `<line x1="${(x + 2).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + cell - 2).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col.stroke}" stroke-width="6"/>`;
          body += `<text x="${(x + cell / 2).toFixed(1)}" y="${(y + (side === 'front' ? 20 : -11)).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#131314">${code}</text>`;
        } else {
          const x = side === 'left' ? ox : ox + drawW;
          const y = oy + idx * cell;
          body += `<line x1="${x.toFixed(1)}" y1="${(y + 2).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + cell - 2).toFixed(1)}" stroke="${col.stroke}" stroke-width="6"/>`;
          body += `<text x="${(x + (side === 'left' ? -18 : 18)).toFixed(1)}" y="${(y + cell / 2 + 3).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#131314">${code}</text>`;
        }
      });
    };

    drawRun('front', config.walls.front);
    drawRun('rear', config.walls.rear);
    drawRun('left', config.walls.left);
    drawRun('right', config.walls.right);

    const roofRows = metrics.baysX > 0 ? Math.round(metrics.roofCassetteCount / metrics.baysX) : 0;
    body += `<text x="${W / 2}" y="${oy + drawH + 46}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#8F5B30">FRONT · ${cols} bays (${cols * 50} in / ${metrics.frontSpanFt} ft)</text>`;
    body += `<text x="${W / 2}" y="${oy - 32}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10.5" fill="#5F6368">REAR · ${config.walls.rear.length} bays · Roof grid: ${roofRows} rows × ${cols} cols = ${metrics.roofCassetteCount} roof panels</text>`;
    if (metrics.baysZ > 0) {
      body += `<text x="${ox - 54}" y="${oy + drawH / 2}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10.5" fill="#8F5B30" font-weight="700">${rows} bays</text>`;
      body += `<text x="${ox + drawW + 54}" y="${oy + drawH / 2}" text-anchor="start" font-family="ui-monospace, monospace" font-size="10.5" fill="#8F5B30" font-weight="700">${metrics.depthSpanFt} ft</text>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#F6F7F5"/>
  ${headerSvg(`${preset.name} — 50-INCH BAY PLAN`, summary, W)}
  ${body}
  <text x="28" y="${H - 18}" font-family="ui-monospace, monospace" font-size="9.5" fill="#5F6368">Exact 50" module plan · Roof &amp; wall counts synchronized with cassetteMath.ts</text>
</svg>
`;
}

const presets: PresetId[] = ['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'];

for (const pid of presets) {
  const config = createInitialConfig(pid);
  const metrics = computeHouseMetrics(config);
  const isOnePiece = pid === 'one-piece';
  const lowerIn = config.specSystem === 'locked-timber' ? 90 : 98;
  const upperIn = 26;
  const roofRows = metrics.baysX > 0 ? Math.round(metrics.roofCassetteCount / metrics.baysX) : 0;
  const summary = isOnePiece
    ? `1 standalone cassette · 50 × ${lowerIn} × 3.5 in · 0 sq ft building footprint`
    : `${metrics.baysX}×${metrics.baysZ} bays · ${metrics.wallBayCount} lower + ${metrics.upperCassetteCount} upper + ${metrics.roofCassetteCount} roof = ${metrics.totalCassettes} total`;

  fs.writeFileSync(
    path.join(OUT_DIR, `${pid}-front.svg`),
    renderElevation(
      pid,
      'FRONT ELEVATION',
      config.walls.front,
      isOnePiece ? 0 : config.upperRow ? config.walls.front.length : 0,
      isOnePiece,
      lowerIn,
      upperIn,
      !isOnePiece && config.roofOn,
      roofRows,
      summary,
    ),
  );

  const sideBays: WallBayType[] = isOnePiece
    ? [config.walls.front[0] ?? 'SO']
    : config.walls.right.length > 0
      ? config.walls.right
      : ['SO'];
  fs.writeFileSync(
    path.join(OUT_DIR, `${pid}-side.svg`),
    renderElevation(
      pid,
      'SIDE ELEVATION (RIGHT)',
      sideBays,
      isOnePiece || config.walls.right.length === 0 ? 0 : config.upperRow ? config.walls.right.length : 0,
      isOnePiece,
      lowerIn,
      upperIn,
      !isOnePiece && config.roofOn && config.walls.right.length > 0,
      roofRows,
      summary,
    ),
  );

  fs.writeFileSync(path.join(OUT_DIR, `${pid}-plan.svg`), renderPlan(pid));
}

console.log(`Generated ${presets.length * 3} verified SVG schematics in ${OUT_DIR}`);
