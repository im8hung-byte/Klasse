# Release Acceptance Sign-Off — Modular Cassette Studio

**Release Date**: 2027-01-01  
**Overall Release Determination**: **APPROVED FOR PRODUCTION**

---

## Mandatory Production Release Gates

| Gate | Criterion | Evidence | Status |
| :--- | :--- | :--- | :--- |
| **Gate 1 — Model & Spec Accuracy** | All 6 canonical models and 3 kits governed by a single authoritative registry (`src/lib/modelRegistry.ts`) with exact names, dimensions, bay counts, sequences, and pricing | `src/lib/modelRegistry.test.ts` PASS + Playwright live verification of all 6 model pills | `VERIFIED` |
| **Gate 2 — Visual & Asset Integrity** | Every model displays its exact corresponding verified photograph and 3 BOM-derived orthographic SVG schematics; zero broken images; zero dead/orphaned image files | `src/lib/mediaAssets.test.ts` PASS (0 orphans, 6 distinct model photos, 18 valid SVGs) + Playwright `brokenImgs: []` across all routes | `VERIFIED` |
| **Gate 3 — Interactive Reality Studio** | Multi-angle Street View explorer rotates smoothly, swaps individual facade bays live, recomputes BOM & pricing accurately, and exports CAD DXF / PDF proposals | `streetViewTour.test.ts`, `realityOrbitMath.test.ts`, Playwright live bay swap (`1·SO` → `1·GL`) and rotation (`mini-front` → `mini-carry`) | `VERIFIED` |
| **Gate 4 — Security Hardening** | HttpOnly cookie sessions (zero browser token storage), CSRF guard on cookie-authenticated mutations, strict role separation, per-user IDOR isolation, parameterized SQL, anti-tamper server pricing, SHA-256 backup verification, 0 dependency vulnerabilities | `server/backend.test.ts` PoCs PASS; `bun audit` 0 vulnerabilities across 309 packages; security review recorded in `walkthrough.md` | `VERIFIED` |
| **Gate 5 — Automated Test & Type Safety** | 100% pass rate on unit, domain, asset, and backend integration tests + zero TypeScript compiler errors | `npm test`: **96 / 96 PASS**; `tsc --noEmit`: **0 errors** | `VERIFIED` |
| **Gate 6 — Multi-Device & Accessibility** | Clean layout with 0 px horizontal overflow, 0 console errors, 0 failed requests, 0 missing alt attributes, and 0 accessibility violations across Desktop, Tablet, and Mobile | `npm run test:e2e` PASS across `1440×900`, `768×1024`, and `390×844` | `VERIFIED` |
| **Gate 7 — Live Runtime & Data Preservation** | Production bundle compiled, server restarted cleanly, `/api/health` returning `ok: true` with `dbConnected: true`, existing customer data preserved | `compile_applet` PASS, `restart_dev_server` PASS, `/api/health` `200 OK` (`dbPingMs: 1`) | `VERIFIED` |

---

## Known Non-Blocking Observations
- Workspace `/app/applet` does not contain a local `.git` repository; release state is tracked via the verified workspace snapshot and the 7 persistent governance documents.
- `StaffAuthGate` renders its sign-in card inside a standalone container (`hasMain: false` on `/staff` before login) while all customer-facing routes (`/`, `/studio`, `/cassettes`, `/dashboard`) include `<main>` and `<h1>` landmarks with `a11yIssues: []`.
- Transactional emails queue into the SQL `email_outbox` table when `RESEND_API_KEY` is not configured in the environment; setting `RESEND_API_KEY` activates live SMTP/API delivery automatically without code changes.
