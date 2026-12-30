# Modular Timber-Cassette Architecture & Mill Platform

Full-stack TypeScript web catalog, interactive 3D house configurator, client requisition tracker, and password-protected staff/factory administration suite built with React, Vite, Three.js, Express, and portable SQL (Managed PostgreSQL on Render.com + automatic local SQLite fallback).

All brand names, mill locations, order prefixes, currency settings, tax rates, regions, and cassette prices are stored in SQL and can be customized during **First-Run Setup** (interactive browser wizard or automated environment variables) and edited anytime in **Staff Console → Settings**.

---

## 1. Upload to GitHub

### Option A — Directly from AI Studio
1. Click the **GitHub** button in AI Studio to connect your GitHub account.
2. Create a new repository (public or private) and push the project to the `main` branch.

### Option B — Command Line (`git`)
```bash
git init -b main
git add .
git commit -m "Initial commit: modular cassette studio & factory platform"
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 2. Auto-Deploy on Render.com (Recommended Blueprint Method)

This repository includes a production-ready `render.yaml` Blueprint that links a **Node.js Web Service** and a **Managed PostgreSQL Database** with **auto-deploy enabled on every push to `main`**.

1. Sign in to [Render.com](https://render.com) and connect your GitHub account.
2. Click **New + → Blueprint**.
3. Select your GitHub repository. Render automatically reads `render.yaml`.
4. Give your Blueprint a name and click **Apply**.
   - Render creates the PostgreSQL database (`modular-cassette-postgres`), injects `DATABASE_URL` automatically, runs `npm install && npm run build`, starts `npm start`, and checks `/api/health`.
   - Future commits pushed to `main` on GitHub automatically rebuild and redeploy.

---

## 3. First-Run Configuration (Two Modes)

### Mode A — Interactive First-Run Setup Wizard (Default)
Leave `ADMIN_EMAIL` and `ADMIN_PASSCODE` blank during Render deployment:
1. Open your live Render URL.
2. Click **Run First-Time Setup →** in the top setup banner (or open **Staff**).
3. Enter your **Brand Name**, **Studio / Mill Name**, **Currency & Tax Rate**, **Cassette Unit Prices**, optional **Clean Yard** toggle, and create your primary **Administrator** email & password.
4. Your configuration is saved immediately to PostgreSQL, and you are signed into the Staff Administration Console.

### Mode B — Zero-Touch Automated Setup (Environment Variables)
In Render Dashboard → **Web Service → Environment**, set these optional variables before first boot (or edit `.env` locally):

| Variable | Example | Purpose |
| --- | --- | --- |
| `ADMIN_NAME` | `Alex Morgan` | Primary administrator display name |
| `ADMIN_EMAIL` | `admin@yourdomain.com` | Primary administrator login email |
| `ADMIN_PASSCODE` | *(8+ character secret)* | Automatically hashes & creates the admin account on boot |
| `BRAND_NAME` | `Timber Ridge Modular` | Storefront & header brand name |
| `STUDIO_NAME` | `Ridge Timber Works` | Architectural studio & monograph imprint |
| `MILL_NAME` | `Main Fabrication Mill 01` | Factory floor & dispatch label |
| `LOCATION_LABEL` | `Hillside District` | Region / site subtitle |
| `CURRENCY_SYMBOL` | `$` | Currency symbol (`$`, `J$`, `€`, `£`, etc.) |
| `CURRENCY_CODE` | `USD` | 3-letter ISO currency code |
| `TAX_LABEL` | `Sales Tax` | Tax line label in BOM & checkout |
| `TAX_RATE_PCT` | `10` | Tax percentage when enabled |
| `ORDER_PREFIX` | `TR` | Requisition reference prefix (e.g. `TR-8842`) |
| `SEED_SAMPLE_DATA` | `false` | Set to `false` to skip sample demo orders on a fresh database |

---

## 4. Ongoing Management & Local Development

- **Edit Branding & Pricing Anytime**: Sign in to **Staff → Settings** as an Administrator to update copy, currency, tax rate, delivery regions, and individual cassette/edition prices live without redeploying.
- **Run Locally**:
  ```bash
  npm install
  npm run dev
  ```
  Locally, when `DATABASE_URL` is unset, data persists to `./data/jackshill.sqlite`. Delete `./data/jackshill.sqlite` to re-test the fresh first-run setup flow.
- **Run Unit Tests**:
  ```bash
  npx tsx --test src/lib/cassetteMath.test.ts server/backend.test.ts
  ```
