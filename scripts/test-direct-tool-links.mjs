#!/usr/bin/env node
/** Direct URL query (?open=, ?section=) and hash (#section) deeplinks open every Portfolio Navigator section cleanly. */
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".m4a": "audio/mp4",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(root, rel);
  if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const appUrl = `http://127.0.0.1:${port}/index.html`;

const browser = await chromium.launch({ headless: true });

const cases = [
  {
    name: "?open=pqc",
    url: `${appUrl}?open=pqc`,
    selector: "#pqc-ov.open",
    check: () => document.body.classList.contains("pqc-open"),
  },
  {
    name: "?open=pqc&step=3",
    url: `${appUrl}?open=pqc&step=3`,
    selector: '#pqc-ov.open .pqcs-card[data-step="3"].active',
    check: () => document.body.classList.contains("pqc-open"),
  },
  {
    name: "?open=pqc-explainer",
    url: `${appUrl}?open=pqc-explainer`,
    selector: "#pqcs-explainer-modal.open",
    check: () => {
      const src = document.getElementById("pqcs-explainer-frame")?.getAttribute("src") || "";
      return document.body.classList.contains("pqc-open") && src.includes("pqc-explainer.html");
    },
  },
  {
    name: "#pqc (hash deeplink)",
    url: `${appUrl}#pqc`,
    selector: "#pqc-ov.open",
    check: () => document.body.classList.contains("pqc-open"),
  },
  {
    name: "?open=solutions",
    url: `${appUrl}?open=solutions`,
    selector: "#solutions-ov.open",
    check: () => document.body.classList.contains("solutions-open"),
  },
  {
    name: "?section=simulator",
    url: `${appUrl}?section=simulator`,
    selector: "#sim-hud-top.show",
    check: () => document.body.classList.contains("sim-active"),
  },
  {
    name: "?open=time-machine",
    url: `${appUrl}?open=time-machine`,
    selector: "#tm-bar.show",
    check: () => document.body.classList.contains("tm-active"),
  },
  {
    name: "?open=refresh",
    url: `${appUrl}?open=refresh`,
    selector: "#tl-wrap.show",
    check: () => document.body.classList.contains("tl-open"),
  },
  {
    name: "?open=acquisitions",
    url: `${appUrl}?open=acquisitions`,
    selector: "#acq-wrap.show",
    check: () => document.body.classList.contains("acq-open"),
  },
  {
    name: "?open=design-studio",
    url: `${appUrl}?open=design-studio`,
    selector: "#design-studio.open",
    check: () => document.body.classList.contains("design-studio-open"),
  },
  {
    name: "?open=guided",
    url: `${appUrl}?open=guided`,
    selector: "#gw-overlay.show",
    check: () => document.body.classList.contains("guided-open"),
  },
  {
    name: "?open=planner",
    url: `${appUrl}?open=planner`,
    selector: "#planner.open",
    check: () => document.body.classList.contains("planner-open"),
  },
  {
    name: "?open=dcloud&q=ISE",
    url: `${appUrl}?open=dcloud&q=ISE`,
    selector: "#dcloud-overlay.show",
    check: () => document.getElementById("dcloud-browser-search")?.value === "ISE",
  },
  {
    name: "?open=ai",
    url: `${appUrl}?open=ai`,
    selector: "#ai-panel.show",
    check: () => document.getElementById("ai-panel")?.classList.contains("show") === true,
  },
  {
    name: "?open=glossary",
    url: `${appUrl}?open=glossary`,
    selector: "#cpn-glossary-modal.show",
    check: () => document.getElementById("cpn-glossary-modal")?.classList.contains("show") === true,
  },
  {
    name: "?open=learn",
    url: `${appUrl}?open=learn`,
    selector: "html.cpn-learn-mode",
    check: () => document.documentElement.classList.contains("cpn-learn-mode"),
  },
  {
    name: "?open=present",
    url: `${appUrl}?open=present`,
    selector: "html.cpn-present-mode",
    check: () => document.documentElement.classList.contains("cpn-present-mode"),
  },
  {
    name: "?open=shortcuts",
    url: `${appUrl}?open=shortcuts`,
    selector: "#shortcuts-modal.show",
    check: () => document.getElementById("shortcuts-modal")?.classList.contains("show") === true,
  },
  {
    name: "?open=families&pillar=resilience",
    url: `${appUrl}?open=families&pillar=resilience`,
    selector: '#vm-seg button[data-vm="families"].active',
    check: () => document.body.classList.contains("families-mode"),
  },
  {
    name: "?open=all-products",
    url: `${appUrl}?open=all-products`,
    selector: '#vm-seg button[data-vm="all-products"].active',
    check: () => document.querySelector('#vm-seg button[data-vm="all-products"]')?.classList.contains("active") === true,
  },
  {
    name: "?open=spatial",
    url: `${appUrl}?open=spatial`,
    selector: '#vm-seg button[data-vm="spatial"].active',
    check: () => document.querySelector('#vm-seg button[data-vm="spatial"]')?.classList.contains("active") === true,
  },
  {
    name: "?open=worlds&world=hex",
    url: `${appUrl}?open=worlds&world=hex`,
    selector: "#cpn-worlds-overlay.open #w3d-hud-hex.active",
    check: () => document.body.classList.contains("worlds-3d-open"),
  },
  {
    name: "?open=cutaway",
    url: `${appUrl}?open=cutaway`,
    selector: "#cpn-worlds-overlay.open #w3d-hud-walk.active",
    check: () => document.body.classList.contains("worlds-3d-open"),
  },
  {
    name: "?open=tour",
    url: `${appUrl}?open=tour`,
    selector: "#tour-popover.show",
    check: () => document.getElementById("tour-popover")?.classList.contains("show") === true,
  },
];

try {
  const context = await browser.newContext();
  const cdnCache = new Map();
  await context.route("https://cdnjs.cloudflare.com/**", async (route) => {
    const url = route.request().url();
    if (!cdnCache.has(url)) {
      const resp = await route.fetch({ timeout: 60000 });
      cdnCache.set(url, {
        status: resp.status(),
        headers: resp.headers(),
        body: await resp.body(),
      });
    }
    await route.fulfill(cdnCache.get(url));
  });

  const page = await context.newPage();
  for (const testCase of cases) {
    await page.goto(testCase.url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector(testCase.selector, { timeout: 20000 });
    const ok = await page.evaluate(testCase.check);
    if (!ok) throw new Error(`${testCase.name}: assertion failed`);
    // Clear persisted view/mode flags so each deeplink starts clean
    await page.evaluate(() => {
      try { localStorage.clear(); sessionStorage.clear(); } catch (_) {}
    });
  }
  await page.close();

  // Live hashchange switching closes prior overlay and opens the newly requested section
  const hashPage = await context.newPage();
  await hashPage.goto(`${appUrl}#pqc`, { waitUntil: "load", timeout: 60000 });
  await hashPage.waitForSelector("#pqc-ov.open", { timeout: 15000 });
  await hashPage.evaluate(() => { location.hash = "#solutions"; });
  await hashPage.waitForSelector("#solutions-ov.open", { timeout: 10000 });
  const switchedCleanly = await hashPage.evaluate(() => (
    !document.body.classList.contains("pqc-open") &&
    document.body.classList.contains("solutions-open")
  ));
  if (!switchedCleanly) throw new Error("hashchange failed to close #pqc when switching to #solutions");

  const builtUrl = await hashPage.evaluate(() => window.__cpnDeepLink?.urlFor("pqc", { step: 2 }) || "");
  if (!builtUrl.includes("?open=pqc&step=2")) {
    throw new Error(`urlFor("pqc", { step: 2 }) returned unexpected URL: ${builtUrl}`);
  }
  await hashPage.close();

  // Live URL bar sync when browsing away from an initial deeplink + Copy Link buttons on every section
  const navPage = await context.newPage();
  await navPage.goto(`${appUrl}?open=pqc`, { waitUntil: "load", timeout: 60000 });
  await navPage.waitForSelector("#pqc-ov.open", { timeout: 15000 });

  // Browse from ?open=pqc -> Solutions: URL must update from ?open=pqc to ?open=solutions
  await navPage.click("#solutions-btn");
  await navPage.waitForSelector("#solutions-ov.open", { timeout: 10000 });
  await navPage.waitForFunction(() => new URLSearchParams(location.search).get("open") === "solutions", { timeout: 5000 });
  const solHasCopyBtn = await navPage.isVisible("#sol-share-btn");
  if (!solHasCopyBtn) throw new Error("Solutions missing visible #sol-share-btn Copy Link button");

  // Back to Overview: URL must clear ?open=
  await navPage.click("#sol-close-btn");
  await navPage.waitForFunction(() => !document.body.classList.contains("solutions-open"), { timeout: 5000 });
  await navPage.waitForFunction(() => location.search === "", { timeout: 5000 });
  const mainHasCopyBtn = await navPage.isVisible("#cpn-share-link-btn");
  if (!mainHasCopyBtn) throw new Error("Main topbar missing visible #cpn-share-link-btn Copy Link button");

  // Switch to Families -> URL updates to ?open=families, back to Overview -> URL clears
  await navPage.click('#vm-seg button[data-vm="families"]');
  await navPage.waitForFunction(() => new URLSearchParams(location.search).get("open") === "families", { timeout: 5000 });
  await navPage.click('#vm-seg button[data-vm="overview"]');
  await navPage.waitForFunction(() => location.search === "", { timeout: 5000 });

  // Verify Copy Link buttons exist & are visible across other major overlays
  const overlayShareChecks = [
    ["acquisitions", "#acq-wrap.show", "#acq-share"],
    ["refresh", "#tl-wrap.show", "#tl-share"],
    ["design-studio", "#design-studio.open", "#ds-share"],
    ["guided", "#gw-overlay.show", "#gw-share"],
    ["simulator", "#sim-hud-top.show", "#sim-share-btn"],
    ["time-machine", "#tm-bar.show", "#tm-share-btn"],
    ["worlds", "#cpn-worlds-overlay.open", "#w3d-share-btn"],
    ["dcloud", "#dcloud-overlay.show", "#dcloud-share-btn"],
    ["glossary", "#cpn-glossary-modal.show", "#gm-share-btn"],
    ["ai", "#ai-panel.show", "#ai-share"],
    ["planner", "#planner.open", "#planner-share-btn"],
    ["shortcuts", "#shortcuts-modal.show", "#sc-share-btn"],
  ];
  for (const [sec, ovSel, btnSel] of overlayShareChecks) {
    await navPage.evaluate((k) => window.__cpnDeepLink.open(k), sec);
    await navPage.waitForSelector(ovSel, { timeout: 15000 });
    await navPage.waitForFunction((k) => new URLSearchParams(location.search).get("open") === k, sec, { timeout: 5000 });
    const btnVis = await navPage.isVisible(btnSel);
    if (!btnVis) throw new Error(`${sec}: Copy Link button ${btnSel} not visible`);
  }
  await navPage.close();

  // Cache-bust reload preserves ?open= query param
  const returningPage = await context.newPage();
  await returningPage.addInitScript(() => {
    localStorage.setItem("cpn-app-version", "older-build");
    sessionStorage.removeItem("cpn-version-reload");
  });
  await returningPage.goto(`${appUrl}?open=refresh`, { waitUntil: "load", timeout: 60000 });
  await returningPage.waitForSelector("#tl-wrap.show", { timeout: 15000 });
  const preservedOpen = await returningPage.evaluate(() => new URLSearchParams(location.search).get("open"));
  if (preservedOpen !== "refresh") throw new Error(`cache bust removed open=refresh (got ${preservedOpen})`);
  await returningPage.close();
  await context.close();

  console.log(`PASS direct tool links (${cases.length} sections + hashchange + urlFor + cache-bust)`);
} finally {
  await browser.close();
  server.close();
}
