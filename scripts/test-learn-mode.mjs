#!/usr/bin/env node
/** Beginner Learn Mode, Plain English family & link explanations,
 *  5-step mental model strip, Day-1 Simulator scenario, and inline IT Glossary. */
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

  await page.goto(`file://${html}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => window.__cpnLearn && window.__cpnV2?.APP_VERSION, { timeout: 60000 });
  await page.waitForTimeout(350);

  // 1) Coverage: every NODES family has a Plain English entry + first-path beginner buttons present
  const coverage = await page.evaluate(() => {
    const L = window.__cpnLearn;
    const nodeIds = Object.keys(window.nodeById || {});
    const missing = nodeIds.filter(id => {
      const f = L.getFamilyPlain(id);
      return !f || !f.role || !f.plain || !f.without || !f.layer;
    });
    const fpLearn = !!document.querySelector('#first-path [data-fp="learn"]');
    const fpSim = !!document.querySelector('#first-path [data-fp="sim"]');
    return {
      totalNodes: nodeIds.length,
      missing,
      glossaryCount: L.GLOSSARY.length,
      layersCount: L.LAYERS.length,
      fpLearn,
      fpSim
    };
  });
  if (coverage.totalNodes < 40) errors.push(`expected >=40 families, got ${coverage.totalNodes}`);
  if (coverage.missing.length) errors.push(`missing Plain English for families: ${coverage.missing.join(", ")}`);
  if (coverage.glossaryCount < 50) errors.push(`expected >=50 glossary terms, got ${coverage.glossaryCount}`);
  if (coverage.layersCount !== 5) errors.push(`expected 5 mental-model layers, got ${coverage.layersCount}`);
  if (!coverage.fpLearn || !coverage.fpSim) errors.push("first-path missing beginner learn/sim actions");

  // 2) Entering Learn Mode from #first-path hides seller tools & shows 5-step Learn Strip
  await page.click('#first-path [data-fp="learn"]');
  await page.waitForTimeout(200);
  const learnOn = await page.evaluate(() => {
    const vis = (id) => {
      const el = document.getElementById(id);
      return !!el && getComputedStyle(el).display !== "none";
    };
    return {
      isLearn: window.__cpnLearn.isLearnMode(),
      classOn: document.documentElement.classList.contains("cpn-learn-mode"),
      stripVis: vis("learn-strip"),
      steps: document.querySelectorAll("#learn-strip .ls-step").length,
      plannerVis: vis("planner-btn"),
      guidedVis: vis("guided-btn"),
      studioVis: vis("design-studio-btn"),
      presentVis: vis("present-btn"),
      solutionsVis: vis("solutions-btn"),
      learnLabel: document.getElementById("learn-btn")?.textContent.trim()
    };
  });
  if (!learnOn.isLearn || !learnOn.classOn) errors.push("Learn Mode did not activate");
  if (!learnOn.stripVis) errors.push("Learn strip did not appear");
  if (learnOn.steps !== 5) errors.push(`expected 5 steps in Learn strip, got ${learnOn.steps}`);
  if (learnOn.plannerVis) errors.push("planner-btn should hide in Learn Mode");
  if (learnOn.guidedVis) errors.push("guided-btn should hide in Learn Mode");
  if (learnOn.studioVis) errors.push("design-studio-btn should hide in Learn Mode");
  if (learnOn.presentVis) errors.push("present-btn should hide in Learn Mode");
  if (!learnOn.solutionsVis) errors.push("solutions-btn should remain visible in Learn Mode");
  if (learnOn.learnLabel !== "Exit Learn") errors.push(`expected 'Exit Learn', got '${learnOn.learnLabel}'`);

  // 3) Clicking Step 2 ("Check ID") switches to Families & highlights identity families
  await page.click('#learn-strip [data-ls-layer="identity"]');
  await page.waitForTimeout(550);
  const stepCheck = await page.evaluate(() => {
    const ise = [...document.querySelectorAll("#gs g.nd")].find(el => el.__data__?.id === "ise");
    const nexus = [...document.querySelectorAll("#gs g.nd")].find(el => el.__data__?.id === "nexus");
    return {
      mode: window.getViewMode?.(),
      caption: document.querySelector("#learn-strip .ls-caption")?.textContent || "",
      iseLit: !!ise?.classList.contains("learn-lit"),
      nexusDim: !!nexus?.classList.contains("learn-dim"),
      nexusOpacity: nexus ? parseFloat(getComputedStyle(nexus).opacity) : 1
    };
  });
  if (stepCheck.mode !== "families") errors.push(`Step click should enter families view, got ${stepCheck.mode}`);
  if (!/Check ID/i.test(stepCheck.caption)) errors.push("Step caption did not render");
  if (!stepCheck.iseLit) errors.push("ISE should have .learn-lit class in Check ID step");
  if (!stepCheck.nexusDim || stepCheck.nexusOpacity > 0.3) errors.push(`Nexus should dim in Check ID step, got dim=${stepCheck.nexusDim} opacity=${stepCheck.nexusOpacity}`);
  await page.click('#learn-strip [data-ls-clear]');
  await page.waitForTimeout(150);

  // 4) Family panel shows Plain English box in Learn Mode + link hover shows plain explanation
  await page.evaluate(() => window.jumpTo("ise"));
  await page.waitForTimeout(400);
  const panelPlain = await page.evaluate(() => ({
    hasPlainBox: !!document.querySelector("#pbody .fam-plain-box"),
    role: document.querySelector("#pbody .fam-plain-role")?.textContent.trim() || "",
    without: document.querySelector("#pbody .fam-plain-without")?.textContent.trim() || "",
    togglePressed: document.querySelector("#pbody [data-plain-toggle]")?.getAttribute("aria-pressed")
  }));
  if (!panelPlain.hasPlainBox) errors.push("ISE panel missing Plain English box in Learn Mode");
  if (!/bouncer/i.test(panelPlain.role)) errors.push(`unexpected ISE plain role: ${panelPlain.role}`);
  if (!/Without it:/i.test(panelPlain.without)) errors.push("missing 'Without it:' explanation");
  if (panelPlain.togglePressed !== "true") errors.push("Plain English toggle should show pressed");

  // Switch back to Technical to verify inline acronym glossary tooltips work on technical descriptions
  await page.click('#pbody [data-plain-toggle]');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.jumpTo("secure-access"));
  await page.waitForTimeout(350);
  const glossaryHover = await page.evaluate(() => {
    const term = document.querySelector('#pbody .cpn-term[data-term="ZTNA"]') || document.querySelector("#pbody .cpn-term");
    if (!term) return { found: false };
    term.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const tip = document.getElementById("cpn-glossary-tip");
    return {
      found: true,
      term: term.dataset.term,
      tipShown: tip?.classList.contains("show"),
      tipText: tip?.textContent || ""
    };
  });
  if (!glossaryHover.found) errors.push("no inline .cpn-term acronyms highlighted in Secure Access panel");
  if (!glossaryHover.tipShown || !glossaryHover.tipText.includes("Analogy:")) {
    errors.push(`glossary popover failed to show for ${glossaryHover.term}`);
  }

  // 5) Link hover card includes Plain English explanation
  await page.evaluate(() => window.closePanel?.());
  await page.waitForTimeout(150);
  const linkPlain = await page.evaluate(() => {
    const line = [...document.querySelectorAll("line.lh")].find(el => {
      const r = el.getBoundingClientRect();
      return r.width > 10 && r.left > 80 && r.top > 100 && r.right < window.innerWidth - 40 && r.bottom < window.innerHeight - 40;
    });
    if (!line) return { found: false };
    const r = line.getBoundingClientRect();
    line.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, view: window }));
    const plain = document.querySelector("#link-why-card .lwc-plain");
    return { found: true, hidden: plain?.hidden, text: plain?.textContent || "" };
  });
  if (!linkPlain.found || linkPlain.hidden || !/How they work together/i.test(linkPlain.text)) {
    errors.push(`link hover card missing Plain English block: ${JSON.stringify(linkPlain)}`);
  }

  // 6) Day-1 Simulator scenario opens with 5 steps and Plain English captions
  await page.evaluate(() => {
    window.__cpnLearn.setLearnMode(true);
    window.__cpnSimulator.open({ scenario: "office-day1", mode: "with" });
  });
  await page.waitForTimeout(450);
  const simCheck = await page.evaluate(() => ({
    active: window.__cpnSimulator.isActive(),
    title: document.querySelector("#sim-hud-bot .sim-bot-title")?.textContent || "",
    steps: document.querySelectorAll("#sim-hud-bot .sim-step-card").length,
    text: document.querySelector("#sim-hud-bot")?.textContent || "",
    glossaryTerms: document.querySelectorAll("#sim-hud-bot .cpn-term").length
  }));
  if (!simCheck.active) errors.push("Day-1 simulator did not activate");
  if (!/Cloud App at Work/i.test(simCheck.title)) errors.push(`unexpected Day-1 sim title: ${simCheck.title}`);
  if (simCheck.steps !== 5) errors.push(`expected 5 Day-1 steps, got ${simCheck.steps}`);
  if (!/network bouncer/i.test(simCheck.text)) errors.push("Day-1 sim did not use Plain English captions in Learn Mode");
  if (simCheck.glossaryTerms < 1) errors.push("Day-1 sim did not annotate acronyms with glossary tooltips");
  await page.evaluate(() => window.__cpnSimulator.close());

  // 7) Searchable IT Glossary modal filters accurately
  await page.evaluate(() => window.__cpnLearn.openGlossary("ZTNA"));
  await page.waitForTimeout(150);
  const gmCheck = await page.evaluate(() => ({
    shown: document.getElementById("cpn-glossary-modal")?.classList.contains("show"),
    cards: document.querySelectorAll("#cpn-glossary-modal .gm-card").length,
    first: document.querySelector("#cpn-glossary-modal .gm-card-term")?.textContent || ""
  }));
  if (!gmCheck.shown || gmCheck.cards < 1 || gmCheck.first !== "ZTNA") {
    errors.push(`Glossary modal filter failed: ${JSON.stringify(gmCheck)}`);
  }
  await page.keyboard.press("Escape");

  // 8) URL ?learn=1 activates Learn Mode directly
  const urlPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await urlPage.goto(`file://${html}?learn=1`, { waitUntil: "load", timeout: 60000 });
  await urlPage.waitForFunction(() => window.__cpnLearn && window.__cpnV2?.APP_VERSION, { timeout: 60000 });
  const fromUrl = await urlPage.evaluate(() => ({
    learn: window.__cpnLearn.isLearnMode(),
    present: !!window.__CPN_PRESENT_MODE
  }));
  if (!fromUrl.learn || fromUrl.present) errors.push(`?learn=1 failed: ${JSON.stringify(fromUrl)}`);
  await urlPage.close();
} finally {
  await browser.close();
}

if (errors.length) {
  console.error("FAIL test-learn-mode\n - " + errors.join("\n - "));
  process.exit(1);
}
console.log("PASS: Learn Mode, Plain English cards & links, Day-1 Simulator, and IT Glossary");
