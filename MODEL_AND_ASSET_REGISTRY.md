# MODEL & ASSET REGISTRY AUDIT

All six canonical house models and all eight 50-inch timber cassette modules are governed by one authoritative registry (`src/lib/modelRegistry.ts`, `src/lib/cassetteMath.ts`, and `src/lib/mediaAssets.ts`), continuously enforced by `src/lib/modelRegistry.test.ts`, `src/lib/mediaAssets.test.ts`, and `src/lib/streetViewTour.test.ts`.

## 1. Canonical Six-Model Specification Matrix (Locked Timber 50×90" Standard)

| Preset ID | Official Model Name | Bay Grid | Exterior Footprint | Total Cassettes | Canonical Base Estimate (JMD) | Verified Street View Primary Plate |
| --- | --- | --- | --- | ---: | ---: | --- |
| `one-piece` | **Module 1×0** | 1×0 (Standalone) | 50 × 90 × 3.5 in (0 sq ft) | **1** | **J$33,404** | `/assets/images/cassette_solid_50x98_1798588423955.jpg` |
| `front` | **Veranda 5×0** | 5×0 Linear Run | 20.8 × 4.2 ft (87 sq ft) | **15** | **J$444,295** | `/assets/images/preset_front_5bay_true_1798761356604.jpg` |
| `mini` | **Studio 4×3** | 4×3 Enclosed | 16.7 × 12.5 ft (208 sq ft) | **36** | **J$845,274** | `/assets/images/mini_4x3_fixed_1798809428163.jpg` |
| `hall` | **Pavilion 6×4** | 6×4 Enclosed | 25.0 × 16.7 ft (417 sq ft) | **58** | **J$1,306,119** | `/assets/images/pavilion_6x4_front_verified.jpg` |
| `base` | **Residence 9×6** | 9×6 Enclosed | 37.5 × 25.0 ft (938 sq ft) | **96** | **J$2,125,003** | `/assets/images/compound_base_front_solid_dr_1798763374037.jpg` |
| `square-40` | **Estate 8×9** | 8×9 Enclosed | 33.3 × 37.5 ft (1,250 sq ft) | **108** | **J$2,425,230** | `/assets/images/estate_8x9_front_verified.jpg` |

## 2. Asset Hygiene & Visual Honesty Verification

- **Orphaned / Unreferenced Images:** `0` (`mediaAssets.test.ts` scans every file in `public/assets/images/` and verifies zero `src/assets/images/` leftovers).
- **Filler Slide Enforcement:** Zero mill/carry/fence/deck filler slides inside any model's Street View tour (`e2e-verify.mjs` checks every rotated frame across all 6 models).
- **Unlocked Multi-Angle Rotation:** All 6 models rotate cleanly through verified multi-angle photographic plates and matched orthographic CAD views (`distinctModelImgCount = 6`, every model `>= 2` distinct verified rotated views).
- **Customization Visual Honesty:** Standard finishes (`Natural Oiled Cedar`, `26-Ga Galvanized Zinc`, `Flush Birch Structural Ply`, `Honed Concrete`) are explicitly tagged **Photographic Standard**; alternate finishes (`Charred Cedar (Shou Sugi Ban)`, `Matte Charcoal Galvalume`, etc.) are explicitly tagged **Technical Swatch** so no unphotographed material is misrepresented as a studio photograph.
