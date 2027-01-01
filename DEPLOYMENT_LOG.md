# DEPLOYMENT & RUNTIME VERIFICATION LOG

## 1. Runtime & Build Environment

- **Runtime Entry:** Express 4 (`server.ts`) serving both `/api/*` routes and Vite frontend assets on port `3000`.
- **Database Support:** Automatic dual-dialect SQL adapter (`server/db.ts`) supporting SQLite 3 (`better-sqlite3`) locally and PostgreSQL 16 (`pg`, with configurable `DATABASE_SSL`) in production.
- **Newly Provisioned SQL Tables (Idempotent `CREATE TABLE IF NOT EXISTS`):**
  - `quotations`
  - `reservations`
  - `mill_qc_records`
- **Production Build Verification:**
  - `npm run build` succeeded cleanly (`dist/assets/index-BBIyRPAX.js`: `278,320 bytes`).
  - `npm run lint` (`tsc --noEmit`) passed with `0` errors.
  - `npm run env:check` passed (`render.yaml` Blueprint 21/21 setup keys synced with `.env.example`).
  - `npx tsx scripts/ci-verify-postgres.ts` passed (including schema checks on `quotations`, `reservations`, and `mill_qc_records`).
  - `npm audit --json` passed with `0` vulnerabilities across 313 packages.

## 2. Live Server Restart & Post-Restart Verification

- **Server Restart:** Executed `restart_dev_server` cleanly after build completion.
- **Live Liveness Probe (`GET /api/health`):** `200 OK`, SQL adapter connected, zero startup errors.
- **Post-Restart Multi-Device E2E (`npm run test:e2e`):** Exited `0` across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) with `0` console errors, `0` failed requests, `0` broken images, and `0px` horizontal overflow; visual screenshot checks confirmed clean Desktop and Mobile HUD layouts.

## 3. Security & Operational Controls Verified in Production Path

1. **Authoritative Server-Side Pricing & Transactional Notifications:** Orders, formal quotations (`POST /api/quotations`), and slot reservations (`POST /api/reservations`) recompute cassette counts, customization pricing, and JMD totals strictly on the server from validated `ConfigState` payloads, and queue customer + staff transactional confirmations via `sendTransactionalEmail`.
2. **Session, CSRF, Rate-Limiting & Anti-Enumeration Protection:** `HttpOnly` cookie sessions with zero browser token storage, same-origin / `X-Requested-With` CSRF enforcement (including `POST /api/quotations`), DB-backed rate limits across all public commercial/lookup/QC/elevation routes, and anti-enumeration email verification on order lookup, quotation lookup, and QC record retrieval.
3. **SSRF-Safe Terrain Lookup:** `GET /api/site/elevation` enforces strict Jamaica geographic coordinate bounds (`17.65–18.60°N`, `78.45–76.10°W`) and only contacts the hardcoded public Open-Elevation SRTM endpoint with a strict timeout.
4. **Transactional Capacity, Full-Schema Backups & Strict Staff Validation:** Production slot reservations execute under advisory/transactional locking to prevent overbooking or duplicate window claims, staff commercial/QC endpoints enforce allow-listed status validation with zero silent coercion, `schemaVersion: 2` SHA-256 backups cover all 10 business tables (with `v1` compatibility), and all mutations write to the immutable SQL `audit_logs` table.

