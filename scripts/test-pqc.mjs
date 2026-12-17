#!/usr/bin/env node
/** Post-quantum (PQC) readiness layer: public-source data, use case, facet,
 *  search, and detail panels. Sources are public Cisco/NSA documents only. */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const errors = [];

// Copy must not carry internal-only material, deck-only hardware claims, or
// unsourced timing. (Public product names like RoomOS are fine.)
const BANNED = [/XMSS/i, /\b2033\b/, /Tell your customers/i, /Advantage\+/, /baked into hardware/i, /quantum-resistant security/i, /Boot ROM/i, /Nvidia/i, /SoC/];
const pqcModule = fs.readFileSync(path.join(root, "assets/cpn-pqc.js"), "utf8");
for (const re of BANNED) if (re.test(pqcModule)) errors.push(`assets/cpn-pqc.js: banned/unsourced copy matches ${re}`);
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const re of [/Tell your customers/i, /Post-quantum crypto included in Advantage/i]) {
  if (re.test(index)) errors.push(`index.html: banned copy matches ${re}`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  page.on("pageerror", e => errors.push(`app pageerror: ${e.message}`));
  await page.goto(`file://${path.join(root, "index.html")}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => window.__cpnPQC && window.__cpnProblems && window.__cpnV2?.APP_VERSION, { timeout: 60000 });

  const model = await page.evaluate(() => {
    const P = window.__cpnProblems;
    const Q = window.__cpnPQC;
    const prob = P.getProblem("pqc-readiness");
    const famIds = Object.keys(Q.ROADMAP);
    return {
      problem: !!prob,
      problemFamiliesExist: prob ? prob.families.every(f => !!window.nodeById[f]) : false,
      problemFamiliesCoverRoadmap: famIds.every(f => (prob?.families || []).includes(f)),
      roadmapFamiliesExist: famIds.every(f => !!window.nodeById[f]),
      useCaseOnFamilies: famIds.concat(["cisco-iq"]).every(f => (window.nodeById[f]?.useCases || []).includes("Post-Quantum Readiness")),
      useCaseInDropdown: [...document.querySelectorAll("#ucs option")].some(o => o.value === "Post-Quantum Readiness"),
      problemSourceOk: /^https:\/\/([a-z0-9-]+\.)*cisco\.com\//.test(prob?.proof?.sourceUrl || ""),
      problemCopyClean: (() => {
        const text = JSON.stringify(prob || {});
        return !/XMSS|2033|Tell your customers|Advantage\+|Nvidia|Boot ROM|baked into hardware|quantum-resistant security/i.test(text);
      })(),
      notesSourceOk: Object.values(Q.NOTES).every(n => /^https:\/\/(www\.)?(cisco\.com|media\.defense\.gov)\//.test(n.sourceUrl)),
      statusDec: Q.status("secure-routers") === "dec",
      status2027: Q.status("sf-branch") === "2027",
      statusNone: Q.status("ucs") === "none",
      statusAssess: Q.status("cisco-iq") === "assess",
      searchPostQuantum: Q.matches("secure-routers", "post-quantum") && !Q.matches("ucs", "post-quantum"),
      c9610Clean: !/quantum/i.test(window.prodById["c9610"]?.desc || ""),
      c9350Desc: /post-quantum MACsec/.test(window.prodById["c9350"]?.desc || ""),
      sr8400Soft: /post-quantum security support/.test(window.prodById["sr-8400"]?.desc || ""),
      capabilities: (Q.CAPABILITIES || []).map(c => c.title),
      whyRouting: /offices, branches, and data centers/i.test(Q.WHY?.["secure-routers"] || ""),
      whyWireless: /controllers/i.test(Q.WHY?.["catalyst-wireless"] || ""),
      whySase: /identities/i.test(Q.WHY?.["secure-access"] || ""),
      faqStandards: (Q.FAQ || []).some(t => /FIPS 203/.test(t) && /FIPS 204/.test(t) && /FIPS 205/.test(t)),
      faqNoDate: (Q.FAQ || []).some(t => /no agreed arrival date/i.test(t)),
      faqAiStressTest: (Q.FAQ || []).some(t => /2\^1000/.test(t) && /NSA, CISA, and ONCD/.test(t)),
      faqChromeCutoff: (Q.FAQ || []).some(t => /March 15, 2027/.test(t) && /ECDSA P-256/.test(t)),
      faqCryptoAgility: (Q.FAQ || []).some(t => /crypto agility/i.test(t) && /Cisco Live Protect/.test(t)),
      blogSourceOk: /^https:\/\/blogs\.cisco\.com\/security\/ai-just-stress-tested-post-quantum-cryptography-dont-pause-accelerate$/.test(Q.SOURCES?.blogAiStressTest || ""),
      saseInProblem: ["secure-access", "umbrella"].every(f => (prob?.families || []).includes(f)),
      saseUseCase: ["secure-access", "umbrella"].every(f => (window.nodeById[f]?.useCases || []).includes("Post-Quantum Readiness")),
      guideOnProblem: /Boot with trust/.test(JSON.stringify(prob?.guide || [])) && /FIPS 203/.test(JSON.stringify(prob?.guide || []))
    };
  });

  if (!model.problem) errors.push("problem pqc-readiness missing");
  if (!model.problemFamiliesExist) errors.push("pqc problem references unknown family ids");
  if (!model.problemFamiliesCoverRoadmap) errors.push("pqc problem must include every roadmap family");
  if (!model.roadmapFamiliesExist) errors.push("roadmap references unknown family ids");
  if (!model.useCaseOnFamilies) errors.push("Post-Quantum Readiness use case missing on a mapped family");
  if (!model.useCaseInDropdown) errors.push("Post-Quantum Readiness not in use-case dropdown");
  if (!model.problemSourceOk) errors.push("pqc problem sourceUrl must be a public cisco.com URL");
  if (!model.problemCopyClean) errors.push("pqc problem copy contains deck-only or unsourced claims");
  if (!model.notesSourceOk) errors.push("product PQC notes must cite public cisco.com or NSA sources");
  if (!model.statusDec || !model.status2027 || !model.statusNone || !model.statusAssess) errors.push("status() classification wrong");
  if (!model.searchPostQuantum) errors.push("PQC search matching wrong");
  if (!model.c9610Clean) errors.push("C9610 must not claim quantum-resistant security");
  if (!model.c9350Desc) errors.push("C9350 description should use the documented MACsec PQC wording");
  if (!model.sr8400Soft) errors.push("SR 8400 description should say post-quantum security support");
  const caps = ["Boot with trust", "Keep communications confidential", "Assess and prioritize", "Modernize in phases"];
  if (caps.some((t, i) => model.capabilities[i] !== t)) errors.push("PQC overview capabilities missing or out of order");
  if (!model.whyRouting || !model.whyWireless || !model.whySase) errors.push("area guidance missing for routing, wireless, or secure access");
  if (!model.faqStandards || !model.faqNoDate) errors.push("PQC FAQ facts from the Cisco overview missing");
  if (!model.faqAiStressTest || !model.faqChromeCutoff || !model.faqCryptoAgility || !model.blogSourceOk) errors.push("PQC Dec 2026 Cisco Security blog guidance missing");
  if (!model.saseInProblem || !model.saseUseCase) errors.push("Secure Access and Umbrella should be in the PQC problem");
  if (!model.guideOnProblem) errors.push("PQC problem should show the overview capabilities and FIPS standards");

  // Facet: PQC roadmap = Dec 2026 target narrows families and products.
  const facet = await page.evaluate(() => {
    facetState.pqc.clear();
    facetState.pqc.add("dec");
    const decSR = familyNodeVisible(nodeById["secure-routers"]);
    const decUcs = familyNodeVisible(nodeById["ucs"]);
    const decProducts = PRODUCTS.filter(p => p.family === "secure-routers" && productMatchesFilters(p)).length;
    const ucsProducts = PRODUCTS.filter(p => p.family === "ucs" && productMatchesFilters(p)).length;
    facetState.pqc.clear();
    facetState.pqc.add("none");
    const noneUcs = familyNodeVisible(nodeById["ucs"]);
    const noneSR = familyNodeVisible(nodeById["secure-routers"]);
    facetState.pqc.clear();
    applyFilters();
    return { decSR, decUcs, decProducts, ucsProducts, noneUcs, noneSR };
  });
  if (!facet.decSR || facet.decUcs) errors.push("PQC Dec-2026 facet: secure-routers should pass, ucs should not");
  if (facet.decProducts < 1 || facet.ucsProducts !== 0) errors.push("PQC facet: products not filtered as expected");
  if (!facet.noneUcs || facet.noneSR) errors.push("PQC 'not on roadmap' facet: ucs should pass, secure-routers should not");

  // Panels: family block and product note render with public sources.
  const panels = await page.evaluate(async () => {
    document.querySelector('[data-vm="families"]')?.click();
    await new Promise(r => setTimeout(r, 300));
    window.jumpTo("secure-routers");
    await new Promise(r => setTimeout(r, 400));
    const fam = document.querySelector("#pbody .pqc-sec");
    const famText = fam?.textContent || "";
    const famLinks = [...(fam?.querySelectorAll("a") || [])].map(a => a.href);
    const famCard = !!document.querySelector("#pbody .fam-card");
    const roadmapHidden = document.getElementById("fam-pqc-rest")?.hasAttribute("hidden") === true;
    showProductDetail("sr-8100");
    await new Promise(r => setTimeout(r, 200));
    const prod = document.querySelector("#pbody .pqc-sec");
    showProductDetail("ucs-x210c");
    await new Promise(r => setTimeout(r, 200));
    const none = document.querySelector("#pbody .pqc-sec");
    return {
      famBlock: !!fam,
      famHasRoadmap: /Dec 2026/.test(famText) && /Jun 2027/.test(famText),
      famHasIqLink: famLinks.some(h => /cisco-iq/.test(h)),
      famHasBlogLink: famLinks.some(h => /blogs\.cisco\.com\/security\/ai-just-stress-tested-post-quantum-cryptography-dont-pause-accelerate/.test(h)),
      famHasAsOf: /As of December 17, 2026/.test(famText),
      famHasCaveat: /does not establish support across a product family/i.test(famText),
      famHasCapabilities: /Boot with trust/.test(famText) && /Modernize in phases/.test(famText),
      famCard,
      roadmapHidden,
      prodBlock: !!prod && /SSH|PQC/.test(prod.textContent || ""),
      noneBlock: !none
    };
  });
  if (!panels.famBlock) errors.push("family panel: PQC block missing for secure-routers");
  if (!panels.famHasRoadmap) errors.push("family panel: roadmap dates missing");
  if (!panels.famHasIqLink) errors.push("family panel: Cisco IQ assessment link missing");
  if (!panels.famHasBlogLink) errors.push("family panel: Cisco Security blog link missing");
  if (!panels.famHasAsOf) errors.push("family panel: as-of date missing");
  if (!panels.famHasCaveat) errors.push("family panel: family-level support caveat missing");
  if (!panels.famHasCapabilities) errors.push("family panel: four PQC capabilities missing");
  if (!panels.famCard) errors.push("family panel: card missing");
  if (!panels.roadmapHidden) errors.push("family panel: roadmap should start closed");
  if (!panels.prodBlock) errors.push("product panel: sr-8100 PQC note missing");
  if (!panels.noneBlock) errors.push("product panel: UCS X210c should show no PQC note");

  // Standalone PQC Studio overlay: verify Dec 2026 blog guidance, links, and interactive explainer modal.
  const studio = await page.evaluate(() => {
    window.__cpnPqcStudio?.open?.({ step: 0 });
    const ov = document.getElementById("pqc-ov");
    const txt = ov?.textContent || "";
    const links = [...(ov?.querySelectorAll("a") || [])].map(a => a.href);
    const hasTopBtn = !!document.getElementById("pqcs-explainer-btn");
    const hasNoteCta = !!ov?.querySelector("[data-pqcs-open-explainer]");
    return {
      mounted: !!ov,
      hasTopBtn,
      hasNoteCta,
      hasDontPause: /Don't pause\. Accelerate/i.test(txt) && /NSA, CISA, and ONCD/.test(txt),
      hasChromeDate: /March 15, 2027/.test(txt) && /ECDSA P-256/.test(txt),
      hasCbomPlan: /CBOM/.test(txt) && /90-day execution plan/i.test(txt) && /Cisco Live Protect/.test(txt),
      hasBlogLink: links.some(h => /blogs\.cisco\.com\/security\/ai-just-stress-tested-post-quantum-cryptography-dont-pause-accelerate/.test(h)),
      hasStandaloneLink: links.some(h => /pqc-explainer\.html/.test(h))
    };
  });
  if (!studio.mounted || !studio.hasTopBtn || !studio.hasNoteCta || !studio.hasDontPause || !studio.hasChromeDate || !studio.hasCbomPlan || !studio.hasBlogLink || !studio.hasStandaloneLink) {
    errors.push(`PQC Studio overlay missing expected Dec 2026 blog guidance or explainer launch controls: ${JSON.stringify(studio)}`);
  }

  // Open embedded explainer modal and confirm pqc-explainer.html loads cleanly & tears down on close.
  await page.click("#pqcs-explainer-btn");
  await page.waitForFunction(() => document.getElementById("pqcs-explainer-modal")?.classList.contains("open"), { timeout: 10000 });
  const explainerFrame = page.frameLocator("#pqcs-explainer-frame");
  await explainerFrame.locator("#start-overlay").waitFor({ state: "visible", timeout: 15000 });
  const frameSceneCount = await explainerFrame.locator(".scene").count();
  if (frameSceneCount !== 7) errors.push(`pqc-explainer.html expected 7 scenes, got ${frameSceneCount}`);
  await page.click("#pqcs-explainer-close");
  await page.waitForFunction(() => !document.getElementById("pqcs-explainer-modal")?.classList.contains("open"), { timeout: 5000 });
  const clearedSrc = await page.evaluate(() => document.getElementById("pqcs-explainer-frame")?.getAttribute("src") || "");
  if (clearedSrc !== "about:blank") errors.push(`explainer iframe src should reset to about:blank on close, got ${clearedSrc}`);
  await page.evaluate(() => window.__cpnPqcStudio?.close?.());

  // Search: typing a PQC term surfaces families.
  await page.evaluate(() => { document.getElementById("search").value = ""; });
  await page.fill("#search", "post-quantum");
  await page.waitForTimeout(300);
  const hits = await page.$$eval("#sr .sri", els => els.map(e => e.textContent));
  if (!hits.some(t => /Secure Router|Secure Firewall|Cisco IQ|Catalyst/i.test(t))) errors.push("search 'post-quantum' returned no PQC families");
} catch (e) {
  errors.push(`fatal: ${e.message}`);
} finally {
  await browser.close();
}

if (errors.length) {
  console.error("❌ PQC layer test FAILED:\n - " + errors.join("\n - "));
  process.exit(1);
}
console.log("✅ PQC layer test passed");
