/**
 * Cisco Portfolio Navigator — Thumb-First Mobile Browser View
 *
 * Works in two modes with zero duplication:
 *  1) Standalone lightweight entry: mobile.html (loads assets/cpn-mobile-data.js)
 *  2) Auto-enabled on narrow/touch viewports inside index.html (<= 820px or ?mobile=1),
 *     with opt-in fallbacks to Desktop View, 3D Map, and Design Studio.
 */
(function () {
  "use strict";

  const MOBILE_BP = 820;
  const COMPARE_KEY = "cpn-mobile-compare-v1";
  const THEME_KEY = "cpn-theme";
  const PREFER_DESKTOP_KEY = "cpn-prefer-desktop";

  const PILLAR_EXPLAINER_META = [
    { id: "connectivity", label: "Connectivity", title: "Intelligent Connectivity", subtitle: "Branch, Campus & Agentic Traffic Scale", duration: "1:16", color: "#02c8ff", audio: "assets/solution-explainers/connectivity.m4a", url: "solution-explainer.html?pillar=connectivity" },
    { id: "workplaces", label: "Workplaces", title: "Future-Proofed Workplaces", subtitle: "Wireless, Hybrid Meetings & AI CX", duration: "1:13", color: "#2dce5c", audio: "assets/solution-explainers/workplaces.m4a", url: "solution-explainer.html?pillar=workplaces" },
    { id: "ai-dc", label: "AI & Data Center", title: "AI-Ready Data Centers", subtitle: "Lossless Fabrics, Compute & Cost Clarity", duration: "1:18", color: "#0a60ff", audio: "assets/solution-explainers/ai-dc.m4a", url: "solution-explainer.html?pillar=ai-dc" },
    { id: "resilience", label: "Resilience & Ops", title: "Digital Resilience & Ops", subtitle: "Zero Trust, Agentic SOC & Quantum Agility", duration: "1:24", color: "#ff9000", audio: "assets/solution-explainers/resilience.m4a", url: "solution-explainer.html?pillar=resilience" }
  ];

  const FEATURED_BRIEFINGS = [
    {
      id: "intro",
      kicker: "Portfolio Overview · 1:39",
      title: "Cisco Portfolio Navigator Intro",
      subtitle: "How 58 product families & 370+ products connect across One Cisco",
      audio: "assets/intro-explainer/master_audio.m4a",
      url: "intro-explainer.html",
      color: "#00bceb"
    },
    {
      id: "pqc",
      kicker: "Post-Quantum · 3:28",
      title: "AI Just Stress-Tested PQC — Don't Pause. Accelerate.",
      subtitle: "CNSA 2.0 timeline, ML-KEM/ML-DSA, and Cisco PQC readiness",
      audio: "assets/pqc-explainer/master_audio.m4a",
      url: "pqc-explainer.html",
      color: "#34d399"
    }
  ];

  const QUICK_SEARCH_TERMS = [
    "Wi-Fi 7", "Zero Trust", "SASE", "Nexus", "Webex", "Splunk", "Post-Quantum", "Firewall", "Meraki", "Catalyst"
  ];

  const STARTER_COMPARISONS = [
    { label: "Campus Switching", items: ["family:catalyst-access", "family:meraki-switches", "family:catalyst-core"] },
    { label: "Security & SASE", items: ["family:sf-branch", "family:secure-access", "family:hypershield"] },
    { label: "Room Video Devices", items: ["product:room-bar", "product:room-bar-pro", "product:board-pro-g3-55"] }
  ];

  const state = {
    active: false,
    initialized: false,
    standalone: document.documentElement.dataset.cpnMobileStandalone === "1",
    tab: "explore",
    pillarFilter: "all",       // "all" | "ai-dc" | "workplaces" | "resilience" | "connectivity" | "ai"
    catFilter: "all",          // "all" | networking | security | collaboration | computing | observability
    solPillar: "all",          // "all" | connectivity | workplaces | ai-dc | resilience
    persona: "netops",         // "netops" | "cio" | "ciso"
    briefingPillar: "all",
    searchQuery: "",
    searchFilter: "all",       // "all" | "families" | "products" | "solutions" | "lifecycle" | "pqc"
    compareList: [],           // ["family:nexus", "product:room-bar"]
    sheetStack: [],            // [{ type: "family"|"product"|"solution"|"fallback"|"compare-picker", id, ... }]
    activeAudio: null,         // { id, kicker, title, src, url }
    audioSpeed: 1,
    data: null,
    indexes: null
  };

  let rootEl = null;
  let mainEl = null;
  let sheetBackdropEl = null;
  let sheetEl = null;
  let toastEl = null;
  let toastTimer = null;
  let audioEl = null;
  let returnPillEl = null;

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function getSearchParams() {
    try { return new URLSearchParams(location.search || ""); }
    catch { return new URLSearchParams(); }
  }

  function shouldAutoActivate() {
    if (state.standalone) return true;
    const sp = getSearchParams();
    if (sp.get("mode") === "kiosk" || sp.get("mode") === "room" || sp.get("lite") === "1") return false;
    if (sp.get("mobile") === "1" || sp.get("view") === "mobile") return true;
    if (sp.get("desktop") === "1" || sp.get("view") === "desktop") return false;
    try {
      if (sessionStorage.getItem(PREFER_DESKTOP_KEY) === "1") return false;
    } catch {}
    return window.innerWidth <= MOBILE_BP;
  }

  function readData() {
    if (window.__CPN_MOBILE_DATA) return window.__CPN_MOBILE_DATA;
    return null;
  }

  function buildIndexes(data) {
    const nodeById = Object.create(null);
    const prodById = Object.create(null);
    const productsByFamily = Object.create(null);
    const linksByFamily = Object.create(null);
    const pillarByFamily = Object.create(null);

    const aiDcSet = new Set(data.PILLAR_SETS?.["ai-dc"] || []);
    const wpSet = new Set(data.PILLAR_SETS?.workplaces || []);
    const resConnSet = new Set(data.PILLAR_SETS?.resilienceConnectivity || []);
    const connSet = new Set(data.ONE_CISCO?.connectivity?.families || []);
    const aiSet = new Set(data.ONE_CISCO?.aiAccelerated || []);

    (data.NODES || []).forEach((n) => {
      nodeById[n.id] = n;
      productsByFamily[n.id] = [];
      linksByFamily[n.id] = [];
      if (aiDcSet.has(n.id)) pillarByFamily[n.id] = "ai-dc";
      else if (wpSet.has(n.id)) pillarByFamily[n.id] = "workplaces";
      else if (resConnSet.has(n.id)) pillarByFamily[n.id] = "resilience";
      else if (n.category === "security" || n.category === "observability") pillarByFamily[n.id] = "resilience";
      else if (n.category === "collaboration") pillarByFamily[n.id] = "workplaces";
      else if (n.category === "computing") pillarByFamily[n.id] = "ai-dc";
      else pillarByFamily[n.id] = "resilience";
    });

    (data.PRODUCTS || []).forEach((p) => {
      prodById[p.id] = p;
      if (!productsByFamily[p.family]) productsByFamily[p.family] = [];
      productsByFamily[p.family].push(p);
    });

    (data.LINKS || []).forEach((l) => {
      const s = typeof l.source === "object" ? l.source.id : l.source;
      const t = typeof l.target === "object" ? l.target.id : l.target;
      if (!s || !t) return;
      if (linksByFamily[s]) linksByFamily[s].push({ otherId: t, label: l.label || "", type: l.type || "direct" });
      if (linksByFamily[t]) linksByFamily[t].push({ otherId: s, label: l.label || "", type: l.type || "direct" });
    });

    const pillarById = Object.create(null);
    (data.ONE_CISCO?.pillars || []).forEach((p) => { pillarById[p.id] = p; });

    return { nodeById, prodById, productsByFamily, linksByFamily, pillarByFamily, pillarById, connSet, aiSet };
  }

  function loadCompareList() {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) state.compareList = parsed.slice(0, 4);
      }
    } catch {}
  }

  function saveCompareList() {
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(state.compareList)); } catch {}
    updateCompareBadge();
  }

  function compareKey(kind, id) {
    return `${kind}:${id}`;
  }

  function inCompare(kind, id) {
    return state.compareList.includes(compareKey(kind, id));
  }

  function toggleCompare(kind, id, silent) {
    const key = compareKey(kind, id);
    const idx = state.compareList.indexOf(key);
    if (idx >= 0) {
      state.compareList.splice(idx, 1);
      saveCompareList();
      if (!silent) showToast("Removed from Compare");
      return false;
    }
    if (state.compareList.length >= 4) {
      if (!silent) showToast("Compare holds up to 4 items");
      return false;
    }
    state.compareList.push(key);
    saveCompareList();
    if (!silent) showToast("Added to Compare");
    return true;
  }

  function updateCompareBadge() {
    if (!rootEl) return;
    const badge = rootEl.querySelector("[data-m-compare-badge]");
    if (!badge) return;
    const n = state.compareList.length;
    badge.textContent = String(n);
    badge.classList.toggle("show", n > 0);
  }

  function getFamilyHero(fid) {
    return (window.CPN_FAMILY_HERO_IMAGES && window.CPN_FAMILY_HERO_IMAGES[fid]) || null;
  }

  function getProductPhoto(pid, fid) {
    return (window.CPN_PRODUCT_PHOTOS && window.CPN_PRODUCT_PHOTOS[pid]) || getFamilyHero(fid) || null;
  }

  function getPqcStatus(fid) {
    const pqc = window.__cpnPQC;
    if (!pqc || typeof pqc.status !== "function") return "none";
    return pqc.status(fid) || "none";
  }

  function pqcBadgeLabel(st) {
    if (st === "dec") return "PQC · Dec 2026";
    if (st === "2027") return "PQC · 2027";
    if (st === "assess") return "PQC · Assess";
    return "";
  }

  function getProblems() {
    const api = window.__cpnProblems;
    if (!api) return [];
    if (typeof api.all === "function") return api.all();
    if (Array.isArray(api.PROBLEMS)) return api.PROBLEMS;
    return [];
  }

  function buildDesktopUrl(opts = {}) {
    const base = state.standalone
      ? new URL("index.html", location.href)
      : new URL(location.pathname, location.origin);
    base.search = "";
    base.hash = "";
    if (opts.desktop !== false) base.searchParams.set("desktop", "1");
    if (opts.open) base.searchParams.set("open", opts.open);
    if (opts.pillar) base.searchParams.set("pillar", opts.pillar);
    if (opts.solution) base.searchParams.set("solution", opts.solution);
    if (opts.family) base.hash = `family=${encodeURIComponent(opts.family)}`;
    if (opts.product) base.hash = `product=${encodeURIComponent(opts.product)}`;
    return base.toString();
  }

  function buildMobileShareUrl(opts = {}) {
    const u = new URL(location.pathname, location.origin);
    u.search = "";
    u.hash = "";
    if (opts.tab) u.searchParams.set("tab", opts.tab);
    if (opts.family) u.searchParams.set("family", opts.family);
    if (opts.product) u.searchParams.set("product", opts.product);
    if (opts.solution) u.searchParams.set("solution", opts.solution);
    if (opts.compare && opts.compare.length) u.searchParams.set("compare", opts.compare.join(","));
    return u.toString();
  }

  async function shareOrCopy(url, title) {
    if (navigator.share) {
      try {
        await navigator.share({ title: title || "Cisco Portfolio Navigator", url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied — paste on desktop or share");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); showToast("Link copied"); } catch { showToast(url); }
      ta.remove();
    }
  }

  function openDesktopFeature(target) {
    if (state.standalone) {
      const map = {
        desktop: buildDesktopUrl({ desktop: true }),
        spatial: buildDesktopUrl({ desktop: true, open: "spatial" }),
        "design-studio": buildDesktopUrl({ desktop: true, open: "design-studio" }),
        pqc: buildDesktopUrl({ desktop: true, open: "pqc" })
      };
      location.href = map[target] || map.desktop;
      return;
    }

    // Running inside index.html: opt out of mobile shell for this session & trigger desktop feature
    try { sessionStorage.setItem(PREFER_DESKTOP_KEY, "1"); } catch {}
    deactivate();
    ensureReturnPill();

    if (target === "spatial") {
      const btn = document.querySelector('#vm-seg button[data-vm="spatial"]');
      if (btn) btn.click();
    } else if (target === "design-studio") {
      const btn = document.getElementById("design-studio-btn");
      if (btn) btn.click();
    } else if (target === "pqc") {
      const btn = document.getElementById("pqc-btn");
      if (btn) btn.click();
    }
  }

  function applyTheme(next) {
    const t = next === "light" ? "light" : "dark";
    if (t === "light") document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    if (window.__cpnV2 && typeof window.__cpnV2.applyCpnTheme === "function") {
      window.__cpnV2.applyCpnTheme(t);
    }
    updateThemeIcon();
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function updateThemeIcon() {
    if (!rootEl) return;
    const btn = rootEl.querySelector("[data-m-theme-btn]");
    if (!btn) return;
    const isLight = currentTheme() === "light";
    btn.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
    btn.innerHTML = isLight
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = new Audio();
    audioEl.preload = "metadata";
    audioEl.addEventListener("timeupdate", syncPlayerUi);
    audioEl.addEventListener("loadedmetadata", syncPlayerUi);
    audioEl.addEventListener("play", syncPlayerUi);
    audioEl.addEventListener("pause", syncPlayerUi);
    audioEl.addEventListener("ended", syncPlayerUi);
    audioEl.addEventListener("error", () => showToast("Audio unavailable in this browser"));
    return audioEl;
  }

  function playAudioBriefing(track) {
    const a = ensureAudioEl();
    const same = state.activeAudio && state.activeAudio.src === track.src;
    state.activeAudio = track;
    if (!same) {
      a.src = track.src;
      a.playbackRate = state.audioSpeed;
      a.play().catch(() => {});
    } else if (a.paused) {
      a.play().catch(() => {});
    } else {
      a.pause();
    }
    if (state.tab === "briefings") renderCurrentTab();
    syncPlayerUi();
  }

  function syncPlayerUi() {
    if (!rootEl || !audioEl) return;
    const playing = !audioEl.paused && !audioEl.ended;
    rootEl.querySelectorAll("[data-m-player-play]").forEach((btn) => {
      const targetSrc = btn.dataset.src || "";
      const isThis = !targetSrc || (state.activeAudio && state.activeAudio.src === targetSrc);
      const showPause = isThis && playing;
      btn.setAttribute("aria-label", showPause ? "Pause audio" : "Play audio");
      btn.innerHTML = showPause
        ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2.5" width="3.5" height="11" rx="1"/><rect x="9.5" y="2.5" width="3.5" height="11" rx="1"/></svg>`
        : `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.2 2.4 13.2 8l-9 5.6V2.4z"/></svg>`;
    });
    const range = rootEl.querySelector("[data-m-player-range]");
    const time = rootEl.querySelector("[data-m-player-time]");
    if (range && isFinite(audioEl.duration) && audioEl.duration > 0) {
      range.max = String(Math.floor(audioEl.duration));
      range.value = String(Math.floor(audioEl.currentTime || 0));
    }
    if (time) {
      time.textContent = `${formatTime(audioEl.currentTime || 0)} / ${formatTime(audioEl.duration || 0)}`;
    }
  }

  /* ── Filtering Helpers ───────────────────────────────────────────────── */
  function filteredFamilies() {
    const { NODES } = state.data;
    const { pillarByFamily, connSet, aiSet } = state.indexes;
    return NODES.filter((n) => {
      if (state.pillarFilter === "connectivity") {
        if (!connSet.has(n.id)) return false;
      } else if (state.pillarFilter === "ai") {
        if (!aiSet.has(n.id)) return false;
      } else if (state.pillarFilter !== "all") {
        if (pillarByFamily[n.id] !== state.pillarFilter) return false;
      }
      if (state.catFilter !== "all" && n.category !== state.catFilter) return false;
      return true;
    });
  }

  /* ── Render: Explore Tab ─────────────────────────────────────────────── */
  function renderExplore() {
    const { ONE_CISCO, CATS, PILLAR_SUMMARIES, NODES } = state.data;
    const { productsByFamily, pillarByFamily, connSet, aiSet } = state.indexes;

    const deckItems = [
      {
        id: "all",
        kicker: "One Cisco Portfolio",
        title: "All 3 Strategic Pillars",
        promise: ONE_CISCO.headline,
        color: "#00bceb",
        count: `${NODES.length} families · ${state.data.PRODUCTS.length} products`
      },
      ...ONE_CISCO.pillars.map((p) => {
        const count = NODES.filter((n) => pillarByFamily[n.id] === p.id).length;
        return {
          id: p.id,
          kicker: "One Cisco Pillar",
          title: p.label,
          promise: p.promise,
          color: p.color,
          count: `${count} families`
        };
      }),
      {
        id: "connectivity",
        kicker: "Foundation",
        title: ONE_CISCO.connectivity.label,
        promise: "SD-WAN, SASE, switching, wireless, and identity uniting every pillar.",
        color: ONE_CISCO.connectivity.color,
        count: `${connSet.size} core families`
      },
      {
        id: "ai",
        kicker: ONE_CISCO.aiLabel,
        title: "Cisco AI-Accelerated",
        promise: "AI-native platforms spanning Silicon One, Nexus One, Hypershield, AI Defense, and Cisco IQ.",
        color: "#00bceb",
        count: `${aiSet.size} AI families`
      }
    ];

    const families = filteredFamilies();
    const featuredWithHero = families.filter((n) => getFamilyHero(n.id)).slice(0, 10);
    const activeVp = PILLAR_SUMMARIES && PILLAR_SUMMARIES[state.pillarFilter];

    const pillarDeckHtml = deckItems.map((d, idx) => `
      <button type="button" class="cpn-m-pillar-card${state.pillarFilter === d.id ? " active" : ""}"
        style="--pillar-color:${esc(d.color)}"
        data-m-pillar="${esc(d.id)}" data-carousel-idx="${idx}">
        <div class="cpn-m-pillar-kicker"><span class="cpn-m-pillar-dot"></span>${esc(d.kicker)}</div>
        <div class="cpn-m-pillar-title">${esc(d.title)}</div>
        <div class="cpn-m-pillar-promise">${esc(d.promise)}</div>
        <div class="cpn-m-pillar-foot">
          <span class="cpn-m-pillar-pill">${esc(d.count)}</span>
          <span>${state.pillarFilter === d.id ? "Active lens" : "Tap to filter →"}</span>
        </div>
      </button>
    `).join("");

    const dotsHtml = deckItems.map((d, idx) => `
      <button type="button" class="cpn-m-dot${state.pillarFilter === d.id ? " active" : ""}"
        aria-label="Select ${esc(d.title)}" data-m-pillar-dot="${idx}" data-m-pillar="${esc(d.id)}"></button>
    `).join("");

    const vpHtml = activeVp ? `
      <div class="cpn-m-vp-strip" aria-label="Pillar highlights">
        ${(activeVp.highlights || []).map((h) => `
          <div class="cpn-m-vp-card">
            <strong>${esc(h.title)}</strong>
            <span>${esc(h.body)}</span>
          </div>
        `).join("")}
      </div>
    ` : "";

    const catChipsHtml = [
      { id: "all", label: "All domains", color: "#00bceb" },
      ...Object.entries(CATS).map(([id, c]) => ({ id, label: c.label, color: c.color }))
    ].map((c) => `
      <button type="button" class="cpn-m-chip${state.catFilter === c.id ? " active" : ""}"
        style="--chip-color:${esc(c.color)}" data-m-cat="${esc(c.id)}">
        <span class="cpn-m-chip-dot"></span>${esc(c.label)}
      </button>
    `).join("");

    const featuredStripHtml = featuredWithHero.length > 1 ? `
      <div class="cpn-m-sec-head">
        <h2 class="cpn-m-sec-title">Featured Families</h2>
        <span class="cpn-m-sec-meta">Swipe →</span>
      </div>
      <div class="cpn-m-carousel" aria-label="Swipeable featured product families">
        ${featuredWithHero.map((n) => {
          const hero = getFamilyHero(n.id);
          const prodCount = (productsByFamily[n.id] || []).length;
          const cat = CATS[n.category] || { label: n.category, color: "#00bceb" };
          return `
            <article class="cpn-m-snap-card" role="button" tabindex="0" data-m-open-family="${esc(n.id)}">
              <div class="cpn-m-snap-card-media">
                <img src="${esc(hero)}" alt="${esc(n.name)}" loading="lazy" decoding="async"/>
              </div>
              <div class="cpn-m-snap-card-body">
                <div class="cpn-m-badges" style="margin-top:0">
                  <span class="cpn-m-badge" style="color:${esc(cat.color)};border-color:${esc(cat.color)}44">${esc(cat.label)}</span>
                  ${prodCount ? `<span class="cpn-m-badge">${prodCount} models</span>` : ""}
                </div>
                <div class="cpn-m-snap-card-title">${esc(n.name)}</div>
                <div class="cpn-m-snap-card-desc">${esc(n.desc)}</div>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    ` : "";

    const familyListHtml = families.map((n) => renderFamilyRowCard(n)).join("");

    return `
      <div class="cpn-m-sec-head">
        <h2 class="cpn-m-sec-title">One Cisco Pillars</h2>
        <span class="cpn-m-sec-meta">Swipe cards</span>
      </div>
      <div class="cpn-m-carousel" data-m-pillar-carousel aria-label="Swipeable One Cisco pillar cards">
        ${pillarDeckHtml}
      </div>
      <div class="cpn-m-dots">${dotsHtml}</div>
      ${vpHtml}
      <div class="cpn-m-chips" role="tablist" aria-label="Domain filter">${catChipsHtml}</div>
      ${featuredStripHtml}
      <div class="cpn-m-sec-head" style="margin-top:10px">
        <h2 class="cpn-m-sec-title">Product Families</h2>
        <span class="cpn-m-sec-meta">${families.length} shown</span>
      </div>
      <div class="cpn-m-list">
        ${familyListHtml || `<div class="cpn-m-empty"><h3>No matching families</h3><p>Try clearing the pillar or domain filter above.</p></div>`}
      </div>
      <div class="cpn-m-section" style="margin-top:18px">
        ${renderSmartFallbackCard()}
      </div>
    `;
  }

  function renderFamilyRowCard(n) {
    const { CATS } = state.data;
    const { productsByFamily, aiSet } = state.indexes;
    const cat = CATS[n.category] || { label: n.category, color: "#00bceb" };
    const hero = getFamilyHero(n.id);
    const prods = productsByFamily[n.id] || [];
    const pqc = getPqcStatus(n.id);
    const isCmp = inCompare("family", n.id);
    return `
      <div class="cpn-m-card" style="--cat-color:${esc(cat.color)}" role="button" tabindex="0" data-m-open-family="${esc(n.id)}">
        <div class="cpn-m-card-bar"></div>
        ${hero ? `<div class="cpn-m-card-thumb"><img src="${esc(hero)}" alt="" loading="lazy" decoding="async"/></div>` : ""}
        <div class="cpn-m-card-body">
          <div class="cpn-m-card-top">
            <div class="cpn-m-card-name">${esc(n.name)}</div>
            <button type="button" class="cpn-m-cmp-mini${isCmp ? " in-compare" : ""}"
              aria-label="${isCmp ? "Remove from compare" : "Add to compare"}"
              data-m-toggle-cmp="family:${esc(n.id)}">${isCmp ? "✓" : "+"}</button>
          </div>
          <div class="cpn-m-card-desc">${esc(n.desc)}</div>
          <div class="cpn-m-badges">
            <span class="cpn-m-badge" style="color:${esc(cat.color)};border-color:${esc(cat.color)}44">${esc(cat.label)}</span>
            ${prods.length ? `<span class="cpn-m-badge">${prods.length} products</span>` : ""}
            ${aiSet.has(n.id) ? `<span class="cpn-m-badge cpn-m-badge--ai">Cisco AI</span>` : ""}
            ${pqc !== "none" ? `<span class="cpn-m-badge cpn-m-badge--pqc">${esc(pqcBadgeLabel(pqc))}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function renderSmartFallbackCard() {
    return `
      <div class="cpn-m-fallback-card">
        <h3>3D Portfolio Map &amp; Design Studio</h3>
        <p>Mobile defaults to fast 2D cards for instant browsing on phones. Launch the full 3D graph or Design Studio topology builder here if you want to opt in, or send a direct link to open on desktop.</p>
        <div class="cpn-m-btn-row">
          <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-fallback-sheet="open">3D &amp; Design Studio Options</button>
          <button type="button" class="cpn-m-btn" data-m-copy-desktop="home">Open on Desktop</button>
        </div>
      </div>
    `;
  }

  /* ── Render: Solutions Tab ───────────────────────────────────────────── */
  function renderSolutions() {
    const problems = getProblems();
    const { nodeById } = state.indexes;
    const pillars = [
      { id: "all", label: "All Outcomes", color: "#00bceb" },
      { id: "connectivity", label: "Connectivity", color: "#02c8ff" },
      { id: "workplaces", label: "Workplaces", color: "#2dce5c" },
      { id: "ai-dc", label: "AI & Data Center", color: "#0a60ff" },
      { id: "resilience", label: "Resilience & Ops", color: "#ff9000" }
    ];

    const filtered = problems.filter((p) => state.solPillar === "all" || p.pillar === state.solPillar);

    return `
      <div class="cpn-m-sec-head">
        <h2 class="cpn-m-sec-title">Business Solutions</h2>
        <span class="cpn-m-sec-meta">${filtered.length} outcomes</span>
      </div>
      <div class="cpn-m-chips">
        ${pillars.map((p) => `
          <button type="button" class="cpn-m-chip${state.solPillar === p.id ? " active" : ""}"
            style="--chip-color:${esc(p.color)}" data-m-sol-pillar="${esc(p.id)}">
            <span class="cpn-m-chip-dot"></span>${esc(p.label)}
          </button>
        `).join("")}
      </div>
      <div class="cpn-m-section" style="margin-bottom:12px">
        <div class="cpn-m-seg" role="group" aria-label="Persona perspective">
          ${[
            { id: "netops", label: "NetOps" },
            { id: "cio", label: "CIO" },
            { id: "ciso", label: "CISO" }
          ].map((per) => `
            <button type="button" class="${state.persona === per.id ? "active" : ""}" data-m-persona="${esc(per.id)}">${esc(per.label)}</button>
          `).join("")}
        </div>
      </div>
      <div class="cpn-m-list">
        ${filtered.map((p) => {
          const per = (p.personas && p.personas[state.persona]) || {};
          const fams = (p.families || []).slice(0, 4).map((fid) => nodeById[fid]?.name || fid);
          return `
            <article class="cpn-m-sol-card" role="button" tabindex="0" data-m-open-solution="${esc(p.id)}">
              <div class="cpn-m-badges" style="margin-top:0">
                <span class="cpn-m-badge">${esc(p.pillar)}</span>
                <span class="cpn-m-badge cpn-m-badge--ai">Audio Briefing</span>
                ${(p.families || []).length ? `<span class="cpn-m-badge">${p.families.length} families</span>` : ""}
              </div>
              <div class="cpn-m-sol-outcome">${esc(p.outcome)}</div>
              <div class="cpn-m-sol-symptom">${esc(per.symptom || p.symptom)}</div>
              ${per.line ? `<div class="cpn-m-sol-persona-line">${esc(per.line)}</div>` : ""}
              <div class="cpn-m-badges">
                ${fams.map((fn) => `<span class="cpn-m-badge">${esc(fn)}</span>`).join("")}
                ${(p.families || []).length > 4 ? `<span class="cpn-m-badge">+${p.families.length - 4} more</span>` : ""}
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;
  }

  /* ── Render: Search Tab ──────────────────────────────────────────────── */
  function renderSearch() {
    const q = state.searchQuery.trim().toLowerCase();
    const { NODES, PRODUCTS, CATS } = state.data;
    const { nodeById } = state.indexes;
    const problems = getProblems();

    const filters = [
      { id: "all", label: "All" },
      { id: "families", label: "Families" },
      { id: "products", label: "Products" },
      { id: "solutions", label: "Solutions" },
      { id: "lifecycle", label: "EOS / EOL" },
      { id: "pqc", label: "PQC Ready" }
    ];

    const matchText = (hay) => !q || String(hay || "").toLowerCase().includes(q);

    const matchedSolutions = (state.searchFilter === "all" || state.searchFilter === "solutions")
      ? problems.filter((p) =>
          matchText(`${p.id} ${p.outcome} ${p.symptom} ${(p.useCases || []).join(" ")} ${(p.families || []).join(" ")}`)
        ).slice(0, q ? 12 : 4)
      : [];

    const matchedFamilies = (state.searchFilter === "all" || state.searchFilter === "families" || state.searchFilter === "pqc")
      ? NODES.filter((n) => {
          if (state.searchFilter === "pqc" && getPqcStatus(n.id) === "none") return false;
          const pqcHit = window.__cpnPQC && typeof window.__cpnPQC.matches === "function" && q && window.__cpnPQC.matches(n.id, q);
          return pqcHit || matchText(`${n.id} ${n.name} ${n.category} ${n.desc} ${(n.useCases || []).join(" ")} ${(n.industries || []).join(" ")}`);
        }).slice(0, q ? 20 : 8)
      : [];

    const matchedProducts = (state.searchFilter === "all" || state.searchFilter === "products" || state.searchFilter === "lifecycle")
      ? PRODUCTS.filter((p) => {
          if (state.searchFilter === "lifecycle" && p.status === "current") return false;
          const famName = nodeById[p.family]?.name || p.family;
          return matchText(`${p.id} ${p.name} ${famName} ${p.status} ${p.desc} ${p.successorName || ""}`);
        }).slice(0, q ? 28 : 10)
      : [];

    const resultsHtml = (!matchedSolutions.length && !matchedFamilies.length && !matchedProducts.length)
      ? `<div class="cpn-m-section"><div class="cpn-m-empty"><h3>No results for "${esc(state.searchQuery)}"</h3><p>Try searching a Cisco model, acronym, use case, or business outcome.</p></div></div>`
      : `
        ${matchedSolutions.length ? `
          <div class="cpn-m-group-label">Solutions (${matchedSolutions.length})</div>
          <div class="cpn-m-list">
            ${matchedSolutions.map((p) => `
              <div class="cpn-m-card" style="--cat-color:#00bceb" role="button" tabindex="0" data-m-open-solution="${esc(p.id)}">
                <div class="cpn-m-card-bar"></div>
                <div class="cpn-m-card-body">
                  <div class="cpn-m-card-name">${esc(p.outcome)}</div>
                  <div class="cpn-m-card-desc">${esc(p.symptom)}</div>
                </div>
              </div>
            `).join("")}
          </div>
        ` : ""}
        ${matchedFamilies.length ? `
          <div class="cpn-m-group-label">Product Families (${matchedFamilies.length})</div>
          <div class="cpn-m-list">
            ${matchedFamilies.map((n) => renderFamilyRowCard(n)).join("")}
          </div>
        ` : ""}
        ${matchedProducts.length ? `
          <div class="cpn-m-group-label">Products (${matchedProducts.length})</div>
          <div class="cpn-m-list">
            ${matchedProducts.map((p) => {
              const cat = CATS[p.category] || { color: "#00bceb" };
              const famName = nodeById[p.family]?.name || p.family;
              const statusCls = p.status === "eol" ? "cpn-m-badge--eol" : (p.status === "eos" ? "cpn-m-badge--eos" : "cpn-m-badge--current");
              const statusTxt = p.status === "eol" ? "EOL" : (p.status === "eos" ? "EOS" : "Current");
              const isCmp = inCompare("product", p.id);
              return `
                <div class="cpn-m-card" style="--cat-color:${esc(cat.color)}" role="button" tabindex="0" data-m-open-product="${esc(p.id)}">
                  <div class="cpn-m-card-bar"></div>
                  <div class="cpn-m-card-body">
                    <div class="cpn-m-card-top">
                      <div class="cpn-m-card-name">${esc(p.name)}</div>
                      <button type="button" class="cpn-m-cmp-mini${isCmp ? " in-compare" : ""}"
                        data-m-toggle-cmp="product:${esc(p.id)}">${isCmp ? "✓" : "+"}</button>
                    </div>
                    <div class="cpn-m-card-desc">${esc(p.desc)}</div>
                    <div class="cpn-m-badges">
                      <span class="cpn-m-badge ${statusCls}">${statusTxt}</span>
                      <span class="cpn-m-badge">${esc(famName)}</span>
                      ${p.successorName ? `<span class="cpn-m-badge">→ ${esc(p.successorName)}</span>` : ""}
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}
      `;

    return `
      <div class="cpn-m-section" style="margin-bottom:10px">
        <div class="cpn-m-search-wrap">
          <svg class="cpn-m-search-ico" width="17" height="17" viewBox="0 0 16 16" fill="none">
            <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.6"/>
            <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          <input type="search" class="cpn-m-search-input" data-m-search-input
            placeholder="Search 58 families, 374 products, outcomes…"
            value="${esc(state.searchQuery)}" autocomplete="off" spellcheck="false"/>
          <button type="button" class="cpn-m-search-clear${state.searchQuery ? " show" : ""}" aria-label="Clear search" data-m-search-clear>&times;</button>
        </div>
      </div>
      <div class="cpn-m-chips">
        ${filters.map((f) => `
          <button type="button" class="cpn-m-chip${state.searchFilter === f.id ? " active" : ""}" data-m-search-filter="${esc(f.id)}">${esc(f.label)}</button>
        `).join("")}
      </div>
      ${!q ? `
        <div class="cpn-m-chips" aria-label="Quick search suggestions">
          ${QUICK_SEARCH_TERMS.map((t) => `
            <button type="button" class="cpn-m-chip" data-m-quick-q="${esc(t)}">${esc(t)}</button>
          `).join("")}
        </div>
      ` : ""}
      ${resultsHtml}
    `;
  }

  /* ── Render: Compare Tab ─────────────────────────────────────────────── */
  function resolveCompareItem(key) {
    const [kind, id] = key.split(":");
    const { nodeById, prodById, productsByFamily, linksByFamily, pillarByFamily, pillarById, aiSet } = state.indexes;
    const { CATS } = state.data;
    if (kind === "family" && nodeById[id]) {
      const n = nodeById[id];
      const pMeta = pillarById[pillarByFamily[id]];
      const pqc = getPqcStatus(id);
      return {
        key,
        kind: "family",
        id,
        name: n.name,
        subtitle: "Product Family",
        catLabel: CATS[n.category]?.label || n.category,
        catColor: CATS[n.category]?.color || "#00bceb",
        pillar: pMeta ? pMeta.label : pillarByFamily[id],
        status: `${(productsByFamily[id] || []).length} models in catalog`,
        ai: aiSet.has(id) ? "Cisco AI-Accelerated" : "Portfolio family",
        pqc: pqc !== "none" ? pqcBadgeLabel(pqc) : "Not listed on public roadmap",
        useCases: (n.useCases || []).slice(0, 4).join(" · ") || "—",
        connections: `${(linksByFamily[id] || []).length} integrated families`,
        desc: n.desc,
        url: n.url
      };
    }
    if (kind === "product" && prodById[id]) {
      const p = prodById[id];
      const parent = nodeById[p.family];
      const pMeta = parent ? pillarById[pillarByFamily[parent.id]] : null;
      return {
        key,
        kind: "product",
        id,
        name: p.name,
        subtitle: parent ? parent.name : "Product",
        catLabel: CATS[p.category]?.label || p.category,
        catColor: CATS[p.category]?.color || "#00bceb",
        pillar: pMeta ? pMeta.label : "Cisco Portfolio",
        status: p.status === "current" ? "Current" : `${p.status.toUpperCase()}${p.eolDate ? ` (EOL ${p.eolDate})` : ""}`,
        ai: p.successorName ? `Successor: ${p.successorName}` : "Current generation",
        pqc: parent ? (pqcBadgeLabel(getPqcStatus(parent.id)) || "See family PQC roadmap") : "—",
        useCases: parent ? (parent.useCases || []).slice(0, 3).join(" · ") : "—",
        connections: parent ? `Part of ${parent.name}` : "—",
        desc: p.desc,
        url: p.url
      };
    }
    return null;
  }

  function renderCompare() {
    const items = state.compareList.map(resolveCompareItem).filter(Boolean);

    if (!items.length) {
      return `
        <div class="cpn-m-sec-head">
          <h2 class="cpn-m-sec-title">Side-by-Side Compare</h2>
          <span class="cpn-m-sec-meta">0 / 4</span>
        </div>
        <div class="cpn-m-section">
          <div class="cpn-m-empty">
            <h3>Build a quick comparison</h3>
            <p>Tap <strong>+</strong> on any family or product to compare up to 4 items side-by-side, or start from a preset below.</p>
            <div class="cpn-m-btn-row" style="justify-content:center;margin-top:14px">
              ${STARTER_COMPARISONS.map((s, idx) => `
                <button type="button" class="cpn-m-btn" data-m-starter-cmp="${idx}">${esc(s.label)}</button>
              `).join("")}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="cpn-m-sec-head">
        <h2 class="cpn-m-sec-title">Side-by-Side Compare</h2>
        <span class="cpn-m-sec-meta">${items.length} / 4 · Swipe →</span>
      </div>
      <div class="cpn-m-section" style="margin-bottom:12px">
        <div class="cpn-m-btn-row">
          <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-copy-compare>Share Comparison</button>
          <button type="button" class="cpn-m-btn" data-m-go-tab="search">+ Add Item</button>
          <button type="button" class="cpn-m-btn cpn-m-btn--ghost" data-m-clear-compare>Clear</button>
        </div>
      </div>
      <div class="cpn-m-cmp-deck" aria-label="Swipeable comparison columns">
        ${items.map((it) => `
          <article class="cpn-m-cmp-col">
            <div class="cpn-m-card-top">
              <div>
                <div class="cpn-m-badges" style="margin-top:0;margin-bottom:5px">
                  <span class="cpn-m-badge" style="color:${esc(it.catColor)};border-color:${esc(it.catColor)}44">${esc(it.catLabel)}</span>
                </div>
                <div class="cpn-m-card-name">${esc(it.name)}</div>
                <div style="font-size:11.5px;color:var(--m-muted);margin-top:2px">${esc(it.subtitle)}</div>
              </div>
              <button type="button" class="cpn-m-cmp-mini" aria-label="Remove ${esc(it.name)}" data-m-toggle-cmp="${esc(it.key)}">&times;</button>
            </div>
            <div class="cpn-m-cmp-row">
              <div class="cpn-m-cmp-row-k">One Cisco Pillar</div>
              <div class="cpn-m-cmp-row-v">${esc(it.pillar)}</div>
            </div>
            <div class="cpn-m-cmp-row">
              <div class="cpn-m-cmp-row-k">Lifecycle / Scope</div>
              <div class="cpn-m-cmp-row-v">${esc(it.status)}</div>
            </div>
            <div class="cpn-m-cmp-row">
              <div class="cpn-m-cmp-row-k">PQC Readiness</div>
              <div class="cpn-m-cmp-row-v">${esc(it.pqc)}</div>
            </div>
            <div class="cpn-m-cmp-row">
              <div class="cpn-m-cmp-row-k">Key Use Cases</div>
              <div class="cpn-m-cmp-row-v">${esc(it.useCases)}</div>
            </div>
            <div class="cpn-m-cmp-row">
              <div class="cpn-m-cmp-row-k">Ecosystem</div>
              <div class="cpn-m-cmp-row-v">${esc(it.connections)}</div>
            </div>
            <div class="cpn-m-btn-row" style="margin-top:auto">
              <button type="button" class="cpn-m-btn" style="flex:1"
                ${it.kind === "family" ? `data-m-open-family="${esc(it.id)}"` : `data-m-open-product="${esc(it.id)}"`}>Details</button>
              ${it.url ? `<a class="cpn-m-btn" href="${esc(it.url)}" target="_blank" rel="noopener">Docs ↗</a>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    `;
  }

  /* ── Render: Briefings Tab ───────────────────────────────────────────── */
  function renderBriefings() {
    const problems = getProblems();
    const activeTrack = state.activeAudio || {
      id: FEATURED_BRIEFINGS[0].id,
      kicker: FEATURED_BRIEFINGS[0].kicker,
      title: FEATURED_BRIEFINGS[0].title,
      src: FEATURED_BRIEFINGS[0].audio,
      url: FEATURED_BRIEFINGS[0].url
    };

    const filteredOutcomes = problems.filter((p) => state.briefingPillar === "all" || p.pillar === state.briefingPillar);

    return `
      <div class="cpn-m-sec-head">
        <h2 class="cpn-m-sec-title">Audio &amp; Visual Briefings</h2>
        <span class="cpn-m-sec-meta">${problems.length + 6} briefings</span>
      </div>
      <div class="cpn-m-player" aria-label="Briefing audio player">
        <div class="cpn-m-player-top">
          <button type="button" class="cpn-m-play-btn" data-m-player-play data-src="${esc(activeTrack.src)}"
            data-m-play-track='${esc(JSON.stringify(activeTrack))}' aria-label="Play audio">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.2 2.4 13.2 8l-9 5.6V2.4z"/></svg>
          </button>
          <div class="cpn-m-player-meta">
            <div class="cpn-m-player-kicker">${esc(activeTrack.kicker)}</div>
            <div class="cpn-m-player-title">${esc(activeTrack.title)}</div>
          </div>
          <a class="cpn-m-pill-btn" href="${esc(activeTrack.url)}">Watch ↗</a>
        </div>
        <div class="cpn-m-player-controls">
          <input type="range" class="cpn-m-player-range" data-m-player-range min="0" max="100" value="0" aria-label="Audio progress"/>
          <span class="cpn-m-player-time" data-m-player-time>0:00 / 0:00</span>
          <button type="button" class="cpn-m-speed-btn" data-m-audio-speed>${state.audioSpeed}x</button>
        </div>
      </div>

      <div class="cpn-m-sec-head">
        <h3 class="cpn-m-sec-title">Featured &amp; Pillar Explainers</h3>
        <span class="cpn-m-sec-meta">Swipe →</span>
      </div>
      <div class="cpn-m-carousel">
        ${[...FEATURED_BRIEFINGS, ...PILLAR_EXPLAINER_META.map((p) => ({
          id: `pillar-${p.id}`,
          kicker: `Pillar Briefing · ${p.duration}`,
          title: p.title,
          subtitle: p.subtitle,
          audio: p.audio,
          url: p.url,
          color: p.color
        }))].map((b) => {
          const track = { id: b.id, kicker: b.kicker, title: b.title, src: b.audio, url: b.url };
          const isCur = state.activeAudio && state.activeAudio.src === b.audio;
          return `
            <article class="cpn-m-pillar-card${isCur ? " active" : ""}" style="--pillar-color:${esc(b.color)};flex-basis:78%">
              <div class="cpn-m-pillar-kicker"><span class="cpn-m-pillar-dot"></span>${esc(b.kicker)}</div>
              <div class="cpn-m-pillar-title" style="font-size:15.5px">${esc(b.title)}</div>
              <div class="cpn-m-pillar-promise" style="font-size:12px">${esc(b.subtitle)}</div>
              <div class="cpn-m-btn-row">
                <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-play-track='${esc(JSON.stringify(track))}'>${isCur ? "Play / Pause" : "Listen"}</button>
                <a class="cpn-m-btn" href="${esc(b.url)}">Interactive ↗</a>
              </div>
            </article>
          `;
        }).join("")}
      </div>

      <div class="cpn-m-sec-head" style="margin-top:10px">
        <h3 class="cpn-m-sec-title">Outcome Briefings (~1 min each)</h3>
        <span class="cpn-m-sec-meta">${filteredOutcomes.length}</span>
      </div>
      <div class="cpn-m-chips">
        ${["all", "connectivity", "workplaces", "ai-dc", "resilience"].map((pid) => `
          <button type="button" class="cpn-m-chip${state.briefingPillar === pid ? " active" : ""}" data-m-brief-pillar="${esc(pid)}">
            ${pid === "all" ? "All" : pid === "ai-dc" ? "AI & DC" : pid.charAt(0).toUpperCase() + pid.slice(1)}
          </button>
        `).join("")}
      </div>
      <div class="cpn-m-list">
        ${filteredOutcomes.map((p) => {
          const src = `assets/solution-explainers/outcomes/${encodeURIComponent(p.id)}.m4a`;
          const url = `solution-explainer.html?mode=outcome&id=${encodeURIComponent(p.id)}`;
          const track = { id: `out-${p.id}`, kicker: `Outcome Briefing · ${p.pillar}`, title: p.outcome, src, url };
          const isCur = state.activeAudio && state.activeAudio.src === src;
          return `
            <div class="cpn-m-briefing-card${isCur ? " playing" : ""}">
              <button type="button" class="cpn-m-play-btn" style="width:38px;height:38px"
                data-m-player-play data-src="${esc(src)}"
                data-m-play-track='${esc(JSON.stringify(track))}' aria-label="Play ${esc(p.outcome)}">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4.2 2.4 13.2 8l-9 5.6V2.4z"/></svg>
              </button>
              <div style="flex:1;min-width:0;cursor:pointer" data-m-open-solution="${esc(p.id)}">
                <div class="cpn-m-card-name" style="font-size:13.5px">${esc(p.outcome)}</div>
                <div class="cpn-m-card-desc" style="-webkit-line-clamp:1">${esc(p.symptom)}</div>
              </div>
              <a class="cpn-m-pill-btn" href="${esc(url)}">Open ↗</a>
            </div>
          `;
        }).join("")}
      </div>
      <div class="cpn-m-section" style="margin-top:18px">
        ${renderSmartFallbackCard()}
      </div>
    `;
  }

  /* ── Bottom-Sheet Detail Drawers ─────────────────────────────────────── */
  function openSheet(entry) {
    state.sheetStack.push(entry);
    renderSheet();
    sheetBackdropEl.classList.add("open");
    sheetEl.classList.add("open");
    sheetEl.setAttribute("aria-hidden", "false");
  }

  function popSheet() {
    if (state.sheetStack.length > 1) {
      state.sheetStack.pop();
      renderSheet();
      return;
    }
    closeSheet();
  }

  function closeSheet() {
    state.sheetStack = [];
    sheetEl.style.transform = "";
    sheetBackdropEl.classList.remove("open");
    sheetEl.classList.remove("open");
    sheetEl.setAttribute("aria-hidden", "true");
  }

  function renderSheet() {
    const entry = state.sheetStack[state.sheetStack.length - 1];
    if (!entry) return;
    const hasBack = state.sheetStack.length > 1;

    let kicker = "";
    let title = "";
    let bodyHtml = "";
    let footHtml = "";

    if (entry.type === "family") {
      const n = state.indexes.nodeById[entry.id];
      if (!n) return closeSheet();
      const { CATS } = state.data;
      const { productsByFamily, linksByFamily, pillarByFamily, pillarById, aiSet, nodeById } = state.indexes;
      const cat = CATS[n.category] || { label: n.category, color: "#00bceb" };
      const pillar = pillarById[pillarByFamily[n.id]];
      const hero = getFamilyHero(n.id);
      const prods = productsByFamily[n.id] || [];
      const conns = (linksByFamily[n.id] || []).slice(0, 12);
      const relatedProblems = getProblems().filter((p) => (p.families || []).includes(n.id));
      const pqcStatus = getPqcStatus(n.id);
      const pqcRows = (window.__cpnPQC && window.__cpnPQC.ROADMAP && window.__cpnPQC.ROADMAP[n.id]) || [];
      const isCmp = inCompare("family", n.id);

      kicker = `${cat.label}${pillar ? ` · ${pillar.shortLabel}` : ""}`;
      title = n.name;

      bodyHtml = `
        ${hero ? `<div class="cpn-m-sheet-hero"><img src="${esc(hero)}" alt="${esc(n.name)}"/></div>` : ""}
        <div class="cpn-m-badges" style="margin-top:0">
          ${aiSet.has(n.id) ? `<span class="cpn-m-badge cpn-m-badge--ai">Accelerated by Cisco AI</span>` : ""}
          ${pqcStatus !== "none" ? `<span class="cpn-m-badge cpn-m-badge--pqc">${esc(pqcBadgeLabel(pqcStatus))}</span>` : ""}
          <span class="cpn-m-badge">${prods.length} products</span>
          <span class="cpn-m-badge">${conns.length} integrations</span>
        </div>
        <div class="cpn-m-sheet-block">
          <h4>Overview</h4>
          <p>${esc(n.desc)}</p>
        </div>
        ${prods.length ? `
          <div>
            <div class="cpn-m-sec-head" style="padding:0 0 8px">
              <span class="cpn-m-sec-title" style="font-size:14px">Products in this Family</span>
              <span class="cpn-m-sec-meta">Swipe →</span>
            </div>
            <div class="cpn-m-carousel" style="padding:0 0 6px">
              ${prods.map((p) => {
                const stCls = p.status === "eol" ? "cpn-m-badge--eol" : (p.status === "eos" ? "cpn-m-badge--eos" : "cpn-m-badge--current");
                return `
                  <article class="cpn-m-snap-card" style="flex-basis:74%" role="button" tabindex="0" data-m-open-product="${esc(p.id)}">
                    <div class="cpn-m-snap-card-body">
                      <div class="cpn-m-badges" style="margin-top:0">
                        <span class="cpn-m-badge ${stCls}">${p.status === "current" ? "Current" : p.status.toUpperCase()}</span>
                        ${p.successorName ? `<span class="cpn-m-badge">→ ${esc(p.successorName)}</span>` : ""}
                      </div>
                      <div class="cpn-m-snap-card-title">${esc(p.name)}</div>
                      <div class="cpn-m-snap-card-desc">${esc(p.desc)}</div>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}
        ${conns.length ? `
          <div class="cpn-m-sheet-block">
            <h4>Connected Cisco Families</h4>
            <div class="cpn-m-link-chips">
              ${conns.map((c) => {
                const other = nodeById[c.otherId];
                if (!other) return "";
                return `<button type="button" class="cpn-m-link-chip" data-m-open-family="${esc(other.id)}"><span>${esc(other.name)}</span>${c.label ? `<small>· ${esc(c.label)}</small>` : ""}</button>`;
              }).join("")}
            </div>
          </div>
        ` : ""}
        ${relatedProblems.length ? `
          <div class="cpn-m-sheet-block">
            <h4>Customer Outcomes Solved</h4>
            <div class="cpn-m-link-chips">
              ${relatedProblems.map((p) => `<button type="button" class="cpn-m-link-chip" data-m-open-solution="${esc(p.id)}">${esc(p.outcome)}</button>`).join("")}
            </div>
          </div>
        ` : ""}
        ${pqcRows.length ? `
          <div class="cpn-m-sheet-block">
            <h4>Post-Quantum Roadmap (Public Cisco Sources)</h4>
            ${pqcRows.map((r) => `<p style="margin-bottom:6px"><strong>${esc(r.when)} (${esc(r.row)}):</strong> ${esc(r.text)}</p>`).join("")}
          </div>
        ` : ""}
        ${(n.useCases || []).length ? `
          <div class="cpn-m-sheet-block">
            <h4>Use Cases &amp; Industries</h4>
            <div class="cpn-m-badges" style="margin-top:0">
              ${n.useCases.map((u) => `<span class="cpn-m-badge">${esc(u)}</span>`).join("")}
              ${(n.industries || []).map((i) => `<span class="cpn-m-badge">${esc(i)}</span>`).join("")}
            </div>
          </div>
        ` : ""}
      `;

      footHtml = `
        <button type="button" class="cpn-m-btn${isCmp ? " cpn-m-btn--primary" : ""}" data-m-sheet-cmp="family:${esc(n.id)}">${isCmp ? "✓ In Compare" : "+ Compare"}</button>
        <button type="button" class="cpn-m-btn" data-m-share-family="${esc(n.id)}">Share</button>
        <button type="button" class="cpn-m-btn" data-m-copy-desktop="family:${esc(n.id)}">Open on Desktop</button>
        ${n.url ? `<a class="cpn-m-btn" href="${esc(n.url)}" target="_blank" rel="noopener">Cisco.com ↗</a>` : ""}
      `;
    } else if (entry.type === "product") {
      const p = state.indexes.prodById[entry.id];
      if (!p) return closeSheet();
      const parent = state.indexes.nodeById[p.family];
      const photo = getProductPhoto(p.id, p.family);
      const isCmp = inCompare("product", p.id);
      const pqcNote = window.__cpnPQC && window.__cpnPQC.NOTES && window.__cpnPQC.NOTES[p.id];
      const stCls = p.status === "eol" ? "cpn-m-badge--eol" : (p.status === "eos" ? "cpn-m-badge--eos" : "cpn-m-badge--current");

      kicker = parent ? `Product · ${parent.name}` : "Cisco Product";
      title = p.name;

      bodyHtml = `
        ${photo ? `<div class="cpn-m-sheet-hero"><img src="${esc(photo)}" alt="${esc(p.name)}"/></div>` : ""}
        <div class="cpn-m-badges" style="margin-top:0">
          <span class="cpn-m-badge ${stCls}">${p.status === "current" ? "Current Product" : p.status === "eos" ? "End of Sale" : "End of Life"}</span>
          ${p.eosDate ? `<span class="cpn-m-badge">EOS: ${esc(p.eosDate)}</span>` : ""}
          ${p.eolDate ? `<span class="cpn-m-badge">Last Support: ${esc(p.eolDate)}</span>` : ""}
        </div>
        <div class="cpn-m-sheet-block">
          <h4>Summary</h4>
          <p>${esc(p.desc)}</p>
        </div>
        ${(p.successor || p.migNote) ? `
          <div class="cpn-m-sheet-block" style="border-color:rgba(0,188,235,.34)">
            <h4>Recommended Migration Path</h4>
            ${p.migNote ? `<p style="margin-bottom:10px">${esc(p.migNote)}</p>` : ""}
            ${p.successor && state.indexes.prodById[p.successor] ? `
              <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-open-product="${esc(p.successor)}">View Successor: ${esc(p.successorName || p.successor)} →</button>
            ` : (p.successorName ? `<p><strong>Successor:</strong> ${esc(p.successorName)}</p>` : "")}
          </div>
        ` : ""}
        ${pqcNote ? `
          <div class="cpn-m-sheet-block">
            <h4>Post-Quantum Note</h4>
            <p>${esc(pqcNote.text)}</p>
          </div>
        ` : ""}
        ${parent ? `
          <div class="cpn-m-sheet-block">
            <h4>Parent Product Family</h4>
            <button type="button" class="cpn-m-link-chip" data-m-open-family="${esc(parent.id)}">${esc(parent.name)} <small>· View family &amp; integrations →</small></button>
          </div>
        ` : ""}
      `;

      footHtml = `
        <button type="button" class="cpn-m-btn${isCmp ? " cpn-m-btn--primary" : ""}" data-m-sheet-cmp="product:${esc(p.id)}">${isCmp ? "✓ In Compare" : "+ Compare"}</button>
        <button type="button" class="cpn-m-btn" data-m-copy-desktop="product:${esc(p.id)}">Open on Desktop</button>
        ${p.url ? `<a class="cpn-m-btn" href="${esc(p.url)}" target="_blank" rel="noopener">Product Page ↗</a>` : ""}
      `;
    } else if (entry.type === "solution") {
      const p = getProblems().find((x) => x.id === entry.id);
      if (!p) return closeSheet();
      const per = (p.personas && p.personas[state.persona]) || {};
      const proof = per.proof || p.proof || {};
      const { nodeById } = state.indexes;
      const audioSrc = `assets/solution-explainers/outcomes/${encodeURIComponent(p.id)}.m4a`;
      const explainerUrl = `solution-explainer.html?mode=outcome&id=${encodeURIComponent(p.id)}`;
      const track = { id: `out-${p.id}`, kicker: `Outcome Briefing · ${p.pillar}`, title: p.outcome, src: audioSrc, url: explainerUrl };

      kicker = `Solution Blueprint · ${p.pillar}`;
      title = p.outcome;

      bodyHtml = `
        <div class="cpn-m-seg" role="group" aria-label="Persona perspective">
          ${[
            { id: "netops", label: "NetOps" },
            { id: "cio", label: "CIO" },
            { id: "ciso", label: "CISO" }
          ].map((item) => `
            <button type="button" class="${state.persona === item.id ? "active" : ""}" data-m-sheet-persona="${esc(item.id)}">${esc(item.label)}</button>
          `).join("")}
        </div>
        <div class="cpn-m-sheet-block">
          <h4>Customer Symptom</h4>
          <p>${esc(per.symptom || p.symptom)}</p>
        </div>
        ${per.line ? `
          <div class="cpn-m-sheet-block" style="border-left:3px solid var(--m-accent)">
            <h4>${esc(state.persona.toUpperCase())} Talk Track</h4>
            <p>${esc(per.line)}</p>
          </div>
        ` : ""}
        ${proof.metric ? `
          <div class="cpn-m-sheet-block">
            <h4>Directional Proof · ${esc(proof.metric)}</h4>
            <div class="cpn-m-proof-grid">
              <div class="cpn-m-proof-box"><span>Before</span><strong>${esc(proof.before || "")}</strong></div>
              <div class="cpn-m-proof-box cpn-m-proof-box--after"><span>With Cisco</span><strong>${esc(proof.after || "")}</strong></div>
            </div>
            <p style="font-size:11px;color:var(--m-subtle);margin-top:8px">Curated, directional talking points from Cisco solution positioning — not guarantees or live metrics.</p>
          </div>
        ` : ""}
        <div class="cpn-m-sheet-block">
          <h4>Composed Cisco Stack (${(p.families || []).length} families)</h4>
          <div class="cpn-m-link-chips">
            ${(p.families || []).map((fid) => {
              const fn = nodeById[fid];
              return `<button type="button" class="cpn-m-link-chip" data-m-open-family="${esc(fid)}">${esc(fn ? fn.name : fid)} <small>→</small></button>`;
            }).join("")}
          </div>
        </div>
        <div class="cpn-m-sheet-block">
          <h4>Narrated Outcome Briefing</h4>
          <div class="cpn-m-btn-row">
            <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-play-track='${esc(JSON.stringify(track))}'>Listen (~1 min)</button>
            <a class="cpn-m-btn" href="${esc(explainerUrl)}">Watch Explainer ↗</a>
          </div>
        </div>
      `;

      footHtml = `
        <button type="button" class="cpn-m-btn" data-m-share-solution="${esc(p.id)}">Share Solution</button>
        <button type="button" class="cpn-m-btn" data-m-copy-desktop="solution:${esc(p.id)}">Open on Desktop</button>
      `;
    } else if (entry.type === "fallback") {
      kicker = "Smart Mobile Fallbacks";
      title = "3D Map, Design Studio & Desktop";
      bodyHtml = `
        <div class="cpn-m-sheet-block">
          <h4>Opt In on This Phone</h4>
          <p style="margin-bottom:10px">These visual canvases use WebGL or wide drag-and-drop layouts and work best in landscape or on a laptop, but you can launch them here anytime.</p>
          <div class="cpn-m-btn-row">
            <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-launch-desktop="spatial">Launch 3D Map</button>
            <button type="button" class="cpn-m-btn cpn-m-btn--primary" data-m-launch-desktop="design-studio">Launch Design Studio</button>
            <button type="button" class="cpn-m-btn" data-m-launch-desktop="desktop">Full Desktop View</button>
          </div>
        </div>
        <div class="cpn-m-sheet-block">
          <h4>Open on Desktop</h4>
          <p style="margin-bottom:10px">Copy or share a direct deep link to open the full interactive workspace on your computer.</p>
          <div class="cpn-m-btn-row">
            <button type="button" class="cpn-m-btn" data-m-copy-desktop="spatial">Copy 3D Map Link</button>
            <button type="button" class="cpn-m-btn" data-m-copy-desktop="design-studio">Copy Design Studio Link</button>
            <button type="button" class="cpn-m-btn" data-m-copy-desktop="home">Copy Desktop Link</button>
          </div>
        </div>
      `;
      footHtml = `<button type="button" class="cpn-m-btn" data-m-sheet-close>Stay in Fast Mobile View</button>`;
    }

    sheetEl.innerHTML = `
      <div class="cpn-m-sheet-dragzone" data-m-sheet-drag>
        <div class="cpn-m-sheet-handle" aria-hidden="true"></div>
        <div class="cpn-m-sheet-head">
          ${hasBack ? `<button type="button" class="cpn-m-icon-btn" data-m-sheet-back aria-label="Back">←</button>` : ""}
          <div class="cpn-m-sheet-title-wrap">
            <div class="cpn-m-sheet-kicker">${esc(kicker)}</div>
            <div class="cpn-m-sheet-title">${esc(title)}</div>
          </div>
          <button type="button" class="cpn-m-icon-btn" data-m-sheet-close aria-label="Close drawer">&times;</button>
        </div>
      </div>
      <div class="cpn-m-sheet-body">${bodyHtml}</div>
      ${footHtml ? `<div class="cpn-m-sheet-foot">${footHtml}</div>` : ""}
    `;
    wireSheetDrag();
  }

  function wireSheetDrag() {
    const dragZone = sheetEl.querySelector("[data-m-sheet-drag]");
    if (!dragZone) return;
    let startY = 0;
    let dy = 0;
    dragZone.addEventListener("touchstart", (e) => {
      if (!e.touches || !e.touches.length) return;
      startY = e.touches[0].clientY;
      dy = 0;
      sheetEl.classList.add("dragging");
    }, { passive: true });
    dragZone.addEventListener("touchmove", (e) => {
      if (!e.touches || !e.touches.length) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      sheetEl.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    dragZone.addEventListener("touchend", () => {
      sheetEl.classList.remove("dragging");
      if (dy > 90) closeSheet();
      else sheetEl.style.transform = "";
    }, { passive: true });
  }

  /* ── Main Shell Render & Event Delegation ────────────────────────────── */
  function renderCurrentTab() {
    if (!mainEl) return;
    let html = "";
    if (state.tab === "explore") html = renderExplore();
    else if (state.tab === "solutions") html = renderSolutions();
    else if (state.tab === "search") html = renderSearch();
    else if (state.tab === "compare") html = renderCompare();
    else if (state.tab === "briefings") html = renderBriefings();

    mainEl.innerHTML = html;

    rootEl.querySelectorAll(".cpn-m-tab").forEach((btn) => {
      const isActive = btn.dataset.mTab === state.tab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    if (state.tab === "explore") wirePillarCarouselDots();
    if (state.tab === "search") wireSearchInput();
    if (state.tab === "briefings") {
      wirePlayerRange();
      syncPlayerUi();
    }
    updateCompareBadge();
  }

  function wirePillarCarouselDots() {
    const carousel = mainEl.querySelector("[data-m-pillar-carousel]");
    if (!carousel) return;
    const cards = Array.from(carousel.querySelectorAll("[data-carousel-idx]"));
    const dots = Array.from(mainEl.querySelectorAll("[data-m-pillar-dot]"));
    let scrollTimer = null;
    carousel.addEventListener("scroll", () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const left = carousel.scrollLeft + 24;
        let bestIdx = 0;
        let bestDist = Infinity;
        cards.forEach((c, i) => {
          const d = Math.abs(c.offsetLeft - left);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        dots.forEach((dot, i) => dot.classList.toggle("active", i === bestIdx));
      }, 60);
    }, { passive: true });
  }

  function wireSearchInput() {
    const input = mainEl.querySelector("[data-m-search-input]");
    if (!input) return;
    input.addEventListener("input", () => {
      state.searchQuery = input.value;
      const pos = input.selectionStart || state.searchQuery.length;
      renderCurrentTab();
      const nextInput = mainEl.querySelector("[data-m-search-input]");
      if (nextInput) {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch {}
      }
    });
  }

  function wirePlayerRange() {
    const range = mainEl.querySelector("[data-m-player-range]");
    if (!range) return;
    range.addEventListener("input", () => {
      if (audioEl && isFinite(audioEl.duration)) {
        audioEl.currentTime = Number(range.value) || 0;
      }
    });
  }

  function buildShellDom() {
    rootEl = document.getElementById("cpn-mobile-root");
    if (!rootEl) {
      rootEl = document.createElement("div");
      rootEl.id = "cpn-mobile-root";
      rootEl.setAttribute("aria-label", "Cisco Portfolio Navigator mobile browser view");
      document.body.appendChild(rootEl);
    }

    rootEl.innerHTML = `
      <header class="cpn-m-header">
        <button type="button" class="cpn-m-brand" data-m-go-tab="explore" aria-label="Cisco Portfolio Navigator home">
          <img src="assets/cpn-logo.svg" alt="" width="32" height="32" decoding="async"/>
          <span class="cpn-m-brand-text">
            <span class="cpn-m-brand-title">Cisco Portfolio</span>
            <span class="cpn-m-brand-sub">Mobile Navigator</span>
          </span>
        </button>
        <div class="cpn-m-header-actions">
          <button type="button" class="cpn-m-pill-btn cpn-m-pill-btn--accent" data-m-fallback-sheet="open" title="3D Map, Design Studio, or Desktop View">3D / Desktop</button>
          <button type="button" class="cpn-m-icon-btn" data-m-theme-btn aria-label="Toggle theme"></button>
        </div>
      </header>
      <main class="cpn-m-main" data-m-main></main>
      <nav class="cpn-m-tabbar" role="tablist" aria-label="Mobile navigation">
        <button type="button" class="cpn-m-tab active" role="tab" aria-selected="true" data-m-tab="explore">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.8 13.8 8.5 15.5 10.2 10.2 15.5 8.5"/></svg>
          <span>Explore</span>
        </button>
        <button type="button" class="cpn-m-tab" role="tab" aria-selected="false" data-m-tab="solutions">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5 12 22l9-4.5"/></svg>
          <span>Solutions</span>
        </button>
        <button type="button" class="cpn-m-tab" role="tab" aria-selected="false" data-m-tab="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8" stroke-linecap="round"/></svg>
          <span>Search</span>
        </button>
        <button type="button" class="cpn-m-tab" role="tab" aria-selected="false" data-m-tab="compare">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>
          <span>Compare</span>
          <span class="cpn-m-tab-badge" data-m-compare-badge>0</span>
        </button>
        <button type="button" class="cpn-m-tab" role="tab" aria-selected="false" data-m-tab="briefings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"/></svg>
          <span>Briefings</span>
        </button>
      </nav>
      <div class="cpn-m-sheet-backdrop" data-m-sheet-backdrop></div>
      <section class="cpn-m-sheet" data-m-sheet role="dialog" aria-modal="true" aria-hidden="true"></section>
      <div class="cpn-m-toast" data-m-toast role="status" aria-live="polite"></div>
    `;

    mainEl = rootEl.querySelector("[data-m-main]");
    sheetBackdropEl = rootEl.querySelector("[data-m-sheet-backdrop]");
    sheetEl = rootEl.querySelector("[data-m-sheet]");
    toastEl = rootEl.querySelector("[data-m-toast]");

    updateThemeIcon();
    wireRootEvents();
  }

  function wireRootEvents() {
    sheetBackdropEl.addEventListener("click", closeSheet);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.sheetStack.length) closeSheet();
    });

    rootEl.addEventListener("click", (e) => {
      const target = e.target.closest("button, a, [data-m-open-family], [data-m-open-product], [data-m-open-solution]");
      if (!target) return;

      // Toggle Compare mini button (stop bubbling so card doesn't also open)
      const cmpMini = target.closest("[data-m-toggle-cmp]");
      if (cmpMini) {
        e.stopPropagation();
        const [kind, id] = cmpMini.dataset.mToggleCmp.split(":");
        toggleCompare(kind, id);
        renderCurrentTab();
        return;
      }

      if (target.dataset.mTab) {
        state.tab = target.dataset.mTab;
        mainEl.scrollTop = 0;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mGoTab) {
        state.tab = target.dataset.mGoTab;
        mainEl.scrollTop = 0;
        renderCurrentTab();
        return;
      }
      if (target.hasAttribute("data-m-theme-btn")) {
        applyTheme(currentTheme() === "light" ? "dark" : "light");
        return;
      }
      if (target.dataset.mPillar) {
        state.pillarFilter = target.dataset.mPillar;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mCat) {
        state.catFilter = target.dataset.mCat;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mSolPillar) {
        state.solPillar = target.dataset.mSolPillar;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mPersona) {
        state.persona = target.dataset.mPersona;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mBriefPillar) {
        state.briefingPillar = target.dataset.mBriefPillar;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mSearchFilter) {
        state.searchFilter = target.dataset.mSearchFilter;
        renderCurrentTab();
        return;
      }
      if (target.dataset.mQuickQ) {
        state.searchQuery = target.dataset.mQuickQ;
        renderCurrentTab();
        return;
      }
      if (target.hasAttribute("data-m-search-clear")) {
        state.searchQuery = "";
        renderCurrentTab();
        return;
      }
      if (target.dataset.mStarterCmp !== undefined) {
        const preset = STARTER_COMPARISONS[Number(target.dataset.mStarterCmp)];
        if (preset) {
          state.compareList = preset.items.slice(0, 4);
          saveCompareList();
          renderCurrentTab();
        }
        return;
      }
      if (target.hasAttribute("data-m-clear-compare")) {
        state.compareList = [];
        saveCompareList();
        renderCurrentTab();
        return;
      }
      if (target.hasAttribute("data-m-copy-compare")) {
        shareOrCopy(buildMobileShareUrl({ tab: "compare", compare: state.compareList }), "Cisco Portfolio Comparison");
        return;
      }
      if (target.dataset.mPlayTrack) {
        try {
          const track = JSON.parse(target.dataset.mPlayTrack);
          playAudioBriefing(track);
        } catch {}
        return;
      }
      if (target.hasAttribute("data-m-audio-speed")) {
        const speeds = [1, 1.25, 1.5];
        state.audioSpeed = speeds[(speeds.indexOf(state.audioSpeed) + 1) % speeds.length];
        if (audioEl) audioEl.playbackRate = state.audioSpeed;
        target.textContent = `${state.audioSpeed}x`;
        return;
      }
      if (target.dataset.mFallbackSheet) {
        openSheet({ type: "fallback" });
        return;
      }
      if (target.dataset.mLaunchDesktop) {
        closeSheet();
        openDesktopFeature(target.dataset.mLaunchDesktop);
        return;
      }
      if (target.dataset.mCopyDesktop) {
        const spec = target.dataset.mCopyDesktop;
        let url = buildDesktopUrl({ desktop: true });
        if (spec === "spatial") url = buildDesktopUrl({ desktop: true, open: "spatial" });
        else if (spec === "design-studio") url = buildDesktopUrl({ desktop: true, open: "design-studio" });
        else if (spec.startsWith("family:")) url = buildDesktopUrl({ desktop: true, family: spec.slice(7) });
        else if (spec.startsWith("product:")) url = buildDesktopUrl({ desktop: true, product: spec.slice(8) });
        else if (spec.startsWith("solution:")) url = buildDesktopUrl({ desktop: true, open: "solutions", solution: spec.slice(9) });
        shareOrCopy(url, "Cisco Portfolio Navigator (Desktop)");
        return;
      }
      if (target.dataset.mShareFamily) {
        shareOrCopy(buildMobileShareUrl({ family: target.dataset.mShareFamily }), state.indexes.nodeById[target.dataset.mShareFamily]?.name);
        return;
      }
      if (target.dataset.mShareSolution) {
        shareOrCopy(buildMobileShareUrl({ tab: "solutions", solution: target.dataset.mShareSolution }), "Cisco Solution Blueprint");
        return;
      }
      if (target.dataset.mSheetCmp) {
        const [kind, id] = target.dataset.mSheetCmp.split(":");
        toggleCompare(kind, id);
        renderSheet();
        if (state.tab === "compare" || state.tab === "explore" || state.tab === "search") renderCurrentTab();
        return;
      }
      if (target.dataset.mSheetPersona) {
        state.persona = target.dataset.mSheetPersona;
        renderSheet();
        if (state.tab === "solutions") renderCurrentTab();
        return;
      }
      if (target.hasAttribute("data-m-sheet-back")) {
        popSheet();
        return;
      }
      if (target.hasAttribute("data-m-sheet-close")) {
        closeSheet();
        return;
      }
      if (target.dataset.mOpenFamily) {
        openSheet({ type: "family", id: target.dataset.mOpenFamily });
        return;
      }
      if (target.dataset.mOpenProduct) {
        openSheet({ type: "product", id: target.dataset.mOpenProduct });
        return;
      }
      if (target.dataset.mOpenSolution) {
        openSheet({ type: "solution", id: target.dataset.mOpenSolution });
      }
    });
  }

  function ensureReturnPill() {
    if (state.standalone) return;
    if (!returnPillEl) {
      returnPillEl = document.createElement("button");
      returnPillEl.id = "cpn-mobile-return-pill";
      returnPillEl.type = "button";
      returnPillEl.textContent = "Mobile View";
      returnPillEl.addEventListener("click", () => {
        try { sessionStorage.removeItem(PREFER_DESKTOP_KEY); } catch {}
        activate();
      });
      document.body.appendChild(returnPillEl);
    }
    returnPillEl.classList.toggle("show", window.innerWidth <= MOBILE_BP && !state.active);
  }

  function applyInitialDeepLinks() {
    const sp = getSearchParams();
    const cmp = sp.get("compare");
    if (cmp) {
      state.compareList = cmp.split(",").filter(Boolean).slice(0, 4);
      saveCompareList();
    }
    const tab = sp.get("tab");
    if (tab && ["explore", "solutions", "search", "compare", "briefings"].includes(tab)) {
      state.tab = tab;
    }
    const pillar = sp.get("pillar");
    if (pillar && ["all", "ai-dc", "workplaces", "resilience", "connectivity", "ai"].includes(pillar)) {
      state.pillarFilter = pillar;
    }
    renderCurrentTab();

    const fam = sp.get("family");
    const prod = sp.get("product");
    const sol = sp.get("solution");
    if (fam && state.indexes.nodeById[fam]) openSheet({ type: "family", id: fam });
    else if (prod && state.indexes.prodById[prod]) openSheet({ type: "product", id: prod });
    else if (sol) openSheet({ type: "solution", id: sol });
  }

  function initShellIfNeeded() {
    if (state.initialized) return true;
    const data = readData();
    if (!data) return false;
    state.data = data;
    state.indexes = buildIndexes(data);
    loadCompareList();
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "light") document.documentElement.setAttribute("data-theme", "light");
    } catch {}
    buildShellDom();
    state.initialized = true;
    applyInitialDeepLinks();
    return true;
  }

  function activate() {
    if (!initShellIfNeeded()) return false;
    state.active = true;
    document.documentElement.classList.add("cpn-mobile-active");
    if (returnPillEl) returnPillEl.classList.remove("show");
    renderCurrentTab();
    return true;
  }

  function deactivate() {
    state.active = false;
    closeSheet();
    document.documentElement.classList.remove("cpn-mobile-active");
    ensureReturnPill();
  }

  function bootMobile() {
    if (shouldAutoActivate()) {
      if (!activate()) {
        const tryActivate = () => {
          if (!state.active && shouldAutoActivate()) activate();
        };
        window.addEventListener("cpn-mobile-data-ready", tryActivate, { once: true });
        window.addEventListener("load", tryActivate, { once: true });
      }
    } else if (!state.standalone && window.innerWidth <= MOBILE_BP) {
      ensureReturnPill();
    }

    if (!state.standalone) {
      let resizeTimer = null;
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          const want = shouldAutoActivate();
          if (want && !state.active) activate();
          else if (!want && state.active) deactivate();
          else if (returnPillEl) returnPillEl.classList.toggle("show", window.innerWidth <= MOBILE_BP && !state.active);
        }, 120);
      });
    }
  }

  window.CPN_Mobile = {
    activate,
    deactivate,
    isActive: () => state.active,
    openTab: (t) => { state.tab = t; renderCurrentTab(); },
    openFamily: (id) => { if (activate()) openSheet({ type: "family", id }); },
    openProduct: (id) => { if (activate()) openSheet({ type: "product", id }); },
    openSolution: (id) => { if (activate()) openSheet({ type: "solution", id }); },
    openFallback: () => { if (activate()) openSheet({ type: "fallback" }); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMobile);
  } else {
    bootMobile();
  }
})();
