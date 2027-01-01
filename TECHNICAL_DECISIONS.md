# Technical Decisions Log — Modular Cassette Studio

## TD-01: Photographic Multi-Angle Reality Street View Over Procedural 3D Rendering
- **Context**: Procedural WebGL house rendering failed to match the photographic material fidelity (oiled cedar grain, galvanized zinc spangle, Kingston hillside lighting, and travertine plinth realism) required for commercial release.
- **Decision**: Replaced the primary house preview with a photographic multi-angle Street View explorer (`src/components/RealityStreetView.tsx`, `src/lib/streetViewTour.ts`) paired with 6 model-specific verified architectural/specimen photographs, interactive bay-pin customization, zoom/pan, and 18 BOM-generated orthographic SVG schematics (`public/assets/images/verified/*.svg`).
- **Trade-offs**: Higher visual realism and consistent fast rendering across mobile/desktop browsers; multi-angle coverage for secondary models uses curated architectural stations synchronized to exact bay counts.
- **Status**: `ACCEPTED & VERIFIED`

## TD-02: Single Authoritative Model & Kit Registry (`src/lib/modelRegistry.ts`)
- **Context**: Model names, grid dimensions, wall bay sequences, cassette breakdowns, and dossier metadata were originally repeated across multiple UI modules.
- **Decision**: Introduced `/src/lib/modelRegistry.ts` exposing frozen `AUTHORITATIVE_MODELS`, `AUTHORITATIVE_KITS`, and `CHASSIS_SPEC` computed live from `HOUSE_PRESETS` and `computeHouseMetrics()`, with unit-test lockstep validation in `src/lib/modelRegistry.test.ts`.
- **Trade-offs**: Eliminates silent copy/count drift between Reality Studio, Project Dossiers, Phased Growth Comparator, and Order Summaries.
- **Status**: `ACCEPTED & VERIFIED`

## TD-03: Cookie-Session CSRF Defense-in-Depth Compatible with Cross-Origin Iframes
- **Context**: The app runs inside HTTPS preview iframes, requiring `HttpOnly; Secure; SameSite=None; Partitioned` session cookies (`mcs_session`, `mcs_customer_session`). `SameSite=None` weakens browser-native CSRF blocking on simple cross-site form posts.
- **Decision**: Enforced server-side CSRF middleware on all mutating `/api/*` requests carrying a session cookie (without `Authorization: Bearer`): requests must supply either a non-empty custom header (`X-Requested-With`, sent automatically by `src/lib/apiClient.ts`) or a same-host `Origin` matching `X-Forwarded-Host`/`Host`.
- **Trade-offs**: Zero friction for legitimate browser sessions (including embedded iframes) and Bearer-authenticated tooling, while blocking cross-site cookie-forged mutations with HTTP `403`.
- **Status**: `ACCEPTED & VERIFIED`

## TD-04: Unified Server-Side House Config Normalization & Pricing Authority
- **Context**: `POST /api/orders` previously duplicated config normalization logic from `normalizeHouseConfigPayload()` and produced stale uppercase preset titles.
- **Decision**: Consolidated all house configuration sanitization and server-side JMD pricing recomputation through `normalizeHouseConfigPayload()` + `computeHouseMetrics()` for both `/api/orders` and `/api/projects`.
- **Trade-offs**: Single validation surface ensures client-supplied cassette counts or tampered JMD totals can never persist to the database.
- **Status**: `ACCEPTED & VERIFIED`

## TD-05: Strict Zero-Orphan Image Asset Policy
- **Context**: Iterative asset generation left 18 superseded/unreferenced image files across `src/assets/images/` and `public/assets/images/`, inflating `dist/` and risking accidental use of outdated bay-count imagery.
- **Decision**: Deleted all 18 unreferenced assets and added an automated filesystem scan inside `src/lib/mediaAssets.test.ts` that fails the build test suite if any image under `public/assets/images/` is unreferenced or if `src/assets/images/` reappears.
- **Trade-offs**: Guarantees every shipped image file in `dist/assets/images/` is actively wired and verified.
- **Status**: `ACCEPTED & VERIFIED`

## TD-06: Dual-Dialect SQL Persistence (SQLite Local / PostgreSQL Production)
- **Context**: Local development and testing require zero-config SQLite (`better-sqlite3`), while production deployments target managed PostgreSQL (`pg`).
- **Decision**: Maintained unified `SqlAdapter` (`server/db.ts`) using strictly parameterized `?` queries automatically translated to `$1..$n` for PostgreSQL, with DB-backed rate limiting (`rate_limits`), SHA-256 session token storage (`sessions`), audit logging (`audit_logs`), and checksum-verified JSON backup/restore.
- **Trade-offs**: Eliminates ORM drift while guaranteeing identical parameterized query safety across both SQL dialects.
- **Status**: `ACCEPTED & VERIFIED`
