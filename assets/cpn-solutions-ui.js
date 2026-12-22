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
  const explainerState = {
    open: false,
    mode: "briefing", // "briefing" | "pillar" | "pqc"
    pillarId: "connectivity",
    problemId: null
  };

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

  function openOverlay(initialProblemId, opts = {}) {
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
    if (opts.filter && ["all", "connectivity", "workplaces", "ai-dc", "resilience"].includes(opts.filter)) {
      activeFilter = opts.filter;
      document.querySelectorAll(".sol-fchip").forEach(c => c.classList.toggle("on", c.dataset.filter === activeFilter));
    }
    if (initialProblemId) activeProblemId = initialProblemId;
    renderCatalog();
    if (opts.explainer) {
      const m = opts.explainer === "pqc" ? "pqc" : (opts.explainer === "pillar" ? "pillar" : "briefing");
      openExplainer({ mode: m, problemId: activeProblemId, pillarId: opts.pillar || undefined });
    } else {
      window.__cpnDeepLink?.syncUrl?.();
    }
  }

  function closeOverlay() {
    if (explainerState.open) closeExplainer();
    const el = ov();
    if (!el || !el.classList.contains("open")) return;
    el.classList.remove("open", "mobile-detail");
    el.setAttribute("aria-hidden", "true");
    document.body.classList.remove("solutions-open");
    document.getElementById("solutions-btn")?.classList.remove("active");
    window.__cpnDeepLink?.syncUrl?.();
  }

  function setFilter(filterKey) {
    if (!["all", "connectivity", "workplaces", "ai-dc", "resilience"].includes(filterKey)) return;
    activeFilter = filterKey;
    document.querySelectorAll(".sol-fchip").forEach(c => c.classList.toggle("on", c.dataset.filter === filterKey));
    renderCatalog();
  }

  /* ── Cinema Explainer Modal (Briefing · Narrated Pillar · PQC) ──── */
  function ensureExplainerModal() {
    let modal = document.getElementById("sol-explainer-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "sol-explainer-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "sol-explainer-title");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = `
      <div class="sol-explainer-shell">
        <div class="sol-explainer-head">
          <div class="sol-explainer-title-group">
            <div class="sol-explainer-title" id="sol-explainer-title">
              <span class="dot" id="sol-explainer-dot"></span>
              <span id="sol-explainer-label">Cisco Solutions Explainer</span>
            </div>
            <div class="sol-explainer-tabs" id="sol-explainer-tabs" role="tablist"></div>
          </div>
          <div class="sol-explainer-head-actions">
            <button type="button" class="sol-exp-btn" id="sol-explainer-share" title="Copy direct link to this explainer">Copy Link</button>
            <a class="sol-exp-btn" id="sol-explainer-newtab" href="solution-explainer.html" target="_blank" rel="noopener noreferrer">Open in New Tab ↗</a>
            <button type="button" class="sol-exp-close" id="sol-explainer-close" title="Close Explainer (Esc)">✕ Close</button>
          </div>
        </div>
        <iframe id="sol-explainer-frame" class="sol-explainer-frame" title="Cisco Solutions Interactive Explainer" allow="autoplay; fullscreen" allowfullscreen src="about:blank"></iframe>
      </div>`;
    document.body.appendChild(modal);

    document.getElementById("sol-explainer-close")?.addEventListener("click", closeExplainer);
    modal.addEventListener("click", e => {
      if (e.target === modal) closeExplainer();
    });
    document.getElementById("sol-explainer-share")?.addEventListener("click", e => {
      const p = {};
      if (explainerState.problemId) p.solution = explainerState.problemId;
      p.explainer = explainerState.mode;
      if (explainerState.mode === "pillar" && explainerState.pillarId) p.pillar = explainerState.pillarId;
      window.__cpnDeepLink?.copy?.("solutions", p, e.currentTarget);
    });
    window.addEventListener("message", e => {
      if (!e.data || typeof e.data !== "object") return;
      if (e.data.type === "cpn-solution-explainer-close" || e.data.type === "cpn-pqc-explainer-close") {
        if (explainerState.open) closeExplainer();
      } else if (e.data.type === "cpn-solution-explainer-ready") {
        if (explainerState.open && explainerState.mode === "briefing" && explainerState.problemId) {
          pushOutcomePayloadToFrame(explainerState.problemId);
        }
      } else if (e.data.type === "cpn-solution-explainer-action") {
        const act = e.data.action;
        const targetId = e.data.id || activeProblemId;
        closeExplainer();
        if (act === "graph-lens" && targetId) activateGraphLens(targetId);
        else if (act === "add-plan" && targetId) addSolutionToPlan(targetId);
        else if (act === "simulate" && targetId) {
          const out = api()?.getOutcome(targetId);
          closeOverlay();
          if (out && window.__cpnSimulator?.openForSolution) window.__cpnSimulator.openForSolution(out);
          else window.__cpnSimulator?.open?.({ scenario: "ransomware", mode: "with" });
        } else if (act === "filter-pillar" && e.data.pillar) {
          setFilter(e.data.pillar);
        }
      }
    });
    return modal;
  }

  function pushOutcomePayloadToFrame(problemId) {
    const frame = document.getElementById("sol-explainer-frame");
    const outcome = api()?.getOutcome(problemId);
    if (!frame || !frame.contentWindow || !outcome) return;
    try {
      frame.contentWindow.postMessage({
        type: "cpn-solution-explainer-payload",
        outcome: JSON.parse(JSON.stringify(outcome))
      }, "*");
    } catch (_) {}
  }

  function renderExplainerTabs() {
    const tabsEl = document.getElementById("sol-explainer-tabs");
    if (!tabsEl) return;
    const info = api()?.getExplainerInfo?.(explainerState.problemId || activeProblemId);
    const pillarMeta = (api()?.PILLAR_EXPLAINERS || {})[explainerState.pillarId] || info?.pillar || { id: "connectivity", label: "Connectivity" };
    const tabs = [];
    if (explainerState.problemId || activeProblemId) {
      tabs.push({ key: "briefing", label: "✦ Outcome Briefing (0:45)" });
    }
    tabs.push({ key: "pillar", label: `🎙 ${pillarMeta.label} Narrated (${pillarMeta.duration || "~1:05"})` });
    if (info?.featured?.key === "pqc") {
      tabs.push({ key: "pqc", label: "⚛ 3-min PQC Explainer" });
    }
    tabsEl.innerHTML = tabs.map(t => `
      <button type="button" role="tab" class="sol-exp-tab${explainerState.mode === t.key ? " active" : ""}" data-exp-tab="${t.key}" aria-selected="${explainerState.mode === t.key ? "true" : "false"}">${escapeHtml(t.label)}</button>`).join("");
    tabsEl.querySelectorAll("[data-exp-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const nextMode = btn.getAttribute("data-exp-tab");
        openExplainer({ mode: nextMode, problemId: explainerState.problemId || activeProblemId, pillarId: explainerState.pillarId, autoplay: true });
      });
    });
  }

  function openExplainer(opts = {}) {
    const modal = ensureExplainerModal();
    const frame = document.getElementById("sol-explainer-frame");
    const v = encodeURIComponent(window.__CPN_BUILD || "1");

    const problemId = opts.problemId || activeProblemId;
    const o = problemId ? api()?.getOutcome(problemId) : null;
    const pillarId = opts.pillarId || (o && PILLAR_META[o.pillar] ? o.pillar : (activeFilter !== "all" ? activeFilter : "connectivity"));
    const mode = opts.mode || "briefing";
    const auto = opts.autoplay ? "&autoplay=1" : "";

    explainerState.open = true;
    explainerState.mode = mode;
    explainerState.problemId = problemId;
    explainerState.pillarId = pillarId;

    const pm = PILLAR_META[pillarId] || PILLAR_META.connectivity;
    const pExp = (api()?.PILLAR_EXPLAINERS || {})[pillarId];
    const dot = document.getElementById("sol-explainer-dot");
    const lbl = document.getElementById("sol-explainer-label");
    const newTab = document.getElementById("sol-explainer-newtab");

    let embedUrl = "";
    let standaloneUrl = "";
    if (mode === "pqc") {
      embedUrl = `pqc-explainer.html?embed=1&v=${v}`;
      standaloneUrl = `pqc-explainer.html`;
      if (dot) { dot.style.background = "#02c8ff"; dot.style.boxShadow = "0 0 10px #02c8ff"; }
      if (lbl) lbl.textContent = "Cisco Post-Quantum Cryptography — 3-min Interactive Explainer";
    } else if (mode === "pillar") {
      embedUrl = `solution-explainer.html?mode=pillar&pillar=${encodeURIComponent(pillarId)}&embed=1${auto}&v=${v}`;
      standaloneUrl = `solution-explainer.html?mode=pillar&pillar=${encodeURIComponent(pillarId)}`;
      if (dot) { dot.style.background = pm.color; dot.style.boxShadow = `0 0 10px ${pm.color}`; }
      if (lbl) lbl.textContent = `${pExp?.title || pm.label} — Narrated Pillar Explainer`;
    } else {
      const pid = problemId || "branch-app-experience";
      embedUrl = `solution-explainer.html?mode=outcome&id=${encodeURIComponent(pid)}&embed=1${auto}&v=${v}`;
      standaloneUrl = `solution-explainer.html?mode=outcome&id=${encodeURIComponent(pid)}`;
      if (dot) { dot.style.background = pm.color; dot.style.boxShadow = `0 0 10px ${pm.color}`; }
      if (lbl) lbl.textContent = o ? `Solution Briefing · ${o.outcome}` : "Cisco Solution Briefing";
    }

    if (newTab) newTab.href = standaloneUrl;
    renderExplainerTabs();

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    if (frame) {
      frame.onload = () => {
        if (explainerState.open && explainerState.mode === "briefing" && explainerState.problemId) {
          pushOutcomePayloadToFrame(explainerState.problemId);
        }
      };
      frame.src = embedUrl;
    }
    window.__cpnDeepLink?.syncUrl?.();
  }

  function closeExplainer() {
    if (!explainerState.open) return;
    explainerState.open = false;
    const modal = document.getElementById("sol-explainer-modal");
    const frame = document.getElementById("sol-explainer-frame");
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
    if (frame) {
      try { frame.contentWindow?.postMessage({ type: "cpn-solution-explainer-pause" }, "*"); } catch (_) {}
      frame.src = "about:blank";
    }
    window.__cpnDeepLink?.syncUrl?.();
  }

  function pillarExplainerRibbonHtml(activePillarKey) {
    const map = api()?.PILLAR_EXPLAINERS || {};
    const order = ["connectivity", "workplaces", "ai-dc", "resilience"];
    const chips = order.map(k => {
      const p = map[k];
      if (!p) return "";
      const isCur = k === activePillarKey;
      return `
        <button type="button" class="sol-pvid-chip${isCur ? " active" : ""}" data-open-pillar-explainer="${escapeHtml(k)}" style="--pvid-accent:${p.color}" title="Watch narrated ${escapeHtml(p.label)} pillar explainer (${escapeHtml(p.duration)})">
          <span class="sol-pvid-play" aria-hidden="true">▶</span>
          <span class="sol-pvid-name">${escapeHtml(p.label)}</span>
          <span class="sol-pvid-dur">${escapeHtml(p.duration)}</span>
        </button>`;
    }).join("");
    return `
      <div class="sol-pvid-ribbon" aria-label="Narrated Pillar Explainer Videos">
        <div class="sol-pvid-lbl">
          <span class="sol-pvid-badge">NARRATED EXPLAINERS</span>
          <span class="sol-pvid-sub">Studio pillar briefings</span>
        </div>
        <div class="sol-pvid-list">${chips}</div>
      </div>`;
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
    const expInfo = api()?.getExplainerInfo?.(o.id);
    const hasPqc = expInfo?.featured?.key === "pqc";
    const pmColor = (PILLAR_META[pillarKey] || PILLAR_META.connectivity).color;
    const pTitle = expInfo?.pillar?.title || o.pillarLabel;
    const pDur = expInfo?.pillar?.duration || "~1:05";
    const miniTiers = o.layers.slice(0, 3).map(l => `<span class="sol-poster-bar"></span>`).join("");

    root.innerHTML = `
      <button type="button" class="sol-mobile-back" id="sol-mobile-back">← All outcomes</button>

      ${pillarExplainerRibbonHtml(pillarKey)}

      <section class="sol-hero" data-pillar="${escapeHtml(pillarKey)}">
        <div class="sol-hero-top">
          <div class="sol-hero-tags">
            <span class="sol-pillar-pill">${escapeHtml(o.pillarLabel)}</span>
            <span class="sol-pkg-pill">${o.familyIds.length} ${o.familyIds.length === 1 ? "family" : "families"} · ${o.layers.length} ${o.layers.length === 1 ? "tier" : "tiers"}</span>
            ${o.bundleName ? `<span class="sol-pkg-pill">${escapeHtml(o.bundleName)}</span>` : ""}
          </div>
          <div class="sol-hero-actions">
            ${hasPqc ? `<button type="button" class="sol-act explainer" data-action="watch-pqc" title="Watch the 3-minute narrated Cisco PQC Explainer">▶ 3-min PQC Explainer</button>` : ""}
            <button type="button" class="sol-act explainer${hasPqc ? " subtle" : ""}" data-action="watch-briefing" title="Play 45-second animated interactive briefing for this outcome">▶ Watch Briefing</button>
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

      <section class="sol-cinema-strip" style="--cinema-accent:${pmColor}" aria-label="Interactive Explainer Video">
        <button type="button" class="sol-cinema-poster" data-action="${hasPqc ? "watch-pqc" : "watch-briefing"}" aria-label="Play interactive explainer">
          <div class="sol-poster-chrome">
            <span class="sol-poster-tag">${hasPqc ? "NARRATED · 3:28" : "INTERACTIVE · 0:45"}</span>
            <span class="sol-poster-chapters">${hasPqc ? "7 SCENES" : "5 CHAPTERS"}</span>
          </div>
          <div class="sol-poster-play" aria-hidden="true"><span>▶</span></div>
          <div class="sol-poster-bars" aria-hidden="true">${miniTiers}</div>
        </button>
        <div class="sol-cinema-copy">
          <div class="sol-cinema-kicker">${hasPqc ? "FEATURED NARRATED EXPLAINER + BRIEFING" : "ANIMATED SOLUTION BRIEFING & PILLAR VIDEO"}</div>
          <div class="sol-cinema-title">${hasPqc ? "AI Just Stress-Tested PQC — Don't Pause. Accelerate." : `${escapeHtml(o.pillarLabel)}: Symptom → Proof → Architecture`}</div>
          <div class="sol-cinema-desc">${hasPqc
            ? "Watch the full 3-minute narrated Cisco PQC motion-graphics explainer, or play a 45-second interactive architecture briefing for this outcome."
            : `Launch a 45-second motion-graphics walkthrough of this outcome (with NetOps / CIO / CISO pitch views) or watch the studio-narrated ${escapeHtml(pTitle)} pillar explainer.`
          }</div>
          <div class="sol-cinema-btns">
            ${hasPqc ? `<button type="button" class="sol-cbtn primary" data-action="watch-pqc">▶ Play 3-min PQC Explainer</button>` : ""}
            <button type="button" class="sol-cbtn${hasPqc ? "" : " primary"}" data-action="watch-briefing">✦ Play Outcome Briefing · 0:45</button>
            <button type="button" class="sol-cbtn" data-open-pillar-explainer="${escapeHtml(pillarKey)}">🎙 ${escapeHtml(o.pillarLabel)} Narrated · ${escapeHtml(pDur)}</button>
          </div>
        </div>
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

    root.querySelectorAll('[data-action="watch-briefing"]').forEach(btn => {
      btn.addEventListener("click", () => {
        openExplainer({ mode: "briefing", problemId: o.id, pillarId: pillarKey, autoplay: true });
      });
    });

    root.querySelectorAll('[data-action="watch-pqc"]').forEach(btn => {
      btn.addEventListener("click", () => {
        openExplainer({ mode: "pqc", problemId: o.id, pillarId: pillarKey });
      });
    });

    root.querySelectorAll("[data-open-pillar-explainer]").forEach(btn => {
      btn.addEventListener("click", () => {
        const pk = btn.getAttribute("data-open-pillar-explainer");
        openExplainer({ mode: "pillar", problemId: o.id, pillarId: pk, autoplay: true });
      });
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
    document.getElementById("sol-explainers-btn")?.addEventListener("click", () => {
      const o = activeProblemId ? api()?.getOutcome(activeProblemId) : null;
      const pk = (o && PILLAR_META[o.pillar]) ? o.pillar : (activeFilter !== "all" ? activeFilter : "connectivity");
      openExplainer({ mode: "pillar", problemId: activeProblemId, pillarId: pk, autoplay: true });
    });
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
        if (explainerState.open) { closeExplainer(); return; }
        closeOverlay();
        return;
      }
      if (explainerState.open) return;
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
    setFilter,
    renderDetail,
    activateGraphLens,
    openExplainer,
    closeExplainer,
    isExplainerOpen: () => explainerState.open,
    getExplainerState: () => ({ ...explainerState }),
    getActiveProblemId: () => activeProblemId,
    refreshActive: () => { if (activeProblemId) renderDetail(activeProblemId); }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
