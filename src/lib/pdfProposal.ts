/**
 * Generates a formatted, branded 2-page architectural PDF proposal
 * using jsPDF (zero browser print dialog needed).
 */

import { jsPDF } from 'jspdf';
import {
  ConfigState,
  evaluateHillsideSite,
  getInteriorPartitionSegments,
  HOUSE_PRESETS,
  HouseMetrics,
  INTERIOR_LAYOUT_OPTIONS,
} from './cassetteMath';
import { ParcelPreset } from './configShare';
import { getFxSnapshot } from './currency';
import { formatMoney, SiteSettings } from './siteSettings';

function stripEmojiForPdf(text: string): string {
  // Built-in jsPDF Helvetica doesn't include emoji glyphs; we draw a crisp vector lightning bolt instead.
  return text.replace(/⚡/g, '').replace(/\s+/g, ' ').trim();
}

function drawVectorBolt(doc: jsPDF, x: number, y: number, scale = 1): void {
  doc.setFillColor(154, 99, 52); // warm architectural cedar-amber accent
  doc.triangle(
    x + 1.8 * scale,
    y - 3.4 * scale,
    x - 0.6 * scale,
    y + 0.3 * scale,
    x + 1.4 * scale,
    y + 0.3 * scale,
    'F',
  );
  doc.triangle(
    x + 0.7 * scale,
    y - 0.2 * scale,
    x + 3.1 * scale,
    y - 0.2 * scale,
    x + 0.4 * scale,
    y + 3.6 * scale,
    'F',
  );
}

export function downloadArchitecturalPdfProposal(options: {
  config: ConfigState;
  metrics: HouseMetrics;
  siteSettings: SiteSettings;
  hillsidePitchDeg: number;
  selectedParcel?: ParcelPreset | null;
}): void {
  const { config, metrics, siteSettings, hillsidePitchDeg, selectedParcel } = options;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 16;
  const contentW = pageW - margin * 2;

  const preset = HOUSE_PRESETS[config.presetId];
  const siteCheck = evaluateHillsideSite(
    hillsidePitchDeg,
    config.floorType,
    metrics.baysX,
    metrics.baysZ,
  );
  const interiorOpt =
    INTERIOR_LAYOUT_OPTIONS.find((o) => o.id === (config.interiorLayout ?? 'open')) ??
    INTERIOR_LAYOUT_OPTIONS[0];
  const dateStr = new Date().toISOString().slice(0, 10);

  // ==================== PAGE 1: ARCHITECTURAL COVER, ELEVATION & FLOORPLAN ====================
  // Warm Alabaster Header Band
  doc.setFillColor(246, 244, 239);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setDrawColor(220, 215, 206);
  doc.line(0, 38, pageW, 38);

  const brandClean = stripEmojiForPdf(siteSettings.brandName);
  const studioClean = stripEmojiForPdf(siteSettings.studioName);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(29, 29, 31);
  doc.text(brandClean, margin, 16);
  const brandWidth = doc.getTextWidth(brandClean);
  drawVectorBolt(doc, margin + brandWidth + 2.5, 13.8, 0.95);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(102, 102, 108);
  doc.text(`${studioClean}  |  ${siteSettings.millName}`, margin, 22.5);
  doc.text([siteSettings.locationLabel, siteSettings.contactEmail].filter(Boolean).join('  |  '), margin, 27.5);
  doc.text(`Architectural Specification & Budget Dossier  |  Issued ${dateStr}`, margin, 33);

  // Right-aligned Total Badge (Google Carbon Obsidian)
  doc.setFillColor(19, 19, 20);
  doc.roundedRect(pageW - margin - 58, 9, 58, 21, 3, 3, 'F');
  doc.setTextColor(217, 167, 122);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`ESTIMATED TOTAL (${siteSettings.currencyCode})`, pageW - margin - 54, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(formatMoney(metrics.grandTotalJmd, siteSettings), pageW - margin - 54, 23.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(
    siteSettings.currencyCode === 'JMD'
      ? `${metrics.totalCassettes} Cassettes  |  Request-Only`
      : `${metrics.totalCassettes} Cassettes  |  ${
          getFxSnapshot().source === 'live'
            ? 'Live FX'
            : getFxSnapshot().source === 'cached'
              ? 'Cached FX'
              : 'Ref FX'
        } (Base JMD)`,
    pageW - margin - 54,
    28,
  );

  const isOnePiece = config.presetId === 'one-piece';
  // Project Specifications Grid
  let y = 47;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(29, 29, 31);
  doc.text(
    isOnePiece
      ? `${preset.name} — Standalone 50 × ${metrics.lowerHeightIn} × 3.5 in Cassette`
      : config.presetId === 'front'
        ? `${preset.name} — ${metrics.baysX}×0 Linear Bay Run`
        : `${preset.name} — ${metrics.baysX} × ${metrics.baysZ} Modular Bay Envelope`,
    margin,
    y,
  );
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 96);
  const specSummary = isOnePiece
    ? `Standalone Panel Spec: 50 × ${metrics.lowerHeightIn} × 3.5 in oiled cedar cassette. Zero building depth, zero floor footprint, zero upper clerestory, zero roof deck, and zero foundation required.`
    : config.specSystem === 'locked-timber'
      ? 'Locked Timber Spec: 50 × 90 × 3.5 in oiled cedar cassettes, 0.502 in front dado grooves, rear-cavity M12 × 100mm twin-stile edge bolts, zero steel corner posts.'
      : 'Jack’s Hill Live Spec: 50 × 98 × 3.5 in timber cassettes, 3-inch corner tubes, strictly level 50 × 26 in clerestory, mono-slope zinc roof.';
  const wrappedSpec = doc.splitTextToSize(specSummary, contentW);
  doc.text(wrappedSpec, margin, y);
  y += wrappedSpec.length * 4.6 + 4;

  // 4 Metric Cards
  const cardW = (contentW - 9) / 4;
  const stats = [
    isOnePiece
      ? ['PANEL DIMENSIONS', `50 × ${metrics.lowerHeightIn} × 3.5 in`, '0 sq ft building footprint']
      : ['FOOTPRINT', `${metrics.frontSpanFt} × ${metrics.depthSpanFt} ft`, `${metrics.footprintSqFt.toLocaleString()} sq ft`],
    ['TOTAL CASSETTES', `${metrics.totalCassettes} pcs`, `${metrics.wallBayCount} ext · ${metrics.interiorPartitionCount} int`],
    isOnePiece
      ? ['PANEL FORMAT', 'Standalone Unit', 'No upper / roof / floor']
      : ['INTERIOR PLAN', interiorOpt.label, metrics.interiorPartitionCount > 0 ? `${metrics.interiorPartitionCount} partition pcs` : 'Open span'],
    ['PARCEL & SLOPE', selectedParcel ? selectedParcel.parish : siteSettings.defaultRegion, `${hillsidePitchDeg}° · ${siteCheck.slopeStatus}`],
  ];

  stats.forEach(([k, val, sub], idx) => {
    const cx = margin + idx * (cardW + 3);
    doc.setFillColor(249, 248, 245);
    doc.setDrawColor(225, 222, 215);
    doc.roundedRect(cx, y, cardW, 20, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(145, 95, 52);
    doc.text(k, cx + 3, y + 5.5);
    doc.setFontSize(10);
    doc.setTextColor(29, 29, 31);
    doc.text(val, cx + 3, y + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(105, 105, 112);
    doc.text(sub, cx + 3, y + 17);
  });
  y += 28;

  // Schematic Front Elevation Drawing (Vector)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 29, 31);
  doc.text('SCHEMATIC FRONT ELEVATION (50-INCH CASSETTE GRID)', margin, y);
  y += 4;

  const elevBoxH = 56;
  doc.setFillColor(252, 251, 249);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, elevBoxH, 2, 2, 'FD');

  const frontBays = config.walls.front;
  const maxDrawW = contentW - 24;
  const bayDrawW = Math.min(18, maxDrawW / Math.max(1, frontBays.length));
  const totalDrawW = bayDrawW * frontBays.length;
  const startX = margin + (contentW - totalDrawW) / 2;
  const baseLineY = y + elevBoxH - 10;
  const lowerDrawH = 26;
  const upperDrawH = config.upperRow ? 7.5 : 0;

  // Concrete curb
  doc.setFillColor(192, 189, 182);
  doc.rect(startX - 4, baseLineY, totalDrawW + 8, 3.2, 'F');

  // Exposed 2x6 timber rafter ends & sleek 2%-fall corrugated zinc roof directly over level clerestories
  const roofBaseY = baseLineY - lowerDrawH - upperDrawH;
  if (config.roofOn && config.presetId !== 'one-piece') {
    // Slim exposed 2x6 rafter-tail fascia directly above level top plate
    doc.setFillColor(168, 122, 76);
    doc.setDrawColor(72, 54, 38);
    doc.setLineWidth(0.22);
    doc.rect(startX - 2.5, roofBaseY - 1.5, totalDrawW + 5, 1.5, 'FD');
    // Corrugated galvanized zinc roof sheet
    doc.setFillColor(156, 162, 168);
    doc.rect(startX - 4, roofBaseY - 3.6, totalDrawW + 8, 2.1, 'F');
  }

  const frontUpperBays = config.upperWalls?.front ?? [];

  // Draw each lower bay & optional strictly level 50×26" upper clerestory bay
  frontBays.forEach((code, idx) => {
    const bx = startX + idx * bayDrawW;
    const by = baseLineY - lowerDrawH;

    // Color by cassette type
    if (code === 'GL') doc.setFillColor(232, 235, 232);
    else if (code === 'DR') doc.setFillColor(168, 122, 76);
    else if (code === 'LV') doc.setFillColor(215, 178, 128);
    else if (code === 'SV') doc.setFillColor(200, 195, 186);
    else doc.setFillColor(206, 158, 102);

    doc.setDrawColor(72, 54, 38);
    doc.setLineWidth(0.35);
    doc.rect(bx, by, bayDrawW, lowerDrawH, 'FD');

    if (code === 'LV') {
      doc.setDrawColor(120, 86, 52);
      for (let ly = by + 3; ly < by + lowerDrawH - 2; ly += 2.6) {
        doc.line(bx + 1.2, ly, bx + bayDrawW - 1.2, ly);
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(29, 29, 31);
    doc.text(code, bx + bayDrawW / 2, by + lowerDrawH / 2 + 1, { align: 'center' });

    if (config.upperRow) {
      const uCode = frontUpperBays[idx] ?? 'UG';
      const uy = by - upperDrawH;
      if (uCode === 'US') {
        doc.setFillColor(206, 158, 102);
      } else if (uCode === 'UL') {
        doc.setFillColor(215, 178, 128);
      } else {
        doc.setFillColor(235, 237, 234);
      }
      doc.setDrawColor(72, 54, 38);
      doc.setLineWidth(0.35);
      doc.rect(bx, uy, bayDrawW, upperDrawH, 'FD');

      if (uCode === 'UL') {
        doc.setDrawColor(120, 86, 52);
        doc.setLineWidth(0.2);
        for (let ly = uy + 1.8; ly < uy + upperDrawH - 1.2; ly += 1.6) {
          doc.line(bx + 1.0, ly, bx + bayDrawW - 1.0, ly);
        }
      } else if (uCode === 'UG') {
        // Slim dark-bronze anodized 6063-T5 inner glazing channel
        doc.setDrawColor(46, 42, 38);
        doc.setLineWidth(0.22);
        doc.rect(bx + 0.9, uy + 0.9, bayDrawW - 1.8, upperDrawH - 1.8, 'S');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.2);
      doc.setTextColor(29, 29, 31);
      doc.text(uCode, bx + bayDrawW / 2, uy + upperDrawH / 2 + 0.8, { align: 'center' });
    }
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(105, 105, 112);
  doc.text(
    isOnePiece
      ? `Standalone Panel: 50 in W × ${metrics.lowerHeightIn} in H × 3.5 in D  |  Zero upper row, zero roof, zero building footprint`
      : `Span: ${metrics.frontSpanIn} in (${metrics.frontSpanFt} ft)  |  Height: ${metrics.lowerHeightIn}" lower${config.upperRow ? ' + 26" clerestory' : ''}  |  All joints concealed M12 edge-bolted`,
    margin + contentW / 2,
    y + elevBoxH - 2.5,
    { align: 'center' },
  );
  y += elevBoxH + 8;

  // Schematic 2D Plan & Interior Partitions Diagram
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 29, 31);
  doc.text('SCHEMATIC 50-INCH BAY PLAN & INTERIOR PARTITIONS', margin, y);
  y += 4;

  const planBoxH = 68;
  doc.setFillColor(252, 251, 249);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, planBoxH, 2, 2, 'FD');

  if (isOnePiece) {
    // Draw true-scale top-down thickness bar (50 in × 3.5 in) rather than a 1×1 building box
    const panelW = 70;
    const panelT = Math.max(4, panelW * (3.5 / 50));
    const px = margin + (contentW - panelW) / 2;
    const py = y + planBoxH / 2 - panelT / 2 - 2;
    doc.setFillColor(206, 158, 102);
    doc.setDrawColor(29, 29, 31);
    doc.setLineWidth(0.7);
    doc.rect(px, py, panelW, panelT, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(105, 105, 112);
    doc.text(
      `Plan Thickness: 50 in wide × 3.5 in nominal depth  |  Zero building depth & 0 sq ft enclosed footprint`,
      margin + contentW / 2,
      y + planBoxH - 2.5,
      { align: 'center' },
    );
  } else {
    const gridBaysX = Math.max(1, metrics.baysX);
    const gridBaysZ = Math.max(1, metrics.baysZ);
    const cellSize = Math.min((contentW - 30) / gridBaysX, (planBoxH - 18) / gridBaysZ, 12);
    const planW = cellSize * gridBaysX;
    const planD = cellSize * gridBaysZ;
    const planX = margin + (contentW - planW) / 2;
    const planY = y + (planBoxH - planD) / 2 - 2;

    // Subtle 50" grid
    doc.setDrawColor(225, 222, 214);
    doc.setLineWidth(0.2);
    for (let gx = 0; gx <= gridBaysX; gx++) {
      doc.line(planX + gx * cellSize, planY, planX + gx * cellSize, planY + planD);
    }
    for (let gz = 0; gz <= gridBaysZ; gz++) {
      doc.line(planX, planY + gz * cellSize, planX + planW, planY + gz * cellSize);
    }

    // Outer timber perimeter
    doc.setDrawColor(29, 29, 31);
    doc.setLineWidth(0.9);
    doc.rect(planX, planY, planW, planD, 'S');

    // Interior partition runs
    const segments = getInteriorPartitionSegments(config.interiorLayout, metrics.baysX, metrics.baysZ);
    doc.setDrawColor(27, 67, 50);
    doc.setLineWidth(0.8);
    for (const seg of segments) {
      if (seg.axis === 'x') {
        const sy = planY + seg.lineIndex * cellSize;
        doc.line(planX + seg.startBay * cellSize, sy, planX + seg.endBay * cellSize, sy);
      } else {
        const sx = planX + seg.lineIndex * cellSize;
        doc.line(sx, planY + seg.startBay * cellSize, sx, planY + seg.endBay * cellSize);
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(105, 105, 112);
    doc.text(
      `North / Rear (Top)  |  Kingston Front Elevation (Bottom)  |  Interior: ${interiorOpt.label} (${segments.length} partition run${segments.length === 1 ? '' : 's'})`,
      margin + contentW / 2,
      y + planBoxH - 2.5,
      { align: 'center' },
    );
  }
  y += planBoxH + 8;

  // Site Engineering Check Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 29, 31);
  doc.text('HILLSIDE SITE & STRUCTURAL FEASIBILITY', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(72, 72, 78);
  const siteLines = [
    selectedParcel
      ? `Selected Parcel: ${selectedParcel.name} (${selectedParcel.parish}) · Elev ${selectedParcel.elevationFt.toLocaleString()} ft · ${selectedParcel.coordinates}`
      : siteSettings.locationLabel
        ? `Region: ${siteSettings.locationLabel}`
        : `Region: ${siteSettings.defaultRegion}`,
    `Slope Check (${siteCheck.pitchDeg}°): ${siteCheck.slopeStatus} — ${siteCheck.slopeNote}`,
    `Foundation Recommendation: ${siteCheck.recommendedFoundation}`,
    `2-Person Track Carry: ${siteCheck.carryStatus} — ${siteCheck.carryNote}`,
  ];
  siteLines.forEach((ln) => {
    doc.text(ln, margin, y);
    y += 4.8;
  });

  // ==================== PAGE 2: ITEMIZED BILL OF MATERIALS & EXCLUSIONS ====================
  doc.addPage();
  y = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(29, 29, 31);
  doc.text(`Itemized Bill of Materials (${siteSettings.currencyCode})`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(105, 105, 112);
  doc.text(
    isOnePiece
      ? `${brandClean}  |  ${preset.name} (1 Standalone Cassette)`
      : `${brandClean}  |  ${preset.name} (${metrics.baysX}×${metrics.baysZ} Bays)`,
    pageW - margin,
    y,
    { align: 'right' },
  );
  y += 7;

  // Table Header
  doc.setFillColor(29, 29, 31);
  doc.rect(margin, y, contentW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('SPECIFICATION LINE ITEM', margin + 3, y + 5.3);
  doc.text('QTY', margin + contentW - 58, y + 5.3, { align: 'right' });
  doc.text('UNIT RATE', margin + contentW - 30, y + 5.3, { align: 'right' });
  doc.text('SUBTOTAL', margin + contentW - 3, y + 5.3, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  metrics.bomItems.forEach((item, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 247, 244);
      doc.rect(margin, y, contentW, 7.2, 'F');
    }
    doc.setTextColor(29, 29, 31);
    const labelText = item.label.length > 56 ? `${item.label.slice(0, 54)}...` : item.label;
    doc.text(labelText, margin + 3, y + 5);
    doc.text(String(item.quantity), margin + contentW - 58, y + 5, { align: 'right' });
    doc.text(formatMoney(item.unitPriceJmd, siteSettings), margin + contentW - 30, y + 5, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(formatMoney(item.subtotalJmd, siteSettings), margin + contentW - 3, y + 5, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    y += 7.2;
  });

  // Totals Block
  y += 3;
  doc.setDrawColor(200, 196, 188);
  doc.line(margin, y, margin + contentW, y);
  y += 6;

  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 96);
  doc.text('Cassettes & Structural Hardware Subtotal', margin + contentW - 65, y, { align: 'right' });
  doc.setTextColor(29, 29, 31);
  doc.text(formatMoney(metrics.cassettesAndHardwareSubtotalJmd, siteSettings), margin + contentW - 3, y, {
    align: 'right',
  });
  y += 5.5;

  if (metrics.allowancesSubtotalJmd > 0) {
    doc.setTextColor(90, 90, 96);
    doc.text('Selected Site & Carry Allowances', margin + contentW - 65, y, { align: 'right' });
    doc.setTextColor(29, 29, 31);
    doc.text(formatMoney(metrics.allowancesSubtotalJmd, siteSettings), margin + contentW - 3, y, {
      align: 'right',
    });
    y += 5.5;
  }

  if (metrics.gctTaxJmd > 0) {
    doc.setTextColor(90, 90, 96);
    doc.text(`${siteSettings.taxLabel} (${siteSettings.taxRatePct}%)`, margin + contentW - 65, y, {
      align: 'right',
    });
    doc.setTextColor(29, 29, 31);
    doc.text(formatMoney(metrics.gctTaxJmd, siteSettings), margin + contentW - 3, y, {
      align: 'right',
    });
    y += 5.5;
  }

  doc.setFillColor(238, 245, 241);
  doc.rect(margin, y, contentW, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(27, 67, 50);
  doc.text(`ESTIMATED GRAND TOTAL (${siteSettings.currencyCode})`, margin + 3, y + 6.7);
  doc.text(formatMoney(metrics.grandTotalJmd, siteSettings), margin + contentW - 3, y + 6.7, {
    align: 'right',
  });
  y += 17;

  // Mill Material Takeoff Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 29, 31);
  doc.text('MILL MATERIAL TAKEOFF & LOGISTICS ESTIMATE', margin, y);
  y += 5.5;

  const matRows = [
    ['Oiled Cedar Plywood Sheets (4×8)', `${metrics.materialsSummary.plywoodSheets} sheets`],
    ['Structural 2×4×16 Framing Lumber', `${metrics.materialsSummary.timberSticks2x4x16} sticks`],
    ['Concealed M12 Edge-Bolts & Washers', `${metrics.materialsSummary.edgeBolts} assemblies`],
    ['Corrugated Galvanized Zinc Panels', `${metrics.materialsSummary.zincSheets} roof panels`],
    ['Architectural Door Hinges', `${metrics.materialsSummary.hinges} stainless hinges`],
    ['Estimated Fabrication Time / Total Weight', `~${metrics.materialsSummary.estimatedShopDays} shop days  |  ${(metrics.materialsSummary.totalWeightLbs / 2000).toFixed(2)} tons`],
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  matRows.forEach(([k, v]) => {
    doc.setTextColor(80, 80, 86);
    doc.text(k, margin + 2, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(29, 29, 31);
    doc.text(v, margin + contentW - 2, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    y += 5.2;
  });

  // Exclusions & Terms Footer Box
  y += 8;
  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(220, 216, 208);
  doc.roundedRect(margin, y, contentW, 38, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(154, 99, 52);
  doc.text('EXPLICIT EXCLUSIONS & REQUEST-ONLY TERMS', margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(75, 75, 82);
  const exclusions = doc.splitTextToSize(
    `1. Pricing reflects ex-factory fabrication at ${siteSettings.millName}. Site clearing, municipal permits, retaining walls, interior plumbing/electrical rough-in, appliances, and ${siteSettings.taxLabel} (unless toggled above) are excluded.\n2. Requisitions are request-only with zero card checkout. Production slots are confirmed via 4 × 25% wire milestones after site access verification.\n3. Specification locked strictly to the 50-inch Neueklasse cassette chassis. Quote valid for 30 days from ${dateStr}.`,
    contentW - 8,
  );
  doc.text(exclusions, margin + 4, y + 12.5);

  const dimSlug = isOnePiece ? '1pc' : `${metrics.baysX}x${metrics.baysZ}`;
  const filename = `${siteSettings.orderPrefix.toLowerCase()}-${config.presetId}-${dimSlug}-proposal.pdf`;
  doc.save(filename);
}
