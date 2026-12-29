#!/usr/bin/env node
/**
 * Playwright verification for Tier 1 Mobile Browser View:
 *  - Standalone mobile.html (extracted data, zero D3/Three.js overhead)
 *  - Auto-enabled thumb-first shell on index.html at narrow viewport (<= 820px)
 *  - Desktop viewport (> 820px) unaffected
 *  - Strictly no PWA artifacts (manifest, service worker, viewport-fit=cover, iOS/Android icons)
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

function assertNoPwaArtifacts() {
  assert.equal(existsSync(join(ROOT, "manifest.webmanifest")), false, "manifest.webmanifest must not exist");
  assert.equal(existsSync(join(ROOT, "sw.js")), false, "sw.js must not exist");
  const mobileHtml = readFileSync(join(ROOT, "mobile.html"), "utf8");
  assert.ok(!/viewport-fit\s*=\s*cover/i.test(mobileHtml), "mobile.html must not set viewport-fit=cover");
  assert.ok(!/apple-touch-icon|manifest\.webmanifest|serviceWorker/i.test(mobileHtml), "mobile.html must not reference PWA artifacts");
  const mobileJs = readFileSync(join(ROOT, "assets", "cpn-mobile.js"), "utf8");
  assert.ok(!/serviceWorker|beforeinstallprompt/i.test(mobileJs), "cpn-mobile.js must not register SW or A2HS flow");
}

async function run() {
  assertNoPwaArtifacts();

  const browser = await chromium.launch();
  try {
    // 1. Standalone mobile.html on phone viewport
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const mPage = await mCtx.newPage();
    const mErrors = [];
    mPage.on("pageerror", (e) => mErrors.push(e.message));

    await mPage.goto(`file://${join(ROOT, "mobile.html")}`, { waitUntil: "load", timeout: 30000 });
    await mPage.waitForSelector("#cpn-mobile-root .cpn-m-tabbar");

    // Verify all 5 bottom tabs
    const tabs = await mPage.locator(".cpn-m-tabbar .cpn-m-tab span:first-of-type").allTextContents();
    assert.deepEqual(tabs, ["Explore", "Solutions", "Search", "Compare", "Briefings"]);

    // Verify swipeable pillar cards and product families render
    const pillarCards = await mPage.locator("[data-m-pillar-carousel] .cpn-m-pillar-card").count();
    assert.ok(pillarCards >= 5, `Expected >=5 swipeable pillar cards, got ${pillarCards}`);
    const familyCards = await mPage.locator("[data-m-open-family]").count();
    assert.ok(familyCards >= 20, `Expected family cards rendered, got ${familyCards}`);

    // Open Family bottom-sheet drawer -> drill into a Product -> pop Back -> close
    await mPage.locator(".cpn-m-list [data-m-open-family]").first().click();
    await mPage.waitForSelector(".cpn-m-sheet.open");
    const sheetTitle = await mPage.locator(".cpn-m-sheet-title").textContent();
    assert.ok(sheetTitle && sheetTitle.trim().length > 0, "Family sheet should have a title");

    // Open first product inside family sheet if present
    const sheetProductCount = await mPage.locator(".cpn-m-sheet [data-m-open-product]").count();
    if (sheetProductCount > 0) {
      await mPage.locator(".cpn-m-sheet [data-m-open-product]").first().click();
      await mPage.waitForSelector(".cpn-m-sheet [data-m-sheet-back]");
      await mPage.locator(".cpn-m-sheet [data-m-sheet-back]").click();
    }
    // Add family to compare from sheet
    await mPage.locator(".cpn-m-sheet [data-m-sheet-cmp]").click();
    await mPage.locator(".cpn-m-sheet [data-m-sheet-close]").first().click();

    // Solutions tab: persona switch + open solution sheet
    await mPage.locator('.cpn-m-tab[data-m-tab="solutions"]').click();
    const solCount = await mPage.locator("[data-m-open-solution]").count();
    assert.ok(solCount >= 10, `Expected >=10 solution outcomes, got ${solCount}`);
    await mPage.locator('[data-m-persona="ciso"]').click();
    await mPage.locator("[data-m-open-solution]").first().click();
    await mPage.waitForSelector(".cpn-m-sheet.open");
    const solHeading = await mPage.locator(".cpn-m-sheet-kicker").textContent();
    assert.ok(/Solution Blueprint/i.test(solHeading || ""), "Solution bottom sheet should open");
    await mPage.locator(".cpn-m-sheet [data-m-sheet-close]").first().click();

    // Search tab: search for "Nexus"
    await mPage.locator('.cpn-m-tab[data-m-tab="search"]').click();
    await mPage.fill("[data-m-search-input]", "Nexus");
    const searchHits = await mPage.locator(".cpn-m-list .cpn-m-card").count();
    assert.ok(searchHits >= 3, `Expected search results for Nexus, got ${searchHits}`);

    // Compare tab: should have at least 1 item added above
    await mPage.locator('.cpn-m-tab[data-m-tab="compare"]').click();
    const cmpCols = await mPage.locator(".cpn-m-cmp-col").count();
    assert.equal(cmpCols, 1, `Expected 1 item in compare deck, got ${cmpCols}`);

    // Briefings tab: verify player and outcome briefings
    await mPage.locator('.cpn-m-tab[data-m-tab="briefings"]').click();
    await mPage.waitForSelector(".cpn-m-player");
    const briefingItems = await mPage.locator(".cpn-m-briefing-card").count();
    assert.ok(briefingItems >= 20, `Expected outcome briefings list, got ${briefingItems}`);

    // Smart fallback sheet (3D / Design Studio / Open on Desktop)
    await mPage.locator('[data-m-fallback-sheet="open"]').first().click();
    await mPage.waitForSelector(".cpn-m-sheet.open");
    const fallbackText = await mPage.locator(".cpn-m-sheet").textContent();
    assert.ok(/Launch 3D Map/.test(fallbackText) && /Launch Design Studio/.test(fallbackText) && /Open on Desktop/.test(fallbackText));
    await mPage.locator(".cpn-m-sheet [data-m-sheet-close]").first().click();

    assert.deepEqual(mErrors, [], `mobile.html page errors: ${mErrors.join("; ")}`);
    await mCtx.close();

    // 2. index.html on phone viewport -> auto-activates mobile shell & supports Desktop opt-in
    const idxMobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const idxMobPage = await idxMobCtx.newPage();
    const idxMobErrors = [];
    idxMobPage.on("pageerror", (e) => idxMobErrors.push(e.message));

    await idxMobPage.goto(`file://${join(ROOT, "index.html")}`, { waitUntil: "load", timeout: 60000 });
    await idxMobPage.waitForFunction(() => document.documentElement.classList.contains("cpn-mobile-active"), { timeout: 15000 });

    const desktopChromeVisible = await idxMobPage.locator("#app-chrome").isVisible();
    assert.equal(desktopChromeVisible, false, "Desktop #app-chrome should be hidden when mobile shell is active");

    // Opt into Full Desktop View from fallback sheet -> verify return pill appears
    await idxMobPage.locator('[data-m-fallback-sheet="open"]').first().click();
    await idxMobPage.waitForSelector('.cpn-m-sheet.open [data-m-launch-desktop="desktop"]');
    await idxMobPage.locator('[data-m-launch-desktop="desktop"]').click();
    await idxMobPage.waitForFunction(() => !document.documentElement.classList.contains("cpn-mobile-active"), { timeout: 5000 });
    await idxMobPage.waitForSelector("#cpn-mobile-return-pill.show");

    // Tap return pill -> back into mobile view
    await idxMobPage.locator("#cpn-mobile-return-pill").click();
    await idxMobPage.waitForFunction(() => document.documentElement.classList.contains("cpn-mobile-active"), { timeout: 5000 });
    assert.deepEqual(idxMobErrors, [], `index.html mobile page errors: ${idxMobErrors.join("; ")}`);
    await idxMobCtx.close();

    // 3. index.html on desktop viewport -> mobile shell MUST NOT activate
    const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const deskPage = await deskCtx.newPage();
    await deskPage.goto(`file://${join(ROOT, "index.html")}`, { waitUntil: "load", timeout: 60000 });
    const activeOnDesktop = await deskPage.evaluate(() => document.documentElement.classList.contains("cpn-mobile-active"));
    assert.equal(activeOnDesktop, false, "Mobile shell must NOT activate on desktop viewport");
    const topbarVisible = await deskPage.locator("#app-chrome").isVisible();
    assert.equal(topbarVisible, true, "Desktop #app-chrome must remain visible on desktop");
    await deskCtx.close();

    console.log("PASS test-mobile: mobile.html, index.html auto-mobile, smart fallbacks, desktop isolation, and zero PWA artifacts verified.");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error("FAIL test-mobile:", err);
  process.exit(1);
});
