#!/usr/bin/env node
/** Validates outcome → solution stacks, explainer UI, cinema player, and graph lens against live data. */
import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const htmlPath = path.join(root, "index.html");
const explainerPath = path.join(root, "solution-explainer.html");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", err => pageErrors.push(err.message));

  await page.goto(`file://${htmlPath}`, { waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => window.__cpnSolutions && window.__cpnProblems && window.__cpnSolutionsUI, { timeout: 60000 });

  const result = await page.evaluate(() => {
    const outcomes = window.__cpnSolutions.listOutcomes();
    const problems = window.__cpnProblems.PROBLEMS.length;
    const details = outcomes.map(o => {
      const d = window.__cpnSolutions.getOutcome(o.id);
      const exp = window.__cpnSolutions.getExplainerInfo(o.id);
      const layerFamilies = (d?.layers || []).flatMap(l => l.rows.map(r => r.familyId));
      const missing = (d?.familyIds || []).filter(fid => !window.nodeById[fid]);
      const orphanRows = layerFamilies.filter(fid => !(d?.familyIds || []).includes(fid));
      return {
        id: o.id,
        families: d?.familyIds?.length || 0,
        layers: d?.layers?.length || 0,
        missing,
        orphanRows,
        hasBriefing: !!exp?.briefing?.url,
        hasPillar: !!exp?.pillar?.id,
        bundle: d?.bundleName || ""
      };
    });
    const bad = details.filter(d => d.missing.length || d.orphanRows.length || !d.families || !d.hasBriefing || !d.hasPillar);
    return { problems, outcomeCount: outcomes.length, bad };
  });

  if (result.bad.length) {
    console.error("FAIL test-solutions", JSON.stringify(result, null, 2));
    process.exit(1);
  }

  // Test Solutions workspace explainer UI & Cinema Lightbox Modal
  await page.evaluate(() => window.__cpnSolutionsUI.openOverlay("branch-app-experience"));
  await page.waitForSelector(".sol-pvid-ribbon .sol-pvid-chip", { timeout: 10000 });

  const uiCheck = await page.evaluate(() => {
    const ribbonChips = document.querySelectorAll(".sol-pvid-ribbon .sol-pvid-chip").length;
    const cinemaPoster = !!document.querySelector(".sol-cinema-poster");
    const heroBriefing = !!document.querySelector('.sol-hero [data-action="watch-briefing"]');
    return { ribbonChips, cinemaPoster, heroBriefing };
  });
  if (uiCheck.ribbonChips !== 4 || !uiCheck.cinemaPoster || !uiCheck.heroBriefing) {
    console.error("FAIL test-solutions explainer UI", uiCheck);
    process.exit(1);
  }

  // Open Dynamic Outcome Briefing modal
  await page.click('.sol-hero [data-action="watch-briefing"]');
  await page.waitForSelector("#sol-explainer-modal.open #sol-explainer-frame", { timeout: 10000 });
  const modalBriefing = await page.evaluate(() => ({
    open: window.__cpnSolutionsUI.isExplainerOpen(),
    state: window.__cpnSolutionsUI.getExplainerState(),
    src: document.getElementById("sol-explainer-frame")?.getAttribute("src") || "",
    tabCount: document.querySelectorAll("#sol-explainer-tabs .sol-exp-tab").length
  }));
  if (!modalBriefing.open || modalBriefing.state.mode !== "briefing" || !modalBriefing.src.includes("solution-explainer.html") || modalBriefing.tabCount < 2) {
    console.error("FAIL test-solutions briefing modal", modalBriefing);
    process.exit(1);
  }
  await page.evaluate(() => window.__cpnSolutionsUI.closeExplainer());

  // Select pqc-readiness and verify 3-min PQC Explainer integration
  await page.evaluate(() => window.__cpnSolutionsUI.openOverlay("pqc-readiness"));
  await page.waitForSelector('[data-action="watch-pqc"]', { timeout: 10000 });
  await page.click('.sol-hero [data-action="watch-pqc"]');
  await page.waitForSelector("#sol-explainer-modal.open", { timeout: 10000 });
  const modalPqc = await page.evaluate(() => ({
    mode: window.__cpnSolutionsUI.getExplainerState().mode,
    src: document.getElementById("sol-explainer-frame")?.getAttribute("src") || "",
    tabCount: document.querySelectorAll("#sol-explainer-tabs .sol-exp-tab").length
  }));
  if (modalPqc.mode !== "pqc" || !modalPqc.src.includes("pqc-explainer.html") || modalPqc.tabCount !== 3) {
    console.error("FAIL test-solutions pqc explainer link", modalPqc);
    process.exit(1);
  }
  await page.evaluate(() => {
    window.__cpnSolutionsUI.closeExplainer();
    window.__cpnSolutionsUI.closeOverlay();
  });

  // Verify standalone solution-explainer.html in both pillar and outcome modes
  const expPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const expErrors = [];
  expPage.on("pageerror", err => expErrors.push(err.message));

  for (const pillar of ["connectivity", "workplaces", "ai-dc", "resilience"]) {
    await expPage.goto(`file://${explainerPath}?mode=pillar&pillar=${pillar}`, { waitUntil: "load", timeout: 30000 });
    const info = await expPage.evaluate(() => {
      const s = window.__cpnExplainerPlayer?.getSpec?.();
      return {
        id: s?.id,
        mode: s?.mode,
        scenes: s?.scenes?.length || 0,
        duration: s?.total_duration || 0,
        audio: s?.audio || ""
      };
    });
    if (info.id !== pillar || info.mode !== "pillar" || info.scenes !== 5 || info.duration < 25) {
      console.error("FAIL test-solutions pillar explainer", pillar, info);
      process.exit(1);
    }
  }

  await expPage.goto(`file://${explainerPath}?mode=outcome&id=flat-network-breach`, { waitUntil: "load", timeout: 30000 });
  const outInfo = await expPage.evaluate(() => {
    const s = window.__cpnExplainerPlayer?.getSpec?.();
    return { id: s?.id, mode: s?.mode, scenes: s?.scenes?.length || 0, duration: s?.total_duration || 0 };
  });
  if (outInfo.id !== "flat-network-breach" || outInfo.mode !== "outcome" || outInfo.scenes !== 5) {
    console.error("FAIL test-solutions outcome explainer", outInfo);
    process.exit(1);
  }
  await expPage.close();

  const lensLinks = await page.evaluate(async () => {
    window.setSolutionLens("campus-manual-ops");
    window.applyViewLevel("families");
    await new Promise(r => setTimeout(r, 500));
    window.applyFilters();
    window.applySolutionLensHighlight();
    let lit = 0;
    document.querySelectorAll("line.lv").forEach(el => {
      const op = parseFloat(el.getAttribute("stroke-opacity") || "0");
      const w = parseFloat(el.getAttribute("stroke-width") || "0");
      if (op >= 0.55 && w >= 1.5) lit++;
    });
    return { litAtLeast: lit };
  });
  if (lensLinks.litAtLeast < 1) {
    console.error("FAIL test-solutions lens links", lensLinks);
    process.exit(1);
  }

  if (pageErrors.length || expErrors.length) {
    console.error("FAIL test-solutions page errors", { pageErrors, expErrors });
    process.exit(1);
  }

  console.log(`OK test-solutions (${result.outcomeCount} outcomes, 4 narrated pillar explainers, PQC explainer wired, cinema player verified)`);
} finally {
  await browser.close();
}
