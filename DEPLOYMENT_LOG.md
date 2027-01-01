# Deployment Log — Modular Cassette Studio

## Release Entry: 2027-01-01 (Production Readiness Build)

- **Target Runtime**: Node.js + Express (`tsx server.ts`) serving Vite-compiled SPA (`dist/`) on Port `3000`
- **Build Command**: `npm run build` (`vite build`) — **SUCCEEDED**
- **Type Check Command**: `npm run lint` (`tsc --noEmit`) — **SUCCEEDED (0 errors)**
- **Start Script**: `NODE_ENV=production tsx server.ts` (`package.json`)
- **Workspace Version**: Verified workspace snapshot `/app/applet` (no `.git` repository initialized in workspace)
- **Environment URLs**:
  - Local Preview Runtime: `http://localhost:3000`
  - Dev App URL: `https://ais-dev-g5dgtzxvbmshtvxod3aefy-121607330570.us-east1.run.app`
  - Shared App URL: `https://ais-pre-g5dgtzxvbmshtvxod3aefy-121607330570.us-east1.run.app`

---

## Compiled Build Artifacts (`dist/assets/`)
- **Total `dist/` Size**: `118 MB` (includes verified image assets + `aistudio` static folder)
- **Active `public/assets/images/` Size**: `22 MB` (reduced after removing 18 dead/superseded image files)
- **Key Split Chunks**:
  - `index-ypa06HiV.js` (`232 KB`) + `index-BNShv5aG.css` (`101 KB`)
  - `HouseBuilderWorkspace-tdmjVOUM.js` (`273 KB`)
  - `FactoryWorkspace-K0FWZ193.js` (`203 KB`)
  - `BooksAndFounderWorkspace-BasQui7Z.js` (`66 KB`)
  - `ArchitectGuideWorkspace-Bws2oFUC.js` (`56 KB`)
  - `CustomerDashboardWorkspace-MjWzUv6V.js` (`38 KB`)
  - `CatalogueIndexWorkspace-O4zVcRH-.js` (`35 KB`)
  - `vendor-react-Cnp0n5Ly.js` (`534 KB`)

---

## Post-Restart Live Verification
- **Dev Server Restart**: Executed via platform `restart_dev_server` — **SUCCEEDED**
- **Live `/api/health` Response**:
  ```json
  {
    "ok": true,
    "status": "ready",
    "dbConnected": true,
    "dialect": "sqlite",
    "dbPingMs": 1,
    "uptimeSec": 36,
    "memoryMb": 408,
    "timestamp": "2027-01-01T14:03:34.424Z"
  }
  ```
- **Live Route & Viewport Smoke Verification (`scripts/e2e-verify.mjs`)**:
  - Desktop (`1440×900`): `/`, `/dashboard`, `/studio`, `/cassettes`, `/staff` — **ALL PASS**
  - Tablet (`768×1024`): `/`, `/studio`, `/cassettes`, `/dashboard` — **ALL PASS**
  - Mobile (`390×844`): `/`, `/studio`, `/cassettes`, `/dashboard` — **ALL PASS**
  - Runtime Console Errors: `0`
  - Failed Network Requests: `0`
  - Broken Images: `0`
- **Database Preservation**: Zero destructive migrations executed; all existing customer tables (`users`, `sessions`, `customer_projects`, `orders`, `factory_batches`, `inventory_items`, `messages`, `materials`, `audit_logs`, `factory_settings`) preserved intact.
- **Rollback Plan**: Restore prior database state via `POST /api/admin/restore` using a SHA-256 verified JSON snapshot exported from `GET /api/admin/backup` (which executes atomically inside a SQL transaction while preserving operator `users`/`sessions`).
