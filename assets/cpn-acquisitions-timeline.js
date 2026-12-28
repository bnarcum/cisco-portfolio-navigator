/**
 * Cisco Acquisition History — skyline overview, priority-sorted signal timeline,
 * Portfolio Pillar swimlanes, and sortable Deals table.
 * Requires window.CPN_ACQUISITIONS from assets/cpn-acquisitions-data.js
 */
(function () {
  "use strict";

  const ACQ = {
    zoom: 1,
    minZoom: 0.35,
    maxZoom: 5,
    filter: "all",
    view: "timeline", // "timeline" | "pillars" | "deals"
    dealsSort: "value-desc", // "value-desc" | "date-desc" | "date-asc" | "name-asc"
    dealsMappedOnly: false,
    focusedId: null,
    focusSummaryExpanded: false,
    yearMin: 1993,
    yearMax: 2026,
    pxPerYear: 72,
    cardW: 88,
    raf: 0,
    parallaxRaf: 0,
    level: "overview",
    anchorYear: null,
    expandedYear: null,
    searchQuery: "",
    searchActiveIndex: -1,
    searchHighlightIds: null,
    focusReturnId: null,
    opener: null,
    tourTimer: null,
    tourIndex: -1,
    tourStops: [],
    introTimers: [],
    minimapDirty: true,
    minimapFilterKey: "",
    lastMinimapScroll: -1,
    lastMinimapZoom: -1,
    lastPeriodKey: "",
  };

  const LANDMARK_IDS = [
    "stratacom",
    "cerent",
    "scientific-atlanta",
    "webex",
    "tandberg",
    "meraki",
    "sourcefire",
    "opendns",
    "appdynamics",
    "duo-security",
    "thousandeyes",
    "splunk",
    "galileo",
    "astrix-security",
    "widefield-security",
  ];

  const PILLARS = [
    { id: "security",      label: "Security",               short: "Security",      color: "#ef4444" },
    { id: "networking",    label: "Networking",             short: "Networking",    color: "#0A60FF" },
    { id: "observability", label: "Observability & Splunk", short: "Observability", color: "#02C8FF" },
    { id: "collaboration", label: "Collaboration",          short: "Collaboration", color: "#2dce5c" },
    { id: "ai-cloud",      label: "AI, Cloud & Compute",    short: "AI & Cloud",    color: "#a855f7" },
    { id: "adjacent",      label: "SP, Video & Adjacent",   short: "SP & Video",    color: "#f59e0b" },
  ];

  const PILLAR_BY_ID = new Map(PILLARS.map(p => [p.id, p]));

  const FAMILY_CATEGORY_FALLBACK = {
    "meraki-mx": "networking", "meraki-switches": "networking", "meraki-wireless": "networking",
    "sdwan": "networking", "nexus": "networking", "silicon-one": "networking",
    "wan-routers": "networking", "catalyst-wireless": "networking", "industrial-eth": "networking",
    "sf-enterprise": "security", "sf-branch": "security", "hypershield": "security",
    "ai-defense": "security", "secure-access": "security", "duo": "security",
    "umbrella": "security", "secure-email": "security", "secure-web": "security",
    "secure-endpoint": "security", "ise": "security", "talos": "security",
    "xdr": "security", "cyber-vision": "security", "secure-workload": "security",
    "stealthwatch": "security", "multicloud-defense": "security", "vuln-mgmt": "security",
    "identity-intel": "security",
    "webex-app": "collaboration", "webex-meetings": "collaboration", "webex-calling": "collaboration",
    "webex-cc": "collaboration", "room-systems": "collaboration", "webex-connect": "collaboration",
    "ucs": "computing", "hyperflex": "computing", "intersight": "computing",
    "cloud-control": "observability", "thousandeyes": "observability", "appdynamics": "observability",
    "splunk": "observability", "fso": "observability", "cisco-iq": "observability",
    "video": "adjacent", "mobile-core": "adjacent", "nso": "networking", "iot-control-center": "ai-cloud",
  };

  const LEGACY_FAMILY_LABELS = {
    "video": "SP Video / Media",
    "mobile-core": "Mobility & Packet Core",
    "nso": "Cisco Crosswork / NSO",
    "iot-control-center": "Cisco IoT Control Center",
  };

  function familyDisplayName(famId) {
    return window.nodeById?.[famId]?.name || LEGACY_FAMILY_LABELS[famId] || famId;
  }

  const pillarCache = new Map();

  const $ = (s, r = document) => r.querySelector(s);

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
  }

  function eraColorFor(eraId) {
    const band = (window.CPN_ACQUISITIONS?.eraBands || []).find(b => b.id === eraId);
    return band?.color || "#02C8FF";
  }

  function eraLabelFor(eraId) {
    const band = (window.CPN_ACQUISITIONS?.eraBands || []).find(b => b.id === eraId);
    return band?.label || eraId;
  }

  function classifyPillar(acq) {
    if (!acq) return "adjacent";
    if (pillarCache.has(acq.id)) return pillarCache.get(acq.id);

    let result = null;
    if (Array.isArray(acq.families) && acq.families.length) {
      if (acq.families.includes("cisco-iq") && !acq.families.includes("splunk")) {
        result = "ai-cloud";
      } else {
        for (const famId of acq.families) {
          const cat = window.nodeById?.[famId]?.category || FAMILY_CATEGORY_FALLBACK[famId];
          if (cat === "security") { result = "security"; break; }
          if (cat === "observability") { result = "observability"; break; }
          if (cat === "collaboration") { result = "collaboration"; break; }
          if (cat === "networking") { result = "networking"; break; }
          if (cat === "computing" || cat === "ai-cloud") { result = "ai-cloud"; break; }
          if (cat === "adjacent") { result = "adjacent"; break; }
        }
      }
    }

    if (!result) {
      const text = `${acq.company || ""} ${acq.business || ""} ${acq.summary || ""}`.toLowerCase();
      if (/\b(security|firewall|threat|malware|identity|authentication|mfa|vpn|vulnerability|cyber|zero trust|intrusion|encryption|siem|soc|ddos|antivirus|caasm|antispam|email security|access control|nhi)\b/.test(text)) {
        result = "security";
      } else if (/\b(observability|monitoring|telemetry|apm|application performance|service assurance|splunk|tracing|log analytics|agent evaluation|user analytics|visibility)\b/.test(text)) {
        result = "observability";
      } else if (/\b(conferencing|collaboration|voip|telephony|call center|contact center|messaging|meeting|webex|sip|unified communications|pbx|telepresence|transcription|event technology|noise reduction|voice search)\b/.test(text)) {
        result = "collaboration";
      } else if (/\b(artificial intelligence|\bai\b|machine learning|cloud|kubernetes|container|server|compute|storage|hyper-converged|virtualization|saas|devops|internet of things|\biot\b|orchestration|automation|solid state memory)\b/.test(text)) {
        result = "ai-cloud";
      } else if (/\b(switch|router|routing|ethernet|lan|wan|sd-wan|wireless|wi-fi|wifi|wlan|optical|fiber|silicon|asic|semiconductor|networking|network|packet|atm|bgp|mesh|access point|broadband|dsl|cable modem|interconnect)\b/.test(text)) {
        result = "networking";
      } else {
        result = "adjacent";
      }
    }

    pillarCache.set(acq.id, result);
    return result;
  }

  function pillarMeta(pillarId) {
    return PILLAR_BY_ID.get(pillarId) || PILLARS[PILLARS.length - 1];
  }

  function splitSummaryParts(acq) {
    const text = (acq.summary || "").trim();
    if (!text) {
      return {
        headline: acq.business || "Cisco acquisition.",
        rest: "",
      };
    }
    const parts = text.split(/(?<=[.!?])\s+/);
    const first = parts[0] || "";
    const headline = first.length > 190 ? `${first.slice(0, 187)}…` : first;
    const rest = parts.slice(1).join(" ").trim();
    return { headline, rest };
  }

  function spendStatsThroughYear(year, list = filteredList()) {
    let total = 0;
    let disclosed = 0;
    let undisclosed = 0;
    for (const a of list) {
      if (+a.announced.slice(0, 4) > year) continue;
      if (a.valueUsd && a.valueUsd > 0) {
        total += a.valueUsd;
        disclosed += 1;
      } else {
        undisclosed += 1;
      }
    }
    return { total, disclosed, undisclosed, count: disclosed + undisclosed };
  }

  function getCenterYear() {
    const canvas = $("#acq-canvas");
    if (!canvas) return ACQ.yearMin;
    const center = canvas.scrollLeft + canvas.clientWidth / 2;
    const rawYear = ACQ.yearMin + (center - 120) / (ACQ.pxPerYear * ACQ.zoom);
    return Math.max(ACQ.yearMin, Math.min(ACQ.yearMax, Math.round(rawYear)));
  }

  function yearDealWeight(items) {
    const max = Math.max(0, ...items.map(a => a.valueUsd || 0));
    if (max >= 5e9) return 3;
    if (max >= 1e9) return 2;
    if (max >= 1e8) return 1;
    return 0;
  }

  function miniDotScale(valueUsd) {
    if (!valueUsd || valueUsd <= 0) return 1;
    if (valueUsd >= 5e9) return 2.4;
    if (valueUsd >= 1e9) return 1.8;
    if (valueUsd >= 1e8) return 1.35;
    return 1;
  }

  function formatValue(v) {
    if (!v || v <= 0) return "";
    if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
    if (v >= 1e6) return `$${Math.round(v / 1e6)}M`;
    return `$${Math.round(v / 1e3)}K`;
  }

  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatAnnouncedDate(iso) {
    if (!iso) return "";
    const match = String(iso).match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
    if (!match) return iso;
    const year = match[1];
    const month = match[2];
    if (!month) return year;
    const index = Number(month) - 1;
    if (index < 0 || index > 11) return year;
    return `${year} - ${MONTHS_SHORT[index]}`;
  }

  function safeSourceUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function hasVerifiedLogo(acq) {
    return acq?.visualIdentity?.kind === "verified-logo" && Boolean(acq.visualIdentity.path);
  }

  function companyMonogram(name) {
    const clean = String(name || "")
      .replace(/\([^)]*\)/g, "")
      .replace(/,?\s+(?:Inc|Ltd|LLC|Corp|Corporation|Systems|Communications|Technologies|Networks|Software|Group|Solutions)\.?$/ig, "")
      .trim();
    const words = clean.split(/[\s./&-]+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    const w = words[0] || String(name || "?").trim();
    // CamelCase split (e.g. StrataCom -> SC, WideField -> WF, AppDynamics -> AD)
    const caps = w.match(/[A-Z]/g);
    if (caps && caps.length >= 2) return (caps[0] + caps[1]).toUpperCase();
    return w.slice(0, 2).toUpperCase();
  }

  function setLogoImg(img, acq) {
    img.onerror = null;
    img.src = acq.visualIdentity.path;
  }

  function yearX(year, month = 6) {
    const frac = year + (month - 1) / 12;
    return (frac - ACQ.yearMin) * ACQ.pxPerYear * ACQ.zoom + 120;
  }

  function dateX(iso) {
    const d = new Date(iso + "T12:00:00");
    if (Number.isNaN(d.getTime())) return yearX(+iso.slice(0, 4));
    const y = d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12;
    return (y - ACQ.yearMin) * ACQ.pxPerYear * ACQ.zoom + 120;
  }

  function innerWidth() {
    return (ACQ.yearMax - ACQ.yearMin + 2) * ACQ.pxPerYear * ACQ.zoom + 240;
  }

  function maxTimelineContentX(list) {
    const canvas = $("#acq-canvas");
    const mid = canvas ? canvas.clientHeight / 2 : 300;
    let maxX = yearX(ACQ.yearMax + 1, 12);
    if (getSemanticLevel() === "overview") {
      layoutOverviewByYear(list, { mid }).forEach(p => {
        maxX = Math.max(maxX, p.x + 72);
      });
    } else {
      list.forEach(acq => {
        maxX = Math.max(maxX, dateX(acq.announced) + exploreCardWidth() + 24);
      });
    }
    return maxX;
  }

  function timelineTrackWidth(list) {
    const canvas = $("#acq-canvas");
    const contentW = Math.max(innerWidth(), maxTimelineContentX(list));
    return Math.max(contentW, canvas?.clientWidth || 0);
  }

  function layoutEraLayer(layer, trackW) {
    if (!layer) return;
    layer.style.left = "0";
    layer.style.top = "0";
    layer.style.right = "auto";
    layer.style.bottom = "0";
    layer.style.width = `${trackW}px`;
    layer.style.minWidth = `${trackW}px`;
    layer.style.height = "100%";
  }

  function measureInnerContentRight(inner) {
    if (!inner) return 0;
    const innerRect = inner.getBoundingClientRect();
    let maxRight = yearX(ACQ.yearMax + 1, 12);
    inner.querySelectorAll(
      ".acq-year-marker, .acq-card, .acq-landmark, .acq-overflow-marker, .acq-year-tick"
    ).forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) maxRight = Math.max(maxRight, rect.right - innerRect.left);
    });
    return maxRight + 32;
  }

  function syncEraBandsToTrack(forceWidth) {
    const inner = $("#acq-inner");
    const layer = $("#acq-layer-eras");
    const canvas = $("#acq-canvas");
    if (!inner || !layer) return forceWidth || inner.offsetWidth;

    const list = filteredList();
    let trackW = forceWidth ||
      Math.max(timelineTrackWidth(list), measureInnerContentRight(inner), canvas?.clientWidth || 0);
    inner.style.width = `${trackW}px`;
    layoutEraLayer(layer, trackW);
    renderEraBands(layer, { innerW: trackW });

    const measured = Math.max(
      measureInnerContentRight(inner),
      canvas?.scrollWidth || 0,
      (canvas?.scrollLeft || 0) + (canvas?.clientWidth || 0)
    );
    if (measured > trackW + 1) {
      trackW = Math.max(measured, canvas?.clientWidth || 0);
      inner.style.width = `${trackW}px`;
      layoutEraLayer(layer, trackW);
      renderEraBands(layer, { innerW: trackW });
    }
    return trackW;
  }

  function filteredList() {
    const data = window.CPN_ACQUISITIONS;
    if (!data?.acquisitions) return [];
    let list = data.acquisitions;
    if (ACQ.filter === "featured") {
      list = list.filter(a => a.featured);
    } else if (ACQ.filter === "mapped") {
      list = list.filter(a => Array.isArray(a.families) && a.families.length > 0);
    } else if (ACQ.filter.startsWith("pillar:")) {
      const pillarId = ACQ.filter.slice(7);
      list = list.filter(a => classifyPillar(a) === pillarId);
    } else if (ACQ.filter !== "all") {
      list = list.filter(a => a.era === ACQ.filter);
    }
    return list;
  }

  function searchAcquisitions(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return (window.CPN_ACQUISITIONS?.acquisitions || []).filter(acq => {
      const familyNames = (acq.families || [])
        .map(id => window.nodeById?.[id]?.name || id)
        .join(" ");
      const pillarLabel = pillarMeta(classifyPillar(acq)).label;
      return [acq.company, acq.business, acq.summary, acq.announced.slice(0, 4), familyNames, pillarLabel]
        .some(value => String(value || "").toLowerCase().includes(q));
    });
  }

  function chronologicalList() {
    return filteredList().slice().sort((a, b) =>
      a.announced.localeCompare(b.announced) || a.id.localeCompare(b.id));
  }

  function focusRelative(delta) {
    stopTour();
    const list = chronologicalList();
    if (!list.length) return;
    const current = list.findIndex(acq => acq.id === ACQ.focusedId);
    const index = current < 0 ? (delta > 0 ? -1 : 0) : current;
    const next = list[(index + delta + list.length) % list.length];
    if (next) focusAcquisition(next.id);
  }

  function isVisible(node) {
    return Boolean(node?.isConnected && !node.hidden && node.getClientRects().length &&
      !node.closest("[hidden], [aria-hidden='true']"));
  }

  function focusVisible(node) {
    if (!isVisible(node)) return false;
    node.focus({ preventScroll: true });
    return document.activeElement === node;
  }

  function restoreCardFocus(id, attempts = 90) {
    const tryFocus = remaining => {
      if (!$("#acq-wrap")?.classList.contains("show") || ACQ.focusedId !== id) return;
      const selector = ACQ.view === "timeline"
        ? `#acq-inner .acq-card[data-id="${CSS.escape(id)}"]`
        : `#acq-alt-view [data-id="${CSS.escape(id)}"]`;
      const card = $(selector);
      if (focusVisible(card) || remaining <= 0) return;
      requestAnimationFrame(() => tryFocus(remaining - 1));
    };
    requestAnimationFrame(() => tryFocus(attempts));
  }

  function getSemanticLevel(zoom = ACQ.zoom) {
    if (ACQ.focusedId) return "focus";
    return zoom < 0.78 ? "overview" : "explore";
  }

  // Keep cards readable while capping width growth at high zoom so zooming in
  // actually spreads dense years apart instead of re-filling the track.
  function exploreCardWidth(zoom = ACQ.zoom) {
    const exploreStart = 0.78;
    if (zoom <= exploreStart) return ACQ.cardW;
    return Math.min(168, Math.round(ACQ.cardW * (1 + (zoom - exploreStart) * 0.28)));
  }

  function nameDisplayTier(zoom = ACQ.zoom) {
    if (zoom >= 4) return "full";
    if (zoom >= 2.8) return "3";
    if (zoom >= 1.6) return "2";
    return "1";
  }

  function updateCanvasNameTier() {
    const canvas = $("#acq-canvas");
    if (canvas) canvas.dataset.nameTier = nameDisplayTier();
  }

  // Worst-case rendered .acq-card height for the current name tier (card
  // padding + line-clamped name block + meta row), used to keep lane
  // spacing collision-safe without measuring the live DOM every frame.
  function estimateExploreCardHeight() {
    const tier = nameDisplayTier();
    const nameH = tier === "full" ? 45 : tier === "3" ? 41 : tier === "2" ? 28 : 15;
    return 14 + 22 + nameH + 5 + 14;
  }

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  }

  function groupByYear(list) {
    return list.reduce((map, acq) => {
      const year = Number(acq.announced.slice(0, 4));
      const bucket = map.get(year) || [];
      bucket.push(acq);
      map.set(year, bucket);
      return map;
    }, new Map());
  }

  function layoutOverviewByYear(list, { mid } = {}) {
    return [...groupByYear(list)].map(([year, items]) => ({
      year,
      items,
      x: yearX(year, 6),
      y: mid,
      representedCount: items.length,
    }));
  }

  // Priority-first lane packing: place megadeals & highest-value deals first so
  // iconic acquisitions claim prime inner lanes instead of overflowing behind
  // earlier tuck-in deals. Uses interval overlap per lane so out-of-order
  // placement remains 100% collision-free.
  function layoutExploreCards(list, { mid, cardW = 88, gap = 12, laneH = 128, lanes = [-1, 1, -2, 2, -3, 3] }) {
    const laneIntervals = new Map(lanes.map(lane => [lane, []]));
    const prioritized = list.slice().sort((a, b) =>
      (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
      (b.valueUsd || 0) - (a.valueUsd || 0) ||
      ((b.families?.length ? 1 : 0) - (a.families?.length ? 1 : 0)) ||
      a.announced.localeCompare(b.announced) ||
      a.id.localeCompare(b.id)
    );
    const placements = prioritized.map(acq => {
      const x = dateX(acq.announced);
      const lane = lanes.find(candidate => {
        const spans = laneIntervals.get(candidate);
        return !spans.some(span => x < span.end + gap && x + cardW + gap > span.start);
      });
      if (lane == null) return { acq, overflow: true, x, year: acq.announced.slice(0, 4) };
      laneIntervals.get(lane).push({ start: x, end: x + cardW });
      return { acq, overflow: false, x, y: mid + lane * laneH / 2, lane };
    });
    return placements.sort((a, b) =>
      a.acq.announced.localeCompare(b.acq.announced) || a.acq.id.localeCompare(b.acq.id));
  }

  function buildParticles(container, n = 20) {
    container.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const p = document.createElement("div");
      p.className = "acq-particle";
      p.style.left = `${Math.random() * 100}%`;
      p.style.top = `${Math.random() * 100}%`;
      p.dataset.phase = String(Math.random() * Math.PI * 2);
      container.appendChild(p);
    }
  }

  function buildSourcesSub(count) {
    const sources = window.CPN_ACQUISITIONS?.sources || [];
    const wiki = sources.find(url => /wikipedia/i.test(url))
      || "https://en.wikipedia.org/wiki/List_of_acquisitions_by_Cisco";
    const cisco = sources.find(url => /cisco\.com/i.test(url))
      || "https://www.cisco.com/site/us/en/about/corporate-development/acquisitions/acquisitions-list-years/index.html";
    return `${count} companies · scroll to zoom · drag to pan · click a year or deal · sources: ` +
      `<a href="${escapeHtml(wiki)}" target="_blank" rel="noopener noreferrer">Wikipedia</a> &amp; ` +
      `<a href="${escapeHtml(cisco)}" target="_blank" rel="noopener noreferrer">Cisco</a>`;
  }

  function renderEraBands(layer, { innerW = 0 } = {}) {
    const bands = window.CPN_ACQUISITIONS?.eraBands || [];
    if (!layer) return;
    layer.innerHTML = "";
    bands.forEach((b, index) => {
      const x1 = yearX(b.from, 1);
      const x2 = index === bands.length - 1
        ? Math.max(yearX(b.to + 1, 1), innerW)
        : yearX(b.to + 1, 1);
      const width = Math.max(40, x2 - x1);
      const el = document.createElement("div");
      el.className = "acq-era-band";
      el.style.left = `${x1}px`;
      el.style.width = `${width}px`;
      el.style.setProperty("--acq-era-color", b.color);
      const flow = document.createElement("div");
      flow.className = "acq-era-flow";
      el.appendChild(flow);
      layer.appendChild(el);
      const lbl = document.createElement("div");
      lbl.className = "acq-era-lbl";
      lbl.style.left = `${x1 + 8}px`;
      lbl.style.maxWidth = `${Math.max(48, width - 16)}px`;
      lbl.textContent = b.label;
      lbl.title = b.label;
      layer.appendChild(lbl);
    });
  }

  function renderYearTicks(inner) {
    inner.querySelectorAll(".acq-year-tick").forEach(e => e.remove());
    for (let y = ACQ.yearMin; y <= ACQ.yearMax; y += ACQ.zoom < 0.7 ? 5 : 1) {
      if (ACQ.zoom >= 0.7 && y % 5 !== 0 && y !== ACQ.yearMax) continue;
      const tick = document.createElement("div");
      tick.className = "acq-year-tick";
      tick.style.left = `${yearX(y)}px`;
      tick.textContent = y;
      inner.appendChild(tick);
    }
  }

  function renderBridgeCables(inner, points, mid) {
    if (points.length < 3) return;
    const peaks = [];
    for (let i = 0; i < points.length; i += 1) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];
      const isEdge = i === 0 || i === points.length - 1;
      const isLocalPeak = curr.count >= 10 &&
        (!prev || curr.count >= prev.count) &&
        (!next || curr.count >= next.count);
      if (isEdge || isLocalPeak) peaks.push(curr);
    }
    if (peaks.length < 2) return;

    // Deduplicate adjacent peaks that are within 2 years of each other, keeping the taller one
    const towers = [];
    peaks.forEach(p => {
      const last = towers[towers.length - 1];
      if (last && p.year - last.year <= 2 && p !== peaks[peaks.length - 1]) {
        if (p.count > last.count) towers[towers.length - 1] = p;
      } else {
        towers.push(p);
      }
    });
    if (towers.length < 2) return;

    const maxX = Math.max(...points.map(p => p.x)) + 80;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "acq-bridge-cables");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", String(Math.ceil(maxX)));
    svg.setAttribute("height", String(Math.ceil(mid * 2)));
    svg.setAttribute("viewBox", `0 0 ${Math.ceil(maxX)} ${Math.ceil(mid * 2)}`);

    let d = `M ${towers[0].x.toFixed(1)} ${towers[0].tipY.toFixed(1)}`;
    for (let i = 0; i < towers.length - 1; i += 1) {
      const a = towers[i];
      const b = towers[i + 1];
      const cx = (a.x + b.x) / 2;
      const span = b.x - a.x;
      const sag = Math.min(mid - 14, Math.max(a.tipY, b.tipY) + Math.min(64, span * 0.24));
      d += ` Q ${cx.toFixed(1)} ${sag.toFixed(1)} ${b.x.toFixed(1)} ${b.tipY.toFixed(1)}`;
    }
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    inner.appendChild(svg);
  }

  function renderYearMarkers(inner, list, mid, { explore = false, mergedYears = null } = {}) {
    const canvas = $("#acq-canvas");
    const placements = layoutOverviewByYear(list, { mid });
    const maxCount = Math.max(1, ...placements.map(p => p.representedCount));
    const spacing = ACQ.pxPerYear * ACQ.zoom;
    const barW = Math.max(16, Math.min(24, Math.floor(spacing * 0.64)));
    const maxBarH = Math.max(58, Math.min(176, Math.floor(mid - 38)));
    const minBarH = 32;
    const skylinePoints = [];

    placements.forEach(placement => {
      const merged = Boolean(mergedYears?.has(String(placement.year)));
      const weight = yearDealWeight(placement.items);
      const eraId = placement.items[0]?.era;
      const marker = document.createElement("button");
      marker.type = "button";
      marker.className = "acq-year-marker" +
        (explore ? " compact" : " skyline") +
        (explore && ACQ.anchorYear === placement.year ? " active" : "") +
        (merged ? " has-overflow" : "") +
        (weight >= 2 ? " acq-year-marker--heavy" : "");
      marker.dataset.year = String(placement.year);
      marker.setAttribute("role", "button");
      marker.tabIndex = 0;
      marker.style.setProperty("--tx", `${placement.x}px`);
      marker.style.setProperty("--ty", `${placement.y}px`);
      marker.style.setProperty("--acq-era-color", eraColorFor(eraId));

      if (!explore) {
        const ratio = placement.representedCount / maxCount;
        const barH = Math.round(minBarH + ratio * (maxBarH - minBarH));
        const reflectH = Math.max(12, Math.round(barH * 0.28));
        const midYear = (ACQ.yearMin + ACQ.yearMax) / 2;
        const distFromMid = Math.abs(placement.year - midYear) / Math.max(1, (ACQ.yearMax - ACQ.yearMin) / 2);
        marker.style.setProperty("--bar-w", `${barW}px`);
        marker.style.setProperty("--bar-h", `${barH}px`);
        marker.style.setProperty("--reflect-h", `${reflectH}px`);
        marker.style.setProperty("--intro-delay", `${Math.round(distFromMid * 180)}ms`);
        skylinePoints.push({
          year: placement.year,
          x: placement.x,
          count: placement.representedCount,
          tipY: mid - 6 - barH + 8,
        });
      }

      const yearSpend = placement.items.reduce((sum, a) => sum + (a.valueUsd || 0), 0);
      const spendPart = yearSpend > 0 ? `, ${formatValue(yearSpend)} disclosed` : "";
      marker.title = `${placement.year} · ${placement.representedCount} acquisition${placement.representedCount !== 1 ? "s" : ""}${spendPart}`;
      marker.setAttribute("aria-label", merged
        ? `Explore ${placement.year}: ${placement.representedCount} acquisitions${spendPart}, tap to expand list`
        : `Explore ${placement.year}: ${placement.representedCount} acquisitions${spendPart}`);

      const count = document.createElement("span");
      count.className = "acq-year-marker-count";
      count.textContent = String(placement.representedCount);
      const year = document.createElement("span");
      year.className = "acq-year-marker-year";
      year.textContent = (!explore && barW < 30)
        ? `'${String(placement.year).slice(-2)}`
        : String(placement.year);

      if (explore) {
        marker.appendChild(year);
        marker.appendChild(count);
      } else {
        marker.appendChild(count);
        marker.appendChild(year);
      }

      marker.addEventListener("click", () => {
        stopTour();
        ACQ.anchorYear = placement.year;
        ACQ.expandedYear = merged ? placement.year : null;
        if (ACQ.zoom < 0.78) {
          ACQ.zoom = 1.05;
          updateZoomUi();
          renderAcquisitionTimeline();
        }
        if (canvas) {
          canvas.scrollLeft = Math.max(0, yearX(placement.year, 6) - canvas.clientWidth / 2);
        }
        renderCards(inner);
        updateMinimapViewport();
        updateCurrentPeriod();
      });
      inner.appendChild(marker);
    });

    if (!explore && skylinePoints.length >= 3) {
      renderBridgeCables(inner, skylinePoints, mid);
    }
  }

  // Always-readable staggered landmark callouts below the spine in overview mode
  // (collision-checked across horizontal rows so zero overlaps occur even at FIT zoom).
  function renderLandmarks(inner, list, mid) {
    if (getSemanticLevel() !== "overview") return;
    const canvas = $("#acq-canvas");
    const canvasH = canvas ? canvas.clientHeight : mid * 2;
    const byId = new Map(list.map(a => [a.id, a]));
    const rowOffsets = [28, 62, 96, 130].filter(off => mid + off + 24 < canvasH - 8);
    if (!rowOffsets.length) return;
    const rowIntervals = rowOffsets.map(() => []);

    LANDMARK_IDS.forEach(id => {
      const acq = byId.get(id);
      if (!acq) return;
      const x = dateX(acq.announced);
      const valText = formatValue(acq.valueUsd);
      const shortName = acq.company.replace(/,?\s+(?:Inc|Ltd)\.?$/i, "").trim();
      const labelText = shortName.length > 18 ? `${shortName.slice(0, 16)}…` : shortName;
      const isLogo = hasVerifiedLogo(acq);
      const estW = isLogo
        ? Math.min(168, Math.max(96, 78 + (valText ? valText.length * 6.5 + 16 : 0)))
        : Math.min(176, Math.max(82, 26 + labelText.length * 6.4 + (valText ? valText.length * 6 + 12 : 0) + 18));
      const left = x - estW / 2;
      const right = x + estW / 2;
      const pad = 10;

      const rowIndex = rowIntervals.findIndex(spans =>
        !spans.some(span => left < span.right + pad && right + pad > span.left)
      );
      if (rowIndex < 0) return;
      rowIntervals[rowIndex].push({ left, right });

      const yOffset = rowOffsets[rowIndex];
      const el = document.createElement("button");
      el.type = "button";
      el.className = "acq-landmark" +
        (acq.featured ? " featured" : "") +
        (isLogo ? " has-logo" : " has-mono");
      el.dataset.id = acq.id;
      el.style.setProperty("--tx", `${x}px`);
      el.style.setProperty("--lm-top", `${mid + yOffset}px`);
      el.style.setProperty("--lm-stem", `${yOffset - 2}px`);
      el.style.setProperty("--acq-era-color", eraColorFor(acq.era));
      if (isLogo) {
        el.innerHTML =
          `<span class="acq-lm-logo"><img src="${escapeHtml(acq.visualIdentity.path)}" alt="" decoding="async"/></span>` +
          (valText ? `<span class="acq-landmark-val">${escapeHtml(valText)}</span>` : `<span class="acq-landmark-name">${escapeHtml(labelText)}</span>`);
      } else {
        el.innerHTML =
          `<span class="acq-lm-mono" aria-hidden="true">${escapeHtml(companyMonogram(acq.company))}</span>` +
          `<span class="acq-landmark-name">${escapeHtml(labelText)}</span>` +
          (valText ? `<span class="acq-landmark-val">${escapeHtml(valText)}</span>` : "");
      }
      el.setAttribute("aria-label", `${acq.company}, ${formatAnnouncedDate(acq.announced)}${valText ? `, ${valText}` : ""}`);
      el.addEventListener("click", () => {
        stopTour();
        ACQ.anchorYear = Number(acq.announced.slice(0, 4));
        if (ACQ.zoom < 0.78) ACQ.zoom = 1.05;
        updateZoomUi();
        renderAcquisitionTimeline();
        focusAcquisition(acq.id);
      });
      inner.appendChild(el);
    });
  }

  function renderOverview(inner, list, mid) {
    renderYearMarkers(inner, list, mid, { explore: false });
    renderLandmarks(inner, list, mid);
  }

  function createAcquisitionCard(placement, { mid = 0, showStem = false } = {}) {
    const { acq: a, x, y, lane } = placement;
    const card = document.createElement("button");
    card.type = "button";
    const hasFamilies = Boolean(a.families?.length);
    const pillar = pillarMeta(classifyPillar(a));
    card.className = "acq-card" +
      (a.featured ? " featured" : "") +
      (hasFamilies ? " has-portfolio" : "") +
      (ACQ.focusedId && ACQ.focusedId !== a.id ? " dim" : "") +
      (ACQ.focusedId === a.id ? " focused" : "") +
      (showStem && lane ? (lane < 0 ? " above-spine" : " below-spine") : "");
    card.dataset.id = a.id;
    card.style.setProperty("--tx", `${x}px`);
    card.style.setProperty("--ty", `${y}px`);
    card.style.setProperty("--acq-card-w", `${exploreCardWidth()}px`);
    card.style.setProperty("--acq-era-color", eraColorFor(a.era));
    card.style.setProperty("--acq-pillar-color", pillar.color);
    if (showStem && lane && mid) {
      const cardH = estimateExploreCardHeight();
      const stemH = lane < 0
        ? Math.max(8, Math.round(mid - (y + cardH)))
        : Math.max(8, Math.round(y - mid));
      card.style.setProperty("--stem-h", `${stemH}px`);
    }
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", [
      a.company,
      `announced ${formatAnnouncedDate(a.announced)}`,
      a.business,
      a.valueUsd ? formatValue(a.valueUsd) : "",
    ].filter(Boolean).join(", "));

    const spotlight = ACQ.searchHighlightIds;
    if (spotlight) card.classList.add(spotlight.has(a.id) ? "locked" : "spotlight-dim");

    const brandHtml = hasVerifiedLogo(a)
      ? `<span class="acq-card-brand"><img src="${escapeHtml(a.visualIdentity.path)}" alt="" decoding="async"/></span>`
      : "";
    card.innerHTML = `
      ${brandHtml}
      <span class="acq-card-name">${escapeHtml(a.company)}</span>
      <span class="acq-card-meta">
        <span class="acq-card-date">${escapeHtml(formatAnnouncedDate(a.announced))}</span>
        ${a.valueUsd ? `<span class="acq-card-value">${formatValue(a.valueUsd)}</span>` : ""}
      </span>`;
    card.addEventListener("click", () => {
      stopTour();
      focusAcquisition(a.id);
    });
    card.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      stopTour();
      focusAcquisition(a.id);
    });
    return card;
  }

  function renderOverflowCluster(inner, year, items, y) {
    const x = yearX(Number(year), 6);
    const hub = document.createElement("button");
    hub.type = "button";
    hub.className = "acq-overflow-marker";
    hub.setAttribute("role", "button");
    hub.tabIndex = 0;
    hub.style.setProperty("--tx", `${x}px`);
    hub.style.setProperty("--ty", `${y}px`);
    hub.setAttribute("aria-label", `Show ${items.length} more acquisitions from ${year}`);

    const satelliteCount = Math.min(6, items.length);
    for (let i = 0; i < satelliteCount; i++) {
      const angle = (Math.PI * 2 * i) / satelliteCount - Math.PI / 2;
      const dot = document.createElement("span");
      dot.className = "acq-overflow-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.style.setProperty("--dx", `${Math.cos(angle) * 14}px`);
      dot.style.setProperty("--dy", `${Math.sin(angle) * 14}px`);
      hub.appendChild(dot);
    }
    const label = document.createElement("span");
    label.className = "acq-overflow-label";
    label.textContent = `+${items.length}`;
    hub.appendChild(label);

    function expand() {
      stopTour();
      ACQ.anchorYear = Number(year);
      ACQ.expandedYear = Number(year);
      renderCards(inner);
      updateMinimapViewport();
    }
    hub.addEventListener("click", expand);
    hub.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      expand();
    });
    inner.appendChild(hub);
  }

  function renderExpandedYear(inner, list, canvas) {
    const year = String(ACQ.expandedYear);
    const items = list
      .filter(acq => acq.announced.startsWith(year))
      .slice()
      .sort((a, b) =>
        (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
        (b.valueUsd || 0) - (a.valueUsd || 0) ||
        a.company.localeCompare(b.company));

    const yearSpend = items.reduce((sum, a) => sum + (a.valueUsd || 0), 0);

    const tray = document.createElement("section");
    tray.className = "acq-year-expansion";
    tray.style.left = `${(canvas?.scrollLeft || 0) + 16}px`;
    tray.style.width = `${Math.max(280, (canvas?.clientWidth || 1440) - 32)}px`;
    tray.setAttribute("aria-label", `${year} acquisitions`);

    const head = document.createElement("div");
    head.className = "acq-year-expansion-head";
    const title = document.createElement("strong");
    title.textContent = `${year} · ${items.length} acquisition${items.length !== 1 ? "s" : ""}` +
      (yearSpend > 0 ? ` · ${formatValue(yearSpend)} disclosed` : "");
    head.appendChild(title);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "acq-year-expansion-close";
    close.textContent = "Return to timeline";
    close.addEventListener("click", () => {
      ACQ.expandedYear = null;
      renderCards(inner);
      updateMinimapViewport();
    });
    head.appendChild(close);
    tray.appendChild(head);

    const grid = document.createElement("div");
    grid.className = "acq-year-expansion-grid";
    items.forEach(acq => {
      grid.appendChild(createAcquisitionCard({ acq, x: 0, y: 0 }));
    });
    tray.appendChild(grid);
    inner.appendChild(tray);
  }

  function renderExplore(inner, list, mid) {
    const canvas = $("#acq-canvas");
    const cardW = exploreCardWidth();
    const gap = 12;
    const HUB_HALF = 20;
    const HUB_GAP = 8;
    const MARKER_CLEARANCE = 25;
    const cardH = estimateExploreCardHeight();
    const desiredLaneH = Math.round(128 * Math.min(1.4, cardW / ACQ.cardW));
    const laneH = Math.max(desiredLaneH, 2 * (cardH + MARKER_CLEARANCE));
    const placements = layoutExploreCards(list, { mid, cardW, gap, laneH });

    const fitsLane = (y, x, excludeId) => !placements.some(placement =>
      !placement.overflow && placement.y === y && placement.acq.id !== excludeId &&
      Math.abs(placement.x - x) < cardW + gap);

    if (ACQ.focusedId) {
      const selected = placements.find(placement =>
        placement.overflow && placement.acq.id === ACQ.focusedId);
      const replacement = selected && placements.slice().reverse().find(placement =>
        !placement.overflow &&
        placement.acq.announced.slice(0, 4) === selected.year &&
        placement.acq.id !== ACQ.focusedId &&
        fitsLane(placement.y, selected.x, placement.acq.id));
      if (selected && replacement) {
        selected.overflow = false;
        selected.y = replacement.y;
        selected.lane = replacement.lane;
        replacement.overflow = true;
        replacement.year = selected.year;
      }
    }
    if (ACQ.anchorYear != null) {
      const year = String(ACQ.anchorYear);
      const promoted = placements.find(placement =>
        placement.overflow && placement.year === year && placement.acq.featured);
      const replaced = promoted && placements.slice().reverse().find(placement =>
        !placement.overflow &&
        placement.acq.announced.startsWith(year) &&
        !placement.acq.featured &&
        placement.acq.id !== ACQ.focusedId &&
        fitsLane(placement.y, promoted.x, placement.acq.id));
      if (promoted && replaced) {
        promoted.overflow = false;
        promoted.y = replaced.y;
        promoted.lane = replaced.lane;
        replaced.overflow = true;
        replaced.year = year;
      }
    }

    const overflows = new Map();
    placements.forEach(placement => {
      if (!placement.overflow) return;
      const bucket = overflows.get(placement.year) || [];
      bucket.push(placement);
      overflows.set(placement.year, bucket);
    });

    const cramped = mid < HUB_HALF * 2 + MARKER_CLEARANCE;
    const mergedYears = cramped ? new Set(overflows.keys()) : new Set();

    const viewportWidth = canvas?.clientWidth || 1440;
    const scrollLeft = canvas?.scrollLeft || 0;
    const minX = scrollLeft - viewportWidth;
    const maxX = scrollLeft + viewportWidth * 2;

    const laneOrder = [-3, 3, -2, 2, -1, 1];
    const hubLaneY = laneOrder.map(lane => mid + lane * laneH / 2);
    const placedHubs = [];
    const fitsHub = (y, x, skipMarkerClearance) =>
      y - HUB_HALF >= 0 && y + HUB_HALF <= 2 * mid &&
      (skipMarkerClearance || Math.abs(y - mid) >= MARKER_CLEARANCE + HUB_HALF) &&
      !placements.some(placement =>
        !placement.overflow &&
        x - HUB_HALF < placement.x + cardW && x + HUB_HALF > placement.x &&
        y - HUB_HALF < placement.y + cardH && y + HUB_HALF > placement.y) &&
      !placedHubs.some(hub =>
        Math.abs(hub.y - y) < HUB_HALF * 2 + HUB_GAP && Math.abs(hub.x - x) < HUB_HALF * 2 + HUB_GAP);
    const findHubY = x => {
      const laneMatch = hubLaneY.find(y => fitsHub(y, x));
      if (laneMatch != null) return laneMatch;
      for (let y = HUB_HALF; y <= 2 * mid - HUB_HALF; y += 4) {
        if (fitsHub(y, x)) return y;
      }
      return null;
    };

    const hubsToRender = [];
    if (!cramped) {
      overflows.forEach((items, year) => {
        const x = yearX(Number(year), 6);
        if (x < minX || x > maxX) return;
        const y = findHubY(x);
        if (y == null) {
          mergedYears.add(year);
          return;
        }
        placedHubs.push({ x, y });
        hubsToRender.push({ year, items, y });
      });
    }

    renderYearMarkers(inner, list, mid, { explore: true, mergedYears });
    if (ACQ.expandedYear != null) {
      renderExpandedYear(inner, list, canvas);
      return;
    }

    placements.forEach(placement => {
      if (placement.overflow) return;
      if (placement.x + cardW < minX || placement.x > maxX) return;
      inner.appendChild(createAcquisitionCard(placement, { mid, showStem: true }));
    });

    hubsToRender.forEach(({ year, items, y }) => {
      renderOverflowCluster(inner, year, items, y);
    });
  }

  function renderCards(inner) {
    const active = document.activeElement;
    const focusTarget = active?.classList?.contains("acq-card")
      ? { type: "card", value: active.dataset.id }
      : active?.classList?.contains("acq-year-marker")
        ? { type: "year", value: active.dataset.year }
        : active?.classList?.contains("acq-landmark")
          ? { type: "landmark", value: active.dataset.id }
          : active?.classList?.contains("acq-overflow-marker")
            ? { type: "overflow", value: active.getAttribute("aria-label") }
            : null;
    inner.querySelectorAll(
      ".acq-year-marker, .acq-landmark, .acq-card, .acq-overflow-marker, .acq-year-expansion, .acq-bridge-cables"
    ).forEach(e => e.remove());
    const list = filteredList();
    const canvas = $("#acq-canvas");
    const mid = canvas ? canvas.clientHeight / 2 : 210;
    ACQ.level = getSemanticLevel();
    inner.dataset.represented = String(list.length);
    if (ACQ.level === "overview") renderOverview(inner, list, mid);
    else renderExplore(inner, list, mid);
    applySearchSpotlight();
    if (focusTarget) {
      let target = null;
      if (focusTarget.type === "card") {
        target = inner.querySelector(`.acq-card[data-id="${CSS.escape(focusTarget.value)}"]`);
      } else if (focusTarget.type === "year") {
        target = inner.querySelector(`.acq-year-marker[data-year="${CSS.escape(focusTarget.value)}"]`);
      } else if (focusTarget.type === "landmark") {
        target = inner.querySelector(`.acq-landmark[data-id="${CSS.escape(focusTarget.value)}"]`);
      } else if (focusTarget.type === "overflow") {
        target = [...inner.querySelectorAll(".acq-overflow-marker")]
          .find(marker => marker.getAttribute("aria-label") === focusTarget.value);
      }
      target?.focus({ preventScroll: true });
    }
  }

  // Separate static dot construction (only on filter/data change) from cheap
  // viewport box repositioning (on scroll/zoom) — eliminates 60fps DOM thrash.
  function renderMinimapDots(force = false) {
    const track = $("#acq-minimap-track");
    const dots = $("#acq-minimap-dots");
    if (!track || !dots) return;
    const key = `${ACQ.filter}:${ACQ.yearMin}:${ACQ.yearMax}`;
    if (!force && !ACQ.minimapDirty && ACQ.minimapFilterKey === key) return;
    ACQ.minimapDirty = false;
    ACQ.minimapFilterKey = key;

    track.setAttribute("aria-valuemin", String(ACQ.yearMin));
    track.setAttribute("aria-valuemax", String(ACQ.yearMax));

    const frag = document.createDocumentFragment();
    const list = filteredList();
    const span = ACQ.yearMax - ACQ.yearMin || 1;
    list.forEach(a => {
      const y = +a.announced.slice(0, 4);
      const dot = document.createElement("div");
      dot.className = "acq-mini-dot" + (a.featured ? " featured" : "");
      dot.style.left = `${((y - ACQ.yearMin) / span) * 100}%`;
      dot.style.setProperty("--acq-dot-scale", String(miniDotScale(a.valueUsd)));
      frag.appendChild(dot);
    });
    dots.innerHTML = "";
    dots.appendChild(frag);
  }

  function updateMinimapViewport(force = false) {
    const track = $("#acq-minimap-track");
    const vp = $("#acq-minimap-viewport");
    const canvas = $("#acq-canvas");
    if (!track || !vp || !canvas) return;
    renderMinimapDots(force);

    if (!force && ACQ.lastMinimapScroll === canvas.scrollLeft && ACQ.lastMinimapZoom === ACQ.zoom) {
      return;
    }
    ACQ.lastMinimapScroll = canvas.scrollLeft;
    ACQ.lastMinimapZoom = ACQ.zoom;

    const w = track.clientWidth || 400;
    const innerW = innerWidth();
    const ratio = w / innerW;
    vp.style.width = `${Math.max(24, canvas.clientWidth * ratio)}px`;
    vp.style.left = `${canvas.scrollLeft * ratio}px`;
    const center = canvas.scrollLeft + canvas.clientWidth / 2;
    const currentYear = Math.round(
      ACQ.yearMin + (center - 120) / (ACQ.pxPerYear * ACQ.zoom)
    );
    track.setAttribute(
      "aria-valuenow",
      String(Math.max(ACQ.yearMin, Math.min(ACQ.yearMax, currentYear)))
    );
  }

  function showMinimapScan(clientX) {
    const track = $("#acq-minimap-track");
    const scan = $("#acq-minimap-scan");
    if (!track || !scan || prefersReducedMotion()) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    scan.style.left = `${pct * 100}%`;
    scan.classList.add("show");
  }

  function hideMinimapScan() {
    $("#acq-minimap-scan")?.classList.remove("show");
  }

  function flashMinimapScanAt(pct) {
    const scan = $("#acq-minimap-scan");
    if (!scan || prefersReducedMotion()) return;
    scan.style.left = `${Math.max(0, Math.min(1, pct)) * 100}%`;
    scan.classList.add("show");
    clearTimeout(scan._acqHideTimer);
    scan._acqHideTimer = setTimeout(() => scan.classList.remove("show"), 420);
  }

  function splitWordmarkLines(text, maxLines = 3, maxLineLen = 14) {
    const clean = text.replace(/\([^)]*\)/g, "").trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (!words.length) return [""];
    const lines = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length <= maxLineLen || !line) {
        line = candidate;
        continue;
      }
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    }
    if (lines.length < maxLines && line) lines.push(line);
    else if (line && lines.length) {
      const tail = `${lines[lines.length - 1]} ${line}`.trim();
      lines[lines.length - 1] = tail.length > maxLineLen + 6
        ? `${tail.slice(0, maxLineLen - 1)}…`
        : tail;
    }
    return lines.length ? lines : [clean.slice(0, maxLineLen)];
  }

  function updateFocusIdentity(a) {
    const logo = $("#acq-focus-logo");
    const wordmark = $("#acq-focus-wordmark");
    if (!logo || !wordmark) return;
    const useLogo = hasVerifiedLogo(a);
    logo.hidden = !useLogo;
    wordmark.hidden = useLogo;
    logo.classList.remove("name-tile");
    if (useLogo) {
      setLogoImg(logo, a);
      logo.alt = a.company;
      wordmark.textContent = "";
    } else {
      const pillar = pillarMeta(classifyPillar(a));
      logo.removeAttribute("src");
      logo.alt = "";
      wordmark.textContent = companyMonogram(a.company);
      wordmark.style.setProperty("--acq-era-color", eraColorFor(a.era));
      wordmark.style.setProperty("--acq-pillar-color", pillar.color);
    }
  }

  function jumpToPortfolioFamily(famId) {
    if (!famId || typeof window.jumpTo !== "function") return;
    closeAcquisitionTimeline();
    window.jumpTo(famId);
  }

  function renderFocusLives(a) {
    const lives = $("#acq-focus-lives");
    const path = $("#acq-focus-path");
    if (!lives) return;
    lives.innerHTML = "";
    const hasFamilies = Boolean(a.families?.length);
    if (path) {
      path.hidden = !hasFamilies;
      path.classList.remove("animate");
    }
    if (!hasFamilies) {
      lives.hidden = true;
      return;
    }
    lives.hidden = false;
    const label = document.createElement("span");
    label.className = "acq-focus-lives-label";
    label.textContent = "Now offered as";
    lives.appendChild(label);
    a.families.slice(0, 5).forEach(famId => {
      const fam = window.nodeById?.[famId];
      const canJump = Boolean(fam && typeof window.jumpTo === "function");
      const chip = document.createElement(canJump ? "button" : "span");
      if (canJump) {
        chip.type = "button";
        chip.title = `Jump to ${fam.name} in portfolio`;
        chip.addEventListener("click", () => jumpToPortfolioFamily(famId));
      }
      chip.className = "acq-focus-live-chip" + (canJump ? " clickable" : "");
      chip.textContent = canJump ? `${fam.name} ↗` : familyDisplayName(famId);
      lives.appendChild(chip);
    });
    if (path) requestAnimationFrame(() => path.classList.add("animate"));
  }

  function syncDeepLink() {
    if (typeof window.__cpnDeepLink?.sync === "function") {
      window.__cpnDeepLink.sync();
    }
  }

  function getDeepLinkParams() {
    const params = {};
    if (ACQ.view && ACQ.view !== "timeline") params.view = ACQ.view;
    if (ACQ.filter && ACQ.filter !== "all") params.filter = ACQ.filter;
    if (ACQ.focusedId) params.deal = ACQ.focusedId;
    return params;
  }

  function finishBridgeIntro() {
    ACQ.introTimers.forEach(t => clearTimeout(t));
    ACQ.introTimers = [];
    const intro = $("#acq-bridge-intro");
    const canvas = $("#acq-canvas");
    if (intro) {
      intro.classList.remove("show", "morph");
      intro.hidden = true;
    }
    canvas?.classList.remove("acq-intro-hold", "acq-intro-reveal");
  }

  function playBridgeIntro() {
    finishBridgeIntro();
    if (prefersReducedMotion() || ACQ.view !== "timeline" || getSemanticLevel() !== "overview") return;
    const intro = $("#acq-bridge-intro");
    const canvas = $("#acq-canvas");
    if (!intro || !canvas) return;
    const count = filteredList().length;
    const cap = intro.querySelector(".acq-bi-caption");
    if (cap) cap.textContent = `${ACQ.yearMin} – ${Math.min(ACQ.yearMax, 2026)} · ${count} ACQUISITIONS`;

    canvas.classList.add("acq-intro-hold");
    intro.hidden = false;
    void intro.offsetWidth;
    intro.classList.add("show");

    ACQ.introTimers.push(setTimeout(() => {
      intro.classList.add("morph");
      canvas.classList.remove("acq-intro-hold");
      canvas.classList.add("acq-intro-reveal");
    }, 1500));

    ACQ.introTimers.push(setTimeout(() => {
      finishBridgeIntro();
    }, 2300));
  }

  function focusAcquisition(id) {
    finishBridgeIntro();
    const activeCard = document.activeElement?.closest?.(".acq-card, .acq-pillar-card, .acq-deal-row");
    ACQ.focusReturnId = activeCard?.dataset.id || id;
    ACQ.focusedId = id;
    ACQ.focusSummaryExpanded = false;
    const a = window.CPN_ACQUISITIONS?.acquisitions?.find(x => x.id === id);
    const panel = $("#acq-focus");
    if (!a || !panel) return;
    ACQ.anchorYear = Number(a.announced.slice(0, 4));
    ACQ.expandedYear = null;
    panel.hidden = false;
    panel.inert = false;
    panel.setAttribute("aria-hidden", "false");
    panel.classList.add("show");
    panel.style.setProperty("--acq-era-color", eraColorFor(a.era));
    updateFocusIdentity(a);
    $("#acq-focus-title").textContent = a.company;

    const { headline, rest } = splitSummaryParts(a);
    const headlineEl = $("#acq-focus-headline");
    if (headlineEl) headlineEl.textContent = headline;

    const pillar = pillarMeta(classifyPillar(a));
    $("#acq-focus-meta").textContent = [
      a.completed
        ? `Announced ${formatAnnouncedDate(a.announced)} · Closed ${formatAnnouncedDate(a.completed)}`
        : formatAnnouncedDate(a.announced),
      a.valueUsd ? formatValue(a.valueUsd) : null,
      pillar.label,
      a.business || null,
      a.country || null,
    ].filter(Boolean).join(" · ");

    const summaryEl = $("#acq-focus-summary");
    const moreBtn = $("#acq-focus-more");
    if (summaryEl) {
      summaryEl.textContent = rest;
      summaryEl.hidden = !rest;
      summaryEl.classList.remove("expanded");
    }
    if (moreBtn) {
      const needsToggle = rest.length > 170;
      moreBtn.hidden = !needsToggle;
      moreBtn.textContent = "Read more";
      moreBtn.setAttribute("aria-expanded", "false");
    }

    renderFocusLives(a);
    const source = $("#acq-focus-source");
    if (source) {
      const sourceUrl = safeSourceUrl(a.visualIdentity?.sourceUrl);
      source.hidden = !sourceUrl;
      if (sourceUrl) {
        source.href = sourceUrl;
        source.textContent = `Visual identity source: ${a.visualIdentity.source}`;
      } else {
        source.removeAttribute("href");
        source.textContent = "";
      }
    }
    const jumpBtn = $("#acq-focus-jump");
    if (jumpBtn) {
      const firstJumpable = (a.families || []).find(fid => window.nodeById?.[fid]);
      jumpBtn.hidden = !firstJumpable;
      jumpBtn.onclick = () => jumpToPortfolioFamily(firstJumpable);
    }

    if (ACQ.view === "timeline") {
      renderCards($("#acq-inner"));
      const canvas = $("#acq-canvas");
      if (canvas) {
        const x = dateX(a.announced) - canvas.clientWidth / 2;
        canvas.scrollTo({
          left: Math.max(0, x),
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      }
    } else {
      highlightAltFocused(id);
    }
    syncDeepLink();
    restoreCardFocus(id);
  }

  function stopParallax() {
    if (ACQ.parallaxRaf) cancelAnimationFrame(ACQ.parallaxRaf);
    ACQ.parallaxRaf = 0;
  }

  function startParallax() {
    updateParallaxLayers();
    if (ACQ.parallaxRaf || prefersReducedMotion()) return;
    const loop = () => {
      if (!$("#acq-wrap")?.classList.contains("show")) {
        ACQ.parallaxRaf = 0;
        return;
      }
      if (ACQ.view === "timeline") {
        animateParticles();
      }
      ACQ.parallaxRaf = requestAnimationFrame(loop);
    };
    ACQ.parallaxRaf = requestAnimationFrame(loop);
  }

  function animateParticles() {
    const container = $("#acq-particles");
    if (!container) return;
    const t = performance.now();
    container.querySelectorAll(".acq-particle").forEach(p => {
      const ph = +p.dataset.phase || 0;
      const dx = Math.sin(t / 3000 + ph) * 12;
      const dy = Math.cos(t / 4000 + ph) * 8;
      p.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    });
  }

  function updateParallaxLayers() {
    const canvas = $("#acq-canvas");
    const inner = $("#acq-inner");
    if (!canvas || !inner) return;
    if (prefersReducedMotion()) {
      inner.querySelectorAll(".acq-layer[data-depth], .acq-particle").forEach(node => {
        node.style.transform = "";
      });
      return;
    }
    const x = canvas.scrollLeft;
    inner.querySelectorAll(".acq-layer[data-depth]").forEach(layer => {
      const d = +layer.dataset.depth || 0.3;
      layer.style.transform = `translate3d(${-x * d * 0.12}px, 0, 0)`;
    });
  }

  function updateSpendTicker(year = getCenterYear()) {
    const el = $("#acq-spend-ticker");
    if (!el) return;
    const list = filteredList();
    const isAltView = ACQ.view !== "timeline";
    const stats = spendStatsThroughYear(isAltView ? ACQ.yearMax : year, list);
    if (isAltView) {
      el.textContent = stats.total > 0
        ? `${formatValue(stats.total)} across ${stats.disclosed} disclosed · ${stats.undisclosed} undisclosed`
        : `${stats.count} deals`;
      return;
    }
    el.textContent = stats.total > 0
      ? `${formatValue(stats.total)} across ${stats.disclosed} disclosed through ${year}` +
        (stats.undisclosed ? ` (+${stats.undisclosed} undisclosed)` : "")
      : `Exploring ${year}`;
  }

  function updateCurrentPeriod(force = false) {
    const canvas = $("#acq-canvas");
    const label = $("#acq-current-period");
    if (!canvas || !label) return;
    const year = getCenterYear();
    const level = getSemanticLevel();
    const key = `${ACQ.view}:${ACQ.filter}:${level}:${year}`;
    if (!force && ACQ.lastPeriodKey === key) return;
    ACQ.lastPeriodKey = key;

    if (ACQ.view === "pillars") {
      label.textContent = `By Pillar · ${filteredList().length} deals`;
    } else if (ACQ.view === "deals") {
      label.textContent = `Deals Table · ${filteredList().length} deals`;
    } else if (level === "overview") {
      const era = (window.CPN_ACQUISITIONS?.eraBands || [])
        .find(band => year >= band.from && year <= band.to);
      label.textContent = era?.label || String(year);
    } else {
      label.textContent = String(year);
    }
    updateSpendTicker(year);
  }

  function applySearchSpotlight() {
    const wrap = $("#acq-wrap");
    if (!wrap) return;
    const q = ACQ.searchQuery.trim();
    if (!q) {
      ACQ.searchHighlightIds = null;
      wrap.classList.remove("acq-spotlight");
      $("#acq-inner")?.querySelectorAll(".acq-card, .acq-landmark").forEach(node => {
        node.classList.remove("locked", "spotlight-dim");
      });
      if (ACQ.view !== "timeline") renderAltView();
      return;
    }
    const ids = new Set(searchAcquisitions(q).map(a => a.id));
    ACQ.searchHighlightIds = ids;
    wrap.classList.add("acq-spotlight");
    $("#acq-inner")?.querySelectorAll(".acq-card").forEach(card => {
      const match = ids.has(card.dataset.id);
      card.classList.toggle("locked", match);
      card.classList.toggle("spotlight-dim", !match);
    });
    $("#acq-inner")?.querySelectorAll(".acq-landmark").forEach(node => {
      const match = ids.has(node.dataset.id);
      node.classList.toggle("locked", match);
      node.classList.toggle("spotlight-dim", !match);
    });
    if (ACQ.view !== "timeline") renderAltView();
  }

  function updateTourButton() {
    const btn = $("#acq-tour");
    if (!btn) return;
    if (ACQ.tourTimer && ACQ.tourStops.length) {
      const step = ACQ.tourIndex === 0 ? ACQ.tourStops.length : ACQ.tourIndex;
      btn.classList.add("active");
      btn.textContent = `Stop ${step}/${ACQ.tourStops.length}`;
      btn.setAttribute("aria-label", `Stop landmark tour (${step} of ${ACQ.tourStops.length})`);
    } else {
      btn.classList.remove("active");
      btn.textContent = "Tour";
      btn.setAttribute("aria-label", "Play landmark tour");
    }
  }

  function stopTour() {
    if (ACQ.tourTimer) clearInterval(ACQ.tourTimer);
    ACQ.tourTimer = null;
    ACQ.tourIndex = -1;
    ACQ.tourStops = [];
    updateTourButton();
    $("#acq-inner")?.querySelectorAll(".acq-landmark.tour-active").forEach(el => {
      el.classList.remove("tour-active");
    });
  }

  function startTour() {
    finishBridgeIntro();
    stopTour();
    if (ACQ.view !== "timeline") setView("timeline");
    const list = filteredList();
    const byId = new Map(list.map(a => [a.id, a]));
    let stops = LANDMARK_IDS.map(id => byId.get(id)).filter(Boolean);
    if (!stops.length) {
      stops = list.slice().sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0)).slice(0, 12);
    }
    if (!stops.length) return;
    ACQ.tourStops = stops;
    ACQ.tourIndex = 0;
    const advance = () => {
      const acq = ACQ.tourStops[ACQ.tourIndex];
      if (!acq) return;
      if (ACQ.zoom < 0.85) ACQ.zoom = 1.05;
      updateZoomUi();
      focusAcquisition(acq.id);
      $("#acq-inner")?.querySelectorAll(".acq-landmark.tour-active").forEach(el => {
        el.classList.remove("tour-active");
      });
      $(`#acq-inner .acq-landmark[data-id="${CSS.escape(acq.id)}"]`)?.classList.add("tour-active");
      ACQ.tourIndex = (ACQ.tourIndex + 1) % ACQ.tourStops.length;
      updateTourButton();
    };
    ACQ.tourTimer = setInterval(advance, prefersReducedMotion() ? 8000 : 4500);
    advance();
  }

  function onScroll() {
    updateCurrentPeriod();
    updateMinimapViewport();
    cancelAnimationFrame(ACQ.raf);
    ACQ.raf = requestAnimationFrame(() => {
      const canvas = $("#acq-canvas");
      const layer = $("#acq-layer-eras");
      if (canvas && layer) {
        const scrollRight = canvas.scrollLeft + canvas.clientWidth;
        if (scrollRight > layer.offsetWidth - 8) {
          syncEraBandsToTrack(Math.max(scrollRight, canvas.scrollWidth));
        }
      }
      const inner = $("#acq-inner");
      if (inner && getSemanticLevel() !== "overview") renderCards(inner);
      updateParallaxLayers();
      updateMinimapViewport();
    });
  }

  function updateZoomUi() {
    const lvl = $("#acq-zoom-lvl");
    if (lvl) lvl.textContent = `${Math.round(ACQ.zoom * 100)}%`;
    const out = $("#acq-zoom-out");
    const inn = $("#acq-zoom-in");
    if (out) out.disabled = ACQ.zoom <= ACQ.minZoom + 0.01;
    if (inn) inn.disabled = ACQ.zoom >= ACQ.maxZoom - 0.01;
  }

  function setAcqZoom(z, anchorClientX = null) {
    finishBridgeIntro();
    const canvas = $("#acq-canvas");
    const prev = ACQ.zoom;
    const next = Math.max(ACQ.minZoom, Math.min(ACQ.maxZoom, z));
    if (!canvas) {
      ACQ.zoom = next;
      updateZoomUi();
      renderAcquisitionTimeline();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const viewportX = anchorClientX == null
      ? canvas.clientWidth / 2
      : anchorClientX - rect.left;
    const contentX = canvas.scrollLeft + viewportX;
    const timelineFrac = (contentX - 120) / (ACQ.pxPerYear * prev);

    ACQ.zoom = next;
    updateZoomUi();
    renderAcquisitionTimeline();

    const newContentX = timelineFrac * ACQ.pxPerYear * next + 120;
    const maxScroll = Math.max(0, canvas.scrollWidth - canvas.clientWidth);
    canvas.scrollLeft = Math.max(0, Math.min(maxScroll, newContentX - viewportX));
    updateCanvasNameTier();
    updateParallaxLayers();
    updateMinimapViewport(true);
    updateCurrentPeriod(true);
  }

  function bindCanvasNavigation(canvas) {
    if (!canvas || canvas.dataset.acqNavBound === "1") return;
    canvas.dataset.acqNavBound = "1";

    const PAN_THRESHOLD = 5;
    let pan = null;
    const activePointers = new Map();
    let pinch = null;

    function maxScrollLeft() {
      return Math.max(0, canvas.scrollWidth - canvas.clientWidth);
    }

    function isPanTarget(el) {
      return el?.closest("#acq-canvas") &&
        !el.closest(".acq-year-expansion, button, a, input");
    }

    canvas.addEventListener("wheel", ev => {
      if (!$("#acq-wrap")?.classList.contains("show") || ACQ.view !== "timeline") return;
      if (Math.abs(ev.deltaY) >= Math.abs(ev.deltaX)) {
        ev.preventDefault();
        stopTour();
        setAcqZoom(ACQ.zoom * (ev.deltaY > 0 ? 0.92 : 1.08), ev.clientX);
        return;
      }
      if (ev.deltaX !== 0) {
        ev.preventDefault();
        stopTour();
        canvas.scrollLeft = Math.max(0, Math.min(maxScrollLeft(), canvas.scrollLeft + ev.deltaX));
        onScroll();
      }
    }, { passive: false });

    canvas.addEventListener("pointerdown", ev => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (!isPanTarget(ev.target)) return;
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (activePointers.size === 2) {
        pan = null;
        canvas.classList.remove("is-panning");
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinch = { startDist: Math.max(10, dist), startZoom: ACQ.zoom };
        stopTour();
        return;
      }

      pan = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startScroll: canvas.scrollLeft,
        moved: false,
      };
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
    });

    canvas.addEventListener("pointermove", ev => {
      if (activePointers.has(ev.pointerId)) {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }
      if (pinch && activePointers.size === 2) {
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const scale = dist / pinch.startDist;
        setAcqZoom(pinch.startZoom * scale, midX);
        return;
      }
      if (!pan || ev.pointerId !== pan.pointerId) return;
      const dx = ev.clientX - pan.startX;
      if (!pan.moved && Math.abs(dx) <= PAN_THRESHOLD) return;
      if (!pan.moved) stopTour();
      pan.moved = true;
      canvas.classList.add("is-panning");
      canvas.scrollLeft = Math.max(0, Math.min(maxScrollLeft(), pan.startScroll - dx));
      onScroll();
    });

    function endPan(ev) {
      activePointers.delete(ev.pointerId);
      if (activePointers.size < 2) pinch = null;
      if (!pan || ev.pointerId !== pan.pointerId) return;
      try {
        if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
      } catch (_) { /* ignore */ }
      canvas.classList.remove("is-panning");
      pan = null;
    }

    canvas.addEventListener("pointerup", endPan);
    canvas.addEventListener("pointercancel", endPan);
  }

  function fitAcqZoom() {
    const canvas = $("#acq-canvas");
    if (!canvas) return;
    stopTour();
    clearAcquisitionFocus({ restoreFocus: false });
    ACQ.anchorYear = null;
    ACQ.expandedYear = null;
    const spanYears = Math.max(1, ACQ.yearMax - ACQ.yearMin + 1);
    const idealZoom = (Math.max(320, canvas.clientWidth) - 220) / (spanYears * ACQ.pxPerYear);
    ACQ.zoom = Math.max(ACQ.minZoom, Math.min(0.68, idealZoom));
    ACQ.level = "overview";
    updateZoomUi();
    renderAcquisitionTimeline();
    canvas.scrollTo({ left: 0, behavior: "auto" });
    canvas.scrollLeft = 0;
    renderCards($("#acq-inner"));
    updateParallaxLayers();
    updateMinimapViewport(true);
    updateCurrentPeriod(true);
    updateCanvasNameTier();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (canvas.scrollLeft !== 0) {
        canvas.scrollLeft = 0;
        updateMinimapViewport(true);
      }
    }));
  }

  function clearAcquisitionFocus({ restoreFocus = true } = {}) {
    const returnId = ACQ.focusReturnId || ACQ.focusedId;
    ACQ.focusedId = null;
    ACQ.focusSummaryExpanded = false;
    const panel = $("#acq-focus");
    if (panel) {
      panel.classList.remove("show");
      panel.hidden = true;
      panel.inert = true;
      panel.setAttribute("aria-hidden", "true");
    }
    if (ACQ.view === "timeline") {
      renderAcquisitionTimeline();
    } else {
      highlightAltFocused(null);
    }
    syncDeepLink();
    if (!restoreFocus) return;
    const selector = ACQ.view === "timeline"
      ? `#acq-inner .acq-card[data-id="${CSS.escape(returnId || "")}"]`
      : `#acq-alt-view [data-id="${CSS.escape(returnId || "")}"]`;
    const card = returnId ? $(selector) : null;
    if (!focusVisible(card)) focusVisible(ACQ.view === "timeline" ? $("#acq-canvas") : $("#acq-alt-view"));
  }

  function highlightAltFocused(id) {
    $("#acq-alt-view")?.querySelectorAll("[data-id]").forEach(el => {
      el.classList.toggle("focused", Boolean(id && el.dataset.id === id));
    });
  }

  function renderPillarsView(container) {
    let list = filteredList();
    if (ACQ.searchHighlightIds) {
      list = list.filter(a => ACQ.searchHighlightIds.has(a.id));
    }

    const groups = new Map(PILLARS.map(p => [p.id, []]));
    list.forEach(a => {
      const pid = classifyPillar(a);
      if (!groups.has(pid)) groups.set(pid, []);
      groups.get(pid).push(a);
    });

    const wrap = document.createElement("div");
    wrap.className = "acq-pillars-wrap";

    let renderedLanes = 0;
    PILLARS.forEach(pillar => {
      const items = (groups.get(pillar.id) || []).slice().sort((a, b) =>
        b.announced.localeCompare(a.announced) || (b.valueUsd || 0) - (a.valueUsd || 0));
      if (!items.length) return;
      renderedLanes += 1;

      const spend = items.reduce((s, a) => s + (a.valueUsd || 0), 0);
      const mapped = items.filter(a => a.families?.length).length;

      const row = document.createElement("section");
      row.className = "acq-pillar-row";
      row.style.setProperty("--acq-pillar-color", pillar.color);
      row.setAttribute("aria-label", `${pillar.label} acquisitions`);

      const header = document.createElement("div");
      header.className = "acq-pillar-head";
      header.innerHTML = `
        <div class="acq-pillar-name">${escapeHtml(pillar.label)}</div>
        <div class="acq-pillar-stats">
          <span>${items.length} deal${items.length !== 1 ? "s" : ""}</span>
          ${spend > 0 ? `<span>${formatValue(spend)} disclosed</span>` : ""}
          ${mapped > 0 ? `<span>${mapped} in portfolio</span>` : ""}
        </div>`;
      row.appendChild(header);

      const rail = document.createElement("div");
      rail.className = "acq-pillar-rail";
      items.forEach(a => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "acq-pillar-card" +
          (a.featured ? " featured" : "") +
          (a.families?.length ? " has-portfolio" : "") +
          (ACQ.focusedId === a.id ? " focused" : "");
        card.dataset.id = a.id;
        card.style.setProperty("--acq-era-color", eraColorFor(a.era));
        const famChip = a.families?.[0] ? familyDisplayName(a.families[0]) : "";
        const brandBadge = hasVerifiedLogo(a)
          ? `<span class="acq-pillar-brand"><img src="${escapeHtml(a.visualIdentity.path)}" alt="" decoding="async"/></span>`
          : `<span class="acq-pillar-mono" aria-hidden="true">${escapeHtml(companyMonogram(a.company))}</span>`;
        card.innerHTML = `
          <span class="acq-pillar-card-head">
            ${brandBadge}
            <span class="acq-pillar-card-top">
              <span class="acq-pillar-card-year">${escapeHtml(a.announced.slice(0, 4))}</span>
              ${a.valueUsd ? `<span class="acq-pillar-card-val">${formatValue(a.valueUsd)}</span>` : ""}
            </span>
          </span>
          <span class="acq-pillar-card-title">${escapeHtml(a.company)}</span>
          ${a.business ? `<span class="acq-pillar-card-biz">${escapeHtml(a.business)}</span>` : ""}
          ${famChip ? `<span class="acq-pillar-card-fam">→ ${escapeHtml(famChip)}</span>` : ""}`;
        card.addEventListener("click", () => focusAcquisition(a.id));
        rail.appendChild(card);
      });
      row.appendChild(rail);
      wrap.appendChild(row);
    });

    if (!renderedLanes) {
      wrap.innerHTML = `<div class="acq-empty">No acquisitions match the current filter or search.</div>`;
    }
    container.appendChild(wrap);
  }

  function renderDealsTableView(container) {
    let list = filteredList();
    if (ACQ.searchHighlightIds) {
      list = list.filter(a => ACQ.searchHighlightIds.has(a.id));
    }
    if (ACQ.dealsMappedOnly) {
      list = list.filter(a => Array.isArray(a.families) && a.families.length > 0);
    }

    const sorted = list.slice().sort((a, b) => {
      if (ACQ.dealsSort === "value-desc") {
        return (b.valueUsd || -1) - (a.valueUsd || -1) || b.announced.localeCompare(a.announced);
      }
      if (ACQ.dealsSort === "date-desc") {
        return b.announced.localeCompare(a.announced) || a.company.localeCompare(b.company);
      }
      if (ACQ.dealsSort === "date-asc") {
        return a.announced.localeCompare(b.announced) || a.company.localeCompare(b.company);
      }
      return a.company.localeCompare(b.company);
    });

    const wrap = document.createElement("div");
    wrap.className = "acq-deals-wrap";

    const bar = document.createElement("div");
    bar.className = "acq-deals-bar";
    const sortButtons = [
      { id: "value-desc", label: "Largest ($)" },
      { id: "date-desc",  label: "Newest" },
      { id: "date-asc",   label: "Oldest" },
      { id: "name-asc",   label: "A–Z" },
    ];
    const sortGroup = document.createElement("div");
    sortGroup.className = "acq-deals-sorts";
    sortGroup.setAttribute("role", "group");
    sortGroup.setAttribute("aria-label", "Sort deals");
    sortButtons.forEach(s => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "acq-pill-btn" + (ACQ.dealsSort === s.id ? " active" : "");
      btn.textContent = s.label;
      btn.addEventListener("click", () => {
        ACQ.dealsSort = s.id;
        renderAltView();
      });
      sortGroup.appendChild(btn);
    });
    bar.appendChild(sortGroup);

    const mappedBtn = document.createElement("button");
    mappedBtn.type = "button";
    mappedBtn.className = "acq-pill-btn" + (ACQ.dealsMappedOnly ? " active" : "");
    mappedBtn.setAttribute("aria-pressed", String(ACQ.dealsMappedOnly));
    mappedBtn.textContent = "Portfolio-linked only";
    mappedBtn.addEventListener("click", () => {
      ACQ.dealsMappedOnly = !ACQ.dealsMappedOnly;
      renderAltView();
    });
    bar.appendChild(mappedBtn);

    const countEl = document.createElement("span");
    countEl.className = "acq-deals-count";
    const totalSpend = sorted.reduce((s, a) => s + (a.valueUsd || 0), 0);
    countEl.textContent = `${sorted.length} deal${sorted.length !== 1 ? "s" : ""}` +
      (totalSpend > 0 ? ` · ${formatValue(totalSpend)} disclosed` : "");
    bar.appendChild(countEl);
    wrap.appendChild(bar);

    if (!sorted.length) {
      const empty = document.createElement("div");
      empty.className = "acq-empty";
      empty.textContent = "No acquisitions match the current filter or search.";
      wrap.appendChild(empty);
      container.appendChild(wrap);
      return;
    }

    const table = document.createElement("div");
    table.className = "acq-deals-list";
    table.setAttribute("role", "list");

    const frag = document.createDocumentFragment();
    sorted.forEach(a => {
      const pillar = pillarMeta(classifyPillar(a));
      const row = document.createElement("div");
      row.className = "acq-deal-row" +
        (a.featured ? " featured" : "") +
        (ACQ.focusedId === a.id ? " focused" : "");
      row.dataset.id = a.id;
      row.tabIndex = 0;
      row.setAttribute("role", "listitem");
      row.style.setProperty("--acq-era-color", eraColorFor(a.era));
      row.style.setProperty("--acq-pillar-color", pillar.color);

      const badge = document.createElement("div");
      if (hasVerifiedLogo(a)) {
        badge.className = "acq-deal-logo is-logo";
        badge.innerHTML = `<img src="${escapeHtml(a.visualIdentity.path)}" alt="" decoding="async"/>`;
      } else {
        badge.className = "acq-deal-logo is-mono";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = companyMonogram(a.company);
      }

      const main = document.createElement("div");
      main.className = "acq-deal-main";
      main.innerHTML = `
        <div class="acq-deal-title-line">
          <span class="acq-deal-company">${escapeHtml(a.company)}</span>
          ${a.featured ? `<span class="acq-deal-badge">Megadeal</span>` : ""}
          <span class="acq-deal-pillar">${escapeHtml(pillar.short)}</span>
        </div>
        ${a.business ? `<div class="acq-deal-biz">${escapeHtml(a.business)}</div>` : ""}`;

      if (a.families?.length) {
        const famRow = document.createElement("div");
        famRow.className = "acq-deal-fams";
        a.families.slice(0, 4).forEach(famId => {
          const fam = window.nodeById?.[famId];
          const canJump = Boolean(fam && typeof window.jumpTo === "function");
          const chip = document.createElement(canJump ? "button" : "span");
          chip.className = "acq-focus-live-chip" + (canJump ? " clickable" : "");
          chip.textContent = canJump ? `${fam.name} ↗` : familyDisplayName(famId);
          if (canJump) {
            chip.type = "button";
            chip.addEventListener("click", ev => {
              ev.stopPropagation();
              jumpToPortfolioFamily(famId);
            });
          }
          famRow.appendChild(chip);
        });
        main.appendChild(famRow);
      }

      const meta = document.createElement("div");
      meta.className = "acq-deal-meta";
      meta.innerHTML = `
        <span class="acq-deal-val">${a.valueUsd ? formatValue(a.valueUsd) : "Undisclosed"}</span>
        <span class="acq-deal-date">${escapeHtml(formatAnnouncedDate(a.announced))}</span>
        <span class="acq-deal-era">${escapeHtml(eraLabelFor(a.era))}</span>`;

      row.appendChild(badge);
      row.appendChild(main);
      row.appendChild(meta);
      row.addEventListener("click", () => focusAcquisition(a.id));
      row.addEventListener("keydown", ev => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        focusAcquisition(a.id);
      });
      frag.appendChild(row);
    });
    table.appendChild(frag);
    wrap.appendChild(table);
    container.appendChild(wrap);
  }

  function renderAltView() {
    const alt = $("#acq-alt-view");
    if (!alt) return;
    alt.innerHTML = "";
    if (ACQ.view === "pillars") renderPillarsView(alt);
    else if (ACQ.view === "deals") renderDealsTableView(alt);
    updateCurrentPeriod(true);
  }

  function setView(view, { sync = true } = {}) {
    finishBridgeIntro();
    if (!["timeline", "pillars", "deals"].includes(view)) view = "timeline";
    if (view !== "timeline") stopTour();
    ACQ.view = view;
    const isTimeline = view === "timeline";
    const canvas = $("#acq-canvas");
    const minimap = $("#acq-minimap");
    const alt = $("#acq-alt-view");
    const zoomGroup = $(".acq-zoom");

    if (canvas) canvas.hidden = !isTimeline;
    if (minimap) minimap.hidden = !isTimeline;
    if (alt) alt.hidden = isTimeline;
    if (zoomGroup) zoomGroup.classList.toggle("acq-zoom-dim", !isTimeline);

    document.querySelectorAll("#acq-view-tabs [data-acq-view]").forEach(btn => {
      const active = btn.dataset.acqView === view;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    if (isTimeline) {
      renderAcquisitionTimeline();
    } else {
      renderAltView();
    }
    if (sync) syncDeepLink();
  }

  function renderAcquisitionTimeline() {
    const data = window.CPN_ACQUISITIONS;
    if (!data) return;
    const inner = $("#acq-inner");
    if (!inner) return;

    ACQ.yearMin = 1993;
    ACQ.yearMax = Math.max(2026, ...data.acquisitions.map(a => +a.announced.slice(0, 4))) + 1;

    if (ACQ.view !== "timeline") {
      renderAltView();
      return;
    }

    const list = filteredList();
    syncEraBandsToTrack(timelineTrackWidth(list));
    renderYearTicks(inner);
    renderCards(inner);
    syncEraBandsToTrack();
    updateParallaxLayers();
    updateMinimapViewport(true);
    updateCurrentPeriod(true);
    updateCanvasNameTier();
  }

  function revealSearchResult(acq) {
    const canvas = $("#acq-canvas");
    if (!canvas || !acq || ACQ.view !== "timeline") return;
    ACQ.zoom = Math.max(1.05, ACQ.zoom);
    ACQ.anchorYear = Number(acq.announced.slice(0, 4));
    ACQ.expandedYear = null;
    updateZoomUi();
    renderAcquisitionTimeline();
    canvas.scrollLeft = Math.max(0, dateX(acq.announced) - canvas.clientWidth / 2);
    renderCards($("#acq-inner"));
    applySearchSpotlight();
    updateParallaxLayers();
    updateMinimapViewport(true);
  }

  function renderSearchResults() {
    const popup = $("#acq-search-results");
    const input = $("#acq-search");
    if (!popup || !input) return [];
    const results = searchAcquisitions(input.value);
    ACQ.searchQuery = input.value;
    ACQ.searchActiveIndex = -1;
    applySearchSpotlight();
    popup.innerHTML = "";
    results.slice(0, 8).forEach((acq, index) => {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "acq-search-result";
      option.id = `acq-search-result-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.tabIndex = -1;
      option.dataset.id = acq.id;
      const val = formatValue(acq.valueUsd);
      option.textContent = `${acq.company} · ${formatAnnouncedDate(acq.announced)}${val ? ` · ${val}` : ""}`;
      option.addEventListener("click", () => {
        selectSearchResult(acq);
      });
      popup.appendChild(option);
    });
    popup.hidden = !results.length;
    input.setAttribute("aria-expanded", String(results.length > 0));
    input.removeAttribute("aria-activedescendant");
    if (results[0]) revealSearchResult(results[0]);
    return results;
  }

  function clearSearchResults() {
    const input = $("#acq-search");
    const popup = $("#acq-search-results");
    if (input) {
      input.value = "";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    if (popup) {
      popup.innerHTML = "";
      popup.hidden = true;
    }
    ACQ.searchQuery = "";
    ACQ.searchActiveIndex = -1;
    applySearchSpotlight();
  }

  function setActiveSearchOption(index) {
    const input = $("#acq-search");
    const options = [...$("#acq-search-results")?.querySelectorAll("[role='option']") || []];
    if (!input || !options.length) return null;
    ACQ.searchActiveIndex = (index + options.length) % options.length;
    options.forEach((option, optionIndex) => {
      option.setAttribute("aria-selected", String(optionIndex === ACQ.searchActiveIndex));
    });
    const active = options[ACQ.searchActiveIndex];
    input.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
    return active;
  }

  function filterLabelFor(filterId) {
    if (filterId === "all") return "All";
    if (filterId === "featured") return "Megadeals";
    if (filterId === "mapped") return "In Portfolio";
    if (filterId.startsWith("pillar:")) {
      return pillarMeta(filterId.slice(7)).short;
    }
    return eraLabelFor(filterId);
  }

  function setFilter(filter, label, { render = true, restoreFocus = true, sync = true } = {}) {
    finishBridgeIntro();
    stopTour();
    ACQ.filter = filter;
    ACQ.minimapDirty = true;
    ACQ.focusedId = null;
    ACQ.expandedYear = null;
    const focusPanel = $("#acq-focus");
    if (focusPanel) {
      focusPanel.classList.remove("show");
      focusPanel.hidden = true;
      focusPanel.inert = true;
      focusPanel.setAttribute("aria-hidden", "true");
    }
    const resolvedLabel = label || filterLabelFor(filter);
    const button = $("#acq-filter-btn");
    const menu = $("#acq-filter-menu");
    if (button) {
      button.textContent = `Filters: ${resolvedLabel}`;
      button.setAttribute("aria-expanded", "false");
    }
    if (menu) menu.hidden = true;
    menu?.querySelectorAll("[data-acq-filter]").forEach(item => {
      const selected = item.dataset.acqFilter === filter;
      item.setAttribute("aria-checked", String(selected));
      item.tabIndex = selected ? 0 : -1;
    });
    if (render) renderAcquisitionTimeline();
    if (sync) syncDeepLink();
    if (restoreFocus) focusVisible(button);
  }

  function selectSearchResult(acq) {
    stopTour();
    setFilter("all", "All", { render: false, restoreFocus: false, sync: false });
    clearSearchResults();
    if (ACQ.view === "timeline") {
      ACQ.zoom = Math.max(1.05, ACQ.zoom);
      updateZoomUi();
      renderAcquisitionTimeline();
    } else {
      renderAltView();
    }
    focusAcquisition(acq.id);
  }

  function closeFilterMenu({ restoreFocus = false } = {}) {
    const menu = $("#acq-filter-menu");
    const button = $("#acq-filter-btn");
    if (menu) menu.hidden = true;
    button?.setAttribute("aria-expanded", "false");
    if (restoreFocus) focusVisible(button);
  }

  function setMenuRovingItem(target) {
    const items = $("#acq-filter-menu")?.querySelectorAll("[role='menuitemradio']") || [];
    items.forEach(item => {
      item.tabIndex = item === target ? 0 : -1;
    });
  }

  function buildFilterMenu() {
    const menu = $("#acq-filter-menu");
    if (!menu) return;
    menu.innerHTML = "";

    const addHeading = text => {
      const h = document.createElement("div");
      h.className = "acq-filter-group-lbl";
      h.setAttribute("role", "presentation");
      h.textContent = text;
      menu.appendChild(h);
    };

    const addItem = filter => {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", String(filter.id === ACQ.filter));
      item.tabIndex = filter.id === ACQ.filter ? 0 : -1;
      item.dataset.acqFilter = filter.id;
      if (filter.color) {
        item.innerHTML = `<span class="acq-filter-dot" style="background:${filter.color}"></span>${escapeHtml(filter.label)}`;
      } else {
        item.textContent = filter.label;
      }
      item.addEventListener("click", () => setFilter(filter.id, filter.short || filter.label));
      menu.appendChild(item);
    };

    // Quick filters (keep "all" first, "featured" second for keyboard ergonomics)
    addItem({ id: "all", label: "All acquisitions", short: "All" });
    addItem({ id: "featured", label: "Megadeals ($1B+ / Strategic)", short: "Megadeals" });
    addItem({ id: "mapped", label: "In current Cisco portfolio", short: "In Portfolio" });

    // Portfolio pillars
    addHeading("Portfolio Pillar");
    PILLARS.forEach(p => addItem({
      id: `pillar:${p.id}`,
      label: p.label,
      short: p.short,
      color: p.color,
    }));

    // Strategic eras (kept last so End key reaches the latest era band)
    addHeading("Strategic Era");
    (window.CPN_ACQUISITIONS?.eraBands || []).forEach(band => addItem({
      id: band.id,
      label: `${band.label} (${band.from}–${Math.min(band.to, 2026)})`,
      short: band.label,
      color: band.color,
    }));
  }

  function testState() {
    const canvasRect = document.querySelector("#acq-canvas")?.getBoundingClientRect();
    const intersectsCanvas = rect => canvasRect &&
      rect.left < canvasRect.right && rect.right > canvasRect.left &&
      rect.top < canvasRect.bottom && rect.bottom > canvasRect.top;
    const nodes = [...document.querySelectorAll(".acq-year-marker, .acq-card, .acq-overflow-marker, .acq-landmark")];
    const rects = nodes.map(node => node.getBoundingClientRect()).filter(intersectsCanvas);
    const mountedIds = [...document.querySelectorAll(".acq-card")].map(el => el.dataset.id);
    const visibleIds = [...document.querySelectorAll(".acq-card")]
      .filter(el => intersectsCanvas(el.getBoundingClientRect()))
      .map(el => el.dataset.id);
    let overlapCount = 0;
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i], b = rects[j];
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
          overlapCount += 1;
        }
      }
    }
    return {
      level: getSemanticLevel(),
      view: ACQ.view,
      filter: ACQ.filter,
      totalCount: window.CPN_ACQUISITIONS.acquisitions.length,
      representedCount: Number(document.querySelector("#acq-inner")?.dataset.represented || 0),
      renderedCards: document.querySelectorAll(".acq-card").length,
      renderedLandmarks: document.querySelectorAll(".acq-landmark").length,
      mountedIds,
      visibleIds,
      overflowMarkers: document.querySelectorAll(".acq-overflow-marker").length,
      overlapCount,
      zoom: ACQ.zoom,
      maxZoom: ACQ.maxZoom,
      anchorYear: ACQ.anchorYear,
      expandedYear: ACQ.expandedYear,
      focusedId: ACQ.focusedId,
      parallaxRunning: ACQ.parallaxRaf !== 0,
      reducedMotion: prefersReducedMotion(),
      scrollLeft: document.querySelector("#acq-canvas")?.scrollLeft || 0,
    };
  }

  function buildAcquisitionTimelineView() {
    if ($("#acq-wrap")) return;
    if (!window.CPN_ACQUISITIONS) {
      console.warn("CPN_ACQUISITIONS not loaded");
      return;
    }

    const wrap = document.createElement("div");
    wrap.id = "acq-wrap";
    wrap.innerHTML = `
      <div id="acq-ambient" aria-hidden="true">
        <div id="acq-particles" class="acq-layer" data-depth="0.05"></div>
      </div>
      <div id="acq-head">
        <div class="acq-heading">
          <div class="acq-title-row">
            <div class="acq-title">Acquisitions Timeline</div>
            <div id="acq-view-tabs" class="acq-view-tabs" role="tablist" aria-label="Acquisitions view">
              <button type="button" role="tab" aria-selected="true" class="acq-view-tab active" data-acq-view="timeline">Timeline</button>
              <button type="button" role="tab" aria-selected="false" class="acq-view-tab" data-acq-view="pillars">By Pillar</button>
              <button type="button" role="tab" aria-selected="false" class="acq-view-tab" data-acq-view="deals">Deals</button>
            </div>
          </div>
          <div class="acq-sub">${buildSourcesSub(window.CPN_ACQUISITIONS.acquisitions.length)}</div>
          <div class="acq-status-row">
            <div id="acq-current-period" aria-live="polite"></div>
            <div id="acq-spend-ticker" aria-live="polite"></div>
          </div>
        </div>
        <div class="acq-head-controls">
          <div class="acq-search-wrap">
            <label class="acq-sr-only" for="acq-search">Search acquisitions</label>
            <input id="acq-search" type="search" placeholder="Search deals, pillars, tech"
              role="combobox" aria-autocomplete="list" aria-controls="acq-search-results"
              aria-expanded="false" autocomplete="off"/>
            <div id="acq-search-results" role="listbox" hidden></div>
          </div>
          <button type="button" class="rc-btn acq-nav-btn" id="acq-tour" aria-label="Play landmark tour">Tour</button>
          <button type="button" class="rc-btn acq-nav-btn" id="acq-prev" aria-label="Previous acquisition">←</button>
          <button type="button" class="rc-btn acq-nav-btn" id="acq-next" aria-label="Next acquisition">→</button>
          <div class="acq-zoom" role="group" aria-label="Zoom">
            <button type="button" id="acq-zoom-out" title="Zoom out">−</button>
            <div class="acq-zoom-lvl" id="acq-zoom-lvl">100%</div>
            <button type="button" id="acq-zoom-in" title="Zoom in">+</button>
            <button type="button" id="acq-zoom-fit" title="Fit timeline" style="border-left:1px solid var(--border);font-size:10px">FIT</button>
          </div>
          <div class="acq-filter-wrap">
            <button type="button" class="rc-btn" id="acq-filter-btn"
              aria-haspopup="true" aria-expanded="false">Filters: All</button>
            <div id="acq-filter-menu" role="menu" hidden></div>
          </div>
          <button type="button" class="rc-btn" id="acq-share" title="Copy direct link to Acquisitions Timeline">Copy Link</button>
          <button type="button" class="rc-btn" id="acq-close">Close</button>
        </div>
      </div>
      <div id="acq-focus" aria-live="polite" aria-hidden="true" hidden inert>
        <div id="acq-focus-inner">
          <div id="acq-focus-visual">
            <img id="acq-focus-logo" alt="" width="72" height="72"/>
            <div id="acq-focus-wordmark" hidden></div>
          </div>
          <div id="acq-focus-body">
            <h3 id="acq-focus-title"></h3>
            <div id="acq-focus-headline"></div>
            <div id="acq-focus-meta"></div>
            <div id="acq-focus-path" aria-hidden="true" hidden></div>
            <div id="acq-focus-lives" hidden></div>
            <div id="acq-focus-summary"></div>
            <button type="button" id="acq-focus-more" hidden aria-expanded="false">Read more</button>
            <a id="acq-focus-source" target="_blank" rel="noopener noreferrer" hidden></a>
          </div>
          <div id="acq-focus-actions">
            <button type="button" class="rc-btn" id="acq-focus-jump" hidden>View in portfolio →</button>
            <button type="button" class="rc-btn" id="acq-focus-clear">Clear selection</button>
          </div>
        </div>
      </div>
      <div id="acq-canvas-area">
        <div id="acq-canvas" tabindex="-1" role="region" aria-label="Acquisition timeline">
          <div id="acq-viewport-flow" aria-hidden="true"></div>
          <div id="acq-inner">
            <div id="acq-layer-eras" aria-hidden="true"></div>
            <div id="acq-spine-wrap" class="acq-layer" data-depth="0.04"><div id="acq-spine"></div></div>
          </div>
        </div>
        <div id="acq-bridge-intro" aria-hidden="true" hidden>
          <div class="acq-bi-stage">
            <div class="acq-bi-bars">
              <span class="acq-bi-bar" style="--bh:34px;--bo:16px;--bd:0ms"></span>
              <span class="acq-bi-bar" style="--bh:56px;--bo:16px;--bd:40ms"></span>
              <span class="acq-bi-bar acq-bi-tower" style="--bh:104px;--bo:0px;--bd:80ms"></span>
              <span class="acq-bi-bar" style="--bh:56px;--bo:16px;--bd:120ms"></span>
              <span class="acq-bi-bar" style="--bh:34px;--bo:16px;--bd:160ms"></span>
              <span class="acq-bi-bar" style="--bh:56px;--bo:16px;--bd:120ms"></span>
              <span class="acq-bi-bar acq-bi-tower" style="--bh:104px;--bo:0px;--bd:80ms"></span>
              <span class="acq-bi-bar" style="--bh:56px;--bo:16px;--bd:40ms"></span>
              <span class="acq-bi-bar" style="--bh:34px;--bo:16px;--bd:0ms"></span>
            </div>
            <div class="acq-bi-caption">1993 – 2026 · 258 ACQUISITIONS</div>
          </div>
        </div>
        <div id="acq-alt-view" tabindex="-1" role="region" aria-label="Acquisitions explorer" hidden></div>
        <div id="acq-minimap">
          <div id="acq-minimap-track" role="slider" tabindex="0"
            aria-label="Timeline viewport year" aria-valuemin="${ACQ.yearMin}"
            aria-valuemax="${ACQ.yearMax}" aria-valuenow="${ACQ.yearMin}">
            <div id="acq-minimap-dots"></div><div id="acq-minimap-viewport"></div>
            <div id="acq-minimap-scan" aria-hidden="true"></div>
          </div>
          <div id="acq-minimap-labels"><span>${ACQ.yearMin}</span><span>${ACQ.yearMax}</span></div>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    buildParticles($("#acq-particles"));
    buildFilterMenu();

    const canvas = $("#acq-canvas");

    $("#acq-view-tabs")?.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-acq-view]");
      if (!btn) return;
      setView(btn.dataset.acqView);
    });

    $("#acq-share")?.addEventListener("click", e =>
      window.__cpnDeepLink?.copy?.("acquisitions", getDeepLinkParams(), e.currentTarget));
    $("#acq-close")?.addEventListener("click", closeAcquisitionTimeline);
    $("#acq-focus-clear")?.addEventListener("click", () => clearAcquisitionFocus());
    $("#acq-focus-more")?.addEventListener("click", () => {
      ACQ.focusSummaryExpanded = !ACQ.focusSummaryExpanded;
      const summaryEl = $("#acq-focus-summary");
      const moreBtn = $("#acq-focus-more");
      summaryEl?.classList.toggle("expanded", ACQ.focusSummaryExpanded);
      if (moreBtn) {
        moreBtn.textContent = ACQ.focusSummaryExpanded ? "Show less" : "Read more";
        moreBtn.setAttribute("aria-expanded", String(ACQ.focusSummaryExpanded));
      }
    });
    $("#acq-zoom-in")?.addEventListener("click", () => {
      if (ACQ.view !== "timeline") setView("timeline");
      stopTour();
      const rect = canvas?.getBoundingClientRect();
      setAcqZoom(ACQ.zoom * 1.25, rect ? rect.left + rect.width / 2 : null);
    });
    $("#acq-zoom-out")?.addEventListener("click", () => {
      if (ACQ.view !== "timeline") setView("timeline");
      stopTour();
      const rect = canvas?.getBoundingClientRect();
      setAcqZoom(ACQ.zoom / 1.25, rect ? rect.left + rect.width / 2 : null);
    });
    $("#acq-zoom-fit")?.addEventListener("click", () => {
      if (ACQ.view !== "timeline") setView("timeline");
      fitAcqZoom();
    });
    $("#acq-tour")?.addEventListener("click", () => {
      if (ACQ.tourTimer) stopTour();
      else startTour();
    });
    $("#acq-prev")?.addEventListener("click", () => focusRelative(-1));
    $("#acq-next")?.addEventListener("click", () => focusRelative(1));
    $("#acq-search")?.addEventListener("input", renderSearchResults);
    $("#acq-search")?.addEventListener("keydown", event => {
      const options = [...$("#acq-search-results")?.querySelectorAll("[role='option']") || []];
      if (event.key === "ArrowDown" || event.key === "ArrowUp" ||
          event.key === "Home" || event.key === "End") {
        if (!options.length) return;
        event.preventDefault();
        const nextIndex = event.key === "ArrowDown"
          ? ACQ.searchActiveIndex + 1
          : event.key === "ArrowUp"
            ? (ACQ.searchActiveIndex < 0 ? options.length - 1 : ACQ.searchActiveIndex - 1)
            : event.key === "Home" ? 0 : options.length - 1;
        setActiveSearchOption(nextIndex);
      } else if (event.key === "Enter") {
        const activeOption = options[ACQ.searchActiveIndex] || options[0];
        const selected = (window.CPN_ACQUISITIONS?.acquisitions || [])
          .find(acq => acq.id === activeOption?.dataset.id);
        if (!selected) return;
        event.preventDefault();
        selectSearchResult(selected);
      } else if (event.key === "Escape" && ACQ.searchQuery) {
        event.preventDefault();
        event.stopPropagation();
        clearSearchResults();
      }
    });
    $("#acq-filter-btn")?.addEventListener("click", event => {
      const button = event.currentTarget;
      const menu = $("#acq-filter-menu");
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open));
      if (menu) menu.hidden = !open;
      if (open) {
        const selected = menu?.querySelector('[aria-checked="true"]');
        setMenuRovingItem(selected);
        focusVisible(selected);
      }
    });
    $("#acq-filter-menu")?.addEventListener("keydown", event => {
      const items = [...event.currentTarget.querySelectorAll("[role='menuitemradio']")];
      const current = items.indexOf(document.activeElement);
      let target = null;
      if (event.key === "ArrowDown") target = items[(current + 1 + items.length) % items.length];
      else if (event.key === "ArrowUp") target = items[(current - 1 + items.length) % items.length];
      else if (event.key === "Home") target = items[0];
      else if (event.key === "End") target = items.at(-1);
      else if (event.key === "Tab") {
        event.preventDefault();
        event.stopPropagation();
        closeFilterMenu();
        focusVisible(event.shiftKey ? $("#acq-filter-btn") : $("#acq-close"));
        return;
      }
      else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeFilterMenu({ restoreFocus: true });
        return;
      }
      if (target) {
        event.preventDefault();
        setMenuRovingItem(target);
        focusVisible(target);
      }
    });
    document.addEventListener("click", event => {
      if (event.target.closest(".acq-filter-wrap")) return;
      closeFilterMenu();
    });
    document.addEventListener("keydown", event => {
      if (!$("#acq-wrap")?.classList.contains("show")) return;
      if (event.key === "Escape") {
        if (ACQ.searchQuery) {
          clearSearchResults();
        } else if (!$("#acq-filter-menu")?.hidden) {
          closeFilterMenu({ restoreFocus: true });
        } else if (ACQ.expandedYear != null) {
          ACQ.expandedYear = null;
          renderCards($("#acq-inner"));
        } else if (ACQ.focusedId) {
          clearAcquisitionFocus();
        } else {
          closeAcquisitionTimeline();
        }
        event.preventDefault();
        return;
      }
      if (event.target.matches("input, textarea, [contenteditable='true']")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        focusRelative(event.key === "ArrowLeft" ? -1 : 1);
      }
    });

    canvas?.addEventListener("scroll", onScroll, { passive: true });
    canvas?.addEventListener("pointerdown", finishBridgeIntro, { passive: true });
    $("#acq-search")?.addEventListener("input", finishBridgeIntro);
    bindCanvasNavigation(canvas);

    const minimapTrack = $("#acq-minimap-track");
    let minimapScrubbing = false;
    function scrubMinimap(clientX, { flash = false } = {}) {
      if (!minimapTrack || !canvas) return;
      const rect = minimapTrack.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const maxScroll = Math.max(0, canvas.scrollWidth - canvas.clientWidth);
      canvas.scrollLeft = Math.max(0, Math.min(maxScroll, pct * innerWidth() - canvas.clientWidth / 2));
      if (flash) flashMinimapScanAt(pct);
      else showMinimapScan(clientX);
      onScroll();
    }
    minimapTrack?.addEventListener("pointerdown", ev => {
      stopTour();
      minimapScrubbing = true;
      try { minimapTrack.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
      scrubMinimap(ev.clientX);
    });
    minimapTrack?.addEventListener("pointermove", ev => {
      if (minimapScrubbing || ev.buttons) scrubMinimap(ev.clientX);
    });
    const endScrub = ev => {
      if (minimapScrubbing) {
        minimapScrubbing = false;
        try {
          if (minimapTrack?.hasPointerCapture(ev.pointerId)) minimapTrack.releasePointerCapture(ev.pointerId);
        } catch (_) { /* ignore */ }
      }
      hideMinimapScan();
    };
    minimapTrack?.addEventListener("pointerup", endScrub);
    minimapTrack?.addEventListener("pointercancel", endScrub);
    minimapTrack?.addEventListener("pointerleave", ev => {
      if (!minimapScrubbing) hideMinimapScan();
    });
    minimapTrack?.addEventListener("click", ev => {
      scrubMinimap(ev.clientX, { flash: true });
    });
    minimapTrack?.addEventListener("keydown", event => {
      const maxScroll = Math.max(0, canvas.scrollWidth - canvas.clientWidth);
      const yearStep = ACQ.pxPerYear * ACQ.zoom;
      let left = null;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        left = canvas.scrollLeft - yearStep;
      } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        left = canvas.scrollLeft + yearStep;
      } else if (event.key === "Home") {
        left = 0;
      } else if (event.key === "End") {
        left = maxScroll;
      }
      if (left == null) return;
      event.preventDefault();
      event.stopPropagation();
      canvas.scrollLeft = Math.max(0, Math.min(maxScroll, left));
      const innerW = innerWidth();
      flashMinimapScanAt((canvas.scrollLeft + canvas.clientWidth / 2) / innerW);
      onScroll();
    });

    const tBtn = document.createElement("button");
    tBtn.type = "button";
    tBtn.className = "tools-btn";
    tBtn.id = "tools-acquisitions";
    tBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12l4-4 3 2.5 5-6"/></svg><span>Acquisitions Timeline</span>`;
    tBtn.title = "Acquisitions Timeline — interactive acquisition history (M)";
    tBtn.addEventListener("click", () => {
      if ($("#acq-wrap")?.classList.contains("show")) closeAcquisitionTimeline();
      else openAcquisitionTimeline();
    });
    const tools = $("#tools");
    if (tools?.firstChild) tools.insertBefore(tBtn, tools.firstChild);
    else tools?.appendChild(tBtn);

    updateZoomUi();
    renderAcquisitionTimeline();
  }

  function openAcquisitionTimeline(opts = {}) {
    const active = document.activeElement;
    ACQ.opener = isVisible(active) ? active : null;
    $("#acq-wrap")?.classList.add("show");
    document.body.classList.add("acq-open");
    $("#tools-acquisitions")?.classList.add("active");
    window.__cpnV2?.phases?.closeTimelineView?.();

    const targetFilter = opts?.filter || "all";
    if (targetFilter !== ACQ.filter) {
      setFilter(targetFilter, filterLabelFor(targetFilter), { render: false, restoreFocus: false, sync: false });
    }
    const targetView = ["timeline", "pillars", "deals"].includes(opts?.view) ? opts.view : "timeline";
    setView(targetView, { sync: false });

    if (targetView === "timeline") {
      renderAcquisitionTimeline();
      fitAcqZoom();
    }
    startParallax();

    if (opts?.deal) {
      const exists = window.CPN_ACQUISITIONS?.acquisitions?.some(a => a.id === opts.deal);
      if (exists) {
        if (targetView === "timeline" && ACQ.zoom < 1.05) {
          ACQ.zoom = 1.05;
          updateZoomUi();
          renderAcquisitionTimeline();
        }
        focusAcquisition(opts.deal);
      }
    } else if (opts?.year && targetView === "timeline") {
      const yr = Number(opts.year);
      if (Number.isFinite(yr) && yr >= ACQ.yearMin && yr <= ACQ.yearMax) {
        ACQ.anchorYear = yr;
        ACQ.zoom = 1.05;
        updateZoomUi();
        renderAcquisitionTimeline();
        const canvas = $("#acq-canvas");
        if (canvas) {
          canvas.scrollLeft = Math.max(0, yearX(yr, 6) - canvas.clientWidth / 2);
          onScroll();
        }
      }
    }

    const shouldPlayIntro = targetView === "timeline" && !opts?.deal && !opts?.year;
    if (shouldPlayIntro) {
      playBridgeIntro();
    }

    syncDeepLink();
    if (!opts?.deal) {
      $("#acq-search")?.focus({ preventScroll: true });
    }
  }

  function closeAcquisitionTimeline() {
    const opener = ACQ.opener;
    finishBridgeIntro();
    stopTour();
    $("#acq-wrap")?.classList.remove("show");
    stopParallax();
    document.body.classList.remove("acq-open");
    $("#tools-acquisitions")?.classList.remove("active");
    ACQ.focusedId = null;
    ACQ.expandedYear = null;
    clearSearchResults();
    const focusPanel = $("#acq-focus");
    if (focusPanel) {
      focusPanel.classList.remove("show");
      focusPanel.hidden = true;
      focusPanel.inert = true;
      focusPanel.setAttribute("aria-hidden", "true");
    }
    ACQ.opener = null;
    syncDeepLink();
    focusVisible(opener);
  }

  window.CPN_AcquisitionTimeline = {
    build: buildAcquisitionTimelineView,
    open: openAcquisitionTimeline,
    close: closeAcquisitionTimeline,
    render: renderAcquisitionTimeline,
    setZoom: setAcqZoom,
    setView,
    setFilter,
    focusAcquisition,
    getDeepLinkParams,
    getSemanticLevel,
    classifyPillar,
    layoutOverviewByYear,
    layoutExploreCards,
    searchAcquisitions,
    focusRelative,
    formatAnnouncedDate,
    testState,
  };
})();
