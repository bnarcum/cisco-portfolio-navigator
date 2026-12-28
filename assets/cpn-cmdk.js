/**
 * Unified ⌘K Command Palette + Spring-Sliding View Pill for Cisco Portfolio Navigator.
 */
(function () {
  "use strict";

  let activeCat = "all";
  let selIdx = 0;
  let currentRows = [];

  function esc(s) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildCatalog() {
    const items = [];
    // 1. App Commands (always crisp & actionable)
    items.push(
      { c: "cmd", tag: "Live Sim", title: "Simulate: Ransomware Lateral Movement", sub: "With One Cisco vs. Without Cisco live packet & containment animation", act: () => window.__cpnSimulator?.open?.({ scenario: "ransomware", mode: "with" }) },
      { c: "cmd", tag: "Live Sim", title: "Simulate: Global Branch Brownout", sub: "ThousandEyes + SD-WAN + Secure Access sub-second failover", act: () => window.__cpnSimulator?.open?.({ scenario: "brownout", mode: "with" }) },
      { c: "cmd", tag: "Live Sim", title: "Simulate: 256-GPU AI Training Burst", sub: "UCS AI Pods + Silicon One 800G + Hypershield / AI Defense", act: () => window.__cpnSimulator?.open?.({ scenario: "ai-burst", mode: "with" }) },
      { c: "cmd", tag: "Live Sim", title: "Simulate: Post-Quantum Readiness Scan", sub: "Live Cisco public CNSA 2.0 / Dec 2026 & 2027 PQC roadmap sweep", act: () => window.__cpnSimulator?.open?.({ scenario: "pqc", mode: "with" }) },
      { c: "cmd", tag: "Cinema", title: "33-Year Cisco Time Machine (1993 → 2026)", sub: "Watch Cisco's portfolio bloom chronologically across 33 years", act: () => window.__cpnTimeMachine?.open?.() },
      { c: "cmd", tag: "Command", title: "Open Solutions Workspace", sub: "31 business outcomes → layered multi-family architectures", act: () => window.__cpnSolutionsUI?.openOverlay?.() },
      { c: "cmd", tag: "Command", title: "Open Design Studio", sub: "2D topology, 3D room planner, Walk 2.0 & CCW BOM prep", act: () => document.getElementById("design-studio-btn")?.click() },
      { c: "cmd", tag: "Command", title: "Open Post-Quantum Cryptography Studio", sub: "Interactive animated guide & Cisco CNSA 2.0 readiness", act: () => document.getElementById("pqc-btn")?.click() },
      { c: "cmd", tag: "Command", title: "Open Compare Side-by-Side", sub: "Compare up to 4 Cisco families or products with diff highlighting", act: () => window.__cpnV2?.phases?.openComparePanel?.() },
      { c: "cmd", tag: "Command", title: "Open IT & Cisco Glossary", sub: "Plain-English definitions for networking, security & Cisco acronyms", act: () => window.__cpnLearn?.openGlossary?.("") },
      { c: "cmd", tag: "Command", title: "Open dCloud Hands-On Labs", sub: "Browse & launch Instant and Scheduled Cisco dCloud labs", act: () => window.openDcloudBrowser?.() },
      { c: "cmd", tag: "Command", title: "Open Acquisitions Timeline", sub: "258 Cisco acquisitions from 1993 to 2026 (M)", act: () => window.CPN_AcquisitionTimeline?.open?.() },
      { c: "cmd", tag: "Command", title: "Open Product Refresh Timeline", sub: "Current, EOS & EOL lifecycle roadmap (T)", act: () => window.CPN_RefreshTimeline?.open?.() },
      { c: "cmd", tag: "Command", title: "Focus Pillar: AI-Ready Data Centers", sub: "Dive into Nexus, ACI, UCS, Silicon One & Intersight", act: () => { document.querySelector('#vm-seg [data-vm="families"]')?.click(); setTimeout(() => document.querySelector('.pp[data-p="ai-dc"]')?.click(), 60); } },
      { c: "cmd", tag: "Command", title: "Focus Pillar: Future-Proofed Workplaces", sub: "Dive into Catalyst, Meraki, Webex & Secure Access", act: () => { document.querySelector('#vm-seg [data-vm="families"]')?.click(); setTimeout(() => document.querySelector('.pp[data-p="workplaces"]')?.click(), 60); } },
      { c: "cmd", tag: "Command", title: "Focus Pillar: Digital Resilience", sub: "Dive into Splunk, ThousandEyes, Hypershield, AI Defense & Duo", act: () => { document.querySelector('#vm-seg [data-vm="families"]')?.click(); setTimeout(() => document.querySelector('.pp[data-p="resilience"]')?.click(), 60); } },
      { c: "cmd", tag: "Command", title: "Ask AI Architecture Assistant", sub: "Generate architecture drafts & executive talk tracks (A)", act: () => document.getElementById("ai-btn")?.click() },
      { c: "cmd", tag: "Command", title: "Toggle Light / Dark Presentation Theme", sub: "Switch between Cisco Obsidian Dark and Presentation Light", act: () => document.getElementById("theme-toggle")?.click() },
      { c: "cmd", tag: "Command", title: "Copy Direct Shareable Link", sub: "Copy URL for the current view & selection", act: () => document.getElementById("cpn-share-link-btn")?.click() }
    );

    // 2. Solutions / Business Outcomes
    const outcomes = window.__cpnSolutions?.listOutcomes?.() || [];
    outcomes.forEach(o => {
      items.push({
        c: "sol",
        tag: "Solution",
        title: o.outcome,
        sub: `${o.pillarLabel} · ${o.familyCount} ${o.familyCount === 1 ? "family" : "families"}${o.bundlePrimary ? " · " + o.bundlePrimary : ""}`,
        hay: `${o.outcome} ${o.symptom} ${o.pillarLabel} ${o.bundlePrimary} ${(o.useCases || []).join(" ")}`,
        act: () => window.__cpnSolutionsUI?.openOverlay?.(o.id)
      });
    });

    // 3. Portfolio Families
    const nodes = window.nodeById ? Object.values(window.nodeById) : [];
    nodes.forEach(n => {
      items.push({
        c: "fam",
        tag: "Family",
        title: n.name,
        sub: `${(n.category || "").toUpperCase()} · ${(n.desc || "").slice(0, 110)}`,
        hay: `${n.name} ${n.category} ${n.desc || ""} ${(n.useCases || []).join(" ")}`,
        act: () => window.jumpTo?.(n.id, { closePanel: false })
      });
    });

    // 4. dCloud Labs
    (window.DCLOUD_ENTRIES || []).forEach(e => {
      const fam = typeof window.dcloudEntryFamiliesLabel === "function" ? window.dcloudEntryFamiliesLabel(e) : "";
      const kind = e.demoType === "instant" ? "Instant Demo" : "Scheduled";
      items.push({
        c: "lab",
        tag: "dCloud",
        title: e.linkLabel || e.name,
        sub: [kind, e.duration, fam].filter(Boolean).join(" · "),
        hay: `${e.name} ${e.linkLabel || ""} ${fam} ${e.hint || ""}`,
        act: () => {
          const url = typeof window.dcloudPrimaryUrl === "function" ? window.dcloudPrimaryUrl(e) : e.url;
          if (url) window.open(url, "_blank", "noopener");
          window.dcloudMarkLabDone?.(e.id, true);
        }
      });
    });

    // 5. Individual Products (from __cpnSolutionsContext)
    const prods = typeof window.__cpnSolutionsContext === "function" ? (window.__cpnSolutionsContext().products || []) : [];
    prods.forEach(p => {
      const famName = window.nodeById?.[p.family]?.name || p.family || "";
      items.push({
        c: "prod",
        tag: "Product",
        title: p.name,
        sub: [famName, p.status ? p.status.toUpperCase() : "", (p.desc || "").slice(0, 88)].filter(Boolean).join(" · "),
        hay: `${p.name} ${p.id} ${famName} ${p.desc || ""} ${(p.models || []).join(" ")}`,
        act: () => window.showProductDetail?.(p.id)
      });
    });

    return items;
  }

  function render() {
    const inp = document.getElementById("cmdk-in");
    const list = document.getElementById("cmdk-list");
    const cnt = document.getElementById("cmdk-cnt");
    if (!inp || !list) return;
    const q = inp.value.trim().toLowerCase();
    const all = buildCatalog();

    let rows;
    if (!q) {
      if (activeCat === "all") {
        // Show curated blend: top commands + top solutions + top families + top labs
        rows = [
          ...all.filter(x => x.c === "cmd").slice(0, 4),
          ...all.filter(x => x.c === "sol").slice(0, 4),
          ...all.filter(x => x.c === "fam").slice(0, 4),
          ...all.filter(x => x.c === "lab").slice(0, 3)
        ];
      } else {
        rows = all.filter(x => x.c === activeCat).slice(0, 24);
      }
    } else {
      const tokens = q.split(/\s+/).filter(Boolean);
      rows = all
        .filter(x => activeCat === "all" || x.c === activeCat)
        .map(x => {
          const hay = (x.hay || `${x.title} ${x.sub}`).toLowerCase();
          if (!tokens.every(t => hay.includes(t))) return null;
          const tLow = x.title.toLowerCase();
          let score = 10;
          if (tLow === q) score += 100;
          else if (tLow.startsWith(q)) score += 60;
          else if (tLow.includes(q)) score += 35;
          if (x.c === "cmd") score += 4;
          if (x.c === "fam" || x.c === "sol") score += 6;
          return { x, score };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 32)
        .map(r => r.x);
    }

    currentRows = rows;
    if (selIdx >= rows.length) selIdx = 0;
    if (cnt) cnt.textContent = `${rows.length} result${rows.length === 1 ? "" : "s"}`;

    if (!rows.length) {
      list.innerHTML = `<div style="padding:28px 16px;text-align:center;color:var(--muted);font-size:12px">No matches for "${esc(q)}"</div>`;
      return;
    }

    list.innerHTML = rows.map((r, i) => `
      <button type="button" class="cmdk-item${i === selIdx ? " sel" : ""}" data-idx="${i}">
        <span class="cmdk-tag cmdk-tag--${r.c}">${esc(r.tag)}</span>
        <span class="cmdk-copy">
          <strong>${esc(r.title)}</strong>
          <span>${esc(r.sub)}</span>
        </span>
        <span style="color:var(--subtle);font-size:12px" aria-hidden="true">↵</span>
      </button>`).join("");

    list.querySelectorAll(".cmdk-item").forEach(btn => {
      btn.addEventListener("click", () => runRow(Number(btn.dataset.idx)));
    });
  }

  function runRow(idx) {
    const row = currentRows[idx];
    if (!row) return;
    close();
    row.act?.();
  }

  function open() {
    const ov = document.getElementById("cmdk-ov");
    if (!ov) return;
    ov.classList.add("show");
    activeCat = "all";
    selIdx = 0;
    ov.querySelectorAll(".cmdk-cat").forEach(c => c.classList.toggle("on", c.dataset.c === "all"));
    const inp = document.getElementById("cmdk-in");
    if (inp) {
      inp.value = "";
      render();
      setTimeout(() => inp.focus(), 20);
    }
  }

  function close() {
    document.getElementById("cmdk-ov")?.classList.remove("show");
  }

  function mountPalette() {
    if (document.getElementById("cmdk-ov")) return;
    const ov = document.createElement("div");
    ov.id = "cmdk-ov";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Command Palette");
    ov.innerHTML = `
      <div class="cmdk-box">
        <div class="cmdk-in-row">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="color:var(--accent);flex-shrink:0" aria-hidden="true"><circle cx="7" cy="7" r="4.8" stroke="currentColor" stroke-width="1.6"/><path d="M10.8 10.8 14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          <input id="cmdk-in" type="text" placeholder="Jump to any Cisco family, product, solution, dCloud lab, or command…" autocomplete="off" spellcheck="false"/>
          <kbd class="cmdk-kbd">ESC</kbd>
        </div>
        <div class="cmdk-cats" role="group" aria-label="Filter results">
          <button type="button" class="cmdk-cat on" data-c="all">All</button>
          <button type="button" class="cmdk-cat" data-c="fam">Families</button>
          <button type="button" class="cmdk-cat" data-c="prod">Products</button>
          <button type="button" class="cmdk-cat" data-c="sol">Solutions</button>
          <button type="button" class="cmdk-cat" data-c="lab">dCloud Labs</button>
          <button type="button" class="cmdk-cat" data-c="cmd">Commands</button>
        </div>
        <div class="cmdk-list" id="cmdk-list"></div>
        <div class="cmdk-foot">
          <span>↑↓ navigate · ↵ open · unified across portfolio, solutions, labs &amp; actions</span>
          <span id="cmdk-cnt">0 results</span>
        </div>
      </div>`;
    document.body.appendChild(ov);

    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    document.getElementById("cmdk-in")?.addEventListener("input", () => { selIdx = 0; render(); });
    ov.querySelectorAll(".cmdk-cat").forEach(btn => {
      btn.addEventListener("click", () => {
        ov.querySelectorAll(".cmdk-cat").forEach(b => b.classList.remove("on"));
        btn.classList.add("on");
        activeCat = btn.dataset.c || "all";
        selIdx = 0;
        render();
      });
    });

    // Add ⌘K trigger pill inside search wrapper
    const sw = document.querySelector("#topbar .sw.mg-search");
    if (sw && !document.getElementById("sw-cmdk-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "sw-cmdk-btn";
      b.className = "sw-cmdk-btn";
      b.title = "Open unified Command Palette (⌘K)";
      b.textContent = /Mac|iPhone|iPad/i.test(navigator.platform || "") ? "⌘K" : "Ctrl K";
      b.addEventListener("click", open);
      sw.appendChild(b);
    }

    document.addEventListener("keydown", e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ov.classList.contains("show") ? close() : open();
        return;
      }
      if (!ov.classList.contains("show")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!currentRows.length) return;
        selIdx = (selIdx + (e.key === "ArrowDown" ? 1 : -1) + currentRows.length) % currentRows.length;
        render();
        document.querySelector(`#cmdk-list .cmdk-item[data-idx="${selIdx}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        runRow(selIdx);
      }
    });
  }

  function setAltLabels(on) {
    const active = Boolean(on);
    if (document.body.classList.contains("alt-labels-active") === active) return;
    if (active) {
      const vm = window.getViewMode?.();
      if (vm !== "families" && vm !== "all-products") return;
      if (document.body.classList.contains("solutions-open") || document.body.classList.contains("guided-open") || document.body.classList.contains("design-studio-open") || document.body.classList.contains("pqc-open")) return;
      document.querySelectorAll("#gs .nd").forEach(g => {
        const d = g.__data__;
        if (!d || !d.name) return;
        const t = g.querySelector("text.nl") || g.querySelector("text");
        if (!t) return;
        if (t.dataset.origText == null) t.dataset.origText = t.textContent || "";
        t.textContent = d.name;
      });
      document.body.classList.add("alt-labels-active");
    } else {
      document.querySelectorAll("#gs .nd text[data-orig-text]").forEach(t => {
        t.textContent = t.dataset.origText;
        delete t.dataset.origText;
      });
      document.body.classList.remove("alt-labels-active");
    }
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Alt" && !e.repeat) {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag !== "input" && tag !== "textarea" && tag !== "select") setAltLabels(true);
    }
  });
  document.addEventListener("keyup", e => {
    if (e.key === "Alt") setAltLabels(false);
  });
  window.addEventListener("blur", () => setAltLabels(false));

  window.__cpnCmdK = { open, close };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPalette);
  } else {
    mountPalette();
  }
})();
