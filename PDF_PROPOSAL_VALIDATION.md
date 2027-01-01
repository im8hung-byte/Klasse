# BRANDED PDF ARCHITECTURAL PROPOSAL VALIDATION

This record verifies the upgraded 3-page branded luxury architectural monograph PDF generator (`src/lib/pdfProposal.ts`).

## 1. Three-Page Document Architecture

1. **Page 1 — Monograph Cover, Model Photography & Finishes Specification**
   - Branded alabaster header with vector architectural emblem, mill identity, proposal reference (`QT-...`), issue date, and obsidian total badge (`JMD` + `USD` equivalent).
   - Optional customer/parcel recipient banner.
   - Embedded verified exterior photograph from `PRESET_EXTERIOR_PHOTOS[config.presetId]` (fetched dynamically in browser; graceful vector architectural plate fallback in headless/offline environments).
   - 4-card architectural metric strip (Footprint, Total Cassettes, Interior Plan, Parcel & Slope).
   - Selected Finishes & Fit-Out Customization specification table noting `Photographic Standard` vs `Technical Swatch` and itemized upgrade pricing.
2. **Page 2 — Vector Elevations, Scaled 50-Inch Floorplan & Hillside Site Screening**
   - **01 · Schematic Front Elevation:** Live-rendered lower cassettes (`SO`/`GL`/`LV`/`DR`/`SV`), optional level `50×26"` clerestories (`UG`/`US`/`UL`), exposed `2×6` rafter fascia, and corrugated zinc mono-slope roof.
   - **02 · Schematic Side Elevation & Mono-Slope Roof Section:** Side bay array and 2%-fall roof slope line to rear 6-inch half-round gutter.
   - **03 · Scaled 50-Inch Bay Floorplan:** Perimeter wall grid and interior partition runs (`getInteriorPartitionSegments()`).
   - **04 · Preliminary Hillside Site Screening:** Parcel reference, grade screening, foundation strategy, 2-person carry feasibility, and explicit non-engineering / CLS survey / PEJ / municipal permit disclaimer.
3. **Page 3 — Itemized Bill of Materials, 100%-Reconciled Payment Milestones & Terms**
   - Complete itemized BOM table covering all cassettes, structural hardware, selected finishes, fit-out upgrades, allowances, and tax.
   - 100%-reconciled Payment Milestone Schedule displaying both **JMD Amount** and **USD Equivalent** plus exact FX rate provenance (`live` / `cached` / `reference` / `admin-override`) and rounding rule.
   - Mill Material Takeoff & dry payload weight summary.
   - Explicit Exclusions & 30-Day Commercial Terms box + page numbering footers (`Page 1 of 3` – `Page 3 of 3`).

## 2. Automated Byte-Level Verification (`src/lib/expansionEngines.test.ts`)

- Executed `buildArchitecturalPdfDocument()` for customized `Residence 9×6` (Shou Sugi Ban + Matte Charcoal + Strand-Woven Bamboo + Cedar Galley Kitchen):
  - **Page Count:** `doc.getNumberOfPages() === 3` (**PASS**)
  - **PDF Magic Header:** `%PDF-` verified on raw `Uint8Array` bytes (**PASS**)
  - **Non-Empty Valid Payload:** `> 4,000 bytes` verified (**PASS**)
