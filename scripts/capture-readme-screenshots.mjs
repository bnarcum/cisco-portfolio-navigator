#!/usr/bin/env node
/**
 * Capture up-to-date README and GitHub social preview screenshots against the
 * local workspace (no deploy required).
 *
 * Outputs under docs/:
 *   - hero.png            (1440x900 main portfolio overview)
 *   - social-preview.png  (1280x640 clean GitHub social preview)
 *   - design-studio.png   (1440x900 Design Studio network topology)
 *   - worlds-3d.png       (1440x900 3D Worlds Mission Globe)
 *   - pqc-studio.png      (1440x900 Post-Quantum Cryptography interactive guide)
 */
import http from "http";
import fs from "fs";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const docs = path.join(root, "docs");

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
  ".glb": "model/gltf-binary",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = cleanPath === "/" ? "/index.html" : cleanPath;
      const full = path.resolve(root, "." + rel);
      if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

await mkdir(docs, { recursive: true });
const { server, url } = await startServer();

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"],
});

try {
  const prepPage = async (viewport) => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/404|Failed to load resource/i.test(m.text())) {
        errors.push(`console: ${m.text()}`);
      }
    });
    await page.addInitScript(() => {
      localStorage.setItem("cisco-portfolio-tour-completed-v1", "1");
      localStorage.setItem("cisco-portfolio-tour-latest-seen", "v99");
      localStorage.setItem("cpn-first-path-v1", "1");
      localStorage.setItem("cpn-ds-onboarded", "1");
      localStorage.setItem("cpn-changelog-v2", JSON.stringify("99.0.0"));
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForFunction(() => window.__cpnV2?.APP_VERSION, { timeout: 30000 });
    await page.waitForTimeout(1800);
    // Dismiss any transient popovers or modals
    await page.locator(".tp-btn.skip").click({ timeout: 500 }).catch(() => {});
    await page.locator("#cl-x").click({ timeout: 500 }).catch(() => {});
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(400);
    return { page, errors };
  };

  // 1) Hero screenshot (1440x900) — Everything (5-domain Solar System Atlas)
  const { page, errors } = await prepPage({ width: 1440, height: 900 });
  const version = await page.evaluate(() => window.__CPN_BUILD || window.__cpnV2?.APP_VERSION);
  console.log(`Capturing screenshots for v${version}…`);
  await page.evaluate(() => window.applyViewLevel?.("all-products"));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(docs, "hero.png"), fullPage: false });
  console.log("  ✓ docs/hero.png");

  // 2) Design Studio (1440x900) — Network topology with Cisco Validated template
  await page.click("#design-studio-btn");
  await page.waitForSelector("#design-studio.open", { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const ds = window.DesignStudio?.instance;
    const tpls = window.__DS_TEMPLATES?.NETWORK_TEMPLATES || {};
    const firstKey = tpls["snra-campus"] ? "snra-campus" : Object.keys(tpls)[0];
    if (ds && firstKey && typeof ds.applyRefArch === "function") {
      ds.applyRefArch(firstKey);
    } else if (ds) {
      ds.setTab?.("network");
    }
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(docs, "design-studio.png"), fullPage: false });
  console.log("  ✓ docs/design-studio.png");
  await page.evaluate(() => window.DesignStudio?.instance?.close?.());
  await page.waitForTimeout(400);

  // 3) 3D Worlds Studio — Mission Globe (1440x900)
  await page.evaluate(() => window.__cpnWorlds3D?.open?.("globe"));
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(docs, "worlds-3d.png"), fullPage: false });
  console.log("  ✓ docs/worlds-3d.png");
  await page.evaluate(() => window.__cpnWorlds3D?.close?.());
  await page.waitForTimeout(400);

  // 4) Post-Quantum Cryptography interactive guide (1440x900)
  await page.evaluate(() => window.__cpnPqcStudio?.open?.());
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(docs, "pqc-studio.png"), fullPage: false });
  console.log("  ✓ docs/pqc-studio.png");
  await page.evaluate(() => window.__cpnPqcStudio?.close?.());
  await page.close();

  // 5) Dedicated GitHub Social Preview (1280x640, 1x scale => exact 1280x640 px)
  const spPage = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
  await spPage.addInitScript(() => {
    localStorage.setItem("cisco-portfolio-tour-completed-v1", "1");
    localStorage.setItem("cisco-portfolio-tour-latest-seen", "v99");
    localStorage.setItem("cpn-first-path-v1", "1");
    localStorage.setItem("cpn-changelog-v2", JSON.stringify("99.0.0"));
  });
  await spPage.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await spPage.waitForFunction(() => window.__cpnV2?.APP_VERSION, { timeout: 30000 });
  await spPage.waitForTimeout(1600);
  await spPage.keyboard.press("Escape").catch(() => {});
  await spPage.waitForTimeout(300);
  await spPage.screenshot({ path: path.join(docs, "social-preview.png"), fullPage: false });
  console.log("  ✓ docs/social-preview.png");
  await spPage.close();

  if (errors.length) {
    console.warn("Console/page errors observed:", errors);
  }
} finally {
  await browser.close();
  server.close();
}
