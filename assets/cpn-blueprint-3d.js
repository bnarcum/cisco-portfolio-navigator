/**
 * Real-time 60fps 3D Holographic Command Table & Packet-Physics Simulator
 * for the Solutions tab Live Solution Blueprint.
 *
 * Pure high-DPI Canvas 2D with true 3D perspective projection, drag-to-orbit
 * spring physics, multi-altitude 3D optical conduits, comet-trail packets,
 * live interactive threat/fault shield-interception simulation, and 2× DPI
 * Cisco SVG symbol rasterization (100% file:// and http:// compatible).
 */
(function () {
  "use strict";

  const ICON_CACHE = new Map();

  function getRasterIcon(iconKey, isLight) {
    const cacheKey = `${iconKey}::${isLight ? "L" : "D"}`;
    if (ICON_CACHE.has(cacheKey)) return ICON_CACHE.get(cacheKey);
    const entry = { img: null, ready: false };
    ICON_CACHE.set(cacheKey, entry);

    const sym = document.getElementById("icon-" + iconKey) || document.getElementById("icon-product");
    if (!sym) return entry;

    const fg = isLight ? "#0f172a" : "#ffffff";
    const vb = sym.getAttribute("viewBox") || "0 0 80 80";
    let inner = sym.innerHTML || "";
    inner = inner
      .replace(/\bfill="currentColor"/gi, `fill="${fg}"`)
      .replace(/\bstroke="currentColor"/gi, `stroke="${fg}"`)
      .replace(/\bfill="#(?!none)[^"]*"/gi, `fill="${fg}"`)
      .replace(/\bstroke="#(?!none)[^"]*"/gi, `stroke="${fg}"`);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="${vb}" fill="${fg}" color="${fg}">${inner}</svg>`;
    const img = new Image();
    img.onload = () => {
      entry.img = img;
      entry.ready = true;
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    return entry;
  }

  function hexToRgba(hex, a) {
    if (!hex || hex[0] !== "#") return `rgba(2,200,255,${a})`;
    const h = hex.length === 4
      ? hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex.slice(1, 7);
    const n = parseInt(h, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r},${g},${b},${a})`;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawEnvGlyph(ctx, type, x, y, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (type === "users") {
      ctx.beginPath(); ctx.arc(-2.5, -3.5, 2.7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-2.5, 5.5, 5.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(4.5, -2.5, 2, 0, Math.PI * 2); ctx.stroke();
    } else if (type === "cpu") {
      drawRoundedRect(ctx, -5.5, -5.5, 11, 11, 2); ctx.stroke();
      ctx.fillRect(-2, -2, 4, 4);
      ctx.beginPath();
      ctx.moveTo(-2, -8.5); ctx.lineTo(-2, -5.5); ctx.moveTo(2, -8.5); ctx.lineTo(2, -5.5);
      ctx.moveTo(-2, 5.5); ctx.lineTo(-2, 8.5); ctx.moveTo(2, 5.5); ctx.lineTo(2, 8.5);
      ctx.moveTo(-8.5, -2); ctx.lineTo(-5.5, -2); ctx.moveTo(-8.5, 2); ctx.lineTo(-5.5, 2);
      ctx.moveTo(5.5, -2); ctx.lineTo(8.5, -2); ctx.moveTo(5.5, 2); ctx.lineTo(8.5, 2);
      ctx.stroke();
    } else if (type === "server") {
      drawRoundedRect(ctx, -7, -6.5, 14, 5.2, 1.5); ctx.stroke();
      drawRoundedRect(ctx, -7, 1.3, 14, 5.2, 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, -3.9, 1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-4, 3.9, 1, 0, Math.PI * 2); ctx.fill();
    } else if (type === "shield") {
      ctx.beginPath();
      ctx.moveTo(0, -7.5); ctx.lineTo(6.5, -4.5); ctx.lineTo(6.5, 0.5);
      ctx.quadraticCurveTo(6.5, 5.5, 0, 8);
      ctx.quadraticCurveTo(-6.5, 5.5, -6.5, 0.5);
      ctx.lineTo(-6.5, -4.5); ctx.closePath(); ctx.stroke();
    } else {
      // cloud
      ctx.beginPath();
      ctx.moveTo(-5.5, 4.5); ctx.lineTo(5.5, 4.5);
      ctx.arc(5, 1, 3.5, Math.PI * 0.5, -Math.PI * 0.45, true);
      ctx.arc(0.5, -2, 4.5, -Math.PI * 0.15, Math.PI * 1.05, true);
      ctx.arc(-5, 1.5, 3, -Math.PI * 0.65, Math.PI * 0.5, true);
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  // Track active engine instance so switching solutions cleanly stops previous RAF
  let activeInstance = null;

  function mount(hostCard, opts) {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }

    const canvas = hostCard.querySelector(".sbp3d-canvas");
    const tooltip = hostCard.querySelector(".sbp3d-tooltip");
    const hud = hostCard.querySelector(".sbp3d-hud");
    if (!canvas) return null;

    const ctx = canvas.getContext("2d");
    const { spec, outcome, catHex, getIcon, isInPlan, onSelectFamily, onHoverFamily } = opts;

    const PLANE_COLORS = {
      data: "#02c8ff",
      policy: "#a855f7",
      telemetry: "#f59e0b"
    };

    const coreSet = new Set();
    (outcome.layers || []).forEach(l => (l.rows || []).forEach(r => { if (r.core) coreSet.add(r.familyId); }));

    // Build 3D world layout: X = left-to-right stage axis, Y = depth across rows, Z = vertical elevation
    const stages = spec.stages || [];
    const colCount = stages.length;
    const worldSpanX = colCount === 4 ? 670 : 590;
    const startX = -worldSpanX / 2;
    const stepX = colCount > 1 ? worldSpanX / (colCount - 1) : 0;
    const slabW = colCount === 4 ? 176 : 216;
    const slabD = 288;

    const nodes = [];
    const nodeMap = new Map();
    const slabs = stages.map((st, ci) => {
      const cx = startX + ci * stepX;
      const n = st.nodes.length;
      const rowSpan = n >= 4 ? 236 : (n === 3 ? 214 : (n === 2 ? 140 : 0));
      const startY = -rowSpan / 2;
      const rowStep = n > 1 ? rowSpan / (n - 1) : 0;

      const stageNodes = st.nodes.map((entry, ri) => {
        const cy = startY + ri * rowStep;
        // Subtle architectural pedestal stagger on multi-node stages so discs & labels never overlap in 3D perspective
        const staggerX = n >= 3 ? (ri % 2 === 1 ? 22 : -14) : 0;
        const nx = cx + staggerX;
        let nd;
        if (typeof entry === "object" && entry && entry.custom) {
          nd = {
            id: String(entry.id),
            familyId: String(entry.id),
            isEnv: false,
            name: entry.name || String(entry.id),
            desc: entry.desc || "",
            category: entry.category || "networking",
            x: nx,
            y: cy,
            z: 36,
            col: entry.col || "#02c8ff",
            iconKey: entry.iconKey || "switch",
            tierIdx: ci,
            core: Boolean(entry.core),
            inPlan: Boolean(entry.inPlan),
            sx: 0, sy: 0, scale: 1
          };
        } else if (typeof entry === "object" && entry && entry.env) {
          nd = {
            id: `env:${entry.env}`,
            isEnv: true,
            name: entry.label,
            sub: entry.sub || "",
            envIcon: entry.icon || "cloud",
            x: nx,
            y: cy,
            z: 28,
            col: "#94a3b8",
            tierIdx: ci,
            core: false,
            inPlan: false,
            sx: 0, sy: 0, scale: 1
          };
        } else {
          const fid = String(entry);
          const meta = window.nodeById?.[fid] || { id: fid, category: "networking", name: fid };
          nd = {
            id: fid,
            familyId: fid,
            isEnv: false,
            name: meta.name || fid,
            desc: meta.desc || "",
            category: meta.category || "networking",
            x: nx,
            y: cy,
            z: 36,
            col: catHex[meta.category] || "#02c8ff",
            iconKey: getIcon(meta),
            tierIdx: ci,
            core: coreSet.has(fid),
            inPlan: !!isInPlan(fid),
            sx: 0, sy: 0, scale: 1
          };
        }
        nodes.push(nd);
        nodeMap.set(nd.id, nd);
        return nd;
      });
      return { ci, label: st.label, explain: st.explain || "", cx, w: slabW, d: slabD, nodes: stageNodes };
    });

    // Build 3D arched conduits with bidirectional separation & distinct plane altitude
    const rawFlows = (spec.flows || []).filter(f => nodeMap.has(f.from) && nodeMap.has(f.to) && f.from !== f.to);
    const pairCounts = new Map();
    rawFlows.forEach(f => {
      const k = f.from < f.to ? `${f.from}::${f.to}` : `${f.to}::${f.from}`;
      pairCounts.set(k, (pairCounts.get(k) || 0) + 1);
    });
    const pairSeen = new Map();

    const edges = rawFlows.map((f, idx) => {
      const src = nodeMap.get(f.from);
      const dst = nodeMap.get(f.to);
      const plane = PLANE_COLORS[f.plane] ? f.plane : "data";
      const pk = f.from < f.to ? `${f.from}::${f.to}` : `${f.to}::${f.from}`;
      const isBi = (pairCounts.get(pk) || 1) > 1;
      const biIdx = pairSeen.get(pk) || 0;
      pairSeen.set(pk, biIdx + 1);

      const colDelta = Math.abs(dst.tierIdx - src.tierIdx);
      const baseZ = plane === "data" ? 36 : (plane === "policy" ? 64 : 86);
      const extraSkipZ = colDelta >= 2 ? 32 : 0;
      const biY = isBi ? (biIdx === 0 ? -24 : 24) : 0;
      const sameColX = Math.abs(dst.x - src.x) < 12 ? (biIdx % 2 === 0 ? 48 : -48) : 0;

      const p0 = { x: src.x, y: src.y, z: src.z };
      const p3 = { x: dst.x, y: dst.y, z: dst.z };
      const midX = (p0.x + p3.x) / 2 + sameColX;
      const midY = (p0.y + p3.y) / 2 + biY;
      const apexZ = Math.max(p0.z, p3.z) + baseZ + extraSkipZ + (biIdx * 12);

      // Control points for smooth volumetric 3D arch
      const p1 = { x: p0.x + (midX - p0.x) * 0.65, y: p0.y + (midY - p0.y) * 0.65, z: apexZ };
      const p2 = { x: p3.x + (midX - p3.x) * 0.65, y: p3.y + (midY - p3.y) * 0.65, z: apexZ };

      return {
        idx,
        from: f.from,
        to: f.to,
        src,
        dst,
        plane,
        col: PLANE_COLORS[plane],
        label: f.label || "",
        p0, p1, p2, p3
      };
    });

    function evalBezier3D(e, t) {
      const u = 1 - t;
      const tt = t * t, uu = u * u;
      const uuu = uu * u, ttt = tt * t;
      return {
        x: uuu * e.p0.x + 3 * uu * t * e.p1.x + 3 * u * tt * e.p2.x + ttt * e.p3.x,
        y: uuu * e.p0.y + 3 * uu * t * e.p1.y + 3 * u * tt * e.p2.y + ttt * e.p3.y,
        z: uuu * e.p0.z + 3 * uu * t * e.p1.z + 3 * u * tt * e.p2.z + ttt * e.p3.z
      };
    }

    // Live interactive state
    const state = {
      mode: "with", // "with" | "before"
      view3d: true,
      simActive: false,
      simTimer: 0,
      simStats: { packets: 0, blocked: 0, dropped: 0 },
      activeStage: -1, // -1 = full architecture, 0..3 = walkthrough focus
      hoveredId: null,
      externalFocusId: null,
      walkTimer: null,
      // Camera spherical angles (smooth spring damped — crisp 3D isometric with generous row separation)
      yaw: -0.09,
      pitch: 0.78,
      targetYaw: -0.09,
      targetPitch: 0.78,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragMoved: false,
      lastMouseX: 0,
      lastMouseY: 0,
      w: 920,
      h: 356,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      t: 0,
      rafId: 0,
      destroyed: false
    };

    // Real-time packet pool, impact ripples, shield waves & interception sparks
    const packets = [];
    const ripples = [];
    const sparks = [];

    // Seed continuous live packets across all edges
    edges.forEach((e, idx) => {
      const count = e.plane === "data" ? 3 : 2;
      for (let i = 0; i < count; i++) {
        packets.push({
          edge: e,
          t: (i / count + (idx * 0.17)) % 1,
          speed: (e.plane === "data" ? 0.34 : (e.plane === "policy" ? 0.25 : 0.21)) * (0.9 + Math.random() * 0.22),
          threat: false,
          alive: true
        });
      }
    });

    function spawnRipple(node, col, maxR, strong) {
      ripples.push({
        x: node.x,
        y: node.y,
        z: 8,
        r: 14,
        maxR: maxR || 44,
        col,
        alpha: strong ? 0.92 : 0.55,
        speed: strong ? 78 : 42
      });
    }

    function spawnSparks(pt, col, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * 95;
        sparks.push({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: 25 + Math.random() * 80,
          col,
          life: 1,
          decay: 1.6 + Math.random() * 1.1
        });
      }
    }

    // 3D perspective camera projection
    function project(x, y, z) {
      const cosY = Math.cos(state.yaw), sinY = Math.sin(state.yaw);
      const x1 = x * cosY - y * sinY;
      const y1 = x * sinY + y * cosY;

      const cosP = Math.cos(state.pitch), sinP = Math.sin(state.pitch);
      const y2 = y1 * cosP - z * sinP;
      const z2 = y1 * sinP + z * cosP;

      const fov = 1080;
      const camDist = 980;
      const depth = camDist + y2;
      const scale = (fov / Math.max(260, depth)) * Math.min(state.w / 940, state.h / 348) * 0.96;

      return {
        sx: state.w * 0.5 + x1 * scale,
        sy: state.h * 0.475 - z2 * scale,
        scale,
        depth
      };
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      state.w = rect.width;
      state.h = rect.height;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(state.w * state.dpr);
      canvas.height = Math.round(state.h * state.dpr);
    }

    function getFocusContext() {
      const fid = state.hoveredId || state.externalFocusId;
      if (fid) {
        const hotEdges = new Set();
        const connNodes = new Set([fid]);
        edges.forEach((e, i) => {
          if (e.from === fid || e.to === fid) {
            hotEdges.add(i);
            connNodes.add(e.from);
            connNodes.add(e.to);
          }
        });
        return { active: true, kind: "node", focusId: fid, connNodes, hotEdges };
      }
      if (state.activeStage >= 0 && slabs[state.activeStage]) {
        const stageIds = new Set(slabs[state.activeStage].nodes.map(n => n.id));
        const connNodes = new Set(stageIds);
        const hotEdges = new Set();
        edges.forEach((e, i) => {
          const hit = stageIds.has(e.from) || (state.activeStage === slabs.length - 1 && stageIds.has(e.to));
          if (hit) {
            hotEdges.add(i);
            connNodes.add(e.from);
            connNodes.add(e.to);
          }
        });
        return { active: true, kind: "stage", stageIdx: state.activeStage, stageIds, connNodes, hotEdges };
      }
      return { active: false };
    }

    function updateHud() {
      if (!hud) return;
      const sim = spec.sim;
      if (!state.simActive || !sim) {
        hud.hidden = true;
        return;
      }
      hud.hidden = false;
      const isWith = state.mode === "with";
      hud.className = `sbp3d-hud ${isWith ? "is-safe" : "is-alert"}`;
      const pill = isWith ? "LIVE SHIELD ACTIVE" : "UNMITIGATED IMPACT";
      const copy = isWith ? sim.withHud : sim.beforeHud;
      const metric = isWith
        ? `${state.simStats.blocked} neutralized · 0% loss`
        : `${state.simStats.dropped} disrupted · blind spot`;
      hud.innerHTML = `
        <div class="sbp3d-hud-top">
          <span class="sbp3d-hud-dot"></span>
          <span class="sbp3d-hud-pill">${pill}</span>
          <span class="sbp3d-hud-threat">${sim.threat}</span>
          <span class="sbp3d-hud-stat">${metric}</span>
        </div>
        <div class="sbp3d-hud-copy">${copy}</div>`;
    }

    function updateTooltip(nd) {
      if (!tooltip) return;
      if (!nd) {
        tooltip.hidden = true;
        return;
      }
      const related = edges.filter(e => e.from === nd.id || e.to === nd.id);
      const rowsHtml = related.slice(0, 4).map(e => {
        const out = e.from === nd.id;
        const peer = out ? e.dst.name : e.src.name;
        const arrow = out ? "→" : "←";
        return `<div class="sbp3d-tt-row"><i style="background:${e.col}"></i><span class="sbp3d-tt-lbl">${e.label}</span><span class="sbp3d-tt-peer">${arrow} ${peer}</span></div>`;
      }).join("");
      tooltip.innerHTML = `
        <div class="sbp3d-tt-head">
          <span class="sbp3d-tt-dot" style="background:${nd.col}"></span>
          <span class="sbp3d-tt-name">${nd.name}</span>
          ${nd.isEnv ? `<span class="sbp3d-tt-tag">Environment</span>` : (nd.core ? `<span class="sbp3d-tt-tag is-core">Core</span>` : "")}
        </div>
        ${rowsHtml ? `<div class="sbp3d-tt-flows">${rowsHtml}</div>` : ""}
        ${nd.isEnv ? "" : `<div class="sbp3d-tt-foot">Click medallion to inspect on main map</div>`}`;
      tooltip.hidden = false;

      // Keep tooltip cleanly inside viewport bounds
      const tw = tooltip.offsetWidth || 260;
      const th = tooltip.offsetHeight || 110;
      let tx = nd.sx + 26;
      let ty = nd.sy - th / 2;
      if (tx + tw > state.w - 14) tx = nd.sx - tw - 26;
      tx = Math.max(12, Math.min(state.w - tw - 12, tx));
      ty = Math.max(12, Math.min(state.h - th - 12, ty));
      tooltip.style.transform = `translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px)`;
    }

    function renderFrame(dt) {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      const isBefore = state.mode === "before";
      const focus = getFocusContext();

      // Smooth spring camera tracking + subtle ambient floating
      const idleYaw = state.dragging ? 0 : Math.sin(state.t * 0.45) * 0.018;
      const idlePitch = state.dragging ? 0 : Math.cos(state.t * 0.35) * 0.008;
      state.yaw += ((state.targetYaw + idleYaw) - state.yaw) * Math.min(1, dt * 6.5);
      state.pitch += ((state.targetPitch + idlePitch) - state.pitch) * Math.min(1, dt * 6.5);

      ctx.save();
      ctx.scale(state.dpr, state.dpr);
      ctx.clearRect(0, 0, state.w, state.h);

      // 1) Volumetric Bespoke World Backdrop (atmosphere tinted uniquely per solution domain)
      const scene = spec.scene || "telemetry-strata";
      const sceneAccent = spec.sceneMeta?.accent || "#02c8ff";
      const bgGrad = ctx.createRadialGradient(state.w * 0.5, state.h * 0.42, 30, state.w * 0.5, state.h * 0.5, state.w * 0.72);
      if (isLight) {
        bgGrad.addColorStop(0, isBefore ? "#fff4f4" : "#f9fcff");
        bgGrad.addColorStop(1, isBefore ? "#fdecec" : "#ebf2fa");
      } else {
        bgGrad.addColorStop(0, isBefore ? "#1d090d" : hexToRgba(sceneAccent, 0.14));
        bgGrad.addColorStop(0.55, "#060911");
        bgGrad.addColorStop(1, "#020306");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, state.w, state.h);

      // 2) BESPOKE 3D ARCHITECTURAL WORLD FLOOR (unique spatial metaphor per domain!)
      drawBespokeWorldFloor(scene, sceneAccent, isLight, isBefore);

      // 3) Elevated 3D Glass Stage Decks (depth-sorted)
      const slabH = 8;
      slabs.forEach(s => {
        const isStageHot = state.activeStage === s.ci;
        const isDefStage = state.simActive && spec.sim && spec.sim.defenderStage === s.ci;
        const hw = s.w / 2, hd = s.d / 2;

        // Top corners (z = slabH) and bottom corners (z = 0)
        const t0 = project(s.cx - hw, -hd, slabH);
        const t1 = project(s.cx + hw, -hd, slabH);
        const t2 = project(s.cx + hw, hd, slabH);
        const t3 = project(s.cx - hw, hd, slabH);
        const b2 = project(s.cx + hw, hd, 0);
        const b3 = project(s.cx - hw, hd, 0);

        // Subtle floor shadow under deck
        const sh0 = project(s.cx - hw + 6, -hd + 8, 0);
        const sh1 = project(s.cx + hw + 6, -hd + 8, 0);
        const sh2 = project(s.cx + hw + 6, hd + 8, 0);
        const sh3 = project(s.cx - hw + 6, hd + 8, 0);
        ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(0, 0, 0, 0.55)";
        ctx.beginPath();
        ctx.moveTo(sh0.sx, sh0.sy); ctx.lineTo(sh1.sx, sh1.sy); ctx.lineTo(sh2.sx, sh2.sy); ctx.lineTo(sh3.sx, sh3.sy);
        ctx.closePath(); ctx.fill();

        // Extruded front lip (3D bevel)
        ctx.fillStyle = isLight
          ? (isStageHot ? "rgba(2, 132, 199, 0.22)" : "rgba(148, 163, 184, 0.22)")
          : (isDefStage && !isBefore ? "rgba(2, 200, 255, 0.24)" : (isStageHot ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.07)"));
        ctx.beginPath();
        ctx.moveTo(t3.sx, t3.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(b2.sx, b2.sy); ctx.lineTo(b3.sx, b3.sy);
        ctx.closePath(); ctx.fill();

        // Glass top deck surface
        const topFill = isLight
          ? (isStageHot ? "rgba(240, 249, 255, 0.94)" : "rgba(255, 255, 255, 0.84)")
          : (isDefStage && !isBefore ? "rgba(6, 26, 40, 0.68)" : (isStageHot ? "rgba(20, 28, 44, 0.78)" : "rgba(12, 16, 25, 0.68)"));
        ctx.fillStyle = topFill;
        ctx.beginPath();
        ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(t3.sx, t3.sy);
        ctx.closePath(); ctx.fill();

        ctx.strokeStyle = isDefStage
          ? (isBefore ? "rgba(255, 91, 69, 0.65)" : "rgba(2, 200, 255, 0.72)")
          : (isStageHot ? (isLight ? "#0284c7" : "rgba(255, 255, 255, 0.45)") : (isLight ? "rgba(148, 163, 184, 0.45)" : "rgba(255, 255, 255, 0.12)"));
        ctx.lineWidth = isStageHot || isDefStage ? 1.5 : 1;
        ctx.stroke();

        // Stage header badge cleanly etched just outside front bezel lip (never collides with medallions)
        const lblPt = project(s.cx, -hd - 18, slabH);
        ctx.save();
        ctx.font = `700 ${Math.max(9.5, 10.2 * lblPt.scale).toFixed(1)}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tag = `0${s.ci + 1}  ${s.label.toUpperCase()}`;
        ctx.fillStyle = isStageHot
          ? (isLight ? "#0369a1" : "#ffffff")
          : (isLight ? "#475569" : "rgba(180, 194, 214, 0.88)");
        ctx.fillText(tag, lblPt.sx, lblPt.sy);
        ctx.restore();
      });

      // 4) Node Floor Pads + Impact Ripples + Volumetric Vertical Light Shafts
      nodes.forEach(nd => {
        const pad = project(nd.x, nd.y, slabH + 1);
        const top = project(nd.x, nd.y, nd.z);
        nd.sx = top.sx;
        nd.sy = top.sy;
        nd.scale = top.scale;
        nd.depth = top.depth;

        const dimmed = focus.active && !focus.connNodes.has(nd.id);
        const alpha = dimmed ? 0.18 : 1;
        const padCol = (isBefore && state.simActive) ? "#ff5b45" : nd.col;

        // Luminous floor glow pool
        const rx = (nd.isEnv ? 46 : 26) * pad.scale;
        const ry = rx * Math.max(0.28, Math.sin(state.pitch) * 0.72);
        const gPad = ctx.createRadialGradient(pad.sx, pad.sy, 2, pad.sx, pad.sy, rx * 1.4);
        gPad.addColorStop(0, hexToRgba(padCol, (nd.isEnv ? 0.14 : 0.34) * alpha));
        gPad.addColorStop(1, hexToRgba(padCol, 0));
        ctx.fillStyle = gPad;
        ctx.beginPath();
        ctx.ellipse(pad.sx, pad.sy, rx * 1.4, ry * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp concentric floor ring
        ctx.strokeStyle = hexToRgba(padCol, (nd.isEnv ? 0.28 : 0.55) * alpha);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(pad.sx, pad.sy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Vertical volumetric light beam connecting floor pad -> floating medallion
        const shaft = ctx.createLinearGradient(pad.sx, pad.sy, top.sx, top.sy);
        shaft.addColorStop(0, hexToRgba(padCol, 0.36 * alpha));
        shaft.addColorStop(1, hexToRgba(padCol, 0.04 * alpha));
        ctx.strokeStyle = shaft;
        ctx.lineWidth = Math.max(2, (nd.isEnv ? 8 : 12) * top.scale);
        ctx.beginPath();
        ctx.moveTo(pad.sx, pad.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();

        // Center filament
        ctx.strokeStyle = hexToRgba(padCol, 0.55 * alpha);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pad.sx, pad.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
      });

      // Animate & draw expanding floor ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += rp.speed * dt;
        rp.alpha -= dt * 0.95;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) { ripples.splice(i, 1); continue; }
        const p = project(rp.x, rp.y, rp.z);
        const rx = rp.r * p.scale;
        const ry = rx * Math.max(0.28, Math.sin(state.pitch) * 0.72);
        ctx.strokeStyle = hexToRgba(rp.col, rp.alpha);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 5) 3D Volumetric Arched Optical-Fiber Conduits
      edges.forEach((e, idx) => {
        const isHot = focus.active && focus.hotEdges.has(idx);
        const isDim = focus.active && !isHot;
        const edgeCol = isBefore ? "#ff5b45" : e.col;
        const alpha = isDim ? 0.1 : (isHot ? 0.98 : 0.72);

        const steps = 28;
        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const p3 = evalBezier3D(e, s / steps);
          pts.push(project(p3.x, p3.y, p3.z));
        }

        // Outer volumetric glow halo
        if (!isDim) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(edgeCol, isHot ? 0.28 : 0.14);
          ctx.lineWidth = isHot ? 8 : 5.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy));
          ctx.stroke();
          ctx.restore();
        }

        // Main 3D fiber path
        ctx.save();
        ctx.strokeStyle = hexToRgba(edgeCol, alpha);
        ctx.lineWidth = isHot ? 2.4 : (e.plane === "data" ? 1.85 : 1.55);
        if (isBefore) ctx.setLineDash([5, 8]);
        else if (e.plane === "telemetry") ctx.setLineDash([6, 5]);
        ctx.beginPath();
        pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy));
        ctx.stroke();
        ctx.restore();

        // Crisp 3D directional arrowhead near t = 0.78 (clearly visible outside target disc)
        const aHead = pts[Math.floor(steps * 0.78)];
        const aTail = pts[Math.floor(steps * 0.72)];
        const ang = Math.atan2(aHead.sy - aTail.sy, aHead.sx - aTail.sx);
        const sz = (isHot ? 8 : 6.5) * aHead.scale;
        ctx.save();
        ctx.translate(aHead.sx, aHead.sy);
        ctx.rotate(ang);
        ctx.fillStyle = hexToRgba(edgeCol, Math.min(1, alpha + 0.15));
        ctx.beginPath();
        ctx.moveTo(sz * 0.5, 0);
        ctx.lineTo(-sz, -sz * 0.55);
        ctx.lineTo(-sz * 0.65, 0);
        ctx.lineTo(-sz, sz * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // In Before Cisco mode, draw pulsing red gap break node at apex
        if (isBefore && !isDim) {
          const mid = pts[Math.floor(steps * 0.5)];
          const pulseR = (4.2 + Math.sin(state.t * 5 + idx) * 1.1) * mid.scale;
          ctx.fillStyle = "#ff4d3d";
          ctx.beginPath(); ctx.arc(mid.sx, mid.sy, pulseR, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isLight ? "#ffffff" : "#1c090b";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      });

      // 6) Real-Time 60fps Packet Physics & Threat Interception Engine
      if (state.simActive) {
        state.simTimer += dt;
        // Periodically launch crimson threat/fault packets from early edges
        if (Math.random() < dt * 3.8 && edges.length) {
          const srcEdges = edges.filter(e => e.src.tierIdx <= 1);
          const pick = srcEdges.length ? srcEdges[Math.floor(Math.random() * srcEdges.length)] : edges[0];
          packets.push({
            edge: pick,
            t: 0,
            speed: 0.52 + Math.random() * 0.18,
            threat: true,
            alive: true
          });
        }
      }

      const defStageIdx = spec.sim?.defenderStage ?? 1;
      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        pk.t += pk.speed * dt;

        // Threat packet physics
        if (pk.threat) {
          // Intercept right before defending stage in With Cisco mode!
          if (!isBefore && pk.t >= 0.72 && (pk.edge.dst.tierIdx >= defStageIdx || pk.edge.src.tierIdx >= defStageIdx)) {
            const hit3d = evalBezier3D(pk.edge, pk.t);
            spawnSparks(hit3d, "#02c8ff", 10);
            spawnSparks(hit3d, "#2dce5c", 6);
            spawnRipple(pk.edge.dst, "#2dce5c", 58, true);
            state.simStats.blocked++;
            updateHud();
            packets.splice(i, 1);
            continue;
          }
          if (pk.t >= 1) {
            if (isBefore) {
              const hit3d = evalBezier3D(pk.edge, 0.98);
              spawnSparks(hit3d, "#ff4d3d", 10);
              spawnRipple(pk.edge.dst, "#ff4d3d", 56, true);
              state.simStats.dropped++;
              updateHud();
            }
            packets.splice(i, 1);
            continue;
          }
        } else {
          // Normal continuous flow packets
          if (pk.t >= 1) {
            pk.t = pk.t % 1;
            state.simStats.packets++;
            if (!isBefore && Math.random() < 0.45) {
              spawnRipple(pk.edge.dst, pk.edge.col, 38, false);
            }
          }
          // Pause normal white photons in Before mode
          if (isBefore) continue;
        }

        const edgeIdx = pk.edge.idx;
        const isDim = focus.active && !focus.hotEdges.has(edgeIdx) && !pk.threat;
        if (isDim) continue;

        const pCol = pk.threat ? "#ff3b30" : (pk.edge.plane === "data" ? "#ffffff" : pk.edge.col);
        const trailLen = pk.threat ? 0.14 : 0.1;
        const segs = 6;
        for (let s = 0; s < segs; s++) {
          const tA = Math.max(0, pk.t - (s / segs) * trailLen);
          const tB = Math.max(0, pk.t - ((s + 1) / segs) * trailLen);
          const ptA = project(...Object.values(evalBezier3D(pk.edge, tA)));
          const ptB = project(...Object.values(evalBezier3D(pk.edge, tB)));
          const frac = 1 - s / segs;
          ctx.strokeStyle = pk.threat
            ? `rgba(255, 68, 56, ${(frac * 0.95).toFixed(2)})`
            : (pk.edge.plane === "data" ? `rgba(255, 255, 255, ${(frac * 0.95).toFixed(2)})` : hexToRgba(pCol, frac * 0.85));
          ctx.lineWidth = (pk.threat ? 4.2 : 3) * frac * ptA.scale;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(ptA.sx, ptA.sy); ctx.lineTo(ptB.sx, ptB.sy); ctx.stroke();
        }
        // Bright packet core head
        const head3 = evalBezier3D(pk.edge, pk.t);
        const head = project(head3.x, head3.y, head3.z);
        ctx.fillStyle = pk.threat ? "#fff0ee" : "#ffffff";
        ctx.beginPath(); ctx.arc(head.sx, head.sy, (pk.threat ? 3.5 : 2.3) * head.scale, 0, Math.PI * 2); ctx.fill();
      }

      // 7) 3D Interception / Impact Spark Particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        sp.vz -= 160 * dt;
        sp.life -= sp.decay * dt;
        if (sp.life <= 0 || sp.z < 0) { sparks.splice(i, 1); continue; }
        const p = project(sp.x, sp.y, sp.z);
        ctx.fillStyle = hexToRgba(sp.col, sp.life);
        ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(1.2, 2.4 * sp.life * p.scale), 0, Math.PI * 2); ctx.fill();
      }

      // 8) 3D Floating Cisco Monolith Medallions & Environment Hologram Pills (back-to-front sorted)
      const sortedNodes = [...nodes].sort((a, b) => b.depth - a.depth);
      sortedNodes.forEach(nd => {
        const isHov = state.hoveredId === nd.id || state.externalFocusId === nd.id;
        const isDim = focus.active && !focus.connNodes.has(nd.id);
        const alpha = isDim ? 0.24 : 1;
        const sc = nd.scale;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Active 3D Volumetric Shield Dome on Defending Cisco Stage during With Cisco simulation!
        if (state.simActive && !isBefore && !nd.isEnv && nd.tierIdx === defStageIdx) {
          const shieldR = (33 + Math.sin(state.t * 4.5) * 2.2) * sc;
          const sg = ctx.createRadialGradient(nd.sx, nd.sy, shieldR * 0.35, nd.sx, nd.sy, shieldR);
          sg.addColorStop(0, "rgba(2, 200, 255, 0.04)");
          sg.addColorStop(0.75, "rgba(45, 206, 92, 0.22)");
          sg.addColorStop(1, "rgba(2, 200, 255, 0.55)");
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(nd.sx, nd.sy, shieldR, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(45, 206, 92, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -state.t * 24;
          ctx.beginPath(); ctx.arc(nd.sx, nd.sy, shieldR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }

        if (nd.isEnv) {
          // 3D Holographic Glass Environment Pill
          const pw = 132 * sc, ph = 42 * sc;
          drawRoundedRect(ctx, nd.sx - pw / 2, nd.sy - ph / 2, pw, ph, 10 * sc);
          ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(13, 18, 28, 0.9)";
          ctx.fill();
          ctx.strokeStyle = isHov ? (isLight ? "#0284c7" : "#ffffff") : (isLight ? "#94a3b8" : "rgba(148, 163, 184, 0.48)");
          ctx.lineWidth = isHov ? 1.8 : 1.25;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          drawEnvGlyph(ctx, nd.envIcon, nd.sx - pw * 0.35, nd.sy, isLight ? "#334155" : "#cbd5e1");

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.font = `600 ${Math.max(9.5, 10.5 * sc).toFixed(1)}px Inter, system-ui, sans-serif`;
          ctx.fillStyle = isLight ? "#0f172a" : "#edf2f9";
          ctx.fillText(nd.name, nd.sx - pw * 0.22, nd.sub ? nd.sy - 5.5 * sc : nd.sy);
          if (nd.sub) {
            ctx.font = `500 ${Math.max(8, 8.6 * sc).toFixed(1)}px Inter, system-ui, sans-serif`;
            ctx.fillStyle = isLight ? "#64748b" : "#8b99ad";
            ctx.fillText(nd.sub, nd.sx - pw * 0.22, nd.sy + 7 * sc);
          }
          ctx.restore();
          return;
        }

        // Cisco 3D Floating Monolith Medallion
        const r = (isHov ? 24.5 : 22) * sc;
        const rimCol = (isBefore && state.simActive) ? "#ff5b45" : nd.col;

        // Luminous plasma aura
        const aura = ctx.createRadialGradient(nd.sx, nd.sy, r * 0.4, nd.sx, nd.sy, r * 1.85);
        aura.addColorStop(0, hexToRgba(rimCol, isHov ? 0.55 : 0.28));
        aura.addColorStop(1, hexToRgba(rimCol, 0));
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(nd.sx, nd.sy, r * 1.85, 0, Math.PI * 2); ctx.fill();

        // Orbiting gyroscopic CORE ring
        if (nd.core) {
          ctx.save();
          ctx.translate(nd.sx, nd.sy);
          ctx.rotate(state.t * 0.55 + nd.tierIdx);
          ctx.strokeStyle = hexToRgba(rimCol, 0.62);
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.arc(0, 0, r + 5.2 * sc, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // Sculpted obsidian 3D sphere/disc core
        const coreGrad = ctx.createRadialGradient(nd.sx - r * 0.3, nd.sy - r * 0.32, r * 0.1, nd.sx, nd.sy, r);
        if (isLight) {
          coreGrad.addColorStop(0, "#ffffff");
          coreGrad.addColorStop(1, "#e8eff8");
        } else {
          coreGrad.addColorStop(0, isHov ? "#222d42" : "#182030");
          coreGrad.addColorStop(0.7, "#0d121c");
          coreGrad.addColorStop(1, "#06080e");
        }
        ctx.fillStyle = coreGrad;
        ctx.beginPath(); ctx.arc(nd.sx, nd.sy, r, 0, Math.PI * 2); ctx.fill();

        // Crisp rim
        ctx.strokeStyle = isHov ? (isLight ? "#0284c7" : "#ffffff") : rimCol;
        ctx.lineWidth = isHov ? 2.8 : 2.1;
        ctx.stroke();

        // Subtle specular inner ring
        ctx.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.16)";
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.arc(nd.sx, nd.sy, r - 3 * sc, 0, Math.PI * 2); ctx.stroke();

        // Crisp 2× DPI real Cisco SVG icon
        const iconEntry = getRasterIcon(nd.iconKey, isLight);
        if (iconEntry.ready && iconEntry.img) {
          const iSz = r * 1.15;
          ctx.drawImage(iconEntry.img, nd.sx - iSz / 2, nd.sy - iSz / 2, iSz, iSz);
        }

        // Account plan green tick badge
        if (nd.inPlan) {
          const bx = nd.sx + r * 0.72, by = nd.sy - r * 0.72, br = 6.5 * sc;
          ctx.fillStyle = "#2dce5c";
          ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isLight ? "#ffffff" : "#070a10";
          ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = "#000000";
          ctx.font = `800 ${(8.5 * sc).toFixed(1)}px Inter, system-ui, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("✓", bx, by + 0.5);
        }

        // Crisp floating HUD nameplate below medallion
        const shortName = nd.name.length > 22 ? nd.name.slice(0, 21) + "…" : nd.name;
        ctx.font = `${isHov ? 700 : 600} ${Math.max(10, 10.8 * sc).toFixed(1)}px Inter, system-ui, sans-serif`;
        const tw = ctx.measureText(shortName).width + 12;
        const ny = nd.sy + r + 13 * sc;
        drawRoundedRect(ctx, nd.sx - tw / 2, ny - 8.5, tw, 17, 6);
        ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.9)" : "rgba(6, 9, 15, 0.84)";
        ctx.fill();
        if (isHov) {
          ctx.strokeStyle = hexToRgba(rimCol, 0.65);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = isLight ? "#0f172a" : "#edf2f9";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName, nd.sx, ny + 0.5);

        ctx.restore();
      });

      // 9) On-canvas Edge Labels during Stage Walkthrough (cleanly de-collided!)
      if (focus.active && focus.kind === "stage") {
        const placed = [];
        edges.forEach((e, idx) => {
          if (!focus.hotEdges.has(idx) || !e.label) return;
          const m3 = evalBezier3D(e, 0.5);
          const mp = project(m3.x, m3.y, m3.z);
          const lbl = e.label.length > 26 ? e.label.slice(0, 25) + "…" : e.label;
          ctx.font = `600 10px Inter, system-ui, sans-serif`;
          const w = ctx.measureText(lbl).width + 16;
          let y = mp.sy;
          for (let p = 0; p < 5; p++) {
            const clash = placed.find(o => Math.abs(o.x - mp.sx) < (o.w + w) * 0.48 && Math.abs(o.y - y) < 22);
            if (!clash) break;
            y += (y <= clash.y ? -22 : 22);
          }
          y = Math.max(20, Math.min(state.h - 20, y));
          placed.push({ x: mp.sx, y, w });

          drawRoundedRect(ctx, mp.sx - w / 2, y - 10, w, 20, 999);
          ctx.fillStyle = isLight ? "rgba(255,255,255,0.96)" : "rgba(8, 12, 20, 0.94)";
          ctx.fill();
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : e.col, 0.8);
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.fillStyle = isLight ? "#0f172a" : "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lbl, mp.sx, y + 0.5);
        });
      }

      // 10) Bespoke Foreground 3D Architectural Effects + Live Domain Telemetry Gauge
      drawBespokeWorldOverlay(scene, sceneAccent, isLight, isBefore);

      ctx.restore();
    }

    function drawSubtleBaseGrid(tint, isLight, alphaScale) {
      const gridHalfX = 460, gridHalfY = 230, stepG = 56;
      ctx.lineWidth = 1;
      for (let gx = -gridHalfX; gx <= gridHalfX; gx += stepG) {
        const pA = project(gx, -gridHalfY, 0), pB = project(gx, gridHalfY, 0);
        const fade = Math.max(0.02, 1 - Math.abs(gx) / (gridHalfX * 1.18)) * alphaScale;
        ctx.strokeStyle = isLight ? `rgba(15,23,42,${(0.05 * fade).toFixed(3)})` : hexToRgba(tint, 0.11 * fade);
        ctx.beginPath(); ctx.moveTo(pA.sx, pA.sy); ctx.lineTo(pB.sx, pB.sy); ctx.stroke();
      }
      for (let gy = -gridHalfY; gy <= gridHalfY; gy += stepG) {
        const pA = project(-gridHalfX, gy, 0), pB = project(gridHalfX, gy, 0);
        const fade = Math.max(0.02, 1 - Math.abs(gy) / (gridHalfY * 1.18)) * alphaScale;
        ctx.strokeStyle = isLight ? `rgba(15,23,42,${(0.05 * fade).toFixed(3)})` : hexToRgba(tint, 0.11 * fade);
        ctx.beginPath(); ctx.moveTo(pA.sx, pA.sy); ctx.lineTo(pB.sx, pB.sy); ctx.stroke();
      }
    }

    function draw3DBox(cx, cy, z0, w, d, h, fillTop, fillFront, strokeCol) {
      const hw = w / 2, hd = d / 2;
      const t0 = project(cx - hw, cy - hd, z0 + h);
      const t1 = project(cx + hw, cy - hd, z0 + h);
      const t2 = project(cx + hw, cy + hd, z0 + h);
      const t3 = project(cx - hw, cy + hd, z0 + h);
      const b0 = project(cx - hw, cy - hd, z0);
      const b1 = project(cx + hw, cy - hd, z0);
      const b2 = project(cx + hw, cy + hd, z0);
      const b3 = project(cx - hw, cy + hd, z0);

      // Front face (-hd)
      ctx.fillStyle = fillFront;
      ctx.beginPath();
      ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(b1.sx, b1.sy); ctx.lineTo(b0.sx, b0.sy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.9; ctx.stroke();

      // Side face (+hw or -hw depending on yaw)
      ctx.beginPath();
      if (state.yaw <= 0) {
        ctx.moveTo(t1.sx, t1.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(b2.sx, b2.sy); ctx.lineTo(b1.sx, b1.sy);
      } else {
        ctx.moveTo(t3.sx, t3.sy); ctx.lineTo(t0.sx, t0.sy); ctx.lineTo(b0.sx, b0.sy); ctx.lineTo(b3.sx, b3.sy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Top face
      ctx.fillStyle = fillTop;
      ctx.beginPath();
      ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(t3.sx, t3.sy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    function drawBespokeWorldFloor(scene, accent, isLight, isBefore) {
      const col = isBefore ? "#ff5b45" : accent;

      if (scene === "wan-globe") {
        // 3D Curved Planetary Horizon Wireframe Dome + Global PoP Orbital Rings + Isometric Branch Buildings
        for (let lat = -180; lat <= 180; lat += 45) {
          ctx.beginPath();
          for (let x = -470; x <= 470; x += 24) {
            const curveZ = -Math.pow(x / 470, 2) * 58 - Math.pow(lat / 240, 2) * 28;
            const p = project(x, lat, curveZ);
            x === -470 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy);
          }
          ctx.strokeStyle = hexToRgba(col, isLight ? 0.14 : 0.16);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        for (let lon = -420; lon <= 420; lon += 70) {
          ctx.beginPath();
          for (let y = -200; y <= 200; y += 22) {
            const curveZ = -Math.pow(lon / 470, 2) * 58 - Math.pow(y / 240, 2) * 28;
            const p = project(lon, y, curveZ);
            y === -200 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy);
          }
          ctx.strokeStyle = hexToRgba(col, isLight ? 0.12 : 0.13);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        // Subtle 3D Branch Office architectural tower silhouettes behind Stage 01
        if (slabs[0]) {
          const bx = slabs[0].cx - 76;
          draw3DBox(bx, 118, 0, 26, 22, 48, hexToRgba(col, 0.22), hexToRgba(col, 0.11), hexToRgba(col, 0.42));
          draw3DBox(bx + 30, 128, 0, 20, 18, 30, hexToRgba(col, 0.18), hexToRgba(col, 0.09), hexToRgba(col, 0.35));
        }
        // Glowing Cloud PoP orbital halo beneath Stage 02
        if (slabs[1]) {
          const cp = project(slabs[1].cx, 0, 2);
          const rr = 116 * cp.scale;
          const ry = rr * Math.max(0.28, Math.sin(state.pitch) * 0.72);
          ctx.save();
          ctx.strokeStyle = hexToRgba(col, 0.28);
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -state.t * 18;
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.ellipse(cp.sx, cp.sy, rr, ry, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      } else if (scene === "campus-floor") {
        // 3D Isometric Architectural Office Floorplan + Expanding Live Wi-Fi RF Heatmap Pulses
        drawSubtleBaseGrid(col, isLight, 0.55);
        // Architectural floorplan walls (outer shell + interior office rooms)
        const walls = [
          [[-390, -170], [390, -170]], [[390, -170], [390, 170]], [[390, 170], [-390, 170]], [[-390, 170], [-390, -170]],
          [[-130, -170], [-130, -35]], [[-130, 35], [-130, 170]], [[130, -170], [130, -35]], [[130, 35], [130, 170]],
          [[-390, 0], [-210, 0]], [[210, 0], [390, 0]]
        ];
        walls.forEach(([a, b]) => {
          const b0 = project(a[0], a[1], 0), b1 = project(b[0], b[1], 0);
          const t0 = project(a[0], a[1], 18), t1 = project(b[0], b[1], 18);
          ctx.fillStyle = isLight ? "rgba(14, 116, 144, 0.08)" : hexToRgba(col, 0.08);
          ctx.beginPath();
          ctx.moveTo(b0.sx, b0.sy); ctx.lineTo(b1.sx, b1.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t0.sx, t0.sy);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = hexToRgba(col, isLight ? 0.34 : 0.32);
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.stroke();
        });
        // Live expanding Wi-Fi RF signal heatmap waves radiating from Access Points
        nodes.filter(n => !n.isEnv).slice(0, 3).forEach((ap, i) => {
          for (let k = 0; k < 3; k++) {
            const phase = (state.t * 0.42 + i * 0.31 + k / 3) % 1;
            const p = project(ap.x, ap.y, 4);
            const r = (24 + phase * 115) * p.scale;
            const ry = r * Math.max(0.28, Math.sin(state.pitch) * 0.72);
            const rfCol = isBefore ? "#ff5b45" : (k % 2 === 0 ? "#02c8ff" : "#2dce5c");
            ctx.strokeStyle = hexToRgba(rfCol, (1 - phase) * (isBefore ? 0.42 : 0.34));
            ctx.lineWidth = isBefore ? 2 : 1.4;
            if (isBefore) ctx.setLineDash([4, 6]);
            ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r, ry, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      } else if (scene === "microseg-zones") {
        // 3D Floorplan with Color-Coded SGT Micro-Segmentation Zones (collapses into red flood in Before Cisco!)
        drawSubtleBaseGrid(col, isLight, 0.5);
        const zoneCols = isBefore ? ["#ff4d3d", "#ff4d3d", "#ff4d3d"] : ["#02c8ff", "#a855f7", "#2dce5c"];
        slabs.forEach((s, ci) => {
          const hw = s.w / 2 + 16, hd = s.d / 2 + 18;
          const p0 = project(s.cx - hw, -hd, 1), p1 = project(s.cx + hw, -hd, 1);
          const p2 = project(s.cx + hw, hd, 1), p3 = project(s.cx - hw, hd, 1);
          ctx.fillStyle = hexToRgba(zoneCols[ci % 3], isBefore ? 0.14 : 0.08);
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy); ctx.closePath(); ctx.fill();
        });
        // Tall glowing vertical SGT TrustSec security barrier walls between stages (active in With Cisco!)
        if (!isBefore) {
          for (let ci = 0; ci < slabs.length - 1; ci++) {
            const wx = (slabs[ci].cx + slabs[ci + 1].cx) / 2;
            const b0 = project(wx, -165, 0), b1 = project(wx, 165, 0);
            const t0 = project(wx, -165, 62), t1 = project(wx, 165, 62);
            const wg = ctx.createLinearGradient(b0.sx, b0.sy, t0.sx, t0.sy);
            wg.addColorStop(0, "rgba(168, 85, 247, 0.28)");
            wg.addColorStop(1, "rgba(2, 200, 255, 0.04)");
            ctx.fillStyle = wg;
            ctx.beginPath(); ctx.moveTo(b0.sx, b0.sy); ctx.lineTo(b1.sx, b1.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t0.sx, t0.sy); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "rgba(192, 132, 252, 0.65)";
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.stroke();
          }
        }
      } else if (scene === "workplace-room") {
        // 3D Executive Boardroom Table + AI Camera Speaker-Framing Cones + Live 3D Audio Spectrum Equalizer
        drawSubtleBaseGrid(col, isLight, 0.45);
        // 3D extruded executive boardroom table in the center-left floor
        const tableCx = slabs[0] ? slabs[0].cx + 20 : -140;
        draw3DBox(tableCx, 0, 0, 128, 74, 14, hexToRgba(col, 0.16), hexToRgba(col, 0.08), hexToRgba(col, 0.36));
        // AI Speaker Framing Cones radiating cleanly from camera bar toward room seats
        const camPt = project(tableCx - 64, 0, 24);
        [-42, 0, 42].forEach((seatY, idx) => {
          const seatPt = project(tableCx + 36, seatY, 16);
          const sweep = 0.12 + 0.06 * Math.sin(state.t * 2.2 + idx * 1.4);
          ctx.fillStyle = hexToRgba(isBefore ? "#ff5b45" : "#2dce5c", sweep);
          ctx.beginPath();
          ctx.moveTo(camPt.sx, camPt.sy);
          ctx.lineTo(seatPt.sx, seatPt.sy - 14);
          ctx.lineTo(seatPt.sx, seatPt.sy + 14);
          ctx.closePath();
          ctx.fill();
        });
        // Live 3D Holographic 16-Band Audio Waveform Equalizer rising along the back horizon (y = +185)
        for (let b = 0; b < 18; b++) {
          const bx = -260 + b * 30;
          const amp = isBefore
            ? 14 + Math.abs(Math.sin(state.t * 14 + b * 2.7)) * 56
            : 12 + (Math.sin(state.t * 3.8 + b * 0.55) * 0.5 + 0.5) * 38;
          const p0 = project(bx, 190, 2);
          const p1 = project(bx, 190, 2 + amp);
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : (b % 2 === 0 ? "#2dce5c" : "#02c8ff"), 0.52);
          ctx.lineWidth = 4 * p0.scale;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
        }
      } else if (scene === "ai-datacenter") {
        // 3D Extruded Obsidian GPU Server Rack Towers with Blinking Blade LEDs + 800G Optical Floor Bus Bars
        drawSubtleBaseGrid("#3b82f6", isLight, 0.7);
        // Raised-floor glowing 800G optical backplane bus channels running horizontally across stages
        [-68, 0, 68].forEach((by, i) => {
          const a = project(-370, by, 2), b = project(370, by, 2);
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : "#02c8ff", 0.24);
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
        });
        // 3D Extruded GPU Server Rack Towers standing behind the back edge (y = +172)
        const rackXs = [-270, -180, -90, 90, 180, 270];
        rackXs.forEach((rx, ri) => {
          const rh = 68 + (ri % 2) * 18;
          draw3DBox(rx, 178, 0, 42, 26, rh,
            isLight ? "rgba(59,130,246,0.22)" : "rgba(22, 34, 62, 0.92)",
            isLight ? "rgba(30,58,138,0.16)" : "rgba(10, 16, 30, 0.94)",
            hexToRgba(isBefore ? "#ff5b45" : "#3b82f6", 0.48)
          );
          // Animated blinking GPU compute blade LED strips on each rack front
          for (let led = 0; led < 5; led++) {
            const lz = 12 + led * 11;
            const lp0 = project(rx - 13, 164, lz);
            const lp1 = project(rx + 13, 164, lz);
            const blink = Math.sin(state.t * (isBefore ? 12 : 4.2) + ri * 1.7 + led * 0.9) > (isBefore ? 0.35 : -0.3);
            ctx.strokeStyle = isBefore
              ? (blink ? "#ff4d3d" : "rgba(255,91,69,0.2)")
              : (blink ? (led === 4 ? "#2dce5c" : "#02c8ff") : "rgba(2,200,255,0.2)");
            ctx.lineWidth = 2.1;
            ctx.beginPath(); ctx.moveTo(lp0.sx, lp0.sy); ctx.lineTo(lp1.sx, lp1.sy); ctx.stroke();
          }
        });
      } else if (scene === "soc-radar") {
        // Giant Rotating 3D Tactical SOC Defense Radar Sweep + Auto-Locking Threat Blips
        const center = project(0, 0, 1);
        const maxR = 290;
        // Concentric radar range rings
        [75, 145, 215, maxR].forEach(rad => {
          const rx = rad * center.scale;
          const ry = rx * Math.max(0.28, Math.sin(state.pitch) * 0.72);
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : "#02c8ff", 0.16);
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(center.sx, center.sy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        });
        // Degree crosshairs
        for (let a = 0; a < Math.PI; a += Math.PI / 4) {
          const p0 = project(Math.cos(a) * -maxR, Math.sin(a) * -maxR, 1);
          const p1 = project(Math.cos(a) * maxR, Math.sin(a) * maxR, 1);
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : "#02c8ff", 0.1);
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
        }
        // Rotating volumetric radar sweep wedge
        const sweepAng = state.t * (isBefore ? 2.4 : 1.15);
        for (let s = 0; s < 14; s++) {
          const a0 = sweepAng - s * 0.045;
          const a1 = a0 - 0.048;
          const pA = project(Math.cos(a0) * maxR, Math.sin(a0) * maxR, 2);
          const pB = project(Math.cos(a1) * maxR, Math.sin(a1) * maxR, 2);
          ctx.fillStyle = hexToRgba(isBefore ? "#ff4d3d" : "#2dce5c", (1 - s / 14) * 0.14);
          ctx.beginPath(); ctx.moveTo(center.sx, center.sy); ctx.lineTo(pA.sx, pA.sy); ctx.lineTo(pB.sx, pB.sy); ctx.closePath(); ctx.fill();
        }
        // Radar lead line
        const lead = project(Math.cos(sweepAng) * maxR, Math.sin(sweepAng) * maxR, 2);
        ctx.strokeStyle = hexToRgba(isBefore ? "#ff4d3d" : "#2dce5c", 0.72);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(center.sx, center.sy); ctx.lineTo(lead.sx, lead.sy); ctx.stroke();
        // Threat blips on radar perimeter with locking target reticle
        [[-220, -110], [-150, 125], [160, -135], [230, 95]].forEach(([bx, by], idx) => {
          const bp = project(bx, by, 3);
          const pulse = 0.5 + 0.5 * Math.sin(state.t * 5 + idx * 1.7);
          ctx.fillStyle = hexToRgba("#ff4d3d", 0.35 + pulse * 0.55);
          ctx.beginPath(); ctx.arc(bp.sx, bp.sy, 3.2 * bp.scale, 0, Math.PI * 2); ctx.fill();
          if (!isBefore) {
            ctx.strokeStyle = hexToRgba("#02c8ff", 0.55);
            ctx.lineWidth = 1;
            const rs = 9 * bp.scale;
            ctx.strokeRect(bp.sx - rs / 2, bp.sy - rs / 2, rs, rs);
          }
        });
      } else if (scene === "ot-factory") {
        // Industrial Plant Floor + Animated Moving Conveyor/PLC Tracks + Hazard-Striped IT/OT DMZ Barrier
        drawSubtleBaseGrid("#f59e0b", isLight, 0.55);
        // Animated conveyor / fieldbus lines on the plant floor (left half)
        [-95, 0, 95].forEach(cy => {
          const a = project(-380, cy, 2), b = project(60, cy, 2);
          ctx.strokeStyle = hexToRgba("#f59e0b", 0.28);
          ctx.lineWidth = 4;
          ctx.setLineDash([12, 10]);
          ctx.lineDashOffset = -state.t * 28;
          ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
          ctx.setLineDash([]);
        });
        // Sweeping passive DPI industrial scanner bar
        const scanX = -320 + ((state.t * 75) % 360);
        const s0 = project(scanX, -155, 6), s1 = project(scanX, 155, 6);
        ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : "#02c8ff", 0.55);
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(s0.sx, s0.sy); ctx.lineTo(s1.sx, s1.sy); ctx.stroke();
        // Glowing amber/black hazard IT/OT DMZ perimeter strip between OT edge and Enterprise IT
        const dmzX = slabs.length >= 2 ? (slabs[slabs.length - 2].cx + slabs[slabs.length - 1].cx) / 2 : 120;
        const d0 = project(dmzX, -175, 2), d1 = project(dmzX, 175, 2);
        ctx.strokeStyle = isBefore ? "rgba(255, 77, 61, 0.65)" : "rgba(245, 158, 11, 0.78)";
        ctx.lineWidth = 5;
        ctx.setLineDash([9, 7]);
        ctx.beginPath(); ctx.moveTo(d0.sx, d0.sy); ctx.lineTo(d1.sx, d1.sy); ctx.stroke();
        ctx.setLineDash([]);
      } else if (scene === "telemetry-strata") {
        // 3D Stacked Full-Stack Architectural Strata Planes (Infra z=0, Net z=24, App z=48) stitched by vertical laser threads
        [0, 24, 48].forEach((sz, li) => {
          const p0 = project(-380, -168, sz), p1 = project(380, -168, sz);
          const p2 = project(380, 168, sz), p3 = project(-380, 168, sz);
          const sCol = isBefore ? "#ff5b45" : (li === 0 ? "#38bdf8" : (li === 1 ? "#a855f7" : "#f59e0b"));
          ctx.fillStyle = hexToRgba(sCol, isLight ? 0.04 : 0.035);
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = hexToRgba(sCol, isBefore ? 0.24 : 0.22);
          ctx.lineWidth = 1;
          ctx.stroke();
        });
        // Vertical correlation laser threads stitching all 3 strata together in With Cisco mode
        if (!isBefore) {
          [-260, -120, 40, 190, 310].forEach((lx, i) => {
            const ly = Math.sin(i * 1.9) * 95;
            const b = project(lx, ly, 0), t = project(lx, ly, 58);
            ctx.strokeStyle = hexToRgba("#02c8ff", 0.35);
            ctx.setLineDash([3, 4]);
            ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(t.sx, t.sy); ctx.stroke();
            ctx.setLineDash([]);
          });
        }
      } else if (scene === "quantum-lattice") {
        // Rotating 3D Quantum Entanglement Lattice Rings encircling the cryptographic stages
        drawSubtleBaseGrid("#22d3ee", isLight, 0.45);
        for (let r = 0; r < 3; r++) {
          const rx = 250 + r * 68;
          const rot = state.t * (0.35 + r * 0.14) * (r % 2 === 0 ? 1 : -1);
          ctx.beginPath();
          for (let i = 0; i <= 48; i++) {
            const ang = (i / 48) * Math.PI * 2 + rot;
            const px = Math.cos(ang) * rx;
            const py = Math.sin(ang) * (138 + r * 24);
            const pz = 22 + Math.sin(ang * 3 + state.t * 1.6) * 20;
            const pt = project(px, py, pz);
            i === 0 ? ctx.moveTo(pt.sx, pt.sy) : ctx.lineTo(pt.sx, pt.sy);
          }
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff5b45" : (r === 1 ? "#a855f7" : "#22d3ee"), isBefore ? 0.28 : 0.34);
          ctx.lineWidth = 1.35;
          if (isBefore) ctx.setLineDash([5, 7]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        // zero-trust-vault: Cryptographic Hex Floor Matrix
        drawSubtleBaseGrid(col, isLight, 0.55);
        const hexR = 38;
        for (let hx = -340; hx <= 340; hx += hexR * 1.7) {
          for (let hy = -135; hy <= 135; hy += hexR * 1.55) {
            ctx.beginPath();
            for (let v = 0; v < 6; v++) {
              const ang = (v / 6) * Math.PI * 2;
              const pt = project(hx + Math.cos(ang) * 18, hy + Math.sin(ang) * 18, 1);
              v === 0 ? ctx.moveTo(pt.sx, pt.sy) : ctx.lineTo(pt.sx, pt.sy);
            }
            ctx.closePath();
            ctx.strokeStyle = hexToRgba(col, isLight ? 0.1 : 0.12);
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      }
    }

    function drawBespokeWorldOverlay(scene, accent, isLight, isBefore) {
      const col = isBefore ? "#ff5b45" : accent;

      // Foreground 3D Vertical Hexagonal Cryptographic Laser Inspection Curtain for zero-trust-vault
      if (scene === "zero-trust-vault" && slabs.length >= 2) {
        const defIdx = Math.min(slabs.length - 1, spec.sim?.defenderStage ?? 1);
        const wallX = slabs[defIdx].cx - slabs[defIdx].w * 0.54;
        const b0 = project(wallX, -140, 6), b1 = project(wallX, 140, 6);
        const t0 = project(wallX, -140, 102), t1 = project(wallX, 140, 102);

        const grad = ctx.createLinearGradient(b0.sx, b0.sy, t0.sx, t0.sy);
        grad.addColorStop(0, hexToRgba(isBefore ? "#ff4d3d" : "#a855f7", isBefore ? 0.12 : 0.2));
        grad.addColorStop(0.5, hexToRgba(isBefore ? "#ff4d3d" : "#02c8ff", isBefore ? 0.06 : 0.14));
        grad.addColorStop(1, "rgba(2, 200, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(b0.sx, b0.sy); ctx.lineTo(b1.sx, b1.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t0.sx, t0.sy); ctx.closePath(); ctx.fill();

        // Horizontal laser scan lines pulsing vertically across the inspection curtain
        for (let z = 18; z <= 92; z += 18) {
          const zShift = z + ((state.t * 22) % 18);
          const l0 = project(wallX, -140, zShift), l1 = project(wallX, 140, zShift);
          ctx.strokeStyle = hexToRgba(isBefore ? "#ff4d3d" : "#c084fc", isBefore ? 0.35 : 0.45);
          ctx.lineWidth = 1.1;
          if (isBefore) ctx.setLineDash([4, 9]);
          ctx.beginPath(); ctx.moveTo(l0.sx, l0.sy); ctx.lineTo(l1.sx, l1.sy); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Foreground Crimson Harvest-Now-Decrypt-Later Siphon Beam in Before Cisco mode on quantum-lattice
      if (scene === "quantum-lattice" && isBefore) {
        const apex = project(0, -10, 145);
        const tgt1 = project(-90, 0, 42), tgt2 = project(90, 0, 42);
        const hg = ctx.createLinearGradient(apex.sx, apex.sy, tgt1.sx, tgt1.sy);
        hg.addColorStop(0, "rgba(255, 59, 48, 0.42)");
        hg.addColorStop(1, "rgba(255, 59, 48, 0.02)");
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(apex.sx, apex.sy); ctx.lineTo(tgt1.sx, tgt1.sy); ctx.lineTo(tgt2.sx, tgt2.sy); ctx.closePath(); ctx.fill();
      }

      // Sleek Live Domain Telemetry Mini-Widget (top-left by default; auto-slides top-right when live sim HUD opens!)
      const kpi = spec.kpi;
      if (!kpi) return;
      const boxW = 216, boxH = 52;
      const bx = state.w - boxW - 12;
      const by = 28;
      drawRoundedRect(ctx, bx, by, boxW, boxH, 11);
      ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(7, 11, 18, 0.88)";
      ctx.fill();
      ctx.strokeStyle = isBefore ? "rgba(255, 91, 69, 0.52)" : hexToRgba(accent, 0.4);
      ctx.lineWidth = 1;
      ctx.stroke();

      // World badge tag + live metric readout (cleanly bounded left of mini-graph)
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = "700 8px Inter, system-ui, sans-serif";
      ctx.fillStyle = isBefore ? "#f87171" : accent;
      const rawTag = spec.sceneMeta?.tag || "LIVE ARCHITECTURE";
      ctx.fillText(rawTag.length > 26 ? rawTag.slice(0, 25) + "…" : rawTag, bx + 10, by + 7, boxW - 20);

      ctx.font = "700 13.5px Inter, system-ui, sans-serif";
      ctx.fillStyle = isBefore ? "#ff6b57" : (isLight ? "#0f172a" : "#ffffff");
      const valText = isBefore ? kpi.beforeVal : kpi.withVal;
      ctx.fillText(valText, bx + 10, by + 19, boxW - 76);

      ctx.font = "500 9px Inter, system-ui, sans-serif";
      ctx.fillStyle = isLight ? "#64748b" : "#8b99ad";
      ctx.fillText(`${kpi.label} · ${kpi.unit}`, bx + 10, by + 36, boxW - 76);

      // Animated live micro-graph on right side of telemetry widget (unique per scene meter!)
      const gx = bx + boxW - 62, gy = by + 19, gw = 52, gh = 24;
      const meter = spec.sceneMeta?.meter || "wave";
      if (meter === "eq" || meter === "gpu" || meter === "rf") {
        // Animated vertical bar spectrum / GPU utilization / RF bars
        const bars = 7;
        for (let i = 0; i < bars; i++) {
          const frac = isBefore
            ? (meter === "gpu" ? 0.25 + 0.25 * Math.abs(Math.sin(state.t * 8 + i)) : 0.3 + 0.7 * Math.abs(Math.sin(state.t * 11 + i * 2.1)))
            : (meter === "gpu" ? 0.82 + 0.16 * Math.sin(state.t * 3 + i * 0.8) : 0.45 + 0.45 * Math.abs(Math.sin(state.t * 3.5 + i * 0.7)));
          const bh = Math.max(4, gh * frac);
          ctx.fillStyle = isBefore ? "#ff5b45" : (i === bars - 1 ? "#2dce5c" : accent);
          drawRoundedRect(ctx, gx + i * 7.8, gy + gh - bh, 5, bh, 2);
          ctx.fill();
        }
      } else if (meter === "radar") {
        // Mini spinning radar scope
        const rcx = gx + gw / 2, rcy = gy + gh / 2, rr = 12;
        ctx.strokeStyle = hexToRgba(col, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(rcx, rcy, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(rcx, rcy, rr * 0.5, 0, Math.PI * 2); ctx.stroke();
        const a = state.t * 2.8;
        ctx.strokeStyle = isBefore ? "#ff4d3d" : "#2dce5c";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(rcx, rcy); ctx.lineTo(rcx + Math.cos(a) * rr, rcy + Math.sin(a) * rr); ctx.stroke();
      } else {
        // Live scrolling oscilloscope waveform (smooth flatline in With Cisco, jagged spike in Before!)
        ctx.beginPath();
        for (let px = 0; px <= gw; px += 3) {
          const phase = state.t * (isBefore ? 12 : 4.2) + px * 0.18;
          const yOff = isBefore
            ? Math.sin(phase) * 9 + Math.cos(phase * 2.3) * 4
            : Math.sin(phase) * 3.2;
          const py = gy + gh / 2 + yOff;
          px === 0 ? ctx.moveTo(gx + px, py) : ctx.lineTo(gx + px, py);
        }
        ctx.strokeStyle = isBefore ? "#ff5b45" : "#2dce5c";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Hit-test 3D projected nodes
    function hitTest(mx, my) {
      let best = null, bestDist = Infinity;
      for (const nd of nodes) {
        const dx = mx - nd.sx, dy = my - nd.sy;
        if (nd.isEnv) {
          if (Math.abs(dx) < 68 * nd.scale && Math.abs(dy) < 24 * nd.scale) {
            const d = Math.hypot(dx, dy);
            if (d < bestDist) { bestDist = d; best = nd; }
          }
        } else {
          const d = Math.hypot(dx, dy);
          if (d < 29 * nd.scale && d < bestDist) { bestDist = d; best = nd; }
        }
      }
      return best;
    }

    // Pointer interaction: smooth drag-to-orbit + hover tooltip + click-to-inspect
    function onPointerDown(ev) {
      state.dragging = true;
      state.dragMoved = false;
      state.dragStartX = ev.clientX;
      state.dragStartY = ev.clientY;
      state.lastMouseX = ev.clientX;
      state.lastMouseY = ev.clientY;
      canvas.classList.add("is-dragging");
    }
    function onPointerMove(ev) {
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;

      if (state.dragging) {
        const dx = ev.clientX - state.lastMouseX;
        const dy = ev.clientY - state.lastMouseY;
        state.lastMouseX = ev.clientX;
        state.lastMouseY = ev.clientY;
        if (Math.hypot(ev.clientX - state.dragStartX, ev.clientY - state.dragStartY) > 4) {
          state.dragMoved = true;
        }
        state.targetYaw = Math.max(-0.62, Math.min(0.62, state.targetYaw + dx * 0.0052));
        state.targetPitch = Math.max(0.22, Math.min(1.12, state.targetPitch + dy * 0.0046));
        updateTooltip(null);
        return;
      }

      const hit = hitTest(mx, my);
      const nextId = hit ? hit.id : null;
      if (nextId !== state.hoveredId) {
        state.hoveredId = nextId;
        canvas.style.cursor = hit ? (hit.isEnv ? "default" : "pointer") : "grab";
        updateTooltip(hit);
        if (typeof onHoverFamily === "function") onHoverFamily(hit && !hit.isEnv ? hit.familyId : null);
      } else if (hit) {
        updateTooltip(hit);
      }
    }
    function onPointerUp(ev) {
      if (!state.dragging) return;
      state.dragging = false;
      canvas.classList.remove("is-dragging");
      if (!state.dragMoved) {
        const rect = canvas.getBoundingClientRect();
        const hit = hitTest(ev.clientX - rect.left, ev.clientY - rect.top);
        if (hit && !hit.isEnv && typeof onSelectFamily === "function") {
          onSelectFamily(hit.familyId);
        }
      }
    }
    function onPointerLeave() {
      state.dragging = false;
      canvas.classList.remove("is-dragging");
      if (state.hoveredId) {
        state.hoveredId = null;
        updateTooltip(null);
        if (typeof onHoverFamily === "function") onHoverFamily(null);
      }
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);
    resize();

    // Main 60fps animation loop
    let lastTs = performance.now();
    function tick(now) {
      if (state.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      state.t += dt;
      renderFrame(dt);
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);

    // Public controller API wired to Blueprint header & walkthrough controls
    const api = {
      setMode(mode) {
        state.mode = mode === "before" ? "before" : "with";
        hostCard.setAttribute("data-bp-mode", state.mode);
        updateHud();
      },
      toggleSim() {
        state.simActive = !state.simActive;
        state.simTimer = 0;
        state.simStats = { packets: 0, blocked: 0, dropped: 0 };
        // Clear old threat bolts when stopping
        if (!state.simActive) {
          for (let i = packets.length - 1; i >= 0; i--) {
            if (packets[i].threat) packets.splice(i, 1);
          }
        } else {
          // Immediately launch an initial wave so response is instantaneous!
          const srcEdges = edges.filter(e => e.src.tierIdx <= 1);
          (srcEdges.length ? srcEdges : edges).slice(0, 3).forEach((e, idx) => {
            packets.push({ edge: e, t: idx * 0.08, speed: 0.56, threat: true, alive: true });
          });
        }
        updateHud();
        return state.simActive;
      },
      toggleCamera3D() {
        state.view3d = !state.view3d;
        if (state.view3d) {
          state.targetYaw = -0.09;
          state.targetPitch = 0.78;
        } else {
          state.targetYaw = 0;
          state.targetPitch = 1.32;
        }
        return state.view3d;
      },
      setStage(idx) {
        state.activeStage = idx;
        if (idx >= 0 && slabs[idx]) {
          // Gently pan camera toward the selected stage
          const frac = colCount > 1 ? (idx / (colCount - 1)) - 0.5 : 0;
          state.targetYaw = -frac * 0.28;
          slabs[idx].nodes.forEach(nd => spawnRipple(nd, nd.col, 46, true));
        } else {
          state.targetYaw = state.view3d ? -0.11 : 0;
        }
      },
      setExternalFocus(fid) {
        state.externalFocusId = fid || null;
      },
      destroy() {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        if (state.walkTimer) clearInterval(state.walkTimer);
        if (ro) ro.disconnect();
        canvas.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        canvas.removeEventListener("pointerleave", onPointerLeave);
      }
    };

    activeInstance = api;
    return api;
  }

  function unmountActive() {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }
  }

  window.__cpnBlueprint3D = { mount, unmountActive };
})();
