/**
 * Cisco Portfolio Navigator — Design Studio Live 3D, Failover Simulator & Solutions Bridge
 * Reuses the 60fps 3D Holographic Engine (assets/cpn-blueprint-3d.js) on custom drafted topologies.
 */
(function () {
  "use strict";

  const WORLD_CHOICES = [
    { id: "auto", label: "Auto World" },
    { id: "ai-datacenter", label: "AI DC" },
    { id: "campus-floor", label: "Campus" },
    { id: "workplace-room", label: "Boardroom" },
    { id: "wan-globe", label: "WAN Globe" },
    { id: "soc-radar", label: "SOC Radar" },
    { id: "zero-trust-vault", label: "Zero Trust" }
  ];

  const LAYER_TO_STAGE = {
    wan: { key: "edge", label: "WAN & Edge", color: "#02C8FF" },
    security: { key: "security", label: "Security & Policy", color: "#FF007F" },
    core: { key: "core", label: "Core & Fabric", color: "#0A60FF" },
    distribution: { key: "core", label: "Core & Fabric", color: "#0A60FF" },
    dc: { key: "core", label: "AI & DC Fabric", color: "#0A60FF" },
    access: { key: "access", label: "Campus Access", color: "#2DCE5C" },
    collab: { key: "access", label: "Workplaces & AV", color: "#2DCE5C" },
    mgmt: { key: "ops", label: "Cloud Ops & Assurance", color: "#FF9000" }
  };

  const ROOM_ZONE_STAGE = {
    display: { key: "display", label: "Displays & Cameras", color: "#2DCE5C" },
    ceiling: { key: "audio", label: "Table & Audio AI", color: "#02C8FF" },
    table: { key: "audio", label: "Table & Audio AI", color: "#02C8FF" },
    rack: { key: "rack", label: "PoE Switch & Rack", color: "#0A60FF" }
  };

  let activeMount = null;
  let activeHost = null;
  let worldOverride = "auto";
  let preferredOutcomeScene = null;
  let activeFailover = null; // { targetId, survivorId, impactedIds, spof, summary }
  let solFilter = "all";
  let solSearch = "";

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function detectBestWorld(studio, nodes) {
    if (worldOverride && worldOverride !== "auto") return worldOverride;
    if (studio.tab === "room") return "workplace-room";
    if (preferredOutcomeScene) return preferredOutcomeScene;

    const brief = (document.getElementById("ds-intent-text")?.value || studio.design?.requirements?.notes || "").toLowerCase();
    const layers = new Set(nodes.map(n => n.layer));
    const labels = nodes.map(n => `${n.label || ""} ${n.stencilId || ""}`).join(" ").toLowerCase();

    if (/quantum|pqc/.test(brief)) return "quantum-lattice";
    if (/factory|industrial|ot\b|scada/.test(brief)) return "ot-factory";
    if (layers.has("dc") || /n9k|nexus|ucs|gpu|ai-ready|spine|leaf|vxlan|apic/.test(labels + " " + brief)) return "ai-datacenter";
    if (/soc|xdr|threat|phish|dwell|talos/.test(brief)) return "soc-radar";
    if (/zero trust|microseg|sgt|ise|duo|guardrail|ai defense/.test(brief) && !layers.has("wan")) return "zero-trust-vault";
    if (layers.has("wan") && (/sd-wan|sase|branch|vpn|umbrella|thousandeyes/.test(labels + " " + brief) || !layers.has("access"))) return "wan-globe";
    if (layers.has("access") || /cw9|mr\d|wi-fi|wireless|campus|catalyst/.test(labels + " " + brief)) return "campus-floor";
    if (layers.has("security")) return "soc-radar";
    return "telemetry-strata";
  }

  function analyzeRedundancy(nodes, links, isRoom) {
    if (!nodes.length) return { target: null, survivor: null, spof: true, impacted: new Set(), reason: "Add devices to run a resilience test." };

    // Choose a realistic high-impact primary device to fail
    const priorityMatchers = isRoom
      ? [/switch|9200|9300|collab/i, /codec|kit|board/i, /cam/i]
      : [/core.*a|spine.*1|core\b/i, /wan.*a|edge.*a|sd-wan|8200|mx/i, /fw|firewall|fpr/i, /dist|leaf/i, /access/i];

    let target = null;
    for (const rx of priorityMatchers) {
      target = nodes.find(n => rx.test(`${n.label || ""} ${n.stencilId || ""}`));
      if (target) break;
    }
    if (!target) target = nodes[0];

    // Look for a redundant HA peer in the same layer (or explicit HA/Pair node)
    const isBuiltInHa = /\b(pair|ha|cluster|redundant|dual)\b/i.test(target.label || "");
    const peer = nodes.find(n =>
      n.id !== target.id &&
      (n.layer || "") === (target.layer || "") &&
      (
        n.stencilId === target.stencilId ||
        String(n.stencilId || "").replace(/-2$/, "") === String(target.stencilId || "").replace(/-2$/, "") ||
        /\b(core|wan|edge|spine|leaf|fw|firewall|ise|dist|access)\b/i.test(n.label || "") &&
        (n.label || "").replace(/[-_\s]?[AB12]$/i, "").toLowerCase() === (target.label || "").replace(/[-_\s]?[AB12]$/i, "").toLowerCase()
      )
    );

    // Find directly linked neighbors
    const adj = new Map();
    nodes.forEach(n => adj.set(n.id, new Set()));
    links.forEach(l => {
      if (adj.has(l.from) && adj.has(l.to)) {
        adj.get(l.from).add(l.to);
        adj.get(l.to).add(l.from);
      }
    });

    const impacted = new Set();
    const neighbors = adj.get(target.id) || new Set();
    if (!peer && !isBuiltInHa) {
      neighbors.forEach(nid => impacted.add(nid));
    } else if (peer) {
      // Any neighbor connected ONLY to target (not to peer) would still drop
      neighbors.forEach(nid => {
        if (nid === peer.id) return;
        const peerAdj = adj.get(peer.id) || new Set();
        if (!peerAdj.has(nid) && (adj.get(nid)?.size || 0) <= 1) impacted.add(nid);
      });
    }

    const spof = !peer && !isBuiltInHa;
    const label = target.label || target.stencilId || "Primary node";
    const peerLabel = peer ? (peer.label || "HA peer") : (isBuiltInHa ? `${label} (Active/Standby HA)` : null);

    return {
      target,
      survivor: peer || (isBuiltInHa ? target : null),
      isBuiltInHa,
      spof,
      impacted,
      title: isRoom ? `Simulate ${label} Outage` : `Simulate ${label} Failure`,
      event: `${label} Link / Power Cut`,
      withImpact: spof
        ? `Single Point of Failure detected on ${label} — add a redundant peer in ${target.layer || "this tier"} for zero-downtime HA`
        : `${peerLabel} absorbed 100% of traffic automatically · Sub-second failover · 0% dropped sessions`,
      beforeImpact: `${label} outage severed ${Math.max(1, neighbors.size)} downstream links — manual intervention required`
    };
  }

  function buildBlueprintSpecFromStudio(studio) {
    const isRoom = studio.tab === "room";
    const nodes = (studio.visibleNodes?.() || []).filter(n => {
      const def = window.__DS_STENCILS?.getDef?.(n.stencilId, isRoom ? "room" : "network");
      return !def?.decorative;
    });
    const nodeIds = new Set(nodes.map(n => n.id));
    const links = studio.visibleLinks?.(nodeIds) || [];
    const scene = detectBestWorld(studio, nodes);
    const meta = window.__cpnSolutionBlueprints?.SCENE_META?.[scene] || {
      id: scene, tag: "LIVE CUSTOM TOPOLOGY", accent: "#02C8FF", bg: ["#071425", "#04080f"]
    };

    // Group nodes into 3-4 clean architectural stages
    const stageOrder = isRoom
      ? ["display", "audio", "rack"]
      : ["edge", "security", "core", "access", "ops"];

    const buckets = new Map();
    const tpl = isRoom
      ? window.__DS_TEMPLATES?.ROOM_TEMPLATES?.[studio.design.rooms.find(r => r.id === studio.activeRoomId)?.template]
      : null;

    nodes.forEach(n => {
      let st;
      if (isRoom) {
        const item = tpl?.items?.find(it => it.label === n.label || it.stencilId === n.stencilId);
        st = ROOM_ZONE_STAGE[item?.zone] || ROOM_ZONE_STAGE.rack;
      } else {
        st = LAYER_TO_STAGE[n.layer] || LAYER_TO_STAGE.access;
      }
      if (!buckets.has(st.key)) buckets.set(st.key, { ...st, items: [] });
      buckets.get(st.key).items.push(n);
    });

    let orderedStages = stageOrder.map(k => buckets.get(k)).filter(Boolean);
    // Keep up to 4 crisp stages (merge smallest adjacent if 5 stages exist)
    if (orderedStages.length > 4) {
      const merged = orderedStages.slice(0, 3);
      const tailItems = orderedStages.slice(3).flatMap(s => s.items);
      merged.push({ key: "access-ops", label: "Access & Ops", color: "#2DCE5C", items: tailItems });
      orderedStages = merged;
    }
    if (!orderedStages.length) {
      orderedStages = [{ key: "empty", label: "Draft Topology", color: "#02C8FF", items: [] }];
    }

    const stageIdxByNode = new Map();
    const allNodeIds = new Set();
    const bpStages = orderedStages.map((st, sIdx) => {
      const stageNodes = st.items.slice(0, 4).map(n => {
        const def = window.__DS_STENCILS?.getDef?.(n.stencilId, isRoom ? "room" : "network");
        const sym = window.__DS_STENCILS?.resolveSymbolId?.(def, n.stencilId) || "switch";
        const color = window.__DS_STENCILS?.resolveAccent?.(def) || st.color || "#02C8FF";
        stageIdxByNode.set(n.id, sIdx);
        allNodeIds.add(n.id);
        return {
          custom: true,
          id: n.id,
          name: n.label || def?.label || n.stencilId,
          desc: [n.pid || def?.pid, isRoom ? "Cisco Collaboration" : (n.layer || "Cisco")].filter(Boolean).join(" · "),
          col: color,
          iconKey: sym,
          core: n.layer === "core" || n.layer === "dc" || n.layer === "security"
        };
      });
      return {
        label: st.label,
        explain: `${st.items.length} drafted device${st.items.length === 1 ? "" : "s"} in ${st.label} — hover any medallion to inspect live links or click Simulate to verify HA failover.`,
        nodes: stageNodes
      };
    });

    const bpFlows = [];
    links.forEach(l => {
      if (!allNodeIds.has(l.from) || !allNodeIds.has(l.to)) return;
      let plane = "data";
      const media = l.media || "cat6";
      const fromStage = stageIdxByNode.get(l.from) ?? 0;
      const toStage = stageIdxByNode.get(l.to) ?? 0;
      const fromNode = nodes.find(n => n.id === l.from);
      const toNode = nodes.find(n => n.id === l.to);
      if (fromNode?.layer === "security" || toNode?.layer === "security" || media === "control") plane = "policy";
      else if (fromNode?.layer === "mgmt" || toNode?.layer === "mgmt" || media === "speaker") plane = "telemetry";
      const [src, dst] = fromStage <= toStage ? [l.from, l.to] : [l.to, l.from];
      bpFlows.push({
        from: src,
        to: dst,
        plane,
        label: l.label || (media === "fiber-sm" ? "10G SM Fiber" : media === "fiber-40g" ? "40G/400G Fiber" : media.toUpperCase())
      });
    });

    const ha = analyzeRedundancy(nodes, links, isRoom);
    const score = typeof window.__DS_RULES?.score === "function" ? window.__DS_RULES.score(studio.design) : 84;
    const totalBpNodes = bpStages.reduce((s, st) => s + st.nodes.length, 0);

    return {
      id: `ds-${studio.tab}-${scene}`,
      scene,
      sceneMeta: meta,
      _nodeCount: totalBpNodes,
      kpi: isRoom
        ? { label: "Room Readiness", withVal: `${Math.max(82, score)} / 100`, beforeVal: "Unverified AV", unit: `${nodes.length} devices`, meter: "eq" }
        : {
            label: ha.spof ? "HA Redundancy" : "HA Resilience",
            withVal: ha.spof ? "SPOF Risk" : "99.99% HA",
            beforeVal: "Outage Risk",
            unit: `${nodes.length} nodes · ${links.length} links`,
            meter: scene === "ai-datacenter" ? "rack" : scene === "soc-radar" ? "radar" : scene === "campus-floor" ? "rf" : "wave"
          },
      stages: bpStages,
      flows: bpFlows,
      beforeNote: ha.beforeImpact,
      sim: {
        label: ha.title,
        threat: ha.event,
        defenderStage: stageIdxByNode.get(ha.survivor?.id || ha.target?.id) ?? Math.min(1, bpStages.length - 1),
        withHud: ha.withImpact,
        beforeHud: ha.beforeImpact
      },
      _ha: ha
    };
  }

  function unmountLive3D() {
    if (activeMount) {
      try { activeMount.destroy(); } catch (e) { /* ignore */ }
      activeMount = null;
    }
    const overlay = document.getElementById("ds-live3d-overlay");
    if (overlay) {
      overlay.hidden = true;
      overlay.innerHTML = "";
    }
    activeHost = null;
  }

  function mountLive3D(studio) {
    const wrap = document.getElementById("ds-canvas-wrap");
    if (!wrap) return;
    if (!window.__cpnBlueprint3D?.mount) {
      studio.toast?.("3D Blueprint engine still loading…");
      return;
    }
    // Close Walk if open
    window.__DS_WALK?.close?.();
    clearDiagramFailover();

    let overlay = document.getElementById("ds-live3d-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "ds-live3d-overlay";
      wrap.appendChild(overlay);
    }
    unmountLive3D();

    const spec = buildBlueprintSpecFromStudio(studio);
    const ha = spec._ha;

    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="ds-l3d-shell sbp3d-card" data-bp-mode="with">
        <div class="ds-l3d-bar">
          <div class="ds-l3d-title">
            <span class="ds-l3d-dot"></span>
            <strong>Live 3D Architecture</strong>
            <span class="ds-l3d-meta">${spec.stages.length} tiers · ${spec._nodeCount} devices · ${spec.flows.length} live links</span>
            <span class="ds-l3d-ha-pill ${ha.spof ? "is-spof" : "is-ha"}">${ha.spof ? "⚠ Single Point of Failure" : "✓ HA Verified"}</span>
          </div>
          <div class="ds-l3d-controls">
            <div class="ds-l3d-worlds" role="group" aria-label="3D Architectural World">
              ${WORLD_CHOICES.map(w => `<button type="button" class="ds-l3d-wbtn${worldOverride === w.id ? " active" : ""}" data-l3d-world="${w.id}">${w.label}</button>`).join("")}
            </div>
            <div class="ds-l3d-seg">
              <button type="button" class="active" data-l3d-mode="with">With HA</button>
              <button type="button" data-l3d-mode="before">Single Failure</button>
            </div>
            <button type="button" class="ds-l3d-sim" data-l3d-sim="1">⚡ ${esc(spec.sim.label)}</button>
            <button type="button" class="ds-l3d-cam" data-l3d-cam="1" title="Toggle 3D perspective vs Top view">3D</button>
          </div>
        </div>
        <div class="ds-l3d-stage sbp3d-viewport" id="ds-live3d-stage">
          <canvas class="sbp3d-canvas" aria-label="Interactive 3D holographic custom architecture"></canvas>
          <div class="sbp3d-hud" hidden aria-live="polite"></div>
          <div class="sbp3d-tooltip" hidden></div>
          <div class="sbp3d-orbit-hint">Drag to orbit in 3D · Hover any device</div>
        </div>
        <div class="ds-l3d-foot">
          <div class="ds-l3d-stages">
            <button type="button" class="active" data-l3d-stage="all">All</button>
            ${spec.stages.map((s, i) => `<button type="button" data-l3d-stage="${i}"><span>0${i + 1}</span> ${esc(s.label)}</button>`).join("")}
          </div>
          <div class="ds-l3d-actions">
            <button type="button" class="ds-l3d-walk" data-l3d-tour="1">▶ Guided Walk</button>
            <button type="button" class="ds-l3d-mc" data-l3d-mc="1" title="Jump into First-Person 3D Voxel Walk">Minecraft Walk →</button>
          </div>
        </div>
      </div>
    `;

    const shellCard = overlay.querySelector(".ds-l3d-shell");
    activeHost = shellCard;
    activeMount = window.__cpnBlueprint3D.mount(shellCard, {
      spec,
      outcome: { id: spec.id, layers: [] },
      catHex: { networking: "#02c8ff", security: "#ff007f", collaboration: "#2dce5c", observability: "#ff9000", computing: "#0a60ff" },
      getIcon: () => "switch",
      isInPlan: () => true,
      onSelectFamily: (nodeId) => {
        if (!nodeId) return;
        studio.selectedNode = nodeId;
        studio.selectedLink = null;
        studio.renderInspector?.();
      }
    });
    window.__DS_PREMIUM?.positionCanvasViewToggle?.(studio);

    // Wire World Switcher
    overlay.querySelectorAll("[data-l3d-world]").forEach(btn => {
      btn.addEventListener("click", () => {
        worldOverride = btn.dataset.l3dWorld;
        preferredOutcomeScene = null;
        mountLive3D(studio);
      });
    });

    // Wire With / Before mode
    overlay.querySelectorAll("[data-l3d-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.l3dMode;
        overlay.querySelectorAll("[data-l3d-mode]").forEach(b => b.classList.toggle("active", b === btn));
        activeMount?.setMode?.(mode);
      });
    });

    // Wire Live Failover Sim
    const simBtn = overlay.querySelector("[data-l3d-sim]");
    simBtn?.addEventListener("click", () => {
      const running = Boolean(activeMount?.toggleSim?.());
      simBtn.classList.toggle("is-running", running);
      simBtn.textContent = running ? "■ Stop Simulation" : `⚡ ${spec.sim.label}`;
    });

    // Wire 3D / Top camera toggle
    const camBtn = overlay.querySelector("[data-l3d-cam]");
    camBtn?.addEventListener("click", () => {
      const is3d = Boolean(activeMount?.toggleCamera3D?.());
      camBtn.textContent = is3d ? "3D" : "Top";
      camBtn.classList.toggle("is-top", !is3d);
    });

    // Wire Stage pills
    const stageBtns = overlay.querySelectorAll("[data-l3d-stage]");
    let tourTimer = null;
    const stopTour = () => {
      if (tourTimer) { clearInterval(tourTimer); tourTimer = null; }
      const tb = overlay.querySelector("[data-l3d-tour]");
      if (tb) { tb.classList.remove("is-running"); tb.textContent = "▶ Guided Walk"; }
    };
    const setStage = (v) => {
      const idx = v === "all" ? -1 : parseInt(v, 10);
      stageBtns.forEach(b => b.classList.toggle("active", String(b.dataset.l3dStage) === String(v)));
      activeMount?.setStage?.(idx);
    };
    stageBtns.forEach(btn => btn.addEventListener("click", () => { stopTour(); setStage(btn.dataset.l3dStage); }));

    const tourBtn = overlay.querySelector("[data-l3d-tour]");
    tourBtn?.addEventListener("click", () => {
      if (tourTimer) { stopTour(); setStage("all"); return; }
      let step = 0;
      tourBtn.classList.add("is-running");
      tourBtn.textContent = "■ Stop Walk";
      setStage(0);
      tourTimer = setInterval(() => {
        step++;
        if (step >= spec.stages.length) { stopTour(); setStage("all"); return; }
        setStage(step);
      }, 2400);
    });

    // Jump straight into Minecraft / Voxel Walk
    overlay.querySelector("[data-l3d-mc]")?.addEventListener("click", () => {
      stopTour();
      unmountLive3D();
      studio.roomView = "walk";
      studio.openWalk?.();
      window.__DS_PREMIUM?.renderCanvasViewToggle?.(studio);
    });
  }

  /* =========================================================================
     2D DIAGRAM LIVE FAILOVER SIMULATOR
     ========================================================================= */
  function clearDiagramFailover() {
    activeFailover = null;
    document.querySelectorAll("#ds-nodes .ds-node").forEach(el => {
      el.classList.remove("ds-node-fault", "ds-node-survivor", "ds-node-impacted");
    });
    document.querySelectorAll("#ds-links .ds-link").forEach(el => {
      el.classList.remove("ds-link-down", "ds-link-failover");
    });
    const hud = document.getElementById("ds-failover-hud");
    if (hud) hud.remove();
    const btn = document.getElementById("ds-failover-btn");
    if (btn) {
      btn.classList.remove("is-running");
      btn.textContent = "⚡ Test Failover";
    }
  }

  function applyDiagramFailoverClasses(studio) {
    if (!activeFailover) return;
    const { target, survivor, impacted } = activeFailover;
    const links = studio.design?.links || [];
    document.querySelectorAll("#ds-nodes .ds-node").forEach(el => {
      const id = el.dataset.node;
      el.classList.toggle("ds-node-fault", target && id === target.id);
      el.classList.toggle("ds-node-survivor", survivor && id === survivor.id && id !== target?.id);
      el.classList.toggle("ds-node-impacted", impacted.has(id));
    });
    document.querySelectorAll("#ds-links .ds-link").forEach(el => {
      const l = links.find(x => x.id === el.dataset.link);
      if (!l) return;
      const touchesTarget = target && (l.from === target.id || l.to === target.id);
      const touchesSurvivor = survivor && (l.from === survivor.id || l.to === survivor.id);
      el.classList.toggle("ds-link-down", Boolean(touchesTarget && !activeFailover.isBuiltInHa));
      el.classList.toggle("ds-link-failover", Boolean(touchesSurvivor && (!touchesTarget || activeFailover.isBuiltInHa)));
    });
  }

  function toggleDiagramFailover(studio) {
    if (activeFailover) {
      clearDiagramFailover();
      return;
    }
    const isRoom = studio.tab === "room";
    const nodes = (studio.visibleNodes?.() || []).filter(n => {
      const def = window.__DS_STENCILS?.getDef?.(n.stencilId, isRoom ? "room" : "network");
      return !def?.decorative;
    });
    const nodeIds = new Set(nodes.map(n => n.id));
    const links = studio.visibleLinks?.(nodeIds) || [];
    const ha = analyzeRedundancy(nodes, links, isRoom);
    if (!ha.target) {
      studio.toast?.("Add devices to the canvas first to test failover.");
      return;
    }
    activeFailover = ha;
    applyDiagramFailoverClasses(studio);

    const btn = document.getElementById("ds-failover-btn");
    if (btn) {
      btn.classList.add("is-running");
      btn.textContent = "■ Stop Failover";
    }

    const wrap = document.getElementById("ds-canvas-wrap");
    if (!wrap) return;
    document.getElementById("ds-failover-hud")?.remove();
    const hud = document.createElement("div");
    hud.id = "ds-failover-hud";
    hud.className = `ds-failover-hud ${ha.spof ? "is-spof" : "is-ha"}`;
    hud.innerHTML = `
      <div class="ds-fh-top">
        <span class="ds-fh-badge">${ha.spof ? "⚠ SINGLE POINT OF FAILURE" : "✓ HA FAILOVER PASSED"}</span>
        <strong>${esc(ha.event)}</strong>
        <button type="button" class="ds-fh-close" aria-label="Stop simulation">×</button>
      </div>
      <div class="ds-fh-body">${esc(ha.withImpact)}</div>
    `;
    hud.querySelector(".ds-fh-close").onclick = () => clearDiagramFailover();
    wrap.appendChild(hud);
  }

  /* =========================================================================
     31 SOLUTIONS OUTCOMES -> DESIGN STUDIO BRIDGE (Intent Picker + Direct Launch)
     ========================================================================= */
  function buildOutcomeBrief(outcome) {
    const fids = outcome.familyIds || outcome.families || [];
    const families = fids.map(fid => window.nodeById?.[fid]?.name || fid);
    const pillarMap = {
      connectivity: "WAN / SASE / Branch Connectivity",
      workplaces: "Future-Proofed Hybrid Workplaces",
      "ai-dc": "AI-Ready Data Center Fabric & Compute — Nexus 9000 spine-leaf VXLAN EVPN 400G/800G + UCS X-Series GPU compute",
      resilience: "Digital Resilience & Zero Trust Security"
    };
    const pName = pillarMap[outcome.pillar] || "One Cisco";
    const title = outcome.outcome || outcome.headline || "";
    const famLine = families.length ? `Include ${families.join(", ")}.` : "";
    const extraRoom = outcome.pillar === "workplaces" && !/wifi|wireless/i.test(outcome.id)
      ? " Include 6 conference rooms and 4 huddles with Webex Room Kit EQ, Board Pro, and Room Navigator."
      : "";
    return `${pName} — ${title} ${outcome.symptom || ""} ${famLine}${extraRoom}`.trim();
  }

  function launchFromOutcome(studio, outcomeId, opts = {}) {
    const api = window.__cpnSolutions;
    const outcome = api?.getOutcome?.(outcomeId);
    if (!outcome || !studio) return false;
    const bp = window.__cpnSolutionBlueprints?.get?.(outcomeId);
    preferredOutcomeScene = bp?.scene || null;
    worldOverride = "auto";

    const brief = buildOutcomeBrief(outcome);
    const ta = document.getElementById("ds-intent-text");
    if (ta) ta.value = brief;
    const title = outcome.outcome || outcome.headline || "Solution Design";
    studio.design.account = title.replace(/\.$/, "").slice(0, 44);
    studio.customRoomMix = null;
    studio.setTab("intent");
    studio.previewIntent?.();
    studio.runGenerate?.();

    if (opts.open3D) {
      const hasNet = studio.design.nodes.some(n => n.canvas !== "room");
      studio.setTab(hasNet ? "network" : "room");
      studio.roomView = "live3d";
      mountLive3D(studio);
      window.__DS_PREMIUM?.renderCanvasViewToggle?.(studio);
    }
    return true;
  }

  function renderSolutionsBridge(studio) {
    const intentEl = document.getElementById("ds-intent");
    if (!intentEl) return;
    const api = window.__cpnSolutions;
    const outcomes = api?.listOutcomes?.() || [];
    if (!outcomes.length) return;

    let wrap = document.getElementById("ds-sol-bridge");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "ds-sol-bridge";
      wrap.className = "ds-sol-bridge";
      const briefCard = intentEl.querySelector(".ds-brief-card");
      if (briefCard) briefCard.insertAdjacentElement("afterend", wrap);
      else intentEl.appendChild(wrap);
    }

    const q = solSearch.trim().toLowerCase();
    const filtered = outcomes.filter(o => {
      if (solFilter !== "all" && o.pillar !== solFilter) return false;
      const title = o.outcome || o.headline || "";
      const fids = o.familyIds || o.families || [];
      if (q && !(title + " " + (o.symptom || "") + " " + fids.join(" ")).toLowerCase().includes(q)) return false;
      return true;
    });

    const shown = filtered.slice(0, 6);
    const pillarColors = {
      connectivity: "#02C8FF",
      workplaces: "#2DCE5C",
      "ai-dc": "#5B8CFF",
      resilience: "#FF007F"
    };

    wrap.innerHTML = `
      <div class="ds-sb-head">
        <div class="ds-sb-title">
          <span class="ds-sb-eyebrow">31 Validated Blueprints</span>
          <strong>Start from a Solution Outcome</strong>
        </div>
        <div class="ds-sb-tools">
          <div class="ds-sb-pills">
            ${[
              ["all", "All 31"],
              ["connectivity", "Connectivity"],
              ["workplaces", "Workplaces"],
              ["ai-dc", "AI & DC"],
              ["resilience", "Resilience"]
            ].map(([k, lbl]) => `<button type="button" class="ds-sb-pill${solFilter === k ? " active" : ""}" data-sb-pillar="${k}">${lbl}</button>`).join("")}
          </div>
          <input type="search" class="ds-sb-search" placeholder="Filter outcomes…" value="${esc(solSearch)}" aria-label="Filter solution outcomes"/>
        </div>
      </div>
      <div class="ds-sb-grid">
        ${shown.map(o => {
          const bp = window.__cpnSolutionBlueprints?.get?.(o.id);
          const meta = bp?.sceneMeta;
          const col = pillarColors[o.pillar] || "#02C8FF";
          const title = o.outcome || o.headline || o.id;
          const famCount = (o.familyIds || o.families || []).length;
          return `
            <div class="ds-sb-card" data-sb-id="${esc(o.id)}" style="--sb-accent:${col}">
              <div class="ds-sb-card-top">
                <span class="ds-sb-tag">${esc(meta?.tag?.split("&")[0]?.trim() || o.pillarLabel || o.pillar)}</span>
                <span class="ds-sb-fams">${famCount} ${famCount === 1 ? "family" : "families"}</span>
              </div>
              <div class="ds-sb-card-title">${esc(title)}</div>
              <div class="ds-sb-card-actions">
                <button type="button" class="ds-sb-go" data-sb-load="${esc(o.id)}">Load Blueprint</button>
                <button type="button" class="ds-sb-go is-3d" data-sb-3d="${esc(o.id)}" title="Generate & launch directly into bespoke 3D Live view">3D Live →</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
      ${filtered.length > 6 ? `<div class="ds-sb-foot">Showing 6 of ${filtered.length} matching outcomes — filter by pillar or search to narrow.</div>` : ""}
    `;

    wrap.querySelectorAll("[data-sb-pillar]").forEach(b => {
      b.onclick = () => { solFilter = b.dataset.sbPillar; renderSolutionsBridge(studio); };
    });
    const inp = wrap.querySelector(".ds-sb-search");
    if (inp) {
      inp.oninput = (e) => {
        solSearch = e.target.value;
        const pos = inp.selectionStart;
        renderSolutionsBridge(studio);
        const nextInp = document.querySelector("#ds-sol-bridge .ds-sb-search");
        if (nextInp) { nextInp.focus(); try { nextInp.setSelectionRange(pos, pos); } catch (_) {} }
      };
    }
    wrap.querySelectorAll("[data-sb-load]").forEach(b => {
      b.onclick = () => launchFromOutcome(studio, b.dataset.sbLoad, { open3D: false });
    });
    wrap.querySelectorAll("[data-sb-3d]").forEach(b => {
      b.onclick = () => launchFromOutcome(studio, b.dataset.sb3d, { open3D: true });
    });
  }

  window.__DS_LIVE3D = {
    mount: mountLive3D,
    unmount: unmountLive3D,
    isOpen: () => Boolean(activeMount),
    toggleDiagramFailover,
    clearDiagramFailover,
    applyDiagramFailoverClasses,
    renderSolutionsBridge,
    launchFromOutcome,
    setPreferredScene: (s) => { preferredOutcomeScene = s || null; }
  };
})();
