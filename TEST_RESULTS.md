# Test Results Record — Modular Cassette Studio

## Summary of Latest Verified Execution (2027-01-01)

| Test Suite | Command / Tool | Scope Covered | Result | Exact Metrics |
| :--- | :--- | :--- | :--- | :--- |
| **Unit, Domain, Asset & Backend API Suite** | `npm test` (`tsx --test src/lib/*.test.ts server/backend.test.ts`) | Cassette BOM math, structural ASCE 7-22 engineering, architectural analytics, single authoritative model registry, zero-orphan image hygiene, orbit/Street View math, SQL schema, auth/cookies, IDOR isolation, CSRF PoC, order anti-tamper pricing, backup checksum restore | `PASS` | **96 / 96 passed** (`0` failed, `0` skipped, `3.60 s`) |
| **TypeScript Static Type Check** | `npm run lint` (`tsc --noEmit`) | Strict full-stack TypeScript compilation across `src/`, `server/`, `server.ts`, `scripts/` | `PASS` | **0 errors** |
| **Production Bundle Build** | `npm run build` (`vite build`) | Production Rollup/Vite bundling, Tailwind CSS 4 compilation, code-splitting, asset copy | `PASS` | **Built cleanly** (`dist/` total `118 MB`, `public/assets/images/` `22 MB`) |
| **Playwright Multi-Viewport Live E2E** | `npm run test:e2e` (`node scripts/e2e-verify.mjs`) | Live `http://localhost:3000` across Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`) covering `/`, `/dashboard`, `/studio`, `/cassettes`, `/staff` | `PASS` | **0 console errors**, **0 failed requests**, **0 broken images**, **0 missing alts**, **0 a11y issues**, **0 px horizontal overflow** |
| **Dependency Vulnerability Audit** | `bun audit` | Full dependency graph (`bun.lock`) | `PASS` | **0 vulnerabilities across 309 packages** |
| **Live Health Endpoint Check** | `curl -s http://localhost:3000/api/health` | Runtime server availability and live SQL database ping | `PASS` | `{"ok":true,"status":"ready","dbConnected":true,"dialect":"sqlite","dbPingMs":1}` |

---

## Verified Model-by-Model Live Browser Results (`e2e-verify.mjs` on `/studio`)

| Preset ID | Expected Name | Live Pill Rendered | Distinct Stage Image Loaded (`naturalWidth > 0`) | Rotation Enabled | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `one-piece` | `Module 1×0` | `Module 1×0 · 1 pc` | `/assets/images/cassette_solid_50x98_1798588423955.jpg` | `true` | `PASS` |
| `front` | `Veranda 5×0` | `Veranda 5×0 · 15 pcs` | `/assets/images/preset_front_5bay_true_1798761356604.jpg` | `true` | `PASS` |
| `mini` | `Studio 4×3` | `Studio 4×3 · 36 pcs` | `/assets/images/mini_4x3_fixed_1798809428163.jpg` | `true` (rotated `mini-front` → `mini-carry`) | `PASS` |
| `hall` | `Pavilion 6×4` | `Pavilion 6×4 · 58 pcs` | `/assets/images/pavilion_6x4_front_verified.jpg` | `true` | `PASS` |
| `base` | `Residence 9×6` | `Residence 9×6 · 96 pcs` | `/assets/images/compound_base_front_solid_dr_1798763374037.jpg` | `true` | `PASS` |
| `square-40` | `Estate 8×9` | `Estate 8×9 · 108 pcs` | `/assets/images/estate_8x9_front_verified.jpg` | `true` | `PASS` |

---

## Interactive & Security Verification Highlights
- **Live Facade Customization**: Clicked Bay 1 in Reality Studio — swapped cleanly from `1·SO` to `1·GL` with live BOM update (`builderBaySwapped: true`).
- **HttpOnly Cookie Session Reload**: Registered customer via `/dashboard`, reloaded full page, confirmed session persisted (`cookieSessionPersistedAfterReload: true`) with empty `sessionStorageKeys: []` and `localStorageTokenHits: []`.
- **Cross-Site Request Protection (CSRF PoC)**: Forged cross-site cookie `POST /api/projects` (`Origin: https://evil-attacker.example`, no `X-Requested-With`) blocked with HTTP `403`; same-origin and `X-Requested-With: fetch` requests succeeded with HTTP `201`.
- **Cross-User Isolation (IDOR PoC)**: Customer B attempting `GET`/`PUT`/`DELETE` on Customer A's project received HTTP `404`; Customer B attempting to message Customer A's order received HTTP `403`.
- **Server-Side Pricing & Authoritative Naming PoC**: Tampered `base` house requisition (`cassetteCount: 1, totalJmd: 100`) was overridden server-side to `96` cassettes, `J$2,125,003`, and persisted summary `Residence 9×6 · 9×6 Bays (50×90 Locked)`.
- **Backup Integrity PoC**: Tampered SHA-256 checksum rejected with HTTP `400`; valid backup restored deleted project atomically with HTTP `200`.
