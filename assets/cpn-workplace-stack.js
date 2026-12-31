/**
 * Cisco Intelligent Workplace Stack — Progressive Disclosure Module
 * Easy at first (calm 1-row summaries) → deep on demand (1 click expands).
 */
(function () {
  "use strict";

  const GROUPS = [
    {
      id: "intelligence",
      label: "Intelligence",
      items: [
        { id: "bldg-util", title: "Building & floor utilization", spaces: ["maps", "fusion", "spatial"], unlocks: ["room-util"] },
        { id: "room-util", title: "Room utilization", spaces: ["maps", "iot", "spatial"], unlocks: [] },
        { id: "well-leed", title: "WELL / LEED alignment", spaces: ["iot", "spatial"], unlocks: ["env-mon"] },
        { id: "ai-re", title: "AI for real estate", spaces: ["maps", "spatial"], unlocks: ["bldg-util"] }
      ]
    },
    {
      id: "experience",
      label: "Experience",
      items: [
        { id: "video-collab", title: "Video collaboration", spaces: ["maps", "identity"], unlocks: [] },
        { id: "wayfinding", title: "Wayfinding", spaces: ["maps", "fusion", "identity"], unlocks: ["it-track"] },
        { id: "cinematic", title: "Cinematic meetings", spaces: ["iot", "spatial"], unlocks: ["video-collab"] },
        { id: "room-book", title: "Room & desk booking", spaces: ["maps", "iot"], unlocks: ["room-util"] },
        { id: "secure-wifi", title: "Secure Wi-Fi access", spaces: ["identity"], unlocks: [] }
      ]
    },
    {
      id: "operations",
      label: "Operations",
      items: [
        { id: "uwb-asset", title: "Asset tracking with UWB", spaces: ["maps", "fusion", "iot"], unlocks: ["ble-asset", "staff-safety", "it-track"] },
        { id: "ble-asset", title: "Asset tracking with BLE", spaces: ["maps", "fusion", "iot"], unlocks: ["it-track"] },
        { id: "staff-safety", title: "Staff safety", spaces: ["maps", "fusion", "iot"], unlocks: [] },
        { id: "it-track", title: "IT device tracking", spaces: ["maps", "fusion", "identity"], unlocks: [] },
        { id: "exp-metrics", title: "Experience metrics", spaces: ["maps", "spatial"], unlocks: [] },
        { id: "energy", title: "Energy & HVAC optimization", spaces: ["iot", "spatial"], unlocks: ["well-leed"] },
        { id: "env-mon", title: "Environmental monitoring", spaces: ["iot"], unlocks: [] }
      ]
    }
  ];

  const SPACES_OS = [
    { id: "maps", label: "AI Maps & Metadata" },
    { id: "iot", label: "IoT Framework" },
    { id: "fusion", label: "Location Fusion (WiFi · BLE · UWB)" },
    { id: "identity", label: "Onboarding & Identity" },
    { id: "spatial", label: "Spatial Intelligence (MCP · API · SDK)" }
  ];

  const SCALES = [
    { id: "small", label: "Small Office", sqft: 35000, floors: 1, roomsHint: "2 conference rooms and 4 huddles" },
    { id: "hq", label: "Multi-Floor HQ", sqft: 320000, floors: 6, roomsHint: "3 boardrooms, 9 conference rooms, and 6 huddles" },
    { id: "tower", label: "HQ Tower", sqft: 1650940, floors: 30, roomsHint: "5 boardrooms, 12 conference rooms, and 8 huddles" },
    { id: "clinical", label: "Clinical", sqft: 840000, floors: 12, roomsHint: "2 boardrooms, 8 conference rooms, and 6 huddles" }
  ];

  const WALLS = [
    "Light drywall · 5 & 6 GHz",
    "Medium drywall · 5 & 6 GHz",
    "Heavy drywall + glass · 6 GHz",
    "Clinical concrete · High density"
  ];
  const LOC_PROFILES = ["Standard Wi-Fi presence", "BLE + Wi-Fi Fusion", "UWB + BLE + Wi-Fi Fusion"];
  const MEETING_PROFILES = ["Standard Video", "Cinematic AI Framing", "Executive & Town Hall"];

  const ALL_ITEMS = GROUPS.flatMap(g => g.items);
  const BY_ID = Object.fromEntries(ALL_ITEMS.map(i => [i.id, i]));

  const state = {
    scaleId: "hq",
    sqft: 320000,
    floors: 6,
    selected: new Set(["bldg-util", "video-collab", "wayfinding", "cinematic", "uwb-asset", "exp-metrics"]),
    wallIdx: 1,
    locIdx: 2,
    meetIdx: 1,
    solExpanded: false,
    dsExpanded: false,
    quoteExpanded: false
  };

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function getBonusIds() {
    const out = new Set();
    state.selected.forEach(id => {
      (BY_ID[id]?.unlocks || []).forEach(u => {
        if (!state.selected.has(u)) out.add(u);
      });
    });
    return [...out];
  }

  function getActiveSpacesIds() {
    const out = new Set();
    state.selected.forEach(id => (BY_ID[id]?.spaces || []).forEach(k => out.add(k)));
    return out;
  }

  function getEstimate(studio) {
    const roomCountFromDesign = studio?.design?.rooms?.length || 0;
    const densityBoost = (state.selected.has("uwb-asset") ? 1.15 : 1) * (state.wallIdx >= 2 ? 1.12 : 1);
    const aps = Math.max(8, Math.round((state.sqft / 978) * densityBoost));
    const estRooms = roomCountFromDesign > 0 ? roomCountFromDesign : Math.max(4, Math.round((state.sqft / 18000) * 1.1));
    const switches = Math.max(2, Math.ceil((aps + estRooms * 1.4) / 7.5));
    const people = Math.round(state.sqft / 150);
    return { aps, rooms: estRooms, switches, people };
  }

  function buildDesignerBrief(studio) {
    const est = getEstimate(studio);
    const bonus = getBonusIds();
    const selTitles = [...state.selected].map(id => BY_ID[id]?.title).filter(Boolean);
    const bonTitles = bonus.map(id => BY_ID[id]?.title).filter(Boolean);
    const rooms = studio?.design?.rooms || [];
    const roomMix = rooms.length
      ? `${rooms.length} designed rooms (${[...new Set(rooms.map(r => r.template || r.name))].slice(0, 4).join(", ")})`
      : `${est.rooms} estimated rooms`;
    return [
      "CISCO INTELLIGENT WORKPLACE BRIEF (from Cisco Portfolio Navigator)",
      `Building Scale: ${state.sqft.toLocaleString()} sq. ft. | ~${est.people.toLocaleString()} people | ${state.floors} floor${state.floors === 1 ? "" : "s"}`,
      `Selected Outcomes (${selTitles.length}): ${selTitles.join(", ") || "None"}`,
      `Other Outcomes Supported (no per-outcome fee): ${bonTitles.join(", ") || "None"}`,
      `Spaces OS Components Included (${getActiveSpacesIds().size}/5): ${SPACES_OS.filter(s => getActiveSpacesIds().has(s.id)).map(s => s.label).join(", ")}`,
      `Assumptions: ${WALLS[state.wallIdx]} | ${LOC_PROFILES[state.locIdx]} | ${MEETING_PROFILES[state.meetIdx]}`,
      `Rough Planning Estimate (not a validated RF design): ~${est.aps.toLocaleString()} Wi-Fi 7 APs | ${roomMix} | ~${est.switches.toLocaleString()} Catalyst mGig/UPOE+ switches | ISE Zero Trust + ThousandEyes`,
      "Next step: Upload real floor plans at https://designer.cisco.com"
    ].join("\n");
  }

  function buildIntentPrompt() {
    const sc = SCALES.find(s => s.id === state.scaleId) || SCALES[1];
    const est = getEstimate(null);
    const selTitles = [...state.selected].map(id => BY_ID[id]?.title).filter(Boolean);
    return `Future-Proofed Intelligent Workplace — SNRA hybrid campus (${state.sqft.toLocaleString()} sq ft, ${state.floors} floors, ${est.people.toLocaleString()} users) with Wi-Fi 7, Cisco Spaces, ISE, ThousandEyes, ${sc.roomsHint}. Outcomes: ${selTitles.join(", ") || "Hybrid collaboration & campus wireless"}.`;
  }

  async function copyDesignerBrief(studio, btnEl) {
    const txt = buildDesignerBrief(studio);
    try { await navigator.clipboard.writeText(txt); } catch (_) {}
    if (btnEl) {
      const prev = btnEl.textContent;
      btnEl.textContent = "✓ Brief copied";
      setTimeout(() => { btnEl.textContent = prev; }, 1800);
    }
    if (typeof window.showToast === "function") {
      window.showToast("Outcome brief copied — paste into designer.cisco.com");
    } else if (studio?.toast) {
      studio.toast("Outcome brief copied — ready for designer.cisco.com");
    }
  }

  function toggleOutcome(id) {
    if (!BY_ID[id]) return;
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
  }

  function chipsGridHtml() {
    const bonusSet = new Set(getBonusIds());
    return `<div class="iw-cols">${GROUPS.map(g => `
      <div>
        <div class="iw-col-h">${esc(g.label)}</div>
        <div class="iw-chip-wrap">
          ${g.items.map(item => {
            const on = state.selected.has(item.id);
            const bon = bonusSet.has(item.id);
            return `<button type="button" class="iw-chip${on ? " on" : ""}${bon ? " bonus" : ""}" data-iw-outcome="${esc(item.id)}" aria-pressed="${on ? "true" : "false"}">${on ? "✓ " : bon ? "+ " : ""}${esc(item.title)}</button>`;
          }).join("")}
        </div>
      </div>`).join("")}</div>`;
  }

  /* ── 1. SOLUTIONS → WORKPLACES: 1-ROW STRIP, EXPAND ON DEMAND ─── */
  function renderSolutionsWorkplacePanel(container, opts = {}) {
    if (!container) return;
    const bonus = getBonusIds();
    const activeSpaces = getActiveSpacesIds();
    const bonusChipsHtml = bonus.length
      ? bonus.map(id => `<span class="iw-bonus-chip">+ ${esc(BY_ID[id].title)}</span>`).join("")
      : `<span class="iw-bonus-chip">Pick UWB, Wayfinding, or Energy to unlock bonus outcomes</span>`;

    container.innerHTML = `
      <section class="sol-iw-panel" id="sol-iw-stack" aria-label="Intelligent Workplace Stack Composer">
        <div class="sol-iw-bar">
          <div class="sol-iw-bar-left">
            <span class="iw-pill-green">Intelligent Workplace Stack</span>
            <span class="sol-iw-summary">
              <strong>${state.selected.size} outcomes + ${bonus.length} supported</strong> (no per-outcome fee) · ${activeSpaces.size}/5 Spaces OS
            </span>
          </div>
          <div class="sol-iw-actions">
            <button type="button" class="iw-btn" data-iw-action="toggle-sol" aria-expanded="${state.solExpanded ? "true" : "false"}">
              ${state.solExpanded ? "Hide outcomes ▴" : "Customize outcomes ▾"}
            </button>
            <button type="button" class="iw-btn iw-btn--primary" data-iw-action="open-ds">Size in Design Studio →</button>
          </div>
        </div>

        ${state.solExpanded ? `
        <div class="sol-iw-body">
          <p class="sol-iw-sub">Cisco's intelligent workplace stack does not charge per outcome. Toggle what your spaces need and see what unlocks automatically across Wi-Fi 7, Webex, Catalyst UPOE+, and Cisco Spaces OS.</p>

          <div class="iw-banner">
            <span><strong>${state.selected.size} selected · +${bonus.length} other outcome${bonus.length === 1 ? "" : "s"} supported</strong> (included with stack)</span>
            <div class="iw-bonus-row">${bonusChipsHtml}</div>
          </div>

          ${chipsGridHtml()}

          <div class="iw-spaces-strip">
            <span class="iw-spaces-lbl">Spaces OS Layers Included</span>
            <div class="iw-spaces-pills">
              ${SPACES_OS.map(s => `<span class="iw-sp-pill${activeSpaces.has(s.id) ? " on" : ""}"><span class="iw-sp-dot"></span>${esc(s.label)}</span>`).join("")}
            </div>
          </div>

          <div class="iw-handoff-row">
            <span><strong>Ready for real CAD floor plans?</strong> Carry this outcome brief straight into Cisco Workplace Designer.</span>
            <div class="sol-iw-actions">
              <button type="button" class="iw-btn" data-iw-action="copy-brief">📋 Copy Outcome Brief</button>
              <a class="iw-btn iw-btn--subtle-cta" href="https://designer.cisco.com" target="_blank" rel="noopener noreferrer">Open designer.cisco.com ↗</a>
            </div>
          </div>
        </div>` : ""}
      </section>`;

    container.querySelector('[data-iw-action="toggle-sol"]')?.addEventListener("click", () => {
      state.solExpanded = !state.solExpanded;
      renderSolutionsWorkplacePanel(container, opts);
    });
    container.querySelectorAll("[data-iw-outcome]").forEach(btn => {
      btn.addEventListener("click", () => {
        toggleOutcome(btn.getAttribute("data-iw-outcome"));
        renderSolutionsWorkplacePanel(container, opts);
      });
    });
    container.querySelector('[data-iw-action="copy-brief"]')?.addEventListener("click", e => {
      copyDesignerBrief(window.DesignStudio?.instance, e.currentTarget);
    });
    container.querySelector('[data-iw-action="open-ds"]')?.addEventListener("click", async () => {
      if (typeof opts.onLaunchDesignStudio === "function") {
        opts.onLaunchDesignStudio();
        return;
      }
      window.__cpnSolutionsUI?.closeOverlay?.();
      if (window.__cpnLazy?.loadDesignStudio) {
        await window.__cpnLazy.loadDesignStudio();
        window.DesignStudio?.open?.();
        const studio = window.DesignStudio?.instance;
        if (studio) {
          studio.setTab("intent");
          showDesignStudioConfig(studio, true, true);
        }
      }
    });
  }

  /* ── 2. DESIGN STUDIO → INTENT: 1-ROW SCALE BAR, OUTCOMES ON DEMAND ─ */
  function showDesignStudioConfig(studio, show, syncBrief = false) {
    const box = document.getElementById("ds-workplace-config");
    if (!box) return;
    box.hidden = !show;
    if (!show) return;
    renderDesignStudioConfig(studio, syncBrief);
  }

  function renderDesignStudioConfig(studio, syncBrief = false) {
    const box = document.getElementById("ds-workplace-config");
    if (!box) return;
    const est = getEstimate(studio);
    const bonus = getBonusIds();
    const activeSpaces = getActiveSpacesIds();

    box.innerHTML = `
      <div class="ds-iw-top">
        <div class="ds-iw-scales">
          <span class="iw-pill-green">Workplace Scale</span>
          ${SCALES.map(sc => `<button type="button" class="ds-iw-scale${state.scaleId === sc.id ? " on" : ""}" data-iw-scale="${sc.id}">${esc(sc.label)}</button>`).join("")}
        </div>
        <button type="button" class="iw-btn" data-iw-ds-toggle="1" aria-expanded="${state.dsExpanded ? "true" : "false"}">
          ${state.dsExpanded ? "Hide outcomes & sliders ▴" : `Customize outcomes (${state.selected.size} + ${bonus.length} supported) ▾`}
        </button>
      </div>

      ${state.dsExpanded ? `
      <div class="ds-iw-deep">
        <div class="ds-iw-sliders">
          <label class="ds-iw-slider">
            <div style="display:flex;justify-content:space-between;"><span>Active building area</span><strong>${state.sqft.toLocaleString()} sq. ft. (~${est.people.toLocaleString()} people)</strong></div>
            <input type="range" min="25000" max="1800000" step="25000" value="${state.sqft}" data-iw-range="sqft" />
          </label>
          <label class="ds-iw-slider">
            <div style="display:flex;justify-content:space-between;"><span>Active floors</span><strong>${state.floors} floor${state.floors === 1 ? "" : "s"}</strong></div>
            <input type="range" min="1" max="35" step="1" value="${state.floors}" data-iw-range="floors" />
          </label>
        </div>

        ${chipsGridHtml()}

        <div class="iw-banner">
          <span><strong>${state.selected.size} selected · +${bonus.length} other outcome${bonus.length === 1 ? "" : "s"} supported</strong> (no per-outcome fee)</span>
          <span style="font-size:11px;color:#7ce7ff;font-weight:700;">~${est.aps.toLocaleString()} APs · ~${est.switches.toLocaleString()} mGig · ${activeSpaces.size}/5 Spaces OS</span>
        </div>
      </div>` : ""}`;

    box.querySelector("[data-iw-ds-toggle]")?.addEventListener("click", () => {
      state.dsExpanded = !state.dsExpanded;
      renderDesignStudioConfig(studio, false);
    });
    box.querySelectorAll("[data-iw-scale]").forEach(btn => {
      btn.addEventListener("click", () => {
        const sc = SCALES.find(s => s.id === btn.getAttribute("data-iw-scale"));
        if (!sc) return;
        state.scaleId = sc.id;
        state.sqft = sc.sqft;
        state.floors = sc.floors;
        renderDesignStudioConfig(studio, true);
      });
    });
    box.querySelectorAll("[data-iw-range]").forEach(inp => {
      inp.addEventListener("input", () => {
        if (inp.getAttribute("data-iw-range") === "sqft") state.sqft = Number(inp.value);
        else state.floors = Number(inp.value);
        renderDesignStudioConfig(studio, true);
      });
    });
    box.querySelectorAll("[data-iw-outcome]").forEach(btn => {
      btn.addEventListener("click", () => {
        toggleOutcome(btn.getAttribute("data-iw-outcome"));
        renderDesignStudioConfig(studio, true);
      });
    });

    if (syncBrief) {
      const ta = document.getElementById("ds-intent-text");
      if (ta) {
        ta.value = buildIntentPrompt();
        studio?.previewIntent?.();
      }
    }
    updateDesignStudioRollup(studio);
  }

  /* ── 3. DESIGN STUDIO HEADER ROLLUP PILL ──────────────────────── */
  function updateDesignStudioRollup(studio) {
    const pill = document.getElementById("ds-wp-rollup");
    if (!pill || !studio) return;
    const rooms = studio.design?.rooms?.length || 0;
    const wpActive = studio.lastPillarId === "workplaces" || rooms > 0 || !document.getElementById("ds-workplace-config")?.hidden;
    pill.hidden = !wpActive;
    if (!wpActive) return;
    const est = getEstimate(studio);
    pill.innerHTML = `<strong>${est.aps.toLocaleString()}</strong> APs · <strong>${est.switches}</strong> mGig · <span style="color:#02c8ff">Spaces</span>`;
  }

  /* ── 4. CALM GROUPED ROOM ARCHETYPES + STEPPER (NO DUPLICATE STRIP) */
  const ARCH_COLORS = ["#ff9d1a", "#02c8ff", "#2dce5c", "#a78bfa", "#ff2a8d", "#38bdf8"];

  function buildRoomArchetypeRowHtml(studio) {
    const rooms = studio?.design?.rooms || [];
    if (rooms.length <= 1) return { html: "", grouped: false };
    const groups = new Map();
    rooms.forEach(r => {
      const key = r.template || "room";
      const baseName = String(r.name || key).replace(/\s+\d+$/, "").replace(/\s*\([^)]*\)/, "").trim() || key;
      if (!groups.has(key)) groups.set(key, { key, label: baseName, rooms: [] });
      groups.get(key).rooms.push(r);
    });
    if (groups.size <= 1) return { html: "", grouped: false };
    let colorIdx = 0;
    const cards = [...groups.values()].map(g => {
      const col = ARCH_COLORS[colorIdx++ % ARCH_COLORS.length];
      const curIdx = g.rooms.findIndex(r => r.id === studio.activeRoomId);
      const active = curIdx >= 0;
      const targetRoom = active ? g.rooms[(curIdx + 1) % g.rooms.length] : g.rooms[0];
      const countTxt = active ? `${curIdx + 1}/${g.rooms.length}` : `×${g.rooms.length}`;
      return `<button type="button" class="ds-arch-card${active ? " active" : ""}" data-iw-arch-room="${esc(targetRoom.id)}" title="${active ? "Click for next " + esc(g.label) : "Jump to " + esc(g.label)}">
        <span class="ds-arch-dot" style="background:${col}"></span>
        <span>${esc(g.label)}</span>
        <span class="ds-arch-cnt">${countTxt}</span>
      </button>`;
    }).join("");
    const showAll = !!studio._showAllRoomPills;
    const html = `<div class="ds-arch-row">
      <div class="ds-arch-strip" role="navigation" aria-label="Grouped room archetypes">${cards}</div>
      <div class="ds-arch-controls">
        <button type="button" class="ds-arch-step" data-iw-room-step="-1" title="Previous room">‹</button>
        <button type="button" class="ds-arch-step" data-iw-room-step="1" title="Next room">›</button>
        <button type="button" class="ds-arch-step" data-iw-room-all="1" aria-expanded="${showAll ? "true" : "false"}">${showAll ? "Hide list ▴" : `All ${rooms.length} ▾`}</button>
      </div>
    </div>`;
    return { html, grouped: true };
  }

  /* ── 5. DESIGN STUDIO QUOTE: 2-LINE ROLLUP + COLLAPSIBLE TUNING ── */
  function buildQuoteSummaryHtml(studio) {
    const est = getEstimate(studio);
    const bonus = getBonusIds();
    const activeSpaces = getActiveSpacesIds();
    return `
      <div class="ds-iw-quote" id="ds-iw-quote">
        <div class="ds-iw-quote-top">
          <span>Workplace Estimate</span>
          <span>${state.selected.size} + ${bonus.length} supported</span>
        </div>
        <div class="ds-iw-rollup-line">
          <strong>~${est.aps.toLocaleString()}</strong> Wi-Fi 7 APs · <strong>${est.rooms}</strong> rooms · <strong>~${est.switches.toLocaleString()}</strong> mGig · <span style="color:#02c8ff">Spaces OS (${activeSpaces.size}/5)</span>
        </div>
        <button type="button" class="ds-iw-fold-btn" data-iw-quote-toggle="1" aria-expanded="${state.quoteExpanded ? "true" : "false"}">
          <span>Tune assumptions &amp; Workplace Designer</span>
          <span>${state.quoteExpanded ? "▴" : "▾"}</span>
        </button>
        ${state.quoteExpanded ? `
        <div class="ds-iw-fold-body">
          <button type="button" class="ds-iw-assump" data-iw-cycle="wall">
            <div><small>Wall / RF density (click to adjust)</small><strong>${esc(WALLS[state.wallIdx])}</strong></div>
            <span>›</span>
          </button>
          <button type="button" class="ds-iw-assump" data-iw-cycle="loc">
            <div><small>Location accuracy</small><strong>${esc(LOC_PROFILES[state.locIdx])}</strong></div>
            <span>›</span>
          </button>
          <button type="button" class="ds-iw-assump" data-iw-cycle="meet">
            <div><small>Meeting profile</small><strong>${esc(MEETING_PROFILES[state.meetIdx])}</strong></div>
            <span>›</span>
          </button>
          <div class="ds-iw-handoff-btns">
            <button type="button" class="iw-btn" data-iw-quote-copy="1">📋 Copy Brief</button>
            <a class="iw-btn iw-btn--subtle-cta" href="https://designer.cisco.com" target="_blank" rel="noopener noreferrer">Workplace Designer ↗</a>
          </div>
        </div>` : ""}
      </div>`;
  }

  function wireQuoteSummary(container, studio) {
    if (!container) return;
    container.querySelector("[data-iw-quote-toggle]")?.addEventListener("click", () => {
      state.quoteExpanded = !state.quoteExpanded;
      studio?.renderPanel?.();
    });
    container.querySelectorAll("[data-iw-cycle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-iw-cycle");
        if (k === "wall") state.wallIdx = (state.wallIdx + 1) % WALLS.length;
        else if (k === "loc") state.locIdx = (state.locIdx + 1) % LOC_PROFILES.length;
        else if (k === "meet") state.meetIdx = (state.meetIdx + 1) % MEETING_PROFILES.length;
        updateDesignStudioRollup(studio);
        studio?.renderPanel?.();
      });
    });
    container.querySelector("[data-iw-quote-copy]")?.addEventListener("click", e => {
      copyDesignerBrief(studio, e.currentTarget);
    });
  }

  window.__cpnWorkplaceStack = {
    GROUPS,
    SPACES_OS,
    SCALES,
    getState: () => ({
      ...state,
      selected: [...state.selected],
      bonus: getBonusIds(),
      spacesOs: [...getActiveSpacesIds()]
    }),
    toggleOutcome,
    getEstimate,
    buildDesignerBrief,
    copyDesignerBrief,
    renderSolutionsWorkplacePanel,
    showDesignStudioConfig,
    renderDesignStudioConfig,
    updateDesignStudioRollup,
    buildRoomArchetypeRowHtml,
    buildQuoteSummaryHtml,
    wireQuoteSummary
  };
})();
