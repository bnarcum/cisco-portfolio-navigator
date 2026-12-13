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
    activeLabels.push({ el, pos: vec3.clone(), tmp: new THREE.Vector3() });
    return el;
  }
  function updateLabels3D() {
    const w = window.innerWidth, h = window.innerHeight;
    for (const item of activeLabels) {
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
          <div class="w3d-glass w3d-dock">
            <div class="w3d-swim-top">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <button type="button" class="w3d-btn primary" id="w3d-g-play">Pause</button>
                <span id="w3d-g-clock" style="font-size:12px;font-weight:700;color:#02c8ff;min-width:52px;">T+0.4s</span>
                <input type="range" id="w3d-g-scrub" min="0" max="100" value="35" style="width:220px;accent-color:#02c8ff;cursor:pointer;"/>
                <span id="w3d-g-cap" style="font-size:12px;font-weight:600;"></span>
              </div>
              <span style="font-size:11px;color:#7fa0be;">Drag timeline or click any swimlane bar</span>
            </div>
            <div class="w3d-swim-rows" id="w3d-g-swims"></div>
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
          <aside class="w3d-glass w3d-rail-l" style="top:auto;bottom:22px;width:410px;">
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
                <button type="button" class="w3d-btn" id="w3d-h-prev">← Prev</button>
                <button type="button" class="w3d-btn primary" id="w3d-h-next">Next →</button>
              </div>
            </div>
          </aside>
          <aside class="w3d-glass w3d-rail-r">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="w3d-eyebrow">How Products Reinforce</span>
              <span class="w3d-badge mod">Detect → Verify</span>
            </div>
            <div style="font-size:14.5px;font-weight:700;" id="w3d-h-rtitle"></div>
            <div id="w3d-h-roles"></div>
          </aside>
          <div class="w3d-hint">Drag to orbit · Scroll to zoom · Use ← / → arrows to fly between architecture chapters</div>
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
            <div class="w3d-eyebrow">Active Cisco Gear</div>
            <div id="w3d-wi-gear"></div>
          </aside>
          <div class="w3d-hint">Click any floor pill for a smooth camera glide · Drag to orbit · Scroll to inspect gear</div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    ov.querySelectorAll(".w3d-tab").forEach(btn => {
      btn.addEventListener("click", () => selectWorld(btn.dataset.w3d));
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
      siteId:"lon", eye:"London HQ · Ransomware Defense", hl1:"Zero-day lateral probe.", hl2:"Contained in 1.8 seconds.",
      desc:"Anomalous SMB encryption starts on London Floor 4. ISE revokes SGT, Hypershield drops East–West probes, and Cloud Control verifies closure across 12 hubs.",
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
      siteId:"tok", eye:"Tokyo Hub · Branch ISP Brownout", hl1:"Carrier transit brownout.", hl2:"Sub-second SD-WAN shift.",
      desc:"External transit hop #6 spikes to 4.8% packet loss between Tokyo and Singapore. ThousandEyes isolates the exact carrier hop while SD-WAN moves Webex seamlessly.",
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
      siteId:"dfw", eye:"Dallas AI Data Center · 256-GPU Burst", hl1:"Synchronized AI training burst.", hl2:"98% fabric utilization.",
      desc:"All-Reduce collectives surge across Dallas 800G Silicon One leaf-spine switches. Nexus Dashboard tunes congestion live while AI Defense guards runtime inference.",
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
      siteId:"nyc", eye:"Global WAN · Post-Quantum Readiness", hl1:"Quantum-safe cryptography.", hl2:"Aligned to CNSA 2.0.",
      desc:"Cisco IQ inventories legacy RSA/ECC tunnels worldwide while IOS-XE MACsec, IPsec, Secure Firewall, and Cloud Control phase in public PQC roadmap targets.",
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
    GLOBE_LINKS.forEach(([aId, bId], i) => {
      const a = siteMap[aId].pos, b = siteMap[bId].pos;
      const dist = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(1.06 + Math.min(dist, 1.6) * 0.18);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      scene.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, 36, 0.0042, 6, false),
        new THREE.MeshBasicMaterial({ color: 0x2fb4ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending })
      ));
      const sp = getGlowSprite(0x7fe3ff, 0.095);
      scene.add(sp);
      pulses.push({ curve, sp, t: (i * 0.17) % 1, speed: 0.16 + (i % 4) * 0.03 });
    });

    const dynGroup = new THREE.Group();
    scene.add(dynGroup);
    const gState = { sc: "ransomware", mode: "with", t: 35, playing: true };

    function syncTimeline() {
      const S = GLOBE_SCENS[gState.sc] || GLOBE_SCENS.ransomware;
      const M = S[gState.mode];
      const stepIdx = Math.min(4, Math.floor(gState.t / 20));
      const sec = ((gState.t / 100) * (gState.mode === "with" ? 1.8 : 19.4)).toFixed(1);
      document.getElementById("w3d-g-clock").textContent = S.isPublic ? `Step ${stepIdx + 1}` : (gState.mode === "with" ? `T+${sec}s` : `T+${sec}h`);
      document.getElementById("w3d-g-cap").textContent = M.caps[stepIdx];
      document.getElementById("w3d-g-scrub").value = Math.round(gState.t);
      const sw = document.getElementById("w3d-g-swims");
      sw.innerHTML = M.lanes.map(ln => `
        <div class="w3d-swim-row">
          <div class="w3d-swim-lbl">${ln.n}</div>
          <div class="w3d-swim-track">
            ${ln.b.map(x => `<div class="w3d-swim-bar" data-j="${x.l+5}" style="left:${x.l}%;width:${x.w}%;background:${x.c}2b;border:1px solid ${x.c}aa;color:inherit;">${x.t}</div>`).join("")}
            <div class="w3d-playhead" style="left:${gState.t}%;"></div>
          </div>
        </div>`).join("");
      sw.querySelectorAll(".w3d-swim-bar").forEach(el => el.addEventListener("click", () => {
        gState.t = +el.dataset.j; gState.playing = false;
        document.getElementById("w3d-g-play").textContent = "Play";
        syncTimeline();
      }));
    }

    function syncScenario(fly = true) {
      const S = GLOBE_SCENS[gState.sc] || GLOBE_SCENS.ransomware;
      const M = S[gState.mode];
      const site = siteMap[S.siteId];
      landUniforms.uFocus.value.copy(site.pos).normalize();
      landUniforms.uWaveCol.value.set(gState.mode === "with" ? 0x6cc04a : 0xff3b4f);

      while (dynGroup.children.length) dynGroup.remove(dynGroup.children[0]);
      if (gState.mode === "with") {
        const top = site.pos.clone().normalize().multiplyScalar(1.56);
        dynGroup.add(new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.LineCurve3(site.pos, top), 12, 0.011, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.80, blending: THREE.AdditiveBlending })
        ));
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 20, 20),
          new THREE.MeshBasicMaterial({ color: 0x6cc04a, transparent: true, opacity: 0.24, wireframe: true })
        );
        dome.position.copy(site.pos);
        dynGroup.add(dome);
      } else {
        S.blast.forEach(bid => {
          const b = siteMap[bid].pos;
          const mid = site.pos.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(1.24);
          dynGroup.add(new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(site.pos, mid, b), 28, 0.009, 6, false),
            new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending })
          ));
        });
      }

      if (fly) {
        const cp = site.pos.clone().normalize().multiplyScalar(3.35).add(new THREE.Vector3(0, 0.55, 0));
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
      document.getElementById("w3d-g-hl").innerHTML = `${S.hl1} <span class="grad">${S.hl2}</span>`;
      document.getElementById("w3d-g-desc").textContent = S.desc;
      const st = document.getElementById("w3d-g-st");
      st.textContent = gState.mode === "with" ? "Protected" : "Exposed";
      st.className = "w3d-badge " + (gState.mode === "with" ? "pub" : "ill");
      document.getElementById("w3d-g-kpis").innerHTML = M.kpis.map(([l, v, c]) =>
        `<div><div class="w3d-kpi-l">${l}</div><div class="w3d-kpi-v ${c}">${v}</div></div>`
      ).join("");
      document.getElementById("w3d-g-tel").innerHTML = M.docks.map(([t, b, m]) =>
        `<div class="w3d-row"><div><div style="font-weight:700;">${t}</div><div class="w3d-sub">${b}</div></div><span class="w3d-rpill ${gState.mode==='with'?'ok':'bad'}">${m}</span></div>`
      ).join("");
      syncTimeline();
    }

    document.querySelectorAll("#w3d-g-scen button").forEach(b => b.addEventListener("click", () => {
      gState.sc = b.dataset.sc; gState.t = 12; syncScenario(true);
    }));
    document.querySelectorAll("#w3d-g-mode button").forEach(b => b.addEventListener("click", () => {
      gState.mode = b.dataset.m; syncScenario(false);
    }));
    document.getElementById("w3d-g-scrub")?.addEventListener("input", e => {
      gState.t = +e.target.value; gState.playing = false;
      document.getElementById("w3d-g-play").textContent = "Play";
      syncTimeline();
    });
    document.getElementById("w3d-g-play")?.addEventListener("click", e => {
      gState.playing = !gState.playing;
      e.target.textContent = gState.playing ? "Pause" : "Play";
    });

    return {
      scene,
      setConfig(opts = {}) {
        if (opts.scenario && GLOBE_SCENS[opts.scenario]) gState.sc = opts.scenario;
        if (opts.mode === "with" || opts.mode === "without") gState.mode = opts.mode;
      },
      enter() {
        clearLabels();
        GLOBE_SITES.filter(s => s.hub).forEach(s => {
          addLabel3D(sitePins[s.id].headPos, s.name, s.id === (GLOBE_SCENS[gState.sc]?.siteId) ? "Active" : "", "#02c8ff", () => {
            const cp = siteMap[s.id].pos.clone().normalize().multiplyScalar(3.35).add(new THREE.Vector3(0, 0.45, 0));
            flyCamera(cp.x, cp.y, cp.z, 0, 0, 0);
          });
        });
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
        if (gState.playing) {
          gState.t = (gState.t + dt * 7.5) % 100;
          syncTimeline();
        }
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
          ["Detect","Catalyst + Nexus","Streams encrypted traffic analytics directly from campus and data center ports."],
          ["Decide","Cisco ISE + Duo","Evaluates continuous zero-trust posture and assigns Security Group Tags."],
          ["Enforce","Cisco Hypershield","Applies kernel and switch micro-segmentation without perimeter chokepoints."],
          ["Verify","Cisco XDR","Correlates telemetry across domains to confirm zero lateral spread."]
        ],
        notes:"Talking point: Most security tools bolt onto the edge after the fact. Cisco embeds visibility and policy enforcement directly inside the fabric customers already run."
      },
      {
        eye:"Chapter 2 · Splunk Observability", hl1:"See every hop inside and out.", hl2:"Zero blind spots.",
        lede:"ThousandEyes agents inside Catalyst switches and Webex rooms stream live digital-experience telemetry directly into Splunk.",
        layers:["core","obs"], cam:[14, 13, 18.5, 4, 2, -1], fog:0x131122,
        title:"Full-Stack Digital Resilience",
        roles:[
          ["Detect","ThousandEyes","Traces Wi-Fi, ISP transit, and SaaS paths from inside every branch."],
          ["Decide","Splunk Platform","Correlates network loss with application latency and business KPIs."],
          ["Enforce","Catalyst SD-WAN","Shifts Webex and critical apps sub-second onto clean fiber paths."],
          ["Verify","Webex Control Hub","Confirms audio and video quality stayed above 4.2 MOS throughout."]
        ],
        notes:"Talking point: Ask how long their last ISP-versus-application war room took. Embedded ThousandEyes plus Splunk ends finger-pointing in under a minute."
      },
      {
        eye:"Chapter 3 · Cloud Control AgenticOps", hl1:"One AI Canvas across domains.", hl2:"Hours compressed to seconds.",
        lede:"Cisco Cloud Control unites Networking, Security, and Splunk observability under one autonomous control plane.",
        layers:["core","sec","obs","ctrl"], cam:[0, 16.5, 24.5, 0, 2.2, 0.5], fog:0x021b2c,
        title:"Closed-Loop AgenticOps",
        roles:[
          ["Detect","Splunk + ThousandEyes","Surfaces weak operational signals hours before users file tickets."],
          ["Decide","Cisco AI Canvas","Assembles cross-domain root cause and proposes a verified remediation."],
          ["Enforce","Cloud Control","Executes policy, routing, and isolation changes across one control plane."],
          ["Verify","Audit & KPI Loop","Logs every automated action with full human-in-the-loop governance."]
        ],
        notes:"Talking point: Every Cisco domain added to the portfolio compounds the intelligence of Cloud Control rather than adding another disconnected dashboard."
      }
    ];
    let chap = 0, activeLayers = new Set(["core","sec","obs","ctrl"]), autoTimer = null;

    function syncHex(fly = true) {
      const c = CHAPTERS[chap];
      scene.fog.color.setHex(c.fog);
      linkObjs.forEach(l => { const on = activeLayers.has(l.layer); l.tube.visible = on; l.photon.visible = on; });
      if (fly) flyCamera(...c.cam);
      document.getElementById("w3d-h-eye").textContent = c.eye;
      document.getElementById("w3d-h-hl").innerHTML = `${c.hl1} <span class="grad">${c.hl2}</span>`;
      document.getElementById("w3d-h-lede").textContent = c.lede;
      document.getElementById("w3d-h-rtitle").textContent = c.title;
      document.getElementById("w3d-h-notes").textContent = c.notes;
      document.getElementById("w3d-h-roles").innerHTML = c.roles.map(([tag, pr, why]) =>
        `<div class="w3d-row"><span class="w3d-rtag">${tag}</span><div><div style="font-weight:700;">${pr}</div><div class="w3d-sub">${why}</div></div></div>`
      ).join("");
      document.getElementById("w3d-h-dots").innerHTML = CHAPTERS.map((_, i) =>
        `<div class="w3d-dot ${i === chap ? 'active' : ''}" data-ci="${i}"></div>`
      ).join("");
      document.querySelectorAll("#w3d-h-dots .w3d-dot").forEach(d => d.addEventListener("click", () => setChap(+d.dataset.ci)));
    }
    function setChap(i) {
      chap = (i + CHAPTERS.length) % CHAPTERS.length;
      activeLayers = new Set(CHAPTERS[chap].layers);
      document.querySelectorAll("[data-w3d-hl]").forEach(b => b.classList.toggle("active", activeLayers.has(b.dataset.w3dHl)));
      syncHex(true);
    }
    document.querySelectorAll("[data-w3d-hl]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.w3dHl;
      if (activeLayers.has(k)) activeLayers.delete(k); else activeLayers.add(k);
      b.classList.toggle("active", activeLayers.has(k));
      syncHex(false);
    }));
    document.getElementById("w3d-h-prev")?.addEventListener("click", () => setChap(chap - 1));
    document.getElementById("w3d-h-next")?.addEventListener("click", () => setChap(chap + 1));
    document.getElementById("w3d-h-notes-btn")?.addEventListener("click", e => {
      e.target.classList.toggle("active"); document.getElementById("w3d-h-notes")?.classList.toggle("open");
    });
    document.getElementById("w3d-h-auto")?.addEventListener("click", e => {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; e.target.textContent = "Play Story"; }
      else { e.target.textContent = "Stop Story"; autoTimer = setInterval(() => { if (isOpen && currentWorld === "hex") setChap(chap + 1); }, 4800); }
    });
    document.addEventListener("keydown", e => {
      if (!isOpen || currentWorld !== "hex") return;
      if (e.key === "ArrowRight") setChap(chap + 1);
      if (e.key === "ArrowLeft") setChap(chap - 1);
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
        setChap(chap);
      },
      update(dt, elapsed) {
        haloRing.rotation.z += dt * 0.14;
        dust.rotation.y += dt * 0.015;
        BEACONS.forEach((b, i) => {
          const bm = bMap[b.id];
          bm.orb.rotation.y += dt * 0.8;
          const s = 1 + Math.sin(elapsed * 2.2 + i) * 0.12;
          bm.ring.scale.set(s, s, 1);
        });
        linkObjs.forEach(l => {
          if (!l.photon.visible) return;
          l.t = (l.t + dt * 0.28) % 1;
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

    // FL2 Open Workplace + Wi-Fi 7 Rings
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e3652, roughness: 0.5, metalness: 0.2 });
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const dx = -5.1 + c * 3.4, dz = r === 0 ? -2.2 : 2.2;
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.15), deskMat); desk.position.set(dx, 5.55, dz); scene.add(desk);
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.48, 0.06), new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.72 }));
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

    // FL3 Executive Boardroom + Live Webex Room Bar Pro Media Wall
    const table = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 2.8), new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.45, metalness: 0.15 }));
    table.position.set(0, 9.95, 0.5); scene.add(table);
    const wc = document.createElement("canvas"); wc.width = 512; wc.height = 192;
    const wg = wc.getContext("2d");
    wg.fillStyle = "#061529"; wg.fillRect(0, 0, 512, 192);
    wg.strokeStyle = "#02c8ff"; wg.lineWidth = 4; wg.strokeRect(8, 8, 240, 176); wg.strokeRect(264, 8, 240, 176);
    wg.fillStyle = "#6cc04a"; wg.font = "bold 20px CiscoSansTT, system-ui, sans-serif"; wg.fillText("Webex Room Bar Pro", 24, 48);
    wg.fillStyle = "#7fe3ff"; wg.font = "600 15px CiscoSansTT, system-ui, sans-serif"; wg.fillText("MOS 4.4 · 1080p60 · AI Framing", 24, 84);
    wg.fillStyle = "#eef6fc"; wg.fillText("ThousandEyes Path: 12ms", 280, 48);
    wg.fillStyle = "#6cc04a"; wg.fillText("Zero Trust SGT: Verified", 280, 84);
    const webexScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) }));
    webexScreen.position.set(0, 11.2, -4.55); scene.add(webexScreen);
    const glassBack = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x163858, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.4 }));
    glassBack.position.set(0, 10.8, -4.7); scene.add(glassBack);

    const riserCurves = [
      new THREE.CatmullRomCurve3([new THREE.Vector3(-5.2, 2.8, -2.2), new THREE.Vector3(-5.2, 6.5, -2.2), new THREE.Vector3(0, 10.5, -4.2)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3( 5.0, 2.8,  2.2), new THREE.Vector3( 5.0, 6.5,  2.2), new THREE.Vector3(4.2, 8.6, 2.2)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3( 1.6, 2.8, -2.2), new THREE.Vector3(-4.2, 6.5,  2.2), new THREE.Vector3(0, 10.1, 0.5)])
    ];
    const riserTubes = [], riserPkts = [];
    riserCurves.forEach((c, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 36, 0.065, 8, false), mat));
      riserTubes.push(mat);
      const sp = getGlowSprite(0x7fe3ff, 0.95); scene.add(sp);
      riserPkts.push({ c, sp, t: i * 0.33 });
    });

    const incDome = new THREE.Mesh(new THREE.SphereGeometry(2.8, 28, 20), new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.24, wireframe: true }));
    incDome.position.set(3.2, 5.8, 1.0); incDome.visible = false; scene.add(incDome);
    const fixBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 16, 16), new THREE.MeshBasicMaterial({ color: 0x6cc04a, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending }));
    fixBeam.position.set(3.2, 8.0, 1.0); fixBeam.visible = false; scene.add(fixBeam);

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
    let wZone = "campus", wLayer = "telemetry", wInc = false, wFix = false;

    function syncWalk(fly = true) {
      const z = ZONES[wZone];
      const light = document.documentElement.getAttribute("data-theme") === "light";
      scene.background.setHex(light ? 0xe9f0f7 : 0x040b16);
      scene.fog.color.setHex(light ? 0xe9f0f7 : 0x040b16);
      slabMats.forEach(m => { m.color.setHex(light ? 0xdbe7f3 : 0x0c203a); m.opacity = light ? 0.88 : 0.78; });

      const alertOn = wInc && !wFix;
      const layerHex = alertOn ? 0xff3b4f : (wFix ? 0x6cc04a : (wLayer === "wifi" ? 0x6cc04a : wLayer === "sgt" ? 0xe5007e : 0x02c8ff));
      riserTubes.forEach(m => m.color.setHex(layerHex));
      wifiRings.forEach(r => { r.material.color.setHex(layerHex); r.visible = true; });
      incDome.visible = alertOn;
      fixBeam.visible = wFix;

      if (fly) flyCamera(...z.cam);
      document.getElementById("w3d-wi-eye").textContent = z.eye;
      document.getElementById("w3d-wi-hl").innerHTML = `${z.hl1} <span class="grad">${z.hl2}</span>`;
      document.getElementById("w3d-wi-desc").textContent = alertOn
        ? "Incident active: Rogue IoT probe on Floor 2 and ISP jitter impacting Floor 3 Boardroom Webex. Click Apply One Cisco to watch live containment."
        : (wFix ? "Protected by One Cisco: ISE quarantined the rogue Floor 2 port in 0.4s and SD-WAN shifted Boardroom Webex to backup fiber with zero drops." : z.desc);
      const st = document.getElementById("w3d-wi-st");
      st.textContent = alertOn ? "Incident" : (wFix ? "Protected" : "Nominal");
      st.className = "w3d-badge " + (alertOn ? "ill" : "pub");
      document.getElementById("w3d-wi-kpis").innerHTML = z.kpis.map(([l, v]) =>
        `<div><div class="w3d-kpi-l">${l}</div><div class="w3d-kpi-v ${alertOn ? 'bad' : 'good'}">${alertOn && l.includes('MOS') ? '2.0 / 5' : v}</div></div>`
      ).join("");
      document.getElementById("w3d-wi-gear").innerHTML = z.gear.map(([n, s], i) =>
        `<div class="w3d-row"><div><div style="font-weight:700;">${n}</div><div class="w3d-sub">${s}</div></div><span class="w3d-rpill ${alertOn && i === 0 ? 'bad' : 'ok'}">${alertOn && i === 0 ? 'Alert' : 'Healthy'}</span></div>`
      ).join("");
    }

    document.querySelectorAll("#w3d-w-zones button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("#w3d-w-zones button").forEach(x => x.classList.remove("active"));
      b.classList.add("active"); wZone = b.dataset.z; syncWalk(true);
    }));
    document.querySelectorAll("#w3d-w-layers button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("#w3d-w-layers button").forEach(x => x.classList.remove("active"));
      b.classList.add("active"); wLayer = b.dataset.l; syncWalk(false);
    }));
    document.getElementById("w3d-w-inc")?.addEventListener("click", e => {
      wInc = !wInc; wFix = false;
      e.target.classList.toggle("active", wInc);
      const fixBtn = document.getElementById("w3d-w-fix");
      if (fixBtn) { fixBtn.style.display = wInc ? "inline-flex" : "none"; fixBtn.classList.remove("active"); }
      syncWalk(false);
    });
    document.getElementById("w3d-w-fix")?.addEventListener("click", e => {
      wFix = !wFix; e.target.classList.toggle("active", wFix); syncWalk(false);
    });

    return {
      scene,
      syncTheme() { syncWalk(false); },
      enter() {
        clearLabels();
        addLabel3D(new THREE.Vector3(-4.5, 10.6, -2.5), "Floor 3 · Exec Boardroom", "Webex Room Bar Pro", "#6cc04a", () => document.querySelector('#w3d-w-zones button[data-z="boardroom"]')?.click());
        addLabel3D(new THREE.Vector3(5.2, 6.8, 2.2), "Floor 2 · Open Workplace", "Wi-Fi 7 + ISE SGT", "#02c8ff", () => document.querySelector('#w3d-w-zones button[data-z="workplace"]')?.click());
        addLabel3D(new THREE.Vector3(-4.2, 3.6, 2.5), "Floor 1 · MDF & AI Core", "Catalyst 9300X + Nexus 800G", "#7fe3ff", () => document.querySelector('#w3d-w-zones button[data-z="mdf"]')?.click());
        syncWalk(true);
      },
      update(dt, elapsed) {
        riserPkts.forEach(p => { p.t = (p.t + dt * 0.34) % 1; p.sp.position.copy(p.c.getPoint(p.t)); });
        wifiRings.forEach((r, i) => {
          const ph = (elapsed * 0.65 + i * 0.25) % 1;
          const s = 0.85 + ph * 1.15;
          r.scale.set(s, s, 1); r.material.opacity = 0.55 * (1 - ph);
        });
        if (incDome.visible) {
          const s = 0.9 + Math.sin(elapsed * 4.5) * 0.14;
          incDome.scale.set(s, s, s); incDome.rotation.y += dt * 0.6;
        }
        if (fixBeam.visible) fixBeam.rotation.y += dt * 1.2;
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

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);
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
    window.addEventListener("resize", () => {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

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
  }

  function loop() {
    if (!isOpen) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (!camCtrl.dragging && (currentWorld === "globe" || currentWorld === "walk")) {
      const off = camCtrl.desiredPos.clone().sub(camCtrl.desiredTarget);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * (currentWorld === "globe" ? 0.075 : 0.055));
      camCtrl.desiredPos.copy(camCtrl.desiredTarget).add(off);
    }
    camCtrl.pos.lerp(camCtrl.desiredPos, 1 - Math.exp(-dt * 4.5));
    camCtrl.target.lerp(camCtrl.desiredTarget, 1 - Math.exp(-dt * 4.5));
    camera.position.copy(camCtrl.pos);
    camera.lookAt(camCtrl.target);

    const w = worlds[currentWorld];
    w.update(dt, elapsed);
    renderer.render(w.scene, camera);
    updateLabels3D();
  }

  async function open(worldId = "globe", opts = {}) {
    window.__cpnSimulator?.close?.();
    window.__cpnTimeMachine?.close?.();
    window.__cpnSolutionsUI?.closeOverlay?.();
    await bootEngine();
    const ov = document.getElementById("cpn-worlds-overlay");
    ov?.classList.add("open");
    document.getElementById("tools-worlds-btn")?.classList.add("active");
    isOpen = true;
    clock.start();
    selectWorld(worldId, opts);
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    cancelAnimationFrame(rafId);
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
      b.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg><span>3D Worlds</span>`;
      b.addEventListener("click", () => (isOpen ? close() : open("globe")));
      tools.appendChild(b);
    }
  }

  window.__cpnWorlds3D = {
    open,
    close,
    selectWorld,
    isOpen: () => isOpen,
    syncTheme: syncThemeUI
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(injectLauncher, 120));
  } else {
    setTimeout(injectLauncher, 120);
  }
})();
