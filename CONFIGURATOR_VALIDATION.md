# CONFIGURATOR & CUSTOMIZATION VALIDATION

This record documents verification of the interactive 50-inch timber cassette house configurator, live CAD viewer, customization pricing catalog, URL share serialization, and canonical math invariance.

## 1. Customization Catalog & Model-Eligibility Gating (`src/lib/customizationCatalog.ts`)

| Option Group | Standard (Included / +J$0) | Configurable Upgrades | Pricing Basis | Eligibility Gate |
| --- | --- | --- | --- | --- |
| **Exterior Timber Finish** | Natural Oiled Cedar | Charred Cedar (Shou Sugi Ban) (+J$4,200/bay), Coastal Marine Clear Coat (+J$2,400/bay) | Per wall bay | All 6 models |
| **Roof Assembly Finish** | 26-Ga Galvanized Zinc | Matte Charcoal Galvalume (+J$6,800/rf), Acoustic Insulated Roof Core (+J$8,500/rf) | Per roof cassette | Excluded on `one-piece` |
| **Interior Wall Liner** | Flush Birch Structural Ply | Cedar Tongue & Groove (+J$5,200/bay), Mineral Lime Plaster Board (+J$4,400/bay) | Per wall bay | Enclosed models only (`>= 208 sq ft`) |
| **Interior Floor Finish** | Honed Concrete / Sealed Ply | Oiled Mahogany Wide Plank (+J$1,150/sq ft), Strand-Woven Bamboo (+J$780/sq ft) | Per sq ft | Enclosed models only (`>= 208 sq ft`) |
| **Modular Fit-Out Upgrades** | Standard Shell | Cedar Galley Kitchen (+J$285,000), Modular Wet-Room Bath (+J$245,000), 2700K Clerestory Cove LED (+J$92,000), Cedar Wardrobe Wall (+J$138,000) | Fixed module | Kitchen/Bath/Storage require `>= 180 sq ft` & enclosed shell; LED excluded on `one-piece` |

## 2. Verified Validation Checks

1. **Canonical Baseline Invariance:** Default customization adds exactly `J$0` (`customizationSubtotalJmd === 0`), preserving canonical model totals across all 6 models (`expansionEngines.test.ts`, `modelRegistry.test.ts`).
2. **Invalid Upgrade Stripping:** Attempting to apply interior finishes or kitchen/bath modules to `Module 1×0` (`one-piece`) is deterministically stripped by `sanitizeCustomizationForModel()` on both client and server (`server.ts` `normalizeHouseConfigPayload`).
3. **Interactive CAD Blueprints (`InteractiveCadViewer.tsx`):** All 6 vector views (`Front Elev`, `Rear Elev`, `Left Elev`, `Right Elev`, `Floorplan`, `Roof Plan`) dynamically re-render bay swaps, partition changes, and roof/upper toggles with interactive zoom/pan and bay click-to-swap.
4. **URL Share & Saved Project Persistence:** `encodeConfigToShareParam()` / `decodeConfigFromShareParam()` and SQL `projects` persistence round-trip custom bay arrays, finishes, and upgrades without loss (`expansionEngines.test.ts`).
5. **Live Browser Verification:** Playwright confirmed live bay swapping in Street View Build mode (`bay0Before !== bay0After`), live CAD tab switching (`cad-tab-floorplan`), and instant total recalculation on finish toggle (`finish-ext-shou-sugi-ban`).
