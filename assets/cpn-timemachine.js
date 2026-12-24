/**
 * 33-Year Cisco "Time Machine" (1993 -> 2026)
 * Plays back the historical emergence of Cisco's portfolio directly on the live Families graph.
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const MIN_YEAR = 1993;
  const MAX_YEAR = 2026;

  // Curated Cisco origin/acquisition years for families (augmented dynamically with CPN_ACQUISITIONS)
  const FAMILY_ORIGIN_YEAR = {
    "catalyst-access": 1993,
    "catalyst-core": 1994,
    "wan-routers": 1996,
    "isr-routers": 1998,
    "unified-cm": 1999,
    "ip-phones": 1999,
    "conf-phones": 2000,
    "catalyst-wireless": 2000,
    "secure-email": 2007,
    "secure-web": 2007,
    "webex-meetings": 2007,
    "nexus": 2008,
    "ucs": 2009,
    "industrial-eth": 2009,
    "room-systems": 2010,
    "desk-devices": 2010,
    "ise": 2011,
    "meraki-mx": 2012,
    "meraki-switches": 2012,
    "meraki-wireless": 2012,
    "sf-branch": 2013,
    "sf-enterprise": 2013,
    "secure-endpoint": 2013,
    "talos": 2014,
    "aci": 2014,
    "umbrella": 2015,
    "stealthwatch": 2015,
    "webex-app": 2015,
    "secure-workload": 2016,
    "hyperflex": 2016,
    "sdwan": 2017,
    "appdynamics": 2017,
    "catalyst-center": 2017,
    "intersight": 2017,
    "duo": 2018,
    "webex-calling": 2018,
    "webex-cc": 2018,
    "cisco-headsets": 2018,
    "silicon-one": 2019,
    "cyber-vision": 2019,
    "thousandeyes": 2020,
    "nexus-dashboard": 2020,
    "webex-connect": 2021,
    "vuln-mgmt": 2021,
    "fso": 2021,
    "secure-client": 2022,
    "secure-access": 2023,
    "xdr": 2023,
    "multicloud-defense": 2023,
    "secure-equipment": 2023,
    "splunk": 2024,
    "hypershield": 2024,
    "identity-intel": 2024,
    "ai-defense": 2025,
    "secure-routers": 2025,
    "nexus-one": 2025,
    "cloud-control": 2026,
    "cisco-iq": 2026
  };

  const MILESTONES = [
    { year: 1993, title: "Crescendo Communications · Catalyst Born", sub: "Cisco's first acquisition launches the Catalyst Ethernet switching dynasty." },
    { year: 1996, title: "StrataCom ($4B) · Carrier & WAN Backbone", sub: "ATM & core routing establish Cisco as the backbone of the commercial internet." },
    { year: 2000, title: "Aironet & Unified Communications Era", sub: "Enterprise Wi-Fi and IP telephony transform corporate campuses worldwide." },
    { year: 2007, title: "Webex ($3.2B) & IronPort · Cloud Collab & Security", sub: "Cloud meetings and email/web security broaden Cisco beyond hardware." },
    { year: 2009, title: "Cisco UCS & Nexus · Unified Data Center Fabric", sub: "Converged compute and Nexus switching reshape modern enterprise data centers." },
    { year: 2010, title: "Tandberg ($3.3B) · Global Video & Room Systems", sub: "TelePresence and purpose-built video endpoints redefine executive boardrooms." },
    { year: 2012, title: "Meraki ($1.2B) · Cloud-Managed Networking", sub: "Zero-touch cloud dashboard management scales across millions of branches." },
    { year: 2013, title: "Sourcefire ($2.7B) · Next-Gen Firewall & Talos", sub: "Snort, Firepower, and AMP anchor Cisco's modern threat intelligence and NGFW line." },
    { year: 2017, title: "Viptela, AppDynamics & Catalyst Center", sub: "Intent-based SD-WAN, full-stack APM, and automated campus assurance converge." },
    { year: 2018, title: "Duo Security ($2.35B) · Zero Trust Identity", sub: "Frictionless MFA and device trust become the front door to Zero Trust." },
    { year: 2020, title: "ThousandEyes · Internet & Cloud Intelligence", sub: "End-to-end visibility across every ISP, cloud, and SaaS hop." },
    { year: 2024, title: "Splunk ($28B) & Cisco Hypershield", sub: "Cisco's largest acquisition unites SIEM/observability with AI-native distributed security." },
    { year: 2025, title: "AI Defense, Secure Routers & AI Pods", sub: "Runtime AI guardrails, 800G Silicon One fabrics, and turnkey UCS AI infrastructure." },
    { year: 2026, title: "One Cisco · Cloud Control & Cisco IQ", sub: "AgenticOps, unified platform intelligence, and CNSA 2.0 Post-Quantum readiness." }
  ];

  const ERAS = [
    { id: "e1", label: "1993–2000 Core Internet", year: 1996 },
    { id: "e2", label: "2001–2010 Collab & DC", year: 2009 },
    { id: "e3", label: "2011–2019 Cloud & Security", year: 2017 },
    { id: "e4", label: "2020–2026 AI & Resilience", year: 2026 }
  ];

  const state = {
    active: false,
    playing: false,
    year: MIN_YEAR,
    speed: 1, // 1x | 2x | 4x
    timerId: 0,
    originCache: null
  };

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function buildOriginMap() {
    if (state.originCache) return state.originCache;
    const map = { ...FAMILY_ORIGIN_YEAR };
    const acqs = window.CPN_ACQUISITIONS?.acquisitions || window.CPN_ACQUISITIONS?.items || [];
    acqs.forEach(item => {
      const yr = parseInt(String(item.announced || "").slice(0, 4), 10);
      if (!Number.isFinite(yr)) return;
      (item.families || []).forEach(fid => {
        if (!map[fid] || yr < map[fid]) map[fid] = yr;
      });
    });
    state.originCache = map;
    return map;
  }

  function familyYear(id) {
    const map = buildOriginMap();
    return map[id] || 2016;
  }

  function acqCountThrough(year) {
    const acqs = window.CPN_ACQUISITIONS?.acquisitions || window.CPN_ACQUISITIONS?.items || [];
    let c = 0;
    for (let i = 0; i < acqs.length; i++) {
      const yr = parseInt(String(acqs[i].announced || "").slice(0, 4), 10);
      if (yr <= year) c++;
    }
    return c;
  }

  function ensureRippleLayer() {
    const gm = document.getElementById("gm")
      || document.querySelector("#gs g.nd")?.parentNode?.parentNode
      || document.querySelector("#gs > g");
    if (!gm) return null;
    let layer = document.getElementById("cpn-tm-layer");
    if (!layer) {
      layer = svgEl("g", { id: "cpn-tm-layer", style: "pointer-events:none" });
      gm.appendChild(layer);
    }
    return layer;
  }

  function spawnArrivalRipple(x, y) {
    const layer = ensureRippleLayer();
    if (!layer) return;
    const c = svgEl("circle", {
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: "16",
      fill: "none",
      stroke: "#02c8ff",
      "stroke-width": "2.4",
      class: "tm-ripple"
    });
    layer.appendChild(c);
    setTimeout(() => c.remove(), 1250);
  }

  function nearestMilestone(year) {
    let best = MILESTONES[0];
    for (let i = 0; i < MILESTONES.length; i++) {
      if (MILESTONES[i].year <= year) best = MILESTONES[i];
    }
    return best;
  }

  function applyYear(year, animateNew = true) {
    state.year = Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
    let activeFamilies = 0;

    document.querySelectorAll("#gs g.nd").forEach(el => {
      const d = el.__data__;
      if (!d) return;
      const fy = familyYear(d.id);
      const isFuture = fy > state.year;
      const isJustArrived = fy === state.year || (fy === state.year - 1 && state.year > MIN_YEAR);
      el.classList.toggle("tm-future", isFuture);
      el.classList.toggle("tm-present", !isFuture);
      el.classList.toggle("tm-new", fy === state.year);
      if (!isFuture) activeFamilies++;
      if (animateNew && fy === state.year && Number.isFinite(d.x) && Number.isFinite(d.y)) {
        spawnArrivalRipple(d.x, d.y);
      }
      void isJustArrived;
    });

    document.querySelectorAll("#gs line.lv").forEach(ln => {
      const d = ln.__data__;
      if (!d) return;
      const sId = typeof d.source === "object" ? d.source.id : d.source;
      const tId = typeof d.target === "object" ? d.target.id : d.target;
      const vis = familyYear(sId) <= state.year && familyYear(tId) <= state.year;
      ln.classList.toggle("tm-link-future", !vis);
      ln.classList.toggle("tm-link-present", vis);
    });

    const yrEl = document.getElementById("tm-year-val");
    const famEl = document.getElementById("tm-kpi-fam");
    const acqEl = document.getElementById("tm-kpi-acq");
    const range = document.getElementById("tm-range");
    if (yrEl) yrEl.textContent = String(state.year);
    if (famEl) famEl.textContent = `${activeFamilies} families`;
    if (acqEl) acqEl.textContent = `${acqCountThrough(state.year)} acquisitions`;
    if (range) range.value = String(state.year);

    const ms = nearestMilestone(state.year);
    const msBox = document.getElementById("tm-milestone");
    if (msBox && ms) {
      msBox.innerHTML = `
        <span class="tm-ms-yr">${ms.year}</span>
        <div class="tm-ms-body">
          <div class="tm-ms-title">${ms.title}</div>
          <div class="tm-ms-sub">${ms.sub}</div>
        </div>`;
    }

    document.querySelectorAll("#tm-bar .tm-era-btn").forEach(b => {
      const ey = Number(b.dataset.yr);
      b.classList.toggle("on", Math.abs(ey - state.year) <= 3);
    });
  }

  function stopTimer() {
    clearInterval(state.timerId);
    state.timerId = 0;
    state.playing = false;
    const playBtn = document.getElementById("tm-play-btn");
    if (playBtn) playBtn.textContent = "▶ Play 33 Years";
  }

  function startTimer() {
    stopTimer();
    if (state.year >= MAX_YEAR) applyYear(MIN_YEAR, false);
    state.playing = true;
    const playBtn = document.getElementById("tm-play-btn");
    if (playBtn) playBtn.textContent = "❚❚ Pause";

    const stepMs = Math.round(780 / state.speed);
    state.timerId = setInterval(() => {
      if (!state.active) { stopTimer(); return; }
      if (state.year >= MAX_YEAR) {
        stopTimer();
        return;
      }
      applyYear(state.year + 1, true);
    }, stepMs);
  }

  function open(opts = {}) {
    window.__cpnPqcStudio?.close?.();
    window.__cpnSimulator?.close?.();
    window.__cpnSolutionsUI?.closeOverlay?.();
    window.closeGuidedWizard?.(false);
    window.CPN_RefreshTimeline?.close?.();
    window.CPN_AcquisitionTimeline?.close?.();

    if (!state.active) {
      const curMode = typeof window.getViewMode === "function" ? window.getViewMode() : "overview";
      const curPillar = typeof window.getFocusedPillarId === "function" ? window.getFocusedPillarId() : null;
      state.returnView = { mode: curMode, focusPillar: curPillar };
    }
    const ensureFamilies = typeof window.getViewMode === "function" && window.getViewMode() !== "families";
    if (ensureFamilies && typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
    }

    state.active = true;
    document.body.classList.add("tm-active");
    document.getElementById("tm-bar")?.classList.add("show");
    document.getElementById("tm-milestone")?.classList.add("show");
    document.getElementById("tools-tm-btn")?.classList.add("active");

    const startYear = Number.isFinite(opts.year) ? opts.year : MIN_YEAR;
    setTimeout(() => {
      if (!state.active) return;
      applyYear(startYear, false);
      if (opts.autoplay !== false) startTimer();
    }, ensureFamilies ? 520 : 60);
  }

  function close(opts = {}) {
    if (!state.active) return;
    const ret = state.returnView;
    state.returnView = null;
    stopTimer();
    state.active = false;
    document.body.classList.remove("tm-active");
    document.getElementById("tm-bar")?.classList.remove("show");
    document.getElementById("tm-milestone")?.classList.remove("show");
    document.getElementById("tools-tm-btn")?.classList.remove("active");
    document.querySelectorAll("#gs g.nd").forEach(el => el.classList.remove("tm-future", "tm-present", "tm-new"));
    document.querySelectorAll("#gs line.lv").forEach(ln => ln.classList.remove("tm-link-future", "tm-link-present"));
    const layer = document.getElementById("cpn-tm-layer");
    if (layer) layer.innerHTML = "";
    if (!opts?.skipRestore && ret && typeof window.applyViewLevel === "function") {
      if (ret.mode === "overview") window.applyViewLevel("overview");
      else if (ret.mode === "families" && ret.focusPillar) window.applyViewLevel("families", { focusPillar: ret.focusPillar });
    }
  }

  function mountUi() {
    if (document.getElementById("tm-bar")) return;

    const ms = document.createElement("div");
    ms.id = "tm-milestone";
    ms.setAttribute("aria-live", "polite");
    document.body.appendChild(ms);

    const bar = document.createElement("div");
    bar.id = "tm-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "33-Year Cisco Portfolio Time Machine");
    bar.innerHTML = `
      <div class="tm-top-row">
        <div class="tm-left-ctrls">
          <button type="button" class="tm-play-btn" id="tm-play-btn">▶ Play 33 Years</button>
          <span class="tm-big-year" id="tm-year-val">1993</span>
          <div class="tm-kpis">
            <span class="tm-kpi" id="tm-kpi-fam">0 families</span>
            <span class="tm-kpi" id="tm-kpi-acq">0 acquisitions</span>
          </div>
        </div>
        <div class="tm-right-ctrls">
          <button type="button" class="tm-spd-btn" id="tm-spd-btn">1×</button>
          <button type="button" class="tm-spd-btn" id="tm-share-btn" title="Copy direct link to Time Machine">Copy Link</button>
          <button type="button" class="tm-close-btn" id="tm-close-btn" aria-label="Close Time Machine">✕</button>
        </div>
      </div>
      <div class="tm-slider-wrap">
        <span class="tm-bound">${MIN_YEAR}</span>
        <input type="range" id="tm-range" min="${MIN_YEAR}" max="${MAX_YEAR}" step="1" value="${MIN_YEAR}" aria-label="Portfolio year"/>
        <span class="tm-bound">${MAX_YEAR}</span>
      </div>
      <div class="tm-eras">
        ${ERAS.map(e => `<button type="button" class="tm-era-btn" data-yr="${e.year}">${e.label}</button>`).join("")}
      </div>`;
    document.body.appendChild(bar);

    document.getElementById("tm-play-btn")?.addEventListener("click", () => {
      if (state.playing) stopTimer();
      else startTimer();
    });
    document.getElementById("tm-spd-btn")?.addEventListener("click", e => {
      state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 4 : 1;
      e.currentTarget.textContent = `${state.speed}×`;
      if (state.playing) startTimer();
    });
    document.getElementById("tm-share-btn")?.addEventListener("click", (e) => window.__cpnDeepLink?.copy?.("time-machine", {}, e.currentTarget));
    document.getElementById("tm-close-btn")?.addEventListener("click", close);
    document.getElementById("tm-range")?.addEventListener("input", e => {
      stopTimer();
      applyYear(Number(e.target.value), true);
    });
    bar.querySelectorAll(".tm-era-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        stopTimer();
        applyYear(Number(btn.dataset.yr), true);
      });
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state.active) close();
    });

    // Inject crisp trigger button into #tools bar
    const tools = document.getElementById("tools");
    if (tools && !document.getElementById("tools-tm-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "tools-tm-btn";
      b.className = "tools-btn";
      b.title = "33-Year Cisco Portfolio Time Machine (1993 → 2026)";
      b.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.6"/></svg><span>Time Machine</span>`;
      b.addEventListener("click", () => (state.active ? close() : open()));
      tools.appendChild(b);
    }
  }

  window.__cpnTimeMachine = { open, close, isActive: () => state.active };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUi);
  } else {
    mountUi();
  }
})();
