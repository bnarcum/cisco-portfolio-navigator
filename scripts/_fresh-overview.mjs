import { chromium } from "playwright";
import path from "path";
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: undefined });
const page = await ctx.newPage({ viewport: { width: 1440, height: 900 } });
const logs = { errors: [], warns: [] };
page.on("pageerror", e => logs.errors.push(e.message));
page.on("console", m => { if (m.type() === "error") logs.errors.push(m.text()); });
await page.goto("https://bnarcum.github.io/cisco-portfolio-navigator/", { waitUntil: "load", timeout: 60000 });
await page.waitForTimeout(3500);
const s1 = await page.evaluate(() => {
  const gs = document.getElementById("gs");
  const cs = gs ? getComputedStyle(gs) : null;
  const deck = document.querySelector("g.overview-deck");
  const cards = document.querySelectorAll("g.overview-deck g.ov-card").length;
  const t = gs?.__zoom || null;
  let z = null;
  try { z = window.d3?.zoomTransform(gs); } catch(e) {}
  return {
    build: window.__CPN_BUILD,
    mode: window.getViewMode?.(),
    gsOpacity: cs?.opacity,
    gsDisplay: cs?.display,
    gsClasses: gs?.className?.baseVal || gs?.className,
    deck: !!deck,
    cards,
    connText: deck?.querySelector(".ov-conn text")?.textContent || null,
    z: z ? { x: +z.x.toFixed(1), y: +z.y.toFixed(1), k: +z.k.toFixed(3) } : null,
    lyrChildren: document.querySelector("#gs g")?.childElementCount ?? null
  };
});
await page.screenshot({ path: "/tmp/fresh-prod-overview.png", fullPage: false });
console.log("FRESH_LOAD", JSON.stringify(s1, null, 2));
console.log("ERRORS", logs.errors.slice(0, 8));
await browser.close();
