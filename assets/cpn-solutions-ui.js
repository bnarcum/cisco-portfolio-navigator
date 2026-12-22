/**
 * Solutions Workspace UI — full-bleed master-detail Cisco Obsidian workspace
 * with pillar-grouped outcome rail, interactive layered architecture cards,
 * live account plan sync, dCloud lab cross-links, and graph lens hooks.
 */
(function () {
  "use strict";

  let activeFilter = "all";
  let activeProblemId = null;
  let visibleIds = [];

  function api() { return window.__cpnSolutions; }
  function P() { return window.__cpnProblems; }
  function ctx() { return typeof window.__cpnSolutionsContext === "function" ? window.__cpnSolutionsContext() : { products: [], stack: new Set() }; }

  function escapeHtml(s) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function ov() { return document.getElementById("solutions-ov"); }

  const PILLAR_META = {
    connectivity: { label: "Connectivity", color: "#02c8ff", order: 1 },
    workplaces: { label: "Workplaces", color: "#2dce5c", order: 2 },
    "ai-dc": { label: "AI & Data Center", color: "#5b8cff", order: 3 },
    resilience: { label: "Resilience & Ops", color: "#ff9000", order: 4 },
    other: { label: "Portfolio", color: "#02c8ff", order: 5 }
  };

  const CAT_DOT = {
    networking: "oc-dot-net",
    security: "oc-dot-sec",
    collaboration: "oc-dot-col",
    observability: "oc-dot-obs",
    computing: "oc-dot-com"
  };

  const CAT_HEX = {
    networking: "#02c8ff",
    security: "#ff007f",
    collaboration: "#34d399",
    observability: "#ff9000",
    computing: "#5b8cff"
  };

  function stripOuterQuotes(s) {
    return String(s ?? "").trim().replace(/^[""“”']+|[""“”']+$/g, "").trim();
  }

  function orbitDotsHtml(familyIds) {
    const max = 7;
    const dots = [];
    (familyIds || []).forEach(fid => {
      const node = window.nodeById && window.nodeById[fid];
      const cls = CAT_DOT[(node && node.category) || "networking"] || "oc-dot-net";
      dots.push(`<span class="${cls}" title="${escapeHtml(node?.name || fid)}"></span>`);
    });
    if (dots.length <= max) return `<span class="oc-orbit" aria-hidden="true">${dots.join("")}</span>`;
    const rest = dots.length - (max - 1);
    return `<span class="oc-orbit" aria-hidden="true">${dots.slice(0, max - 1).join("")}<span class="oc-dot-more">+${rest}</span></span>`;
  }

  function modelCountForFamily(fid) {
    const products = ctx().products || [];
    let n = 0;
    for (let i = 0; i < products.length; i++) {
      if (products[i].family === fid) n++;
    }
    return n;
  }

  function isInAccountStack(fid) {
    const s = ctx().stack;
    return !!(s && typeof s.has === "function" && s.has(fid));
  }

  function matchingDcloudLabs(familyIds, limit = 3) {
    const entries = window.DCLOUD_ENTRIES || [];
    if (!entries.length || !familyIds.length) return [];
    const famSet = new Set(familyIds);
    const scored = entries
      .map(e => {
        const overlap = (e.families || []).filter(f => famSet.has(f)).length;
        return { e, score: overlap * 10 + (e.demoType === "instant" ? 2 : 0) + (e.primary ? 1 : 0) };
      })
      .filter(x => x.score >= 10)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(x => x.e);
  }

  function openOverlay(initialProblemId) {
    const el = ov();
    if (!el) return;
    // Close Timelines, Post-Quantum & Guided Plan if open so workspaces never stack awkwardly
    window.__cpnPqcStudio?.close?.();
    window.CPN_RefreshTimeline?.close?.();
    window.CPN_AcquisitionTimeline?.close?.();
    window.closeGuidedWizard?.(false);
    el.classList.add("open");
    el.classList.remove("mobile-detail");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("solutions-open");
    document.getElementById("solutions-btn")?.classList.add("active");
    if (initialProblemId) activeProblemId = initialProblemId;
    renderCatalog();
    window.__cpnDeepLink?.syncUrl?.();
  }

  function closeOverlay() {
    const el = ov();
    if (!el || !el.classList.contains("open")) return;
    el.classList.remove("open", "mobile-detail");
    el.setAttribute("aria-hidden", "true");
    document.body.classList.remove("solutions-open");
    document.getElementById("solutions-btn")?.classList.remove("active");
    window.__cpnDeepLink?.syncUrl?.();
  }

  function selectOutcome(problemId, opts = {}) {
    if (!problemId) return;
    activeProblemId = problemId;
    document.querySelectorAll("#sol-outcome-grid .oc-card").forEach(btn => {
      const on = btn.getAttribute("data-problem-id") === problemId;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (opts.scrollRail) {
      document.querySelector(`#sol-outcome-grid .oc-card[data-problem-id="${CSS.escape(problemId)}"]`)?.scrollIntoView({ block: "nearest" });
    }
    if (opts.mobileAdvance) {
      ov()?.classList.add("mobile-detail");
    }
    renderDetail(problemId);
    window.__cpnDeepLink?.syncUrl?.();
  }

  function updateFilterCounts() {
    if (!api()) return;
    const all = api().listOutcomes();
    const counts = { all: all.length };
    all.forEach(o => { counts[o.filterId] = (counts[o.filterId] || 0) + 1; });
    document.querySelectorAll(".sol-fchip").forEach(chip => {
      const key = chip.dataset.filter || "all";
      const base = chip.dataset.label || chip.textContent.replace(/\s+\d+$/, "").trim();
      chip.dataset.label = base;
      const n = counts[key] ?? 0;
      chip.innerHTML = `${escapeHtml(base)} <span class="sol-fcnt">${n}</span>`;
    });
  }

  function cardHtml(o) {
    const pillarKey = o.pillar && PILLAR_META[o.pillar] ? o.pillar : "other";
    const famWord = o.familyCount === 1 ? "family" : "families";
    const meta = `${o.familyCount} ${famWord}${o.bundlePrimary ? " · " + escapeHtml(o.bundlePrimary) : ""}`;
    const cleanSym = stripOuterQuotes(o.symptom);
    const isAct = o.id === activeProblemId;
    return `
      <button type="button" class="oc-card${isAct ? " active" : ""}" data-problem-id="${escapeHtml(o.id)}" data-pillar="${escapeHtml(pillarKey)}" aria-selected="${isAct ? "true" : "false"}">
        <div class="oc-outcome">${escapeHtml(o.outcome)}</div>
        <div class="oc-symptom">"${escapeHtml(cleanSym)}"</div>
        <div class="oc-foot">
          <span class="oc-meta">${meta}</span>
          ${orbitDotsHtml(o.familyIds)}
        </div>
      </button>`;
  }

  function renderCatalog() {
    const grid = document.getElementById("sol-outcome-grid");
    if (!grid || !api()) return;
    updateFilterCounts();
    const q = (document.getElementById("sol-search")?.value || "").trim().toLowerCase();
    const items = api().listOutcomes().filter(o => {
      if (activeFilter !== "all" && o.filterId !== activeFilter) return false;
      if (!q) return true;
      const famNames = (o.familyIds || []).map(fid => window.nodeById?.[fid]?.name || fid);
      const hay = [o.outcome, o.symptom, o.bundlePrimary, ...(o.useCases || []), ...famNames].join(" ").toLowerCase();
      return hay.includes(q);
    });

    const pill = document.getElementById("sol-count-pill");
    if (pill) pill.textContent = `${items.length} outcome${items.length === 1 ? "" : "s"}`;

    if (!items.length) {
      visibleIds = [];
      grid.innerHTML = `<div class="sol-empty">
        <h4>No matching outcomes</h4>
        <p>Try a broader keyword, product family, or switch back to All pillars.</p>
        <button type="button" class="sol-act ghost" id="sol-reset-filter">Reset filters</button>
      </div>`;
      const root = document.getElementById("sol-detail-root");
      if (root) {
        root.innerHTML = `<div class="sol-empty" style="margin-top:40px">
          <h4>No solution selected</h4>
          <p>Clear your search or choose a Cisco pillar above to explore solution architectures.</p>
        </div>`;
      }
      document.getElementById("sol-reset-filter")?.addEventListener("click", () => {
        const inp = document.getElementById("sol-search");
        if (inp) inp.value = "";
        activeFilter = "all";
        document.querySelectorAll(".sol-fchip").forEach(c => c.classList.toggle("on", c.dataset.filter === "all"));
        renderCatalog();
      });
      return;
    }

    // Group by pillar cleanly when viewing All without a search query
    const grouped = activeFilter === "all" && !q;
    let html = "";
    visibleIds = [];
    if (grouped) {
      const buckets = new Map();
      items.forEach(o => {
        const k = o.pillar && PILLAR_META[o.pillar] ? o.pillar : "other";
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(o);
      });
      const orderedKeys = [...buckets.keys()].sort((a, b) => (PILLAR_META[a]?.order || 9) - (PILLAR_META[b]?.order || 9));
      orderedKeys.forEach(k => {
        const list = buckets.get(k);
        const pm = PILLAR_META[k] || PILLAR_META.other;
        list.forEach(o => visibleIds.push(o.id));
        html += `<div class="sol-rail-group">
          <span class="sol-rail-group-dot" style="background:${pm.color}"></span>
          <span>${escapeHtml(pm.label)}</span>
          <span class="sol-rail-group-cnt">${list.length}</span>
        </div>` + list.map(cardHtml).join("");
      });
    } else {
      visibleIds = items.map(o => o.id);
      html = items.map(cardHtml).join("");
    }

    grid.innerHTML = html;
    grid.querySelectorAll("[data-problem-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        selectOutcome(btn.getAttribute("data-problem-id"), { mobileAdvance: true });
      });
    });

    // Ensure an outcome is always active in the right architecture stage
    if (!activeProblemId || !visibleIds.includes(activeProblemId)) {
      selectOutcome(visibleIds[0]);
    } else {
      selectOutcome(activeProblemId);
    }
  }

  function renderDetail(problemId) {
    const o = api()?.getOutcome(problemId);
    const root = document.getElementById("sol-detail-root");
    if (!o || !root) return;

    const pillarKey = o.pillar && PILLAR_META[o.pillar] ? o.pillar : "other";
    const proof = o.proof;
    const proofHtml = proof && (proof.before || proof.after) ? `
      <div class="ba-row">
        <div class="ba-box ba-before"><div class="ba-lbl">Before</div>${escapeHtml(proof.before || "—")}</div>
        <div class="ba-arrow" aria-hidden="true">→</div>
        <div class="ba-box ba-after"><div class="ba-lbl">After</div>${escapeHtml(proof.after || "—")}</div>
      </div>` : "";

    const usePlain = !!window.__cpnLearn?.isPlainEnglish?.();
    const layersHtml = o.layers.map((layer, idx) => {
      const connector = idx > 0 ? `<div class="sol-tier-connector" aria-hidden="true"></div>` : "";
      const cards = layer.rows.map(r => {
        const models = modelCountForFamily(r.familyId);
        const inPlan = isInAccountStack(r.familyId);
        const catColor = CAT_HEX[r.category] || "#02c8ff";
        const plainInfo = window.__cpnLearn?.getFamilyPlain?.(r.familyId);
        const descText = (usePlain && plainInfo?.plain) ? plainInfo.plain : r.shortDesc;
        const roleTag = (usePlain && plainInfo?.role) ? `<span class="sol-role-pill">${escapeHtml(plainInfo.role)}</span>` : "";
        return `
          <article class="sol-node-card" style="--node-cat:${catColor}">
            <div class="sol-node-top">
              <div class="sol-node-name">
                <span>${escapeHtml(r.name)}</span>
                ${roleTag}
                ${r.core ? '<span class="tag-core">CORE</span>' : ""}
                ${inPlan ? '<span class="tag-inplan">In account ✓</span>' : ""}
              </div>
              ${models ? `<span class="sol-node-models">${models} model${models === 1 ? "" : "s"}</span>` : ""}
            </div>
            <div class="sol-node-desc">${escapeHtml(descText)}</div>
            <div class="sol-node-foot">
              <button type="button" class="sol-node-btn" data-inspect-family="${escapeHtml(r.familyId)}">Inspect family →</button>
              <button type="button" class="sol-node-btn sol-node-btn--plan${inPlan ? " added" : ""}" data-plan-family="${escapeHtml(r.familyId)}">${inPlan ? "✓ In account" : "+ Add to account"}</button>
            </div>
          </article>`;
      }).join("");
      return `${connector}
        <section class="sol-tier">
          <div class="layer-h ${escapeHtml(layer.key)}">
            <span class="bar"></span>
            <span>${escapeHtml(layer.label)}</span>
            <span class="layer-h-cnt">${layer.rows.length} ${layer.rows.length === 1 ? "family" : "families"}</span>
          </div>
          <div class="sol-node-grid">${cards}</div>
        </section>`;
    }).join("");

    const labs = matchingDcloudLabs(o.familyIds, 3);
    const labsHtml = labs.length
      ? `<div class="sol-lab-list">${labs.map(e => {
          const url = typeof window.dcloudPrimaryUrl === "function" ? window.dcloudPrimaryUrl(e) : (e.url || "#");
          const kind = e.demoType === "instant" ? "Instant Demo" : "Scheduled";
          const meta = [kind, e.duration].filter(Boolean).join(" · ");
          return `<div class="sol-lab-row">
            <div class="sol-lab-copy">
              <div class="sol-lab-name">${escapeHtml(e.linkLabel || e.name)}</div>
              <div class="sol-lab-meta">${escapeHtml(meta)}</div>
            </div>
            <a class="sol-lab-go" href="${escapeHtml(url)}" target="_blank" rel="noopener" data-sol-lab="${escapeHtml(e.id)}">Launch ↗</a>
          </div>`;
        }).join("")}</div>`
      : `<div class="sol-ctx-body">Browse all 36 Cisco dCloud Instant &amp; Scheduled labs in Resources.</div>`;

    const allInPlan = o.familyIds.every(fid => isInAccountStack(fid));

    root.innerHTML = `
      <button type="button" class="sol-mobile-back" id="sol-mobile-back">← All outcomes</button>

      <section class="sol-hero" data-pillar="${escapeHtml(pillarKey)}">
        <div class="sol-hero-top">
          <div class="sol-hero-tags">
            <span class="sol-pillar-pill">${escapeHtml(o.pillarLabel)}</span>
            <span class="sol-pkg-pill">${o.familyIds.length} ${o.familyIds.length === 1 ? "family" : "families"} · ${o.layers.length} ${o.layers.length === 1 ? "tier" : "tiers"}</span>
            ${o.bundleName ? `<span class="sol-pkg-pill">${escapeHtml(o.bundleName)}</span>` : ""}
          </div>
          <div class="sol-hero-actions">
            <button type="button" class="sol-act primary" data-action="graph-lens">Show on live graph →</button>
            <button type="button" class="sol-act secondary" data-action="simulate-outcome">▶ Simulate Live</button>
            <button type="button" class="sol-act secondary" data-action="launch-ds">Design Studio 3D →</button>
            <button type="button" class="sol-act ghost" data-action="open-hub">Open anchor family</button>
            <button type="button" class="sol-act ghost" data-action="add-plan">${allInPlan ? "✓ In account" : "+ Add to account"}</button>
          </div>
        </div>
        <h3 class="sol-hero-title">${escapeHtml(o.outcome)}</h3>
        <p class="compose-quote">Customer symptom: <em>"${escapeHtml(stripOuterQuotes(o.symptom))}"</em></p>
        ${proofHtml}
      </section>

      <section>
        <div class="sol-section-hdr">
          <span class="sol-section-lbl">Solution Architecture · Layered Composition</span>
          <span class="sol-section-hint">Click any family card to inspect models on the live canvas</span>
        </div>
        <div class="sol-arch">${layersHtml}</div>
      </section>

      <section class="sol-context-grid">
        <div class="sol-ctx-card">
          <div class="sol-ctx-title">
            <span>Package &amp; Use Cases</span>
          </div>
          <div class="sol-ctx-body">
            ${o.bundleName ? `<div><strong>${escapeHtml(o.bundleName)}</strong></div>` : ""}
            ${o.bundleDesc ? `<div style="margin-top:4px">${escapeHtml(o.bundleDesc)}</div>` : ""}
          </div>
          ${o.useCases.length ? `<div class="sol-uc-chips">${o.useCases.map(u => `<span class="sol-uc-chip">${escapeHtml(u)}</span>`).join("")}</div>` : ""}
          <div class="sol-disclaimer">${escapeHtml(P()?.DISCLAIMER || "")}</div>
        </div>

        <div class="sol-ctx-card">
          <div class="sol-ctx-title">
            <span>Related dCloud Hands-On Labs</span>
            <button type="button" class="sol-ctx-link" id="sol-open-dcloud">Browse all labs →</button>
          </div>
          ${labsHtml}
        </div>
      </section>`;

    document.getElementById("sol-mobile-back")?.addEventListener("click", () => {
      ov()?.classList.remove("mobile-detail");
    });

    root.querySelectorAll("[data-inspect-family]").forEach(btn => {
      btn.addEventListener("click", () => {
        const fid = btn.getAttribute("data-inspect-family");
        closeOverlay();
        if (typeof window.jumpTo === "function") window.jumpTo(fid, { closePanel: false });
      });
    });

    root.querySelectorAll("[data-plan-family]").forEach(btn => {
      btn.addEventListener("click", () => {
        const fid = btn.getAttribute("data-plan-family");
        if (typeof window.addToStack === "function") {
          window.addToStack(fid, "node");
          renderDetail(o.id);
        }
      });
    });

    root.querySelector('[data-action="add-plan"]')?.addEventListener("click", () => {
      addSolutionToPlan(o.id);
    });

    root.querySelector('[data-action="graph-lens"]')?.addEventListener("click", () => {
      activateGraphLens(o.id);
    });

    root.querySelector('[data-action="simulate-outcome"]')?.addEventListener("click", () => {
      closeOverlay();
      if (window.__cpnSimulator?.openForSolution) {
        window.__cpnSimulator.openForSolution(o);
      } else {
        window.__cpnSimulator?.open?.({ scenario: "ransomware", mode: "with" });
      }
    });

    root.querySelector('[data-action="launch-ds"]')?.addEventListener("click", () => {
      closeOverlay();
      document.getElementById("design-studio-btn")?.click();
    });

    root.querySelector('[data-action="open-hub"]')?.addEventListener("click", () => {
      if (!o.hubFamilyId) return;
      closeOverlay();
      activateGraphLens(o.id);
      if (typeof window.jumpTo === "function") window.jumpTo(o.hubFamilyId);
    });

    root.querySelectorAll("[data-sol-lab]").forEach(a => {
      a.addEventListener("click", () => window.dcloudMarkLabDone?.(a.getAttribute("data-sol-lab"), true));
    });

    document.getElementById("sol-open-dcloud")?.addEventListener("click", () => {
      window.openDcloudBrowser?.({ query: window.nodeById?.[o.hubFamilyId]?.name || "" });
    });

    window.__cpnLearn?.annotateGlossary?.(root);
  }

  function addSolutionToPlan(problemId) {
    const o = api()?.getOutcome(problemId);
    if (!o || typeof window.addToStack !== "function") return;
    o.familyIds.forEach(fid => window.addToStack(fid, "node"));
    renderDetail(problemId);
    if (typeof window.openPlanner === "function") {
      window.openPlanner();
    } else if (typeof window.togglePlanner === "function") {
      window.togglePlanner(true);
    }
  }

  function activateGraphLens(problemId) {
    closeOverlay();
    if (typeof window.setSolutionLens === "function") window.setSolutionLens(problemId);
    if (typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
    }
    setTimeout(() => {
      if (typeof window.applyFilters === "function") window.applyFilters();
      if (typeof window.applySolutionLensHighlight === "function") window.applySolutionLensHighlight();
      if (typeof window.fitSolutionLensGraph === "function") window.fitSolutionLensGraph();
    }, 400);
  }

  function wireChrome() {
    document.getElementById("solutions-btn")?.addEventListener("click", () => {
      if (ov()?.classList.contains("open")) closeOverlay();
      else openOverlay();
    });
    document.getElementById("sol-close-btn")?.addEventListener("click", closeOverlay);
    document.getElementById("sol-share-btn")?.addEventListener("click", (e) => {
      window.__cpnDeepLink?.copy?.("solutions", activeProblemId ? { solution: activeProblemId } : {}, e.currentTarget);
    });
    document.getElementById("sol-search")?.addEventListener("input", renderCatalog);
    document.querySelectorAll(".sol-fchip").forEach(chip => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".sol-fchip").forEach(c => c.classList.remove("on"));
        chip.classList.add("on");
        activeFilter = chip.dataset.filter || "all";
        renderCatalog();
      });
    });
    document.getElementById("sl-clear")?.addEventListener("click", () => {
      if (typeof window.clearSolutionLens === "function") window.clearSolutionLens();
    });
    document.getElementById("sl-reopen")?.addEventListener("click", () => {
      const id = window.solutionLensProblemId;
      openOverlay(id);
    });
    document.getElementById("sl-add")?.addEventListener("click", () => {
      const id = window.solutionLensProblemId;
      if (id) addSolutionToPlan(id);
    });
    document.addEventListener("keydown", e => {
      if (!ov()?.classList.contains("open")) return;
      if (e.key === "Escape") {
        closeOverlay();
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && visibleIds.length) {
        e.preventDefault();
        const idx = visibleIds.indexOf(activeProblemId);
        const next = e.key === "ArrowDown"
          ? visibleIds[(idx + 1 + visibleIds.length) % visibleIds.length]
          : visibleIds[(idx - 1 + visibleIds.length) % visibleIds.length];
        selectOutcome(next, { scrollRail: true });
      }
    });
  }

  function init() {
    if (!api() || !document.getElementById("solutions-ov")) return;
    wireChrome();
  }

  window.__cpnSolutionsUI = {
    init,
    openOverlay,
    closeOverlay,
    renderDetail,
    activateGraphLens,
    getActiveProblemId: () => activeProblemId,
    refreshActive: () => { if (activeProblemId) renderDetail(activeProblemId); }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
