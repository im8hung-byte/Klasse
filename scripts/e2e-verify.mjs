import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE_PATH,
    'playwright',
    '/usr/local/share/bun-global/node_modules/playwright/package.json',
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      if (candidate.endsWith('package.json')) {
        const req = createRequire(candidate);
        return req('playwright');
      }
      const req = createRequire(import.meta.url);
      return req(candidate);
    } catch {
      // try next candidate
    }
  }
  throw new Error('Playwright package not found. Install playwright or set PLAYWRIGHT_MODULE_PATH.');
}

const { chromium } = loadPlaywright();
const BASE_URL = (process.env.E2E_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

const results = {
  baseUrl: BASE_URL,
  health: null,
  desktop: {},
  tablet: {},
  mobile: {},
  a11yIssues: [],
  forbiddenContentHits: [],
  consoleErrors: [],
  failedRequests: [],
};

const FORBIDDEN_DOM_PATTERNS = [
  '10 Website Examples',
  'Formal Return of Website Delivery',
  'Quality Remediation & Strict Cassette Fidelity Directive',
  'Interactive QA Sign-Off Gates',
  'Website Remediation Brief',
  'QA Rejection Criteria',
  'Master Prompt Template Studio',
  'Master Visualization Prompt Template',
  'Structural Constraint Audit',
  '10-Picture Architect Guide',
  'Design Brief',
];

function attachListeners(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (/WebSocket|hmr/i.test(txt)) return;
      results.consoleErrors.push({ label, text: txt });
    }
  });
  page.on('response', (res) => {
    const status = res.status();
    const url = res.url();
    if (status === 401 && (url.includes('/api/customer/me') || url.includes('/api/auth/me'))) return;
    if (status >= 400) {
      results.failedRequests.push({ label, status, url });
    }
  });
}

async function inspectPage(page, routeLabel) {
  await page.waitForTimeout(450);
  const audit = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
      const rect = img.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    const brokenImgs = imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute('src'));
    const missingAltImgs = imgs
      .filter((img) => !img.getAttribute('alt') && img.getAttribute('aria-hidden') !== 'true')
      .map((img) => img.getAttribute('src'));
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const hasMain = Boolean(document.querySelector('main'));
    const h1Count = document.querySelectorAll('h1').length;
    const title = document.title;
    const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
    return {
      visibleImgCount: imgs.length,
      brokenImgs,
      missingAltImgs,
      overflowPx,
      hasMain,
      h1Count,
      title,
      metaDesc,
    };
  });

  const forbiddenHits = await page.evaluate((patterns) => {
    const bodyText = (document.body?.innerText || '').toLowerCase();
    return patterns.filter((p) => bodyText.includes(p.toLowerCase()));
  }, FORBIDDEN_DOM_PATTERNS);

  if (forbiddenHits.length > 0) {
    results.forbiddenContentHits.push({ routeLabel, forbiddenHits });
  }
  if (audit.missingAltImgs.length > 0) {
    results.a11yIssues.push({ routeLabel, issue: 'missing-alt', count: audit.missingAltImgs.length });
  }
  if (!audit.hasMain && routeLabel !== 'desktop:/staff') {
    results.a11yIssues.push({ routeLabel, issue: 'missing-main-landmark' });
  }
  return { ...audit, forbiddenHits };
}

const t0Health = Date.now();
const healthRes = await fetch(`${BASE_URL}/api/health`);
const healthJson = await healthRes.json();
results.health = {
  status: healthRes.status,
  requestId: healthRes.headers.get('x-request-id'),
  latencyMs: Date.now() - t0Health,
  body: healthJson,
};

const browser = await chromium.launch({ headless: true });

try {
  // === 1. DESKTOP (1440x900) ===
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktopCtx.newPage();
  attachListeners(page, 'desktop');

  const t0Home = Date.now();
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  const homeLoadMs = Date.now() - t0Home;
  await page.waitForSelector('[data-testid="comparator-tab-side-by-side"]', { timeout: 10000 });
  await page.click('[data-testid="comparator-tab-side-by-side"]');
  await page.waitForSelector('[data-testid="model-comparator-grid"]', { timeout: 8000 });
  const comparatorGridVisible = await page.locator('[data-testid="model-comparator-grid"]').isVisible();
  await page.click('[data-testid="comparator-tab-financing"]');
  await page.waitForSelector('[data-testid="payment-financing-estimator"]', { timeout: 8000 });
  const homeFinancingVisible = await page.locator('[data-testid="payment-financing-estimator"]').isVisible();
  results.desktop.home = {
    loadMs: homeLoadMs,
    comparatorGridVisible,
    homeFinancingVisible,
    ...(await inspectPage(page, 'desktop:/')),
  };

  // Clean URL navigation to /dashboard -> register -> save project -> reload -> verify HttpOnly persistence
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="customer-dashboard-workspace"]', { timeout: 10000 });

  const testEmail = `e2e.${Date.now()}@modularstudio.example`;
  await page.click('[data-testid="customer-tab-register"]');
  await page.fill('[data-testid="customer-fullname-input"]', 'Devon Clarke');
  await page.fill('[data-testid="customer-email-input"]', testEmail);
  await page.fill('[data-testid="customer-password-input"]', 'RidgeTimber2027!');
  await page.click('[data-testid="customer-auth-submit"]');
  await page.waitForSelector('[data-testid="customer-profile-email"]', { timeout: 10000 });

  const storageAudit = await page.evaluate(() => ({
    sessionStorageKeys: Object.keys(window.sessionStorage),
    localStorageTokenHits: Object.keys(window.localStorage).filter((k) =>
      /token|session|auth|jwt|bearer/i.test(k),
    ),
  }));

  await page.fill('[data-testid="dashboard-project-name-input"]', 'Ridge Villa Clean-URL E2E');
  await page.click('[data-testid="dashboard-save-project-btn"]');
  await page.waitForSelector('[data-testid="saved-projects-grid"]', { timeout: 10000 });

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="customer-profile-email"]', { timeout: 10000 });
  const persistedEmail = (await page.textContent('[data-testid="customer-profile-email"]'))?.trim();
  const dashAudit = await inspectPage(page, 'desktop:/dashboard');
  results.desktop.dashboard = {
    pathname: new URL(page.url()).pathname,
    cookieSessionPersistedAfterReload: persistedEmail === testEmail,
    storageAudit,
    ...dashAudit,
  };

  // Clean URL /studio -> verify clean Explore & Build modes + unlocked rotation across all 6 models
  await page.goto(`${BASE_URL}/studio`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="reality-360-viewport"]', { timeout: 10000 });
  const shotsDir = process.env.E2E_SHOTS_DIR;
  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shotsDir, 'studio_explore.png'), fullPage: false });
  }

  const nonProductBadgeCount = await page.locator(
    '[data-testid="streetview-asset-classification"], [data-testid="mini-rotation-locked-badge"], [data-testid="streetview-geometry-disclosure"], [data-testid="pe-preliminary-disclaimer"]',
  ).count();

  // Verify Build mode interactive house configurator directly on photorealistic stage
  await page.click('[data-testid="mode-build"]');
  await page.waitForSelector('[data-testid="reality-builder-bar"]', { timeout: 8000 });
  const bay0Before = (await page.textContent('[data-testid="builder-bay-front-0"]'))?.trim();
  await page.click('[data-testid="builder-brush-GL"]');
  await page.click('[data-testid="builder-bay-front-0"]');
  await page.waitForTimeout(250);
  const bay0After = (await page.textContent('[data-testid="builder-bay-front-0"]'))?.trim();
  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, 'studio_build.png'), fullPage: false });
  }
  await page.click('[data-testid="mode-explore"]');

  // Verify ALL 6 models individually: exact official name, loaded photo, distinct image src, unlocked rotation, zero filler slides
  const FORBIDDEN_FILLER_FRAGMENTS = [
    'guide_hillside_two_person_carry',
    'mill_cassette_craft',
    'fence_6bay_flush',
    'dossier_deck_veranda_kit',
  ];
  const expectedModels = [
    { id: 'one-piece', name: 'Module 1×0', rotateSteps: 2 },
    { id: 'front', name: 'Veranda 5×0', rotateSteps: 4 },
    { id: 'mini', name: 'Studio 4×3', rotateSteps: 5 },
    { id: 'hall', name: 'Pavilion 6×4', rotateSteps: 6 },
    { id: 'base', name: 'Residence 9×6', rotateSteps: 4 },
    { id: 'square-40', name: 'Estate 8×9', rotateSteps: 5 },
  ];
  const verifiedModels = {};
  const rotationFillerViolations = [];

  for (const model of expectedModels) {
    await page.click(`[data-testid="size-pill-${model.id}"]`);
    await page.waitForTimeout(350);
    const pillText = (await page.textContent(`[data-testid="size-pill-${model.id}"]`))?.trim() || '';
    const rotAllowed = await page.getAttribute('[data-testid="reality-360-viewport"]', 'data-rotation-allowed');
    const activeImgLocator = page.locator('[data-testid="reality-360-viewport"] img[aria-hidden="false"]').first();
    const stageImgSrc = (await activeImgLocator.getAttribute('src')) || '';
    const stageImgOk = await activeImgLocator.evaluate((img) => img.complete && img.naturalWidth > 0);

    let allRotatedImgsOk = stageImgOk;
    const rotatedSrcs = [stageImgSrc];
    for (let step = 0; step < model.rotateSteps; step += 1) {
      await page.click('[data-testid="streetview-next-angle"]');
      await page.waitForTimeout(250);
      const nextSrc = (await activeImgLocator.getAttribute('src')) || '';
      const nextOk = await activeImgLocator.evaluate((img) => img.complete && img.naturalWidth > 0);
      if (!nextOk) allRotatedImgsOk = false;
      rotatedSrcs.push(nextSrc);
      for (const banned of FORBIDDEN_FILLER_FRAGMENTS) {
        if (nextSrc.includes(banned)) {
          rotationFillerViolations.push({ modelId: model.id, step, nextSrc });
        }
      }
    }

    verifiedModels[model.id] = {
      expectedName: model.name,
      pillText,
      nameMatches: pillText.includes(model.name),
      rotationAllowed: rotAllowed === 'true',
      stageImgSrc,
      stageImgOk: allRotatedImgsOk,
      distinctRotatedViews: new Set(rotatedSrcs.filter(Boolean)).size,
      rotatedSrcs,
    };
  }

  // Verify Studio 4×3 (mini) rotation is fully unlocked and rotates cleanly
  await page.click('[data-testid="size-pill-mini"]');
  await page.waitForTimeout(450);
  const miniRotationAllowed = await page.getAttribute('[data-testid="reality-360-viewport"]', 'data-rotation-allowed');
  const miniStationBefore = await page.getAttribute('[data-testid="reality-360-viewport"]', 'data-station-id');
  await page.click('[data-testid="streetview-next-angle"]');
  await page.waitForTimeout(350);
  const miniStationAfter = await page.getAttribute('[data-testid="reality-360-viewport"]', 'data-station-id');

  await page.click('[data-testid="size-pill-base"]');
  await page.waitForTimeout(350);
  await page.click('[data-testid="toggle-pe-calcs"]');
  await page.waitForSelector('[data-testid="structural-pe-panel"]', { timeout: 8000 });
  const peDisclaimerCount = await page.locator('[data-testid="pe-preliminary-disclaimer"]').count();

  // Verify Interactive CAD Blueprints, Site-Fit Checker, Finishes Pricing, Financing Estimator & Commercial Drawer
  await page.click('[data-testid="tab-blueprints"]');
  await page.waitForSelector('[data-testid="interactive-cad-viewer"]', { timeout: 8000 });
  await page.click('[data-testid="cad-tab-floorplan"]');
  const cadViewerVisible = await page.locator('[data-testid="interactive-cad-viewer"]').isVisible();

  await page.click('[data-testid="tab-site"]');
  await page.waitForSelector('[data-testid="hillside-site-fit-checker"]', { timeout: 8000 });
  const siteCheckerVisible = await page.locator('[data-testid="hillside-site-fit-checker"]').isVisible();

  await page.click('[data-testid="tab-streetview"]');
  await page.click('[data-testid="inspector-tab-finishes"]');
  await page.waitForSelector('[data-testid="inspector-finishes-panel"]', { timeout: 8000 });
  const totalBeforeFinish = (await page.textContent('[data-testid="builder-total-jmd"]'))?.trim();
  await page.click('[data-testid="finish-ext-shou-sugi-ban"]');
  await page.waitForTimeout(250);
  const totalAfterFinish = (await page.textContent('[data-testid="builder-total-jmd"]'))?.trim();
  // Reset back to oiled cedar for clean canonical baseline
  await page.click('[data-testid="finish-ext-oiled-cedar"]');
  await page.waitForTimeout(200);

  await page.click('[data-testid="toggle-payment-estimator"]');
  await page.waitForSelector('[data-testid="payment-financing-estimator"]', { timeout: 8000 });
  await page.click('[data-testid="finance-currency-USD"]');
  const studioFinancingVisible = await page.locator('[data-testid="payment-financing-estimator"]').isVisible();
  await page.click('[data-testid="toggle-payment-estimator"]');

  // Commercial Formal Quote (QT-...) & Slot Availability E2E
  await page.click('[data-testid="studio-request-quote-btn"]');
  await page.waitForSelector('[data-testid="request-drawer"]', { timeout: 8000 });
  await page.fill('[data-testid="drawer-client-name"]', 'Devon Clarke');
  await page.fill('[data-testid="drawer-client-email"]', testEmail);
  await page.click('[data-testid="drawer-submit-btn"]');
  await page.waitForSelector('[data-testid="quotation-confirmation"]', { timeout: 10000 });
  const quoteConfirmed = await page.locator('[data-testid="quotation-confirmation"]').isVisible();
  const quotePdfBtnVisible = await page.locator('[data-testid="quotation-download-pdf-btn"]').isVisible();

  // Switch to Reserve Slot tab & verify live production windows loaded
  await page.click('[data-testid="drawer-tab-reserve"]');
  await page.waitForSelector('[data-testid="reservation-window-picker"]', { timeout: 8000 });
  const slotOptionCount = await page.locator('[data-testid^="slot-option-"]').count();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  const studioAudit = await inspectPage(page, 'desktop:/studio');

  results.desktop.studio = {
    pathname: new URL(page.url()).pathname,
    nonProductBadgeCount: nonProductBadgeCount + peDisclaimerCount,
    builderBaySwapped: bay0Before !== bay0After,
    bay0Before,
    bay0After,
    cadViewerVisible,
    siteCheckerVisible,
    finishPriceUpdated: totalBeforeFinish !== totalAfterFinish,
    studioFinancingVisible,
    quoteConfirmed,
    quotePdfBtnVisible,
    slotOptionCount,
    verifiedModels,
    rotationFillerViolations,
    distinctModelImgCount: new Set(Object.values(verifiedModels).map((m) => m.stageImgSrc)).size,
    miniRotationAllowed,
    miniRotated: miniStationBefore !== miniStationAfter,
    miniStationBefore,
    miniStationAfter,
    ...studioAudit,
  };

  // Clean URL /cassettes
  await page.goto(`${BASE_URL}/cassettes`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="catalogue-search-input"]', { timeout: 10000 });
  await page.click('[data-testid="compare-cassette-SO"]');
  await page.click('[data-testid="compare-cassette-LV"]');
  await page.waitForSelector('[data-testid="catalogue-compare-panel"]', { timeout: 6000 });
  results.desktop.cassettes = {
    pathname: new URL(page.url()).pathname,
    comparePanelVisible: await page.locator('[data-testid="catalogue-compare-panel"]').isVisible(),
    ...(await inspectPage(page, 'desktop:/cassettes')),
  };

  // Clean URL /journal -> verify all 4 tabs render cleanly with zero internal prompt/remediation content
  await page.goto(`${BASE_URL}/journal`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  const journalAuditBook = await inspectPage(page, 'desktop:/journal#book');
  for (const tabLabel of ['Technical Papers', 'Founder & Shop', 'Asset Studio']) {
    const tabBtn = page.getByRole('tab', { name: tabLabel });
    if (await tabBtn.count()) {
      await tabBtn.click();
      await page.waitForTimeout(250);
      await inspectPage(page, `desktop:/journal#${tabLabel}`);
    }
  }
  results.desktop.journal = {
    pathname: new URL(page.url()).pathname,
    ...journalAuditBook,
  };

  // Clean URL /track
  await page.goto(`${BASE_URL}/track`, { waitUntil: 'networkidle' });
  results.desktop.track = {
    pathname: new URL(page.url()).pathname,
    ...(await inspectPage(page, 'desktop:/track')),
  };

  // Removed /brief route must safely fall back to Overview with zero unwanted content
  await page.goto(`${BASE_URL}/brief`, { waitUntil: 'networkidle' });
  const briefFallbackAudit = await inspectPage(page, 'desktop:/brief');
  const briefFellBackToOverview = await page.evaluate(() =>
    Boolean(document.getElementById('progression')),
  );
  results.desktop.briefFallback = {
    pathname: new URL(page.url()).pathname,
    briefFellBackToOverview,
    ...briefFallbackAudit,
  };

  // Clean URL /staff
  await page.goto(`${BASE_URL}/staff`, { waitUntil: 'networkidle' });
  results.desktop.staff = await inspectPage(page, 'desktop:/staff');

  // Cleanup test project & sign out
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  const delBtn = page.locator('[data-testid^="delete-project-"]').first();
  if (await delBtn.count()) {
    await delBtn.click();
    await page.waitForTimeout(400);
  }
  const logoutBtn = page.locator('[data-testid="customer-logout-btn"]');
  if (await logoutBtn.count()) {
    await logoutBtn.click();
    await page.waitForTimeout(300);
  }
  await desktopCtx.close();

  // === 2. TABLET (768x1024) ===
  const tabletCtx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const tPage = await tabletCtx.newPage();
  attachListeners(tPage, 'tablet');
  for (const routePath of ['/', '/studio', '/cassettes', '/dashboard']) {
    await tPage.goto(`${BASE_URL}${routePath}`, { waitUntil: 'networkidle' });
    results.tablet[routePath] = await inspectPage(tPage, `tablet:${routePath}`);
  }
  await tabletCtx.close();

  // === 3. MOBILE (390x844) ===
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  attachListeners(mPage, 'mobile');
  for (const routePath of ['/', '/studio', '/cassettes', '/dashboard']) {
    await mPage.goto(`${BASE_URL}${routePath}`, { waitUntil: 'networkidle' });
    results.mobile[routePath] = await inspectPage(mPage, `mobile:${routePath}`);
  }
  await mobileCtx.close();
} finally {
  await browser.close();
}

console.log(JSON.stringify(results, null, 2));

const failures = [];
if (results.health.status !== 200 || !results.health.body?.dbConnected) failures.push('health-check-failed');
if (!results.desktop.dashboard?.cookieSessionPersistedAfterReload) failures.push('cookie-session-not-persisted');
if (results.desktop.dashboard?.storageAudit?.sessionStorageKeys?.length > 0) failures.push('sessionStorage-not-empty');
if (results.desktop.dashboard?.storageAudit?.localStorageTokenHits?.length > 0) failures.push('localStorage-token-leak');
if (results.desktop.studio?.distinctModelImgCount !== 6) {
  failures.push(`duplicate-model-images:${results.desktop.studio?.distinctModelImgCount}`);
}
if (!results.desktop.home?.comparatorGridVisible) {
  failures.push('side-by-side-comparator-not-visible');
}
if (!results.desktop.home?.homeFinancingVisible) {
  failures.push('home-financing-tab-not-visible');
}
if (!results.desktop.studio?.cadViewerVisible) {
  failures.push('interactive-cad-viewer-not-visible');
}
if (!results.desktop.studio?.siteCheckerVisible) {
  failures.push('hillside-site-fit-checker-not-visible');
}
if (!results.desktop.studio?.finishPriceUpdated) {
  failures.push('finish-customization-did-not-update-price');
}
if (!results.desktop.studio?.studioFinancingVisible) {
  failures.push('studio-financing-estimator-not-visible');
}
if (!results.desktop.studio?.quoteConfirmed) {
  failures.push('formal-quotation-e2e-failed');
}
if (!results.desktop.studio?.quotePdfBtnVisible) {
  failures.push('formal-quotation-pdf-button-missing');
}
if ((results.desktop.studio?.slotOptionCount ?? 0) < 4) {
  failures.push(`production-slots-missing:${results.desktop.studio?.slotOptionCount}`);
}
if ((results.desktop.studio?.rotationFillerViolations?.length ?? 0) > 0) {
  failures.push(`rotation-filler-violations:${JSON.stringify(results.desktop.studio.rotationFillerViolations)}`);
}
for (const [modelId, info] of Object.entries(results.desktop.studio?.verifiedModels || {})) {
  if (!info.nameMatches) failures.push(`model-name-mismatch:${modelId}:${info.pillText}`);
  if (!info.stageImgOk) failures.push(`model-img-broken:${modelId}:${info.stageImgSrc}`);
  if (!info.rotationAllowed) failures.push(`model-rotation-locked:${modelId}`);
  if ((info.distinctRotatedViews ?? 0) < 2) failures.push(`model-rotation-static:${modelId}`);
}
if (results.desktop.studio?.miniRotationAllowed !== 'true' || !results.desktop.studio?.miniRotated) {
  failures.push('mini-rotation-activation-failed');
}
if (!results.desktop.studio?.builderBaySwapped) {
  failures.push('streetview-builder-swap-failed');
}
if ((results.desktop.studio?.nonProductBadgeCount ?? 0) > 0) {
  failures.push('non-product-badges-still-visible');
}
if (results.forbiddenContentHits.length > 0) {
  failures.push(`forbidden-content-found:${JSON.stringify(results.forbiddenContentHits)}`);
}
if (!results.desktop.briefFallback?.briefFellBackToOverview) {
  failures.push('removed-brief-route-did-not-fallback-to-overview');
}
if (results.consoleErrors.length > 0) failures.push(`console-errors:${results.consoleErrors.length}`);
if (results.failedRequests.length > 0) failures.push(`failed-requests:${results.failedRequests.length}`);
for (const group of ['desktop', 'tablet', 'mobile']) {
  for (const [k, v] of Object.entries(results[group])) {
    if (v?.brokenImgs?.length > 0) failures.push(`broken-imgs:${group}:${k}`);
    if (typeof v?.overflowPx === 'number' && v.overflowPx > 1) failures.push(`overflow:${group}:${k}:${v.overflowPx}`);
  }
}

if (failures.length > 0) {
  console.error('E2E_FAILURES:', failures);
  process.exit(1);
}
