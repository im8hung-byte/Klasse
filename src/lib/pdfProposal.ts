/**
 * Generates a formatted, branded 3-page luxury architectural monograph PDF proposal
 * using jsPDF (zero browser print dialog required).
 *
 * Page 1: Cover, Proposal Reference, Customer Details, Verified Model Photography,
 *         Specification Summary & Selected Finishes / Fit-Out Upgrades.
 * Page 2: Vector Front Elevation, Vector Side Elevation, Scaled 50-Inch Floorplan,
 *         and Hillside Site-Fit Screening with Professional Review Disclaimers.
 * Page 3: Itemized Bill of Materials (incl. Finishes & Upgrades), 100%-Reconciled
 *         Payment Milestone Schedule (JMD & USD), Mill Material Takeoff & Explicit Terms.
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
import {
  DEFAULT_CUSTOMIZATION,
  EXTERIOR_FINISH_OPTIONS,
  INTERIOR_FLOOR_FINISH_OPTIONS,
  INTERIOR_WALL_FINISH_OPTIONS,
  ROOF_FINISH_OPTIONS,
  UPGRADE_OPTIONS,
} from './customizationCatalog';
import { computePaymentSchedule } from './financingEngine';
import { PRESET_EXTERIOR_PHOTOS } from './mediaAssets';
import { formatMoney, SiteSettings } from './siteSettings';

export interface ArchitecturalPdfOptions {
  config: ConfigState;
  metrics: HouseMetrics;
  siteSettings: SiteSettings;
  hillsidePitchDeg: number;
  selectedParcel?: ParcelPreset | null;
  proposalRef?: string;
  validUntil?: string;
  customerName?: string;
  customerEmail?: string;
  embedPhoto?: boolean;
}

function stripEmojiForPdf(text: string): string {
  // Built-in jsPDF Helvetica doesn't include emoji glyphs; we draw a crisp vector lightning bolt instead.
  return text.replace(/⚡/g, '').replace(/\s+/g, ' ').trim();
}

function drawVectorBolt(doc: jsPDF, x: number, y: number, scale = 1): void {
  doc.setFillColor(154, 99, 52);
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

async function fetchImageAsJpegDataUrl(src: string): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawPageFooter(
  doc: jsPDF,
  brandClean: string,
  proposalRef: string,
  pageNum: number,
  totalPages: number,
): void {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  doc.setDrawColor(225, 222, 215);
  doc.setLineWidth(0.25);
  doc.line(margin, pageH - 13, pageW - margin, pageH - 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(115, 115, 120);
  doc.text(`${brandClean}  |  Architectural Specification & Quotation Proposal  |  Ref ${proposalRef}`, margin, pageH - 8.5);
  doc.text(`Page ${pageNum} of ${totalPages}`, pageW - margin, pageH - 8.5, { align: 'right' });
}

export async function buildArchitecturalPdfDocument(
  options: ArchitecturalPdfOptions,
): Promise<jsPDF> {
  const {
    config,
    metrics,
    siteSettings,
    hillsidePitchDeg,
    selectedParcel,
    customerName,
    customerEmail,
    embedPhoto = true,
  } = options;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 16;
  const contentW = pageW - margin * 2;
  const totalPages = 3;

  const preset = HOUSE_PRESETS[config.presetId];
  const isOnePiece = config.presetId === 'one-piece';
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
  const proposalRef =
    options.proposalRef ||
    `QT-${dateStr.replace(/-/g, '')}-${config.presetId.toUpperCase().slice(0, 4)}`;

  const brandClean = stripEmojiForPdf(siteSettings.brandName);
  const studioClean = stripEmojiForPdf(siteSettings.studioName);
  const customization = config.customization ?? DEFAULT_CUSTOMIZATION;

  const extFinish =
    EXTERIOR_FINISH_OPTIONS.find((o) => o.id === customization.exteriorFinish) ??
    EXTERIOR_FINISH_OPTIONS[0];
  const roofFinish =
    ROOF_FINISH_OPTIONS.find((o) => o.id === customization.roofFinish) ??
    ROOF_FINISH_OPTIONS[0];
  const intWallFinish =
    INTERIOR_WALL_FINISH_OPTIONS.find((o) => o.id === customization.interiorWallFinish) ??
    INTERIOR_WALL_FINISH_OPTIONS[0];
  const intFloorFinish =
    INTERIOR_FLOOR_FINISH_OPTIONS.find((o) => o.id === customization.interiorFloorFinish) ??
    INTERIOR_FLOOR_FINISH_OPTIONS[0];
  const selectedUpgrades = customization.upgrades
    .map((id) => UPGRADE_OPTIONS.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const jmdSchedule = computePaymentSchedule({
    totalJmd: metrics.grandTotalJmd,
    currency: 'JMD',
    stages: siteSettings.paymentMilestones,
    commercialUsdRateOverride: siteSettings.commercialUsdRate,
  });
  const usdSchedule = computePaymentSchedule({
    totalJmd: metrics.grandTotalJmd,
    currency: 'USD',
    stages: siteSettings.paymentMilestones,
    commercialUsdRateOverride: siteSettings.commercialUsdRate,
  });

  // ==================== PAGE 1: MONOGRAPH COVER, PHOTOGRAPHY & FINISHES ====================
  doc.setFillColor(246, 244, 239);
  doc.rect(0, 0, pageW, 40, 'F');
  doc.setDrawColor(220, 215, 206);
  doc.line(0, 40, pageW, 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(29, 29, 31);
  doc.text(brandClean, margin, 16);
  const brandWidth = doc.getTextWidth(brandClean);
  drawVectorBolt(doc, margin + brandWidth + 2.5, 13.8, 0.95);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(102, 102, 108);
  doc.text(`${studioClean}  |  ${siteSettings.millName}`, margin, 22.5);
  doc.text(
    [siteSettings.locationLabel, siteSettings.contactEmail].filter(Boolean).join('  |  '),
    margin,
    27.5,
  );
  const validitySegment = options.validUntil ? `  |  Valid Until ${options.validUntil.slice(0, 10)}` : '';
  doc.text(
    `Architectural Proposal & Quotation  |  Ref ${proposalRef}  |  Issued ${dateStr}${validitySegment}`,
    margin,
    33.5,
  );

  // Right-aligned Obsidian Total Badge
  doc.setFillColor(19, 19, 20);
  doc.roundedRect(pageW - margin - 60, 9, 60, 23, 3, 3, 'F');
  doc.setTextColor(217, 167, 122);
  doc.setFontSize(7.2);
  doc.text(`ESTIMATED TOTAL (${siteSettings.currencyCode})`, pageW - margin - 56, 14.8);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(formatMoney(metrics.grandTotalJmd, siteSettings), pageW - margin - 56, 23);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(200, 202, 204);
  doc.text(
    `${metrics.totalCassettes} Cassettes  |  US$${usdSchedule.totalDisplay.toLocaleString()} equiv.`,
    pageW - margin - 56,
    28.5,
  );

  let y = 49;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(29, 29, 31);
  doc.text(
    isOnePiece
      ? `${preset.name} — Standalone 50 × ${metrics.lowerHeightIn} × 3.5 in Cassette`
      : config.presetId === 'front'
        ? `${preset.name} — ${metrics.baysX}×0 Linear Bay Run`
        : `${preset.name} — ${metrics.baysX} × ${metrics.baysZ} Modular Bay Residence`,
    margin,
    y,
  );
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(88, 88, 94);
  const specSummary = isOnePiece
    ? `Standalone Panel Spec: 50 × ${metrics.lowerHeightIn} × 3.5 in oiled cedar cassette. Zero building depth, zero floor footprint, zero upper clerestory, zero roof deck, and zero foundation required.`
    : config.specSystem === 'locked-timber'
      ? 'Locked Timber Spec: 50 × 90 × 3.5 in oiled cedar cassettes, 0.502 in front dado grooves, rear-cavity M12 × 100mm twin-stile edge bolts, zero steel corner posts.'
      : 'Jack’s Hill Live Spec: 50 × 98 × 3.5 in timber cassettes, 3-inch corner tubes, strictly level 50 × 26 in clerestory, mono-slope galvanized zinc roof.';
  const wrappedSpec = doc.splitTextToSize(specSummary, contentW);
  doc.text(wrappedSpec, margin, y);
  y += wrappedSpec.length * 4.4 + 4;

  // Optional Client Header Strip
  if (customerName || customerEmail) {
    doc.setFillColor(247, 248, 247);
    doc.setDrawColor(225, 222, 215);
    doc.roundedRect(margin, y, contentW, 11, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(145, 95, 52);
    doc.text('PREPARED FOR', margin + 3.5, y + 4.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(29, 29, 31);
    doc.text(
      [customerName, customerEmail, selectedParcel?.name].filter(Boolean).join('  |  '),
      margin + 3.5,
      y + 8.8,
    );
    y += 15;
  }

  // Verified Model Exterior Photograph Frame
  const photoAsset = PRESET_EXTERIOR_PHOTOS[config.presetId];
  const photoBoxH = 82;
  doc.setFillColor(245, 243, 239);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, photoBoxH, 2.5, 2.5, 'FD');

  let photoEmbedded = false;
  if (embedPhoto && photoAsset?.src) {
    const dataUrl = await fetchImageAsJpegDataUrl(photoAsset.src);
    if (dataUrl && dataUrl.startsWith('data:image/')) {
      try {
        const format = dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(dataUrl, format, margin + 2, y + 2, contentW - 4, photoBoxH - 11, undefined, 'MEDIUM');
        photoEmbedded = true;
      } catch {
        photoEmbedded = false;
      }
    }
  }

  if (!photoEmbedded) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(80, 76, 70);
    doc.text(`${preset.name} — Verified Architectural Plate`, margin + contentW / 2, y + 35, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(photoAsset?.dimensions || `${metrics.totalCassettes} Cassettes`, margin + contentW / 2, y + 42, {
      align: 'center',
    });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(96, 96, 102);
  doc.text(
    photoAsset?.caption || `${preset.name} verified configuration (${metrics.totalCassettes} cassettes)`,
    margin + 3,
    y + photoBoxH - 3.2,
  );
  y += photoBoxH + 6;

  // 4 Key Metric Cards
  const cardW = (contentW - 9) / 4;
  const stats = [
    isOnePiece
      ? ['PANEL DIMENSIONS', `50 × ${metrics.lowerHeightIn} × 3.5 in`, '0 sq ft footprint']
      : ['FOOTPRINT', `${metrics.frontSpanFt} × ${metrics.depthSpanFt} ft`, `${metrics.footprintSqFt.toLocaleString()} sq ft`],
    ['TOTAL CASSETTES', `${metrics.totalCassettes} pcs`, `${metrics.wallBayCount} ext · ${metrics.interiorPartitionCount} int`],
    isOnePiece
      ? ['PANEL FORMAT', 'Standalone Unit', 'Zero upper / roof']
      : ['INTERIOR PLAN', interiorOpt.label, metrics.interiorPartitionCount > 0 ? `${metrics.interiorPartitionCount} partition pcs` : 'Open span'],
    ['PARCEL & SLOPE', selectedParcel ? selectedParcel.parish : siteSettings.defaultRegion, `${hillsidePitchDeg}° · ${siteCheck.slopeStatus}`],
  ];

  stats.forEach(([k, val, sub], idx) => {
    const cx = margin + idx * (cardW + 3);
    doc.setFillColor(249, 248, 245);
    doc.setDrawColor(225, 222, 215);
    doc.roundedRect(cx, y, cardW, 20, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(145, 95, 52);
    doc.text(k, cx + 3, y + 5.5);
    doc.setFontSize(9.6);
    doc.setTextColor(29, 29, 31);
    doc.text(val, cx + 3, y + 11.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(105, 105, 112);
    doc.text(sub, cx + 3, y + 17);
  });
  y += 27;

  // Finishes & Fit-Out Customization Specification Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 29, 31);
  doc.text('SELECTED FINISHES & INTERIOR FIT-OUT SPECIFICATION', margin, y);
  y += 4;

  const finishRows = [
    ['Exterior Timber Finish', extFinish.label, extFinish.visualBasis === 'photographic-standard' ? 'Photographic Standard' : 'Technical Swatch'],
    ['Roof Assembly Finish', isOnePiece ? 'N/A (Standalone)' : roofFinish.label, roofFinish.visualBasis === 'photographic-standard' ? 'Photographic Standard' : 'Technical Swatch'],
    ['Interior Wall Liner', isOnePiece || config.presetId === 'front' ? 'N/A (Open / Single)' : intWallFinish.label, intWallFinish.visualBasis === 'photographic-standard' ? 'Photographic Standard' : 'Technical Swatch'],
    ['Interior Floor Finish', isOnePiece || config.presetId === 'front' ? 'N/A (Open / Single)' : intFloorFinish.label, intFloorFinish.visualBasis === 'photographic-standard' ? 'Photographic Standard' : 'Technical Swatch'],
    [
      'Modular Fit-Out Upgrades',
      selectedUpgrades.length > 0 ? selectedUpgrades.map((u) => u.label).join(', ') : 'Standard Shell (No fit-out modules selected)',
      metrics.customizationSubtotalJmd > 0
        ? `+${formatMoney(metrics.customizationSubtotalJmd, siteSettings)}`
        : 'Included',
    ],
  ];

  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(225, 222, 215);
  doc.roundedRect(margin, y, contentW, finishRows.length * 7.6 + 4, 2, 2, 'FD');
  let fy = y + 6.4;
  finishRows.forEach(([k, val, badge]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(90, 90, 96);
    doc.text(k, margin + 3, fy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(29, 29, 31);
    const trimmedVal = val.length > 52 ? `${val.slice(0, 50)}...` : val;
    doc.text(trimmedVal, margin + 46, fy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(145, 95, 52);
    doc.text(badge, margin + contentW - 3, fy, { align: 'right' });
    fy += 7.6;
  });

  drawPageFooter(doc, brandClean, proposalRef, 1, totalPages);

  // ==================== PAGE 2: VECTOR ELEVATIONS, FLOORPLAN & SITE SCREENING ====================
  doc.addPage();
  y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(29, 29, 31);
  doc.text('Architectural Drawings & Hillside Site Screening', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(105, 105, 112);
  doc.text(`Ref ${proposalRef}  |  50-Inch Modular Grid`, pageW - margin, y, { align: 'right' });
  y += 7;

  // Front Elevation Drawing
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(29, 29, 31);
  doc.text('01 · SCHEMATIC FRONT ELEVATION (50-INCH CASSETTE GRID)', margin, y);
  y += 3.5;

  const elevBoxH = 54;
  doc.setFillColor(252, 251, 249);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, elevBoxH, 2, 2, 'FD');

  const frontBays = config.walls.front;
  const maxDrawW = contentW - 24;
  const bayDrawW = Math.min(18, maxDrawW / Math.max(1, frontBays.length));
  const totalDrawW = bayDrawW * frontBays.length;
  const startX = margin + (contentW - totalDrawW) / 2;
  const baseLineY = y + elevBoxH - 10;
  const lowerDrawH = 25;
  const upperDrawH = config.upperRow ? 7.2 : 0;

  doc.setFillColor(192, 189, 182);
  doc.rect(startX - 4, baseLineY, totalDrawW + 8, 3, 'F');

  const roofBaseY = baseLineY - lowerDrawH - upperDrawH;
  if (config.roofOn && !isOnePiece) {
    doc.setFillColor(168, 122, 76);
    doc.setDrawColor(72, 54, 38);
    doc.setLineWidth(0.22);
    doc.rect(startX - 2.5, roofBaseY - 1.4, totalDrawW + 5, 1.4, 'FD');
    doc.setFillColor(156, 162, 168);
    doc.rect(startX - 4, roofBaseY - 3.4, totalDrawW + 8, 2, 'F');
  }

  const frontUpperBays = config.upperWalls?.front ?? [];
  frontBays.forEach((code, idx) => {
    const bx = startX + idx * bayDrawW;
    const by = baseLineY - lowerDrawH;

    if (code === 'GL') doc.setFillColor(232, 235, 232);
    else if (code === 'DR') doc.setFillColor(168, 122, 76);
    else if (code === 'LV') doc.setFillColor(215, 178, 128);
    else if (code === 'SV') doc.setFillColor(200, 195, 186);
    else doc.setFillColor(206, 158, 102);

    doc.setDrawColor(72, 54, 38);
    doc.setLineWidth(0.32);
    doc.rect(bx, by, bayDrawW, lowerDrawH, 'FD');

    if (code === 'LV') {
      doc.setDrawColor(120, 86, 52);
      for (let ly = by + 3; ly < by + lowerDrawH - 2; ly += 2.6) {
        doc.line(bx + 1.2, ly, bx + bayDrawW - 1.2, ly);
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(29, 29, 31);
    doc.text(code, bx + bayDrawW / 2, by + lowerDrawH / 2 + 1, { align: 'center' });

    if (config.upperRow) {
      const uCode = frontUpperBays[idx] ?? 'UG';
      const uy = by - upperDrawH;
      if (uCode === 'US') doc.setFillColor(206, 158, 102);
      else if (uCode === 'UL') doc.setFillColor(215, 178, 128);
      else doc.setFillColor(235, 237, 234);
      doc.setDrawColor(72, 54, 38);
      doc.setLineWidth(0.32);
      doc.rect(bx, uy, bayDrawW, upperDrawH, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5);
      doc.setTextColor(29, 29, 31);
      doc.text(uCode, bx + bayDrawW / 2, uy + upperDrawH / 2 + 0.8, { align: 'center' });
    }
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(105, 105, 112);
  doc.text(
    isOnePiece
      ? `Standalone Panel: 50 in W × ${metrics.lowerHeightIn} in H × 3.5 in D`
      : `Span: ${metrics.frontSpanIn} in (${metrics.frontSpanFt} ft)  |  Height: ${metrics.lowerHeightIn}" lower${config.upperRow ? ' + 26" clerestory' : ''}  |  Concealed M12 edge bolts`,
    margin + contentW / 2,
    y + elevBoxH - 2.4,
    { align: 'center' },
  );
  y += elevBoxH + 6;

  // Side Elevation Drawing
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(29, 29, 31);
  doc.text('02 · SCHEMATIC SIDE ELEVATION & MONO-SLOPE ROOF SECTION', margin, y);
  y += 3.5;

  const sideBoxH = 44;
  doc.setFillColor(252, 251, 249);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, sideBoxH, 2, 2, 'FD');

  const sideBays = config.walls.right;
  const sideCount = Math.max(1, sideBays.length);
  const sideBayW = Math.min(18, (contentW - 40) / sideCount);
  const sideTotalW = isOnePiece ? 8 : sideBayW * sideCount;
  const sideStartX = margin + (contentW - sideTotalW) / 2;
  const sideBaseY = y + sideBoxH - 9;
  const sideLowerH = 21;
  const sideUpperH = config.upperRow && !isOnePiece ? 6 : 0;

  doc.setFillColor(192, 189, 182);
  doc.rect(sideStartX - 3, sideBaseY, sideTotalW + 6, 2.5, 'F');

  if (isOnePiece || sideBays.length === 0) {
    doc.setFillColor(206, 158, 102);
    doc.setDrawColor(72, 54, 38);
    doc.rect(sideStartX, sideBaseY - sideLowerH, sideTotalW, sideLowerH, 'FD');
  } else {
    if (config.roofOn) {
      doc.setDrawColor(72, 54, 38);
      doc.setFillColor(156, 162, 168);
      const rTopY = sideBaseY - sideLowerH - sideUpperH - 3.6;
      doc.line(sideStartX - 3, rTopY, sideStartX + sideTotalW + 3, rTopY + 2.2);
      doc.line(sideStartX - 3, rTopY + 1.8, sideStartX + sideTotalW + 3, rTopY + 4);
    }
    sideBays.forEach((code, idx) => {
      const bx = sideStartX + idx * sideBayW;
      const by = sideBaseY - sideLowerH;
      if (code === 'GL') doc.setFillColor(232, 235, 232);
      else if (code === 'LV') doc.setFillColor(215, 178, 128);
      else doc.setFillColor(206, 158, 102);
      doc.setDrawColor(72, 54, 38);
      doc.setLineWidth(0.3);
      doc.rect(bx, by, sideBayW, sideLowerH, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(29, 29, 31);
      doc.text(code, bx + sideBayW / 2, by + sideLowerH / 2 + 1, { align: 'center' });
      if (config.upperRow) {
        doc.setFillColor(235, 237, 234);
        doc.rect(bx, by - sideUpperH, sideBayW, sideUpperH, 'FD');
      }
    });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(105, 105, 112);
  doc.text(
    isOnePiece
      ? 'Side Profile: 3.5 in nominal timber depth'
      : `Depth: ${metrics.depthSpanFt} ft (${metrics.baysZ} bays)  |  2% Mono-Slope Fall to Rear 6" Gutter`,
    margin + contentW / 2,
    y + sideBoxH - 2.3,
    { align: 'center' },
  );
  y += sideBoxH + 6;

  // Scaled 50-Inch Bay Floorplan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(29, 29, 31);
  doc.text('03 · SCALED 50-INCH BAY FLOORPLAN & INTERIOR PARTITIONS', margin, y);
  y += 3.5;

  const planBoxH = 60;
  doc.setFillColor(252, 251, 249);
  doc.setDrawColor(218, 214, 206);
  doc.roundedRect(margin, y, contentW, planBoxH, 2, 2, 'FD');

  if (isOnePiece) {
    const panelW = 70;
    const panelT = Math.max(4, panelW * (3.5 / 50));
    const px = margin + (contentW - panelW) / 2;
    const py = y + planBoxH / 2 - panelT / 2 - 2;
    doc.setFillColor(206, 158, 102);
    doc.setDrawColor(29, 29, 31);
    doc.setLineWidth(0.7);
    doc.rect(px, py, panelW, panelT, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(105, 105, 112);
    doc.text(
      'Plan Section: 50 in W × 3.5 in nominal thickness  |  0 sq ft enclosed footprint',
      margin + contentW / 2,
      y + planBoxH - 2.5,
      { align: 'center' },
    );
  } else {
    const gridBaysX = Math.max(1, metrics.baysX);
    const gridBaysZ = Math.max(1, metrics.baysZ);
    const cellSize = Math.min((contentW - 30) / gridBaysX, (planBoxH - 18) / gridBaysZ, 11);
    const planW = cellSize * gridBaysX;
    const planD = cellSize * gridBaysZ;
    const planX = margin + (contentW - planW) / 2;
    const planY = y + (planBoxH - planD) / 2 - 2;

    doc.setDrawColor(225, 222, 214);
    doc.setLineWidth(0.2);
    for (let gx = 0; gx <= gridBaysX; gx++) {
      doc.line(planX + gx * cellSize, planY, planX + gx * cellSize, planY + planD);
    }
    for (let gz = 0; gz <= gridBaysZ; gz++) {
      doc.line(planX, planY + gz * cellSize, planX + planW, planY + gz * cellSize);
    }

    doc.setDrawColor(29, 29, 31);
    doc.setLineWidth(0.85);
    doc.rect(planX, planY, planW, planD, 'S');

    const segments = getInteriorPartitionSegments(config.interiorLayout, metrics.baysX, metrics.baysZ);
    doc.setDrawColor(27, 67, 50);
    doc.setLineWidth(0.75);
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
    doc.setFontSize(7.4);
    doc.setTextColor(105, 105, 112);
    doc.text(
      `North / Rear (Top)  |  Kingston Front Elevation (Bottom)  |  Interior: ${interiorOpt.label} (${segments.length} partition run${segments.length === 1 ? '' : 's'})`,
      margin + contentW / 2,
      y + planBoxH - 2.5,
      { align: 'center' },
    );
  }
  y += planBoxH + 7;

  // Preliminary Hillside Site Screening & Disclaimers
  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(220, 216, 208);
  doc.roundedRect(margin, y, contentW, 47, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(154, 99, 52);
  doc.text('04 · PRELIMINARY HILLSIDE SITE SCREENING (NON-ENGINEERING ESTIMATE)', margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(62, 62, 68);
  const siteLines = [
    selectedParcel
      ? `Parcel Reference: ${selectedParcel.name} (${selectedParcel.parish}) · Elev ${selectedParcel.elevationFt.toLocaleString()} ft · ${selectedParcel.coordinates}`
      : `Delivery Region: ${siteSettings.locationLabel || siteSettings.defaultRegion}`,
    `Grade Screening (${siteCheck.pitchDeg}°): ${siteCheck.slopeStatus} — ${siteCheck.slopeNote}`,
    `Recommended Foundation Strategy: ${siteCheck.recommendedFoundation}`,
    `2-Person Track Carry Feasibility: ${siteCheck.carryStatus} — ${siteCheck.carryNote}`,
  ];
  let sy = y + 12.5;
  siteLines.forEach((ln) => {
    const wrapped = doc.splitTextToSize(ln, contentW - 8);
    doc.text(wrapped, margin + 4, sy);
    sy += wrapped.length * 4.3;
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(140, 70, 35);
  const disclaimerWrapped = doc.splitTextToSize(
    'IMPORTANT: Preliminary Site Screening only. Does not replace a Commissioned Land Surveyor (CLS) boundary survey, geotechnical soil report, PEJ-stamped structural foundation drawings, or KSAMC / Municipal Corporation permit approval.',
    contentW - 8,
  );
  doc.text(disclaimerWrapped, margin + 4, y + 37.5);

  drawPageFooter(doc, brandClean, proposalRef, 2, totalPages);

  // ==================== PAGE 3: ITEMIZED BOM, PAYMENT SCHEDULE & TERMS ====================
  doc.addPage();
  y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(29, 29, 31);
  doc.text(`Itemized Quotation & Payment Milestones (${siteSettings.currencyCode})`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(105, 105, 112);
  doc.text(`Ref ${proposalRef}`, pageW - margin, y, { align: 'right' });
  y += 6.5;

  // BOM Table Header
  doc.setFillColor(29, 29, 31);
  doc.rect(margin, y, contentW, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.text('SPECIFICATION LINE ITEM', margin + 3, y + 5);
  doc.text('QTY', margin + contentW - 56, y + 5, { align: 'right' });
  doc.text('UNIT RATE', margin + contentW - 30, y + 5, { align: 'right' });
  doc.text('SUBTOTAL', margin + contentW - 3, y + 5, { align: 'right' });
  y += 7.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const rowH = metrics.bomItems.length > 12 ? 5.6 : 6.4;
  metrics.bomItems.forEach((item, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 247, 244);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setTextColor(29, 29, 31);
    const labelText = item.label.length > 56 ? `${item.label.slice(0, 54)}...` : item.label;
    doc.text(labelText, margin + 3, y + rowH - 1.6);
    doc.text(String(item.quantity), margin + contentW - 56, y + rowH - 1.6, { align: 'right' });
    doc.text(formatMoney(item.unitPriceJmd, siteSettings), margin + contentW - 30, y + rowH - 1.6, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(formatMoney(item.subtotalJmd, siteSettings), margin + contentW - 3, y + rowH - 1.6, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    y += rowH;
  });

  // Totals Summary
  y += 2.5;
  doc.setDrawColor(200, 196, 188);
  doc.line(margin, y, margin + contentW, y);
  y += 5;

  const summaryRows: [string, string][] = [
    ['Cassettes & Structural Hardware Subtotal', formatMoney(metrics.cassettesAndHardwareSubtotalJmd, siteSettings)],
  ];
  if (metrics.customizationSubtotalJmd > 0) {
    summaryRows.push(['Selected Finishes & Fit-Out Upgrades', formatMoney(metrics.customizationSubtotalJmd, siteSettings)]);
  }
  if (metrics.allowancesSubtotalJmd > 0) {
    summaryRows.push(['Selected Site & Carry Allowances', formatMoney(metrics.allowancesSubtotalJmd, siteSettings)]);
  }
  if (metrics.gctTaxJmd > 0) {
    summaryRows.push([
      `${siteSettings.taxLabel} (${siteSettings.taxRatePct}%)`,
      formatMoney(metrics.gctTaxJmd, siteSettings),
    ]);
  }

  doc.setFontSize(8);
  summaryRows.forEach(([label, val]) => {
    doc.setTextColor(90, 90, 96);
    doc.text(label, margin + contentW - 52, y, { align: 'right' });
    doc.setTextColor(29, 29, 31);
    doc.text(val, margin + contentW - 3, y, { align: 'right' });
    y += 4.8;
  });

  doc.setFillColor(238, 245, 241);
  doc.rect(margin, y, contentW, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(27, 67, 50);
  doc.text(`QUOTATION TOTAL (${siteSettings.currencyCode})`, margin + 3, y + 6);
  doc.text(formatMoney(metrics.grandTotalJmd, siteSettings), margin + contentW - 3, y + 6, {
    align: 'right',
  });
  y += 14;

  // 100%-Reconciled Payment Milestone Schedule (JMD & USD)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(29, 29, 31);
  doc.text('RECONCILED PAYMENT MILESTONE SCHEDULE (100% — JMD & USD)', margin, y);
  y += 4;

  doc.setFillColor(239, 241, 238);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(7.2);
  doc.setTextColor(75, 78, 82);
  doc.text('STAGE', margin + 3, y + 4.4);
  doc.text('SHARE', margin + contentW - 62, y + 4.4, { align: 'right' });
  doc.text('JMD AMOUNT', margin + contentW - 32, y + 4.4, { align: 'right' });
  doc.text('USD EQUIV.', margin + contentW - 3, y + 4.4, { align: 'right' });
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  jmdSchedule.rows.forEach((row, idx) => {
    const usdRow = usdSchedule.rows[idx];
    if (idx % 2 === 1) {
      doc.setFillColor(249, 248, 245);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(29, 29, 31);
    doc.text(`${idx + 1}. ${row.label}`, margin + 3, y + 4.1);
    doc.text(`${row.percentage}%`, margin + contentW - 62, y + 4.1, { align: 'right' });
    doc.text(`J$${row.amountJmd.toLocaleString()}`, margin + contentW - 32, y + 4.1, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(`US$${(usdRow?.amountDisplay ?? 0).toLocaleString()}`, margin + contentW - 3, y + 4.1, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    y += 5.8;
  });

  doc.setFontSize(7);
  doc.setTextColor(105, 105, 112);
  doc.text(
    `FX Basis: 1 USD = J$${usdSchedule.fxRateJmdPerUnit.toFixed(2)} (${usdSchedule.fxSource}) · ${usdSchedule.roundingRule}.`,
    margin,
    y + 3.5,
  );
  y += 9;

  // Compact Mill Material Takeoff
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(29, 29, 31);
  doc.text('MILL MATERIAL TAKEOFF & LOGISTICS SUMMARY', margin, y);
  y += 4.5;

  const matRows = [
    ['Oiled Cedar Plywood (4×8) / 2×4×16 Framing', `${metrics.materialsSummary.plywoodSheets} sheets  |  ${metrics.materialsSummary.timberSticks2x4x16} sticks`],
    ['Concealed M12 Edge-Bolts / Corrugated Zinc', `${metrics.materialsSummary.edgeBolts} bolt sets  |  ${metrics.materialsSummary.zincSheets} zinc panels`],
    ['Estimated Mill Duration / Dry Payload Weight', `~${metrics.materialsSummary.estimatedShopDays} shop days  |  ${(metrics.materialsSummary.totalWeightLbs / 2000).toFixed(2)} tons`],
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  matRows.forEach(([k, v]) => {
    doc.setTextColor(80, 80, 86);
    doc.text(k, margin + 2, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(29, 29, 31);
    doc.text(v, margin + contentW - 2, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    y += 4.8;
  });

  // Explicit Terms & Exclusions Box
  y += 4;
  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(220, 216, 208);
  doc.roundedRect(margin, y, contentW, 33, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(154, 99, 52);
  doc.text('EXPLICIT EXCLUSIONS & COMMERCIAL TERMS', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(75, 75, 82);
  const exclusions = doc.splitTextToSize(
    `1. Pricing reflects ex-factory fabrication at ${siteSettings.millName}. Site clearing, municipal permits, retaining walls, geotechnical investigation, utility trenching, and ${siteSettings.taxLabel} (unless toggled above) are excluded.\n2. Requisitions and production slot reservations are request-only with zero card checkout. Fabrication slots confirm upon milestone wire receipt and parcel access verification.\n3. Specification locked to the 50-inch Neueklasse cassette chassis. Proposal ${proposalRef} valid for 30 days from ${dateStr}.`,
    contentW - 8,
  );
  doc.text(exclusions, margin + 4, y + 11.5);

  drawPageFooter(doc, brandClean, proposalRef, 3, totalPages);

  return doc;
}

export async function downloadArchitecturalPdfProposal(
  options: ArchitecturalPdfOptions,
): Promise<void> {
  const doc = await buildArchitecturalPdfDocument(options);
  const isOnePiece = options.config.presetId === 'one-piece';
  const dimSlug = isOnePiece ? '1pc' : `${options.metrics.baysX}x${options.metrics.baysZ}`;
  const filename = `${options.siteSettings.orderPrefix.toLowerCase()}-${options.config.presetId}-${dimSlug}-proposal.pdf`;
  doc.save(filename);
}
