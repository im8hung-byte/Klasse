# Project Execution Record — Modular Cassette Studio

## Project Overview
- **Application Name**: Modular Timber Studio ⚡ (`Jack’s Hill — Neueklasse Modular Cassette Studio ⚡`)
- **Architecture**: Full-stack TypeScript SPA (React 19, Vite 8, Tailwind CSS 4) served by an Express 4 + SQLite/PostgreSQL backend (`server.ts`)
- **Execution Date**: 2027-01-01
- **Workspace State**: Verified production build snapshot (workspace directory `/app/applet`; no local `.git` repository initialized)
- **Live Environments**:
  - Local Server: `http://localhost:3000`
  - Dev App URL: `https://ais-dev-g5dgtzxvbmshtvxod3aefy-121607330570.us-east1.run.app`
  - Shared App URL: `https://ais-pre-g5dgtzxvbmshtvxod3aefy-121607330570.us-east1.run.app`

---

## Authoritative Single Source of Truth — Canonical Model & Kit Matrix

Governed by `/src/lib/modelRegistry.ts` (`AUTHORITATIVE_MODELS`, `AUTHORITATIVE_KITS`, `CHASSIS_SPEC`) and computed directly from `/src/lib/cassetteMath.ts` (`HOUSE_PRESETS`, `computeHouseMetrics`).

### Cassette Chassis Standard
- **Standard Bay Width**: `50 in` (`4.17 ft`)
- **Lower Wall Height**: `90 in` (Locked Timber) / `98 in` (Jack’s Hill Live)
- **Upper Clerestory Height**: `26 in` (strictly level, aligned 1:1 over every lower bay)
- **Nominal Depth**: `3.5 in` (`0.502 in` CNC dado groove, concealed M12 stainless edge bolts)
- **Roof Pitch**: `2%` mono-slope corrugated galvanized zinc draining to rear `6 in` half-round gutter

### Six Canonical Modular Structures
| Preset ID | Canonical Name | Grid (`X×Z`) | Span / Area | Front Bay Sequence | Cassette Count (`Lower + Upper + Roof = Total`) | Base Ex-Yard (JMD) | Verified Hero Photo |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `one-piece` | **Module 1×0** | `1 × 0` | `50 × 90 × 3.5 in` · `0 sq ft` | `SO` | `1 + 0 + 0 = 1 pc` | `J$24,355` | `/assets/images/cassette_solid_50x98_1798588423955.jpg` |
| `front` | **Veranda 5×0** | `5 × 0` | `20.8 × 4.2 ft` · `87 sq ft` | `SO · GL · DR · GL · LV` | `5 + 5 + 5 = 15 pcs` | `J$407,932` | `/assets/images/preset_front_5bay_true_1798761356604.jpg` |
| `mini` | **Studio 4×3** | `4 × 3` | `16.7 × 12.5 ft` · `208 sq ft` | `GL · DR · GL · LV` | `14 + 14 + 8 = 36 pcs` | `J$828,743` | `/assets/images/mini_4x3_fixed_1798809428163.jpg` |
| `hall` | **Pavilion 6×4** | `6 × 4` | `25.0 × 16.7 ft` · `417 sq ft` | `GL · GL · DR · GL · LV · SO` | `20 + 20 + 18 = 58 pcs` | `J$1,306,119` | `/assets/images/pavilion_6x4_front_verified.jpg` |
| `base` | **Residence 9×6** | `9 × 6` | `37.5 × 25.0 ft` · `938 sq ft` | `SO · SO · SO · GL · DR · GL · LV · LV · LV` | `30 + 30 + 36 = 96 pcs` | `J$2,125,003` | `/assets/images/compound_base_front_solid_dr_1798763374037.jpg` |
| `square-40` | **Estate 8×9** | `8 × 9` | `33.3 × 37.5 ft` · `1,250 sq ft` | `SO · LV · SO · DR · GL · GL · LV · SO` | `34 + 34 + 40 = 108 pcs` | `J$2,425,230` | `/assets/images/estate_8x9_front_verified.jpg` |

### Three Starter & Repurpose Kits
| Kit ID | Canonical Name | Grid / Span | Piece Breakdown | Total Cassettes | Base Ex-Yard (JMD) |
| :--- | :--- | :--- | :--- | ---: | ---: |
| `fence-6bay` | **6-Bay Privacy Fence Kit** | `6 × 1` · `25.0 ft` | `6 × SO` | `6 pcs` | `J$146,130` |
| `deck-veranda` | **Veranda Deck Kit** | `4 × 2` · `16.7 × 8.3 ft` | `8 × FL + 4 × LV` | `12 pcs` | `J$334,040` |
| `studio-shell` | **Studio 4×3 Perimeter Wall Shell** | `4 × 3` · `16.7 × 12.5 ft` | `8 SO · 3 GL · 1 LV · 1 DR · 1 SV` | `14 pcs` | `J$476,120` |

---

## Execution Phases & Completion Status

| Phase | Scope | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Full Application Audit** | Audited frontend routes, components, Reality Studio, BOM engine, image library, backend API, SQLite/PostgreSQL schema, auth/cookies, and dependencies (`bun audit`) | `VERIFIED` | 7 concrete defects logged in `DEFECT_REGISTER.md`; 0 npm vulnerabilities across 309 packages |
| **Phase 2 — Single Source of Truth** | Created `/src/lib/modelRegistry.ts`; bound `projectDossiers.ts`, `PhasedGrowthComparator.tsx`, and `POST /api/orders` to canonical registry/validator | `VERIFIED` | `src/lib/modelRegistry.test.ts` passing; all 6 models & 3 kits verified in lockstep |
| **Phase 3 — Remediation & Hardening** | Added cookie-session CSRF guard (`DEF-01`), blocked `setup` role on customer login & wired customer-session order messaging (`DEF-02`), unified `POST /api/orders` config normalization & naming (`DEF-03`/`DEF-06`), purged 18 dead/superseded images (`DEF-05`) | `VERIFIED` | All 7 defects closed and verified in `DEFECT_REGISTER.md` |
| **Phase 4 — Automated QA & Security PoCs** | Expanded `modelRegistry.test.ts`, `mediaAssets.test.ts` (zero-orphan image gate), and `server/backend.test.ts` (CSRF PoC, order pricing/title, customer messaging isolation) | `VERIFIED` | `npm test`: **96 / 96 PASS** |
| **Phase 5 — Production Build & Live E2E** | Executed `vite build`, `tsc --noEmit`, live server restart, and multi-viewport Playwright E2E across desktop, tablet, and mobile | `VERIFIED` | 0 TS errors, 0 console errors, 0 failed requests, 0 broken images, 0 horizontal overflow |
| **Phase 6 — Persistent Governance & Release Sign-Off** | Authored all 7 repository execution documents and updated security walkthrough with PoC results | `VERIFIED` | All release gates passing in `RELEASE_ACCEPTANCE.md` |
