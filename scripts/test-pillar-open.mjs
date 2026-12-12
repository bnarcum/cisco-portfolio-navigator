#!/usr/bin/env node
/** Clicking an overview pillar transitions smoothly via camera zoom + crossfade (no empty overlay box). */
import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = path.join(root, "index.html");
const errors = [];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => localStorage.setItem("cpn-first-path-v1", "1"));
  await page.goto(`file://${html}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => window.__cpnV2?.APP_VERSION, { timeout: 60000 });
  const version = await page.evaluate(() => window.__cpnV2.APP_VERSION);
  if (version !== "3.5.99") errors.push(`expected 3.5.99, got ${version}`);

  await page.waitForSelector("g.overview-deck g.ov-card", { timeout: 30000 });
  const cards = await page.locator("g.overview-deck g.ov-card").count();
  if (cards !== 3) errors.push(`expected 3 overview cards, got ${cards}`);

  await page.locator("g.overview-deck g.ov-card").nth(1).click();
  // Ensure no giant empty .pillar-open-overlay box is ever injected during transition
  await page.waitForTimeout(80);
  const mid = await page.evaluate(() => ({
    hasEmptyOverlay: !!document.querySelector(".pillar-open-overlay"),
    zoomingOut: document.getElementById("gs")?.classList.contains("pillar-zoom-out") || false
  }));
  if (mid.hasEmptyOverlay) errors.push("unexpected empty .pillar-open-overlay appeared");
  if (!mid.zoomingOut) errors.push("expected #gs.pillar-zoom-out camera transition");

  await page.waitForFunction(() => document.body.classList.contains("pillar-focus"), { timeout: 3000 });
  await page.waitForFunction(() => !document.body.classList.contains("view-transitioning"), { timeout: 3000 });
  const landed = await page.evaluate(() => ({
    hasEmptyOverlay: !!document.querySelector(".pillar-open-overlay"),
    promise: document.querySelector(".pillar-promise-strip .pps-text")?.textContent || "",
    cards: document.querySelectorAll(".pvp-card").length,
    visibleNodes: Array.from(document.querySelectorAll("#gs g.nd")).filter(g => getComputedStyle(g).display !== "none" && parseFloat(getComputedStyle(g).opacity) > 0.5).length
  }));
  if (landed.hasEmptyOverlay) errors.push("empty overlay still present after landing");
  if (!/Empower and secure every worker/.test(landed.promise)) errors.push(`promise: ${landed.promise}`);
  if (landed.cards !== 3) errors.push(`expected 3 outcome cards, got ${landed.cards}`);
  if (landed.visibleNodes < 10) errors.push(`expected focused pillar family nodes, got ${landed.visibleNodes}`);

  if (errors.length) {
    console.error("FAIL:", errors.join("; "));
    process.exit(1);
  }
  console.log("PASS: pillar card opens into the focused view");
} finally {
  await browser.close();
}
