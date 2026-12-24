/**
 * Cisco Portfolio Navigator — 3D Worlds Studio
 * Lazy-loaded Three.js r170 WebGL experiences inspired by SE-SolutionGen1:
 *   1. Mission Globe (4D Global Simulations)
 *   2. Hex Digital Twin (Architectural Fabric Layers + Chaptered Present)
 *   3. Operations Twin Cutaway Walk (3-Floor Architectural Cutaway with Cinema Dolly Flights)
 * Uses 100% CiscoSansTT typography and syncs automatically with Portfolio Navigator's Dark/Light theme.
 */
(function () {
  "use strict";

  let THREE = null;
  let booted = false;
  let isOpen = false;
  let rafId = 0;
  let currentWorld = "globe";
  let renderer, camera, clock, canvas, labelsEl;
  let worlds = null;
  let activeLabels = [];
  const glowCache = {};
  const camCtrl = {
    pos: null, target: null, desiredPos: null, desiredTarget: null,
    dragging: false, lastX: 0, lastY: 0
  };

  async function ensureThree() {
    if (THREE) return THREE;
    if (window.__cpnWalkTHREE) { THREE = window.__cpnWalkTHREE; return THREE; }
    if (window.__cpnLazy?.loadThree) {
      THREE = await window.__cpnLazy.loadThree();
      return THREE;
    }
    const url = new URL("vendor/three.module.min.js", document.baseURI).href;
    THREE = await import(/* @vite-ignore */ url);
    window.__cpnWalkTHREE = THREE;
    return THREE;
  }

  function flyCamera(px, py, pz, tx, ty, tz, snap = false) {
    if (!camCtrl.desiredPos) return;
    camCtrl.desiredPos.set(px, py, pz);
    camCtrl.desiredTarget.set(tx, ty, tz);
    if (snap) {
      camCtrl.pos.set(px * 1.06, py * 1.06, pz * 1.06);
      camCtrl.target.set(tx, ty, tz);
    }
  }

  function makeGlowTex(hex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const col = new THREE.Color(hex);
    const r = Math.round(col.r * 255), gr = Math.round(col.g * 255), b = Math.round(col.b * 255);
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.22, `rgba(${r},${gr},${b},0.85)`);
    grad.addColorStop(0.55, `rgba(${r},${gr},${b},0.22)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  function getGlowSprite(hex, scale = 0.5) {
    if (!glowCache[hex]) glowCache[hex] = makeGlowTex(hex);
    const mat = new THREE.SpriteMaterial({
      map: glowCache[hex], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const s = new THREE.Sprite(mat);
    s.scale.set(scale, scale, 1);
    return s;
  }

  function clearLabels() {
    if (labelsEl) labelsEl.innerHTML = "";
    activeLabels = [];
  }
  function addLabel3D(vec3, title, sub, color, onClick) {
    const el = document.createElement("div");
    el.className = "w3d-lbl";
    el.innerHTML = `<span class="dot" style="background:${color};box-shadow:0 0 8px ${color};"></span><span>${title}</span>${sub ? `<span class="sub">${sub}</span>` : ""}`;
    if (onClick) el.addEventListener("click", onClick);
    labelsEl.appendChild(el);
    const rec = { el, pos: vec3.clone(), tmp: new THREE.Vector3(), hidden: false };
    activeLabels.push(rec);
    return rec;
  }
  function addCallout3D(vec3, title, sub, tone = "info") {
    const el = document.createElement("div");
    el.className = `w3d-lbl callout ${tone}`;
    el.style.pointerEvents = "none";
    const rec = {
      el, pos: vec3.clone(), tmp: new THREE.Vector3(), hidden: true,
      set(nextTitle, nextSub, nextTone, nextPos) {
        if (nextPos) this.pos.copy(nextPos);
        this.el.className = `w3d-lbl callout ${nextTone || "info"}`;
        const dotCol = nextTone === "alert" ? "#ff4d63" : nextTone === "warn" ? "#fbab18" : nextTone === "sec" ? "#e5007e" : nextTone === "ok" ? "#6cc04a" : "#02c8ff";
        this.el.innerHTML = `<span class="dot" style="background:${dotCol};box-shadow:0 0 8px ${dotCol};"></span><span>${nextTitle}</span>${nextSub ? `<span class="sub">${nextSub}</span>` : ""}`;
        this.hidden = false;
      },
      hide() { this.hidden = true; this.el.style.opacity = "0"; }
    };
    rec.set(title, sub, tone);
    rec.hide();
    labelsEl.appendChild(el);
    activeLabels.push(rec);
    return rec;
  }
  function overlaySize() {
    const ov = document.getElementById("cpn-worlds-overlay");
    const w = ov?.clientWidth || window.innerWidth;
    const h = ov?.clientHeight || Math.max(320, window.innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")) || 102));
    return { w, h };
  }
  function resizeRenderer() {
    if (!renderer || !camera) return;
    const { w, h } = overlaySize();
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  function updateLabels3D() {
    const { w, h } = overlaySize();
    for (const item of activeLabels) {
      if (item.hidden) { item.el.style.opacity = "0"; continue; }
      item.tmp.copy(item.pos).project(camera);
      if (item.tmp.z > 1 || item.tmp.z < -1) { item.el.style.opacity = "0"; continue; }
      const x = (item.tmp.x * 0.5 + 0.5) * w;
      const y = (-item.tmp.y * 0.5 + 0.5) * h;
      item.el.style.left = x + "px";
      item.el.style.top = (y - 10) + "px";
      item.el.style.opacity = (x < 24 || x > w - 24 || y < 70 || y > h - 24) ? "0" : "1";
    }
  }

  // ════════════════════════════════════════════════════════════════════════
  // DOM OVERLAY SHELL
  // ════════════════════════════════════════════════════════════════════════
  function mountOverlayDOM() {
    if (document.getElementById("cpn-worlds-overlay")) return;
    const ov = document.createElement("div");
    ov.id = "cpn-worlds-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-label", "Cisco Portfolio 3D Worlds");
    ov.innerHTML = `
      <canvas id="cpn-worlds-canvas"></canvas>
      <div id="cpn-worlds-labels"></div>
      <header class="w3d-topbar">
        <div class="w3d-brand">
          <div class="w3d-brand-mark">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#02c8ff" stroke-width="2.2" stroke-linecap="round">
              <line x1="3" y1="15" x2="3" y2="9"/><line x1="7.5" y1="18" x2="7.5" y2="6"/>
              <line x1="12" y1="21" x2="12" y2="3"/><line x1="16.5" y1="18" x2="16.5" y2="6"/>
              <line x1="21" y1="15" x2="21" y2="9"/>
            </svg>
          </div>
          <div>
            <div class="w3d-brand-t">Cisco Portfolio Navigator</div>
            <div class="w3d-brand-s">Interactive 3D Worlds</div>
          </div>
        </div>
        <nav class="w3d-tabs" role="tablist">
          <button type="button" class="w3d-tab active" data-w3d="globe">Mission Globe</button>
          <button type="button" class="w3d-tab" data-w3d="hex">Hex Digital Twin</button>
          <button type="button" class="w3d-tab" data-w3d="walk">Cutaway Walk</button>
        </nav>
        <div class="w3d-top-actions">
          <button type="button" class="w3d-btn" id="w3d-share-btn" title="Copy direct link to this 3D World">Copy Link</button>
          <button type="button" class="w3d-btn" id="w3d-theme-btn" title="Switch dark or light theme">Light mode</button>
          <button type="button" class="w3d-btn" id="w3d-close-btn" aria-label="Close 3D Worlds">✕ Exit 3D</button>
        </div>
      </header>
      <div class="w3d-hud-layer">
        <!-- 1. MISSION GLOBE -->
        <div class="w3d-hud active" id="w3d-hud-globe">
          <div class="w3d-glass w3d-pillbar">
            <div class="w3d-seg" id="w3d-g-scen">
              <button type="button" class="active" data-sc="ransomware">Ransomware · London</button>
              <button type="button" data-sc="brownout">ISP Brownout · Tokyo</button>
              <button type="button" data-sc="ai-burst">256-GPU AI Burst · Dallas</button>
              <button type="button" data-sc="pqc">Post-Quantum · Global</button>
            </div>
            <div class="w3d-seg" id="w3d-g-mode">
              <button type="button" data-m="without">Without Cisco</button>
              <button type="button" class="active with-on" data-m="with">With One Cisco</button>
            </div>
            <span class="w3d-badge ill" id="w3d-g-prov">Illustrative</span>
          </div>
          <aside class="w3d-glass w3d-rail-l">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span class="w3d-eyebrow" id="w3d-g-eye">London HQ</span>
              <span class="w3d-badge pub" id="w3d-g-st">Protected</span>
            </div>
            <div class="w3d-title" id="w3d-g-hl"></div>
            <div class="w3d-lede" id="w3d-g-desc"></div>
            <div class="w3d-kpis" id="w3d-g-kpis"></div>
            <div style="font-size:11.5px;color:var(--muted,#9bb8d3);line-height:1.45;">
              Drag to rotate the globe, scroll to zoom, or click any glowing hub pin to fly directly to that region.
            </div>
          </aside>
          <aside class="w3d-glass w3d-rail-r">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="w3d-eyebrow">Live Telemetry</span>
              <span class="w3d-badge ill" id="w3d-g-rprov">Illustrative</span>
            </div>
            <div id="w3d-g-tel"></div>
          </aside>
          <div class="w3d-glass w3d-story" id="w3d-g-story">
            <div class="w3d-story-steps" id="w3d-g-steps"></div>
            <div class="w3d-story-body">
              <div class="w3d-story-copy">
                <div class="w3d-story-title">
                  <span class="w3d-stage-pill" id="w3d-g-stage">Step 1 of 4</span>
                  <span id="w3d-g-cap"></span>
                  <span id="w3d-g-clock" style="font-size:11.5px;font-weight:700;color:#7fe3ff;margin-left:auto;"></span>
                </div>
                <div class="w3d-story-text" id="w3d-g-plain"></div>
                <div class="w3d-look-cue" id="w3d-g-look">
                  <span class="w3d-look-dot" id="w3d-g-look-dot"></span>
                  <span id="w3d-g-look-txt"></span>
                </div>
              </div>
              <div class="w3d-story-nav">
                <button type="button" class="w3d-btn" id="w3d-g-prev">← Back</button>
                <button type="button" class="w3d-btn primary" id="w3d-g-next">Next Step →</button>
                <button type="button" class="w3d-btn" id="w3d-g-play">Auto-Play</button>
              </div>
            </div>
            <div class="w3d-progress"><i id="w3d-g-prog"></i></div>
          </div>
        </div>

        <!-- 2. HEX DIGITAL TWIN & CHAPTERED PRESENT -->
        <div class="w3d-hud" id="w3d-hud-hex">
          <div class="w3d-glass w3d-pillbar">
            <button type="button" class="w3d-btn active" data-w3d-hl="core">Core Fabric</button>
            <button type="button" class="w3d-btn active" data-w3d-hl="sec">+ Security Mesh</button>
            <button type="button" class="w3d-btn active" data-w3d-hl="obs">+ Splunk Fabric</button>
            <button type="button" class="w3d-btn active" data-w3d-hl="ctrl">+ Cloud Control</button>
            <button type="button" class="w3d-btn" id="w3d-h-notes-btn">Presenter Notes (P)</button>
            <button type="button" class="w3d-btn primary" id="w3d-h-auto">Play Story</button>
          </div>
          <aside class="w3d-glass w3d-rail-l">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="w3d-eyebrow" id="w3d-h-eye">Chapter 1 · Unified Fabric</span>
              <span class="w3d-badge pub">Cisco Architecture</span>
            </div>
            <div class="w3d-title" id="w3d-h-hl"></div>
            <div class="w3d-lede" id="w3d-h-lede"></div>
            <div class="w3d-notes" id="w3d-h-notes"></div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px;">
              <div class="w3d-dots" id="w3d-h-dots"></div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="w3d-btn" id="w3d-h-prev">← Chapter</button>
                <button type="button" class="w3d-btn primary" id="w3d-h-next">Chapter →</button>
              </div>
            </div>
          </aside>
          <aside class="w3d-glass w3d-rail-r">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="w3d-eyebrow">How Products Work Together</span>
              <span class="w3d-badge mod">4-Step Flow</span>
            </div>
            <div style="font-size:14.5px;font-weight:700;" id="w3d-h-rtitle"></div>
            <div id="w3d-h-roles"></div>
          </aside>
          <div class="w3d-glass w3d-story" id="w3d-h-story">
            <div class="w3d-story-steps" id="w3d-h-steps"></div>
            <div class="w3d-story-body">
              <div class="w3d-story-copy">
                <div class="w3d-story-title">
                  <span class="w3d-stage-pill" id="w3d-h-stage">Step 1 of 4</span>
                  <span id="w3d-h-stitle"></span>
                </div>
                <div class="w3d-story-text" id="w3d-h-stext"></div>
                <div class="w3d-look-cue" id="w3d-h-look">
                  <span class="w3d-look-dot" id="w3d-h-look-dot"></span>
                  <span id="w3d-h-look-txt"></span>
                </div>
              </div>
              <div class="w3d-story-nav">
                <button type="button" class="w3d-btn" id="w3d-h-sback">← Back</button>
                <button type="button" class="w3d-btn primary" id="w3d-h-snext">Next Step →</button>
              </div>
            </div>
            <div class="w3d-progress"><i id="w3d-h-prog"></i></div>
          </div>
        </div>

        <!-- 3. OPERATIONS TWIN CUTAWAY WALK -->
        <div class="w3d-hud" id="w3d-hud-walk">
          <div class="w3d-glass w3d-pillbar">
            <div class="w3d-seg" id="w3d-w-zones">
              <button type="button" class="active" data-z="campus">Campus Orbit</button>
              <button type="button" data-z="boardroom">Floor 3 · Boardroom</button>
              <button type="button" data-z="workplace">Floor 2 · Open Floor</button>
              <button type="button" data-z="mdf">Floor 1 · MDF &amp; AI Core</button>
            </div>
            <div class="w3d-seg" id="w3d-w-layers">
              <button type="button" class="active" data-l="telemetry">Telemetry</button>
              <button type="button" data-l="wifi">Wi-Fi 7</button>
              <button type="button" data-l="sgt">Zero Trust SGT</button>
            </div>
            <button type="button" class="w3d-btn red" id="w3d-w-inc">Simulate Incident</button>
            <button type="button" class="w3d-btn green" id="w3d-w-fix" style="display:none;">Apply One Cisco</button>
          </div>
          <aside class="w3d-glass w3d-rail-r">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="w3d-eyebrow" id="w3d-wi-eye">Campus Overview</span>
              <span class="w3d-badge pub" id="w3d-wi-st">Nominal</span>
            </div>
            <div class="w3d-title" id="w3d-wi-hl"></div>
            <div class="w3d-lede" id="w3d-wi-desc"></div>
            <div class="w3d-kpis" id="w3d-wi-kpis"></div>
            <div class="w3d-walk-steps" id="w3d-wi-steps" style="display:none;"></div>
            <div class="w3d-eyebrow">Active Cisco Gear</div>
            <div id="w3d-wi-gear"></div>
          </aside>
          <div class="w3d-glass w3d-story" id="w3d-w-story">
            <div class="w3d-story-steps" id="w3d-w-steps"></div>
            <div class="w3d-story-body">
              <div class="w3d-story-copy">
                <div class="w3d-story-title">
                  <span class="w3d-stage-pill" id="w3d-w-stage">Step 1 of 4</span>
                  <span id="w3d-w-stitle"></span>
                </div>
                <div class="w3d-story-text" id="w3d-w-stext"></div>
                <div class="w3d-look-cue" id="w3d-w-look">
                  <span class="w3d-look-dot" id="w3d-w-look-dot"></span>
                  <span id="w3d-w-look-txt"></span>
                </div>
              </div>
              <div class="w3d-story-nav">
                <button type="button" class="w3d-btn" id="w3d-w-sback">← Back</button>
                <button type="button" class="w3d-btn primary" id="w3d-w-snext">Next Step →</button>
                <button type="button" class="w3d-btn" id="w3d-w-play">Auto-Play</button>
              </div>
            </div>
            <div class="w3d-progress"><i id="w3d-w-prog"></i></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    ov.querySelectorAll(".w3d-tab").forEach(btn => {
      btn.addEventListener("click", () => selectWorld(btn.dataset.w3d));
    });
    document.getElementById("w3d-share-btn")?.addEventListener("click", (e) => {
      window.__cpnDeepLink?.copy?.("worlds", currentWorld && currentWorld !== "globe" ? { world: currentWorld } : {}, e.currentTarget);
    });
    document.getElementById("w3d-close-btn")?.addEventListener("click", close);
    document.getElementById("w3d-theme-btn")?.addEventListener("click", () => {
      if (window.__cpnV2?.toggleCpnTheme) {
        window.__cpnV2.toggleCpnTheme();
      } else {
        const light = document.documentElement.getAttribute("data-theme") === "light";
        document.documentElement.setAttribute("data-theme", light ? "dark" : "light");
      }
      syncThemeUI();
    });
    document.addEventListener("keydown", e => {
      if (!isOpen) return;
      if (e.key === "Escape") close();
    });
  }

  function syncThemeUI() {
    const light = document.documentElement.getAttribute("data-theme") === "light";
    const btn = document.getElementById("w3d-theme-btn");
    if (btn) btn.textContent = light ? "Dark mode" : "Light mode";
    if (worlds?.walk?.syncTheme) worlds.walk.syncTheme();
  }

  // ════════════════════════════════════════════════════════════════════════
  // WORLD 1: MISSION GLOBE (4D Global Simulations)
  // ════════════════════════════════════════════════════════════════════════
  function latLonToVec3(lat, lon, r = 1.0) {
    const phi = (90 - lat) * Math.PI / 180;
    const theta = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
       r * Math.cos(phi),
       r * Math.sin(phi) * Math.sin(theta)
    );
  }
  const CONTINENTS = [
    [[-168,66],[-140,70],[-95,68],[-80,62],[-65,45],[-75,35],[-81,25],[-90,21],[-97,18],[-84,9],[-78,9],[-92,15],[-105,20],[-117,32],[-125,48],[-150,60]],
    [[-78,10],[-60,8],[-50,0],[-35,-6],[-38,-18],[-53,-34],[-67,-54],[-75,-48],[-71,-18],[-81,-4]],
    [[-9,37],[0,38],[10,44],[18,40],[28,41],[38,47],[48,55],[58,68],[28,71],[12,66],[5,58],[-2,51],[-9,43]],
    [[-17,15],[-6,35],[10,37],[32,31],[43,12],[51,11],[40,-10],[33,-26],[20,-35],[12,-18],[8,4],[-8,5]],
    [[36,42],[44,30],[58,22],[68,24],[77,8],[88,22],[100,14],[108,18],[121,25],[122,38],[132,43],[142,54],[165,64],[140,72],[100,74],[62,70],[50,52]],
    [[114,-22],[130,-12],[143,-11],[153,-26],[148,-38],[136,-35],[115,-34]],
    [[-52,60],[-20,70],[-24,82],[-55,80]]
  ];
  function inPoly(lon, lat, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function isLand(lat, lon) {
    if (lat < -58) return false;
    for (const p of CONTINENTS) if (inPoly(lon, lat, p)) return true;
    return false;
  }

  const GLOBE_SITES = [
    { id:"lon", name:"London HQ",    lat:51.5, lon:-0.1,   hub:true },
    { id:"nyc", name:"New York",     lat:40.7, lon:-74.0,  hub:true },
    { id:"sjc", name:"San Jose",     lat:37.3, lon:-121.9, hub:true },
    { id:"dfw", name:"Dallas AI DC", lat:32.8, lon:-96.8,  hub:true },
    { id:"fra", name:"Frankfurt",    lat:50.1, lon:8.7,    hub:false },
    { id:"tok", name:"Tokyo Hub",    lat:35.7, lon:139.7,  hub:true },
    { id:"sin", name:"Singapore",    lat:1.3,  lon:103.8,  hub:true },
    { id:"syd", name:"Sydney",       lat:-33.9,lon:151.2,  hub:false },
    { id:"gru", name:"São Paulo",    lat:-23.5,lon:-46.6,  hub:false },
    { id:"blr", name:"Bangalore",    lat:12.9, lon:77.6,   hub:false },
    { id:"dub", name:"Dublin",       lat:53.3, lon:-6.2,   hub:false },
    { id:"yyz", name:"Toronto",      lat:43.7, lon:-79.4,  hub:false }
  ];
  const GLOBE_LINKS = [
    ["nyc","lon"],["lon","fra"],["fra","sin"],["sin","tok"],["tok","sjc"],["sjc","dfw"],
    ["dfw","nyc"],["lon","dub"],["nyc","yyz"],["nyc","gru"],["fra","blr"],["blr","sin"],["sin","syd"],["dfw","lon"]
  ];
  const GLOBE_SCENS = {
    ransomware: {
      siteId:"lon", camFocus:[46, -16], eye:"London HQ · Ransomware Defense",
      hl1:"Zero-day lateral probe.", hl2:"Contained in 1.8 seconds.", withoutHl2:"19.4 hours to contain.",
      desc:"Anomalous SMB encryption starts on London Floor 4. ISE revokes SGT, Hypershield drops East–West probes, and Cloud Control verifies closure across 12 hubs.",
      withoutDesc:"Without dynamic SGT isolation or cross-domain correlation, lateral SMB encryption spreads unchecked from London to Frankfurt, Dublin, and New York across 38 hosts.",
      blast:["fra","dub","nyc"], isPublic: false,
      with: {
        kpis:[["Containment","1.8 sec","good"],["Lateral Spread","0 hosts","good"],["Hubs Shielded","12 of 12","good"],["Auto-Closed","Verified","good"]],
        caps:["T+0.0s · Endpoint anomaly spotted in London","T+0.4s · ISE revokes SGT & quarantines Catalyst port","T+0.9s · Hypershield blocks 42 lateral probes","T+1.4s · Cisco XDR correlates & snapshots host","T+1.8s · Splunk + Cloud Control confirms zero spread"],
        docks:[
          ["Cisco ISE · Policy","Revoked SGT 14 and moved port Gi1/0/14 to quarantine automatically.","0.4s action"],
          ["Cisco Hypershield","Dropped 42 East–West SMB probes in kernel before reaching data center.","0 spread"],
          ["Splunk + Cloud Control","Verified global posture clean across London, Dublin, and New York.","Closed"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:6,  w:28, t:"Catalyst Port Isolation", c:"#00bceb" }] },
          { n:"Security",      b:[{ l:16, w:32, t:"ISE SGT Revoke", c:"#e5007e" }, { l:46, w:30, t:"Hypershield Micro-Drop", c:"#e5007e" }] },
          { n:"Observability", b:[{ l:38, w:46, t:"Splunk + ThousandEyes Correlation", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:70, w:26, t:"Agentic Verification", c:"#6cc04a" }] }
        ]
      },
      without: {
        kpis:[["Containment","19.4 hrs","bad"],["Lateral Spread","38 hosts","bad"],["Hubs Impacted","3 regions","bad"],["Triage Mode","Manual","bad"]],
        caps:["T+0h · Endpoint encrypts London branch share","T+1.2h · Flat VLAN spreads SMB traffic to Frankfurt","T+4.8h · 1,420 siloed SIEM alerts pile up","T+11h · Replication impacts Dublin and New York","T+19.4h · Manual war-room recovery completes"],
        docks:[
          ["Siloed Alert Queue","1,420 uncorrelated alerts hide lateral SMB movement for 48 minutes.","48m dwell"],
          ["Flat Network Blast","Without dynamic SGT isolation, 38 servers across 3 hubs are affected.","38 hosts"],
          ["Manual War Room","Separate NetOps and SecOps teams reconcile logs by hand.","19.4h MTTR"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:5,  w:76, t:"Flat VLAN · Lateral Spread Unchecked", c:"#ff3b4f" }] },
          { n:"Security",      b:[{ l:36, w:54, t:"Siloed EDR · Manual Firewall Ticket", c:"#ff3b4f" }] },
          { n:"Observability", b:[{ l:54, w:40, t:"Log Lag · Multi-Team War Room", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:82, w:16, t:"Post-Mortem", c:"#6b88a6" }] }
        ]
      }
    },
    brownout: {
      siteId:"tok", camFocus:[18, 128], eye:"Tokyo Hub · Branch ISP Brownout",
      hl1:"Carrier transit brownout.", hl2:"Sub-second SD-WAN shift.", withoutHl2:"47-minute Webex outage.",
      desc:"External transit hop #6 spikes to 4.8% packet loss between Tokyo and Singapore. ThousandEyes isolates the exact carrier hop while SD-WAN moves Webex seamlessly.",
      withoutDesc:"The primary ISP link stays UP/UP while hidden transit loss degrades 18 APAC Webex rooms to 1.9 MOS and static IPsec tunnels flap for 47 minutes.",
      blast:["sin","sjc","syd"], isPublic: false,
      with: {
        kpis:[["Failover","0.9 sec","good"],["Webex MOS","4.3 / 5","good"],["Dropped Calls","0 rooms","good"],["Root Cause","Hop #6","good"]],
        caps:["T+0.0s · Primary ISP packet loss jumps to 4.8%","T+0.3s · ThousandEyes pinpoints external transit hop #6","T+0.9s · Catalyst SD-WAN moves Webex to backup fiber","T+1.3s · Secure Access preserves Zero Trust tunnel","T+1.7s · Carrier ticket auto-filed with zero call drops"],
        docks:[
          ["ThousandEyes Path Intel","Detected 4.8% packet loss and 142ms jitter on external transit hop #6.","0.3s proof"],
          ["Catalyst SD-WAN","App-aware routing shifted voice and video to healthy fiber automatically.","0.9s shift"],
          ["Webex Control Hub","Adaptive media kept 4.3 MOS across 18 APAC executive conference rooms.","0 drops"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:20, w:36, t:"SD-WAN Sub-Second Path Shift", c:"#00bceb" }] },
          { n:"Security",      b:[{ l:36, w:34, t:"Secure Access Tunnel Preserved", c:"#e5007e" }] },
          { n:"Observability", b:[{ l:6,  w:40, t:"ThousandEyes Hop #6 Proof", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:68, w:28, t:"Auto-Carrier Ticket Closed", c:"#6cc04a" }] }
        ]
      },
      without: {
        kpis:[["Failover","47 min","bad"],["Webex MOS","1.9 / 5","bad"],["Dropped Calls","18 rooms","bad"],["Root Cause","Unknown","bad"]],
        caps:["T+0m · ISP-1 brownout degrades APAC Webex bridge","T+8m · Executive boardroom call freezes","T+22m · NetOps and ISP dispute fault domain","T+47m · Manual static route failover completed","T+60m · Executive escalation logged"],
        docks:[
          ["Blind Link UP/UP","Interface stays UP while hidden transit loss degrades live calls.","47m outage"],
          ["No Carrier Proof","Zero hop-by-hop visibility turns triage into manual finger-pointing.","29 tickets"],
          ["VPN Tunnel Flaps","Static IPsec tunnels bounce repeatedly during the brownout.","18 rooms"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:5,  w:78, t:"Static Link Up · Brownout Undetected", c:"#ff3b4f" }] },
          { n:"Security",      b:[{ l:28, w:52, t:"VPN Tunnels Flapping", c:"#ff3b4f" }] },
          { n:"Observability", b:[{ l:48, w:44, t:"No External Transit Evidence", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:80, w:18, t:"Manual Escalation", c:"#6b88a6" }] }
        ]
      }
    },
    "ai-burst": {
      siteId:"dfw", camFocus:[35, -96], eye:"Dallas AI Data Center · 256-GPU Burst",
      hl1:"Synchronized AI training burst.", hl2:"98% fabric utilization.", withoutHl2:"64 GPUs stalled in PFC storm.",
      desc:"All-Reduce collectives surge across Dallas 800G Silicon One leaf-spine switches. Nexus Dashboard tunes congestion live while AI Defense guards runtime inference.",
      withoutDesc:"Static ECMP hashes elephant flows onto Spine #3, triggering a PFC pause storm that stalls 64 GPUs, slows training by 42%, and leaves inference endpoints unguarded.",
      blast:["sjc","nyc"], isPublic: false,
      with: {
        kpis:[["GPU Efficiency","98%","good"],["Job Completion","-31% faster","good"],["PFC Storms","0","good"],["AI Guardrails","Active","good"]],
        caps:["T+0.0s · 256-GPU All-Reduce collective burst starts","T+0.3s · Silicon One dynamic spray balances 800G spines","T+0.7s · Nexus Dashboard tunes ECN thresholds live","T+1.2s · Cisco AI Defense validates runtime guardrails","T+1.6s · Zero tail-latency stalls · 98% GPU efficiency"],
        docks:[
          ["Silicon One 800G","Dynamic load-balancing removes elephant-flow ECMP hash collisions.","-38% tail"],
          ["Nexus Dashboard","Telemetry-driven ECN eliminates PFC head-of-line blocking across leaves.","0 pauses"],
          ["Cisco AI Defense","Runtime guardrails continuously validate model endpoints and prompts.","Protected"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:6,  w:44, t:"Silicon One 800G Dynamic Spray", c:"#00bceb" }] },
          { n:"Security",      b:[{ l:48, w:28, t:"Cisco AI Defense Guardrails", c:"#e5007e" }] },
          { n:"Observability", b:[{ l:18, w:54, t:"Nexus Dashboard + Splunk AIOps", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:70, w:26, t:"Intersight Thermal + Job SLA", c:"#6cc04a" }] }
        ]
      },
      without: {
        kpis:[["GPU Efficiency","61%","bad"],["Job Completion","+42% slower","bad"],["PFC Storms","18 / hr","bad"],["AI Guardrails","None","bad"]],
        caps:["T+0m · Elephant flows collide on spine #3","T+3m · PFC pause storm stalls 64 GPUs","T+14m · Training completion slips +42%","T+35m · Unmonitored prompt injection exposure","T+2h · Idle GPU capacity wasted"],
        docks:[
          ["PFC Pause Storm","Static ECMP congests spine #3; 64 GPUs sit idle waiting on sync.","61% util"],
          ["Siloed Telemetry","GPU cluster metrics disconnected from switch buffer drops.","+42% slip"],
          ["Unguarded Pipeline","No runtime inspection between model weights and inference API.","High risk"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:5,  w:76, t:"ECMP Hash Collisions · PFC Pause Storm", c:"#ff3b4f" }] },
          { n:"Security",      b:[{ l:40, w:50, t:"No Runtime AI Guardrails", c:"#ff3b4f" }] },
          { n:"Observability", b:[{ l:50, w:44, t:"Siloed GPU vs Switch Logs", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:82, w:16, t:"Manual Restart", c:"#6b88a6" }] }
        ]
      }
    },
    pqc: {
      siteId:"nyc", camFocus:[34, -40], eye:"Global WAN · Post-Quantum Readiness",
      hl1:"Quantum-safe cryptography.", hl2:"Aligned to CNSA 2.0.", withoutHl2:"Exposed to harvest-now risk.",
      desc:"Cisco IQ inventories legacy RSA/ECC tunnels worldwide while IOS-XE MACsec, IPsec, Secure Firewall, and Cloud Control phase in public PQC roadmap targets.",
      withoutDesc:"Without automated cipher discovery or phased PQC upgrades, classical RSA/ECC WAN traffic can be harvested today for future decryption while compliance gaps widen.",
      blast:["lon","fra","sjc"], isPublic: true,
      with: {
        kpis:[["IOS-XE Target","Dec 2026","good"],["Firewall / ISE","2027 Track","good"],["Standard","CNSA 2.0","good"],["Crypto Audit","Automated","good"]],
        caps:["Scan 1 · Cisco IQ inventories WAN & edge cryptography","Scan 2 · IOS-XE MACsec, IPsec & SSH target Dec 2026 PQC","Scan 3 · Secure Firewall & ISE enforce quantum-safe tunnels","Scan 4 · Data center fabric aligns to CNSA 2.0 milestones","Scan 5 · Continuous compliance verified across global hubs"],
        docks:[
          ["Cisco IQ Inventory","Maps active RSA/ECC tunnels and prioritizes high-value data links.","Public roadmap"],
          ["IOS-XE / Catalyst","Publicly targets Dec 2026 for post-quantum MACsec, IPsec, and SSH.","Dec 2026"],
          ["Secure Firewall + ISE","Phased quantum-safe key exchange across campus, WAN, and DC.","CNSA 2.0"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:12, w:42, t:"IOS-XE MACsec / IPsec PQC Target", c:"#00bceb" }] },
          { n:"Security",      b:[{ l:38, w:40, t:"Secure Firewall + ISE Quantum-Safe", c:"#e5007e" }] },
          { n:"Observability", b:[{ l:6,  w:32, t:"Cisco IQ Crypto Discovery", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:68, w:28, t:"CNSA 2.0 Compliance Tracking", c:"#6cc04a" }] }
        ]
      },
      without: {
        kpis:[["Exposure","Harvest Now","bad"],["Inventory","Manual","bad"],["Tunnels","Legacy RSA","bad"],["Readiness","At Risk","bad"]],
        caps:["Risk 1 · Classical RSA/ECC WAN traffic captured in transit","Risk 2 · No centralized inventory of expiring crypto keys","Risk 3 · Long-lived regulated records exposed to future decryption","Risk 4 · Ad-hoc hardware refreshes miss compliance deadlines","Risk 5 · Fragmented multi-vendor remediation"],
        docks:[
          ["Harvest-Now Risk","Encrypted long-lived traffic recorded today for future decryption.","High risk"],
          ["Blind Inventory","Spreadsheets cannot track ciphers across hundreds of global branches.","Manual"],
          ["Compliance Gap","Delayed PQC upgrades risk regulated sector deadlines.","At risk"]
        ],
        lanes:[
          { n:"Network",       b:[{ l:5,  w:82, t:"Legacy Classical RSA/ECC Tunnels Exposed", c:"#ff3b4f" }] },
          { n:"Security",      b:[{ l:30, w:58, t:"Fragmented Multi-Vendor Upgrades", c:"#ff3b4f" }] },
          { n:"Observability", b:[{ l:48, w:44, t:"No Automated Cipher Visibility", c:"#fbab18" }] },
          { n:"Cloud Control", b:[{ l:80, w:18, t:"Audit Finding", c:"#6b88a6" }] }
        ]
      }
    }
  };

  function buildGlobeWorld() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02060f);
    scene.add(new THREE.AmbientLight(0x6fb8ff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 1.0); dir.position.set(5, 3, 5); scene.add(dir);

    const starPos = new Float32Array(2600 * 3);
    for (let i = 0; i < 2600; i++) {
      const r = 18 + Math.random() * 52;
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const sq = Math.sqrt(1 - u * u);
      starPos[i*3] = r * sq * Math.cos(th); starPos[i*3+1] = r * u; starPos[i*3+2] = r * sq * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9be7ff, size: 0.085, transparent: true, opacity: 0.7 })));

    const oceanMat = new THREE.ShaderMaterial({
      uniforms: { uDeep: { value: new THREE.Color(0x041228) }, uRim: { value: new THREE.Color(0x02c8ff) } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uDeep; uniform vec3 uRim; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0 - max(dot(vN,vV),0.0), 3.0); gl_FragColor = vec4(mix(uDeep, uRim, f*0.72), 1.0); }`
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.992, 64, 64), oceanMat));

    const atmoMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(max(0.0, 0.72 - dot(-vN, vV)), 3.2); gl_FragColor = vec4(0.11, 0.60, 1.0, f*0.85); }`
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 48), atmoMat));

    const pts = [], seeds = [];
    const N = 46000, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = golden * i;
      const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
      const lat = Math.asin(y) * 180 / Math.PI;
      const lon = ((Math.atan2(z, -x) * 180 / Math.PI - 180 + 540) % 360) - 180;
      if (isLand(lat, lon)) { pts.push(x * 1.003, y * 1.003, z * 1.003); seeds.push(Math.random()); }
    }
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    landGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
    const landUniforms = {
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(0.7, 0.35, 0.6).normalize() },
      uFocus: { value: latLonToVec3(51.5, -0.1, 1.0).normalize() },
      uWaveCol: { value: new THREE.Color(0x6cc04a) }
    };
    const landMat = new THREE.ShaderMaterial({
      uniforms: landUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; varying float vDay; varying float vCity; varying float vWave;
        uniform float uTime; uniform vec3 uSun; uniform vec3 uFocus;
        void main(){
          vec3 n = normalize(position);
          vDay = smoothstep(-0.22, 0.35, dot(n, uSun));
          vCity = step(0.955, aSeed) * (1.0 - vDay);
          float d = acos(clamp(dot(n, uFocus), -1.0, 1.0));
          float ring = fract(uTime * 0.42);
          vWave = exp(-pow((d - ring * 0.55) * 28.0, 2.0)) * (1.0 - ring);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (2.2 + vCity * 2.4 + vWave * 3.2) * (3.2 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vDay; varying float vCity; varying float vWave; uniform vec3 uWaveCol;
        void main(){
          float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard;
          vec3 col = mix(vec3(0.08,0.25,0.45), vec3(0.24,0.72,1.0), vDay);
          col = mix(col, vec3(1.0,0.78,0.28), vCity);
          col = mix(col, uWaveCol, clamp(vWave * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(col, (1.0 - r * 1.8) * (0.68 + vCity * 0.3 + vWave * 0.35));
        }`
    });
    scene.add(new THREE.Points(landGeo, landMat));

    const ico = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.52, 2),
      new THREE.MeshBasicMaterial({ color: 0x02c8ff, wireframe: true, transparent: true, opacity: 0.065 })
    );
    scene.add(ico);
    const agents = [];
    [[0.4, 0.2, 0x02c8ff], [-0.55, 0.7, 0x7fe3ff], [0.95, -0.35, 0x6cc04a]].forEach(([rx, rz, col], ri) => {
      const rg = new THREE.Group(); rg.rotation.set(rx, 0, rz);
      rg.add(new THREE.Mesh(
        new THREE.TorusGeometry(1.48 + ri * 0.04, 0.0045, 8, 96),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.30 })
      ));
      for (let a = 0; a < 3; a++) {
        const ag = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        ag.add(getGlowSprite(col, 0.22));
        rg.add(ag);
        agents.push({ mesh: ag, angle: (a / 3) * Math.PI * 2 + ri, radius: 1.48 + ri * 0.04, speed: (ri % 2 === 0 ? 1 : -1) * (0.28 + ri * 0.08) });
      }
      scene.add(rg);
    });

    const siteMap = {}, sitePins = {};
    GLOBE_SITES.forEach(s => {
      const pos = latLonToVec3(s.lat, s.lon, 1.005);
      siteMap[s.id] = { ...s, pos };
      const norm = pos.clone().normalize();
      const spikeH = s.hub ? 0.095 : 0.055;
      const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, spikeH, 8), new THREE.MeshBasicMaterial({ color: 0x3fb6ff }));
      spike.position.copy(pos).addScaledVector(norm, spikeH * 0.5);
      spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), norm);
      scene.add(spike);
      const headPos = pos.clone().addScaledVector(norm, spikeH);
      const glow = getGlowSprite(s.hub ? 0x02c8ff : 0x7fe3ff, s.hub ? 0.19 : 0.12);
      glow.position.copy(headPos);
      scene.add(glow);
      sitePins[s.id] = { headPos };
    });

    const pulses = [];
    const baseLinks = [];
    GLOBE_LINKS.forEach(([aId, bId], i) => {
      const a = siteMap[aId].pos, b = siteMap[bId].pos;
      const dist = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(1.06 + Math.min(dist, 1.6) * 0.18);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const mat = new THREE.MeshBasicMaterial({ color: 0x2fb4ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0042, 6, false), mat);
      scene.add(mesh);
      const sp = getGlowSprite(0x7fe3ff, 0.095);
      scene.add(sp);
      pulses.push({ curve, sp, t: (i * 0.17) % 1, speed: 0.16 + (i % 4) * 0.03 });
      baseLinks.push({ aId, bId, curve, mesh, mat, sp, idx: i });
    });

    const dynGroup = new THREE.Group();
    scene.add(dynGroup);
    const gState = { sc: "ransomware", mode: "with", t: 0, playing: true };
    let stage = null;
    let gCallouts = [];

    function makeDynArc(aPos, bPos, lift, color, radius = 0.009) {
      const mid = aPos.clone().add(bPos).multiplyScalar(0.5).normalize().multiplyScalar(lift);
      const curve = new THREE.QuadraticBezierCurve3(aPos, mid, bPos);
      const geo = new THREE.TubeGeometry(curve, 36, radius, 7, false);
      const total = geo.index ? geo.index.count : geo.attributes.position.count;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo, mat);
      dynGroup.add(mesh);
      return {
        curve, geo, mat, mesh, mid: curve.getPoint(0.5),
        setFrac(f) {
          const c = THREE.MathUtils.clamp(f, 0, 1);
          mesh.visible = c > 0.01;
          geo.setDrawRange(0, Math.floor(total * c));
        }
      };
    }

    function makeSiteRing(pos, r0, r1, color) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(r0, r1, 32),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
      );
      const n = pos.clone().normalize();
      m.position.copy(pos).addScaledVector(n, 0.016);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      dynGroup.add(m);
      return m;
    }

    function makeOrb(pos, r, color) {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), new THREE.MeshBasicMaterial({ color })));
      g.add(getGlowSprite(color, r * 6.5));
      dynGroup.add(g);
      return g;
    }

    function clearDynGroup() {
      while (dynGroup.children.length) dynGroup.remove(dynGroup.children[0]);
      baseLinks.forEach(bl => { bl.mat.color.setHex(0x2fb4ff); bl.mat.opacity = 0.34; });
      gCallouts.forEach(c => c.hide());
    }

    function buildStageActors() {
      clearDynGroup();
      const S = GLOBE_SCENS[gState.sc] || GLOBE_SCENS.ransomware;
      const site = siteMap[S.siteId];
      const norm = site.pos.clone().normalize();
      const top = norm.clone().multiplyScalar(1.56);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
      const beam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(site.pos, top), 12, 0.011, 8, false), beamMat);
      beam.visible = false; dynGroup.add(beam);

      const shieldMat = new THREE.MeshBasicMaterial({ color: 0x6cc04a, transparent: true, opacity: 0.28, wireframe: true });
      const shield = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 20), shieldMat);
      shield.position.copy(site.pos); shield.visible = false; dynGroup.add(shield);

      const collar = makeSiteRing(site.pos, 0.075, 0.105, 0xe5007e); collar.visible = false;
      const alertRing = makeSiteRing(site.pos, 0.05, 0.085, 0xff3b4f); alertRing.visible = false;

      const stageArcs = [], stagePkts = [], targetRings = [], extra = {};
      const addPkt = (curve, col, sz = 0.13, speed = 0.55) => {
        const sp = getGlowSprite(col, sz); sp.visible = false; dynGroup.add(sp);
        stagePkts.push({ curve, sp, speed, off: Math.random() });
      };

      if (gState.sc === "ransomware") {
        S.blast.forEach(bid => {
          const bPos = siteMap[bid].pos;
          const arc = makeDynArc(site.pos, bPos, 1.24, 0xff3b4f, 0.0095);
          arc.setFrac(0); stageArcs.push({ bid, arc });
          const tr = makeSiteRing(bPos, 0.05, 0.082, 0xff3b4f); tr.visible = false;
          targetRings.push({ bid, ring: tr, pos: bPos });
          addPkt(arc.curve, 0xff4d63, 0.14, 0.55);
        });
      } else if (gState.sc === "brownout") {
        const badArc = makeDynArc(siteMap.tok.pos, siteMap.sin.pos, 1.20, 0xff3b4f, 0.011);
        const hopOrb = makeOrb(badArc.mid, 0.036, 0xff3b4f);
        const teBeam = makeDynArc(siteMap.tok.pos, badArc.mid, 1.34, 0xfbab18, 0.007);
        const bk1 = makeDynArc(siteMap.tok.pos, siteMap.sjc.pos, 1.28, 0x6cc04a, 0.010);
        const bk2 = makeDynArc(siteMap.tok.pos, siteMap.syd.pos, 1.24, 0x6cc04a, 0.010);
        const bk3 = makeDynArc(siteMap.syd.pos, siteMap.sin.pos, 1.22, 0x6cc04a, 0.010);
        const flapArc = makeDynArc(siteMap.sin.pos, siteMap.syd.pos, 1.18, 0xff3b4f, 0.009);
        [teBeam, bk1, bk2, bk3, flapArc].forEach(a => a.setFrac(0));
        addPkt(bk1.curve, 0x6cc04a, 0.14, 0.72); addPkt(bk2.curve, 0x6cc04a, 0.14, 0.72); addPkt(bk3.curve, 0x6cc04a, 0.14, 0.72);
        addPkt(badArc.curve, 0xff4d63, 0.13, 0.35);
        extra.badArc = badArc; extra.hopOrb = hopOrb; extra.teBeam = teBeam;
        extra.backups = [bk1, bk2, bk3]; extra.flapArc = flapArc;
      } else if (gState.sc === "ai-burst") {
        const peers = ["sjc", "nyc", "lon"];
        peers.forEach((pid, idx) => {
          const lift = 1.20 + idx * 0.05;
          const arc = makeDynArc(site.pos, siteMap[pid].pos, lift, gState.mode === "with" ? 0x02c8ff : 0xff3b4f, idx === 0 && gState.mode === "without" ? 0.015 : 0.010);
          arc.setFrac(0); stageArcs.push({ bid: pid, arc });
          for (let k = 0; k < 2; k++) addPkt(arc.curve, gState.mode === "with" ? 0x7fe3ff : 0xff4d63, 0.14, 0.78);
        });
        extra.stallOrb = makeOrb(stageArcs[0].arc.mid, 0.04, 0xff3b4f);
        extra.stallOrb.visible = false;
      } else if (gState.sc === "pqc") {
        const sweep = new THREE.Mesh(
          new THREE.TorusGeometry(1.045, 0.009, 8, 96),
          new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
        );
        sweep.rotation.x = Math.PI / 2; sweep.visible = false; dynGroup.add(sweep);
        extra.sweep = sweep;
        extra.siphons = [baseLinks[0], baseLinks[1], baseLinks[5]].map(bl => {
          const mp = bl.curve.getPoint(0.5);
          const out = mp.clone().normalize().multiplyScalar(1.52);
          const m = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.LineCurve3(mp, out), 8, 0.0085, 6, false),
            new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
          );
          m.visible = false; dynGroup.add(m);
          return { mesh: m, mid: mp };
        });
      }

      stage = { site, beam, beamMat, shield, shieldMat, collar, alertRing, stageArcs, stagePkts, targetRings, extra };
    }

    function updateStageActors(t, elapsed) {
      if (!stage) return;
      const w = gState.mode === "with";
      const [c0, c1, c2] = gCallouts;
      gCallouts.forEach(c => c.hide());
      const siteUp = stage.site.pos.clone().normalize().multiplyScalar(1.22);

      if (gState.sc === "ransomware") {
        if (w) {
          stage.alertRing.visible = t < 38;
          stage.alertRing.scale.setScalar(1 + Math.sin(elapsed * 7) * 0.2);
          stage.collar.visible = t >= 20;
          stage.beam.visible = t >= 22;
          stage.beamMat.color.setHex(t >= 80 ? 0x6cc04a : t >= 68 ? 0xfbab18 : 0x02c8ff);
          stage.shield.visible = t >= 42;
          stage.shieldMat.color.setHex(t >= 80 ? 0x6cc04a : 0x02c8ff);
          stage.shield.rotation.y = elapsed * 0.8;
          landUniforms.uWaveCol.value.setHex(t < 22 ? 0xff3b4f : t < 44 ? 0xe5007e : t < 80 ? 0x02c8ff : 0x6cc04a);
          const probeFrac = t < 20 ? (t / 20) * 0.24 : t < 48 ? 0.24 * (1 - (t - 20) / 28) : 0;
          stage.stageArcs.forEach(sa => sa.arc.setFrac(probeFrac));
          stage.stagePkts.forEach((p, idx) => { p.sp.visible = t >= 5 && t < 55; p.sp.position.copy(p.curve.getPoint(((elapsed * p.speed + idx * 0.3) % 0.22))); });
          if (t < 20) c0?.set("SMB Anomaly Detected", "London Floor 4", "alert", siteUp);
          else if (t < 45) c0?.set("ISE Revoked SGT 14", "Catalyst port isolated", "sec", siteUp);
          else if (t < 72) c0?.set("Hypershield Micro-Drop", "42 lateral probes blocked", "info", siteUp);
          else if (t < 86) c0?.set("XDR + Splunk Correlated", "Verifying 12 global hubs", "warn", siteUp);
          else c0?.set("Contained in 1.8s", "0 hosts spread · 12/12 clean", "ok", siteUp);
        } else {
          stage.alertRing.visible = true; stage.beam.visible = false; stage.shield.visible = false; stage.collar.visible = false;
          landUniforms.uWaveCol.value.setHex(0xff3b4f);
          const f0 = THREE.MathUtils.clamp((t - 12) / 26, 0, 1);
          const f1 = THREE.MathUtils.clamp((t - 36) / 26, 0, 1);
          const f2 = THREE.MathUtils.clamp((t - 60) / 28, 0, 1);
          [f0, f1, f2].forEach((f, idx) => {
            stage.stageArcs[idx]?.arc.setFrac(f);
            if (stage.targetRings[idx]) stage.targetRings[idx].ring.visible = f >= 0.92;
            const p = stage.stagePkts[idx];
            if (p) { p.sp.visible = f > 0.05; p.sp.position.copy(p.curve.getPoint(((elapsed * 0.45 + idx * 0.3) % Math.max(0.08, f)))); }
          });
          c0?.set(t < 20 ? "Ransomware Starts" : "Lateral Spread Unchecked", t < 20 ? "1 host encrypting" : `${Math.round(1 + (t / 100) * 37)} hosts impacted`, "alert", siteUp);
          if (f0 >= 0.9) c1?.set("Frankfurt Infected", "Flat VLAN spread", "alert", siteMap.fra.pos.clone().normalize().multiplyScalar(1.18));
          if (f2 >= 0.85) c2?.set("New York Impacted", "3 regions affected", "alert", siteMap.nyc.pos.clone().normalize().multiplyScalar(1.18));
        }
      } else if (gState.sc === "brownout") {
        const { badArc, hopOrb, teBeam, backups, flapArc } = stage.extra;
        const hopUp = badArc.mid.clone().normalize().multiplyScalar(1.30);
        if (w) {
          badArc.setFrac(1); badArc.mat.opacity = t < 48 ? 0.92 : 0.22;
          hopOrb.visible = true; hopOrb.scale.setScalar(t < 48 ? 1 + Math.sin(elapsed * 9) * 0.28 : 0.65);
          teBeam.setFrac(THREE.MathUtils.clamp((t - 18) / 20, 0, 1));
          stage.beam.visible = t >= 24; stage.beamMat.color.setHex(t >= 72 ? 0x6cc04a : 0xfbab18);
          const bkF = THREE.MathUtils.clamp((t - 44) / 22, 0, 1);
          backups.forEach(a => a.setFrac(bkF));
          stage.stagePkts.forEach((p, idx) => {
            if (idx < 3) { p.sp.visible = bkF > 0.3; p.sp.position.copy(p.curve.getPoint((elapsed * p.speed + idx * 0.3) % 1)); }
            else { p.sp.visible = t < 48; p.sp.position.copy(p.curve.getPoint((elapsed * 0.25) % 0.52)); }
          });
          landUniforms.uWaveCol.value.setHex(t < 20 ? 0xff3b4f : t < 48 ? 0xfbab18 : 0x6cc04a);
          if (t < 20) c1?.set("Primary ISP Brownout", "4.8% loss on Tokyo–Singapore", "alert", hopUp);
          else if (t < 46) c1?.set("ThousandEyes Proof", "External transit Hop #6 fault", "warn", hopUp);
          else {
            c1?.set("Primary ISP Bypassed", "Carrier ticket auto-filed", "warn", hopUp);
            c0?.set(t < 75 ? "SD-WAN Shifting Fiber" : "Webex MOS 4.3 · 0 Drops", "Backup fiber + Secure Access", "ok", siteUp);
          }
        } else {
          badArc.setFrac(1); badArc.mat.opacity = 0.45 + Math.abs(Math.sin(elapsed * 7)) * 0.5;
          hopOrb.visible = true; teBeam.setFrac(0); backups.forEach(a => a.setFrac(0));
          flapArc.setFrac(t >= 28 ? 1 : 0); flapArc.mat.opacity = Math.sin(elapsed * 12) > 0 ? 0.9 : 0.12;
          stage.stagePkts.forEach((p, idx) => { p.sp.visible = idx === 3; if (idx === 3) p.sp.position.copy(p.curve.getPoint((elapsed * 0.2) % 0.55)); });
          landUniforms.uWaveCol.value.setHex(0xff3b4f);
          c1?.set("Hidden Transit Loss", "Interface still reports UP/UP", "alert", hopUp);
          if (t >= 28) c0?.set("18 Webex Rooms Freezing", t >= 62 ? "VPN tunnels flapping · 47m outage" : "MOS 1.9 · War room disputing ISP", "alert", siteUp);
        }
      } else if (gState.sc === "ai-burst") {
        if (w) {
          stage.extra.stallOrb.visible = false;
          const spray = THREE.MathUtils.clamp((t - 10) / 30, 0, 1);
          stage.stageArcs.forEach(sa => { sa.arc.setFrac(spray); sa.arc.mat.color.setHex(t >= 78 ? 0x6cc04a : 0x02c8ff); });
          stage.collar.visible = t >= 52; stage.collar.rotation.z = elapsed * 1.4;
          stage.beam.visible = t >= 35; stage.beamMat.color.setHex(t >= 78 ? 0x6cc04a : 0x02c8ff);
          stage.shield.visible = t >= 56; stage.shieldMat.color.setHex(t >= 78 ? 0x6cc04a : 0xe5007e);
          stage.stagePkts.forEach((p, idx) => { p.sp.visible = spray > 0.2; p.sp.position.copy(p.curve.getPoint((elapsed * p.speed + idx * 0.27) % 1)); });
          landUniforms.uWaveCol.value.setHex(t < 52 ? 0x02c8ff : t < 78 ? 0xe5007e : 0x6cc04a);
          if (t < 20) c0?.set("256-GPU All-Reduce Burst", "Synchronized training surge", "info", siteUp);
          else if (t < 54) c0?.set("Silicon One 800G Spray", "Balanced across all spines · 0 PFC", "info", siteUp);
          else if (t < 78) c0?.set("AI Defense Guardrails", "Runtime prompts & endpoints verified", "sec", siteUp);
          else c0?.set("98% GPU Efficiency", "-31% faster completion · 0 stalls", "ok", siteUp);
        } else {
          stage.stageArcs.forEach((sa, idx) => sa.arc.setFrac(idx === 0 ? THREE.MathUtils.clamp(t / 25, 0, 1) : 0));
          stage.extra.stallOrb.visible = t >= 25;
          stage.extra.stallOrb.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.25);
          stage.stagePkts.forEach((p, idx) => {
            p.sp.visible = idx < 2 && t >= 8;
            const stalled = t >= 25 ? 0.44 + idx * 0.06 + Math.sin(elapsed * 10 + idx) * 0.015 : (elapsed * 0.4 + idx * 0.3) % 0.5;
            p.sp.position.copy(p.curve.getPoint(stalled));
          });
          landUniforms.uWaveCol.value.setHex(0xff3b4f);
          c0?.set(t < 25 ? "ECMP Hash Collision" : "PFC Pause Storm · 64 GPUs Stalled", t >= 65 ? "61% GPU util · +42% slower · No AI guardrails" : "Spine #3 saturated", "alert", siteUp);
          if (t >= 25) c1?.set("Congestion Bottleneck", "Packets stalled on Spine #3", "alert", stage.extra.stallOrb.position.clone().normalize().multiplyScalar(1.30));
        }
      } else if (gState.sc === "pqc") {
        const { sweep, siphons } = stage.extra;
        if (w) {
          siphons.forEach(s => { s.mesh.visible = false; });
          sweep.visible = t < 85;
          const latY = Math.cos((t / 85) * Math.PI);
          sweep.position.y = latY * 0.96;
          sweep.scale.setScalar(Math.max(0.25, Math.sqrt(Math.max(0.05, 1 - latY * latY * 0.88))));
          const upgradedCount = Math.floor((t / 85) * baseLinks.length);
          baseLinks.forEach((bl, idx) => {
            const done = idx < upgradedCount;
            bl.mat.color.setHex(done ? (t >= 80 ? 0x6cc04a : 0x02c8ff) : 0xfbab18);
            bl.mat.opacity = done ? 0.78 : 0.48;
          });
          stage.beam.visible = t >= 20; stage.beamMat.color.setHex(t >= 80 ? 0x6cc04a : 0x02c8ff);
          landUniforms.uWaveCol.value.setHex(t < 25 ? 0xfbab18 : t < 78 ? 0x02c8ff : 0x6cc04a);
          if (t < 25) c0?.set("Cisco IQ Crypto Discovery", "Auditing legacy RSA/ECC tunnels", "warn", siteUp);
          else if (t < 58) c0?.set("IOS-XE MACsec / IPsec PQC", "Dec 2026 public target · Upgrading links", "info", siteUp);
          else if (t < 82) c0?.set("Firewall + ISE Quantum-Safe", "CNSA 2.0 phased key exchange", "sec", siteUp);
          else c0?.set("Global PQC Roadmap Tracked", `${baseLinks.length}/${baseLinks.length} WAN links mapped`, "ok", siteUp);
        } else {
          sweep.visible = false;
          baseLinks.forEach(bl => { bl.mat.color.setHex(0xfbab18); bl.mat.opacity = 0.55; });
          siphons.forEach((s, idx) => { s.mesh.visible = t >= 25 + idx * 14; });
          landUniforms.uWaveCol.value.setHex(0xff3b4f);
          c0?.set("Legacy Classical RSA/ECC", t < 28 ? "No automated cipher inventory" : "Harvest-Now traffic capture risk", "alert", siteUp);
          if (t >= 35) c1?.set("Encrypted Traffic Intercepted", "Stored for future quantum decryption", "alert", siphons[0].mid.clone().normalize().multiplyScalar(1.34));
        }
      }
    }

    const GLOBE_STORY = {
      ransomware: {
        with: [
          { pill:"1. Attack Starts", t:12, tone:"alert", clock:"T+0.0s", cam:[51.5, -0.1, 2.52, 0.12], title:"A hacked laptop tries to lock files in London", text:"Ransomware begins encrypting files on London Floor 4 and immediately probes connections toward Frankfurt and Dublin.", look:"Look at London: the red warning ring pulses as red attack lines try to leave the city." },
          { pill:"2. Lock One Port", t:35, tone:"sec",   clock:"T+0.4s", cam:[50.5, -6.5, 2.28, 0.18], title:"Cisco isolates just that single infected port", text:"Instead of shutting down the whole office, Cisco Identity Services Engine cuts off that one laptop in 0.4 seconds.", look:"Look at London: a magenta security ring snaps shut and cuts the red lines off." },
          { pill:"3. Shield Servers",t:60, tone:"info",  clock:"T+0.9s", cam:[48.0, 10.0, 2.62, 0.36], title:"Cisco Hypershield blocks all 42 spread attempts", text:"An invisible micro-shield wraps nearby apps and servers so nothing else in the company can be touched.", look:"Look at London: the blue shield dome rises while telemetry beams up to Cloud Control." },
          { pill:"4. Verified Safe", t:92, tone:"ok",    clock:"T+1.8s", cam:[44.0, -24.0, 3.55, 0.24], title:"Problem solved in 1.8 seconds — zero offices affected", text:"Splunk and Cisco Cloud Control confirm zero files spread and all 12 global offices stayed online.", look:"Look across Europe & Atlantic: London turns Cisco green — 12 of 12 hubs protected." }
        ],
        without: [
          { pill:"1. Attack Starts", t:10, tone:"alert", clock:"T+0.0h", cam:[51.5, -0.1, 2.52, 0.12], title:"A hacked laptop starts encrypting files in London", text:"Without automatic port isolation, the infected laptop has open access across the company network.", look:"Look at London: red warning ripples erupt with no security barrier." },
          { pill:"2. Hits Frankfurt",t:38, tone:"alert", clock:"T+2.5h", cam:[50.5, 8.5, 2.58, 0.12], title:"Ransomware spreads unchecked to Frankfurt", text:"Alert queues flood IT teams with 1,400 unlinked warnings while the attack jumps to Germany.", look:"Look east to Frankfurt: a bright red infection line reaches Frankfurt and lights it red." },
          { pill:"3. Hits Dublin",   t:64, tone:"alert", clock:"T+8.0h", cam:[52.5, -5.0, 2.82, 0.16], title:"Dublin servers go down too", text:"Separate network and security teams still do not have a shared picture of how it is spreading.", look:"Look northwest to Dublin: red infection rings now cover London, Frankfurt, and Dublin." },
          { pill:"4. 19.4h Outage",  t:92, tone:"alert", clock:"T+19.4h",cam:[43.0, -46.0, 3.30, 0.18], title:"New York impacted — 38 servers fixed by hand", text:"The attack crosses the Atlantic before manual war rooms finally contain it 19.4 hours later.", look:"Look across the Atlantic to New York: red blast arcs span 3 regions and 38 impacted hosts." }
        ]
      },
      brownout: {
        with: [
          { pill:"1. ISP Degrades",  t:12, tone:"alert", clock:"T+0.0s", cam:[20.0, 124.0, 2.92, 0.12], title:"Internet slowdown hits between Tokyo and Singapore", text:"An outside internet provider drops 4.8% of packets, threatening 18 live executive Webex video meetings.", look:"Look between Tokyo & Singapore: the red glowing fault orb marks the broken provider hop." },
          { pill:"2. Pinpoint Fault",t:36, tone:"warn",  clock:"T+0.3s", cam:[18.5, 120.5, 2.38, 0.14], title:"ThousandEyes proves the exact broken internet hop", text:"Built-in monitoring traces the path hop-by-hop and pinpoints external carrier Hop #6 in 0.3 seconds.", look:"Look right at Hop #6: the amber diagnostic beam locks straight onto the fault orb." },
          { pill:"3. Shift to Fiber",t:62, tone:"ok",    clock:"T+0.9s", cam:[24.0, 152.0, 3.32, 0.18], title:"Cisco SD-WAN switches calls to backup fiber automatically", text:"Before anyone hears a glitch, video and voice traffic move onto clean backup lines around the bad provider.", look:"Look out across the Pacific: bright green backup fiber arcs light up toward San Jose & Sydney." },
          { pill:"4. Zero Drops",    t:92, tone:"ok",    clock:"T+1.7s", cam:[14.0, 136.0, 3.55, 0.20], title:"Meetings stay crystal clear — carrier ticket auto-filed", text:"All 18 APAC conference rooms finish with 4.3/5 video quality and zero dropped calls.", look:"Look across APAC: green pulses flow smoothly on backup paths while the red hop is bypassed." }
        ],
        without: [
          { pill:"1. Hidden Issue",  t:15, tone:"alert", clock:"T+0m",   cam:[21.0, 124.0, 2.68, 0.12], title:"The internet line looks 'UP' while calls start freezing", text:"Because the link never fully disconnects, standard tools report everything green while video breaks up.", look:"Look between Tokyo & Singapore: the primary arc flashes red with stuttering packets." },
          { pill:"2. Calls Freeze",  t:45, tone:"alert", clock:"T+15m",  cam:[2.0, 126.0, 2.98, 0.10],  title:"18 APAC boardroom Webex calls freeze", text:"IT teams and the internet provider argue over whose fault it is because nobody can see outside hops.", look:"Look south of Singapore: red disruption spreads across APAC." },
          { pill:"3. VPNs Flap",     t:72, tone:"alert", clock:"T+32m",  cam:[-15.0, 132.0, 2.72, 0.12],title:"Office VPN tunnels keep disconnecting and reconnecting", text:"Static routes bounce back and forth on the bad internet line, disconnecting remote workers.", look:"Look between Singapore & Sydney: the red link flashes on and off as tunnels flap." },
          { pill:"4. 47m Outage",    t:95, tone:"alert", clock:"T+47m",  cam:[12.0, 132.0, 3.52, 0.18], title:"47 minutes lost before manual reroute", text:"Engineers finally switch traffic by hand nearly an hour later after executive escalations.", look:"Look across APAC: all traffic remained stuck on degraded red paths." }
        ]
      },
      "ai-burst": {
        with: [
          { pill:"1. AI Job Surge",  t:12, tone:"info",  clock:"T+0.0s", cam:[32.8, -96.8, 2.38, 0.12], title:"256 AI GPUs in Dallas sync a massive training burst", text:"All 256 GPUs transmit huge data blocks at once—normally this clogs standard data center switches.", look:"Look at Dallas: bright cyan energy rings start pulsing above the AI data center." },
          { pill:"2. Balance 800G",  t:38, tone:"info",  clock:"T+0.5s", cam:[36.0, -96.0, 3.12, 0.20], title:"Cisco Silicon One spreads traffic evenly across all paths", text:"800G switches dynamically balance every packet so no single cable bottlenecks or stalls the GPUs.", look:"Look across North America: fast cyan 800G optical paths stream evenly to San Jose & New York." },
          { pill:"3. Guard Runtime", t:66, tone:"sec",   clock:"T+1.2s", cam:[30.0, -86.0, 2.42, 0.28], title:"Cisco AI Defense guards live AI prompts and models", text:"While Nexus Dashboard tunes network buffers live, AI Defense checks model endpoints for prompt attacks.", look:"Look tightly at Dallas: a magenta guardrail ring spins around the AI cluster." },
          { pill:"4. 98% GPU Speed", t:92, tone:"ok",    clock:"T+1.6s", cam:[36.0, -76.0, 3.52, 0.22], title:"AI training finishes 31% faster with 98% GPU utilization", text:"Zero network stalls mean expensive GPU clusters stay busy computing instead of waiting.", look:"Look across the US & Atlantic: all optical links and Dallas glow steady Cisco green." }
        ],
        without: [
          { pill:"1. Traffic Jam",   t:15, tone:"alert", clock:"T+0m",   cam:[34.5, -106.0, 2.68, 0.14],title:"Huge AI flows collide onto one overloaded network path", text:"Basic routing sends multiple giant GPU transfers down the same switch cable while other paths sit empty.", look:"Look west from Dallas to San Jose: one thick red arc saturates while other paths stay dark." },
          { pill:"2. Pause Storm",   t:45, tone:"alert", clock:"T+5m",   cam:[35.5, -110.5, 2.32, 0.14],title:"64 expensive AI GPUs freeze waiting on the network", text:"Congestion triggers a pause storm where switches halt traffic and packets pile up mid-flight.", look:"Look at the red bottleneck orb mid-arc: packets freeze in place on Spine #3." },
          { pill:"3. +42% Slower",   t:72, tone:"alert", clock:"T+22m",  cam:[32.8, -92.0, 2.72, 0.16], title:"Training job slips 42% behind schedule", text:"Because GPU metrics and switch logs are separate, IT cannot see why the cluster is crawling.", look:"Look back at Dallas: red warning ripples show wasted GPU capacity at 61%." },
          { pill:"4. AI Unguarded",  t:95, tone:"alert", clock:"T+2h",   cam:[36.0, -98.0, 3.35, 0.20], title:"Slow jobs plus zero runtime AI security", text:"Without AI Defense, live model endpoints also remain exposed to prompt injection attacks.", look:"Look across the US: stalled red path and zero security guardrail ring." }
        ]
      },
      pqc: {
        with: [
          { pill:"1. Find Old Keys", t:15, tone:"warn",  clock:"Phase 1",   cam:[42.0, -40.0, 3.52, 0.36], title:"Cisco IQ scans the globe for older encryption links", text:"Before upgrading, Cisco automatically finds every office link still using older RSA/ECC encryption.", look:"Look around the globe: all links start amber as the cyan scanner ring sweeps north-to-south." },
          { pill:"2. Upgrade Edge",  t:45, tone:"info",  clock:"Dec 2026",  cam:[38.0, -72.0, 3.10, 0.18], title:"IOS-XE routers & switches upgrade to quantum-safe links", text:"Cisco's public roadmap targets Dec 2026 for post-quantum encryption across WAN and campus switches.", look:"Look across the Americas & Atlantic: amber links turn bright cyan as they upgrade." },
          { pill:"3. Lock Firewalls",t:72, tone:"sec",   clock:"2027 Track",cam:[32.0, 56.0, 3.22, 0.18],  title:"Secure Firewall & ISE roll out quantum-safe key exchange", text:"Firewalls and identity policies adopt CNSA 2.0 quantum-resistant keys across Europe and Asia.", look:"Look across Europe & Asia: remaining global links switch from amber to cyan/green." },
          { pill:"4. Quantum Ready", t:94, tone:"ok",    clock:"CNSA 2.0",  cam:[24.0, 10.0, 3.75, 0.24],  title:"Every global office tracked on one compliance dashboard", text:"All 14 global WAN corridors are inventoried and aligned with public post-quantum standards.", look:"Look around the whole globe: every WAN link now glows emerald quantum-safe green." }
        ],
        without: [
          { pill:"1. Old Encryption",t:15, tone:"warn",  clock:"Risk 1", cam:[34.0, -35.0, 3.52, 0.20], title:"Global offices rely on classical encryption with no inventory", text:"Without automated discovery, IT teams rely on spreadsheets and cannot tell which links are exposed.", look:"Look across the globe: every global WAN line stays glowing vulnerable amber." },
          { pill:"2. Traffic Stolen",t:45, tone:"alert", clock:"Risk 2", cam:[47.0, -36.0, 2.52, 0.24], title:"Attackers record encrypted data today to unlock later", text:"Long-lived financial or health data intercepted today could be decrypted once quantum computers mature.", look:"Look at the Atlantic corridor: a red harvest beam taps straight into the NYC–London link." },
          { pill:"3. Missed Audits", t:72, tone:"alert", clock:"Risk 3", cam:[38.0, 28.0, 3.02, 0.22],  title:"Piecemeal hardware upgrades miss compliance deadlines", text:"Multi-vendor gear forces slow, inconsistent replacements across hundreds of branch offices.", look:"Look east over Europe & Asia: red siphon beams stay active with no defense." },
          { pill:"4. Exposure Grows",t:95, tone:"alert", clock:"Risk 4", cam:[35.0, -15.0, 3.58, 0.24], title:"Ongoing 'Harvest Now, Decrypt Later' risk worldwide", text:"Regulated traffic stays vulnerable across global links without a unified post-quantum plan.", look:"Look across Atlantic & Europe: amber classical links remain tapped by red beams." }
        ]
      }
    };
    const TONE_DOT = { alert:"#ff4d63", warn:"#fbab18", sec:"#e5007e", info:"#02c8ff", ok:"#6cc04a" };

    gState.step = 0;
    gState.targetT = 12;
    gState.autoTimer = null;

    function stopGlobeAuto() {
      if (gState.autoTimer) { clearInterval(gState.autoTimer); gState.autoTimer = null; }
      gState.playing = false;
      const b = document.getElementById("w3d-g-play");
      if (b) { b.textContent = "Auto-Play"; b.classList.remove("primary"); }
    }
    function startGlobeAuto() {
      stopGlobeAuto();
      gState.playing = true;
      const b = document.getElementById("w3d-g-play");
      if (b) { b.textContent = "Pause"; b.classList.add("primary"); }
      gState.autoTimer = setInterval(() => {
        if (!isOpen || currentWorld !== "globe") return;
        setGlobeStep((gState.step + 1) % 4, false);
      }, 5200);
    }

    function flyGlobeCam(camSpec) {
      if (!camSpec) return;
      const [lat, lon, dist = 3.1, yOff = 0.16] = camSpec;
      const v = latLonToVec3(lat, lon, 1.0).normalize().multiplyScalar(dist);
      v.y += yOff;
      flyCamera(v.x, v.y, v.z, 0, 0, 0);
    }

    function setGlobeStep(idx, pauseManual = true) {
      if (pauseManual) stopGlobeAuto();
      const steps = (GLOBE_STORY[gState.sc] || GLOBE_STORY.ransomware)[gState.mode];
      gState.step = (idx + steps.length) % steps.length;
      const st = steps[gState.step];
      gState.targetT = st.t;
      if (gState.step === 0) gState.t = st.t;
      flyGlobeCam(st.cam);

      const sp = document.getElementById("w3d-g-stage");
      if (sp) { sp.textContent = `Step ${gState.step + 1} of 4`; sp.className = `w3d-stage-pill ${st.tone}`; }
      document.getElementById("w3d-g-clock").textContent = st.clock;
      document.getElementById("w3d-g-cap").textContent = st.title;
      document.getElementById("w3d-g-plain").textContent = st.text;
      const look = document.getElementById("w3d-g-look");
      if (look) look.className = `w3d-look-cue ${st.tone}`;
      const dot = document.getElementById("w3d-g-look-dot");
      if (dot) { dot.style.background = TONE_DOT[st.tone] || "#02c8ff"; dot.style.boxShadow = `0 0 8px ${TONE_DOT[st.tone] || "#02c8ff"}`; }
      document.getElementById("w3d-g-look-txt").textContent = st.look;
      const prog = document.getElementById("w3d-g-prog");
      if (prog) prog.style.width = `${(gState.step + 1) * 25}%`;

      const stepsWrap = document.getElementById("w3d-g-steps");
      if (stepsWrap) {
        stepsWrap.innerHTML = steps.map((s, i) => {
          const cls = i === gState.step ? `is-active ${s.tone === 'alert' ? 'alert' : s.tone === 'ok' ? 'ok' : ''}` : (i < gState.step ? "is-done" : "");
          return `<button type="button" class="w3d-step-btn ${cls}" data-gs="${i}"><span class="num">${i < gState.step ? "✓" : i + 1}</span><span>${s.pill.replace(/^\d+\.\s*/, "")}</span></button>`;
        }).join("");
        stepsWrap.querySelectorAll(".w3d-step-btn").forEach(btn => btn.addEventListener("click", () => setGlobeStep(+btn.dataset.gs, true)));
      }
      const activeDock = Math.min(2, gState.step === 0 ? 0 : gState.step - 1);
      document.querySelectorAll("#w3d-g-tel .w3d-row").forEach((row, i) => {
        row.classList.toggle("is-active", i === activeDock);
        row.classList.toggle("is-pending", i > activeDock);
        row.classList.toggle("alert", gState.mode === "without");
        row.classList.toggle("ok", gState.mode === "with" && i === 2 && gState.step === 3);
      });
      updateStageActors(gState.targetT, clock ? clock.elapsedTime : 0);
    }

    function syncScenario(fly = true) {
      const S = GLOBE_SCENS[gState.sc] || GLOBE_SCENS.ransomware;
      const M = S[gState.mode];
      const site = siteMap[S.siteId];
      landUniforms.uFocus.value.copy(site.pos).normalize();
      buildStageActors();

      if (fly) {
        const focusVec = S.camFocus ? latLonToVec3(S.camFocus[0], S.camFocus[1], 1.0) : site.pos;
        const cp = focusVec.clone().normalize().multiplyScalar(3.35).add(new THREE.Vector3(0, 0.22, 0));
        flyCamera(cp.x, cp.y, cp.z, 0, 0, 0);
      }

      document.querySelectorAll("#w3d-g-scen button").forEach(x => x.classList.toggle("active", x.dataset.sc === gState.sc));
      document.querySelectorAll("#w3d-g-mode button").forEach(x => {
        x.classList.remove("active", "with-on", "without-on");
        if (x.dataset.m === gState.mode) x.classList.add("active", gState.mode === "with" ? "with-on" : "without-on");
      });

      const provTxt = S.isPublic ? "Public Roadmap" : "Illustrative";
      const provCls = "w3d-badge " + (S.isPublic ? "pub" : "ill");
      ["w3d-g-prov", "w3d-g-rprov"].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.textContent = provTxt; el.className = provCls; }
      });

      document.getElementById("w3d-g-eye").textContent = S.eye;
      const hl2 = gState.mode === "with" ? S.hl2 : (S.withoutHl2 || S.hl2);
      document.getElementById("w3d-g-hl").innerHTML = `${S.hl1} <span class="${gState.mode === 'with' ? 'grad' : ''}" style="${gState.mode === 'without' ? 'color:#ff5b70;' : ''}">${hl2}</span>`;
      document.getElementById("w3d-g-desc").textContent = gState.mode === "with" ? S.desc : (S.withoutDesc || S.desc);
      const st = document.getElementById("w3d-g-st");
      st.textContent = gState.mode === "with" ? "Protected" : "Exposed";
      st.className = "w3d-badge " + (gState.mode === "with" ? "pub" : "ill");
      document.getElementById("w3d-g-kpis").innerHTML = M.kpis.map(([l, v, c]) =>
        `<div><div class="w3d-kpi-l">${l}</div><div class="w3d-kpi-v ${c}">${v}</div></div>`
      ).join("");
      const telEl = document.getElementById("w3d-g-tel");
      telEl.innerHTML = M.docks.map(([t, b, m], idx) =>
        `<div class="w3d-row interactive" data-gstep="${Math.min(3, idx + 1)}"><div><div style="font-weight:700;">${t}</div><div class="w3d-sub">${b}</div></div><span class="w3d-rpill ${gState.mode==='with'?'ok':'bad'}">${m}</span></div>`
      ).join("");
      telEl.querySelectorAll(".w3d-row").forEach(r => r.addEventListener("click", () => {
        setGlobeStep(+r.dataset.gstep, true);
      }));
      setGlobeStep(0, false);
      startGlobeAuto();
    }

    document.querySelectorAll("#w3d-g-scen button").forEach(b => b.addEventListener("click", () => {
      gState.sc = b.dataset.sc; gState.t = 0; syncScenario(true);
    }));
    document.querySelectorAll("#w3d-g-mode button").forEach(b => b.addEventListener("click", () => {
      gState.mode = b.dataset.m; gState.t = 0; syncScenario(false);
    }));
    document.getElementById("w3d-g-prev")?.addEventListener("click", () => setGlobeStep(gState.step - 1, true));
    document.getElementById("w3d-g-next")?.addEventListener("click", () => setGlobeStep(gState.step + 1, true));
    document.getElementById("w3d-g-play")?.addEventListener("click", () => {
      if (gState.autoTimer) stopGlobeAuto(); else startGlobeAuto();
    });

    return {
      scene,
      setConfig(opts = {}) {
        if (opts.scenario && GLOBE_SCENS[opts.scenario]) gState.sc = opts.scenario;
        if (opts.mode === "with" || opts.mode === "without") gState.mode = opts.mode;
        gState.t = 0; gState.step = 0;
      },
      enter() {
        clearLabels();
        GLOBE_SITES.filter(s => s.hub).forEach(s => {
          addLabel3D(sitePins[s.id].headPos, s.name, "", "#02c8ff", () => {
            const cp = siteMap[s.id].pos.clone().normalize().multiplyScalar(3.35).add(new THREE.Vector3(0, 0.25, 0));
            flyCamera(cp.x, cp.y, cp.z, 0, 0, 0);
          });
        });
        gCallouts = [
          addCallout3D(new THREE.Vector3(0, 1.3, 0), "", "", "info"),
          addCallout3D(new THREE.Vector3(0, 1.3, 0), "", "", "warn"),
          addCallout3D(new THREE.Vector3(0, 1.3, 0), "", "", "alert")
        ];
        syncScenario(true);
      },
      update(dt, elapsed) {
        landUniforms.uTime.value = elapsed;
        ico.rotation.y += dt * 0.04;
        agents.forEach(a => {
          a.angle += dt * a.speed;
          a.mesh.position.set(Math.cos(a.angle) * a.radius, Math.sin(a.angle) * a.radius, 0);
        });
        pulses.forEach(p => {
          p.t = (p.t + dt * p.speed) % 1;
          p.sp.position.copy(p.curve.getPoint(p.t));
        });
        gState.t += (gState.targetT - gState.t) * (1 - Math.exp(-dt * 7.5));
        updateStageActors(gState.t, elapsed);
      }
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // WORLD 2: HEX DIGITAL TWIN & CHAPTERED PRESENT
  // ════════════════════════════════════════════════════════════════════════
  function buildHexWorld() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030c1a);
    scene.fog = new THREE.FogExp2(0x02172c, 0.022);
    scene.add(new THREE.HemisphereLight(0x4fc8ff, 0x040d1c, 1.0));
    const dir = new THREE.DirectionalLight(0x9be7ff, 1.1); dir.position.set(12, 22, 10); scene.add(dir);

    const grid = new THREE.GridHelper(120, 60, 0x02c8ff, 0x0a3254);
    grid.position.y = -0.02; grid.material.opacity = 0.42; grid.material.transparent = true;
    scene.add(grid);

    const DOMS = [
      { cx:-9.5, cz:-2.0, col:0x02c8ff },
      { cx: 0.0, cz:-4.0, col:0xe5007e },
      { cx: 9.5, cz:-1.5, col:0xf7931e },
      { cx:-5.5, cz: 7.0, col:0x6cc04a },
      { cx: 6.0, cz: 7.0, col:0x3b82f6 }
    ];
    const hexCoords = [], hexR = 0.92;
    for (let q = -11; q <= 11; q++) {
      for (let r = -8; r <= 8; r++) {
        const x = hexR * Math.sqrt(3) * (q + r * 0.5), z = hexR * 1.5 * r;
        let best = null, bestD = 999;
        for (const d of DOMS) { const dist = Math.hypot(x - d.cx, z - d.cz); if (dist < bestD) { bestD = dist; best = d; } }
        if (bestD < 5.6) {
          const h = 0.35 + Math.max(0, 1.35 - bestD * 0.22) + (Math.sin(x * 0.7) * Math.cos(z * 0.6) + 1) * 0.22;
          hexCoords.push({ x, z, h, col: best.col });
        }
      }
    }
    const instPrisms = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(hexR * 0.93, hexR * 0.93, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x06101f, roughness: 0.55, metalness: 0.38 }),
      hexCoords.length
    );
    const instRims = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(hexR * 0.95, hexR * 0.95, 0.06, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      hexCoords.length
    );
    const dummy = new THREE.Object3D(), cTmp = new THREE.Color();
    hexCoords.forEach((hc, i) => {
      dummy.position.set(hc.x, hc.h * 0.5, hc.z); dummy.scale.set(1, hc.h, 1); dummy.updateMatrix();
      instPrisms.setMatrixAt(i, dummy.matrix);
      dummy.position.set(hc.x, hc.h + 0.02, hc.z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      instRims.setMatrixAt(i, dummy.matrix); instRims.setColorAt(i, cTmp.setHex(hc.col));
    });
    scene.add(instPrisms);
    scene.add(instRims);

    const BEACONS = [
      { id:"cat", label:"Catalyst / Meraki",   x:-11.5, z:-3.2, h:2.6, col:"#02c8ff" },
      { id:"nex", label:"Nexus + Silicon One", x: -7.8, z: 0.8, h:3.1, col:"#02c8ff" },
      { id:"ucs", label:"UCS + Intersight",    x:  5.8, z: 7.4, h:2.7, col:"#3b82f6" },
      { id:"wbx", label:"Webex Suite",         x: -5.5, z: 7.2, h:2.5, col:"#6cc04a" },
      { id:"ise", label:"ISE + Duo",           x: -1.6, z:-5.4, h:3.2, col:"#e5007e" },
      { id:"hyp", label:"Hypershield + XDR",   x:  1.8, z:-2.2, h:3.6, col:"#e5007e" },
      { id:"te",  label:"ThousandEyes",        x:  8.4, z:-3.6, h:2.9, col:"#fbab18" },
      { id:"spl", label:"Splunk Platform",     x: 11.2, z: 0.5, h:3.8, col:"#f7931e" },
      { id:"cc",  label:"Cisco Cloud Control", x:  0.0, z: 2.2, h:4.8, col:"#7fe3ff" }
    ];
    const bMap = {};
    BEACONS.forEach(b => {
      const colHex = new THREE.Color(b.col).getHex();
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.36, b.h, 6),
        new THREE.MeshStandardMaterial({ color: 0x0b1f38, emissive: colHex, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.6 })
      );
      pillar.position.set(b.x, b.h * 0.5 + 1.0, b.z); scene.add(pillar);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      orb.position.set(b.x, b.h + 1.35, b.z); orb.add(getGlowSprite(b.col, 1.9)); scene.add(orb);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.92, 32),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.set(b.x, 1.35, b.z); scene.add(ring);
      bMap[b.id] = { ...b, top: new THREE.Vector3(b.x, b.h + 1.35, b.z), orb, ring };
    });

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 0.045, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.28 })
    );
    haloRing.rotation.x = Math.PI / 2; haloRing.position.y = 6.2; scene.add(haloRing);

    const LINKS = [
      { s:"cat", t:"ise", layer:"sec",  col:0xe5007e },
      { s:"nex", t:"hyp", layer:"sec",  col:0xe5007e },
      { s:"ise", t:"hyp", layer:"sec",  col:0xe5007e },
      { s:"cat", t:"te",  layer:"obs",  col:0xfbab18 },
      { s:"wbx", t:"te",  layer:"obs",  col:0x6cc04a },
      { s:"hyp", t:"spl", layer:"obs",  col:0xf7931e },
      { s:"te",  t:"spl", layer:"obs",  col:0xf7931e },
      { s:"ucs", t:"nex", layer:"core", col:0x02c8ff },
      { s:"cat", t:"nex", layer:"core", col:0x02c8ff },
      { s:"spl", t:"cc",  layer:"ctrl", col:0x7fe3ff },
      { s:"ise", t:"cc",  layer:"ctrl", col:0x7fe3ff },
      { s:"hyp", t:"cc",  layer:"ctrl", col:0x7fe3ff },
      { s:"te",  t:"cc",  layer:"ctrl", col:0x7fe3ff }
    ];
    const linkObjs = LINKS.map((l, i) => {
      const a = bMap[l.s].top, b = bMap[l.t].top;
      const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 2.6 + (i % 3) * 0.7;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 36, 0.055, 8, false),
        new THREE.MeshBasicMaterial({ color: l.col, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
      );
      scene.add(tube);
      const photon = getGlowSprite(l.col, 0.78); scene.add(photon);
      return { ...l, curve, tube, photon, t: (i * 0.21) % 1 };
    });

    const dustPos = new Float32Array(1100 * 3);
    for (let i = 0; i < 1100; i++) {
      dustPos[i*3] = (Math.random() - 0.5) * 44; dustPos[i*3+1] = Math.random() * 14; dustPos[i*3+2] = (Math.random() - 0.5) * 34;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x7fe3ff, size: 0.12, transparent: true, opacity: 0.52 }));
    scene.add(dust);

    const CHAPTERS = [
      {
        eye:"Chapter 1 · Unified Fabric", hl1:"Every port is a sensor.", hl2:"Every policy follows the user.",
        lede:"Catalyst, Meraki, and Nexus carry identity and telemetry natively across the portfolio—eliminating bolt-on appliances.",
        layers:["core","sec"], cam:[-11, 13.5, 19.5, -4, 1.5, -1], fog:0x041328,
        title:"Security Built Into the Network",
        roles:[
          { tag:"Detect",  pr:"Catalyst + Nexus",  why:"Streams encrypted traffic analytics directly from campus and data center ports.", beacons:["cat","nex"], links:[7,8], focus:"cat", tone:"info" },
          { tag:"Decide",  pr:"Cisco ISE + Duo",   why:"Evaluates continuous zero-trust posture and assigns Security Group Tags.",        beacons:["ise"],       links:[0],   focus:"ise", tone:"sec"  },
          { tag:"Enforce", pr:"Cisco Hypershield", why:"Applies kernel and switch micro-segmentation without perimeter chokepoints.",     beacons:["hyp"],       links:[1,2], focus:"hyp", tone:"sec"  },
          { tag:"Verify",  pr:"Cisco XDR",         why:"Correlates telemetry across domains to confirm zero lateral spread.",              beacons:["hyp","cc"],  links:[11],  focus:"hyp", tone:"ok"   }
        ],
        notes:"Talking point: Most security tools bolt onto the edge after the fact. Cisco embeds visibility and policy enforcement directly inside the fabric customers already run."
      },
      {
        eye:"Chapter 2 · Splunk Observability", hl1:"See every hop inside and out.", hl2:"Zero blind spots.",
        lede:"ThousandEyes agents inside Catalyst switches and Webex rooms stream live digital-experience telemetry directly into Splunk.",
        layers:["core","obs"], cam:[14, 13, 18.5, 4, 2, -1], fog:0x131122,
        title:"Full-Stack Digital Resilience",
        roles:[
          { tag:"Detect",  pr:"ThousandEyes",       why:"Traces Wi-Fi, ISP transit, and SaaS paths from inside every branch.",              beacons:["te","cat"],  links:[3],   focus:"te",  tone:"warn" },
          { tag:"Decide",  pr:"Splunk Platform",    why:"Correlates network loss with application latency and business KPIs.",              beacons:["spl"],       links:[5,6], focus:"spl", tone:"warn" },
          { tag:"Enforce", pr:"Catalyst SD-WAN",    why:"Shifts Webex and critical apps sub-second onto clean fiber paths.",                beacons:["cat","nex"], links:[8],   focus:"cat", tone:"info" },
          { tag:"Verify",  pr:"Webex Control Hub",  why:"Confirms audio and video quality stayed above 4.2 MOS throughout.",                beacons:["wbx","te"],  links:[4],   focus:"wbx", tone:"ok"   }
        ],
        notes:"Talking point: Ask how long their last ISP-versus-application war room took. Embedded ThousandEyes plus Splunk ends finger-pointing in under a minute."
      },
      {
        eye:"Chapter 3 · Cloud Control AgenticOps", hl1:"One AI Canvas across domains.", hl2:"Hours compressed to seconds.",
        lede:"Cisco Cloud Control unites Networking, Security, and Splunk observability under one autonomous control plane.",
        layers:["core","sec","obs","ctrl"], cam:[0, 16.5, 24.5, 0, 2.2, 0.5], fog:0x021b2c,
        title:"Closed-Loop AgenticOps",
        roles:[
          { tag:"Detect",  pr:"Splunk + ThousandEyes", why:"Surfaces weak operational signals hours before users file tickets.",           beacons:["spl","te"],  links:[6],       focus:"spl", tone:"warn" },
          { tag:"Decide",  pr:"Cisco AI Canvas",       why:"Assembles cross-domain root cause and proposes a verified remediation.",        beacons:["cc"],        links:[9,12],    focus:"cc",  tone:"info" },
          { tag:"Enforce", pr:"Cloud Control",         why:"Executes policy, routing, and isolation changes across one control plane.",    beacons:["cc","ise","hyp"], links:[10,11], focus:"cc",  tone:"sec"  },
          { tag:"Verify",  pr:"Audit & KPI Loop",      why:"Logs every automated action with full human-in-the-loop governance.",          beacons:["cc","spl"],  links:[9,10,11,12], focus:"cc", tone:"ok" }
        ],
        notes:"Talking point: Every Cisco domain added to the portfolio compounds the intelligence of Cloud Control rather than adding another disconnected dashboard."
      }
    ];
    let chap = 0, stepIdx = 0, activeLayers = new Set(["core","sec","obs","ctrl"]), autoTimer = null, hexCallout = null;

    function syncHexStep() {
      const c = CHAPTERS[chap];
      const role = c.roles[stepIdx];
      const activeSet = new Set(role.links);
      const doneSet = new Set();
      for (let i = 0; i < stepIdx; i++) c.roles[i].links.forEach(li => doneSet.add(li));
      linkObjs.forEach((l, idx) => {
        const layerOn = activeLayers.has(l.layer);
        const isAct = activeSet.has(idx);
        const isDone = doneSet.has(idx);
        l.tube.visible = layerOn || isAct;
        l.photon.visible = layerOn || isAct;
        l.tube.material.opacity = isAct ? 1.0 : (isDone ? 0.45 : 0.16);
        l.photon.scale.setScalar(isAct ? 1.35 : 0.65);
        l.fast = isAct;
      });
      document.querySelectorAll("#w3d-h-roles .w3d-row").forEach((r, i) => {
        r.classList.toggle("is-active", i === stepIdx);
        r.classList.toggle("is-pending", i > stepIdx);
        r.classList.toggle("ok", i === stepIdx && role.tone === "ok");
      });
      const fb = bMap[role.focus];
      if (hexCallout && fb) {
        hexCallout.set(`${stepIdx + 1} · ${role.tag.toUpperCase()} — ${role.pr}`, role.why.slice(0, 52) + "…", role.tone, fb.top.clone().add(new THREE.Vector3(0, 1.35, 0)));
      }
      const hStage = document.getElementById("w3d-h-stage");
      if (hStage) { hStage.textContent = `Step ${stepIdx + 1} of 4 · ${role.tag}`; hStage.className = `w3d-stage-pill ${role.tone}`; }
      const hTitle = document.getElementById("w3d-h-stitle");
      if (hTitle) hTitle.textContent = `${role.pr} handles "${role.tag}"`;
      const hText = document.getElementById("w3d-h-stext");
      if (hText) hText.textContent = role.why;
      const hLook = document.getElementById("w3d-h-look");
      if (hLook) hLook.className = `w3d-look-cue ${role.tone}`;
      const hDot = document.getElementById("w3d-h-look-dot");
      const dc = role.tone === "ok" ? "#6cc04a" : role.tone === "sec" ? "#e5007e" : role.tone === "warn" ? "#fbab18" : "#02c8ff";
      if (hDot) { hDot.style.background = dc; hDot.style.boxShadow = `0 0 8px ${dc}`; }
      const hLookTxt = document.getElementById("w3d-h-look-txt");
      if (hLookTxt) hLookTxt.textContent = `Look at the 3D map: watch the glowing ${fb ? fb.label : role.pr} pillar and the bright beam firing from it.`;
      const hProg = document.getElementById("w3d-h-prog");
      if (hProg) hProg.style.width = `${(stepIdx + 1) * 25}%`;
      const hSteps = document.getElementById("w3d-h-steps");
      if (hSteps) {
        hSteps.innerHTML = c.roles.map((r, i) => {
          const cls = i === stepIdx ? `is-active ${r.tone === 'ok' ? 'ok' : ''}` : (i < stepIdx ? "is-done" : "");
          const shortPr = r.pr.replace(/^Cisco\s+/i, "").split(" ")[0];
          return `<button type="button" class="w3d-step-btn ${cls}" data-hs="${i}"><span class="num">${i < stepIdx ? "✓" : i + 1}</span><span>${r.tag}: ${shortPr}</span></button>`;
        }).join("");
        hSteps.querySelectorAll(".w3d-step-btn").forEach(btn => btn.addEventListener("click", () => { stepIdx = +btn.dataset.hs; syncHexStep(); }));
      }
    }

    function syncHex(fly = true) {
      const c = CHAPTERS[chap];
      scene.fog.color.setHex(c.fog);
      if (fly) flyCamera(...c.cam);
      document.getElementById("w3d-h-eye").textContent = c.eye;
      document.getElementById("w3d-h-hl").innerHTML = `${c.hl1} <span class="grad">${c.hl2}</span>`;
      document.getElementById("w3d-h-lede").textContent = c.lede;
      document.getElementById("w3d-h-rtitle").textContent = c.title;
      document.getElementById("w3d-h-notes").textContent = c.notes;
      const rolesEl = document.getElementById("w3d-h-roles");
      rolesEl.innerHTML = c.roles.map((r, i) =>
        `<div class="w3d-row interactive" data-si="${i}"><span class="w3d-rtag">${i + 1}. ${r.tag}</span><div><div style="font-weight:700;">${r.pr}</div><div class="w3d-sub">${r.why}</div></div></div>`
      ).join("");
      rolesEl.querySelectorAll(".w3d-row").forEach(el => el.addEventListener("click", () => {
        stepIdx = +el.dataset.si;
        syncHexStep();
      }));
      document.getElementById("w3d-h-dots").innerHTML = CHAPTERS.map((_, i) =>
        `<div class="w3d-dot ${i === chap ? 'active' : ''}" data-ci="${i}"></div>`
      ).join("");
      document.querySelectorAll("#w3d-h-dots .w3d-dot").forEach(d => d.addEventListener("click", () => setChap(+d.dataset.ci)));
      syncHexStep();
    }
    function setChap(i) {
      chap = (i + CHAPTERS.length) % CHAPTERS.length;
      stepIdx = 0;
      activeLayers = new Set(CHAPTERS[chap].layers);
      document.querySelectorAll("[data-w3d-hl]").forEach(b => b.classList.toggle("active", activeLayers.has(b.dataset.w3dHl)));
      syncHex(true);
    }
    document.querySelectorAll("[data-w3d-hl]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.w3dHl;
      if (activeLayers.has(k)) activeLayers.delete(k); else activeLayers.add(k);
      b.classList.toggle("active", activeLayers.has(k));
      syncHexStep();
    }));
    document.getElementById("w3d-h-prev")?.addEventListener("click", () => setChap(chap - 1));
    document.getElementById("w3d-h-next")?.addEventListener("click", () => setChap(chap + 1));
    document.getElementById("w3d-h-sback")?.addEventListener("click", () => { if (stepIdx > 0) { stepIdx--; syncHexStep(); } else setChap(chap - 1); });
    document.getElementById("w3d-h-snext")?.addEventListener("click", () => { if (stepIdx < 3) { stepIdx++; syncHexStep(); } else setChap(chap + 1); });
    document.getElementById("w3d-h-notes-btn")?.addEventListener("click", e => {
      e.target.classList.toggle("active"); document.getElementById("w3d-h-notes")?.classList.toggle("open");
    });
    document.getElementById("w3d-h-auto")?.addEventListener("click", e => {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; e.target.textContent = "Play Story"; }
      else {
        e.target.textContent = "Stop Story";
        autoTimer = setInterval(() => {
          if (!isOpen || currentWorld !== "hex") return;
          if (stepIdx < 3) { stepIdx++; syncHexStep(); }
          else { setChap(chap + 1); }
        }, 2500);
      }
    });
    document.addEventListener("keydown", e => {
      if (!isOpen || currentWorld !== "hex") return;
      if (e.key === "ArrowRight") { if (stepIdx < 3) { stepIdx++; syncHexStep(); } else setChap(chap + 1); }
      if (e.key === "ArrowLeft") { if (stepIdx > 0) { stepIdx--; syncHexStep(); } else setChap(chap - 1); }
      if (e.key.toLowerCase() === "p") document.getElementById("w3d-h-notes-btn")?.click();
    });

    return {
      scene,
      enter() {
        clearLabels();
        BEACONS.forEach(b => {
          addLabel3D(bMap[b.id].top.clone().add(new THREE.Vector3(0, 0.5, 0)), b.label, "", b.col, () => {
            flyCamera(b.x + 6, 9, b.z + 11, b.x, 2, b.z);
          });
        });
        hexCallout = addCallout3D(new THREE.Vector3(0, 5, 0), "", "", "info");
        setChap(chap);
      },
      update(dt, elapsed) {
        haloRing.rotation.z += dt * 0.14;
        dust.rotation.y += dt * 0.015;
        const activeBeacons = new Set(CHAPTERS[chap].roles[stepIdx].beacons);
        BEACONS.forEach((b, i) => {
          const bm = bMap[b.id];
          const hot = activeBeacons.has(b.id);
          bm.orb.rotation.y += dt * (hot ? 2.1 : 0.6);
          const s = hot ? (1.25 + Math.sin(elapsed * 5.0) * 0.32) : (0.95 + Math.sin(elapsed * 2.0 + i) * 0.08);
          bm.ring.scale.set(s, s, 1);
          bm.ring.material.opacity = hot ? 0.95 : 0.28;
        });
        linkObjs.forEach(l => {
          if (!l.photon.visible) return;
          l.t = (l.t + dt * (l.fast ? 0.65 : 0.20)) % 1;
          l.photon.position.copy(l.curve.getPoint(l.t));
        });
      }
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // WORLD 3: OPERATIONS TWIN CUTAWAY WALK (3-Floor Architectural Cutaway)
  // ════════════════════════════════════════════════════════════════════════
  function buildWalkWorld() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b16);
    scene.fog = new THREE.FogExp2(0x040b16, 0.018);

    scene.add(new THREE.HemisphereLight(0xbbeeff, 0x102642, 1.35));
    const sun = new THREE.DirectionalLight(0xffffff, 1.45); sun.position.set(14, 24, 16); scene.add(sun);
    const fl3L = new THREE.PointLight(0x9be7ff, 2.2, 20); fl3L.position.set(0, 11.8, 0.5); scene.add(fl3L);
    const fl2L = new THREE.PointLight(0x02c8ff, 2.0, 20); fl2L.position.set(0, 7.2, 0.5); scene.add(fl2L);
    const fl1L = new THREE.PointLight(0x6cc04a, 2.0, 18); fl1L.position.set(0, 3.2, 1.0); scene.add(fl1L);

    const ground = new THREE.GridHelper(70, 35, 0x02c8ff, 0x0d2846);
    ground.position.y = -0.02; ground.material.opacity = 0.4; ground.material.transparent = true;
    scene.add(ground);

    const slabMats = [];
    [0.2, 4.6, 9.0].forEach((y, fi) => {
      const sm = new THREE.MeshStandardMaterial({ color: 0x0c203a, transparent: true, opacity: 0.78, roughness: 0.32, metalness: 0.28 });
      slabMats.push(sm);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.24, 10.5), sm);
      slab.position.set(0, y, 0); scene.add(slab);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(15.55, 0.26, 10.55)),
        new THREE.LineBasicMaterial({ color: fi === 2 ? 0x6cc04a : 0x02c8ff, transparent: true, opacity: 0.72 })
      );
      edges.position.set(0, y, 0); scene.add(edges);
    });

    [[-7.5,-5.0],[7.5,-5.0],[-7.5,5.0],[7.5,5.0]].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 13.0, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x22496d, transparent: true, opacity: 0.55, metalness: 0.6, roughness: 0.2 })
      );
      col.position.set(cx, 6.6, cz); scene.add(col);
    });

    // FL1 MDF & AI Core Racks
    for (let i = 0; i < 8; i++) {
      const rx = -5.2 + (i % 4) * 3.4, rz = i < 4 ? -2.2 : 2.2;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.9, 1.3), new THREE.MeshStandardMaterial({ color: 0x0d1726, metalness: 0.75, roughness: 0.3 }));
      rack.position.set(rx, 1.75, rz); scene.add(rack);
      const lMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x02c8ff : 0x6cc04a });
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.08), lMat); s1.position.set(rx, 2.55, rz + 0.67); scene.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.08), lMat); s2.position.set(rx, 2.05, rz + 0.67); scene.add(s2);
    }

    // FL2 Open Workplace + Wi-Fi 7 Rings + Rogue IoT Desk Target
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e3652, roughness: 0.5, metalness: 0.2 });
    let rogueMonMat = null;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const dx = -5.1 + c * 3.4, dz = r === 0 ? -2.2 : 2.2;
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.15), deskMat); desk.position.set(dx, 5.55, dz); scene.add(desk);
        const mMat = new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.78 });
        if (r === 1 && c === 3) rogueMonMat = mMat;
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.48, 0.06), mMat);
        mon.position.set(dx, 5.95, dz - 0.35); scene.add(mon);
      }
    }
    const wifiRings = [];
    [[-4.2,-2.2],[4.2,-2.2],[-4.2,2.2],[4.2,2.2]].forEach(([ax, az]) => {
      const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0x7fe3ff }));
      ap.position.set(ax, 8.6, az); scene.add(ap);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.32, 32),
        new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.set(ax, 4.78, az); scene.add(ring);
      wifiRings.push(ring);
    });

    // Zero Trust SGT zone rings (shown clearly in SGT layer)
    const sgtRings = [
      { pos:[0, 9.22, 0.5], col:0x6cc04a, r:[3.4, 3.65] },
      { pos:[-1.8, 4.82, 0], col:0x02c8ff, r:[4.2, 4.45] },
      { pos:[5.1, 4.84, 2.2], col:0xe5007e, r:[1.35, 1.55] }
    ].map(cfg => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(cfg.r[0], cfg.r[1], 36),
        new THREE.MeshBasicMaterial({ color: cfg.col, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
      );
      m.rotation.x = -Math.PI / 2; m.position.set(...cfg.pos); m.visible = false; scene.add(m);
      return m;
    });

    // FL3 Executive Boardroom + Live Redrawing Webex Room Bar Pro Wall
    const table = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 2.8), new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.45, metalness: 0.15 }));
    table.position.set(0, 9.95, 0.5); scene.add(table);
    const wc = document.createElement("canvas"); wc.width = 512; wc.height = 192;
    const wg = wc.getContext("2d");
    const webexTex = new THREE.CanvasTexture(wc);
    function drawWebexScreen(mode) {
      wg.fillStyle = mode === "alert" ? "#260811" : "#061529"; wg.fillRect(0, 0, 512, 192);
      wg.strokeStyle = mode === "alert" ? "#ff4d63" : mode === "recover" ? "#6cc04a" : "#02c8ff";
      wg.lineWidth = 4; wg.strokeRect(8, 8, 240, 176); wg.strokeRect(264, 8, 240, 176);
      wg.font = "bold 19px CiscoSansTT, system-ui, sans-serif";
      wg.fillStyle = mode === "alert" ? "#ff6b7c" : "#6cc04a";
      wg.fillText(mode === "alert" ? "Webex · Call Freezing" : mode === "recover" ? "Webex · Backup Fiber" : "Webex Room Bar Pro", 20, 48);
      wg.font = "600 14px CiscoSansTT, system-ui, sans-serif";
      wg.fillStyle = mode === "alert" ? "#ffd1d6" : "#7fe3ff";
      wg.fillText(mode === "alert" ? "MOS 2.0 · 4.8% Loss · 142ms" : mode === "recover" ? "MOS 4.4 · 0 Drops · 11ms" : "MOS 4.4 · 1080p60 · AI Framing", 20, 86);
      wg.fillStyle = "#eef6fc";
      wg.fillText(mode === "alert" ? "ISP Primary: Hop #6 Fault" : mode === "recover" ? "SD-WAN: Clean Backup Path" : "ThousandEyes Path: 12ms", 278, 48);
      wg.fillStyle = mode === "alert" ? "#fbab18" : "#6cc04a";
      wg.fillText(mode === "alert" ? "Fl2 Port Gi1/0/14: Rogue IoT" : mode === "recover" ? "ISE SGT: Fl2 Port Isolated" : "Zero Trust SGT: Verified", 278, 86);
      webexTex.needsUpdate = true;
    }
    drawWebexScreen("nominal");
    const webexScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), new THREE.MeshBasicMaterial({ map: webexTex }));
    webexScreen.position.set(0, 11.2, -4.55); scene.add(webexScreen);
    const glassBack = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x163858, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.4 }));
    glassBack.position.set(0, 10.8, -4.7); scene.add(glassBack);

    // Primary Risers + Standby Backup Fiber Riser (index 3) + Lateral Probe Path
    const riserCurves = [
      new THREE.CatmullRomCurve3([new THREE.Vector3(-5.2, 2.8, -2.2), new THREE.Vector3(-5.2, 6.5, -2.2), new THREE.Vector3(0, 10.5, -4.2)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3( 5.0, 2.8,  2.2), new THREE.Vector3( 5.0, 6.5,  2.2), new THREE.Vector3(4.2, 8.6, 2.2)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3( 1.6, 2.8, -2.2), new THREE.Vector3(-4.2, 6.5,  2.2), new THREE.Vector3(0, 10.1, 0.5)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3( 5.2, 2.8, -2.2), new THREE.Vector3( 6.4, 6.8, -2.8), new THREE.Vector3(2.2, 10.8, -4.2)])
    ];
    const riserTubes = [], riserPkts = [];
    riserCurves.forEach((c, i) => {
      const isBackup = i === 3;
      const mat = new THREE.MeshBasicMaterial({ color: isBackup ? 0x6cc04a : 0x02c8ff, transparent: true, opacity: isBackup ? 0.14 : 0.72, blending: THREE.AdditiveBlending });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 36, isBackup ? 0.08 : 0.065, 8, false), mat));
      riserTubes.push(mat);
      const sp = getGlowSprite(isBackup ? 0x6cc04a : 0x7fe3ff, 0.95); sp.visible = !isBackup; scene.add(sp);
      riserPkts.push({ c, sp, t: i * 0.25, isBackup });
    });

    const probeCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(5.1, 5.8, 2.2), new THREE.Vector3(1.5, 5.8, 0.2), new THREE.Vector3(-5.0, 2.4, -2.0)]);
    const probeMat = new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const probeTube = new THREE.Mesh(new THREE.TubeGeometry(probeCurve, 28, 0.055, 6, false), probeMat);
    probeTube.visible = false; scene.add(probeTube);
    const probePkt = getGlowSprite(0xff4d63, 1.05); probePkt.visible = false; scene.add(probePkt);

    const incDome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 18), new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.28, wireframe: true }));
    incDome.position.set(5.1, 5.9, 2.2); incDome.visible = false; scene.add(incDome);
    const iseCage = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.9, 1.7), new THREE.MeshBasicMaterial({ color: 0xe5007e, transparent: true, opacity: 0.32, wireframe: true }));
    iseCage.position.set(5.1, 5.95, 2.2); iseCage.visible = false; scene.add(iseCage);

    const ZONES = {
      campus: {
        eye:"Campus Overview", hl1:"Three floors, one fabric.", hl2:"Glide anywhere in one click.",
        desc:"Explore an architectural cutaway of a modern Cisco workplace—click any floor pill to glide smoothly inside without WASD steering.",
        cam:[19.0, 13.8, 22.0, 1.5, 5.2, 0],
        kpis:[["Active Endpoints","412","good"],["Fabric Health","99.98%","good"]],
        gear:[["Webex Room Bar Pro","Floor 3 · Boardroom"],["Catalyst 9166 Wi-Fi 7","Floor 2 · Open Floor"],["Catalyst 9300X Stack","Floor 1 · MDF Rack"],["Nexus 9300 + UCS X","Floor 1 · AI Core"]]
      },
      boardroom: {
        eye:"Floor 3 · Exec Boardroom", hl1:"Cinematic Webex room.", hl2:"ThousandEyes assured.",
        desc:"Dual-screen Webex Room Bar Pro powered by Catalyst PoE++ and monitored hop-by-hop with embedded ThousandEyes probes.",
        cam:[7.5, 13.0, 9.2, 0, 10.6, -1.2],
        kpis:[["Webex MOS","4.4 / 5","good"],["Cloud Latency","12 ms","good"]],
        gear:[["Webex Room Bar Pro","1080p60 AI Framing"],["Room Navigator","Touch Panel · PoE"],["ThousandEyes Agent","Webex Cloud Probe"]]
      },
      workplace: {
        eye:"Floor 2 · Open Workplace", hl1:"Wi-Fi 7 density.", hl2:"Zero Trust at every desk.",
        desc:"Catalyst 9166 6GHz coverage rings paired with Cisco ISE dynamic Security Group Tags isolating laptops, guests, and IoT devices.",
        cam:[11.5, 8.8, 10.5, 0, 5.6, 0],
        kpis:[["Wi-Fi 7 Clients","184","good"],["ISE SGT Policies","14 active","good"]],
        gear:[["4× Catalyst 9166 AP","6GHz · -48 dBm"],["Cisco Spaces","Occupancy & Air"],["Cisco ISE SGT","Dynamic Micro-Seg"]]
      },
      mdf: {
        eye:"Floor 1 · MDF & AI Core", hl1:"90W UPOE+ access.", hl2:"800G Silicon One spine.",
        desc:"Redundant vertical fiber trunks connect every floor slab to the raised-floor MDF and UCS X-Series AI core racks.",
        cam:[10.5, 4.8, 11.2, 0, 1.8, 0],
        kpis:[["PoE Utilization","2.4 kW (42%)","good"],["East–West Drops","0 threats","good"]],
        gear:[["Catalyst 9300X","90W UPOE+ Stack"],["Nexus 9300 800G","Silicon One Spine"],["Secure Firewall 3100","Threat Defense"]]
      }
    };
    let wZone = "campus", wLayer = "telemetry", wInc = false, wFix = false, wFixStep = 0, wFixTimer = null;
    let wCalls = [];
    const WALK_FIX_STEPS = [
      { t:"T+0.3s · Detect",      d:"ThousandEyes flags ISP Hop #6; Catalyst spots rogue Floor 2 port", tone:"warn" },
      { t:"T+0.5s · Quarantine",  d:"ISE locks magenta SGT cage around Desk 8 — lateral probes drop to 0", tone:"sec" },
      { t:"T+0.9s · SD-WAN Shift",d:"Backup green fiber riser carries Boardroom Webex cleanly around fault", tone:"info" },
      { t:"T+1.4s · Verified",    d:"Boardroom Webex restored to 4.4 MOS · 0 drops · 0 East–West spread", tone:"ok" }
    ];

    function syncWalk(fly = true) {
      const z = ZONES[wZone];
      const light = document.documentElement.getAttribute("data-theme") === "light";
      scene.background.setHex(light ? 0xe9f0f7 : 0x040b16);
      scene.fog.color.setHex(light ? 0xe9f0f7 : 0x040b16);
      slabMats.forEach(m => { m.color.setHex(light ? 0xdbe7f3 : 0x0c203a); m.opacity = light ? 0.88 : 0.78; });

      const activeFix = wFix ? wFixStep : 0; // 1=detect, 2=quarantine, 3=sdwan, 4=verified
      const alertOn = wInc && activeFix < 4;
      const isolated = activeFix >= 2;
      const rerouted = activeFix >= 3;

      drawWebexScreen(rerouted ? "recover" : (wInc ? "alert" : "nominal"));
      if (rogueMonMat) rogueMonMat.color.setHex(isolated ? 0xe5007e : (wInc ? 0xff3b4f : 0x02c8ff));
      incDome.visible = wInc && !isolated;
      iseCage.visible = isolated;
      probeTube.visible = wInc && !isolated;
      probePkt.visible = wInc && !isolated;

      riserTubes.forEach((m, i) => {
        if (i === 3) {
          m.color.setHex(0x6cc04a); m.opacity = rerouted ? 0.96 : 0.14;
          riserPkts[i].sp.visible = rerouted;
        } else if (i === 0 && wInc) {
          m.color.setHex(0xff3b4f); m.opacity = rerouted ? 0.22 : 0.95;
          riserPkts[i].sp.visible = !rerouted;
        } else {
          const baseCol = wLayer === "wifi" ? 0x6cc04a : wLayer === "sgt" ? 0xe5007e : 0x02c8ff;
          m.color.setHex(baseCol); m.opacity = wLayer === "telemetry" ? 0.85 : 0.35;
          riserPkts[i].sp.visible = true;
        }
      });
      wifiRings.forEach(r => {
        r.material.color.setHex(wLayer === "sgt" ? 0xe5007e : 0x02c8ff);
        r.visible = wLayer === "wifi" || !wInc;
      });
      sgtRings.forEach(r => { r.visible = wLayer === "sgt" || isolated; });

      const [cFl3, cFl2, cFl1] = wCalls;
      wCalls.forEach(c => c.hide());
      if (wInc && !wFix) {
        cFl3?.set("Webex Degraded · MOS 2.0", "Primary ISP Hop #6 · 4.8% loss", "alert", new THREE.Vector3(0, 12.6, -3.5));
        cFl2?.set("Rogue IoT Probe · Desk 8", "Lateral SMB probes → Floor 1 MDF", "alert", new THREE.Vector3(5.1, 7.6, 2.2));
      } else if (wFix) {
        if (activeFix === 1) {
          cFl3?.set("ThousandEyes: Hop #6 Fault", "Primary ISP degraded", "warn", new THREE.Vector3(0, 12.6, -3.5));
          cFl1?.set("Catalyst 9300X Alert", "Spotted rogue port Gi1/0/14", "warn", new THREE.Vector3(-4.2, 3.8, 0));
        } else if (activeFix === 2) {
          cFl2?.set("ISE Quarantined Desk 8", "Magenta SGT cage · 0 lateral probes", "sec", new THREE.Vector3(5.1, 7.6, 2.2));
        } else if (activeFix === 3) {
          cFl2?.set("Desk 8 Isolated", "Rest of Floor 2 healthy", "sec", new THREE.Vector3(5.1, 7.6, 2.2));
          cFl3?.set("SD-WAN Backup Fiber Active", "Shifting Boardroom Webex cleanly", "info", new THREE.Vector3(2.8, 12.3, -3.2));
        } else if (activeFix >= 4) {
          cFl3?.set("Webex Verified · MOS 4.4", "0 drops · Backup Fiber 11ms", "ok", new THREE.Vector3(0, 12.6, -3.5));
          cFl2?.set("Rogue Port Contained", "ISE SGT 14 revoked", "ok", new THREE.Vector3(5.1, 7.6, 2.2));
        }
      }

      if (fly) flyCamera(...z.cam);
      document.getElementById("w3d-wi-eye").textContent = z.eye;
      document.getElementById("w3d-wi-hl").innerHTML = `${z.hl1} <span class="grad">${z.hl2}</span>`;
      document.getElementById("w3d-wi-desc").textContent = wInc && !wFix
        ? "Incident active: Rogue IoT probe at Floor 2 Desk 8 is probing Floor 1 MDF while Primary ISP jitter degrades Floor 3 Boardroom Webex. Click Apply One Cisco to watch 4-step containment."
        : (wFix ? WALK_FIX_STEPS[Math.max(0, activeFix - 1)].d : z.desc);
      const st = document.getElementById("w3d-wi-st");
      st.textContent = rerouted && activeFix >= 4 ? "Protected" : (wFix ? `Step ${activeFix}/4` : (wInc ? "Incident" : "Nominal"));
      st.className = "w3d-badge " + (alertOn ? "ill" : "pub");
      document.getElementById("w3d-wi-kpis").innerHTML = z.kpis.map(([l, v]) => {
        const degraded = wInc && !rerouted;
        const val = degraded && l.includes("MOS") ? "2.0 / 5" : (degraded && l.includes("Latency") ? "142 ms" : (degraded && l.includes("Health") ? "84.2%" : v));
        return `<div><div class="w3d-kpi-l">${l}</div><div class="w3d-kpi-v ${degraded ? 'bad' : 'good'}">${val}</div></div>`;
      }).join("");
      const stepsEl = document.getElementById("w3d-wi-steps");
      if (stepsEl) {
        stepsEl.style.display = wFix ? "flex" : "none";
        if (wFix) {
          stepsEl.innerHTML = WALK_FIX_STEPS.map((s, i) => {
            const sn = i + 1;
            const cls = sn === activeFix ? `is-active ${s.tone === 'ok' ? 'ok' : ''}` : (sn < activeFix ? "is-done" : "");
            return `<div class="w3d-walk-step ${cls}" data-fs="${sn}"><strong>${s.t}</strong><span>${sn < activeFix ? "✓" : sn === activeFix ? "Active" : ""}</span></div>`;
          }).join("");
          stepsEl.querySelectorAll(".w3d-walk-step").forEach(el => el.addEventListener("click", () => {
            clearInterval(wFixTimer); wFixTimer = null;
            wFixStep = +el.dataset.fs; syncWalk(false);
          }));
        }
      }
      document.getElementById("w3d-wi-gear").innerHTML = z.gear.map(([n, s], i) => {
        const bad = wInc && !rerouted && i === 0;
        return `<div class="w3d-row"><div><div style="font-weight:700;">${n}</div><div class="w3d-sub">${s}</div></div><span class="w3d-rpill ${bad ? 'bad' : 'ok'}">${bad ? 'Alert' : 'Healthy'}</span></div>`;
      }).join("");

      const WALK_STORY = [
        { pill:"1. Normal Office", tone:"info", title:"All 3 floors run smoothly on one Cisco network", text:"Floor 3 hosts a crisp Webex boardroom call, Floor 2 powers Wi-Fi 7 desks, and Floor 1 runs the core fiber switches.", look:"Look inside the building: blue fiber lines carry healthy traffic up from Floor 1 to every floor." },
        { pill:"2. Problems Hit",  tone:"alert",title:"Two problems strike at once on Floor 2 and Floor 3", text:"A suspicious device at Floor 2 Desk 8 probes servers on Floor 1 while the main internet line degrades the Floor 3 Webex call.", look:"Look at Floor 2 & Floor 3: Desk 8 glows red with a red probe line, and the Floor 3 Webex wall turns red." },
        { pill:"3. Isolate Desk 8",tone:"sec",  title:"Cisco locks down ONLY Desk 8 in half a second", text:"Cisco ISE wraps Desk 8 in a zero-trust quarantine box automatically—blocking the probe while every other desk stays online.", look:"Look at Floor 2 Desk 8: the magenta security cage snaps shut around that one desk." },
        { pill:"4. Save Webex",    tone:"ok",   title:"Backup fiber saves the Boardroom call with zero drops", text:"Cisco SD-WAN switches the meeting onto the green backup fiber trunk—look at the Floor 3 Webex wall turning green again!", look:"Look at Floor 3: the green backup fiber lights up on the right and Webex returns to MOS 4.4." }
      ];
      const wStoryIdx = !wInc ? 0 : (!wFix ? 1 : (wFixStep <= 2 ? 2 : 3));
      const ws = WALK_STORY[wStoryIdx];
      const wStg = document.getElementById("w3d-w-stage");
      if (wStg) { wStg.textContent = `Step ${wStoryIdx + 1} of 4`; wStg.className = `w3d-stage-pill ${ws.tone}`; }
      const wTi = document.getElementById("w3d-w-stitle"); if (wTi) wTi.textContent = ws.title;
      const wTx = document.getElementById("w3d-w-stext"); if (wTx) wTx.textContent = ws.text;
      const wLk = document.getElementById("w3d-w-look"); if (wLk) wLk.className = `w3d-look-cue ${ws.tone}`;
      const wDc = ws.tone === "alert" ? "#ff4d63" : ws.tone === "sec" ? "#e5007e" : ws.tone === "ok" ? "#6cc04a" : "#02c8ff";
      const wDt = document.getElementById("w3d-w-look-dot"); if (wDt) { wDt.style.background = wDc; wDt.style.boxShadow = `0 0 8px ${wDc}`; }
      const wLt = document.getElementById("w3d-w-look-txt"); if (wLt) wLt.textContent = ws.look;
      const wPr = document.getElementById("w3d-w-prog"); if (wPr) wPr.style.width = `${(wStoryIdx + 1) * 25}%`;
      const wSteps = document.getElementById("w3d-w-steps");
      if (wSteps) {
        wSteps.innerHTML = WALK_STORY.map((s, i) => {
          const cls = i === wStoryIdx ? `is-active ${s.tone === 'alert' ? 'alert' : s.tone === 'ok' ? 'ok' : ''}` : (i < wStoryIdx ? "is-done" : "");
          return `<button type="button" class="w3d-step-btn ${cls}" data-ws="${i}"><span class="num">${i < wStoryIdx ? "✓" : i + 1}</span><span>${s.pill.replace(/^\d+\.\s*/, "")}</span></button>`;
        }).join("");
        wSteps.querySelectorAll(".w3d-step-btn").forEach(btn => btn.addEventListener("click", () => setWalkStoryStep(+btn.dataset.ws, true)));
      }
    }

    let wAutoTimer = null;
    function stopWalkAuto() {
      if (wAutoTimer) { clearInterval(wAutoTimer); wAutoTimer = null; }
      const b = document.getElementById("w3d-w-play");
      if (b) { b.textContent = "Auto-Play"; b.classList.remove("primary"); }
    }
    function setWalkStoryStep(idx, stopAuto = true) {
      if (stopAuto) stopWalkAuto();
      clearInterval(wFixTimer); wFixTimer = null;
      const step = (idx + 4) % 4;
      const incBtn = document.getElementById("w3d-w-inc");
      const fixBtn = document.getElementById("w3d-w-fix");
      if (step === 0) { wInc = false; wFix = false; wFixStep = 0; wZone = "campus"; }
      else if (step === 1) { wInc = true; wFix = false; wFixStep = 0; wZone = "campus"; }
      else if (step === 2) { wInc = true; wFix = true; wFixStep = 2; wZone = "workplace"; }
      else { wInc = true; wFix = true; wFixStep = 4; wZone = "boardroom"; }
      incBtn?.classList.toggle("active", wInc);
      if (fixBtn) { fixBtn.style.display = wInc ? "inline-flex" : "none"; fixBtn.classList.toggle("active", wFix); }
      document.querySelectorAll("#w3d-w-zones button").forEach(x => x.classList.toggle("active", x.dataset.z === wZone));
      syncWalk(true);
    }
    document.getElementById("w3d-w-sback")?.addEventListener("click", () => {
      const cur = !wInc ? 0 : (!wFix ? 1 : (wFixStep <= 2 ? 2 : 3));
      setWalkStoryStep(cur - 1, true);
    });
    document.getElementById("w3d-w-snext")?.addEventListener("click", () => {
      const cur = !wInc ? 0 : (!wFix ? 1 : (wFixStep <= 2 ? 2 : 3));
      setWalkStoryStep(cur + 1, true);
    });
    document.getElementById("w3d-w-play")?.addEventListener("click", e => {
      if (wAutoTimer) { stopWalkAuto(); return; }
      e.target.textContent = "Pause"; e.target.classList.add("primary");
      let cur = !wInc ? 0 : (!wFix ? 1 : (wFixStep <= 2 ? 2 : 3));
      wAutoTimer = setInterval(() => {
        if (!isOpen || currentWorld !== "walk") return;
        cur = (cur + 1) % 4;
        setWalkStoryStep(cur, false);
      }, 4600);
    });

    document.querySelectorAll("#w3d-w-zones button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("#w3d-w-zones button").forEach(x => x.classList.remove("active"));
      b.classList.add("active"); wZone = b.dataset.z; syncWalk(true);
    }));
    document.querySelectorAll("#w3d-w-layers button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("#w3d-w-layers button").forEach(x => x.classList.remove("active"));
      b.classList.add("active"); wLayer = b.dataset.l; syncWalk(false);
    }));
    document.getElementById("w3d-w-inc")?.addEventListener("click", e => {
      clearInterval(wFixTimer); wFixTimer = null;
      wInc = !wInc; wFix = false; wFixStep = 0;
      e.target.classList.toggle("active", wInc);
      const fixBtn = document.getElementById("w3d-w-fix");
      if (fixBtn) { fixBtn.style.display = wInc ? "inline-flex" : "none"; fixBtn.classList.remove("active"); }
      syncWalk(false);
    });
    document.getElementById("w3d-w-fix")?.addEventListener("click", e => {
      clearInterval(wFixTimer); wFixTimer = null;
      wFix = !wFix; wFixStep = wFix ? 1 : 0;
      e.target.classList.toggle("active", wFix);
      syncWalk(false);
      if (wFix) {
        wFixTimer = setInterval(() => {
          if (!isOpen || currentWorld !== "walk" || !wFix) { clearInterval(wFixTimer); return; }
          if (wFixStep < 4) { wFixStep++; syncWalk(false); }
          else { clearInterval(wFixTimer); wFixTimer = null; }
        }, 1250);
      }
    });

    return {
      scene,
      syncTheme() { syncWalk(false); },
      enter() {
        clearLabels();
        addLabel3D(new THREE.Vector3(-4.5, 10.6, -2.5), "Floor 3 · Exec Boardroom", "Webex Room Bar Pro", "#6cc04a", () => document.querySelector('#w3d-w-zones button[data-z="boardroom"]')?.click());
        addLabel3D(new THREE.Vector3(5.2, 6.8, 2.2), "Floor 2 · Open Workplace", "Wi-Fi 7 + ISE SGT", "#02c8ff", () => document.querySelector('#w3d-w-zones button[data-z="workplace"]')?.click());
        addLabel3D(new THREE.Vector3(-4.2, 3.6, 2.5), "Floor 1 · MDF & AI Core", "Catalyst 9300X + Nexus 800G", "#7fe3ff", () => document.querySelector('#w3d-w-zones button[data-z="mdf"]')?.click());
        wCalls = [
          addCallout3D(new THREE.Vector3(0, 12.6, -3.5), "", "", "alert"),
          addCallout3D(new THREE.Vector3(5.1, 7.6, 2.2), "", "", "alert"),
          addCallout3D(new THREE.Vector3(-4.2, 3.8, 0), "", "", "warn")
        ];
        syncWalk(true);
      },
      update(dt, elapsed) {
        riserPkts.forEach(p => {
          if (!p.sp.visible) return;
          p.t = (p.t + dt * (p.isBackup ? 0.52 : 0.34)) % 1;
          p.sp.position.copy(p.c.getPoint(p.t));
        });
        if (probePkt.visible) probePkt.position.copy(probeCurve.getPoint((elapsed * 0.65) % 1));
        wifiRings.forEach((r, i) => {
          if (!r.visible) return;
          const ph = (elapsed * (wLayer === "wifi" ? 0.85 : 0.55) + i * 0.25) % 1;
          const s = 0.85 + ph * (wLayer === "wifi" ? 1.65 : 1.05);
          r.scale.set(s, s, 1); r.material.opacity = (wLayer === "wifi" ? 0.72 : 0.42) * (1 - ph);
        });
        if (incDome.visible) {
          const s = 0.92 + Math.sin(elapsed * 5.2) * 0.14;
          incDome.scale.set(s, s, s); incDome.rotation.y += dt * 0.7;
        }
        if (iseCage.visible) iseCage.rotation.y = Math.sin(elapsed * 1.4) * 0.08;
      }
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // LIFECYCLE & RENDER LOOP
  // ════════════════════════════════════════════════════════════════════════
  async function bootEngine() {
    if (booted) return;
    mountOverlayDOM();
    await ensureThree();
    canvas = document.getElementById("cpn-worlds-canvas");
    labelsEl = document.getElementById("cpn-worlds-labels");

    const { w, h } = overlaySize();
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    camera = new THREE.PerspectiveCamera(44, w / Math.max(1, h), 0.1, 400);
    camCtrl.pos = new THREE.Vector3(0, 1.4, 4.4);
    camCtrl.target = new THREE.Vector3(0, 0, 0);
    camCtrl.desiredPos = new THREE.Vector3(0, 1.4, 4.4);
    camCtrl.desiredTarget = new THREE.Vector3(0, 0, 0);

    canvas.addEventListener("pointerdown", e => { camCtrl.dragging = true; camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY; });
    window.addEventListener("pointerup", () => { camCtrl.dragging = false; });
    window.addEventListener("pointermove", e => {
      if (!camCtrl.dragging || !isOpen) return;
      const dx = (e.clientX - camCtrl.lastX) * 0.0065, dy = (e.clientY - camCtrl.lastY) * 0.0055;
      camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY;
      const off = camCtrl.desiredPos.clone().sub(camCtrl.desiredTarget);
      const sph = new THREE.Spherical().setFromVector3(off);
      sph.theta -= dx; sph.phi = Math.max(0.18, Math.min(Math.PI - 0.18, sph.phi - dy));
      off.setFromSpherical(sph); camCtrl.desiredPos.copy(camCtrl.desiredTarget).add(off);
    });
    canvas.addEventListener("wheel", e => {
      if (!isOpen) return;
      e.preventDefault();
      const off = camCtrl.desiredPos.clone().sub(camCtrl.desiredTarget);
      off.setLength(THREE.MathUtils.clamp(off.length() * (e.deltaY > 0 ? 1.08 : 0.92), 1.9, 65));
      camCtrl.desiredPos.copy(camCtrl.desiredTarget).add(off);
    }, { passive: false });
    window.addEventListener("resize", resizeRenderer);

    worlds = {
      globe: buildGlobeWorld(),
      hex:   buildHexWorld(),
      walk:  buildWalkWorld()
    };
    clock = new THREE.Clock();
    booted = true;
  }

  function selectWorld(id, opts = {}) {
    if (!worlds || !worlds[id]) return;
    currentWorld = id;
    document.querySelectorAll("#cpn-worlds-overlay .w3d-tab").forEach(b => b.classList.toggle("active", b.dataset.w3d === id));
    document.querySelectorAll("#cpn-worlds-overlay .w3d-hud").forEach(h => h.classList.toggle("active", h.id === "w3d-hud-" + id));
    if (id === "globe" && opts) worlds.globe.setConfig(opts);
    worlds[id].enter();
    camCtrl.pos.copy(camCtrl.desiredPos).multiplyScalar(1.06);
    camCtrl.target.copy(camCtrl.desiredTarget);
    syncThemeUI();
    window.__cpnDeepLink?.syncUrl?.();
  }

  let lastFrameMs = 0;
  let visBound = false;

  function onVisibilityChange() {
    if (!isOpen) return;
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!rafId) {
      if (clock) clock.getDelta();
      lastFrameMs = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  function loop(now) {
    if (!isOpen || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(loop);
    // Cap to ~60fps so 120Hz ProMotion displays don't double-render WebGL.
    if (lastFrameMs && now - lastFrameMs < 15.5) return;
    lastFrameMs = now;
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (!camCtrl.dragging && currentWorld === "walk") {
      const off = camCtrl.desiredPos.clone().sub(camCtrl.desiredTarget);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.032);
      camCtrl.desiredPos.copy(camCtrl.desiredTarget).add(off);
    }
    const k = 1 - Math.exp(-dt * 4.5);
    if (currentWorld === "globe") {
      const sCur = new THREE.Spherical().setFromVector3(camCtrl.pos);
      const sDst = new THREE.Spherical().setFromVector3(camCtrl.desiredPos);
      let dTheta = sDst.theta - sCur.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;
      sCur.theta += dTheta * k;
      sCur.phi += (sDst.phi - sCur.phi) * k;
      sCur.radius += (sDst.radius - sCur.radius) * k;
      camCtrl.pos.setFromSpherical(sCur);
    } else {
      camCtrl.pos.lerp(camCtrl.desiredPos, k);
    }
    camCtrl.target.lerp(camCtrl.desiredTarget, k);
    camera.position.copy(camCtrl.pos);
    camera.lookAt(camCtrl.target);

    const w = worlds[currentWorld];
    w.update(dt, elapsed);
    renderer.render(w.scene, camera);
    updateLabels3D();
  }

  let opening = false;

  async function open(worldId = "globe", opts = {}) {
    if (opening) return;
    opening = true;
    try {
      window.__cpnPqcStudio?.close?.();
      window.__cpnSimulator?.close?.({ skipRestore: true });
      window.__cpnTimeMachine?.close?.({ skipRestore: true });
      window.__cpnSolutionsUI?.closeOverlay?.();
      window.CPN_RefreshTimeline?.close?.();
      window.CPN_AcquisitionTimeline?.close?.();
      await bootEngine();
      if (!visBound) {
        document.addEventListener("visibilitychange", onVisibilityChange);
        visBound = true;
      }
      const ov = document.getElementById("cpn-worlds-overlay");
      ov?.classList.add("open");
      document.body.classList.add("worlds-3d-open");
      document.getElementById("tools-worlds-btn")?.classList.add("active");
      isOpen = true;
      resizeRenderer();
      lastFrameMs = 0;
      clock.start();
      selectWorld(worldId, opts);
      cancelAnimationFrame(rafId);
      rafId = document.hidden ? 0 : requestAnimationFrame(loop);
    } catch (err) {
      console.error("[3D Worlds] failed to open:", err);
      const t = document.getElementById("toast");
      if (t) {
        t.textContent = "3D Worlds requires WebGL and network/HTTP access for Three.js.";
        t.classList.add("show");
        setTimeout(() => t.classList.remove("show"), 3600);
      }
    } finally {
      opening = false;
    }
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    document.body.classList.remove("worlds-3d-open");
    document.getElementById("cpn-worlds-overlay")?.classList.remove("open");
    document.getElementById("tools-worlds-btn")?.classList.remove("active");
  }

  function injectLauncher() {
    const tools = document.getElementById("tools");
    if (tools && !document.getElementById("tools-worlds-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "tools-worlds-btn";
      b.className = "tools-btn";
      b.title = "Open 3D Worlds — Mission Globe, Hex Digital Twin, and Cutaway Walk";
      b.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><ellipse cx="8" cy="8" rx="2.6" ry="5.8"/><path d="M2.2 8h11.6"/></svg><span>3D Worlds</span>`;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isOpen) close();
        else open("globe");
      });
      tools.appendChild(b);
    }
  }

  window.__cpnWorlds3D = {
    open,
    close,
    selectWorld,
    getCurrentWorld: () => currentWorld,
    isOpen: () => isOpen,
    syncTheme: syncThemeUI
  };

  injectLauncher();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectLauncher);
  }
  setTimeout(injectLauncher, 120);
})();
