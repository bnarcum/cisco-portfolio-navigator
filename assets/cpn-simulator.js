/**
 * Live Scenario & Packet Simulator + Soft Domain Cluster Halos
 * Visual-only cinema simulation running directly inside the live D3 SVG graph (#gm).
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  const SCENARIOS = [
    {
      id: "ransomware",
      short: "Ransomware",
      title: "Ransomware Lateral Movement",
      with: {
        outcome: "1 endpoint isolated · 0 lateral spread · 1.4s containment",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "alert", label: "Anomalous encryption detected on endpoint" },
          { t: "T+0.4s", from: "catalyst-access", to: "ise", role: "shield", label: "ISE quarantines MAC & revokes SGT policy" },
          { t: "T+0.9s", from: "ise", to: "hypershield", role: "shield", label: "Hypershield drops East–West lateral probes" },
          { t: "T+1.4s", from: "hypershield", to: "xdr", role: "shield", label: "XDR + Splunk correlate & close incident" },
          { t: "T+1.8s", from: "xdr", to: "splunk", role: "shield", label: "Agentic SOC publishes verified containment" }
        ]
      },
      without: {
        outcome: "9 families exposed · hours of manual triage",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "threat", label: "Compromised laptop enters flat access VLAN" },
          { t: "T+0.8s", from: "catalyst-access", to: "catalyst-core", role: "threat", label: "No NAC segmentation — spreads to campus core" },
          { t: "T+1.5s", from: "catalyst-core", to: "nexus", role: "threat", label: "Lateral scan breaches data center switching" },
          { t: "T+2.2s", from: "nexus", to: "ucs", role: "threat", label: "Compute & workload tiers encrypted across cluster" },
          { t: "T+3.0s", from: "catalyst-core", to: "sf-enterprise", role: "threat", label: "Disconnected SOC alerts buried in noise" }
        ]
      }
    },
    {
      id: "brownout",
      short: "Branch Brownout",
      title: "Global Branch ISP Brownout",
      with: {
        outcome: "Sub-second SD-WAN failover · 0 dropped Webex calls",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-routers", to: "thousandeyes", role: "alert", label: "ThousandEyes spots 6% transit packet loss" },
          { t: "T+0.4s", from: "thousandeyes", to: "sdwan", role: "shield", label: "App-aware policy triggers automated path shift" },
          { t: "T+0.8s", from: "sdwan", to: "secure-access", role: "shield", label: "Secure Access preserves ZTNA & SSE inspection" },
          { t: "T+1.2s", from: "secure-access", to: "webex-app", role: "shield", label: "Webex & Room Systems stay crystal clear" },
          { t: "T+1.5s", from: "webex-app", to: "room-systems", role: "shield", label: "Hybrid meeting continues without interruption" }
        ]
      },
      without: {
        outcome: "45 min finger-pointing · calls & SaaS stall",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "isr-routers", to: "wan-routers", role: "threat", label: "Primary ISP circuit degrades with hidden jitter" },
          { t: "T+0.9s", from: "wan-routers", to: "webex-meetings", role: "threat", label: "Static routing keeps pinning video to bad path" },
          { t: "T+1.8s", from: "webex-meetings", to: "room-systems", role: "threat", label: "Executive boardroom video freezes & drops" },
          { t: "T+2.6s", from: "isr-routers", to: "webex-calling", role: "threat", label: "No shared visibility between ISP & IT teams" }
        ]
      }
    },
    {
      id: "ai-burst",
      short: "256-GPU AI Burst",
      title: "256-GPU AI Training & Inference Burst",
      with: {
        outcome: "Lossless 800G Ethernet · runtime AI guardrails active",
        color: "#5b8cff",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "silicon-one", role: "shield", label: "UCS AI Pods fire synchronized RoCEv2 bursts" },
          { t: "T+0.5s", from: "silicon-one", to: "nexus", role: "shield", label: "Silicon One / Nexus 9000 balances 800G fabric" },
          { t: "T+1.0s", from: "nexus", to: "nexus-dashboard", role: "shield", label: "Nexus Dashboard + Intersight tune congestion" },
          { t: "T+1.5s", from: "nexus-dashboard", to: "intersight", role: "shield", label: "Power, thermal & GPU utilization synchronized" },
          { t: "T+2.0s", from: "nexus", to: "ai-defense", role: "shield", label: "AI Defense + Hypershield guard runtime prompts" }
        ]
      },
      without: {
        outcome: "38% idle GPU stalls · unguarded model endpoints",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "nexus", role: "threat", label: "Elephant flows collide on oversubscribed fabric" },
          { t: "T+0.9s", from: "nexus", to: "wan-routers", role: "threat", label: "Tail-latency spikes stall GPU collective ops" },
          { t: "T+1.8s", from: "ucs", to: "sf-enterprise", role: "threat", label: "Legacy perimeter blind to prompt injection" },
          { t: "T+2.6s", from: "nexus", to: "appdynamics", role: "threat", label: "Siloed compute & network tools miss root cause" }
        ]
      }
    },
    {
      id: "pqc",
      short: "Post-Quantum",
      title: "Post-Quantum Cryptography Readiness Scan",
      isPqc: true,
      with: {
        outcome: "Live Cisco public PQC roadmap — Dec 2026 & 2027 targets",
        color: "#02c8ff",
        steps: [
          { t: "SCAN 1", from: "cisco-iq", to: "secure-routers", role: "shield", label: "Cisco IQ inventories crypto across WAN & edge" },
          { t: "SCAN 2", from: "secure-routers", to: "catalyst-core", role: "shield", label: "IOS-XE MACsec, IPsec & SSH target Dec 2026 PQC" },
          { t: "SCAN 3", from: "catalyst-core", to: "sf-enterprise", role: "shield", label: "Secure Firewall & ISE enforce quantum-safe tunnels" },
          { t: "SCAN 4", from: "sf-enterprise", to: "nexus", role: "shield", label: "Data center fabric & Cloud Control align to CNSA 2.0" }
        ]
      },
      without: {
        outcome: "Harvest-Now-Decrypt-Later exposure on legacy tunnels",
        color: "#ff9000",
        steps: [
          { t: "RISK 1", from: "isr-routers", to: "wan-routers", role: "threat", label: "Classical RSA/ECC VPN traffic recorded in transit" },
          { t: "RISK 2", from: "wan-routers", to: "sf-branch", role: "threat", label: "Long-lived financial & clinical data remains exposed" },
          { t: "RISK 3", from: "sf-branch", to: "nexus", role: "threat", label: "Manual cert inventory misses shadow tunnels" }
        ]
      }
    }
  ];

  const state = {
    active: false,
    paused: false,
    scenarioId: "ransomware",
    mode: "with", // "with" | "without"
    rafId: 0,
    startTime: 0,
    elapsedBeforePause: 0,
    lastStepIdx: -1,
    activeArcs: []
  };

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function currentScenario() {
    return SCENARIOS.find(s => s.id === state.scenarioId) || SCENARIOS[0];
  }

  function currentTrack() {
    const sc = currentScenario();
    return state.mode === "without" ? sc.without : sc.with;
  }

  /** Lookup live SVG coordinates for a family node id from D3 bound data. */
  function nodePos(id) {
    const nodes = document.querySelectorAll("#gs g.nd");
    for (let i = 0; i < nodes.length; i++) {
      const d = nodes[i].__data__;
      if (d && d.id === id && Number.isFinite(d.x) && Number.isFinite(d.y)) {
        return { x: d.x, y: d.y, el: nodes[i], data: d };
      }
    }
    return null;
  }

  function getGraphRoot() {
    return document.getElementById("gm")
      || document.querySelector("#gs g.nd")?.parentNode?.parentNode
      || document.querySelector("#gs > g");
  }

  function ensureSvgLayers() {
    const gm = getGraphRoot();
    if (!gm) return null;
    let layer = document.getElementById("cpn-sim-layer");
    if (!layer) {
      layer = svgEl("g", { id: "cpn-sim-layer" });
      gm.appendChild(layer);
    }
    return layer;
  }

  /** Soft glowing domain cluster halos behind the Families graph (subtle even at rest). */
  function refreshDomainHalos() {
    const gm = getGraphRoot();
    if (!gm) return;
    let halos = document.getElementById("cpn-domain-halos");
    if (!halos) {
      halos = svgEl("g", { id: "cpn-domain-halos" });
      gm.insertBefore(halos, gm.firstChild);
    }
    if (typeof window.getViewMode === "function" && window.getViewMode() !== "families") {
      halos.innerHTML = "";
      return;
    }
    const buckets = {};
    document.querySelectorAll("#gs g.nd").forEach(el => {
      const d = el.__data__;
      if (!d || !d.category || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
      if (!buckets[d.category]) buckets[d.category] = { xs: [], ys: [] };
      buckets[d.category].xs.push(d.x);
      buckets[d.category].ys.push(d.y);
    });
    const COLORS = {
      networking: "rgba(2,200,255,0.09)",
      security: "rgba(255,0,127,0.075)",
      collaboration: "rgba(45,206,92,0.075)",
      observability: "rgba(255,144,0,0.075)",
      computing: "rgba(91,140,255,0.09)"
    };
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    halos.innerHTML = "";
    Object.entries(buckets).forEach(([cat, b]) => {
      if (b.xs.length < 2) return;
      const cx = b.xs.reduce((a, v) => a + v, 0) / b.xs.length;
      const cy = b.ys.reduce((a, v) => a + v, 0) / b.ys.length;
      let maxR = 90;
      for (let i = 0; i < b.xs.length; i++) {
        const dist = Math.hypot(b.xs[i] - cx, b.ys[i] - cy);
        if (dist > maxR) maxR = dist;
      }
      const r = Math.min(260, maxR + 55);
      const circle = svgEl("circle", {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: r.toFixed(1),
        fill: COLORS[cat] || "rgba(2,200,255,0.06)",
        opacity: isLight ? "0.45" : "0.85",
        style: "filter:blur(34px)"
      });
      halos.appendChild(circle);
    });
  }

  function curvedPathD(a, b, bendSign) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const bend = Math.min(84, dist * 0.24) * (bendSign || 1);
    const mx = (a.x + b.x) / 2 - (dy / dist) * bend;
    const my = (a.y + b.y) / 2 + (dx / dist) * bend;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }

  function spawnRing(layer, x, y, color) {
    const c = svgEl("circle", {
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: "16",
      fill: "none",
      stroke: color,
      "stroke-width": "2.4",
      class: "sim-ring"
    });
    layer.appendChild(c);
    setTimeout(() => c.remove(), 1400);
  }

  function clearNodeClasses() {
    document.querySelectorAll("#gs g.nd").forEach(el => {
      el.classList.remove("sim-dim", "sim-lit", "sim-threat", "sim-shield", "sim-pqc-dec", "sim-pqc-2027", "sim-pqc-assess");
    });
  }

  function applyNodeHighlights(stepIndex) {
    const sc = currentScenario();
    const track = currentTrack();
    const touched = new Set();
    const roles = new Map();
    for (let i = 0; i <= stepIndex && i < track.steps.length; i++) {
      const st = track.steps[i];
      touched.add(st.from);
      touched.add(st.to);
      roles.set(st.to, st.role);
      if (!roles.has(st.from)) roles.set(st.from, st.role);
    }

    document.querySelectorAll("#gs g.nd").forEach(el => {
      const d = el.__data__;
      if (!d) return;
      el.classList.remove("sim-dim", "sim-lit", "sim-threat", "sim-shield", "sim-pqc-dec", "sim-pqc-2027", "sim-pqc-assess");

      if (sc.isPqc && state.mode === "with" && window.__cpnPQC?.status) {
        const pqcSt = window.__cpnPQC.status(d.id);
        if (pqcSt === "dec") { el.classList.add("sim-pqc-dec"); return; }
        if (pqcSt === "2027") { el.classList.add("sim-pqc-2027"); return; }
        if (pqcSt === "assess") { el.classList.add("sim-pqc-assess"); return; }
        if (!touched.has(d.id)) { el.classList.add("sim-dim"); return; }
      }

      if (!touched.has(d.id)) {
        el.classList.add("sim-dim");
      } else {
        const r = roles.get(d.id);
        if (state.mode === "without" || r === "threat") el.classList.add("sim-threat");
        else if (r === "shield") el.classList.add("sim-shield");
        else el.classList.add("sim-lit");
      }
    });
  }

  function rebuildArcs() {
    const layer = ensureSvgLayers();
    if (!layer) return;
    layer.innerHTML = "";
    state.activeArcs = [];
    const track = currentTrack();

    track.steps.forEach((st, idx) => {
      const a = nodePos(st.from);
      const b = nodePos(st.to);
      if (!a || !b) return;
      const d = curvedPathD(a, b, idx % 2 === 0 ? 1 : -1);
      const col = state.mode === "without" ? "#ff2d5f" : (st.role === "alert" ? "#ff9000" : track.color);

      const glow = svgEl("path", {
        d,
        class: "sim-arc-glow",
        stroke: col,
        "stroke-width": "7",
        "stroke-opacity": "0"
      });
      const base = svgEl("path", {
        d,
        class: "sim-arc-base",
        stroke: col,
        "stroke-width": "2.4",
        "stroke-opacity": "0"
      });
      const pktHalo = svgEl("circle", {
        r: "11",
        fill: col,
        opacity: "0",
        style: "filter:blur(4px)"
      });
      const pktCore = svgEl("circle", {
        r: "4.5",
        fill: "#ffffff",
        stroke: col,
        "stroke-width": "2",
        opacity: "0"
      });
      layer.appendChild(glow);
      layer.appendChild(base);
      layer.appendChild(pktHalo);
      layer.appendChild(pktCore);
      state.activeArcs.push({ idx, st, a, b, col, base, glow, pktHalo, pktCore, len: base.getTotalLength() });
    });
  }

  function renderHud() {
    const top = document.getElementById("sim-hud-top");
    const bot = document.getElementById("sim-hud-bot");
    if (!top || !bot) return;
    const sc = currentScenario();
    const track = currentTrack();

    top.querySelectorAll(".sim-scen-btn").forEach(b => b.classList.toggle("on", b.dataset.scen === state.scenarioId));
    top.querySelectorAll(".sim-mode-btn").forEach(b => b.classList.toggle("on", b.dataset.simMode === state.mode));
    const pauseBtn = document.getElementById("sim-pause-btn");
    if (pauseBtn) pauseBtn.textContent = state.paused ? "▶ Play" : "❚❚ Pause";

    bot.classList.toggle("is-without", state.mode === "without");
    bot.innerHTML = `
      <div class="sim-bot-top">
        <div class="sim-bot-title">
          <span>${sc.title}</span>
        </div>
        <span class="sim-outcome-pill">${track.outcome}</span>
      </div>
      <div class="sim-steps-row">
        ${track.steps.map((s, i) => `
          <div class="sim-step-card" data-sim-step="${i}">
            <div class="sim-step-t">${s.t}</div>
            <div class="sim-step-lbl">${s.label}</div>
          </div>`).join("")}
      </div>`;
  }

  function updateStepCards(curIdx) {
    document.querySelectorAll("#sim-hud-bot .sim-step-card").forEach(c => {
      const i = Number(c.dataset.simStep);
      c.classList.toggle("cur", i === curIdx);
      c.classList.toggle("done", i < curIdx);
    });
  }

  function tick(now) {
    if (!state.active) return;
    state.rafId = requestAnimationFrame(tick);
    if (state.paused) return;

    const STEP_MS = 1450;
    const HOLD_MS = 1800;
    const count = Math.max(1, state.activeArcs.length);
    const totalMs = count * STEP_MS + HOLD_MS;
    const elapsed = (now - state.startTime + state.elapsedBeforePause) % totalMs;
    const curStep = Math.min(count - 1, Math.floor(elapsed / STEP_MS));

    if (curStep !== state.lastStepIdx) {
      state.lastStepIdx = curStep;
      applyNodeHighlights(curStep);
      updateStepCards(curStep);
      const arc = state.activeArcs[curStep];
      const layer = document.getElementById("cpn-sim-layer");
      if (arc && layer) {
        spawnRing(layer, arc.a.x, arc.a.y, arc.col);
        setTimeout(() => {
          if (state.active && state.lastStepIdx === curStep) spawnRing(layer, arc.b.x, arc.b.y, arc.col);
        }, Math.round(STEP_MS * 0.62));
      }
    }

    state.activeArcs.forEach(arc => {
      const start = arc.idx * STEP_MS;
      const localT = (elapsed - start) / STEP_MS;
      if (localT < 0) {
        arc.base.setAttribute("stroke-opacity", "0");
        arc.glow.setAttribute("stroke-opacity", "0");
        arc.pktHalo.setAttribute("opacity", "0");
        arc.pktCore.setAttribute("opacity", "0");
      } else if (localT <= 1) {
        arc.base.setAttribute("stroke-opacity", "0.92");
        arc.glow.setAttribute("stroke-opacity", "0.42");
        const pt = arc.base.getPointAtLength(Math.min(arc.len, localT * arc.len));
        arc.pktHalo.setAttribute("cx", pt.x.toFixed(1));
        arc.pktHalo.setAttribute("cy", pt.y.toFixed(1));
        arc.pktHalo.setAttribute("opacity", "0.85");
        arc.pktCore.setAttribute("cx", pt.x.toFixed(1));
        arc.pktCore.setAttribute("cy", pt.y.toFixed(1));
        arc.pktCore.setAttribute("opacity", "1");
      } else {
        arc.base.setAttribute("stroke-opacity", "0.52");
        arc.glow.setAttribute("stroke-opacity", "0.18");
        arc.pktHalo.setAttribute("opacity", "0");
        arc.pktCore.setAttribute("opacity", "0");
      }
    });
  }

  function restartPlayback() {
    cancelAnimationFrame(state.rafId);
    state.lastStepIdx = -1;
    state.elapsedBeforePause = 0;
    state.startTime = performance.now();
    state.paused = false;
    rebuildArcs();
    renderHud();
    state.rafId = requestAnimationFrame(tick);
  }

  function open(opts = {}) {
    window.__cpnTimeMachine?.close?.();
    window.__cpnSolutionsUI?.closeOverlay?.();
    window.closeGuidedWizard?.(false);
    window.CPN_RefreshTimeline?.close?.();
    window.CPN_AcquisitionTimeline?.close?.();

    if (opts.scenario) state.scenarioId = opts.scenario;
    if (opts.mode) state.mode = opts.mode;

    const ensureFamilies = typeof window.getViewMode === "function" && window.getViewMode() !== "families";
    if (ensureFamilies && typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
    }

    state.active = true;
    document.body.classList.add("sim-active");
    document.getElementById("sim-hud-top")?.classList.add("show");
    document.getElementById("sim-hud-bot")?.classList.add("show");
    document.getElementById("tools-sim-btn")?.classList.add("active");

    setTimeout(() => {
      if (!state.active) return;
      refreshDomainHalos();
      restartPlayback();
    }, ensureFamilies ? 520 : 60);
  }

  function close() {
    if (!state.active) return;
    state.active = false;
    cancelAnimationFrame(state.rafId);
    document.body.classList.remove("sim-active");
    document.getElementById("sim-hud-top")?.classList.remove("show");
    document.getElementById("sim-hud-bot")?.classList.remove("show");
    document.getElementById("tools-sim-btn")?.classList.remove("active");
    clearNodeClasses();
    const layer = document.getElementById("cpn-sim-layer");
    if (layer) layer.innerHTML = "";
  }

  function mountHud() {
    if (document.getElementById("sim-hud-top")) return;

    const top = document.createElement("div");
    top.id = "sim-hud-top";
    top.setAttribute("role", "region");
    top.setAttribute("aria-label", "Live Scenario Simulator");
    top.innerHTML = `
      <span class="sim-badge"><i class="sim-live-dot"></i>Live Sim</span>
      <div class="sim-scen-tabs">
        ${SCENARIOS.map(s => `<button type="button" class="sim-scen-btn" data-scen="${s.id}">${s.short}</button>`).join("")}
      </div>
      <div class="sim-mode-toggle" role="group" aria-label="Compare with vs without Cisco">
        <button type="button" class="sim-mode-btn" data-sim-mode="without">Without Cisco</button>
        <button type="button" class="sim-mode-btn on" data-sim-mode="with">With One Cisco</button>
      </div>
      <button type="button" class="sim-ctrl-btn" id="sim-pause-btn">❚❚ Pause</button>
      <button type="button" class="sim-ctrl-btn" id="sim-close-btn" aria-label="Close simulator">✕</button>`;
    document.body.appendChild(top);

    const bot = document.createElement("div");
    bot.id = "sim-hud-bot";
    bot.setAttribute("aria-live", "polite");
    document.body.appendChild(bot);

    top.querySelectorAll(".sim-scen-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.scenarioId = btn.dataset.scen;
        restartPlayback();
      });
    });
    top.querySelectorAll(".sim-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.simMode;
        restartPlayback();
      });
    });
    document.getElementById("sim-pause-btn")?.addEventListener("click", () => {
      if (state.paused) {
        state.paused = false;
        state.startTime = performance.now();
      } else {
        state.elapsedBeforePause += performance.now() - state.startTime;
        state.paused = true;
      }
      renderHud();
      updateStepCards(state.lastStepIdx);
    });
    document.getElementById("sim-close-btn")?.addEventListener("click", close);

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state.active) close();
    });

    // Inject crisp trigger button into #tools bar
    const tools = document.getElementById("tools");
    if (tools && !document.getElementById("tools-sim-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "tools-sim-btn";
      b.className = "tools-btn";
      b.title = "Live Scenario & Packet Simulator (With vs. Without Cisco)";
      b.innerHTML = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 2.8 13.2 8 4 13.2V2.8z" fill="currentColor"/></svg><span>Simulate</span>`;
      b.addEventListener("click", () => (state.active ? close() : open()));
      tools.appendChild(b);
    }

    // Periodically refresh subtle domain halos when Families canvas settles
    setTimeout(refreshDomainHalos, 1200);
  }

  window.__cpnSimulator = { open, close, refreshDomainHalos, isActive: () => state.active };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountHud);
  } else {
    mountHud();
  }
})();
