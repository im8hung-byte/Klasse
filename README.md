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

## 3. First-Run Setup — One-Time Setup Login (Automated on First Login)

### Mode A — One-Time Setup Login & Automated Variable Wizard (Recommended Default)
When deployed to Render (or run locally) with a fresh database and `ADMIN_EMAIL` / `ADMIN_PASSCODE` unset, the server automatically creates a **Single-Use Setup Login**:

1. **Retrieve your One-Time Setup Credentials**:
   - **On Render.com**: Open your Render Dashboard → Web Service → **Logs** and look for the `[FIRST-RUN ONE-TIME SETUP LOGIN]` block showing the setup email (`setup@initial.local`) and generated 12-character one-time passcode (`XXXX-XXXX-XXXX`).
   - **Or Pre-Set Your Own One-Time Code**: Set `SETUP_EMAIL` and `SETUP_PASSCODE` in Render → **Environment** before deploying.
   - **Locally (Development)**: The one-time credential is also surfaced inside the First-Run Setup login screen with a one-click **Auto-Fill** helper (automatically disabled in production).
2. **Sign In Once**: Open your live site, click **First-Run Setup** (or **Staff**), and sign in with the one-time setup email & passcode.
3. **Complete the Automated Variable Setup Wizard** (launches immediately on first login):
   - **Step 1 — Brand & Site Identity**: Set Brand Name, Studio Name, Mill Name, Location, Edition Label, Contact Email, Order Reference Prefix, and Hero Headline.
   - **Step 2 — Currency, Tax, Regions & Unit Pricing**: Configure Currency Symbol/Code, Tax Label & Rate, Delivery Regions, all 8 Cassette Unit Rates, and all 4 Reference Edition Rates.
   - **Step 3 — Create Permanent Administrator**: Create your permanent Admin email & password (min 8 chars) and optionally clear sample yard data.
4. **Automatic Permanent Burn**: Submitting Step 3 writes all variables to PostgreSQL, creates your permanent Administrator account, signs you directly into the Staff Operations Console, and **permanently revokes the one-time setup login** so it can never be reused.

### Mode B — Zero-Touch Headless Provisioning (Environment Variables)
Alternatively, set `ADMIN_EMAIL` and `ADMIN_PASSCODE` (plus any brand/pricing variables) in Render Dashboard → **Web Service → Environment** before first boot to bypass the wizard completely:

| Variable | Example | Purpose |
| --- | --- | --- |
| `SETUP_EMAIL` | `setup@initial.local` | Optional custom email for the one-time setup login |
| `SETUP_PASSCODE` | *(custom one-time secret)* | Optional custom one-time passcode (auto-generated if blank) |
| `ADMIN_NAME` | `Alex Morgan` | Primary administrator display name (headless mode) |
| `ADMIN_EMAIL` | `admin@yourdomain.com` | Primary administrator login email (headless mode) |
| `ADMIN_PASSCODE` | *(8+ character secret)* | Automatically creates permanent admin on boot (headless mode) |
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
- **Run All Tests** (runs `tsx --test src/lib/*.test.ts server/backend.test.ts`):
  ```bash
  npm test
  ```
