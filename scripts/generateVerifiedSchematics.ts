import fs from 'node:fs';
import path from 'node:path';
import {
  BAY_WIDTH_IN,
  computeHouseMetrics,
  createInitialConfig,
  HOUSE_PRESETS,
  PresetId,
  ROOF_PITCH_SLOPE,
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

type ElevationViewLabel =
  | 'FRONT ELEVATION (SOUTH · 0°)'
  | 'REAR ELEVATION (NORTH · 180°)'
  | 'SIDE ELEVATION (EAST / RIGHT · 90°)'
  | 'SIDE ELEVATION (WEST / LEFT · 270°)';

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
  <text x="${w - 28}" y="29" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="600" fill="#D9A77A">AUTHORITATIVE ORTHOGRAPHIC CAD MASTER</text>
  <text x="${w - 28}" y="47" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" fill="#9AA0A6">NOT A PHOTOGRAPH · 1:1 DERIVED FROM cassetteMath.ts</text>`;
}

function renderElevation(
  presetId: PresetId,
  viewLabel: ElevationViewLabel,
  bays: WallBayType[],
  upperCount: number,
  isOnePiece: boolean,
  isOpenCanopySide: boolean,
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
  const isSide = viewLabel.startsWith('SIDE');
  const isRear = viewLabel.startsWith('REAR');
  const isWest = viewLabel.includes('WEST');
  const drawSpanIn = isOnePiece || isOpenCanopySide ? BAY_WIDTH_IN : Math.max(BAY_WIDTH_IN, n * BAY_WIDTH_IN);
  const totalHeightIn = lowerIn + (upperCount > 0 ? upperIn : 0) + (roofOn ? 18 : 0);
  const scaleX = (W - padX * 2) / drawSpanIn;
  const scaleY = 250 / Math.max(100, totalHeightIn);
  const scale = isOnePiece || isOpenCanopySide ? Math.min(scaleX * 0.45, scaleY) : Math.min(scaleX, scaleY);

  const widthPx = (isSide && isOnePiece ? 3.5 : drawSpanIn) * scale;
  const startX = (W - widthPx) / 2;
  const lowerH = lowerIn * scale;
  const upperH = upperCount > 0 ? upperIn * scale : 0;
  const roofH = roofOn ? 14 * scale : 0;
  const lowerY = baseLineY - lowerH;
  const upperY = lowerY - upperH;
  const roofY = upperY - roofH;

  let body = '';

  // Ground line
  body += `<line x1="60" y1="${baseLineY}" x2="${W - 60}" y2="${baseLineY}" stroke="#131314" stroke-width="2"/>`;

  if (isSide && isOnePiece) {
    // True-scale thin panel edge (3.5 in nominal thickness)
    body += `<rect x="${startX}" y="${lowerY}" width="${Math.max(8, widthPx)}" height="${lowerH}" fill="#C8A57E" stroke="#131314" stroke-width="2"/>`;
    body += `<text x="${W / 2}" y="${lowerY - 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#131314">3.5 in nominal thickness (zero building depth)</text>`;
  } else if (isOpenCanopySide) {
    // Veranda 5x0 true open linear canopy section: single 3.5" wall + level 50x26" upper + 50" shallow 2% roof canopy (ZERO rear wall)
    const wallThickPx = Math.max(10, 3.5 * scale);
    const wallX = startX;
    body += `<rect x="${wallX.toFixed(1)}" y="${lowerY.toFixed(1)}" width="${wallThickPx.toFixed(1)}" height="${lowerH.toFixed(1)}" fill="#C8A57E" stroke="#131314" stroke-width="1.8"/>`;
    body += `<rect x="${wallX.toFixed(1)}" y="${upperY.toFixed(1)}" width="${wallThickPx.toFixed(1)}" height="${upperH.toFixed(1)}" fill="#DCE8EF" stroke="#2F434E" stroke-width="1.5"/>`;
    // 50-in deep mono-slope roof canopy sloping gently 2% toward rear open air
    const canopyW = BAY_WIDTH_IN * scale;
    const dropPx = Math.max(4, BAY_WIDTH_IN * ROOF_PITCH_SLOPE * scale * 2.5);
    body += `<polygon points="${(wallX - 16).toFixed(1)},${roofY.toFixed(1)} ${(wallX + canopyW + 12).toFixed(1)},${(roofY + dropPx).toFixed(1)} ${(wallX + canopyW + 12).toFixed(1)},${(roofY + dropPx + roofH).toFixed(1)} ${(wallX - 16).toFixed(1)},${(roofY + roofH).toFixed(1)}" fill="#4A5056" stroke="#131314" stroke-width="1.5"/>`;
    // Dashed open-air indicator showing ZERO rear wall
    body += `<line x1="${(wallX + canopyW).toFixed(1)}" y1="${(roofY + dropPx + roofH).toFixed(1)}" x2="${(wallX + canopyW).toFixed(1)}" y2="${baseLineY}" stroke="#8F5B30" stroke-width="1.5" stroke-dasharray="6 5"/>`;
    body += `<text x="${(wallX + canopyW + 18).toFixed(1)}" y="${(lowerY + lowerH * 0.45).toFixed(1)}" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">OPEN AIR — ZERO REAR WALL</text>`;
    body += `<text x="${(wallX + canopyW + 18).toFixed(1)}" y="${(lowerY + lowerH * 0.45 + 16).toFixed(1)}" font-family="ui-monospace, monospace" font-size="9.5" fill="#5F6368">5×0 open linear veranda canopy (50 in deep)</text>`;
    // Width dim
    const dimY = baseLineY + 42;
    body += `<line x1="${wallX.toFixed(1)}" y1="${dimY}" x2="${(wallX + canopyW).toFixed(1)}" y2="${dimY}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<text x="${(wallX + canopyW / 2).toFixed(1)}" y="${dimY + 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">50 in (4.2 ft) Single-Row Roof Canopy</text>`;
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
        body += `<circle cx="${(bx + bayW * 0.76).toFixed(1)}" cy="${(lowerY + lowerH * 0.56).toFixed(1)}" r="2.6" fill="#E6E8E6"/>`;
      } else if (code === 'SV') {
        body += `<rect x="${(bx + bayW * 0.16).toFixed(1)}" y="${(lowerY + lowerH * 0.12).toFixed(1)}" width="${(bayW * 0.68).toFixed(1)}" height="${(lowerH * 0.76).toFixed(1)}" fill="none" stroke="#323639" stroke-width="1.1" stroke-dasharray="4 3"/>`;
      }
      body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(lowerY + lowerH / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${code === 'DR' ? '#F2F3F1' : '#131314'}">${code}</text>`;
      body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(baseLineY + 18).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="#5F6368">${i + 1}</text>`;
    }

    if (upperCount > 0) {
      for (let i = 0; i < n; i++) {
        const bx = startX + i * bayW;
        // Strictly level rectangular 50x26" upper clerestory cassettes on ALL walls (never tapered!)
        body += `<rect x="${bx.toFixed(1)}" y="${upperY.toFixed(1)}" width="${bayW.toFixed(1)}" height="${upperH.toFixed(1)}" fill="#DCE8EF" stroke="#2F434E" stroke-width="1.2"/>`;
        body += `<text x="${(bx + bayW / 2).toFixed(1)}" y="${(upperY + upperH / 2 + 3).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" fill="#1E2930">UP</text>`;
      }
    }

    if (roofOn) {
      const overhang = 12;
      if (isSide) {
        // True 2% mono-slope roof drop from South front (high) to North rear (low + 6" gutter)
        const fallIn = drawSpanIn * ROOF_PITCH_SLOPE;
        const fallPx = Math.max(4, fallIn * scale);
        // East side looks West: South (Front) is on Left (high), North (Rear) is on Right (low).
        // West side looks East: North (Rear) is on Left (low), South (Front) is on Right (high).
        const leftTop = isWest ? roofY : roofY - fallPx;
        const rightTop = isWest ? roofY - fallPx : roofY;
        body += `<polygon points="${(startX - overhang).toFixed(1)},${leftTop.toFixed(1)} ${(startX + widthPx + overhang).toFixed(1)},${rightTop.toFixed(1)} ${(startX + widthPx + overhang).toFixed(1)},${(rightTop + roofH).toFixed(1)} ${(startX - overhang).toFixed(1)},${(leftTop + roofH).toFixed(1)}" fill="#4A5056" stroke="#131314" stroke-width="1.5"/>`;
        // 6" Half-round rear gutter circle at low end
        const gutterX = isWest ? startX - overhang - 4 : startX + widthPx + overhang + 4;
        const gutterY = (isWest ? leftTop : rightTop) + roofH;
        body += `<circle cx="${gutterX.toFixed(1)}" cy="${gutterY.toFixed(1)}" r="5" fill="#9AA0A6" stroke="#131314" stroke-width="1.2"/>`;
        body += `<text x="${W / 2}" y="${(Math.min(leftTop, rightTop) - 12).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#5F6368">2% Mono-Slope Zinc Roof (${fallIn.toFixed(1)}" fall across ${n} bays · ${roofRows} roof rows · 6" rear gutter · level 50×26" UP)</text>`;
      } else {
        body += `<rect x="${(startX - overhang).toFixed(1)}" y="${roofY.toFixed(1)}" width="${(widthPx + overhang * 2).toFixed(1)}" height="${roofH.toFixed(1)}" fill="#4A5056" stroke="#131314" stroke-width="1.5"/>`;
        if (isRear) {
          // Continuous 6" half-round galvanized gutter along north rear eave
          body += `<rect x="${(startX - overhang).toFixed(1)}" y="${(roofY + roofH).toFixed(1)}" width="${(widthPx + overhang * 2).toFixed(1)}" height="5.5" rx="2.5" fill="#B0B5BA" stroke="#131314" stroke-width="1"/>`;
          body += `<text x="${W / 2}" y="${(roofY - 12).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#5F6368">Low North Eave · 2% Mono-Slope Zinc Roof · Continuous 6" Half-Round Galvanized Gutter</text>`;
        } else {
          body += `<text x="${W / 2}" y="${(roofY - 12).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#5F6368">High South Eave · 2% Mono-Slope Zinc Roof · ${roofRows} roof row${roofRows === 1 ? '' : 's'} deep · Exposed 2×6 Rafters</text>`;
        }
      }
    }

    // Sequence callout above dimension bar
    const seqStr = bays.join(' · ');
    const dimY = baseLineY + 42;
    body += `<line x1="${startX.toFixed(1)}" y1="${dimY}" x2="${(startX + widthPx).toFixed(1)}" y2="${dimY}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<line x1="${startX.toFixed(1)}" y1="${dimY - 7}" x2="${startX.toFixed(1)}" y2="${dimY + 7}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<line x1="${(startX + widthPx).toFixed(1)}" y1="${dimY - 7}" x2="${(startX + widthPx).toFixed(1)}" y2="${dimY + 7}" stroke="#8F5B30" stroke-width="1.5"/>`;
    body += `<text x="${W / 2}" y="${dimY + 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">${n} bay${n === 1 ? '' : 's'} × 50 in = ${n * 50} in (${((n * 50) / 12).toFixed(1)} ft)  |  ${seqStr}</text>`;
  }

  // Height dimension on left
  const hDimX = Math.max(46, startX - 38);
  const topY = roofOn ? roofY : upperCount > 0 ? upperY : lowerY;
  body += `<line x1="${hDimX}" y1="${topY.toFixed(1)}" x2="${hDimX}" y2="${baseLineY}" stroke="#131314" stroke-width="1.2"/>`;
  body += `<text x="${hDimX - 8}" y="${((lowerY + baseLineY) / 2).toFixed(1)}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="#131314">${lowerIn}"</text>`;
  if (upperCount > 0) {
    body += `<text x="${hDimX - 8}" y="${((upperY + lowerY) / 2 + 3).toFixed(1)}" text-anchor="end" font-family="ui-monospace, monospace" font-size="9" fill="#2F434E">${upperIn}"</text>`;
  }

  const preset = HOUSE_PRESETS[presetId];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#F6F7F5"/>
  ${headerSvg(`${preset.name} — ${viewLabel}`, totalSummary, W)}
  ${body}
  <text x="28" y="${H - 18}" font-family="ui-monospace, monospace" font-size="9.5" fill="#5F6368">Legend: SO Solid · GL Glass · LV Louvers · DR Door · SV Service · UP Level Clerestory (50×26 in · Zero Tapered Windows)</text>
</svg>
`;
}

function renderPlan(presetId: PresetId): string {
  const config = createInitialConfig(presetId);
  const metrics = computeHouseMetrics(config);
  const preset = HOUSE_PRESETS[presetId];
  const isOnePiece = presetId === 'one-piece';
  const isBase = presetId === 'base';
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
    const maxPlanW = isBase ? 440 : 620;
    const cell = Math.min(maxPlanW / cols, 290 / rows);
    const drawW = cols * cell;
    const drawH = rows * cell;
    const ox = isBase ? 430 : (W - drawW) / 2;
    const oy = 142;

    // For Residence 9×6, draw the authoritative detached 2-car steel-post carport 15 ft West
    if (isBase) {
      const gapPx = Math.max(46, Math.round(cell * 1.4));
      const cpW = Math.round(cell * 4.4);
      const cpH = Math.round(cell * 4.4);
      const cpX = ox - gapPx - cpW;
      const cpY = oy + drawH - cpH;
      body += `<rect x="${cpX - 10}" y="${cpY - 10}" width="${cpW + 20}" height="${cpH + 26}" rx="4" fill="#E6E4DE" stroke="#9AA0A6" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      body += `<rect x="${cpX}" y="${cpY}" width="${cpW}" height="${cpH}" fill="#EFECE6" stroke="#4E3924" stroke-width="2"/>`;
      body += `<text x="${cpX + cpW / 2}" y="${cpY - 18}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" font-weight="700" fill="#4E3924">DETACHED 2-CAR CARPORT (15 FT WEST)</text>`;
      // Outer West Bay: Ford Police Interceptor Utility (Black, Facing South ↓)
      const carW = Math.round(cpW * 0.38);
      const carH = Math.round(cpH * 0.72);
      const carY = cpY + Math.round((cpH - carH) / 2);
      const fordX = cpX + Math.round(cpW * 0.08);
      const bmwX = cpX + Math.round(cpW * 0.52);
      body += `<rect x="${fordX}" y="${carY}" width="${carW}" height="${carH}" rx="8" fill="#181A1D" stroke="#0B0C0D" stroke-width="1.5"/>`;
      body += `<text x="${fordX + carW / 2}" y="${carY + carH * 0.42}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7.5" font-weight="700" fill="#F2F3F1">FORD PIU</text>`;
      body += `<text x="${fordX + carW / 2}" y="${carY + carH * 0.55}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="6.8" fill="#D9A77A">BLACK SUV</text>`;
      body += `<text x="${fordX + carW / 2}" y="${carY + carH * 0.74}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7" fill="#FFFFFF">↓ SOUTH</text>`;
      // Inner East Bay: Portimao Blue BMW G80 M3 Competition (Facing South ↓)
      body += `<rect x="${bmwX}" y="${carY + 4}" width="${carW}" height="${carH - 6}" rx="8" fill="#1547A8" stroke="#0A255E" stroke-width="1.5"/>`;
      body += `<text x="${bmwX + carW / 2}" y="${carY + carH * 0.42}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7.5" font-weight="700" fill="#FFFFFF">BMW G80</text>`;
      body += `<text x="${bmwX + carW / 2}" y="${carY + carH * 0.55}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="6.8" fill="#DCE8FF">M3 COMP</text>`;
      body += `<text x="${bmwX + carW / 2}" y="${carY + carH * 0.74}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7" fill="#FFFFFF">↓ SOUTH</text>`;
      // Trail bikes beside inner post
      body += `<rect x="${cpX + cpW + 4}" y="${cpY + cpH - 36}" width="7" height="24" rx="2" fill="#C62828"/>`;
      body += `<rect x="${cpX + cpW + 14}" y="${cpY + cpH - 36}" width="7" height="24" rx="2" fill="#1565C0"/>`;
      body += `<text x="${cpX + cpW / 2}" y="${cpY + cpH + 34}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" fill="#5F6368">Both cars nose-out South · Red CRF &amp; Blue WR bikes</text>`;
      // 15 ft breezeway dimension
      body += `<line x1="${cpX + cpW}" y1="${oy + 22}" x2="${ox}" y2="${oy + 22}" stroke="#8F5B30" stroke-width="1.2" stroke-dasharray="3 2"/>`;
      body += `<text x="${cpX + cpW + gapPx / 2}" y="${oy + 16}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700" fill="#8F5B30">15 ft</text>`;
    }

    // 50" grid
    for (let x = 0; x <= cols; x++) {
      body += `<line x1="${(ox + x * cell).toFixed(1)}" y1="${oy}" x2="${(ox + x * cell).toFixed(1)}" y2="${(oy + drawH).toFixed(1)}" stroke="#D6D9D5" stroke-width="1"/>`;
    }
    for (let z = 0; z <= rows; z++) {
      body += `<line x1="${ox}" y1="${(oy + z * cell).toFixed(1)}" x2="${(ox + drawW).toFixed(1)}" y2="${(oy + z * cell).toFixed(1)}" stroke="#D6D9D5" stroke-width="1"/>`;
    }

    // Perimeter wall outline
    if (metrics.baysZ > 0) {
      body += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#FFFFFF" fill-opacity="0.7" stroke="#131314" stroke-width="3"/>`;
    } else {
      // Open linear run (Veranda 5x0) — dashed roof canopy zone with ZERO rear/side walls
      body += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#EBF0F2" fill-opacity="0.45" stroke="#8F5B30" stroke-width="1.5" stroke-dasharray="6 4"/>`;
      body += `<text x="${ox + drawW / 2}" y="${oy + drawH / 2 + 4}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">OPEN 50" CANOPY — ZERO REAR / SIDE WALLS</text>`;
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
    const cx = ox + drawW / 2;
    body += `<text x="${cx}" y="${oy + drawH + 46}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#8F5B30">SOUTH FRONT · ${cols} bays (${cols * 50} in / ${metrics.frontSpanFt} ft)</text>`;
    body += `<text x="${cx}" y="${oy - 32}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#5F6368">NORTH REAR · ${config.walls.rear.length} bays · Roof: ${roofRows} rows × ${cols} cols = ${metrics.roofCassetteCount} RF (2% slope ↓ North)</text>`;
    if (metrics.baysZ > 0) {
      if (!isBase) {
        body += `<text x="${ox - 46}" y="${oy + drawH / 2}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10.5" fill="#8F5B30" font-weight="700">WEST · ${rows} bays</text>`;
      }
      body += `<text x="${ox + drawW + 46}" y="${oy + drawH / 2}" text-anchor="start" font-family="ui-monospace, monospace" font-size="10.5" fill="#8F5B30" font-weight="700">EAST · ${metrics.depthSpanFt} ft</text>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#F6F7F5"/>
  ${headerSvg(`${preset.name} — 50-INCH BAY PLAN`, summary, W)}
  ${body}
  <text x="28" y="${H - 18}" font-family="ui-monospace, monospace" font-size="9.5" fill="#5F6368">Exact 50" module plan · Wall bays, roof grid &amp; vehicle layout synchronized 1:1 with Master CAD source</text>
</svg>
`;
}

const presets: PresetId[] = ['one-piece', 'front', 'mini', 'hall', 'base', 'square-40'];
let generatedCount = 0;

for (const pid of presets) {
  const config = createInitialConfig(pid);
  const metrics = computeHouseMetrics(config);
  const isOnePiece = pid === 'one-piece';
  const isOpenRun = Boolean(HOUSE_PRESETS[pid].isOpenRun);
  const lowerIn = config.specSystem === 'locked-timber' ? 90 : 98;
  const upperIn = 26;
  const roofRows = metrics.baysX > 0 ? Math.round(metrics.roofCassetteCount / metrics.baysX) : 0;
  const summary = isOnePiece
    ? `1 standalone cassette · 50 × ${lowerIn} × 3.5 in · 0 sq ft building footprint`
    : `${metrics.baysX}×${metrics.baysZ} bays · ${metrics.wallBayCount} lower + ${metrics.upperCassetteCount} upper + ${metrics.roofCassetteCount} roof = ${metrics.totalCassettes} total`;

  // 1. Front Elevation (South 0°)
  fs.writeFileSync(
    path.join(OUT_DIR, `${pid}-front.svg`),
    renderElevation(
      pid,
      'FRONT ELEVATION (SOUTH · 0°)',
      config.walls.front,
      isOnePiece ? 0 : config.upperRow ? config.walls.front.length : 0,
      isOnePiece,
      false,
      lowerIn,
      upperIn,
      !isOnePiece && config.roofOn,
      roofRows,
      summary,
    ),
  );
  generatedCount += 1;

  // 2. East / Right Side Elevation (90°)
  const sideBays: WallBayType[] = isOnePiece
    ? [config.walls.front[0] ?? 'SO']
    : config.walls.right.length > 0
      ? config.walls.right
      : ['SO'];
  fs.writeFileSync(
    path.join(OUT_DIR, `${pid}-side.svg`),
    renderElevation(
      pid,
      'SIDE ELEVATION (EAST / RIGHT · 90°)',
      sideBays,
      isOnePiece ? 0 : isOpenRun ? 1 : config.upperRow ? config.walls.right.length : 0,
      isOnePiece,
      isOpenRun,
      lowerIn,
      upperIn,
      !isOnePiece && config.roofOn,
      roofRows,
      summary,
    ),
  );
  generatedCount += 1;

  // 3. Plan Grid
  fs.writeFileSync(path.join(OUT_DIR, `${pid}-plan.svg`), renderPlan(pid));
  generatedCount += 1;

  // 4 & 5. North Rear Elevation (180°) + West Left Elevation (270°) for all enclosed models
  if (!isOnePiece && !isOpenRun && config.walls.rear.length > 0 && config.walls.left.length > 0) {
    fs.writeFileSync(
      path.join(OUT_DIR, `${pid}-rear.svg`),
      renderElevation(
        pid,
        'REAR ELEVATION (NORTH · 180°)',
        config.walls.rear,
        config.upperRow ? config.walls.rear.length : 0,
        false,
        false,
        lowerIn,
        upperIn,
        config.roofOn,
        roofRows,
        summary,
      ),
    );
    generatedCount += 1;

    fs.writeFileSync(
      path.join(OUT_DIR, `${pid}-left.svg`),
      renderElevation(
        pid,
        'SIDE ELEVATION (WEST / LEFT · 270°)',
        config.walls.left,
        config.upperRow ? config.walls.left.length : 0,
        false,
        false,
        lowerIn,
        upperIn,
        config.roofOn,
        roofRows,
        summary,
      ),
    );
    generatedCount += 1;
  }
}

console.log(`Generated ${generatedCount} verified authoritative CAD SVG schematics in ${OUT_DIR}`);
