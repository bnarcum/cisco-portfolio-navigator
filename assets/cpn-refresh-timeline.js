/**
 * Refresh Timeline — EOS/EOL lifecycle HUD (matches acquisitions signal map).
 * Call CPN_RefreshTimeline.init(ctx) from boot, then build().
 */
(function () {
  "use strict";

  const TL = {
    zoom: 1.0,
    minZoom: 0.2,
    maxZoom: 6,
    statusFilter: "all",
    searchQuery: "",
    mainCat: null,
    yearSpan: 0,
    startY: 0,
    endY: 0,
    hoverId: null,
  };

  const MAIN_CAT_ORDER = ["networking", "security", "collaboration", "computing", "observability"];
  const MAIN_CAT_LABELS = {
    networking: "Networking",
    security: "Security",
    collaboration: "Collaboration",
    computing: "Computing",
    observability: "Observability",
  };

  const TL_BASE_PX_PER_YEAR = 90;
  const TL_LABEL_W = 222;
  const TL_GAP = 14;
  const TL_PAD_R = 22;

  const DECADE_COLORS = ["#02c8ff", "#6b8cff", "#a86bff", "#ff9000", "#2dce5c", "#ef4444"];

  let CTX = null;
  const $ = (s, r = document) => r.querySelector(s);

  function escapeHtml(s) {
    if (CTX?.escapeHtml) return CTX.escapeHtml(s);
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
  }

  function getProducts() {
    return CTX?.getProducts?.() || [];
  }

  function getStack() {
    return CTX?.getStack?.() || new Set();
  }

  function catColor(cat) {
    return CTX?.catColor?.(cat) || "#02C8FF";
  }

  function nodeById(id) {
    return CTX?.nodeById?.[id] || null;
  }

  function productVisibleInTimeline(p) {
    if (CTX?.productVisibleInTimeline) return CTX.productVisibleInTimeline(p);
    return Boolean(p);
  }

  function showProductDetail(id, opts = {}) {
    window.__cpnOutcomeCard?.hide?.();
    if (typeof CTX?.showProductDetail === "function") CTX.showProductDetail(id, opts);
    else if (typeof window.showProductDetail === "function") window.showProductDetail(id, opts);
  }

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  }

  const MONTH_MAP = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
    january: 0, february: 1, march: 2, april: 3, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  };

  function parseFuzzyDate(s) {
    if (!s || typeof s !== "string") return null;
    const t = s.trim();
    if (!t || /^TBD\b/i.test(t)) return null;
    let m;
    if ((m = t.match(/^~\s*(\d{4})$/))) return new Date(+m[1], 5, 30);
    if ((m = t.match(/^~\s*(\d{4})\s*-\s*(\d{4})$/)))
      return new Date(Math.round((+m[1] + +m[2]) / 2), 5, 30);
    if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)))
      return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = t.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/))) {
      const mon = MONTH_MAP[m[1].toLowerCase()];
      if (mon != null) return new Date(+m[3], mon, +m[2]);
    }
    if ((m = t.match(/^([A-Za-z]+)\s+(\d{4})$/))) {
      const mon = MONTH_MAP[m[1].toLowerCase()];
      if (mon != null) return new Date(+m[2], mon, 1);
    }
    if ((m = t.match(/^(\d{4})$/))) return new Date(+m[1], 0, 1);
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function formatMilestoneDate(s) {
    const d = parseFuzzyDate(s);
    if (!d) return s || "TBD";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (/^\d{4}$/.test(String(s).trim())) return String(d.getFullYear());
    return `${d.getFullYear()} - ${months[d.getMonth()]}`;
  }

  function packIntoLanes(blocks) {
    const safe = blocks.filter(b => Number.isFinite(b.left) && Number.isFinite(b.right));
    const sorted = [...safe].sort((a, b) => a.left - b.left);
    const lanes = [];
    sorted.forEach(b => {
      let lane = -1;
      for (let i = 0; i < lanes.length; i++) {
        if (lanes[i] <= b.left + 0.05) { lane = i; break; }
      }
      if (lane === -1) { lane = lanes.length; lanes.push(0); }
      lanes[lane] = b.right;
      b.lane = lane;
    });
    return lanes.length;
  }

  function fitTimelineZoom() {
    const canvas = $("#tl-canvas");
    if (!canvas || TL.yearSpan <= 0) return 1;
    const trackPx = canvas.clientWidth - TL_LABEL_W - TL_GAP - TL_PAD_R;
    if (trackPx <= 0) return 1;
    return Math.max(0.05, trackPx / (TL.yearSpan * TL_BASE_PX_PER_YEAR));
  }

  function innerWidthPx() {
    const dataW = TL.yearSpan * TL_BASE_PX_PER_YEAR * TL.zoom;
    return TL_LABEL_W + TL_GAP + dataW + TL_PAD_R;
  }

  function productMatchesMainCat(p) {
    if (!TL.mainCat) return true;
    return nodeById(p.family)?.category === TL.mainCat;
  }

  function updateTimelineMainCatBtn() {
    const btn = $("#tl-cat-btn");
    if (!btn) return;
    const label = TL.mainCat ? (MAIN_CAT_LABELS[TL.mainCat] || TL.mainCat) : "All portfolios";
    btn.textContent = `${label} ▾`;
    btn.setAttribute("aria-label", `Filter by portfolio: ${label}`);
  }

  function updateStatsTicker(totalShown, famCount, eolCount, eosCount) {
    const el = $("#tl-stats-ticker");
    if (!el) return;
    el.innerHTML =
      `Showing <strong>${totalShown}</strong> product${totalShown !== 1 ? "s" : ""}` +
      ` across <strong>${famCount}</strong> famil${famCount !== 1 ? "ies" : "y"}` +
      ` · <span class="tl-stat-eol"><strong>${eolCount}</strong> EOL</span>` +
      ` · <span class="tl-stat-eos"><strong>${eosCount}</strong> EOS</span>`;
  }

  function renderDecadeBands(startY, endY, startMs, totalMs, dataW) {
    const layer = $("#tl-layer-decades");
    if (!layer) return;
    layer.innerHTML = "";
    layer.style.width = `${dataW}px`;
    layer.style.left = `${TL_LABEL_W + TL_GAP}px`;
    const firstDecade = Math.floor(startY / 10) * 10;
    let colorIdx = 0;
    for (let d = firstDecade; d <= endY; d += 10) {
      const leftPct = ((new Date(d, 0, 1).getTime() - startMs) / totalMs) * 100;
      const rightPct = ((new Date(Math.min(endY, d + 10), 0, 1).getTime() - startMs) / totalMs) * 100;
      if (rightPct <= 0 || leftPct >= 100) continue;
      const band = document.createElement("div");
      band.className = "tl-decade-band";
      band.style.left = `${Math.max(0, leftPct)}%`;
      band.style.width = `${Math.min(100, rightPct) - Math.max(0, leftPct)}%`;
      band.style.setProperty("--tl-decade-color", DECADE_COLORS[colorIdx % DECADE_COLORS.length]);
      const lbl = document.createElement("div");
      lbl.className = "tl-decade-lbl";
      lbl.textContent = `${d}s`;
      lbl.style.left = "8px";
      lbl.style.maxWidth = "calc(100% - 16px)";
      lbl.title = `${d}–${Math.min(d + 9, endY)}`;
      band.appendChild(lbl);
      layer.appendChild(band);
      colorIdx += 1;
    }
  }

  function renderMinimap(products, startMs, totalMs) {
    const track = $("#tl-minimap-track");
    const dots = $("#tl-minimap-dots");
    const vp = $("#tl-minimap-viewport");
    const labels = $("#tl-minimap-labels");
    if (!track || !dots) return;

    track.setAttribute("aria-valuemin", String(TL.startY));
    track.setAttribute("aria-valuemax", String(TL.endY));

    if (labels) {
      labels.innerHTML =
        `<span>${TL.startY}</span><span>${TL.endY}</span>`;
    }

    dots.innerHTML = "";
    const w = track.clientWidth || 400;
    products.forEach(p => {
      let anchor = parseFuzzyDate(p.eolDate) || parseFuzzyDate(p.eosDate);
      if (!anchor && p.status === "current") anchor = new Date();
      if (!anchor) return;
      const pct = Math.max(0, Math.min(1, (anchor.getTime() - startMs) / totalMs));
      const dot = document.createElement("div");
      dot.className = `tl-mini-dot ${p.status === "current" ? "cur" : p.status}`;
      dot.style.left = `${pct * 100}%`;
      dots.appendChild(dot);
    });

    const canvas = $("#tl-canvas");
    if (!canvas || !vp) return;
    const innerW = innerWidthPx();
    const ratio = w / Math.max(1, innerW);
    vp.style.width = `${Math.max(24, canvas.clientWidth * ratio)}px`;
    vp.style.left = `${canvas.scrollLeft * ratio}px`;

    const center = canvas.scrollLeft + canvas.clientWidth / 2;
    const trackOffset = TL_LABEL_W + TL_GAP;
    const dataW = TL.yearSpan * TL_BASE_PX_PER_YEAR * TL.zoom;
    const xWithin = center - trackOffset;
    const ratioYear = dataW > 0 ? xWithin / dataW : 0;
    const currentYear = Math.round(TL.startY + ratioYear * TL.yearSpan);
    track.setAttribute(
      "aria-valuenow",
      String(Math.max(TL.startY, Math.min(TL.endY, currentYear)))
    );
  }

  function showMinimapScan(clientX) {
    const track = $("#tl-minimap-track");
    const scan = $("#tl-minimap-scan");
    if (!track || !scan || prefersReducedMotion()) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    scan.style.left = `${pct * 100}%`;
    scan.classList.add("show");
  }

  function hideMinimapScan() {
    $("#tl-minimap-scan")?.classList.remove("show");
  }

  function scrubMinimap(clientX) {
    const track = $("#tl-minimap-track");
    const canvas = $("#tl-canvas");
    if (!track || !canvas) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const innerW = innerWidthPx();
    const maxScroll = Math.max(0, innerW - canvas.clientWidth);
    canvas.scrollLeft = pct * maxScroll;
    renderMinimapFromScroll();
    showMinimapScan(clientX);
  }

  function renderMinimapFromScroll() {
    const vp = $("#tl-minimap-viewport");
    const track = $("#tl-minimap-track");
    const canvas = $("#tl-canvas");
    if (!vp || !track || !canvas) return;
    const w = track.clientWidth || 400;
    const innerW = innerWidthPx();
    const ratio = w / Math.max(1, innerW);
    vp.style.width = `${Math.max(24, canvas.clientWidth * ratio)}px`;
    vp.style.left = `${canvas.scrollLeft * ratio}px`;
  }

  function isUpcoming24m(p, now) {
    if (p.status === "current") return false;
    const horizon = new Date(now.getFullYear() + 2, now.getMonth(), now.getDate()).getTime();
    const minMs = now.getTime() - 180 * 86400e3; // recently passed or within next 24m
    for (const s of [p.eosDate, p.eolDate]) {
      const d = parseFuzzyDate(s);
      if (d && d.getTime() >= minMs && d.getTime() <= horizon) return true;
    }
    return false;
  }

  function successorName(p) {
    if (!p?.successor) return "";
    const prod = getProducts().find(x => x.id === p.successor);
    return prod?.name || nodeById(p.successor)?.name || p.successor;
  }

  function jumpToToday() {
    const canvas = $("#tl-canvas");
    if (!canvas || TL.yearSpan <= 0) return;
    const now = new Date();
    const startMs = new Date(TL.startY, 0, 1).getTime();
    const totalMs = Math.max(1, (TL.endY - TL.startY) * 365.25 * 86400e3);
    const pct = Math.max(0, Math.min(1, (now.getTime() - startMs) / totalMs));
    const dataW = TL.yearSpan * TL_BASE_PX_PER_YEAR * TL.zoom;
    const targetX = TL_LABEL_W + TL_GAP + pct * dataW - canvas.clientWidth * 0.5;
    canvas.scrollTo({ left: Math.max(0, targetX), behavior: prefersReducedMotion() ? "auto" : "smooth" });
    renderMinimapFromScroll();
  }

  function setReadout(product) {
    const readout = $("#tl-readout");
    if (!readout) return;
    if (!product) {
      readout.hidden = true;
      TL.hoverId = null;
      $("#tl-inner")?.querySelectorAll(".tl-block-active").forEach(el => el.classList.remove("tl-block-active"));
      return;
    }
    TL.hoverId = product.id;
    readout.hidden = false;
    const statusEl = $("#tl-readout-status");
    const nameEl = $("#tl-readout-name");
    const metaEl = $("#tl-readout-meta");
    const succEl = $("#tl-readout-succ");
    const openBtn = $("#tl-readout-open");
    const fam = nodeById(product.family);
    if (statusEl) {
      statusEl.className = product.status === "current" ? "cur" : product.status;
      statusEl.textContent = product.status === "current" ? "Current"
        : product.status === "eos" ? "End of Sale" : "End of Life";
    }
    if (nameEl) nameEl.textContent = product.name;
    if (metaEl) {
      const parts = [fam?.name || product.family];
      if (product.eosDate) parts.push(`EOS ${formatMilestoneDate(product.eosDate)}`);
      if (product.eolDate) parts.push(`EOL ${formatMilestoneDate(product.eolDate)}`);
      metaEl.textContent = parts.join(" · ");
    }
    if (succEl) {
      const sName = successorName(product);
      if (sName) {
        succEl.textContent = `→ ${sName}`;
        succEl.hidden = false;
      } else {
        succEl.hidden = true;
      }
    }
    if (openBtn) openBtn.dataset.id = product.id;
    const inner = $("#tl-inner");
    inner?.querySelectorAll(".tl-block-active").forEach(el => el.classList.remove("tl-block-active"));
    inner?.querySelector(`.tl-block[data-id="${CSS.escape(product.id)}"]`)?.classList.add("tl-block-active");
  }

  function updateKpiCounts(baseProducts, now) {
    const counts = {
      all: baseProducts.length,
      current: 0,
      eos: 0,
      eol: 0,
      next24: 0
    };
    baseProducts.forEach(p => {
      if (p.status === "current") counts.current++;
      else if (p.status === "eos") counts.eos++;
      else if (p.status === "eol") counts.eol++;
      if (isUpcoming24m(p, now)) counts.next24++;
    });
    document.querySelectorAll("#tl-filterbar .tl-kpi-btn").forEach(btn => {
      const key = btn.dataset.status || "all";
      btn.classList.toggle("active", TL.statusFilter === key);
      const cntEl = btn.querySelector(".tl-kpi-cnt");
      if (cntEl && counts[key] != null) cntEl.textContent = String(counts[key]);
    });
  }

  function renderTimeline() {
    const inner = $("#tl-inner");
    if (!inner) return;
    const now = new Date();
    const q = (TL.searchQuery || "").trim().toLowerCase();

    const baseProducts = getProducts().filter(p => {
      if (!productMatchesMainCat(p)) return false;
      if (!productVisibleInTimeline(p)) return false;
      if (q) {
        const famName = (nodeById(p.family)?.name || "").toLowerCase();
        const succ = successorName(p).toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !famName.includes(q) && !succ.includes(q) && !(p.id || "").toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

    updateKpiCounts(baseProducts, now);

    const visibleProducts = baseProducts.filter(p => {
      if (TL.statusFilter === "all") return true;
      if (TL.statusFilter === "next24") return isUpcoming24m(p, now);
      return p.status === TL.statusFilter;
    });

    let startY = now.getFullYear() - 5;
    let endY = now.getFullYear() + 6;
    visibleProducts.forEach(p => {
      for (const s of [p.eosDate, p.eolDate]) {
        const d = parseFuzzyDate(s);
        if (!d) continue;
        const y = d.getFullYear();
        if (y < startY) startY = y;
        if (y + 1 > endY) endY = y + 1;
      }
    });

    TL.startY = startY;
    TL.endY = endY;
    TL.yearSpan = endY - startY;
    const fitZ = fitTimelineZoom();
    TL.minZoom = Math.min(1, fitZ);
    if (TL.zoom < TL.minZoom) TL.zoom = TL.minZoom;

    const dataW = TL.yearSpan * TL_BASE_PX_PER_YEAR * TL.zoom;
    const innerW = TL_LABEL_W + TL_GAP + dataW + TL_PAD_R;
    inner.style.width = innerW + "px";

    const zoomOutBtn = $("#tl-zoom-out");
    if (zoomOutBtn) zoomOutBtn.disabled = TL.zoom <= TL.minZoom + 0.001;
    $("#tl-zoom-lvl").textContent = Math.round(TL.zoom * 100) + "%";
    $("#tl-zoom-in").disabled = TL.zoom >= TL.maxZoom - 0.001;

    const totalMs = (endY - startY) * 365.25 * 86400e3;
    const startMs = new Date(startY, 0, 1).getTime();
    const xFromDate = (s) => {
      const d = parseFuzzyDate(s);
      if (!d) return null;
      return Math.max(0, Math.min(100, ((d.getTime() - startMs) / totalMs) * 100));
    };

    const fams = {};
    visibleProducts.forEach(p => {
      (fams[p.family] = fams[p.family] || []).push(p);
    });

    const yearStep = TL.zoom < 1 ? 2
      : TL.zoom < 2.5 ? 1
        : TL.zoom < 4 ? 0.5
          : 0.25;
    const ticks = [];
    for (let y = startY; y <= endY; y += yearStep) {
      const pct = ((new Date(y, 0, 1).getTime() - startMs) / totalMs) * 100;
      const isMajor = Math.abs(y - Math.round(y)) < 0.01;
      ticks.push({ y, pct, label: isMajor ? String(Math.round(y)) : "", major: isMajor });
    }
    const todayPct = ((now.getTime() - startMs) / totalMs) * 100;

    const axisHtml = `<div class="tl-axis">
      <div class="tl-axis-lbl"></div>
      <div class="tl-axis-track">
        ${ticks.map(t => `<div class="tl-axis-tick ${t.major ? "major" : ""}" style="left:${t.pct}%">${t.label}</div>`).join("")}
        <div class="tl-axis-today" style="left:${todayPct}%"></div>
      </div>
    </div>`;

    const rowHtml = Object.entries(fams)
      .sort((a, b) => (nodeById(a[0])?.name || "").localeCompare(nodeById(b[0])?.name || ""))
      .map(([famId, prods]) => {
        const n = nodeById(famId);
        if (!n) return "";
        const blocks = prods.map(p => {
          let left = null;
          let right = null;
          let unknownLeft = false;
          let unknownRight = false;
          if (p.status === "current") {
            left = xFromDate(new Date(now.getFullYear() - 2, 0, 1).toISOString());
            right = 100;
          } else {
            const eosX = xFromDate(p.eosDate);
            const eolX = xFromDate(p.eolDate);
            if (eosX != null && eolX != null) {
              left = eosX;
              right = eolX;
            } else if (eosX != null) {
              left = eosX;
              right = Math.min(100, eosX + 12);
              unknownRight = true;
            } else if (eolX != null) {
              right = eolX;
              left = Math.max(0, eolX - 12);
              unknownLeft = true;
            } else {
              left = Math.max(0, todayPct - 4);
              right = Math.min(100, todayPct + 4);
              unknownLeft = unknownRight = true;
            }
          }
          if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
          return {
            p, left, right: Math.max(right, left + 1.2),
            unknownLeft, unknownRight,
          };
        }).filter(Boolean);

        const laneCount = packIntoLanes(blocks);
        const laneH = 18;
        const laneGap = 2;
        const trackH = laneCount * laneH + (laneCount - 1) * laneGap + 4;
        const trackPx = dataW;

        const blocksHtml = blocks.map(b => {
          const widthPct = b.right - b.left;
          const widthPx = widthPct / 100 * trackPx;
          const narrow = widthPx < 28;
          const top = b.lane * (laneH + laneGap);
          const label = narrow ? "" : escapeHtml(b.p.name);
          const unkCls = (b.unknownLeft && b.unknownRight) ? " unknown-both"
            : b.unknownLeft ? " unknown-left"
              : b.unknownRight ? " unknown-right"
                : "";
          const statusCls = b.p.status === "current" ? "cur" : b.p.status;
          const succ = successorName(b.p);
          const tip = `${b.p.name} — ${b.p.status.toUpperCase()}` +
            `${b.p.eosDate ? " · EOS " + b.p.eosDate : ""}` +
            `${b.p.eolDate ? " · EOL " + b.p.eolDate : ""}` +
            `${succ ? " · → " + succ : ""}`;
          return `<div class="tl-block ${statusCls}${narrow ? " narrow" : ""}${unkCls}${TL.hoverId === b.p.id ? " tl-block-active" : ""}"
            data-id="${escapeHtml(b.p.id)}"
            tabindex="0"
            role="button"
            style="left:${b.left}%;width:${widthPct}%;top:${top}px;height:${laneH}px"
            title="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}">${label}</div>`;
        }).join("");

        const todayX = ((now.getTime() - startMs) / totalMs) * 100;
        return `<div class="tl-row">
          <div class="tl-row-lbl">
            <span class="ld" style="background:${catColor(n.category)}"></span>
            <span class="nm" title="${escapeHtml(n.name)}">${escapeHtml(n.name)}</span>
          </div>
          <div class="tl-row-track" style="height:${trackH}px">
            <div class="tl-today" style="left:${todayX}%"></div>
            ${blocksHtml}
          </div>
        </div>`;
      }).join("");

    const totalShown = Object.values(fams).reduce((a, b) => a + b.length, 0);
    const eolCount = Object.values(fams).flat().filter(p => p.status === "eol").length;
    const eosCount = Object.values(fams).flat().filter(p => p.status === "eos").length;
    updateStatsTicker(totalShown, Object.keys(fams).length, eolCount, eosCount);

    const legendHtml = `<div id="tl-legend">
      <span class="tl-legend-swatch"><span style="background:rgba(45,206,92,.65)"></span>Current</span>
      <span class="tl-legend-swatch"><span style="background:rgba(245,158,11,.7)"></span>End of Sale</span>
      <span class="tl-legend-swatch"><span style="background:rgba(239,68,68,.78)"></span>End of Life</span>
      <span class="tl-legend-swatch"><span style="width:3px;background:#02C8FF"></span>Today</span>
      <span class="tl-legend-hint">Zoom: <code>+</code> / <code>−</code> / <code>0</code> reset · <code>FIT</code> fit-to-data · <code>⌘/Ctrl+scroll</code></span>
    </div>`;

    const emptyHtml = !totalShown
      ? `<div class="tl-empty-state">No products match this filter. Try clearing search or switching back to <strong>All</strong>.</div>`
      : "";

    inner.innerHTML =
      `<div id="tl-layer-decades" aria-hidden="true"></div>` +
      axisHtml + (rowHtml || emptyHtml) + legendHtml;

    renderDecadeBands(startY, endY, startMs, totalMs, dataW);
    renderMinimap(visibleProducts, startMs, totalMs);

    if (TL.hoverId) {
      const hovered = visibleProducts.find(p => p.id === TL.hoverId);
      if (hovered) setReadout(hovered);
      else setReadout(null);
    }
  }

  function setTimelineZoom(z) {
    TL.zoom = Math.max(TL.minZoom, Math.min(TL.maxZoom, z));
    renderTimeline();
  }

  function openTimelineView(opts = {}) {
    window.CPN_AcquisitionTimeline?.close?.();
    if (opts && typeof opts.search === "string") {
      TL.searchQuery = opts.search.trim();
      TL.statusFilter = opts.status || "all";
      TL.catFilter = "";
      const sEl = $("#tl-search");
      const sClr = $("#tl-search-clr");
      if (sEl) sEl.value = TL.searchQuery;
      if (sClr) sClr.hidden = !TL.searchQuery;
      const catBtn = $("#tl-cat-btn");
      if (catBtn) {
        catBtn.textContent = "All portfolios ▾";
        catBtn.setAttribute("aria-label", "Filter by portfolio: All portfolios");
      }
      $("#tl-filterbar")?.querySelectorAll(".tl-kpi-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.status === TL.statusFilter);
      });
    }
    $("#tl-wrap")?.classList.add("show");
    document.body.classList.add("tl-open");
    $("#tools-timeline")?.classList.add("active");
    setTimelineZoom(TL.zoom);
    requestAnimationFrame(() => {
      jumpToToday();
      renderMinimapFromScroll();
    });
  }

  function closeTimelineView() {
    $("#tl-cat-drop")?.classList.remove("show");
    $("#tl-cat-btn")?.setAttribute("aria-expanded", "false");
    window.closePanel?.();
    $("#tl-wrap")?.classList.remove("show");
    document.body.classList.remove("tl-open");
    $("#tools-timeline")?.classList.remove("active");
    setReadout(null);
  }

  function registerPhases() {
    const phases = window.__cpnV2?.phases;
    if (!phases) return;
    phases.renderTimeline = renderTimeline;
    phases.openTimelineView = openTimelineView;
    phases.closeTimelineView = closeTimelineView;
    phases.setTimelineZoom = setTimelineZoom;
  }

  function buildTimelineView() {
    if ($("#tl-wrap")) return;

    const tl = document.createElement("div");
    tl.id = "tl-wrap";
    tl.innerHTML = `
      <div id="tl-ambient" aria-hidden="true"></div>
      <div id="tl-head">
        <div class="tl-heading">
          <div class="tl-title">Refresh Timeline <span class="tl-title-pill">Lifecycle Radar</span></div>
          <div class="tl-sub">Track Current, EOS, and EOL milestones &amp; upgrade successors across all Cisco families.</div>
          <div id="tl-stats-ticker" class="tl-stats-ticker" aria-live="polite"></div>
        </div>
        <div class="tl-head-controls">
          <div class="tl-zoom" role="group" aria-label="Zoom">
            <button type="button" id="tl-zoom-out" title="Zoom out (−)">−</button>
            <div class="tl-zoom-lvl" id="tl-zoom-lvl">100%</div>
            <button type="button" id="tl-zoom-in" title="Zoom in (+)">+</button>
            <button type="button" id="tl-zoom-fit" title="Fit data span to viewport" style="border-left:1px solid var(--border);font-size:10px;letter-spacing:.04em">FIT</button>
          </div>
          <button type="button" class="rc-btn" id="tl-jump-today" title="Center timeline on Today">Today</button>
          <div class="tl-cat-wrap">
            <button type="button" class="tbs tl-cat-btn" id="tl-cat-btn" title="Filter by main portfolio" aria-haspopup="true" aria-expanded="false" aria-label="Filter by portfolio: All portfolios">All portfolios ▾</button>
            <div id="tl-cat-drop" class="tl-cat-drop" role="menu" aria-label="Main portfolio filter">
              <button type="button" class="tl-cat-opt" role="menuitemradio" data-cat="" aria-checked="true">All portfolios</button>
              ${MAIN_CAT_ORDER.map(cat => `<button type="button" class="tl-cat-opt" role="menuitemradio" data-cat="${cat}" aria-checked="false">
                <span class="ld" style="background:${catColor(cat)}"></span>${MAIN_CAT_LABELS[cat]}</button>`).join("")}
            </div>
          </div>
          <button type="button" class="rc-btn" id="tl-share" title="Copy direct link to Refresh Timeline">Copy Link</button>
          <button type="button" class="rc-btn" id="tl-close">Close</button>
        </div>
      </div>
      <div id="tl-filterbar">
        <div class="tl-kpi-pills" role="group" aria-label="Lifecycle status filter">
          <button type="button" class="tl-kpi-btn active" data-status="all">All <span class="tl-kpi-cnt">0</span></button>
          <button type="button" class="tl-kpi-btn" data-status="current"><span class="tl-kpi-dot" style="background:#2dce5c"></span>Current <span class="tl-kpi-cnt">0</span></button>
          <button type="button" class="tl-kpi-btn" data-status="eos"><span class="tl-kpi-dot" style="background:#fca601"></span>End of Sale <span class="tl-kpi-cnt">0</span></button>
          <button type="button" class="tl-kpi-btn" data-status="eol"><span class="tl-kpi-dot" style="background:#ef4444"></span>End of Life <span class="tl-kpi-cnt">0</span></button>
          <button type="button" class="tl-kpi-btn" data-status="next24"><span class="tl-kpi-dot" style="background:#fd017f"></span>Refresh Next 24m <span class="tl-kpi-cnt">0</span></button>
        </div>
        <div class="tl-search-wrap">
          <input type="search" id="tl-search" placeholder="Filter products, families, successors…" autocomplete="off" aria-label="Filter Refresh Timeline"/>
          <button type="button" id="tl-search-clr" class="tl-search-clr" hidden aria-label="Clear search">×</button>
        </div>
      </div>
      <div id="tl-canvas-area">
        <div id="tl-canvas" tabindex="-1" role="region" aria-label="Refresh timeline">
          <div id="tl-viewport-flow" aria-hidden="true"></div>
          <div id="tl-inner"></div>
        </div>
        <div id="tl-readout" hidden>
          <span id="tl-readout-status"></span>
          <span id="tl-readout-name"></span>
          <span id="tl-readout-meta"></span>
          <span id="tl-readout-succ" hidden></span>
          <button type="button" class="rc-btn" id="tl-readout-open">Inspect →</button>
        </div>
        <div id="tl-minimap">
          <div id="tl-minimap-track" role="slider" tabindex="0"
            aria-label="Timeline viewport" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div id="tl-minimap-dots"></div>
            <div id="tl-minimap-viewport"></div>
            <div id="tl-minimap-scan" aria-hidden="true"></div>
          </div>
          <div id="tl-minimap-labels"></div>
        </div>
      </div>`;
    document.body.appendChild(tl);

    const tlCatBtn = $("#tl-cat-btn");
    const tlCatDrop = $("#tl-cat-drop");

    function openTimelineCatDrop(open) {
      const show = open ?? !tlCatDrop.classList.contains("show");
      tlCatDrop.classList.toggle("show", show);
      tlCatBtn.setAttribute("aria-expanded", show ? "true" : "false");
    }

    function setTimelineMainCat(cat) {
      TL.mainCat = cat || null;
      updateTimelineMainCatBtn();
      tlCatDrop.querySelectorAll(".tl-cat-opt").forEach(btn => {
        const active = (btn.dataset.cat || null) === (TL.mainCat || null);
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-checked", active ? "true" : "false");
      });
      renderTimeline();
    }

    tlCatBtn.addEventListener("click", ev => { ev.stopPropagation(); openTimelineCatDrop(); });
    tlCatDrop.querySelectorAll(".tl-cat-opt").forEach(btn => {
      btn.addEventListener("click", () => {
        setTimelineMainCat(btn.dataset.cat || null);
        openTimelineCatDrop(false);
      });
    });
    setTimelineMainCat(TL.mainCat);

    document.addEventListener("click", ev => {
      if (tlCatDrop.classList.contains("show") &&
          !tlCatDrop.contains(ev.target) && ev.target !== tlCatBtn) {
        openTimelineCatDrop(false);
      }
    });

    tl.querySelectorAll(".tl-kpi-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        TL.statusFilter = btn.dataset.status || "all";
        renderTimeline();
      });
    });
    const searchEl = $("#tl-search");
    const searchClr = $("#tl-search-clr");
    searchEl?.addEventListener("input", () => {
      TL.searchQuery = searchEl.value || "";
      if (searchClr) searchClr.hidden = !TL.searchQuery;
      renderTimeline();
    });
    searchClr?.addEventListener("click", () => {
      TL.searchQuery = "";
      if (searchEl) { searchEl.value = ""; searchEl.focus(); }
      searchClr.hidden = true;
      renderTimeline();
    });
    $("#tl-jump-today")?.addEventListener("click", jumpToToday);
    $("#tl-readout-open")?.addEventListener("click", () => {
      const id = $("#tl-readout-open")?.dataset?.id || TL.hoverId;
      if (id) showProductDetail(id, { skipOutcomeCard: true });
    });
    $("#tl-share")?.addEventListener("click", (e) => window.__cpnDeepLink?.copy?.("refresh", {}, e.currentTarget));
    $("#tl-close").addEventListener("click", closeTimelineView);
    $("#tl-zoom-in").addEventListener("click", () => setTimelineZoom(TL.zoom * 1.4));
    $("#tl-zoom-out").addEventListener("click", () => setTimelineZoom(TL.zoom / 1.4));
    $("#tl-zoom-fit").addEventListener("click", () => setTimelineZoom(fitTimelineZoom()));

    const canvas = $("#tl-canvas");
    canvas.addEventListener("wheel", ev => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      ev.preventDefault();
      const prevZ = TL.zoom;
      const factor = ev.deltaY > 0 ? 1 / 1.15 : 1.15;
      const newZ = Math.max(TL.minZoom, Math.min(TL.maxZoom, prevZ * factor));
      if (newZ === prevZ) return;
      const trackOffset = TL_LABEL_W + TL_GAP;
      const oldTrackW = TL.yearSpan * TL_BASE_PX_PER_YEAR * prevZ;
      const sx = ev.clientX - canvas.getBoundingClientRect().left;
      if (sx < TL_LABEL_W || oldTrackW <= 0) {
        setTimelineZoom(newZ);
        return;
      }
      const xWithinTrack = canvas.scrollLeft + sx - trackOffset;
      const ratio = xWithinTrack / oldTrackW;
      setTimelineZoom(newZ);
      const newTrackW = TL.yearSpan * TL_BASE_PX_PER_YEAR * newZ;
      canvas.scrollLeft = ratio * newTrackW + trackOffset - sx;
      renderMinimapFromScroll();
    }, { passive: false });

    canvas.addEventListener("scroll", () => renderMinimapFromScroll(), { passive: true });

    document.addEventListener("keydown", ev => {
      if (!$("#tl-wrap")?.classList.contains("show")) return;
      const tag = (ev.target.tagName || "").toLowerCase();
      if (ev.key === "Escape") {
        if ($("#tl-cat-drop")?.classList.contains("show")) {
          tlCatDrop.classList.remove("show");
          tlCatBtn.setAttribute("aria-expanded", "false");
        } else {
          closeTimelineView();
        }
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (ev.key === "+" || ev.key === "=") { setTimelineZoom(TL.zoom * 1.4); ev.preventDefault(); }
      else if (ev.key === "-" || ev.key === "_") { setTimelineZoom(TL.zoom / 1.4); ev.preventDefault(); }
      else if (ev.key === "0") { setTimelineZoom(1.0); ev.preventDefault(); }
    }, true);

    const inner = $("#tl-inner");
    inner.addEventListener("mouseover", ev => {
      const block = ev.target.closest?.(".tl-block");
      if (!block || !inner.contains(block)) return;
      const id = block.dataset.id;
      const product = getProducts().find(p => p.id === id);
      if (product) setReadout(product);
    });
    inner.addEventListener("mouseleave", ev => {
      if (!ev.relatedTarget || !inner.contains(ev.relatedTarget)) setReadout(null);
    });
    inner.addEventListener("focusin", ev => {
      const block = ev.target.closest?.(".tl-block");
      if (!block) return;
      const product = getProducts().find(p => p.id === block.dataset.id);
      if (product) setReadout(product);
    });
    inner.addEventListener("focusout", ev => {
      if (inner.contains(ev.relatedTarget)) return;
      setReadout(null);
    });
    inner.addEventListener("click", ev => {
      const block = ev.target.closest?.(".tl-block");
      if (!block) return;
      showProductDetail(block.dataset.id, { skipOutcomeCard: true });
    });
    canvas.addEventListener("click", ev => {
      if (!$("#tl-wrap")?.classList.contains("show")) return;
      if (ev.target.closest(".tl-block")) return;
      if ($("#panel")?.classList.contains("open")) {
        window.closePanel?.();
        setReadout(null);
      }
    });
    inner.addEventListener("keydown", ev => {
      const block = ev.target.closest?.(".tl-block");
      if (!block) return;
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        showProductDetail(block.dataset.id, { skipOutcomeCard: true });
      }
    });

    const minimapTrack = $("#tl-minimap-track");
    minimapTrack?.addEventListener("click", ev => scrubMinimap(ev.clientX));
    minimapTrack?.addEventListener("pointerdown", ev => {
      if (ev.button !== 0) return;
      scrubMinimap(ev.clientX);
      minimapTrack.setPointerCapture(ev.pointerId);
    });
    minimapTrack?.addEventListener("pointermove", ev => {
      if (minimapTrack.hasPointerCapture(ev.pointerId)) scrubMinimap(ev.clientX);
    });
    minimapTrack?.addEventListener("pointerup", hideMinimapScan);
    minimapTrack?.addEventListener("pointerleave", hideMinimapScan);
    minimapTrack?.addEventListener("keydown", ev => {
      const canvas = $("#tl-canvas");
      if (!canvas) return;
      const step = canvas.clientWidth * 0.15;
      if (ev.key === "ArrowLeft") { canvas.scrollLeft -= step; renderMinimapFromScroll(); ev.preventDefault(); }
      else if (ev.key === "ArrowRight") { canvas.scrollLeft += step; renderMinimapFromScroll(); ev.preventDefault(); }
    });

    const tBtn = document.createElement("button");
    tBtn.type = "button";
    tBtn.className = "tools-btn";
    tBtn.id = "tools-timeline";
    tBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a5 5 0 1 1 1.5 3.5"/><path d="M3 4v4h4"/></svg><span>Refresh Timeline</span>`;
    tBtn.title = "Open Refresh Timeline — current, EOS, and EOL dates across the portfolio (T)";
    tBtn.addEventListener("click", () => {
      if ($("#tl-wrap").classList.contains("show")) {
        closeTimelineView();
        tBtn.classList.remove("active");
      } else {
        openTimelineView();
        tBtn.classList.add("active");
      }
    });
    $("#tools")?.appendChild(tBtn);

    registerPhases();
    renderTimeline();
  }

  function init(ctx) {
    CTX = ctx || {};
    registerPhases();
  }

  window.CPN_RefreshTimeline = {
    init,
    build: buildTimelineView,
    open: openTimelineView,
    close: closeTimelineView,
    render: renderTimeline,
    setZoom: setTimelineZoom,
    testState: () => ({ ...TL }),
  };
})();
