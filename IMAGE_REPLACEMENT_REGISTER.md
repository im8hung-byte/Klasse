# Image Replacement & Master-CAD Verification Register

**Audit Date:** 2027-01-01  
**Audit Lock Version:** `2027-01-01-cad-lock-v2`  
**Authoritative Master Sources:**
- **Buildings & Cassette Math:** `src/lib/cassetteMath.ts` (`HOUSE_PRESETS`, `PIECE_CATALOGUE`, `ROOF_PITCH_SLOPE = 0.02`, `BAY_WIDTH_IN = 50`, `UPPER_HEIGHT_IN = 26`)
- **Orthographic CAD Drawings:** `scripts/generateVerifiedSchematics.ts` -> `/public/assets/images/verified/*.svg` (26 drawings: Front, East, Rear, West, Plan)
- **Vehicles & Detached Carport:** `src/lib/garageVehicles3D.ts` (`DETACHED_GARAGE_SPEC` — 15 ft West of Residence 9×6; Outer West bay: **Gloss Black 6th-Gen Ford Police Interceptor Utility / Explorer Slick-Top**, South-facing; Inner East bay: **Portimao Blue BMW G80 M3 Competition**, South-facing; beside inner steel post: Red Honda CRF & Blue Yamaha WR dual-sport trail bikes)
- **Permanent Code Registry & Automated Enforcement:** `IMAGE_MASTER_REGISTRY` in `src/lib/mediaAssets.ts` enforced on every test run by `src/lib/mediaAssets.test.ts`.

---

## 1. Rejected & Permanently Deleted Legacy Images (11 Deleted + 1 Rejected Candidate)

| Legacy / Candidate File | Product ID | Master Reference Violated | Specific Discrepancies Identified | Disposition | Replacement Asset |
| --- | --- | --- | --- | --- | --- |
| `base_rear_9bay_mtn_true_1798761361965.jpg` | `base` | `DETACHED_GARAGE_SPEC` | Wrong vehicles (old Kia Sorento + old F80 BMW) and backwards vehicle orientation facing North | **DELETED** | `/assets/images/base_rear_9bay_cad_v2.jpg` |
| `base_ne_225_verified.jpg` | `base` | `ROOF_PITCH_SLOPE = 0.02` + `DETACHED_GARAGE_SPEC` | Massive ~25° triangular plywood gable wedge instead of 2% mono-slope roof; wrong/backwards vehicles | **DELETED** | `/assets/images/base_ne_225_cad_v2.jpg` |
| `base_aerial_nw_verified.jpg` | `base` | `HOUSE_PRESETS.base.walls.left` (6 bays) + `ROOF_PITCH_SLOPE` + `DETACHED_GARAGE_SPEC` | Steep ~25° triangular roof wedge, only 5 West bays instead of 6 (`SO·LV·GL·SO·LV·SO`), wrong/backwards vehicles | **DELETED** | `/assets/images/verified/base-left.svg` & `/assets/images/verified/base-plan.svg` |
| `base_aerial_nw_cad_1798820293558.jpg` *(regeneration candidate)* | `base` | `HOUSE_PRESETS.base.walls.rear` (9 bays) & `walls.left` (6 bays) | Independent bay-by-bay audit caught only 8 rear bays (with wrong GL panels) and only 5 west bays | **REJECTED & DELETED** | Exact orthographic CAD `/assets/images/verified/base-left.svg` + `/assets/images/verified/base-rear.svg` |
| `streetview_base_front_closeup_1798806919085.jpg` | `base` | `DETACHED_GARAGE_SPEC` | Carport gravel pad completely empty — both master vehicles missing | **DELETED** | Removed from tour; `south-overview` (`compound_base_front_solid_dr_1798763374037.jpg`) supports 3.0× zoom inspection |
| `streetview_base_sw_45_1798806917523.jpg` | `base` | `HOUSE_PRESETS.base.walls.left` | West wall behind bikes showed 3 solid bays with zero clerestories instead of 6 bays + 6 level clerestories | **DELETED** | `/assets/images/verified/base-left.svg` |
| `studio_4x3_se_diagonal_verified.jpg` | `mini` | `HOUSE_PRESETS.mini` + `UPPER_HEIGHT_IN = 26` | Right side wall showed 3 tapered/sloped solid wood triangles instead of glazed clerestories | **DELETED** | `/assets/images/studio_4x3_se_cad_v2.jpg` |
| `pavilion_6x4_se_diagonal_verified.jpg` | `hall` | `HOUSE_PRESETS.hall.walls.right` (`SO·LV·GL·SO`) | Wrong right wall bay order (`SO·GL·GL·SO` missing LV) + tapered solid wood triangles above side bays | **DELETED** | `/assets/images/pavilion_6x4_se_cad_v2.jpg` |
| `pavilion_6x4_rear_verified.jpg` | `hall` | `HOUSE_PRESETS.hall.walls.rear` (`SO·SV·SV·SO·LV·SO`) | Showed a non-existent center rear door `DR` and high exposed front rafters on the low rear eave | **DELETED** | `/assets/images/verified/hall-rear.svg` |
| `estate_8x9_rear_verified.jpg` | `square-40` | `HOUSE_PRESETS['square-40'].walls.rear` (`SO·SO·LV·SV·DR·SV·SO·SO`) | Wrong rear bay sequence (`SO·SO·LV·DR·SV·LV·SO·SO`) and high exposed front rafters on rear eave | **DELETED** | `/assets/images/verified/square-40-rear.svg` |
| `preset_front_5bay_true_1798761356604.jpg` | `front` | `HOUSE_PRESETS.front` (`isOpenRun: true`, 0 rear/side walls) | Depicted an enclosed dark interior room with rear windows and side walls instead of an open 5×0 run | **DELETED** | `/assets/images/veranda_5x0_open_cad_v2.jpg` |
| `veranda_5x0_dusk_verified.jpg` | `front` | `HOUSE_PRESETS.front` (`isOpenRun: true`, 0 rear/side walls) | Depicted an enclosed glowing room box with rear & side walls | **DELETED** | `/assets/images/verified/front-side.svg` & `/assets/images/verified/front-plan.svg` |

---

## 2. Newly Verified & Approved CAD-Referenced Visualizations (5 Passed)

| Active Asset Path | Product ID | View Angle | Master Reference Verified | Verification Result |
| --- | --- | --- | --- | --- |
| `/assets/images/base_rear_9bay_cad_v2.jpg` | `base` | North Rear 180° | Exact 9 rear bays (`SO·SO·SV·SV·DR·SV·SV·SO·SO`), 9 strictly level clerestories, 2% mono-slope roof + 6" rear gutter, carport on right showing rear of Portimao Blue BMW G80 M3 Competition (inner) & Black 6th-gen Ford Police Interceptor Utility (outer) facing South + Red/Blue trail bikes | **VERIFIED PASS** |
| `/assets/images/base_ne_225_cad_v2.jpg` | `base` | Northeast 225° | Exact 6 east bays (`SO·LV·SO·GL·LV·SO`) + exact 9 north rear bays (`SO·SO·SV·SV·DR·SV·SV·SO·SO`), 15 strictly level clerestories, gentle 2% mono-slope zinc roof + 6" rear gutter, south-facing BMW G80 M3 Comp + Black Ford PIU + bikes in carport | **VERIFIED PASS** |
| `/assets/images/studio_4x3_se_cad_v2.jpg` | `mini` | Southeast 45° | Exact 4 front bays (`GL·DR·GL·LV`) + exact 3 east bays (`SO·LV·SO`), all 7 visible clerestories glazed 1-to-1 (zero solid wood triangles), concrete plinth, exposed 2×6 front rafters | **VERIFIED PASS** |
| `/assets/images/pavilion_6x4_se_cad_v2.jpg` | `hall` | Southeast 45° | Exact 6 front bays (`GL·GL·DR·GL·LV·SO`) + exact 4 east bays (`SO·LV·GL·SO` — louver bay 2 & glass bay 3 fixed), all 10 visible clerestories glazed 1-to-1, rear 6" gutter corner, concrete plinth | **VERIFIED PASS** |
| `/assets/images/veranda_5x0_open_cad_v2.jpg` | `front` | South Front 0° | Exact 5 linear bays (`SO·GL·DR·GL·LV`), 5 level clerestories, 50" single-row zinc roof canopy on 2×6 rafters, open daylight/sky/hillside visible directly through glass & clerestories | **VERIFIED PASS** |

---

## 3. Audited & Retained Verified Raster Assets (23 Passed)

- **Residence 9×6 (`base`):** `compound_base_front_solid_dr_1798763374037.jpg` (Front 0° — exact 9 front bays + exact Black Ford PIU & Portimao Blue BMW G80 M3 Comp + bikes), `base_dusk_solid_dr_1798809423894.jpg` (Blue Hour 0°), `base_east_90_verified.jpg` (East 90° — exact 6 east bays + 6 level clerestories), `streetview_base_aerial_south_1798806926410.jpg` (South Drone 350° — exact 9×6 footprint + carport vehicles), `base_interior_9bay_verified.jpg` (Interior Living Hall — exact 9 mirrored interior bays).
- **Studio 4×3 (`mini`):** `mini_4x3_fixed_1798809428163.jpg` (Front 0° — exact `GL·DR·GL·LV`), `studio_4x3_dusk_verified.jpg` (Blue Hour 0°).
- **Pavilion 6×4 (`hall`):** `pavilion_6x4_front_verified.jpg` (Front 0° — exact `GL·GL·DR·GL·LV·SO`), `pavilion_6x4_dusk_verified.jpg` (Blue Hour 0°).
- **Estate 8×9 (`square-40`):** `estate_8x9_front_verified.jpg` (Front 0° — exact `SO·LV·SO·DR·GL·GL·LV·SO`), `estate_8x9_dusk_verified.jpg` (Blue Hour 0°).
- **8 Cassette Studio Specimens:** `SO`, `GL`, `DR`, `UP`, `FL`, `RF`, `LV`, `SV` studio plinth renders (exact proportions & hardware).
- **Starter Kits & Mill Operations:** `fence_6bay_flush_true_1798761361702.jpg`, `dossier_deck_veranda_kit_1798671679841.jpg`, `guide_hillside_two_person_carry_1798596588087.jpg`, `mill_cassette_craft_1798809427511.jpg`.

---

## 4. Authoritative Orthographic CAD Drawings Generated 1:1 from `cassetteMath.ts` (26 Verified SVGs)

All 26 SVGs under `/public/assets/images/verified/` are procedurally derived directly from `HOUSE_PRESETS` and `computeHouseMetrics()`, including newly added **North Rear (`*-rear.svg`)** and **West Left (`*-left.svg`)** elevations for all 4 enclosed models (`mini`, `hall`, `base`, `square-40`), exact **2% mono-slope fall & 6" rear gutter** callouts, **open 5×0 Veranda canopy section** (`front-side.svg`), and **Residence 9×6 detached carport & vehicle plan** (`base-plan.svg`).

---

## 5. Honest Visual Classification Disclosure

Every viewpoint in Reality Studio displays its exact asset classification via `ASSET_CLASSIFICATION_LABELS` (`data-testid="streetview-asset-classification"`):
- **`CAD-Referenced Visualization`** — Technically accurate architectural visualizations aligned to Master CAD & Vehicle specs (never misrepresented as photographs of actual completed builds).
- **`Orthographic CAD Blueprint`** — 1:1 mathematical elevations & plans generated directly from `cassetteMath.ts`.
- **`Cassette Studio Specimen`** — Individual 50" modular cassette hardware/material specimen renders.
