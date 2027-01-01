# AUTOMATED & LIVE E2E TEST RESULTS

**Verification Run Date:** 2027-01-01
**Node Runtime:** `v22.24.0`
**Database Backends:** SQLite 3 (local/test) & PostgreSQL 16 (production schema parity verified)

---

## 1. Static Analysis, Build & Bundle Budget

| Check | Command | Outcome | Details |
| --- | --- | --- | --- |
| TypeScript Strict Check | `npm run lint` (`tsc --noEmit`) | **PASS** | `0` errors across frontend, shared engines, and Express backend |
| Production Bundle Build | `npm run build` (`vite build`) | **PASS** | Clean build with lazy-loaded workspaces |
| Main Entry Chunk Size | `stat dist/assets/index-*.js` | **PASS** | `278,320 bytes` (Budget `< 665,600 bytes`) |
| Environment & Render Blueprint Check | `npm run env:check` | **PASS** | 28 `.env.example` vars verified; `render.yaml` 21/21 setup keys synced |
| Database Schema Bootstrap Check | `npx tsx scripts/ci-verify-postgres.ts` | **PASS** | Verified SQL connectivity, `/api/health`, and `quotations`, `reservations`, `mill_qc_records` tables |
| Dependency Security Audit | `npm audit --json` | **PASS** | `0` vulnerabilities across 313 installed dependencies |

---

## 2. Unit & SQL Backend Integration Test Suite (`npm test`)

**Result:** **`103 passed, 0 failed, 0 skipped`** (`duration ~4.6s`)

| Test File | Coverage Area | Status |
| --- | --- | --- |
| `src/lib/cassetteMath.test.ts` | 50-inch bay math, BOM totals, interior partitions, standalone/linear models | **PASS** |
| `src/lib/modelRegistry.test.ts` | 1:1 lockstep across all 6 canonical models, starter kits & project dossiers | **PASS** |
| `src/lib/mediaAssets.test.ts` | Asset existence on disk, caption accuracy, zero orphaned images | **PASS** |
| `src/lib/streetViewTour.test.ts` | Multi-angle photographic tours across all 6 models, zero missing files | **PASS** |
| `src/lib/expansionEngines.test.ts` | Customization gating & URL round-trip, 100% milestone reconciliation & financing math, hillside site-fit rotation/conflict math, real 3-page `%PDF-` byte output | **PASS** |
| `src/lib/structuralEngineering.test.ts` | ASCE 7-22 wind/seismic/uplift calculations & PE calc sheet | **PASS** |
| `src/lib/panoramaMath.test.ts` & `orbitEngine.test.ts` & `renderPipeline.test.ts` | Orbit/panorama math, homography, WebGPU fallback, progressive queue | **PASS** |
| `server/backend.test.ts` | Auth/RBAC, CSRF `403` origin guard (`POST /api/projects` & `POST /api/quotations`), HttpOnly sessions, anti-tamper pricing, SQL transactions, DB-backed HTTP `429` rate limiting, `schemaVersion: 2` SHA-256 commercial backup/restore, Formal Quotations (`QT-...`) + transactional email outbox, Slot Reservations (`RES-...`) + `409` duplicate guard + capacity release, strict staff status validation & non-coerced QC Holds, Jamaica-bounded SRTM elevation lookup | **PASS** |

---

## 3. Live Multi-Device Playwright E2E Verification (`npm run test:e2e`)

Executed against the live restarted server (`http://localhost:3000`):

- **Health Check (`GET /api/health`):** `200 OK`, `dbConnected: true`
- **Desktop (`1440×900`):**
  - `/` Overview: Side-by-Side Model Comparator visible, `Payment & Financing` tab visible, `0px` overflow, `0` broken images.
  - `/dashboard`: Customer registration, SQL project save, reload persistence via `HttpOnly` cookie, `0` `sessionStorage` keys, `0` `localStorage` token leaks.
  - `/studio`: Street View Explore & Build bay swap verified; all 6 canonical models individually verified (`distinctModelImgCount = 6`, unlocked rotation, `0` filler slides); **Blueprints CAD** (`interactive-cad-viewer`, `cad-tab-floorplan`) verified; **Hillside Site-Fit Checker** (`hillside-site-fit-checker`) verified; **Finish Customization** (`finish-ext-shou-sugi-ban`) live price update verified; **Financing Estimator** (`payment-financing-estimator`, JMD/USD toggle) verified; **Formal Quotation (`QT-...`)** live SQL submission + `quotation-download-pdf-btn` confirmed; **Production Slot Reservation** live availability (`4` upcoming monthly windows) verified.
  - `/cassettes`, `/journal`, `/track`, `/staff`, `/brief` fallback: All `0px` overflow, `0` broken images, `0` forbidden content hits.
- **Tablet (`768×1024`):** `/`, `/studio`, `/cassettes`, `/dashboard` — `0px` overflow, `0` broken images.
- **Mobile (`390×844`):** `/`, `/studio`, `/cassettes`, `/dashboard` — `0px` overflow, `0` broken images, and screenshot-verified non-colliding single-row Street View HUD.
- **Global Errors:** `consoleErrors: []`, `failedRequests: []`, `a11yIssues: []`, `forbiddenContentHits: []`.

