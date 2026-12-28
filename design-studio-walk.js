/**
 * Design Studio — 3D topology walkthrough
 */
(function () {
  "use strict";

  const CELL = 4;
  const MEDIA_COLORS = {
    cat6: 0xd4a060, cat6a: 0xe8b870, hdmi: 0x5ce0a8, usb: 0x44cc88,
    "fiber-sm": 0x6eb8ff, "fiber-mm": 0x6eb8ff, speaker: 0xc8a0e8, control: 0xc8a0e8
  };
  const ZONE_THEME = {
    display: { color: 0x1a4a38, accent: 0x44cc88, light: 0x5ce0a8 },
    ceiling: { color: 0x2a2048, accent: 0xa080e0, light: 0xc8a0ff },
    table: { color: 0x3a2810, accent: 0xff9933, light: 0xffb366 },
    rack: { color: 0x0a2848, accent: 0x02c8ff, light: 0x4ad4ff },
    wall: { color: 0x1a3050, accent: 0x66aadd, light: 0x88ccff },
    wan: { color: 0x102838, accent: 0x7ee8ff, light: 0xaaeeff },
    security: { color: 0x381028, accent: 0xff8cc4, light: 0xffaadd },
    core: { color: 0x102040, accent: 0x8ab4ff, light: 0xaaccff },
    access: { color: 0x0a2838, accent: 0x7ee8ff, light: 0x99eeff },
    collab: { color: 0x103828, accent: 0x8ee8b8, light: 0xaaffcc },
    default: { color: 0x142838, accent: 0x02c8ff, light: 0x55ddff }
  };
  const ZONE_3D = {
    display: { z: -14, y: 4, spread: 14 },
    ceiling: { z: -7, y: 9, spread: 12 },
    table: { z: 0, y: 2, spread: 10 },
    rack: { z: 12, y: 2.5, spread: 12 },
    wall: { z: -12, y: 5, spread: 12 },
    default: { z: 0, y: 3, spread: 10 }
  };
  const NET_LAYER_Z = { wan: -18, security: -12, core: -6, distribution: 0, dc: 2, access: 8, mgmt: 4, collab: 12 };

  const EYE_HEIGHT = 1.62;

  function avatarEyeHeight(cfg) {
    const VOX = window.__DS_WALK_VOXEL;
    const c = cfg || state.avatar?.userData?.avatarConfig || loadAvatarConfig();
    const norm = VOX?.normalizeAvatarConfig?.(c) || c || {};
    const h = Number(norm.height);
    return EYE_HEIGHT * (Number.isFinite(h) ? h : 1);
  }
  const PLAYER_R = 0.4;

  // Camera glide pacing (walk speed — ~3s short hops, ~6s longer runs).
  const FLY_DUR_MIN = 2.8;
  const FLY_DUR_MAX = 6.0;
  const FLY_DIST_SCALE = 0.52;
  const WALK_ONBOARD_KEY = "cpn-ds-walk-onboarded";
  const WALK_INSIGHTS_OFF_KEY = "cpn-ds-walk-insights-off";
  const WALK_PACKETS_KEY = "cpn-ds-walk-packets";
  const WALK_STYLE_KEY = "cpn-ds-walk-style";
  const WALK_AVATAR_KEY = "cpn-walk-avatar-v1";
  const WALK_STYLES = {
    explore: {
      label: "Explore",
      title: "Solution Explore",
      hint: "WASD move · drag look · E inspect · Esc exit",
      className: "ds-walk-explore",
      features: { manualMove: true, quest: false, avatar: true, voxel: false, dpad: true, pointerLock: true, viewmodel: true }
    },
    lab: {
      label: "Lab (Voxel)",
      title: "Explorer Lab",
      hint: "WASD move · double-Space fly · T day/night · Esc exit",
      className: "ds-walk-lab",
      features: { manualMove: true, quest: true, avatar: true, voxel: true, dpad: true, pointerLock: true, viewmodel: true }
    },
    lego: {
      label: "LEGO",
      title: "Brick Studio Walk",
      hint: "WASD move · double-Space fly · E inspect · Esc exit",
      className: "ds-walk-lego",
      features: { manualMove: true, quest: true, avatar: true, voxel: false, worldKind: "lego", bright: true, dpad: true, pointerLock: true, viewmodel: true }
    },
    diorama: {
      label: "Diorama",
      title: "Architectural Diorama",
      hint: "WASD move · O dollhouse · E inspect · Esc exit",
      className: "ds-walk-diorama",
      features: { manualMove: true, quest: false, avatar: true, voxel: false, worldKind: "diorama", bright: true, dpad: true, pointerLock: true, viewmodel: true }
    },
    synthwave: {
      label: "Synthwave",
      title: "Retro 80s Outrun Walk",
      hint: "WASD move · double-Space fly · E inspect · Esc exit",
      className: "ds-walk-synthwave",
      features: { manualMove: true, quest: true, avatar: true, voxel: false, worldKind: "synthwave", dpad: true, pointerLock: true, viewmodel: true }
    },
    cyber: {
      label: "Cyber Neon",
      title: "Optical Fiber Cyber Walk",
      hint: "WASD move · double-Space fly · E inspect · Esc exit",
      className: "ds-walk-cyber",
      features: { manualMove: true, quest: true, avatar: true, voxel: false, cyber: true, dpad: true, pointerLock: true, viewmodel: true }
    }
  };
  const PACKET_SPEEDS = [
    { mult: 0.5, label: "Slow" },
    { mult: 1, label: "Normal" },
    { mult: 2, label: "Fast" }
  ];

  const MOVE_KEYS = new Set(["w", "a", "s", "d", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

  const NET_LAYER_FILTERS = [
    { key: "all", label: "All" },
    { key: "wan", label: "WAN" },
    { key: "security", label: "Security" },
    { key: "core", label: "Core" },
    { key: "distribution", label: "Dist" },
    { key: "access", label: "Access" },
    { key: "collab", label: "Collab" }
  ];

  const state = {
    studio: null, mode: null, overlay: null, animId: 0, clock: 0, lastFrame: 0,
    THREE: null, renderer: null, scene: null, camera: null, raycaster: null,
    keys: {}, pointerLocked: false, lookDrag: false, lookLast: { x: 0, y: 0 },
    yaw: 0, pitch: 0, facing: 0, vel: { x: 0, y: 0, z: 0 }, onGround: true,
    pos: { x: 0, y: EYE_HEIGHT, z: 0 }, fly: null,
    thirdPerson: true, avatar: null,
    chambers: [], devicePods: [], cables: [], colliders: [], bounds: null,
    graph: null, texCache: new Map(), disposables: [],
    focusId: null, navIndex: 0, nearChamber: null,
    reticleChamber: null, bobPhase: 0, viewmodel: null, worldBounds: null,
    dustParticles: null, footPhase: 0,
    topology: null, easyNav: true, route: null, environmentTags: {},
    semanticFrame: null, layerFilter: "all",
    packetsEnabled: true, packetSpeedIdx: 1,
    cableRouting: "tidy",
    focusedChamberId: null,
    dollhouse: false,
    timeOfDay: "day",
    creativeFly: false,
    lastSpaceTs: 0,
    orbit: { yaw: 0.68, pitch: 0.64, dist: 22, cx: 0, cz: 0 },
    tour: null,
    voxelClouds: null,
    quest: null,
    walkStyle: "lab",
    avatarDraft: null, avatarPanelOpen: false,
    linksExpanded: false
  };

  function savedWalkStyle() {
    try {
      const saved = localStorage.getItem(WALK_STYLE_KEY);
      if (WALK_STYLES[saved]) return saved;
    } catch (e) { /* ignore */ }
    return "lab";
  }

  function setWalkStyle(key) {
    state.walkStyle = WALK_STYLES[key] ? key : "lab";
    try { localStorage.setItem(WALK_STYLE_KEY, state.walkStyle); } catch (e) { /* ignore */ }
  }

  function currentWalkStyle() {
    if (WALK_STYLES[state.walkStyle]) return state.walkStyle;
    state.walkStyle = savedWalkStyle();
    if (WALK_STYLES[state.walkStyle]) return state.walkStyle;
    return "lab";
  }

  function activeWalkStyle() {
    return WALK_STYLES[currentWalkStyle()] || WALK_STYLES.lab;
  }

  function usesGlassHud() {
    const key = currentWalkStyle();
    return Boolean(WALK_STYLES[key]);
  }

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
  }

  function zoneTheme(zone) {
    return ZONE_THEME[zone] || ZONE_THEME.default;
  }

  function chamberPhoto(stencilId, canvas) {
    const mode = canvas === "room" ? "room" : "network";
    const def = window.__DS_STENCILS?.getDef?.(stencilId, mode);
    return window.__DS_PHOTOS?.resolveUrl?.(stencilId, def) || null;
  }

  function tplItemForNode(studio, room, node) {
    const tpl = window.__DS_TEMPLATES?.ROOM_TEMPLATES?.[room.template];
    if (!tpl?.items) return null;
    return tpl.items.find(it => it.label === node.label)
      || tpl.items.find(it => it.stencilId === node.stencilId);
  }

  function nodeChamberPos(room, node, item) {
    const zone = item?.zone || "default";
    const zc = ZONE_3D[zone] || ZONE_3D.default;
    const rx = item?.relX ?? 0.5;
    const x = (rx - 0.5) * zc.spread * 2;
    return { x, y: zc.y, z: zc.z };
  }

  function makeChamberBase(studio, n, extra) {
    const def = window.__DS_STENCILS?.getDef?.(n.stencilId, n.canvas === "room" ? "room" : "network");
    const zone = extra?.zone || "default";
    return {
      id: n.id,
      stencilId: n.stencilId,
      label: n.label || def?.label || n.stencilId,
      pid: n.pid || def?.pid || "",
      zone,
      photoUrl: chamberPhoto(n.stencilId, n.canvas),
      pos: extra?.pos || { x: 0, y: 3, z: 0 },
      color: MEDIA_COLORS.cat6
    };
  }

  function applyDiagramLayout(studio, chambers, nodes, kind) {
    const layout = window.__DS_WALK_LAYOUT?.diagramToWorld(nodes, kind);
    if (!layout?.positions) return null;
    chambers.forEach(ch => {
      const p = layout.positions[ch.id];
      if (p) ch.pos = { x: p.x, y: p.y, z: p.z, diagramX: p.diagramX, diagramY: p.diagramY };
    });
    const wx = chambers.map(c => c.pos.x);
    const wz = chambers.map(c => c.pos.z);
    const pad = kind === "network" ? 10 : 8;
    const bounds = {
      minX: Math.min(...wx) - pad,
      maxX: Math.max(...wx) + pad,
      minZ: Math.min(...wz) - pad,
      maxZ: Math.max(...wz) + pad
    };
    return {
      bounds,
      diagram: { cx: layout.center.cx, cy: layout.center.cy, scale: layout.scale, kind }
    };
  }

  function recomputeBounds(chambers, kind) {
    const wx = chambers.map(c => c.pos.x).filter(Number.isFinite);
    const wz = chambers.map(c => c.pos.z).filter(Number.isFinite);
    if (!wx.length) return null;
    const pad = kind === "network" ? 10 : 8;
    return {
      minX: Math.min(...wx) - pad,
      maxX: Math.max(...wx) + pad,
      minZ: Math.min(...wz) - pad,
      maxZ: Math.max(...wz) + pad
    };
  }

  function buildRoomGraph(studio) {
    const roomId = studio.activeRoomId;
    const room = studio.design.rooms.find(r => r.id === roomId);
    if (!room) return null;
    const nodes = studio.design.nodes.filter(n => {
      if (n.roomId !== roomId) return false;
      const def = window.__DS_STENCILS?.getDef?.(n.stencilId, "room");
      if (def?.decorative && !/^display-/.test(n.stencilId || "")) return false;
      return true;
    });
    const nodeIds = new Set(nodes.map(n => n.id));
    const links = studio.design.links.filter(l => nodeIds.has(l.from) && nodeIds.has(l.to));
    const chambers = nodes.map(n => {
      const item = tplItemForNode(studio, room, n);
      return makeChamberBase(studio, n, { zone: item?.zone || "default", pos: { x: 0, y: 3, z: 0 } });
    });
    const graph = linkGraph(room, chambers, links, "room");
    const layoutInfo = applyDiagramLayout(studio, graph.chambers, nodes, "room");
    const tpl = window.__DS_TEMPLATES?.ROOM_TEMPLATES?.[room.template];
    const placementById = window.__DS_WALK_LAYOUT?.resolveRoomPlacement?.(nodes, room, tpl?.items);
    graph.semanticFrame = window.__DS_WALK_LAYOUT?.applySemanticPlacement?.(
      graph.chambers, nodes, "room", { items: tpl?.items, room, placementById }
    );
    graph.layoutBounds = recomputeBounds(graph.chambers, "room") || layoutInfo?.bounds;
    graph.layoutDiagram = layoutInfo?.diagram;
    return graph;
  }

  function buildNetworkGraph(studio) {
    const nodes = studio.design.nodes.filter(n => {
      if (n.roomId || n.canvas === "room") return false;
      return !window.__DS_STENCILS?.getDef?.(n.stencilId, "network")?.decorative;
    });
    const nodeIds = new Set(nodes.map(n => n.id));
    const links = studio.design.links.filter(l => nodeIds.has(l.from) && nodeIds.has(l.to));
    const chambers = nodes.map(n => {
      const layer = n.layer || "access";
      return makeChamberBase(studio, n, { zone: layer, pos: { x: 0, y: 3, z: 0 } });
    });
    const graph = linkGraph({ name: "Network topology" }, chambers, links, "network");
    const layoutInfo = applyDiagramLayout(studio, graph.chambers, nodes, "network");
    graph.semanticFrame = window.__DS_WALK_LAYOUT?.applySemanticPlacement?.(
      graph.chambers, nodes, "network", {}
    );
    graph.layoutBounds = recomputeBounds(graph.chambers, "network") || layoutInfo?.bounds;
    graph.layoutDiagram = layoutInfo?.diagram;
    return graph;
  }

  function linkGraph(room, chambers, links, kind) {
    const chamberMap = Object.fromEntries(chambers.map(c => [c.id, c]));
    const corridors = links.map(l => {
      const a = chamberMap[l.from], b = chamberMap[l.to];
      if (!a || !b) return null;
      return {
        id: l.id, from: a, to: b, media: l.media || "cat6",
        label: l.label || "Link", fromPort: l.fromPort, toPort: l.toPort,
        color: MEDIA_COLORS[l.media] || MEDIA_COLORS.cat6
      };
    }).filter(Boolean);
    return { room, chambers, corridors, kind };
  }

  function buildGraph(studio) {
    return studio.tab === "room" ? buildRoomGraph(studio) : buildNetworkGraph(studio);
  }

  function buildTopology(graph) {
    return window.__DS_WALK_LAYOUT?.buildWalkTopology?.(graph.chambers, graph.corridors) || null;
  }


  function addVoxelEnvironment(THREE, scene, bright = true, styleObj = null) {
    const tod = state.timeOfDay || "day";
    const worldKind = styleObj?.features?.worldKind || (styleObj?.features?.cyber ? "cyber" : (bright ? "voxel" : "explore"));
    const isBright = Boolean(bright || styleObj?.features?.bright);

    // Shader-lite Hemisphere + Sun + Rim lighting tuned per World Style & Time of Day
    let hemiSky = 0xbfe2ff, hemiGnd = 0x263848, hemiInt = isBright ? 0.58 : 0.35;
    let sunCol = 0xfff4d0, sunInt = isBright ? 1.35 : 0.85, sunPos = [22, 46, 16];
    let fillCol = 0x8ec8f8, fillInt = 0.42;

    if (worldKind === "voxel") {
      if (tod === "sunset") {
        hemiSky = 0xffa870; hemiGnd = 0x2a1830; hemiInt = 0.62;
        sunCol = 0xff9a4a; sunInt = 1.45; sunPos = [42, 16, -24];
        fillCol = 0xc878ff; fillInt = 0.45;
      } else if (tod === "night") {
        hemiSky = 0x3b63a8; hemiGnd = 0x060c18; hemiInt = 0.45;
        sunCol = 0x7ea8e8; sunInt = 0.52; sunPos = [-20, 38, -18];
        fillCol = 0x02c8ff; fillInt = 0.38;
      }
    } else if (worldKind === "lego") {
      hemiSky = 0xdff2ff; hemiGnd = 0x3d6644; hemiInt = 0.72;
      sunCol = 0xfff9e6; sunInt = 1.42; sunPos = [18, 48, 22];
      fillCol = 0xa8d8ff; fillInt = 0.48;
    } else if (worldKind === "diorama") {
      hemiSky = 0xffe4cc; hemiGnd = 0x456b73; hemiInt = 0.75;
      sunCol = 0xffdfb8; sunInt = 1.35; sunPos = [28, 36, 18];
      fillCol = 0x88c8c4; fillInt = 0.45;
    } else if (worldKind === "synthwave") {
      hemiSky = 0xff4fa8; hemiGnd = 0x110426; hemiInt = 0.55;
      sunCol = 0xff7b54; sunInt = 0.95; sunPos = [0, 18, -42];
      fillCol = 0x02c8ff; fillInt = 0.62;
    } else if (worldKind === "cyber") {
      hemiSky = 0x02c8ff; hemiGnd = 0x050812; hemiInt = 0.48;
      sunCol = 0x9ce8ff; sunInt = 0.78; sunPos = [18, 34, 14];
      fillCol = 0xfd017f; fillInt = 0.45;
    }

    scene.add(new THREE.HemisphereLight(hemiSky, hemiGnd, hemiInt));
    scene.add(new THREE.AmbientLight(0xffffff, isBright && tod !== "night" ? 0.22 : 0.16));
    const sun = new THREE.DirectionalLight(sunCol, sunInt);
    sun.position.set(sunPos[0], sunPos[1], sunPos[2]);
    if (THREE.PCFSoftShadowMap !== undefined) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const c = sun.shadow.camera;
      c.near = 1; c.far = 160;
      c.left = -55; c.right = 55; c.top = 55; c.bottom = -55;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.02;
      c.updateProjectionMatrix?.();
    }
    scene.add(sun);
    state.sun = sun;
    const fill = new THREE.DirectionalLight(fillCol, fillInt);
    fill.position.set(-16, 22, -12);
    scene.add(fill);
  }

  // Procedural image-based lighting: a soft sky/ground "room" with a couple of
  // bright panels, prefiltered via PMREM. Gives all PBR (MeshStandard) device
  // models real reflections + ambient so metals read as metal, not flat paint.
  function addImageBasedLighting(THREE, scene, renderer) {
    if (!THREE.PMREMGenerator || !renderer) return;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader?.();
      const env = new THREE.Scene();
      const boxGeo = new THREE.BoxGeometry(24, 24, 24);
      const pos = boxGeo.attributes.position;
      const cols = [];
      const top = new THREE.Color(0xcfe7ff), bot = new THREE.Color(0x223040);
      for (let i = 0; i < pos.count; i++) {
        const t = (pos.getY(i) + 12) / 24;
        const c = bot.clone().lerp(top, Math.max(0, Math.min(1, t)));
        cols.push(c.r, c.g, c.b);
      }
      boxGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      const room = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
      env.add(room);
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      ceil.position.set(0, 11.8, 0); ceil.rotation.x = Math.PI / 2; env.add(ceil);
      const side = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), new THREE.MeshBasicMaterial({ color: 0xaee0ff }));
      side.position.set(-11.8, 4, 0); side.rotation.y = Math.PI / 2; env.add(side);
      const rt = pmrem.fromScene(env, 0.04);
      scene.environment = rt.texture;
      state.envRT = rt;
      boxGeo.dispose();
      room.material.dispose();
      ceil.geometry.dispose(); ceil.material.dispose();
      side.geometry.dispose(); side.material.dispose();
      pmrem.dispose();
    } catch (e) {
      console.warn("[DS Walk] IBL skipped:", e);
    }
  }

  // Turn on shadow casting/receiving across the (small) static + device meshes.
  // Skips overlays, sprites, fake-AO blobs, hitboxes, and the route ribbon.
  function applySceneShadows() {
    const scene = state.scene;
    if (!scene) return;
    scene.traverse(o => {
      if (!o.isMesh || o.userData?.noShadow) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some(m => m && (m.visible === false || (m.transparent && m.depthWrite === false)))) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
  }

  function makeGridTexture(THREE) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#071120";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 512; i += 32) {
      ctx.strokeStyle = i % 128 === 0 ? "rgba(2,200,255,.26)" : "rgba(126,234,255,.09)";
      ctx.lineWidth = i % 128 === 0 ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    state.disposables.push(tex);
    return tex;
  }

  function addExecutiveWorld(THREE, scene, bounds, graph) {
    state.environmentTags = {};
    scene.background = new THREE.Color(0x030a14);
    const pad = 7;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 18);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 18);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        color: 0x081421,
        map: makeGridTexture(THREE),
        metalness: 0.18,
        roughness: 0.62,
        emissive: 0x001018,
        emissiveIntensity: 0.2
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const edge = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(w, d) * 0.38, Math.max(w, d) * 0.385, 96),
      new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.08, side: THREE.DoubleSide })
    );
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(cx, 0.035, cz);
    scene.add(edge);

    (graph?.chambers || []).forEach(ch => {
      const theme = zoneTheme(ch.zone);
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.65, 0.16, 36),
        new THREE.MeshStandardMaterial({
          color: theme.color,
          emissive: theme.accent,
          emissiveIntensity: 0.08,
          metalness: 0.35,
          roughness: 0.5
        })
      );
      pedestal.position.set(ch.pos.x, 0.08, ch.pos.z);
      scene.add(pedestal);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.68, 0.025, 8, 48),
        new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(ch.pos.x, 0.18, ch.pos.z);
      ring.userData.noShadow = true;
      scene.add(ring);
    });
    addAdaptiveVenue(THREE, scene, bounds, graph);
  }

  function addCyberWorld(THREE, scene, bounds, graph) {
    state.environmentTags = {};
    scene.background = new THREE.Color(0x02040a);
    scene.fog = new THREE.FogExp2(0x02040a, 0.016);
    const pad = 10;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 24);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 24);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;

    // Glowing obsidian neon-fiber floor texture
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#040710";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 512; i += 32) {
      const major = i % 128 === 0;
      ctx.strokeStyle = major ? "rgba(2,200,255,0.42)" : "rgba(253,1,127,0.12)";
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    state.disposables.push(tex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        color: 0x050914, map: tex, metalness: 0.45, roughness: 0.35,
        emissive: 0x041224, emissiveIntensity: 0.45
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Spectrum horizon rings (Cisco 2026 gradient inspired: cyan -> magenta -> amber)
    const maxR = Math.max(w, d) * 0.42;
    [
      { r: maxR * 0.92, col: 0x02c8ff, op: 0.22 },
      { r: maxR * 0.98, col: 0xfd017f, op: 0.16 },
      { r: maxR * 1.04, col: 0xfca601, op: 0.12 }
    ].forEach(ringSpec => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(ringSpec.r, ringSpec.r + 0.14, 96),
        new THREE.MeshBasicMaterial({ color: ringSpec.col, transparent: true, opacity: ringSpec.op, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, 0.04, cz);
      ring.userData.noShadow = true;
      scene.add(ring);
    });

    // Tall corner optical-fiber monolith light pillars
    const pillarCols = [0x02c8ff, 0x0a60ff, 0xfd017f, 0xfca601];
    [
      [cx - w * 0.42, cz - d * 0.42],
      [cx + w * 0.42, cz - d * 0.42],
      [cx + w * 0.42, cz + d * 0.42],
      [cx - w * 0.42, cz + d * 0.42]
    ].forEach(([px, pz], idx) => {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 14, 12),
        new THREE.MeshBasicMaterial({ color: pillarCols[idx % 4], transparent: true, opacity: 0.34 })
      );
      beam.position.set(px, 7, pz);
      beam.userData.noShadow = true;
      scene.add(beam);
    });

    // Neon glowing pedestals for each chamber
    (graph?.chambers || []).forEach(ch => {
      const theme = zoneTheme(ch.zone);
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.75, 0.2, 6),
        new THREE.MeshStandardMaterial({
          color: 0x081020, emissive: theme.accent, emissiveIntensity: 0.28, metalness: 0.5, roughness: 0.3
        })
      );
      ped.position.set(ch.pos.x, 0.1, ch.pos.z);
      scene.add(ped);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.78, 0.04, 8, 48),
        new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.85 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(ch.pos.x, 0.22, ch.pos.z);
      halo.userData.noShadow = true;
      scene.add(halo);
    });
    addAdaptiveVenue(THREE, scene, bounds, graph);
  }

  function setupDiagramWorld(THREE, scene, bounds, graph, style) {
    style = WALK_STYLES[style] || activeWalkStyle();
    const VOX = window.__DS_WALK_VOXEL;
    if (style.features.voxel) {
      if (!VOX || !bounds) return;
      state.environmentTags = {};
      const isNet = graph?.kind === "network";
      const tod = state.timeOfDay || "day";
      const sky = VOX.setBlockSky(THREE, scene, isNet, tod);
      state.disposables.push(sky);
      VOX.addDiagramWorld(THREE, scene, bounds, graph, state.disposables, tod);
      state.voxelClouds = VOX.addVoxelClouds?.(THREE, scene, bounds, isNet || tod === "night") || null;
      addAdaptiveVenue(THREE, scene, bounds, graph);
      return;
    }
    state.voxelClouds = null;
    if (style.features.worldKind === "lego" && VOX?.addLegoWorld && bounds) {
      state.environmentTags = {};
      VOX.addLegoWorld(THREE, scene, bounds, graph, state.disposables);
      state.voxelClouds = VOX.addVoxelClouds?.(THREE, scene, bounds, false) || null;
      addAdaptiveVenue(THREE, scene, bounds, graph);
      return;
    }
    if (style.features.worldKind === "diorama" && VOX?.addDioramaWorld && bounds) {
      state.environmentTags = {};
      VOX.addDioramaWorld(THREE, scene, bounds, graph, state.disposables);
      addAdaptiveVenue(THREE, scene, bounds, graph);
      return;
    }
    if (style.features.worldKind === "synthwave" && VOX?.addSynthwaveWorld && bounds) {
      state.environmentTags = {};
      VOX.addSynthwaveWorld(THREE, scene, bounds, graph, state.disposables);
      addAdaptiveVenue(THREE, scene, bounds, graph);
      return;
    }
    if (style.features.cyber && bounds) {
      addCyberWorld(THREE, scene, bounds, graph);
      return;
    }
    if (bounds) addExecutiveWorld(THREE, scene, bounds, graph);
  }

  function setupVoxelDiagramWorld(THREE, scene, bounds, graph) {
    const VOX = window.__DS_WALK_VOXEL;
    if (!VOX || !bounds) return;
    state.environmentTags = {};
    const isNet = graph?.kind === "network";
    const sky = VOX.setBlockSky(THREE, scene, isNet);
    state.disposables.push(sky);
    VOX.addDiagramWorld(THREE, scene, bounds, graph, state.disposables);
    state.voxelClouds = VOX.addVoxelClouds?.(THREE, scene, bounds, isNet) || null;
    addAdaptiveVenue(THREE, scene, bounds, graph);
  }

  function loadAvatarConfig() {
    const VOX = window.__DS_WALK_VOXEL;
    const fallback = VOX?.DEFAULT_AVATAR_CONFIG || {};
    try {
      const raw = localStorage.getItem(WALK_AVATAR_KEY);
      if (!raw) return VOX?.normalizeAvatarConfig?.(fallback) || { ...fallback };
      return VOX?.normalizeAvatarConfig?.(JSON.parse(raw)) || { ...fallback };
    } catch (e) {
      return VOX?.normalizeAvatarConfig?.(fallback) || { ...fallback };
    }
  }

  function saveAvatarConfig(cfg) {
    const VOX = window.__DS_WALK_VOXEL;
    const norm = VOX?.normalizeAvatarConfig?.(cfg) || cfg;
    try { localStorage.setItem(WALK_AVATAR_KEY, JSON.stringify(norm)); } catch (e) { /* ignore */ }
    return norm;
  }

  function disposeObject3D(root) {
    if (!root) return;
    root.traverse(obj => {
      obj.geometry?.dispose?.();
      const m = obj.material;
      if (Array.isArray(m)) m.forEach(x => { x?.map?.dispose?.(); x?.dispose?.(); });
      else { m?.map?.dispose?.(); m?.dispose?.(); }
    });
  }

  function rebuildViewmodel(cfg) {
    if (!state.camera || !state.THREE) return;
    const VOX = window.__DS_WALK_VOXEL;
    if (!VOX?.makeBlockViewmodel) return;
    if (state.viewmodel) {
      state.camera.remove(state.viewmodel);
      disposeObject3D(state.viewmodel);
    }
    state.viewmodel = VOX.makeBlockViewmodel(state.THREE, state.camera, cfg || loadAvatarConfig());
    const style = activeWalkStyle();
    state.viewmodel.visible = !state.thirdPerson && !!style.features.viewmodel;
  }

  function rebuildAvatar(cfg, persist = true) {
    const style = activeWalkStyle();
    if (!style.features.avatar || !state.scene || !state.THREE) return;
    const VOX = window.__DS_WALK_VOXEL;
    if (!VOX?.makeAvatar) return;
    const norm = VOX.normalizeAvatarConfig(cfg || loadAvatarConfig());
    if (persist) saveAvatarConfig(norm);
    if (state.avatar) {
      state.scene.remove(state.avatar);
      disposeObject3D(state.avatar);
    }
    state.avatar = VOX.makeAvatar(state.THREE, norm);
    state.scene.add(state.avatar);
    state.avatar.visible = state.thirdPerson;
    rebuildViewmodel(norm);
  }

  function avatarColorSwatch(key, label, hex) {
    const h = hex || "#000000";
    const light = /^#(fff|ffffff|f[ef][ef])/i.test(h) || parseInt(h.slice(1), 16) > 0xdddddd;
    const border = light ? " ds-walk-avatar-swatch--light" : "";
    return `<div class="ds-walk-avatar-color-cell">
      <button type="button" class="ds-walk-avatar-swatch${border}" data-avatar-swatch="${esc(key)}" style="--swatch:${esc(h)}" title="${esc(label)} — click to change color" aria-label="${esc(label)} color"></button>
      <span class="ds-walk-avatar-swatch-label">${esc(label)}</span>
      <input type="hidden" data-avatar-key="${esc(key)}" value="${esc(h)}">
    </div>`;
  }

  function avatarBuilderHtml(cfg) {
    const VOX = window.__DS_WALK_VOXEL;
    const presets = VOX?.AVATAR_PRESETS || [];
    const presetBtns = presets.map(p =>
      `<button type="button" class="ds-walk-avatar-pill" data-action="avatar-preset" data-preset="${esc(p.id)}">${esc(p.label)}</button>`
    ).join("");
    const heightPct = Math.round((Number(cfg.height) || 1) * 100);
    return `<div class="ds-walk-avatar-hero-bar" aria-hidden="true"></div>
      <div class="ds-walk-avatar-inner">
        <div class="ds-walk-avatar-head">
          <strong>Avatar Designer</strong>
          <button type="button" class="ds-walk-avatar-x" data-action="avatar-close" title="Close builder">✕</button>
        </div>
        <p class="ds-walk-avatar-hint">Themes keep your skin tone. Randomize changes outfit only.</p>
        <div class="ds-walk-avatar-presets" role="group" aria-label="Outfit themes">${presetBtns}</div>

        <section class="ds-walk-avatar-group" aria-labelledby="ds-walk-avatar-grp-colors">
          <h3 class="ds-walk-avatar-group-title" id="ds-walk-avatar-grp-colors">Colors</h3>
          <div class="ds-walk-avatar-color-grid">
            ${avatarColorSwatch("skin", "Skin", cfg.skin)}
            ${avatarColorSwatch("hair", "Hair", cfg.hair)}
            ${avatarColorSwatch("shirt", "Shirt", cfg.shirt)}
            ${avatarColorSwatch("pants", "Pants", cfg.pants)}
            ${avatarColorSwatch("shoes", "Shoes", cfg.shoes)}
            ${avatarColorSwatch("eyeColor", "Eyes", cfg.eyeColor || "#2b3a4a")}
            ${avatarColorSwatch("glassesColor", "Frames", cfg.glassesColor || "#1a202c")}
          </div>
        </section>

        <section class="ds-walk-avatar-group" aria-labelledby="ds-walk-avatar-grp-details">
          <h3 class="ds-walk-avatar-group-title" id="ds-walk-avatar-grp-details">Details</h3>
          <div class="ds-walk-avatar-field-row">
            <label class="ds-walk-avatar-field">Hair
              <select data-avatar-key="hairStyle">
                <option value="cap"${cfg.hairStyle === "cap" ? " selected" : ""}>Cap</option>
                <option value="short"${cfg.hairStyle === "short" ? " selected" : ""}>Short</option>
                <option value="bald"${cfg.hairStyle === "bald" ? " selected" : ""}>Bald</option>
              </select>
            </label>
            <label class="ds-walk-avatar-field">Face
              <select data-avatar-key="face">
                <option value="friendly"${cfg.face === "friendly" ? " selected" : ""}>Friendly</option>
                <option value="smile"${cfg.face === "smile" ? " selected" : ""}>Smile</option>
                <option value="neutral"${cfg.face === "neutral" ? " selected" : ""}>Neutral</option>
              </select>
            </label>
          </div>
          <div class="ds-walk-avatar-field-row">
            <label class="ds-walk-avatar-field">Head gear
              <select data-avatar-key="headAccessory">
                <option value="none"${cfg.headAccessory === "none" || !cfg.headAccessory ? " selected" : ""}>None</option>
                <option value="headset"${cfg.headAccessory === "headset" ? " selected" : ""}>Headset</option>
                <option value="hardhat"${cfg.headAccessory === "hardhat" ? " selected" : ""}>Hard hat</option>
              </select>
            </label>
            <label class="ds-walk-avatar-field ds-walk-avatar-field--range">Height <span class="ds-walk-avatar-range-val">${heightPct}%</span>
              <input type="range" min="92" max="108" step="1" data-avatar-key="height" data-avatar-range="height" value="${heightPct}">
            </label>
          </div>
          <label class="ds-walk-avatar-chip">
            <input type="checkbox" data-avatar-key="glasses"${cfg.glasses ? " checked" : ""}>
            <span>Glasses</span>
          </label>
        </section>

        <input type="color" class="ds-walk-avatar-color-native" id="ds-walk-avatar-color-native" tabindex="-1" aria-hidden="true">

        <div class="ds-walk-avatar-actions">
          <button type="button" class="ds-walk-btn ds-walk-btn-primary ds-walk-avatar-save" data-action="avatar-apply">Save avatar</button>
          <div class="ds-walk-avatar-actions-row">
            <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="avatar-randomize">Randomize outfit</button>
            <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="avatar-reset">Reset default</button>
          </div>
        </div>
      </div>`;
  }

  function readAvatarDraftFromPanel() {
    const panel = document.getElementById("ds-walk-avatar-panel");
    const VOX = window.__DS_WALK_VOXEL;
    const base = { ...(state.avatarDraft || loadAvatarConfig()) };
    if (!panel) return VOX?.normalizeAvatarConfig?.(base) || base;
    panel.querySelectorAll("[data-avatar-key]").forEach(el => {
      const key = el.dataset.avatarKey;
      if (el.type === "checkbox") base[key] = el.checked;
      else if (el.type === "hidden" || el.type === "color") base[key] = el.value;
      else if (el.type === "range" && key === "height") base[key] = Number(el.value) / 100;
      else if (el.value != null && el.value !== "") base[key] = el.value;
    });
    return VOX?.normalizeAvatarConfig?.(base) || base;
  }

  function syncAvatarBuilderPanel() {
    const panel = document.getElementById("ds-walk-avatar-panel");
    if (!panel || panel.hidden) return;
    const cfg = readAvatarDraftFromPanel();
    state.avatarDraft = cfg;
    rebuildAvatar(cfg, false);
  }

  function openAvatarBuilder() {
    const style = activeWalkStyle();
    if (!style.features.avatar || !state.overlay) return;
    state.avatarDraft = loadAvatarConfig();
    state.avatarPanelOpen = true;
    state.overlay.classList.add("ds-walk-avatar-open");
    let panel = document.getElementById("ds-walk-avatar-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "ds-walk-avatar-panel";
      panel.className = "ds-walk-avatar-panel ds-walk-avatar-panel--deck";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Avatar builder");
      state.overlay.querySelector(".ds-walk-stage")?.appendChild(panel);
    }
    panel.innerHTML = avatarBuilderHtml(state.avatarDraft);
    panel.classList.add("ds-walk-avatar-panel--deck");
    panel.removeAttribute("hidden");
    document.getElementById("ds-walk-panel-backdrop")?.removeAttribute("hidden");
    panel.onclick = e => e.stopPropagation();
    panel.onpointerdown = e => e.stopPropagation();
    if (!state.thirdPerson) toggleCameraMode();
    bindAvatarBuilder(panel);
    setStatus("Avatar builder — tune your look, then Save avatar");
  }

  function closeAvatarBuilder(revert) {
    const panel = document.getElementById("ds-walk-avatar-panel");
    state.avatarPanelOpen = false;
    state.overlay?.classList.remove("ds-walk-avatar-open");
    panel?.setAttribute("hidden", "");
    const fp = document.getElementById("ds-field-panel");
    if (!fp || fp.hidden) document.getElementById("ds-walk-panel-backdrop")?.setAttribute("hidden", "");
    if (revert) rebuildAvatar(loadAvatarConfig(), false);
    state.avatarDraft = null;
  }

  function applyAvatarDraft() {
    const cfg = readAvatarDraftFromPanel();
    saveAvatarConfig(cfg);
    rebuildAvatar(cfg, false);
    closeAvatarBuilder(false);
    setStatus("Avatar saved — press V for third-person view");
  }

  function bindAvatarPanelActions(panel) {
    panel.querySelector('[data-action="avatar-close"]')?.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      closeAvatarBuilder(true);
      setStatus("Avatar changes discarded");
    });
    panel.querySelector('[data-action="avatar-apply"]')?.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      applyAvatarDraft();
    });
    panel.querySelector('[data-action="avatar-reset"]')?.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const VOX = window.__DS_WALK_VOXEL;
      state.avatarDraft = VOX?.normalizeAvatarConfig?.(VOX?.DEFAULT_AVATAR_CONFIG) || {};
      panel.innerHTML = avatarBuilderHtml(state.avatarDraft);
      bindAvatarBuilder(panel);
      rebuildAvatar(state.avatarDraft, false);
    });
  }

  function updateAvatarSwatchVisual(panel, key, hex) {
    const btn = panel.querySelector(`[data-avatar-swatch="${key}"]`);
    if (!btn) return;
    btn.style.setProperty("--swatch", hex);
    const light = /^#(fff|ffffff|f[ef])/i.test(hex) || (parseInt(String(hex).replace("#", ""), 16) > 0xdddddd);
    btn.classList.toggle("ds-walk-avatar-swatch--light", light);
  }

  function bindAvatarSwatches(panel) {
    const native = panel.querySelector("#ds-walk-avatar-color-native");
    if (!native) return;
    let activeKey = null;

    panel.querySelectorAll("[data-avatar-swatch]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        activeKey = btn.dataset.avatarSwatch;
        const hidden = panel.querySelector(`input[data-avatar-key="${activeKey}"]`);
        if (!hidden) return;
        native.value = hidden.value;
        native.dataset.activeKey = activeKey;
        native.click();
      });
    });

    native.addEventListener("input", () => {
      const key = native.dataset.activeKey;
      if (!key) return;
      const hex = native.value;
      const hidden = panel.querySelector(`input[data-avatar-key="${key}"]`);
      if (hidden) hidden.value = hex;
      updateAvatarSwatchVisual(panel, key, hex);
      syncAvatarBuilderPanel();
    });
  }

  function bindAvatarBuilder(panel) {
    bindAvatarPanelActions(panel);
    bindAvatarSwatches(panel);
    panel.querySelectorAll("[data-avatar-key]").forEach(el => {
      el.addEventListener("input", () => {
        if (el.type === "range" && el.dataset.avatarRange === "height") {
          const lbl = el.closest(".ds-walk-avatar-field")?.querySelector(".ds-walk-avatar-range-val");
          if (lbl) lbl.textContent = `${el.value}%`;
        }
        syncAvatarBuilderPanel();
      });
      el.addEventListener("change", () => syncAvatarBuilderPanel());
    });
    panel.querySelectorAll('[data-action="avatar-preset"]').forEach(btn => {
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.dataset.preset;
        const preset = (window.__DS_WALK_VOXEL?.AVATAR_PRESETS || []).find(p => p.id === id);
        if (!preset) return;
        const keepSkin = state.avatarDraft?.skin || loadAvatarConfig().skin;
        state.avatarDraft = window.__DS_WALK_VOXEL.normalizeAvatarConfig({ ...preset.config, skin: keepSkin });
        panel.innerHTML = avatarBuilderHtml(state.avatarDraft);
        bindAvatarBuilder(panel);
        rebuildAvatar(state.avatarDraft, false);
      });
    });
    panel.querySelector('[data-action="avatar-randomize"]')?.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const VOX = window.__DS_WALK_VOXEL;
      if (!VOX?.randomizeOutfit) return;
      state.avatarDraft = VOX.randomizeOutfit(state.avatarDraft || loadAvatarConfig());
      panel.innerHTML = avatarBuilderHtml(state.avatarDraft);
      bindAvatarBuilder(panel);
      rebuildAvatar(state.avatarDraft, false);
    });
  }

  function setupAvatar(THREE, scene, style) {
    style = WALK_STYLES[style] || activeWalkStyle();
    if (!style.features.avatar) {
      if (state.avatar) scene.remove(state.avatar);
      state.avatar = null;
      state.thirdPerson = false;
      return;
    }
    const VOX = window.__DS_WALK_VOXEL;
    if (!VOX) return;
    if (style.features.avatar) state.thirdPerson = true;
    if (state.avatar) {
      scene.remove(state.avatar);
      disposeObject3D(state.avatar);
    }
    state.avatar = VOX.makeAvatar(THREE, loadAvatarConfig());
    scene.add(state.avatar);
    state.avatar.visible = state.thirdPerson;
  }

  // Pendulum walk cycle: opposite arm/leg swing while moving; gentle idle breathing.
  function animateAvatar(moving) {
    const parts = state.avatar?.userData?.parts;
    if (!parts) return;
    const sw = moving ? Math.sin(state.bobPhase) * 0.7 : Math.sin(state.clock * 1.6) * 0.05;
    parts.legL.rotation.x = sw;
    parts.legR.rotation.x = -sw;
    parts.armL.rotation.x = -sw * 0.85;
    parts.armR.rotation.x = sw * 0.85;
    if (parts.head) parts.head.rotation.x = moving ? Math.sin(state.bobPhase * 2) * 0.03 : 0;
  }

  function toggleCameraMode() {
    state.thirdPerson = !state.thirdPerson;
    if (state.avatar) state.avatar.visible = state.thirdPerson;
    if (state.viewmodel) state.viewmodel.visible = !state.thirdPerson;
    setStatus(state.thirdPerson ? "Third-person view (V to toggle)" : "First-person view (V to toggle)");
  }

  function sizeWalkCanvas(canvas) {
    const wrap = canvas.closest(".ds-walk-canvas-wrap") || canvas.parentElement;
    const rect = wrap?.getBoundingClientRect();
    const w = Math.max(Math.floor(rect?.width || wrap?.clientWidth || 800), 320);
    const h = Math.max(Math.floor(rect?.height || wrap?.clientHeight || 480), 260);
    canvas.width = w;
    canvas.height = h;
    return { w, h };
  }

  function waitForCanvasSize(canvas, maxTries = 30) {
    return new Promise(resolve => {
      let tries = 0;
      const tick = () => {
        const wrap = canvas.closest(".ds-walk-canvas-wrap") || canvas.parentElement;
        if ((wrap?.clientWidth || 0) > 48 && (wrap?.clientHeight || 0) > 48) return resolve(sizeWalkCanvas(canvas));
        if (++tries >= maxTries) return resolve(sizeWalkCanvas(canvas));
        requestAnimationFrame(tick);
      };
      tick();
    });
  }

  async function loadThree() {
    if (state.THREE) return state.THREE;
    if (window.__cpnWalkTHREE) { state.THREE = window.__cpnWalkTHREE; return state.THREE; }
    if (window.__cpnLazy?.loadThree) {
      state.THREE = await window.__cpnLazy.loadThree();
      return state.THREE;
    }
    for (let i = 0; i < 40; i++) {
      if (window.__cpnWalkTHREE) { state.THREE = window.__cpnWalkTHREE; return state.THREE; }
      await new Promise(r => setTimeout(r, 50));
    }
    const url = new URL("vendor/three.module.min.js", document.baseURI).href;
    state.THREE = await import(/* @vite-ignore */ url);
    window.__cpnWalkTHREE = state.THREE;
    return state.THREE;
  }

  async function loadTexture(THREE, url) {
    if (!url) return null;
    if (state.texCache.has(url)) return state.texCache.get(url);
    const loader = new THREE.TextureLoader();
    try {
      const tex = await loader.loadAsync(url);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      state.texCache.set(url, tex);
      state.disposables.push(tex);
      return tex;
    } catch {
      return null;
    }
  }

  function makeCanvasTexture(THREE, drawFn, w = 512, h = 128) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    drawFn(canvas.getContext("2d"), w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    state.disposables.push(tex);
    return tex;
  }

  function makeFallbackIconTexture(THREE, label, theme) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#0c2840");
      g.addColorStop(1, "#142838");
      ctx.fillStyle = g;
      roundRect(ctx, 8, 8, w - 16, h - 16, 14);
      ctx.fill();
      ctx.strokeStyle = "#" + theme.accent.toString(16).padStart(6, "0");
      ctx.lineWidth = 3;
      roundRect(ctx, 8, 8, w - 16, h - 16, 14);
      ctx.stroke();
      ctx.fillStyle = "#e8f4ff";
      ctx.font = "bold 28px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((label || "?").slice(0, 14), w / 2, h / 2 + 6);
    }, 256, 160);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function makeLabelSprite(THREE, title, subtitle, theme) {
    const tex = makeCanvasTexture(THREE, (ctx, w, h) => {
      ctx.fillStyle = "rgba(4,16,31,0.92)";
      roundRect(ctx, 4, 4, w - 8, h - 8, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(2,200,255,0.45)";
      ctx.lineWidth = 2;
      roundRect(ctx, 4, 4, w - 8, h - 8, 10);
      ctx.stroke();
      ctx.fillStyle = "#f0f8ff";
      ctx.font = "bold 22px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((title || "").slice(0, 22), w / 2, 42);
      if (subtitle) {
        ctx.fillStyle = "#9ec0dc";
        ctx.font = "600 16px system-ui,sans-serif";
        ctx.fillText(subtitle.slice(0, 24), w / 2, 72);
      }
      const accent = "#" + theme.accent.toString(16).padStart(6, "0");
      ctx.fillStyle = accent;
      ctx.fillRect(16, h - 18, w - 32, 4);
    }, 512, 96);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.4, 0.45, 1);
    sprite.renderOrder = 10;
    state.disposables.push(mat);
    return sprite;
  }

  function podLift(zone, kind, ch) {
    if (ch?.pos?.y && kind === "room") {
      if (zone === "table") return ch.pos.y;
      if (zone === "display" || zone === "wall") return ch.pos.y;
      if (zone === "ceiling") return ch.pos.y || 2.95;
      if (zone === "rack") return ch.pos.y || 1.05;
    }
    if (kind === "network") {
      if (ch?.mount === "ceiling" || ch?.pos?.y > 2) return ch.pos?.y || 2.85;
      return ch?.pos?.y || 1.05;
    }
    if (kind !== "room") return 1.05;
    const z = (zone || "").toLowerCase();
    if (z === "ceiling") return 3.1;
    if (z === "wall") return 2.0;
    if (z === "display") return 1.55;
    if (z === "rack") return 1.05;
    if (z === "table") return 0.82;
    return 1.1;
  }

  function attachRoleEffects(THREE, g, ch, kind, graph) {
    const dk = window.__DS_WALK_LAYOUT?.deviceKind?.(ch.stencilId, ch.label, ch.zone) || "default";
    if (dk === "ap") attachApCoverageRings(THREE, g);
    if (dk === "firewall") attachFirewallShield(THREE, g);
    if (dk === "codec") attachAvSignalBeam(THREE, g, ch, graph);
    if (kind !== "room" || /switch|router|firewall|server|codec|nexus|ucs/i.test(dk + " " + (ch.stencilId || ""))) {
      attachPortLeds(THREE, g, ch);
    }
  }

  function attachPortLeds(THREE, g, ch) {
    const colors = [0x22c55e, 0x02c8ff, 0x22c55e, 0xfca601];
    const leds = [];
    const geo = new THREE.BoxGeometry(0.085, 0.06, 0.05);
    state.disposables.push(geo);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.92 });
      state.disposables.push(mat);
      const led = new THREE.Mesh(geo, mat);
      led.position.set(-0.34 + i * 0.22, 0.36, 0.62);
      g.add(led);
      leds.push({ mesh: led, mat, phase: Math.random() * 14, speed: 3.4 + (i % 3) * 2.1 + Math.random() * 2.4 });
    }
    g.userData.portLeds = leds;
  }

  function attachApCoverageRings(THREE, g) {
    const group = new THREE.Group();
    group.position.y = 2.82;
    const rings = [];
    [2.0, 2.9, 3.7].forEach((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.05, r, 40),
        new THREE.MeshBasicMaterial({
          color: 0x22c55e, transparent: true, opacity: 0.2 + i * 0.06,
          side: THREE.DoubleSide, depthWrite: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);
      rings.push(ring);
    });
    g.add(group);
    g.userData.roleFx = { type: "ap", rings, phase: Math.random() * Math.PI * 2 };
  }

  function attachFirewallShield(THREE, g) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.0),
      new THREE.MeshBasicMaterial({
        color: 0xff6b35, transparent: true, opacity: 0.24,
        side: THREE.DoubleSide, depthWrite: false
      })
    );
    plane.position.set(0, 1.15, 0.85);
    g.add(plane);
    g.userData.roleFx = { type: "firewall", plane, phase: Math.random() * Math.PI * 2 };
  }

  function attachAvSignalBeam(THREE, g, ch, graph) {
    const cors = (graph?.corridors || []).filter(c => {
      if (c.from.id !== ch.id && c.to.id !== ch.id) return false;
      const other = c.from.id === ch.id ? c.to : c.from;
      const ok = /hdmi|usb|speaker|control/i.test(c.media || "")
        || /display|camera|codec|hdmi|usb|mic/i.test(c.label || "")
        || /display|camera|codec/i.test(other.stencilId || "");
      return ok;
    });
    if (!cors.length) return;
    const cor = cors[0];
    const other = cor.from.id === ch.id ? cor.to : cor.from;
    const ox = ch.pos?.x ?? 0;
    const oz = ch.pos?.z ?? 0;
    const tx = other.pos?.x ?? ox;
    const tz = other.pos?.z ?? oz;
    const dx = tx - ox;
    const dz = tz - oz;
    if (Math.hypot(dx, dz) < 0.5) return;
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.35, 0.15),
      new THREE.Vector3(dx, 1.35, dz)
    ]);
    const mat = new THREE.LineDashedMaterial({
      color: 0x7c3aed, transparent: true, opacity: 0.48,
      dashSize: 0.4, gapSize: 0.22, depthWrite: false
    });
    const beam = new THREE.Line(geom, mat);
    beam.computeLineDistances?.();
    g.add(beam);
    g.userData.roleFx = { type: "av", beam, phase: Math.random() * Math.PI * 2 };
  }

  function animateRoleEffects(t) {
    state.devicePods.forEach(pod => {
      const leds = pod.userData?.portLeds;
      if (leds) {
        for (let i = 0; i < leds.length; i++) {
          const l = leds[i];
          const blink = Math.sin(t * l.speed + l.phase) > -0.25 ? 1 : 0.18;
          l.mat.opacity = blink;
        }
      }
      const fx = pod.userData?.roleFx;
      if (!fx) return;
      if (fx.type === "ap" && fx.rings) {
        fx.rings.forEach((ring, i) => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 1.1 + fx.phase + i * 0.65);
          ring.material.opacity = (0.14 + i * 0.04) * (0.7 + 0.75 * pulse);
          const s = 1 + 0.025 * pulse;
          ring.scale.set(s, s, 1);
        });
      } else if (fx.type === "firewall" && fx.plane) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.9 + fx.phase);
        fx.plane.material.opacity = 0.16 + 0.14 * pulse;
      } else if (fx.type === "av" && fx.beam) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + fx.phase);
        fx.beam.material.opacity = 0.2 + 0.16 * pulse;
      }
    });
  }

  async function makeDevicePod(THREE, ch, scale = 1, kind = "room", graph = null) {
    const theme = zoneTheme(ch.zone);
    const g = new THREE.Group();
    g.userData = { chamber: ch, kind: "pod" };
    const lift = podLift(ch.zone, kind, ch);
    const mode = kind === "room" ? "room" : "network";
    const def = window.__DS_STENCILS?.getDef?.(ch.stencilId, mode);
    const onTable = kind === "room" && (
      ch.zone === "table" || ch.zone === "desk" || ch.mount === "table" || ch.mount === "desk"
    );
    const onWall = kind === "room" && (
      (ch.mount || "").startsWith("wall-") || ch.mount === "shelf"
    );

    let photoTex = await loadTexture(THREE, ch.photoUrl);
    if (!photoTex) photoTex = makeFallbackIconTexture(THREE, ch.label, theme);

    window.__DS_WALK_MODELS?.init?.(THREE);
    const deviceGroup = await window.__DS_WALK_MODELS?.build?.(THREE, {
      ch, def, kind, photoTex, scale, theme, lift
    });
    if (deviceGroup) {
      g.add(deviceGroup);
      if (deviceGroup.userData?.photoMesh) g.userData.photoMesh = deviceGroup.userData.photoMesh;
    }

    const modelTop = lift + (kind === "room" ? 1.2 : 0.95) * scale;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55 * scale, 0.62 * scale, 32),
      new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.1, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = onTable ? lift + 0.03 * scale : 0.03 * scale;
    g.add(ring);

    const glow = new THREE.PointLight(theme.light, 0.06 * scale, 3.2 * scale);
    glow.position.set(0, modelTop * 0.65, 0.15 * scale);
    glow.userData.podGlow = true;
    g.add(glow);

    const label = makeLabelSprite(THREE, ch.label, ch.pid, theme);
    label.position.set(0, modelTop + 0.25, 0);
    label.visible = false;
    g.add(label);

    const zoneBadge = makeLabelSprite(THREE, (ch.zone || "device").toUpperCase(), "", theme);
    zoneBadge.scale.set(1.2 * scale, 0.24 * scale, 1);
    zoneBadge.position.set(0, lift + 0.15, 0.05);
    zoneBadge.visible = false;
    g.add(zoneBadge);

    g.userData.labelSprite = label;
    g.userData.zoneBadge = zoneBadge;
    g.userData.glowLight = glow;
    g.userData.ring = ring;
    g.userData.deviceGroup = deviceGroup;

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.7 * scale, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = onTable ? lift + 0.02 : 0.02;
    shadow.visible = !onWall;
    g.add(shadow);

    const hitbox = new THREE.Mesh(
      new THREE.SphereGeometry(1.8 * scale, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, lift, 0);
    hitbox.userData = { chamber: ch, kind: "hitbox" };
    g.add(hitbox);

    g.position.set(ch.pos.x, 0, ch.pos.z);
    g.rotation.y = podFaceYaw(ch);
    attachRoleEffects(THREE, g, ch, kind, graph);
    state.devicePods.push(g);
    state.colliders.push({ x: ch.pos.x, z: ch.pos.z, r: 0.55 * scale, id: ch.id, kind: "pod" });
    return g;
  }

  function podFaceYaw(ch) {
    if (Number.isFinite(ch.faceYaw)) return ch.faceYaw;
    const cors = state.graph?.corridors?.filter(c => c.from.id === ch.id || c.to.id === ch.id) || [];
    if (!cors.length) return 0;
    const cor = cors[0];
    const other = cor.from.id === ch.id ? cor.to : cor.from;
    const p = chamberWorldPos(ch);
    const op = chamberWorldPos(other);
    return Math.atan2(op.x - p.x, op.z - p.z);
  }

  // Tracks how many links already drawn between each unordered device pair,
  // so parallel/overlapping links fan out instead of stacking on top of each
  // other (mirrors 3d-force-graph's linkCurveRotation technique).
  const _pairCount = {};

  // Height at which a cable plugs into a device, derived from the device's
  // zone lift so cables terminate ON the device (ceiling mics/APs float high,
  // table mics sit low) instead of a fixed mid-air height.
  function cablePortY(ch) {
    const kind = state.graph?.kind || "room";
    const z = (ch?.zone || "").toLowerCase();
    const lift = podLift(z, kind, ch);
    if (kind !== "room") return lift + 0.4;    // network chassis: into the body
    if (z === "ceiling") return lift + 0.55;   // plug into the stem of a hanging mic/AP
    if (z === "wall" || z === "display") return lift + 0.15;
    return lift + 0.45;                        // table / rack / default: into the body
  }

  function makeCableRun(THREE, cor) {
    const ax = cor.from.pos.x, az = cor.from.pos.z;
    const bx = cor.to.pos.x, bz = cor.to.pos.z;
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 0.1;
    const g = new THREE.Group();
    const color = cor.color ?? 0x02c8ff;
    const tidy = state.cableRouting !== "arcs";

    // Each end plugs in at its own device height so the cable visibly reaches
    // the device (ceiling mics sit ~3m up, table mics low, switches mid).
    const ya = cablePortY(cor.from);
    const yb = cablePortY(cor.to);
    const a = new THREE.Vector3(ax, ya, az);
    const b = new THREE.Vector3(bx, yb, bz);

    const pairKey = [cor.from.id, cor.to.id].sort().join("|");
    const sib = _pairCount[pairKey] = (_pairCount[pairKey] || 0) + 1;
    const perp = new THREE.Vector3(-dz, 0, dx).normalize();
    const lateralStep = tidy ? 0.52 : 1.1;
    const lateral = ((sib - 1) % 2 === 0 ? 1 : -1) * Math.ceil((sib - 1) / 2) * lateralStep;

    let curve;
    if (tidy) {
      // Tidy low-profile conduit: hugs a clean floor chase (or ceiling chase
      // when both ends are overhead) so cables never block sightlines.
      const bothHigh = ya > 2.2 && yb > 2.2;
      const chaseY = bothHigh
        ? Math.min(Math.max(ya, yb) + 0.35 + (sib - 1) * 0.18, 3.85)
        : 0.14 + (sib - 1) * 0.12;
      const p1 = new THREE.Vector3(
        ax + dx * 0.16 + perp.x * lateral,
        bothHigh ? chaseY : Math.max(chaseY, ya * 0.38),
        az + dz * 0.16 + perp.z * lateral
      );
      const p2 = new THREE.Vector3(
        ax + dx * 0.5 + perp.x * lateral,
        chaseY,
        az + dz * 0.5 + perp.z * lateral
      );
      const p3 = new THREE.Vector3(
        ax + dx * 0.84 + perp.x * lateral,
        bothHigh ? chaseY : Math.max(chaseY, yb * 0.38),
        az + dz * 0.84 + perp.z * lateral
      );
      curve = new THREE.CatmullRomCurve3([a, p1, p2, p3, b]);
    } else {
      const baseY = Math.max(ya, yb);
      const arch = Math.min(Math.max(len * 0.26, 1.2), 5.0) + (sib - 1) * 0.85;
      const mid = new THREE.Vector3(
        (ax + bx) / 2 + perp.x * lateral,
        baseY + arch,
        (az + bz) / 2 + perp.z * lateral
      );
      curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    }

    const tubeRadius = tidy ? 0.052 : 0.082;
    const tubeMat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: tidy ? 0.48 : 0.55,
      metalness: 0.32, roughness: 0.46, transparent: true, opacity: 0.9
    });
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, tidy ? 32 : 28, tubeRadius, 7, false),
      tubeMat
    );
    g.add(tube);

    const roomWalk = state.graph?.kind === "room";
    if (!roomWalk) {
      const outA = curve.getTangent(0.02).normalize();
      const outB = curve.getTangent(0.98).normalize().negate();
      [{ p: a, out: outA }, { p: b, out: outB }].forEach(({ p, out }) => {
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.068, 0.12, 10),
          new THREE.MeshStandardMaterial({
            color: 0x14202e, emissive: color, emissiveIntensity: 0.32,
            metalness: 0.55, roughness: 0.38
          })
        );
        collar.position.copy(p).addScaledVector(out, 0.07);
        g.add(collar);
      });
    }

    const pktR = tidy ? 0.1 : (roomWalk ? 0.15 : 0.12);
    const haloR = tidy ? 0.19 : (roomWalk ? 0.28 : 0.22);
    const packetCount = Math.max(2, Math.min(5, Math.round(len / 5)));
    for (let i = 0; i < packetCount; i++) {
      const pkt = new THREE.Mesh(
        new THREE.SphereGeometry(pktR, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(haloR, 12, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38 })
      );
      pkt.add(halo);
      pkt.userData = { packet: true, t: i / packetCount };
      g.add(pkt);
    }

    g.userData = { corridor: cor, curve, tubeMat, baseEmissive: tidy ? 0.48 : 0.55 };
    state.cables.push(g);
    return g;
  }

  function rebuildCables() {
    if (!state.THREE || !state.scene || !state.graph) return;
    state.cables.forEach(g => {
      state.scene.remove(g);
      disposeObject3D(g);
    });
    state.cables = [];
    Object.keys(_pairCount).forEach(k => delete _pairCount[k]);
    (state.graph.corridors || []).forEach(cor => state.scene.add(makeCableRun(state.THREE, cor)));
    applyPacketVisibility();
    syncCableFocusHighlight(state.focusedChamberId);
  }

  function syncCableFocusHighlight(chamberId) {
    state.focusedChamberId = chamberId || null;
    state.cables.forEach(g => {
      const cor = g.userData?.corridor;
      const mat = g.userData?.tubeMat;
      if (!cor || !mat) return;
      const baseEm = g.userData.baseEmissive ?? 0.5;
      if (!chamberId) {
        mat.opacity = 0.9;
        mat.emissiveIntensity = baseEm;
        g.userData.highlighted = false;
        return;
      }
      const connected = cor.from?.id === chamberId || cor.to?.id === chamberId;
      mat.opacity = connected ? 1 : 0.18;
      mat.emissiveIntensity = connected ? 1.05 : 0.1;
      g.userData.highlighted = connected;
    });
  }

  function toggleCableRouting() {
    state.cableRouting = state.cableRouting === "tidy" ? "arcs" : "tidy";
    rebuildCables();
    syncCableRoutingHud();
    window.__DS_WALK_AUDIO?.sfx?.toggle?.();
    setStatus(state.cableRouting === "tidy"
      ? "Cables · Tidy floor/ceiling chases"
      : "Cables · Overhead X-Ray arcs");
  }

  function syncCableRoutingHud() {
    const btn = state.overlay?.querySelector('[data-action="cable-routing"]');
    if (!btn) return;
    const isArcs = state.cableRouting === "arcs";
    btn.classList.toggle("active", isArcs);
    btn.textContent = isArcs ? "Cables · Arcs" : "Cables · Tidy";
  }

  function makeFloorTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
      ctx.fillStyle = "#0a1420";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        for (let x = 0; x < w; x += 32) {
          ctx.strokeStyle = (x + y) % 64 === 0 ? "rgba(2,200,255,0.12)" : "rgba(2,200,255,0.04)";
          ctx.strokeRect(x + 0.5, y + 0.5, 31, 31);
        }
      }
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.55);
      g.addColorStop(0, "rgba(2,200,255,0.08)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 512, 512);
  }

  function addRoomDecor(THREE, scene, bounds) {
    if (!bounds) return;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 0.62, metalness: 0.08 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.1, 2.4), wood);
    table.position.set(cx, 0.38, cz);
    scene.add(table);
    const legs = [[-2.4, -0.9], [2.4, -0.9], [-2.4, 0.9], [2.4, 0.9]];
    legs.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.38, 8), wood);
      leg.position.set(cx + lx, 0.19, cz + lz);
      scene.add(leg);
    });
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.7, metalness: 0.2 });
    [[-1.2, 1.8], [1.2, 1.8], [-1.2, -1.8], [1.2, -1.8]].forEach(([ox, oz]) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), chairMat);
      seat.position.set(cx + ox, 0.42, cz + oz);
      scene.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.06), chairMat);
      back.position.set(cx + ox, 0.68, cz + oz + (oz > 0 ? 0.24 : -0.24));
      scene.add(back);
    });
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.8, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.3, roughness: 0.4, emissive: 0x223344, emissiveIntensity: 0.15 })
    );
    screen.position.set(cx, 2.1, cz - 3.2);
    scene.add(screen);
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.2, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.75, roughness: 0.35 })
    );
    rack.position.set(cx + 4.5, 1.1, cz - 2.5);
    scene.add(rack);
  }

  function envTag(tag) {
    state.environmentTags[tag] = (state.environmentTags[tag] || 0) + 1;
  }

  function addTagged(scene, obj, tag) {
    obj.userData = { ...(obj.userData || {}), environmentTag: tag };
    envTag(tag);
    scene.add(obj);
    return obj;
  }

  function box(THREE, scene, tag, size, pos, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    return addTagged(scene, m, tag);
  }

  function addCeilingGrid(THREE, scene, bounds, h = 3.15) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xd8e1e8, metalness: 0.2, roughness: 0.55, transparent: true, opacity: 0.55 });
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const w = bounds.maxX - bounds.minX + 8;
    const d = bounds.maxZ - bounds.minZ + 8;
    for (let x = bounds.minX - 4; x <= bounds.maxX + 4; x += 4) {
      box(THREE, scene, "room-ceiling-grid", [0.035, 0.035, d], [x, h, cz], mat);
    }
    for (let z = bounds.minZ - 4; z <= bounds.maxZ + 4; z += 4) {
      box(THREE, scene, "room-ceiling-grid", [w, 0.035, 0.035], [cx, h, z], mat);
    }
  }

  function addSeatRows(THREE, scene, bounds, rows = 4) {
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x28303a, roughness: 0.75, metalness: 0.15 });
    const cx = (bounds.minX + bounds.maxX) / 2;
    const width = Math.max(bounds.maxX - bounds.minX - 5, 10);
    for (let r = 0; r < rows; r++) {
      const z = bounds.minZ + 6 + r * 2.2;
      box(THREE, scene, "room-seat-row", [width, 0.18, 0.55], [cx, 0.45, z], seatMat);
      box(THREE, scene, "room-seat-row", [width, 0.65, 0.08], [cx, 0.82, z + 0.32], seatMat);
    }
  }

  function addConferenceChair(THREE, scene, x, z, cx, cz, mat) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), mat);
    seat.castShadow = true;
    seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.08), mat);
    back.position.set(0, 0.3, -0.31);
    back.castShadow = true;
    back.receiveShadow = true;
    g.add(seat, back);
    g.position.set(x, 0.42, z);
    g.rotation.y = Math.atan2(cx - x, cz - z);
    return addTagged(scene, g, "room-chair");
  }

  function addConferenceFurniture(THREE, scene, bounds, graph) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 0.62, metalness: 0.08 });
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.7, metalness: 0.2 });
    const frame = graph.semanticFrame || {};
    const cx = Number.isFinite(frame.tableCx)
      ? frame.tableCx
      : (bounds.minX + bounds.maxX) / 2;
    const cz = Number.isFinite(frame.tableCz)
      ? frame.tableCz
      : (bounds.minZ + bounds.maxZ) / 2;
    const tw = frame.tableWidth ?? frame.tableSpread ?? 2.4;
    const td = frame.tableLength ?? frame.tableDepth ?? 5.5;
    box(THREE, scene, "room-table", [tw, 0.12, td], [cx, 0.38, cz], wood);
    const seats = Math.max(4, Math.min(16, Math.round(td / 1.2) * 2));
    const seatDist = tw / 2 + 0.55;
    for (let i = 0; i < seats / 2; i++) {
      const z = cz - td / 2 + 0.75 + i * ((td - 1.5) / Math.max(1, seats / 2 - 1));
      [-1, 1].forEach(side => {
        addConferenceChair(THREE, scene, cx + side * seatDist, z, cx, cz, chairMat);
      });
    }
  }

  function addRoomVenue(THREE, scene, bounds, graph) {
    const template = String(graph.room?.template || "");
    const frame = graph.semanticFrame || {};
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.78, metalness: 0.15 });
    const cx = (bounds.minX + bounds.maxX) / 2;
    const frontZ = Number.isFinite(frame.frontZ) ? frame.frontZ - 0.35 : bounds.minZ - 2.5;
    const hasDisplayDevice = (graph.chambers || []).some(ch =>
      /display/i.test(ch.stencilId || "") || ch.semantic?.kind === "display");
    const wallH = hasDisplayDevice ? 3.5 : 3.2;
    box(THREE, scene, "room-front-wall", [Math.max(bounds.maxX - bounds.minX + 8, 16), wallH, 0.18], [cx, wallH / 2, frontZ], wallMat);
    if (/auditorium|training/i.test(template)) {
      box(THREE, scene, "room-stage", [Math.max(bounds.maxX - bounds.minX - 4, 8), 0.22, 1.8], [cx, 0.13, frontZ + 2.1], new THREE.MeshStandardMaterial({ color: 0x40362b, roughness: 0.7 }));
    }
    if (!hasDisplayDevice) {
      const displayMat = new THREE.MeshStandardMaterial({ color: 0x05070a, emissive: 0x143448, emissiveIntensity: 0.22, metalness: 0.35, roughness: 0.45 });
      box(THREE, scene, "room-display-wall", [4.8, 2.1, 0.12], [cx, 2.0, frontZ + 0.12], displayMat);
    }
    if (/auditorium|training/i.test(template)) addSeatRows(THREE, scene, bounds, /auditorium/i.test(template) ? 5 : 3);
    else addConferenceFurniture(THREE, scene, bounds, graph);
    if (/openDesk|desk/i.test(template)) {
      const dividerMat = new THREE.MeshStandardMaterial({ color: 0x51616e, roughness: 0.8, transparent: true, opacity: 0.75 });
      for (let z = bounds.minZ + 3; z < bounds.maxZ - 2; z += 4) {
        box(THREE, scene, "room-desk-divider", [Math.max(bounds.maxX - bounds.minX - 5, 8), 1.1, 0.08], [cx, 0.8, z], dividerMat);
      }
    }
  }

  function addNetworkVenue(THREE, scene, bounds, graph) {
    // Floor-only network walk — no closet walls, rack rows, or ceiling decor.
  }

  function addAdaptiveVenue(THREE, scene, bounds, graph) {
    if (!bounds || !graph) return;
    if (graph.kind === "room") addRoomVenue(THREE, scene, bounds, graph);
    else addNetworkVenue(THREE, scene, bounds, graph);
  }

  function makeCarpetTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
      ctx.fillStyle = "#3a3835";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const g = 40 + Math.random() * 30;
        ctx.fillStyle = `rgba(${g},${g - 4},${g - 8},0.35)`;
        ctx.fillRect(x, y, 1, 1);
      }
    }, 256, 256);
  }

  function setSkyBackground(THREE, scene, kind) {
    const tex = makeCanvasTexture(THREE, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      if (kind === "network") {
        g.addColorStop(0, "#243040");
        g.addColorStop(0.45, "#141c28");
        g.addColorStop(1, "#0a1018");
      } else {
        g.addColorStop(0, "#2a3848");
        g.addColorStop(0.5, "#1a2430");
        g.addColorStop(1, "#101820");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 4, 1024);
    scene.background = tex;
  }

  function addEpicVenue(THREE, scene, bounds, kind) {
    if (!bounds) return;
    const pad = 16;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 32);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 32);
    const h = kind === "room" ? 9 : 11;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    setSkyBackground(THREE, scene, kind);

    const floorTex = kind === "room" ? makeCarpetTexture(THREE) : makeFloorTexture(THREE);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(w / 6, d / 6);

    const floorColor = kind === "network" ? 0x2a3038 : 0x888880;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        map: floorTex, color: floorColor, metalness: kind === "network" ? 0.55 : 0.25,
        roughness: kind === "network" ? 0.42 : 0.72
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      color: kind === "network" ? 0x141c26 : 0x2a323c, metalness: 0.35, roughness: 0.78
    });
    const walls = [
      { sx: w, sz: 0.5, x: cx, z: cz - d / 2 },
      { sx: w, sz: 0.5, x: cx, z: cz + d / 2 },
      { sx: 0.5, sz: d, x: cx - w / 2, z: cz },
      { sx: 0.5, sz: d, x: cx + w / 2, z: cz }
    ];
    walls.forEach(wl => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wl.sx, h, wl.sz), wallMat);
      wall.position.set(wl.x, h / 2, wl.z);
      scene.add(wall);
    });

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: 0x0e141c, metalness: 0.2, roughness: 0.92, side: THREE.DoubleSide })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, h, cz);
    scene.add(ceil);

    const gridN = kind === "network" ? 4 : 3;
    const corners = [[0, 0], [gridN - 1, 0], [0, gridN - 1], [gridN - 1, gridN - 1]];
    corners.forEach(([i, j]) => {
      const lx = cx + (i / (gridN - 1) - 0.5) * w * 0.85;
      const lz = cz + (j / (gridN - 1) - 0.5) * d * 0.85;
      const bulb = new THREE.PointLight(kind === "network" ? 0xc8dce8 : 0xffeedd, 0.45, 22, 2);
      bulb.position.set(lx, h - 0.6, lz);
      scene.add(bulb);
    });
  }

  function addDustParticles(THREE, scene, bounds) {
    if (!bounds) return;
    const count = 60;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const spreadX = (bounds.maxX - bounds.minX) + 10;
    const spreadZ = (bounds.maxZ - bounds.minZ) + 10;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = cx + (Math.random() - 0.5) * spreadX;
      pos[i * 3 + 1] = 1 + Math.random() * 8;
      pos[i * 3 + 2] = cz + (Math.random() - 0.5) * spreadZ;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xaaccdd, size: 0.04, transparent: true, opacity: 0.12, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.userData.dust = true;
    scene.add(pts);
    state.dustParticles = pts;
  }

  function addEnvironment(THREE, scene, dark = false) {
    scene.fog = new THREE.FogExp2(dark ? 0x020610 : 0x060e1a, dark ? 0.038 : 0.022);
    scene.add(new THREE.HemisphereLight(0x6688aa, 0x040810, dark ? 0.35 : 0.45));
    const dir = new THREE.DirectionalLight(0x99ccee, dark ? 0.55 : 0.75);
    dir.position.set(10, 24, 8);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x02c8ff, dark ? 0.18 : 0.28);
    rim.position.set(-12, 8, -14);
    scene.add(rim);
    const amb = new THREE.AmbientLight(0x1a2840, dark ? 0.25 : 0.35);
    scene.add(amb);
  }

  function addWorldScenery(THREE, scene, graph) {
    if (graph.kind !== "network") return;
    const layers = [...new Set(graph.chambers.map(c => c.zone).filter(Boolean))];
    layers.forEach(layer => {
      const list = graph.chambers.filter(c => c.zone === layer);
      if (!list.length) return;
      const xs = list.map(c => c.pos.x), zs = list.map(c => c.pos.z);
      const minX = Math.min(...xs) - 2, maxX = Math.max(...xs) + 2;
      const minZ = Math.min(...zs) - 2, maxZ = Math.max(...zs) + 2;
      const theme = zoneTheme(layer);
      const lane = new THREE.Mesh(
        new THREE.PlaneGeometry(maxX - minX, maxZ - minZ),
        new THREE.MeshStandardMaterial({
          color: theme.color, transparent: true, opacity: 0.08,
          metalness: 0.3, roughness: 0.9, depthWrite: false
        })
      );
      lane.rotation.x = -Math.PI / 2;
      lane.position.set((minX + maxX) / 2, 0.02, (minZ + maxZ) / 2);
      scene.add(lane);
      const sign = makeLabelSprite(THREE, layer.toUpperCase(), "", theme);
      sign.position.set((minX + maxX) / 2, 2.4, minZ - 0.5);
      sign.scale.set(1.2, 0.24, 1);
      sign.material.opacity = 0.45;
      scene.add(sign);
    });
  }

  function makeViewmodel(THREE, camera, style) {
    style = WALK_STYLES[style] || activeWalkStyle();
    if (!style.features.viewmodel) {
      const g = new THREE.Group();
      g.userData.kind = "viewmodel";
      g.visible = false;
      camera.add(g);
      return g;
    }
    const VOX = window.__DS_WALK_VOXEL;
    if (VOX?.makeBlockViewmodel) {
      const vm = VOX.makeBlockViewmodel(THREE, camera, loadAvatarConfig());
      vm.visible = !state.thirdPerson;
      return vm;
    }
    const g = new THREE.Group();
    g.userData.kind = "viewmodel";
    camera.add(g);
    return g;
  }

  async function loadDevicePods(THREE, graph, scale = 1) {
    for (const ch of graph.chambers) {
      if (!Number.isFinite(ch.pos?.x) || !Number.isFinite(ch.pos?.z)) {
        ch.pos = { x: 0, y: ch.pos?.y ?? 3, z: 0 };
      }
      try {
        const pod = await makeDevicePod(THREE, ch, scale, graph.kind, graph);
        state.scene?.add(pod);
      } catch (err) {
        console.warn("[DS Walk] pod skipped:", ch.label, err);
      }
      await new Promise(r => requestAnimationFrame(r));
    }
  }

  async function initCorridor(studio, canvas, graph) {
    const THREE = await loadThree();
    if (!graph?.chambers.length) throw new Error("no-graph");
    const style = activeWalkStyle();
    state.graph = graph;
    state.devicePods = [];
    state.cables = [];
    state.colliders = [];

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "default" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(style.features.voxel ? 0x8ec8f8 : 0x030a14, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace || renderer.outputEncoding;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
    }
    if (THREE.PCFSoftShadowMap !== undefined) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    state.renderer = renderer;

    const scene = new THREE.Scene();
    state.scene = scene;
    addVoxelEnvironment(THREE, scene, style.features.voxel, style);
    addImageBasedLighting(THREE, scene, renderer);
    state.bounds = graph.layoutBounds || {
      minX: Math.min(...graph.chambers.map(c => c.pos.x)) - 8,
      maxX: Math.max(...graph.chambers.map(c => c.pos.x)) + 8,
      minZ: Math.min(...graph.chambers.map(c => c.pos.z)) - 8,
      maxZ: Math.max(...graph.chambers.map(c => c.pos.z)) + 8
    };
    const bounds = state.bounds;
    setupDiagramWorld(THREE, scene, bounds, graph, currentWalkStyle());

    const camera = new THREE.PerspectiveCamera(76, 1, 0.1, 220);
    camera.rotation.order = "YXZ";
    state.camera = camera;
    scene.add(camera);
    setupAvatar(THREE, scene, currentWalkStyle());
    state.viewmodel = makeViewmodel(THREE, camera, currentWalkStyle());
    state.raycaster = new THREE.Raycaster();

    state.topology = buildTopology(graph);
    Object.keys(_pairCount).forEach(k => delete _pairCount[k]);
    graph.corridors.forEach(cor => scene.add(makeCableRun(THREE, cor)));
    populateLegend(graph);

    const spawn = graph.chambers.find(c => /switch|9200|9300/i.test(c.label)) || graph.chambers[0];
    state.chambers = graph.chambers;
    teleportToChamber(spawn, true);
    state.navIndex = graph.chambers.indexOf(spawn);
    document.getElementById("ds-walk-minimap")?.removeAttribute("hidden");
    buildDeviceNav(graph.chambers);
    buildConnectedNav(spawn);
    resizeRenderer();

    applySceneShadows();
    setStatus("Loading devices…");
    loadDevicePods(THREE, graph, 1).then(() => {
      applySceneShadows();
      if (window.__cpnAutoOutcomes && !state.outcomes && graph.kind === "room" && !insightsUserDismissed()) {
        window.__cpnAutoOutcomes = false;
        toggleOutcomes();
      }
      if (state.mode) setStatus("Follow a connected link below, or use ‹ Prev / Next › to tour devices");
      showWalkOnboardHint();
      window.__DS_WALK_QUEST?.syncQuestButton?.(studio);
    });
  }

  function resizeRenderer() {
    const wrap = state.overlay?.querySelector(".ds-walk-canvas-wrap");
    if (!wrap || !state.renderer || !state.camera) return;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    state.renderer.setSize(w, h, false);
    state.camera.aspect = w / h;
    state.camera.updateProjectionMatrix();
  }

  function snapToWalkable(x, z) {
    const topo = state.topology;
    if (!topo?.isWalkable || topo.isWalkable(x, z)) return { x, z };
    for (let r = 0.4; r < 8; r += 0.45) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
        const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
        if (topo.isWalkable(tx, tz)) return { x: tx, z: tz };
      }
    }
    return { x, z };
  }

  function chamberApproachDir(ch) {
    const p = chamberWorldPos(ch);
    const cors = state.graph?.corridors?.filter(c => c.from.id === ch.id || c.to.id === ch.id) || [];
    if (!cors.length) return { dx: 0, dz: 1 };
    const other = cors[0].from.id === ch.id ? cors[0].to : cors[0].from;
    const op = chamberWorldPos(other);
    const dx = p.x - op.x, dz = p.z - op.z;
    const len = Math.hypot(dx, dz) || 1;
    return { dx: dx / len, dz: dz / len };
  }

  function chamberStandPos(ch) {
    const p = chamberWorldPos(ch);
    const pad = state.topology?.pads?.find(pad => pad.id === ch.id);
    const standDist = Math.min(pad?.r ? pad.r * 0.95 : 3.2, 3.6);
    const dir = chamberApproachDir(ch);
    const stand = {
      x: p.x + dir.dx * standDist,
      z: p.z + dir.dz * standDist,
      y: EYE_HEIGHT
    };
    if (state.topology?.isWalkable) {
      const snap = snapToWalkable(stand.x, stand.z);
      stand.x = snap.x;
      stand.z = snap.z;
    }
    const safe = resolveCollision(stand.x, stand.z);
    stand.x = safe.x;
    stand.z = safe.z;
    stand.y = EYE_HEIGHT;
    return stand;
  }

  function faceChamber(ch) {
    const p = chamberWorldPos(ch);
    state.yaw = Math.atan2(p.x - state.pos.x, p.z - state.pos.z);
    state.facing = state.yaw;
    state.pitch = -0.06;
  }

  function teleportToChamber(ch, instant) {
    if (!ch) return;
    if (!instant) cancelMotion();
    const dest = chamberStandPos(ch);
    const prev = state.chambers[state.navIndex];
    if (!instant && prev && prev.id !== ch.id) startWayfinding(ch, prev);
    state.navIndex = Math.max(0, state.chambers.indexOf(ch));
    highlightNavChip(ch.id);
    buildConnectedNav(ch);

    if (!instant && prev && prev.id !== ch.id && state.topology?.pathWaypoints) {
      const path = state.topology.pathWaypoints(prev.id, ch.id);
      if (path?.length) {
        state.fly = {
          from: { ...state.pos },
          path,
          i: 0,
          t: 0,
          chamber: ch,
          dest
        };
        state.vel = { x: 0, y: 0, z: 0 };
        setStatus(`Walking to ${ch.label}…`);
        return;
      }
    }

    if (instant) {
      state.pos = { ...dest };
      state.vel = { x: 0, y: 0, z: 0 };
      faceChamber(ch);
      state.fly = null;
      setStatus(`At ${ch.label}${ch.pid ? " · " + ch.pid : ""}`);
    } else {
      const dist = Math.hypot(dest.x - state.pos.x, dest.z - state.pos.z);
      state.fly = {
        from: { ...state.pos },
        to: dest,
        yawFrom: state.yaw,
        yawTo: Math.atan2(chamberWorldPos(ch).x - dest.x, chamberWorldPos(ch).z - dest.z),
        t: 0,
        dur: flyDuration(dist),
        chamber: ch
      };
      state.vel = { x: 0, y: 0, z: 0 };
      setStatus(`Walking to ${ch.label}…`);
    }
  }

  function chambersForNav() {
    if (state.graph?.kind !== "network" || state.layerFilter === "all") return state.chambers;
    return state.chambers.filter(c => (c.zone || "") === state.layerFilter);
  }

  function flyToChamberById(id) {
    const ch = state.chambers.find(c => c.id === id);
    if (ch) teleportToChamber(ch, false);
  }

  function cycleDevice(dir) {
    const list = chambersForNav();
    if (!list.length) return;
    const cur = state.chambers[state.navIndex];
    let idx = list.findIndex(c => c.id === cur?.id);
    if (idx < 0) idx = 0;
    idx = (idx + dir + list.length) % list.length;
    teleportToChamber(list[idx], false);
  }

  // ---- Cisco Spaces–style wayfinding ("Take me there") ----------------------
  // Reconstructs the ordered chamber sequence for the shortest topology route so
  // we can draw a continuous on-floor path instead of disconnected segments.
  function routeNodeIds(fromId, toId) {
    const segs = state.topology?.findPath?.(fromId, toId);
    if (!segs?.length) return null;
    const ids = [fromId];
    let cur = fromId;
    for (const s of segs) {
      const next = s.cor.from.id === cur ? s.cor.to.id : s.cor.from.id;
      ids.push(next);
      cur = next;
    }
    return ids;
  }

  // POI category + icon for a chamber (drives the destination picker + card).
  function poiCategory(ch) {
    // Canonical role wins for room devices — icon/category no longer re-guessed
    // from label regex, so it can never disagree with placement/model.
    const role = window.__DS_STENCILS?.deviceProfile?.(ch.stencilId, ch)?.role;
    if (role === "microphone") return { icon: "🎙", label: "Microphone" };
    if (role === "camera") return { icon: "📷", label: "Camera" };
    if (role === "display" || role === "codec" || role === "control" || role === "phone") return { icon: "🖥", label: "Collaboration" };
    if (role === "switch" || role === "collab-switch") return { icon: "🔀", label: "Network" };

    const s = ((ch.label || "") + " " + (ch.pid || "") + " " + (ch.stencilId || "")).toLowerCase();
    if (/\bap\b|9179|\bmr\d|wi-?fi|access point/.test(s)) return { icon: "📶", label: "Access Point" };
    if (/\bmic|microphone/.test(s)) return { icon: "🎙", label: "Microphone" };
    if (/\bcam|camera|quad/.test(s)) return { icon: "📷", label: "Camera" };
    if (/board|room kit|room bar|roomkit|desk pro|codec|display|screen|navigator|\btouch/.test(s)) return { icon: "🖥", label: "Collaboration" };
    if (/firewall|\bfpr|\bise\b|umbrella|secure|asa/.test(s)) return { icon: "🛡", label: "Security" };
    if (/switch|920\d|930\d|940\d|950\d|core|dist|access|router|wan|sdwan|820\d|nexus|9k/.test(s)) return { icon: "🔀", label: "Network" };
    return { icon: "📍", label: "Device" };
  }

  function buildRouteOverlay(pts, destPt, destLabel) {
    const THREE = state.THREE;
    if (!THREE || !state.scene || pts.length < 2) return null;
    const g = new THREE.Group();
    const v = pts.map(p => new THREE.Vector3(p.x, 0.16, p.z));
    const curve = new THREE.CatmullRomCurve3(v, false, "catmullrom", 0.35);
    const len = curve.getLength();

    // Soft base ribbon laid on the floor.
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(24, Math.round(len * 5)), 0.2, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.32 })
    );
    g.add(tube);

    // Flowing chevrons that travel along the route toward the destination.
    const chevs = [];
    const nChev = Math.max(5, Math.min(48, Math.round(len / 1.6)));
    for (let i = 0; i < nChev; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.7, 4),
        new THREE.MeshBasicMaterial({ color: 0x9becff, transparent: true, opacity: 0.95 })
      );
      g.add(cone);
      chevs.push(cone);
    }

    // Origin "you are here" pulse ring.
    const origin = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.66, 28),
      new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    origin.rotation.x = -Math.PI / 2;
    origin.position.set(pts[0].x, 0.12, pts[0].z);
    g.add(origin);

    // Destination: ground ring + light pillar + a floating map pin.
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.09, 8, 30),
      new THREE.MeshBasicMaterial({ color: 0x2dce5c })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(destPt.x, 0.2, destPt.z);
    g.add(ring);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 3.0, 12),
      new THREE.MeshBasicMaterial({ color: 0x2dce5c, transparent: true, opacity: 0.38 })
    );
    pillar.position.set(destPt.x, 1.5, destPt.z);
    g.add(pillar);
    const pin = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0x2dce5c }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x2dce5c }));
    tip.position.y = -0.44; tip.rotation.x = Math.PI;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xeafff3 }));
    dot.position.y = 0.05;
    pin.add(head, tip, dot);
    pin.position.set(destPt.x, 3.2, destPt.z);
    g.add(pin);

    // Maps-style white label bubble floating above the pin.
    if (destLabel) {
      const tex = makeCanvasTexture(THREE, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, 8, 8, w - 16, 56, 16); ctx.fill();
        ctx.fillStyle = "#0A1F33";
        ctx.font = "bold 27px system-ui,sans-serif";
        ctx.textAlign = "center";
        ctx.fillText((destLabel || "").slice(0, 20), w / 2, 46);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(w / 2 - 11, 63); ctx.lineTo(w / 2 + 11, 63); ctx.lineTo(w / 2, 80);
        ctx.closePath(); ctx.fill();
      }, 512, 96);
      const lmat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const label = new THREE.Sprite(lmat);
      label.scale.set(3.0, 0.56, 1);
      label.position.y = 0.95;
      label.renderOrder = 12;
      state.disposables.push(lmat);
      pin.add(label);
    }

    g.userData = { curve, chevs, ring, origin, pin, len };
    state.scene.add(g);
    return g;
  }

  function startWayfinding(destCh, fromCh) {
    if (!destCh || !state.scene) return;
    clearWayfinding();
    const from = fromCh || state.chambers[state.navIndex] || state.chambers[0];
    let legs = null;
    if (from && from.id !== destCh.id) {
      const ids = routeNodeIds(from.id, destCh.id);
      if (ids?.length) {
        legs = ids.map(id => state.chambers.find(x => x.id === id)).filter(Boolean)
          .map(c => ({ id: c.id, label: c.label, x: c.pos.x, z: c.pos.z }));
      }
    }
    if (!legs || legs.length < 2) {
      legs = [
        { id: from?.id, label: from?.label || "Start", x: from ? from.pos.x : state.pos.x, z: from ? from.pos.z : state.pos.z },
        { id: destCh.id, label: destCh.label, x: destCh.pos.x, z: destCh.pos.z }
      ];
    }
    // Anchor the route at the player's current position (the "you are here" dot)
    // so the path is drawn from where you actually stand, like real wayfinding.
    const pd = Math.hypot(state.pos.x - legs[0].x, state.pos.z - legs[0].z);
    if (pd > 0.8) legs.unshift({ id: "__you", label: "You", x: state.pos.x, z: state.pos.z });
    const pts = legs.map(l => ({ x: l.x, z: l.z }));
    const destPt = { x: destCh.pos.x, z: destCh.pos.z };
    const group = buildRouteOverlay(pts, destPt, destCh.label);
    if (!group) return;
    const startLen = Math.hypot(state.pos.x - destPt.x, state.pos.z - destPt.z) || 1;
    state.route = {
      destId: destCh.id, destLabel: destCh.label, destPt, group, points: pts,
      legs, legCursor: 1, startLen, category: poiCategory(destCh)
    };
    renderWayfindCard();
  }

  // Real wayfinding: draw a route from where the player stands and let them walk
  // it themselves with live turn-by-turn — do NOT teleport/auto-walk them there.
  function beginGuidedRoute(destCh) {
    if (!destCh) return;
    let from = state.chambers[0], best = Infinity;
    state.chambers.forEach(c => {
      const d = Math.hypot(state.pos.x - c.pos.x, state.pos.z - c.pos.z);
      if (d < best) { best = d; from = c; }
    });
    startWayfinding(destCh, from);
    setStatus(`Follow the route to ${destCh.label}`);
    window.__DS_WALK_AUDIO?.sfx?.routeStart?.();
  }

  function clearWayfinding() {
    const g = state.route?.group;
    if (g) {
      state.scene?.remove(g);
      g.traverse(o => {
        o.geometry?.dispose?.();
        const m = o.material;
        if (Array.isArray(m)) m.forEach(x => x?.dispose?.());
        else m?.dispose?.();
      });
    }
    state.route = null;
    const el = document.getElementById("ds-walk-wayfind");
    if (el) el.hidden = true;
  }

  function routeRemaining() {
    if (!state.route) return 0;
    const dx = state.pos.x - state.route.destPt.x;
    const dz = state.pos.z - state.route.destPt.z;
    return Math.hypot(dx, dz);
  }

  function renderWayfindCard() {
    const el = document.getElementById("ds-walk-wayfind");
    if (!el || !state.route) return;
    const r = state.route;
    const d = routeRemaining();
    el.hidden = false;
    el.innerHTML = `<div class="ds-wf-arrow" id="ds-wf-arrow">↑</div>
      <div class="ds-wf-meta">
        <div class="ds-wf-step" id="ds-wf-step">Starting route…</div>
        <div class="ds-wf-dest">${esc(r.category?.icon || "◎")} to <b>${esc(r.destLabel)}</b>
          · <span class="ds-wf-dist" id="ds-wf-dist">${d.toFixed(0)} m</span>
          · <span class="ds-wf-eta" id="ds-wf-eta">~${Math.max(1, Math.round(d / 1.4))}s</span></div>
      </div>
      <button type="button" class="ds-wf-stop" data-action="wayfind-stop" title="Stop">✕</button>
      <div class="ds-wf-progress"><i id="ds-wf-prog" style="width:0%"></i></div>`;
  }

  function animateRoute(t) {
    const g = state.route?.group;
    if (!g?.userData) return;
    const THREE = state.THREE;
    const { curve, chevs, ring, origin, pin } = g.userData;
    const n = chevs.length || 1;
    const up = new THREE.Vector3(0, 1, 0);
    chevs.forEach((c, i) => {
      const u = ((t * 0.12) + i / n) % 1;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      c.position.copy(p);
      c.quaternion.setFromUnitVectors(up, tan);
    });
    if (ring) ring.scale.setScalar(1 + Math.sin(t * 3) * 0.14);
    if (origin) { const s = 1 + Math.sin(t * 4) * 0.18; origin.scale.set(s, s, s); }
    if (pin) pin.position.y = 3.2 + Math.sin(t * 2.5) * 0.18;
  }

  function updateWayfind() {
    if (!state.route) return;
    const r = state.route;
    const d = routeRemaining();
    const distEl = document.getElementById("ds-wf-dist");
    const etaEl = document.getElementById("ds-wf-eta");
    const stepEl = document.getElementById("ds-wf-step");
    const progEl = document.getElementById("ds-wf-prog");
    const arrowEl = document.getElementById("ds-wf-arrow");
    if (distEl) distEl.textContent = d.toFixed(0) + " m";
    if (etaEl) etaEl.textContent = "~" + Math.max(1, Math.round(d / 1.4)) + "s";
    if (progEl) progEl.style.width = Math.max(0, Math.min(100, (1 - d / r.startLen) * 100)).toFixed(0) + "%";

    // Advance the leg cursor as we reach each node along the route.
    const legs = r.legs || [];
    let cur = r.legCursor || 1;
    while (cur < legs.length - 1) {
      const dl = Math.hypot(state.pos.x - legs[cur].x, state.pos.z - legs[cur].z);
      if (dl < 2.4) cur++; else break;
    }
    r.legCursor = cur;
    const tgt = legs[cur];

    // GPS-style arrow points to the next node relative to where the player faces.
    let rel = 0;
    if (tgt) {
      const bearing = Math.atan2(tgt.x - state.pos.x, tgt.z - state.pos.z);
      rel = state.yaw - bearing;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (arrowEl) arrowEl.style.transform = `rotate(${rel}rad)`;
    }
    if (stepEl && tgt) {
      const dNext = Math.hypot(state.pos.x - tgt.x, state.pos.z - tgt.z);
      if (cur >= legs.length - 1) {
        stepEl.textContent = dNext < 6 ? `Arriving at ${tgt.label}` : `Head to ${tgt.label}`;
      } else {
        let side = "Continue to";
        if (Math.abs(rel) >= 2.4) side = "Turn around to";
        else if (rel > 0.5) side = "Turn right to";
        else if (rel < -0.5) side = "Turn left to";
        stepEl.textContent = `${side} ${tgt.label} · ${dNext.toFixed(0)} m`;
      }
    }

    const atDest = state.chambers[state.navIndex]?.id === r.destId;
    if (!state.fly && (atDest || d < 2.0)) {
      const label = r.destLabel;
      clearWayfinding();
      setStatus(`Arrived at ${label}`);
      const wf = document.getElementById("ds-walk-wayfind");
      if (wf) {
        wf.hidden = false;
        wf.innerHTML = `<div class="ds-wf-arrow ds-wf-done" id="ds-wf-arrow">✓</div>
          <div class="ds-wf-meta"><div class="ds-wf-step" id="ds-wf-step">You've arrived</div>
          <div class="ds-wf-dest">at <b>${esc(label)}</b></div></div>`;
        setTimeout(() => { if (!state.route) wf.hidden = true; }, 2600);
      }
    }
  }

  // ---- "Where to?" destination picker (Cisco Spaces-style) ------------------
  const WF_FILTERS = [
    { key: "all", label: "All" },
    { key: "Collaboration", label: "🖥 Rooms" },
    { key: "Access Point", label: "📶 APs" },
    { key: "Network", label: "🔀 Network" },
    { key: "AV", label: "🎙 AV" }
  ];

  function wfBucket(catLabel) {
    if (catLabel === "Microphone" || catLabel === "Camera") return "AV";
    if (catLabel === "Security") return "Network";
    return catLabel;
  }

  function openWayfindMenu() {
    let menu = document.getElementById("ds-wf-menu");
    if (!menu) {
      menu = document.createElement("div");
      menu.id = "ds-wf-menu";
      menu.className = "ds-wf-menu";
      state.overlay?.appendChild(menu);
    }
    state.wfFilter = state.wfFilter || "all";
    menu.hidden = false;
    const chips = WF_FILTERS.map(f =>
      `<button type="button" class="ds-wf-chip${state.wfFilter === f.key ? " on" : ""}" data-chip="${f.key}">${f.label}</button>`
    ).join("");
    menu.innerHTML = `<div class="ds-wf-menu-head">
        <span class="ds-wf-menu-title">Where to?</span>
        <button type="button" class="ds-wf-menu-close" data-action="wayfind-close" title="Close">✕</button>
      </div>
      <div class="ds-wf-search-wrap">
        <span class="ds-wf-search-ico">⌕</span>
        <input type="text" class="ds-wf-search" id="ds-wf-search" placeholder="Search for a place" autocomplete="off">
      </div>
      <div class="ds-wf-chips">${chips}</div>
      <div class="ds-wf-list" id="ds-wf-list"></div>`;
    const search = menu.querySelector("#ds-wf-search");
    search?.addEventListener("input", () => renderWayfindList(search.value));
    menu.querySelectorAll("[data-chip]").forEach(c => {
      c.addEventListener("click", () => {
        state.wfFilter = c.dataset.chip;
        menu.querySelectorAll("[data-chip]").forEach(x => x.classList.toggle("on", x === c));
        renderWayfindList(search?.value || "");
      });
    });
    renderWayfindList("");
    requestAnimationFrame(() => search?.focus());
  }

  function closeWayfindMenu() {
    const menu = document.getElementById("ds-wf-menu");
    if (menu) menu.hidden = true;
    closeDestPreview();
  }

  function renderWayfindList(query) {
    const list = document.getElementById("ds-wf-list");
    if (!list) return;
    const q = (query || "").trim().toLowerCase();
    const filter = state.wfFilter || "all";
    const here = state.chambers[state.navIndex];
    const rows = state.chambers
      .filter(ch => !here || ch.id !== here.id)
      .map(ch => {
        const cat = poiCategory(ch);
        const dist = Math.hypot((here ? here.pos.x : state.pos.x) - ch.pos.x, (here ? here.pos.z : state.pos.z) - ch.pos.z);
        return { ch, cat, dist, bucket: wfBucket(cat.label) };
      })
      .filter(r => filter === "all" || r.bucket === filter)
      .filter(r => !q || (r.ch.label + " " + (r.ch.pid || "") + " " + r.cat.label).toLowerCase().includes(q))
      .sort((a, b) => a.dist - b.dist);
    if (!rows.length) { list.innerHTML = `<div class="ds-wf-empty">No matching destinations</div>`; return; }
    list.innerHTML = rows.map(r => `<button type="button" class="ds-wf-poi" data-chamber="${r.ch.id}">
      <span class="ds-wf-poi-ico">${r.cat.icon}</span>
      <span class="ds-wf-poi-main"><b>${esc(r.ch.label)}</b><i>${esc(r.cat.label)}${r.ch.pid ? " · " + esc(r.ch.pid) : ""}</i></span>
      <span class="ds-wf-poi-dist">${r.dist.toFixed(0)} m<em>›</em></span>
    </button>`).join("");
    list.querySelectorAll("[data-chamber]").forEach(btn => {
      btn.addEventListener("click", () => {
        const ch = state.chambers.find(c => c.id === btn.dataset.chamber);
        if (ch) openDestPreview(ch);
      });
    });
  }

  // Spaces-style destination preview: name, category, distance, ETA + Directions.
  function openDestPreview(ch) {
    let sheet = document.getElementById("ds-wf-preview");
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.id = "ds-wf-preview";
      sheet.className = "ds-wf-preview";
      state.overlay?.appendChild(sheet);
    }
    const cat = poiCategory(ch);
    const here = state.chambers[state.navIndex];
    const dist = Math.hypot((here ? here.pos.x : state.pos.x) - ch.pos.x, (here ? here.pos.z : state.pos.z) - ch.pos.z);
    sheet.hidden = false;
    sheet.innerHTML = `<div class="ds-wf-pv-grip"></div>
      <div class="ds-wf-pv-head">
        <span class="ds-wf-pv-ico">${cat.icon}</span>
        <div class="ds-wf-pv-meta">
          <strong>${esc(ch.label)}</strong>
          <span>${esc(cat.label)}${ch.pid ? " · " + esc(ch.pid) : ""}</span>
        </div>
        <button type="button" class="ds-wf-pv-x" data-action="preview-close" title="Close">✕</button>
      </div>
      <div class="ds-wf-pv-stats">
        <span><b>${dist.toFixed(0)}</b> m away</span>
        <span><b>~${Math.max(1, Math.round(dist / 1.4))}</b> sec walk</span>
      </div>
      <button type="button" class="ds-wf-pv-go" data-chamber="${ch.id}">➤ Directions</button>`;
    sheet.querySelector(".ds-wf-pv-go")?.addEventListener("click", () => {
      closeWayfindMenu();
      beginGuidedRoute(ch);
    });
    sheet.querySelector("[data-action='preview-close']")?.addEventListener("click", closeDestPreview);
  }

  function closeDestPreview() {
    const sheet = document.getElementById("ds-wf-preview");
    if (sheet) sheet.hidden = true;
  }

  function buildDeviceNav(chambers) {
    const bar = document.getElementById("ds-walk-devices");
    if (!bar) return;
    bar.innerHTML = chambers.map((ch, i) => {
      const theme = zoneTheme(ch.zone);
      const accent = "#" + theme.accent.toString(16).padStart(6, "0");
      return `<button type="button" class="ds-walk-dev${i === state.navIndex ? " active" : ""}" data-chamber="${ch.id}" title="${esc(ch.label)}${ch.pid ? " · " + ch.pid : ""}">
        <i style="background:${accent}"></i><span>${esc(ch.label.slice(0, 16))}</span></button>`;
    }).join("");
    bar.querySelectorAll("[data-chamber]").forEach(btn => {
      btn.addEventListener("click", () => {
        const ch = chambers.find(c => c.id === btn.dataset.chamber);
        if (!ch) return;
        teleportToChamber(ch, false);
      });
    });
  }

  function mediaHex(media) {
    const col = MEDIA_COLORS[media] || MEDIA_COLORS.cat6;
    return `#${col.toString(16).padStart(6, "0")}`;
  }

  function buildConnectedNav(ch, keepExpanded = false) {
    const bar = document.getElementById("ds-walk-links");
    if (!bar) return;
    if (!keepExpanded) state.linksExpanded = false;
    if (!ch || !state.topology?.segments?.length) {
      bar.innerHTML = "";
      bar.hidden = true;
      updateContextHud();
      return;
    }
    const links = state.topology.segments.filter(s => s.cor.from.id === ch.id || s.cor.to.id === ch.id);
    if (!links.length) {
      bar.innerHTML = "";
      bar.hidden = true;
      updateContextHud();
      return;
    }
    bar.hidden = false;
    const glass = usesGlassHud();
    const maxVisible = glass ? 3 : links.length;
    const visible = state.linksExpanded ? links : links.slice(0, maxVisible);
    const hiddenCount = links.length - maxVisible;
    const chipHtml = visible.map(s => {
      const other = s.cor.from.id === ch.id ? s.cor.to : s.cor.from;
      const mediaKey = s.cor.media || "cat6";
      const media = (s.cor.media || s.cor.label || "link").toUpperCase();
      const dot = glass
        ? `<i class="ds-walk-link-dot" style="background:${mediaHex(mediaKey)}"></i>`
        : "";
      return `<button type="button" class="ds-walk-link${glass ? " ds-walk-link-chip" : ""}" data-hop="${other.id}" title="${esc(s.cor.label || media)}">
        ${dot}${esc(media)} → ${esc(other.label.slice(0, 18))}</button>`;
    }).join("");
    const moreBtn = glass && !state.linksExpanded && hiddenCount > 0
      ? `<button type="button" class="ds-walk-link ds-walk-link-chip ds-walk-link-more" data-action="links-expand">+${hiddenCount} more</button>`
      : "";
    const label = glass
      ? ""
      : `<span class="ds-walk-links-label">Connected — tap a link to walk there:</span>`;
    bar.innerHTML = label + chipHtml + moreBtn;
    bar.querySelectorAll("[data-hop]").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = state.chambers.find(c => c.id === btn.dataset.hop);
        if (target) teleportToChamber(target, false);
      });
    });
    updateContextHud();
  }

  function updateContextHud() {
    const el = document.getElementById("ds-walk-context");
    if (!el || !usesGlassHud()) return;
    const ch = state.chambers[state.navIndex] || state.chambers[0];
    if (!ch) {
      el.textContent = "WASD · Esc exit";
      return;
    }
    const nLinks = state.topology?.segments?.filter(s =>
      s.cor.from.id === ch.id || s.cor.to.id === ch.id
    ).length || 0;
    const conn = `${nLinks} connection${nLinks === 1 ? "" : "s"}`;
    el.textContent = `${ch.label} · ${conn} · WASD · Esc exit`;
  }

  function highlightNavChip(id) {
    document.querySelectorAll(".ds-walk-dev").forEach(el => {
      el.classList.toggle("active", el.dataset.chamber === id);
    });
    state.focusId = id;
    state.devicePods.forEach(pod => {
      const on = pod.userData?.chamber?.id === id;
      pod.scale.setScalar(on ? 1.04 : 1);
      if (pod.userData.ring?.material) pod.userData.ring.material.opacity = on ? 0.55 : 0.2;
    });
  }

  function minimapTeleport(mx, my, mmW, mmH) {
    if (!state.bounds || !state.chambers.length) return;
    const tX = state.bounds.minX + (mx / mmW) * (state.bounds.maxX - state.bounds.minX);
    const tZ = state.bounds.minZ + (my / mmH) * (state.bounds.maxZ - state.bounds.minZ);
    let best = null, bestD = Infinity;
    state.chambers.forEach(ch => {
      const p = chamberWorldPos(ch);
      const d = (p.x - tX) ** 2 + (p.z - tZ) ** 2;
      if (d < bestD) { bestD = d; best = ch; }
    });
    if (best) teleportToChamber(best, false);
  }

  /**
   * Push a point out of every solid device collider (circle vs circle).
   * Returns the resolved position; never leaves the player overlapping a
   * collider, so the player slides smoothly around devices instead of jamming.
   */
  function resolveCollision(x, z) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const col of state.colliders) {
        if (col.kind !== "pod") continue;
        const minDist = col.r + PLAYER_R;
        let dx = x - col.x, dz = z - col.z;
        let d2 = dx * dx + dz * dz;
        if (d2 >= minDist * minDist) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        const push = (minDist - d) / d;
        x += dx * push;
        z += dz * push;
        moved = true;
      }
      if (!moved) break;
    }
    return { x, z };
  }

  function clampToWorld(x, z) {
    const b = state.bounds;
    if (!b) return { x, z };
    const m = 2.5;
    return {
      x: Math.max(b.minX - m, Math.min(b.maxX + m, x)),
      z: Math.max(b.minZ - m, Math.min(b.maxZ + m, z))
    };
  }

  function tryMoveCorridor(dx, dz) {
    const desired = clampToWorld(state.pos.x + dx, state.pos.z + dz);
    const resolved = resolveCollision(desired.x, desired.z);
    // Remove velocity pointing into the surface so we don't keep ramming it.
    const corrX = resolved.x - desired.x;
    const corrZ = resolved.z - desired.z;
    if (corrX || corrZ) {
      const cl = Math.hypot(corrX, corrZ) || 1;
      const nx = corrX / cl, nz = corrZ / cl;
      const into = state.vel.x * nx + state.vel.z * nz;
      if (into < 0) { state.vel.x -= into * nx; state.vel.z -= into * nz; }
    }
    state.pos.x = resolved.x;
    state.pos.z = resolved.z;
  }

  function flyEase(t) {
    return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  }

  function flyDuration(dist) {
    return Math.max(FLY_DUR_MIN, Math.min(FLY_DUR_MAX, (dist || 0) * FLY_DIST_SCALE));
  }

  function cancelMotion() {
    state.fly = null;
  }

  function updateFly(dt) {
    const f = state.fly;
    if (!f) return false;

    if (f.path?.length) {
      const idx = f.i || 0;
      const fromPt = idx === 0 ? f.from : f.path[idx - 1];
      const toPt = idx < f.path.length ? f.path[idx] : f.dest;
      const segDur = flyDuration(Math.hypot(toPt.x - fromPt.x, toPt.z - fromPt.z));
      f.t = Math.min(1, f.t + dt / segDur);
      const e = flyEase(f.t);
      state.pos.x = fromPt.x + (toPt.x - fromPt.x) * e;
      state.pos.z = fromPt.z + (toPt.z - fromPt.z) * e;
      state.pos.y = EYE_HEIGHT;
      state.yaw = Math.atan2(toPt.x - state.pos.x, toPt.z - state.pos.z);
      if (f.t >= 1) {
        f.i = idx + 1;
        f.t = 0;
        if (f.i >= f.path.length) {
          if (f.dest) state.pos = { ...f.dest };
          if (f.chamber) {
            highlightNavChip(f.chamber.id);
            buildConnectedNav(f.chamber);
            faceChamber(f.chamber);
            setStatus(`At ${f.chamber.label}${f.chamber.pid ? " · " + f.chamber.pid : ""}`);
          }
          state.fly = null;
        }
      }
      return true;
    }

    f.t = Math.min(1, f.t + dt / f.dur);
    const e = flyEase(f.t);
    state.pos.x = f.from.x + (f.to.x - f.from.x) * e;
    state.pos.y = f.from.y + (f.to.y - f.from.y) * e;
    state.pos.z = f.from.z + (f.to.z - f.from.z) * e;
    let dy = f.yawTo - f.yawFrom;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    state.yaw = f.yawFrom + dy * e;
    if (f.t >= 1) {
      if (f.chamber) {
        highlightNavChip(f.chamber.id);
        setStatus(`At ${f.chamber.label}${f.chamber.pid ? " · " + f.chamber.pid : ""}`);
      }
      state.fly = null;
    }
    return true;
  }

  function syncFlyHud() {
    const btn = state.overlay?.querySelector('[data-action="creative-fly"]');
    if (btn) {
      btn.classList.toggle("active", !!state.creativeFly);
      btn.textContent = state.creativeFly ? "Fly · ON" : "Fly";
    }
  }

  function toggleCreativeFly(force) {
    const next = typeof force === "boolean" ? force : !state.creativeFly;
    state.creativeFly = next;
    if (next) {
      state.vel.y = 0;
      if (state.pos.y < avatarEyeHeight() + 0.8) state.pos.y = avatarEyeHeight() + 1.4;
      state.onGround = false;
      setStatus("Jetpack Fly ON · Space rise · Shift/Q descend · double-Space land");
    } else {
      setStatus("Jetpack Fly OFF — landed");
    }
    syncFlyHud();
  }

  function cycleTimeOfDay() {
    const order = ["day", "sunset", "night"];
    const next = order[(order.indexOf(state.timeOfDay || "day") + 1) % order.length];
    state.timeOfDay = next;
    const studio = state.studio;
    if (currentWalkStyle() !== "lab") setWalkStyle("lab");
    close(true);
    open(studio);
  }

  function updatePlayer(dt) {
    if (updateFly(dt)) { applyCamera(); return; }
    const style = activeWalkStyle();

    if (state.creativeFly && style.features.manualMove) {
      let vy = 0;
      if (state.keys[" "] || state.keys["Space"]) vy += 7.8;
      if (state.keys["Shift"] || state.keys["q"]) vy -= 7.8;
      state.vel.y = vy;
      state.pos.y = Math.min(18, state.pos.y + vy * dt);
      if (state.pos.y <= avatarEyeHeight()) {
        state.pos.y = avatarEyeHeight();
        state.vel.y = 0;
        state.onGround = true;
        state.creativeFly = false;
        syncFlyHud();
      } else {
        state.onGround = false;
      }
    } else {
      state.vel.y = (state.vel.y ?? 0) - 30 * dt;
      state.pos.y += state.vel.y * dt;
      if (state.pos.y <= avatarEyeHeight()) {
        state.pos.y = avatarEyeHeight();
        state.vel.y = 0;
        state.onGround = true;
      } else {
        state.onGround = false;
      }
    }

    if (!style.features.manualMove) {
      state.vel.x *= Math.exp(-12 * dt);
      state.vel.z *= Math.exp(-12 * dt);
      applyCamera();
      return;
    }

    const maxSpd = state.keys["Shift"] ? 11 : 8;
    const accel = 34;
    const friction = 10;
    // Movement basis is always relative to the camera orbit yaw (mouse-controlled).
    // Screen-right corresponds to world (-cos, +sin) for this look basis.
    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    const rightX = -Math.cos(state.yaw), rightZ = Math.sin(state.yaw);

    let ix = 0, iz = 0;
    if (state.keys["w"] || state.keys["ArrowUp"]) { ix += fwdX; iz += fwdZ; }
    if (state.keys["s"] || state.keys["ArrowDown"]) { ix -= fwdX; iz -= fwdZ; }
    if (state.keys["a"] || state.keys["ArrowLeft"]) { ix -= rightX; iz -= rightZ; }
    if (state.keys["d"] || state.keys["ArrowRight"]) { ix += rightX; iz += rightZ; }

    if (ix !== 0 || iz !== 0) {
      const len = Math.hypot(ix, iz) || 1;
      state.vel.x += (ix / len) * accel * dt;
      state.vel.z += (iz / len) * accel * dt;
      // Smoothly turn the avatar toward the direction it is moving.
      const target = Math.atan2(ix / len, iz / len);
      let d = target - state.facing;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      state.facing += d * Math.min(1, dt * 12);
    } else {
      const damp = Math.exp(-friction * dt);
      state.vel.x *= damp;
      state.vel.z *= damp;
    }
    const spd = Math.hypot(state.vel.x, state.vel.z);
    if (spd > maxSpd) {
      state.vel.x = (state.vel.x / spd) * maxSpd;
      state.vel.z = (state.vel.z / spd) * maxSpd;
    }

    const mx = state.vel.x * dt;
    const mz = state.vel.z * dt;
    if (mx || mz) {
      tryMoveCorridor(mx, mz);
    } else {
      const safe = resolveCollision(state.pos.x, state.pos.z);
      state.pos.x = safe.x;
      state.pos.z = safe.z;
    }

    const footSpd = Math.hypot(state.vel.x, state.vel.z);
    if (footSpd > 0.3) {
      state.footPhase += dt;
      if (state.footPhase > 0.36) {
        state.footPhase = 0;
        window.__DS_WALK_AUDIO?.sfx?.footstep?.();
      }
    }
    applyCamera();
  }

  function pickReticleChamber() {
    if (!state.camera || !state.devicePods.length) return null;
    const THREE = state.THREE;
    const forward = new THREE.Vector3();
    state.camera.getWorldDirection(forward);
    let best = null, bestDot = 0.52;
    state.devicePods.forEach(pod => {
      const ch = pod.userData?.chamber;
      if (!ch) return;
      const to = new THREE.Vector3(pod.position.x - state.pos.x, 1.4 - state.pos.y, pod.position.z - state.pos.z);
      const dist = to.length();
      if (dist > 16) return;
      to.normalize();
      const dot = forward.dot(to);
      if (dot > bestDot) { bestDot = dot; best = ch; }
    });
    return best;
  }

  function openFieldPanel(ch) {
    if (!ch) return;
    window.__DS_WALK_AUDIO?.sfx?.inspect?.();
    highlightNavChip(ch.id);
    syncCableFocusHighlight(ch.id);
    window.__DS_FIELD_PANEL?.render?.(ch, state.studio, state.graph);
    state.overlay?.classList.add("ds-field-panel-open");
    document.getElementById("ds-walk-panel-backdrop")?.removeAttribute("hidden");
  }

  function interactNearby() {
    if (window.__DS_WALK_QUEST?.isActive?.()) {
      const port = window.__DS_WALK_QUEST.reticlePick?.();
      if (port && window.__DS_WALK_QUEST.handlePick?.(port)) return;
    }
    const ch = state.reticleChamber;
    if (!ch) return;
    openFieldPanel(ch);
  }

  function updateReticleFocus() {
    const ch = pickReticleChamber();
    state.reticleChamber = ch;
    state.nearChamber = ch;
    const prompt = document.getElementById("ds-walk-prompt");
    if (prompt) {
      if (window.__DS_WALK_QUEST?.isActive?.()) {
        /* quest module updates prompt */
      } else if (ch) {
        const p = chamberWorldPos(ch);
        const near = Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 9;
        prompt.hidden = !near;
        prompt.textContent = near ? `Press E — ${ch.label}` : `Walk closer to ${ch.label}`;
      } else prompt.hidden = true;
    }
    const el = document.getElementById("ds-walk-focus");
    if (el) {
      if (usesGlassHud()) {
        el.hidden = true;
      } else if (ch) {
        el.hidden = false;
        el.innerHTML = `<strong>${esc(ch.label)}</strong>${ch.pid ? `<span>${esc(ch.pid)}</span>` : ""}`;
      } else el.hidden = true;
    }
    state.devicePods.forEach(pod => {
      const pch = pod.userData?.chamber;
      if (!pch) return;
      const p = chamberWorldPos(pch);
      const dist = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
      const focused = ch?.id === pch.id;
      const showLabel = focused;
      if (pod.userData.labelSprite) {
        pod.userData.labelSprite.visible = showLabel;
        pod.userData.labelSprite.material.opacity = focused ? 1 : 0.65;
      }
      if (pod.userData.zoneBadge) pod.userData.zoneBadge.visible = focused;
      if (pod.userData.glowLight) pod.userData.glowLight.intensity = focused ? 0.28 : 0.04;
      if (pod.userData.ring) {
        pod.userData.ring.material.opacity = focused ? 0.32 : 0.06;
      }
      if (pod.userData.photoMesh?.material) {
        pod.userData.photoMesh.material.emissiveIntensity = focused ? 0.2 : 0.08;
      }
    });
  }

  function safePointerLock(el) {
    if (!el?.requestPointerLock) return;
    try {
      const p = el.requestPointerLock();
      if (p?.catch) p.catch(() => {});
    } catch (_) { /* denied or unsupported */ }
  }

  function initFieldSystems(graph) {
    state.chamberWorldPos = chamberWorldPos;
    state.onFieldPanelClose = () => {
      if (!state.tour?.active) syncCableFocusHighlight(null);
    };
    window.__DS_FIELD_PANEL?.bindWalk?.(state);
    setStatus("Pick a device below or tap a connected link to walk your diagram");
    window.__DS_WALK_AUDIO?.start?.();
  }

  function syncDollhouseHud() {
    const btn = state.overlay?.querySelector('[data-action="dollhouse"]');
    if (!btn) return;
    btn.classList.toggle("active", !!state.dollhouse);
    btn.textContent = state.dollhouse ? "Dollhouse · on" : "Dollhouse";
    state.overlay?.classList.toggle("ds-walk-dollhouse", !!state.dollhouse);
  }

  function toggleDollhouse(force) {
    const next = typeof force === "boolean" ? force : !state.dollhouse;
    if (next === state.dollhouse) return;
    state.dollhouse = next;
    if (next) {
      cancelMotion();
      if (document.pointerLockElement) document.exitPointerLock?.();
      const b = state.bounds || { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 12);
      state.orbit.cx = cx;
      state.orbit.cz = cz;
      state.orbit.dist = Math.max(14, Math.min(46, span * 0.92));
      state.orbit.pitch = 0.64;
      setStatus("Dollhouse orbit — drag to rotate · scroll to zoom · WASD or O to walk");
    } else {
      setStatus("Back in walk view — WASD to move");
    }
    syncDollhouseHud();
    window.__DS_WALK_AUDIO?.sfx?.toggle?.();
    applyCamera();
  }

  function applyCamera() {
    const cam = state.camera;
    if (!cam) return;
    const style = activeWalkStyle();
    const spd = Math.hypot(state.vel.x, state.vel.z);
    if (spd > 0.25) state.bobPhase += 0.016 * 9;
    const bob = spd > 0.25 ? Math.sin(state.bobPhase) * 0.038 : 0;

    if (state.dollhouse) {
      const o = state.orbit;
      const horiz = Math.cos(o.pitch) * o.dist;
      const cx = o.cx + Math.sin(o.yaw) * horiz;
      const cy = Math.max(2.5, Math.sin(o.pitch) * o.dist + 1.2);
      const cz = o.cz + Math.cos(o.yaw) * horiz;
      cam.position.set(cx, cy, cz);
      cam.lookAt(o.cx, 1.0, o.cz);
      if (state.voxelClouds) state.voxelClouds.visible = false;
      if (state.avatar) {
        const eyeH = avatarEyeHeight();
        state.avatar.position.set(state.pos.x, state.pos.y - eyeH, state.pos.z);
        state.avatar.rotation.y = state.facing;
        state.avatar.visible = true;
        animateAvatar(false);
      }
      if (state.viewmodel) state.viewmodel.visible = false;
      const compass = document.getElementById("ds-walk-compass");
      if (compass) compass.style.transform = `rotate(${-o.yaw}rad)`;
      return;
    }
    if (state.voxelClouds) state.voxelClouds.visible = true;

    if (state.thirdPerson && state.avatar) {
      const dist = 5.4;
      const camY = state.pos.y + 2.35 + bob * 0.4;
      const cx = state.pos.x - Math.sin(state.yaw) * dist;
      const cz = state.pos.z - Math.cos(state.yaw) * dist;
      cam.position.set(cx, camY, cz);
      cam.lookAt(state.pos.x, state.pos.y + 0.95 * (state.avatar?.userData?.avatarConfig?.height || 1), state.pos.z);
      const moving = spd > 0.25;
      const stride = moving ? Math.abs(Math.sin(state.bobPhase)) * 0.05 : 0;
      const eyeH = avatarEyeHeight();
      state.avatar.position.set(state.pos.x, state.pos.y - eyeH + stride, state.pos.z);
      state.avatar.rotation.y = state.facing;
      state.avatar.visible = true;
      animateAvatar(moving);
      if (state.viewmodel) state.viewmodel.visible = false;
    } else {
      cam.position.set(state.pos.x, state.pos.y + bob, state.pos.z);
      cam.lookAt(
        state.pos.x + Math.sin(state.yaw) * Math.cos(state.pitch),
        state.pos.y + bob + Math.sin(state.pitch),
        state.pos.z + Math.cos(state.yaw) * Math.cos(state.pitch)
      );
      if (state.avatar) state.avatar.visible = false;
      if (state.viewmodel) {
        state.viewmodel.visible = !!style.features.viewmodel;
        const sway = spd > 0.25 ? Math.sin(state.bobPhase * 1.2) * 0.02 : 0;
        state.viewmodel.position.set(sway, 0, 0);
      }
    }
    const compass = document.getElementById("ds-walk-compass");
    if (compass) compass.style.transform = `rotate(${-state.yaw}rad)`;
  }

  const MEDIA_LABELS = {
    cat6: "Cat6", cat6a: "Cat6a", hdmi: "HDMI", usb: "USB",
    "fiber-sm": "Fiber (SM)", "fiber-mm": "Fiber (MM)", speaker: "Speaker", control: "Control"
  };

  function populateLegend(graph) {
    const el = document.getElementById("ds-walk-legend");
    if (!el) return;
    if (usesGlassHud()) {
      el.hidden = true;
      return;
    }
    const seen = new Map();
    (graph?.corridors || []).forEach(c => {
      const m = c.media || "cat6";
      if (!seen.has(m)) seen.set(m, MEDIA_COLORS[m] || MEDIA_COLORS.cat6);
    });
    if (!seen.size) { el.hidden = true; return; }
    el.innerHTML = `<span class="ds-walk-legend-title">Links</span>` +
      [...seen.entries()].map(([m, col]) =>
        `<span class="ds-walk-legend-item"><i style="background:#${col.toString(16).padStart(6, "0")}"></i>${MEDIA_LABELS[m] || m}</span>`
      ).join("");
    el.hidden = false;
  }

  function animateCables(t) {
    const speed = PACKET_SPEEDS[state.packetSpeedIdx]?.mult ?? 1;
    state.cables.forEach(g => {
      const curve = g.userData?.curve;
      if (!curve) return;
      g.children.forEach(ch => {
        if (!ch.userData?.packet) return;
        ch.visible = !!state.packetsEnabled;
        if (!state.packetsEnabled) return;
        ch.userData.t = (ch.userData.t + 0.006 * speed) % 1;
        const pt = curve.getPoint(ch.userData.t);
        ch.position.set(pt.x, pt.y, pt.z);
      });
    });
    state.devicePods.forEach((pod, i) => {
      const ring = pod.children.find(c => c.geometry?.type === "TorusGeometry");
      if (ring) ring.rotation.z = t * 0.4 + i;
    });
  }

  function updateFocusHud() {
    updateReticleFocus();
  }

  function worldToDiagram(wx, wz) {
    const d = state.graph?.layoutDiagram;
    if (!d?.scale) return null;
    return { x: wx / d.scale + d.cx, y: wz / d.scale + d.cy };
  }

  function drawMinimap() {
    const mm = document.getElementById("ds-walk-minimap");
    if (!mm) return;
    const ctx = mm.getContext("2d");
    const W = mm.width = 200, H = mm.height = 140;
    const isVoxel = !!activeWalkStyle().features.voxel && state.graph?.kind !== "network";
    ctx.fillStyle = isVoxel ? "rgba(22,58,28,0.92)" : "rgba(6,14,28,0.94)";
    ctx.fillRect(0, 0, W, H);
    // Subtle tactical grid
    ctx.strokeStyle = isVoxel ? "rgba(140,220,120,0.08)" : "rgba(2,200,255,0.07)";
    ctx.lineWidth = 1;
    for (let gx = 20; gx < W; gx += 20) {
      ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, H); ctx.stroke();
    }
    for (let gy = 20; gy < H; gy += 20) {
      ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(W, gy + 0.5); ctx.stroke();
    }
    ctx.strokeStyle = isVoxel ? "rgba(110,196,90,0.35)" : "rgba(2,200,255,0.28)";
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
    ctx.font = "600 8px system-ui,sans-serif";
    ctx.fillStyle = "rgba(170,214,244,0.86)";
    ctx.fillText("Diagram mirror · tap to jump", 6, 11);

    if (!state.chambers?.length) return;

    const pad = 8;
    const rw = W - pad * 2, rh = H - pad * 2 - 8;
    const hasDiagram = state.chambers.every(ch => Number.isFinite(ch.pos?.diagramX));

    let toX, toY;
    if (hasDiagram) {
      const dxs = state.chambers.map(ch => ch.pos.diagramX);
      const dys = state.chambers.map(ch => ch.pos.diagramY);
      const minDX = Math.min(...dxs) - 20, maxDX = Math.max(...dxs) + 20;
      const minDY = Math.min(...dys) - 20, maxDY = Math.max(...dys) + 20;
      const scale = Math.min(rw / (maxDX - minDX || 1), rh / (maxDY - minDY || 1));
      const ox = pad + (rw - (maxDX - minDX) * scale) / 2;
      const oy = pad + 10 + (rh - (maxDY - minDY) * scale) / 2;
      toX = x => ox + (x - minDX) * scale;
      toY = y => oy + (y - minDY) * scale;
    } else if (state.bounds) {
      const b = state.bounds;
      const scale = Math.min(rw / (b.maxX - b.minX), rh / (b.maxZ - b.minZ));
      const ox = pad + (rw - (b.maxX - b.minX) * scale) / 2;
      const oy = pad + 10 + (rh - (b.maxZ - b.minZ) * scale) / 2;
      toX = x => ox + (x - b.minX) * scale;
      toY = z => oy + (z - b.minZ) * scale;
    } else return;

    const corridors = state.graph?.corridors || [];
    corridors.forEach(cor => {
      const a = cor.from.pos, b = cor.to.pos;
      const ax = hasDiagram ? a.diagramX : a.x;
      const ay = hasDiagram ? a.diagramY : a.z;
      const bx = hasDiagram ? b.diagramX : b.x;
      const by = hasDiagram ? b.diagramY : b.z;
      if (![ax, ay, bx, by].every(Number.isFinite)) return;
      const col = cor.color ?? 0xd4a060;
      ctx.strokeStyle = "#" + col.toString(16).padStart(6, "0");
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = cor.media === "hdmi" || cor.media === "usb" ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(toX(ax), toY(ay));
      ctx.lineTo(toX(bx), toY(by));
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    state.chambers.forEach(ch => {
      const px = hasDiagram ? ch.pos.diagramX : ch.pos.x;
      const py = hasDiagram ? ch.pos.diagramY : ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(py)) return;
      const theme = zoneTheme(ch.zone);
      const active = ch.id === state.focusId;
      ctx.fillStyle = "#" + theme.accent.toString(16).padStart(6, "0");
      ctx.beginPath();
      ctx.arc(toX(px), toY(py), active ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });

    if (state.route?.points?.length) {
      const mapPt = p => {
        if (hasDiagram) { const dd = worldToDiagram(p.x, p.z); return dd ? { x: toX(dd.x), y: toY(dd.y) } : null; }
        return { x: toX(p.x), y: toY(p.z) };
      };
      ctx.strokeStyle = "#02c8ff";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      let started = false;
      state.route.points.forEach(p => {
        const m = mapPt(p);
        if (!m || !Number.isFinite(m.x)) return;
        if (started) ctx.lineTo(m.x, m.y); else { ctx.moveTo(m.x, m.y); started = true; }
      });
      ctx.stroke();
      const dm = mapPt(state.route.destPt);
      if (dm && Number.isFinite(dm.x)) {
        ctx.strokeStyle = "#2dce5c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dm.x, dm.y, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const diag = worldToDiagram(state.pos.x, state.pos.z);
    let plx, ply;
    if (diag && hasDiagram) {
      plx = toX(diag.x);
      ply = toY(diag.y);
    } else {
      plx = toX(state.pos.x);
      ply = toY(state.pos.z);
    }
    drawMinimapPlayer(ctx, plx, ply);
  }

  function drawMinimapPlayer(ctx, px, py) {
    // Google-Maps / Cisco Spaces style "blue dot": heading cone, accuracy halo,
    // and a white-ringed solid blue dot.
    const yaw = state.yaw;
    ctx.save();
    // Heading beam.
    const grad = ctx.createRadialGradient(px, py, 2, px, py, 22);
    grad.addColorStop(0, "rgba(2,200,255,0.5)");
    grad.addColorStop(1, "rgba(2,200,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 22, (Math.PI / 2 - yaw) - 0.5, (Math.PI / 2 - yaw) + 0.5);
    ctx.closePath();
    ctx.fill();
    // Accuracy halo.
    ctx.fillStyle = "rgba(2,200,255,0.16)";
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    // Solid dot with white ring.
    ctx.fillStyle = "#0A60FF";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function animateDust(dt) {
    const pts = state.dustParticles;
    if (!pts?.geometry?.attributes?.position) return;
    const arr = pts.geometry.attributes.position.array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3 + 1] += dt * (0.12 + (i % 7) * 0.015);
      if (arr[i * 3 + 1] > 9.5) arr[i * 3 + 1] = 0.6 + Math.random() * 0.5;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.rotation.y += dt * 0.015;
  }

  function animateVoxelClouds(dt) {
    const grp = state.voxelClouds;
    if (!grp) return;
    grp.children.forEach(cloud => {
      const ud = cloud.userData;
      if (!ud) return;
      cloud.position.x += dt * (ud.speed || 0.4);
      if (cloud.position.x > ud.maxX) cloud.position.x = ud.minX;
    });
  }

  // ---- Guided Auto-Tour ----------------------------------------------------
  const TOUR_ROOM_ORDER = { display: 0, camera: 1, table: 2, ceiling: 3, wall: 4, rack: 5, default: 6 };
  const TOUR_NET_ORDER = { wan: 0, security: 1, core: 2, distribution: 3, dc: 4, access: 5, mgmt: 6, collab: 7, default: 8 };

  function buildTourStops() {
    const list = (state.chambers || []).slice();
    const isRoom = state.graph?.kind === "room";
    const order = isRoom ? TOUR_ROOM_ORDER : TOUR_NET_ORDER;
    list.sort((a, b) => {
      const ka = isRoom ? (a.semantic?.kind || a.zone || "default") : (a.layer || a.zone || "default");
      const kb = isRoom ? (b.semantic?.kind || b.zone || "default") : (b.layer || b.zone || "default");
      return (order[ka] ?? 9) - (order[kb] ?? 9);
    });
    return list;
  }

  function syncTourHud() {
    const btn = state.overlay?.querySelector('[data-action="guided-tour"]');
    if (btn) {
      btn.classList.toggle("active", !!state.tour?.active);
      btn.textContent = state.tour?.active ? "Tour · on" : "Tour";
    }
    renderTourBanner();
  }

  function renderTourBanner() {
    const el = document.getElementById("ds-walk-tour-banner");
    if (!el) return;
    if (!state.tour?.active || !state.tour.stops.length) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    const tr = state.tour;
    const ch = tr.stops[tr.idx];
    if (!ch) { el.hidden = true; return; }
    const why = ch.semantic?.why || ch.why || `Key ${(ch.layer || ch.zone || "architecture").toUpperCase()} component in your design.`;
    const badge = (ch.layer || ch.zone || "device").toUpperCase();
    el.hidden = false;
    el.innerHTML = `<div class="ds-wtb-meta">
        <span class="ds-wtb-pill">GUIDED TOUR · ${tr.idx + 1} / ${tr.stops.length}</span>
        <span class="ds-wtb-zone">${esc(badge)}</span>
        ${ch.pid ? `<span class="ds-wtb-pid">${esc(ch.pid)}</span>` : ""}
      </div>
      <div class="ds-wtb-body">
        <div class="ds-wtb-text">
          <strong>${esc(ch.label)}</strong>
          <p>${esc(why)}</p>
        </div>
        <div class="ds-wtb-actions">
          <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="tour-pause">${tr.paused ? "Resume" : "Pause"}</button>
          <button type="button" class="ds-walk-btn ds-walk-btn-primary" data-action="tour-next">Next ›</button>
          <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="tour-stop">Stop</button>
        </div>
      </div>`;
  }

  function goToTourStop(idx) {
    const tr = state.tour;
    if (!tr?.active || !tr.stops.length) return;
    tr.idx = ((idx % tr.stops.length) + tr.stops.length) % tr.stops.length;
    tr.dwell = 0;
    const ch = tr.stops[tr.idx];
    if (state.dollhouse) toggleDollhouse(false);
    teleportToChamber(ch, false);
    syncCableFocusHighlight(ch.id);
    window.__DS_WALK_AUDIO?.sfx?.tourStop?.();
    renderTourBanner();
  }

  function startGuidedTour() {
    if (state.tour?.active) { stopGuidedTour(); return; }
    const stops = buildTourStops();
    if (!stops.length) return;
    window.__DS_FIELD_PANEL?.close?.();
    state.tour = { active: true, paused: false, stops, idx: 0, dwell: 0 };
    syncTourHud();
    goToTourStop(0);
    setStatus("Guided tour started — Esc or WASD to take manual control");
  }

  function stopGuidedTour() {
    if (!state.tour) return;
    state.tour = null;
    if (!state.overlay?.classList.contains("ds-field-panel-open")) {
      syncCableFocusHighlight(null);
    }
    syncTourHud();
  }

  function updateGuidedTour(dt) {
    const tr = state.tour;
    if (!tr?.active || tr.paused || state.fly) return;
    tr.dwell += dt;
    if (tr.dwell >= 4.4) {
      if (tr.idx + 1 < tr.stops.length) goToTourStop(tr.idx + 1);
      else {
        stopGuidedTour();
        setStatus("Guided tour complete — explore freely with WASD or Dollhouse");
      }
    }
  }

  function shouldRenderWalk() {
    if (!state.mode || !state.renderer || !state.scene || !state.camera) return false;
    if (document.hidden) return false;
    const ds = document.getElementById("design-studio");
    if (ds && !ds.classList.contains("open")) return false;
    return true;
  }

  function pauseRenderLoop() {
    if (state.animId) {
      cancelAnimationFrame(state.animId);
      state.animId = 0;
    }
    state.lastFrame = 0;
    state._lastRenderMs = 0;
    try {
      if (document.pointerLockElement && state.overlay?.contains(document.pointerLockElement)) {
        document.exitPointerLock();
      }
    } catch (_) { /* ignore */ }
  }

  function resumeRenderLoop() {
    if (!state.mode || state.animId) return;
    state.animId = requestAnimationFrame(loop);
  }

  function syncRenderLoop() {
    if (shouldRenderWalk()) resumeRenderLoop();
    else pauseRenderLoop();
  }

  function bindRenderLifecycle() {
    unbindRenderLifecycle();
    state._onVis = () => syncRenderLoop();
    document.addEventListener("visibilitychange", state._onVis);
  }

  function unbindRenderLifecycle() {
    if (!state._onVis) return;
    document.removeEventListener("visibilitychange", state._onVis);
    state._onVis = null;
  }

  function loop(now) {
    state.animId = 0;
    if (!state.renderer || !state.scene || !state.camera) return;
    if (!shouldRenderWalk()) return;

    const nowMs = now || performance.now();
    // Cap to ~60fps so 120Hz ProMotion displays don't double-render WebGL.
    if (state._lastRenderMs && nowMs - state._lastRenderMs < 15.5) {
      state.animId = requestAnimationFrame(loop);
      return;
    }
    state._lastRenderMs = nowMs;

    const t = nowMs / 1000;
    const dt = Math.min(0.05, state.lastFrame ? t - state.lastFrame : 0.016);
    state.lastFrame = t;
    state.clock += dt;
    updatePlayer(dt);
    updateGuidedTour(dt);
    animateCables(state.clock);
    animateRoleEffects(state.clock);
    window.__DS_WALK_QUEST?.tick?.(state.clock);
    animateDust(dt);
    animateVoxelClouds(dt);
    updateReticleFocus();
    if (state.route) { animateRoute(state.clock); updateWayfind(); }
    if (state.outcomes) {
      animateOutcomes(state.clock);
      if (state.clock - (state._outcomeT || 0) > 0.5) { state._outcomeT = state.clock; renderOutcomeReadout(); }
    }
    // Minimap is canvas-2D and relatively costly; 15fps is plenty for a map.
    if (state.clock - (state._miniT || 0) > 0.066) { state._miniT = state.clock; drawMinimap(); }
    adaptQuality(dt);
    state.renderer.render(state.scene, state.camera);
    state.animId = requestAnimationFrame(loop);
  }

  // One-way quality gate: if sustained FPS is low (AA + shadows + 2x DPR can be
  // heavy on integrated GPUs), drop to 1x pixel ratio once to recover smoothness.
  function adaptQuality(dt) {
    const s = state;
    s._fpsAcc = (s._fpsAcc || 0) + dt;
    s._fpsN = (s._fpsN || 0) + 1;
    if (s._fpsAcc < 1.5) return;
    const fps = s._fpsN / s._fpsAcc;
    s._fpsAcc = 0; s._fpsN = 0;
    if (!s._qualityDropped && fps < 38 && s.renderer && s.renderer.getPixelRatio() > 1) {
      s._qualityDropped = true;
      s.renderer.setPixelRatio(1);
      resizeRenderer();
    }
  }

  // ---- Cisco Spaces outcome overlay ---------------------------------------
  // Turns the walk into a live "what this space does" demo: occupancy heat field,
  // wandering people, Detect-and-Locate + IoT cards floating over the real devices.
  function outcomeStats() {
    const chambers = state.chambers || [];
    const cat = c => poiCategory(c)?.label;
    const aps = chambers.filter(c => cat(c) === "Access Point");
    const mics = chambers.filter(c => cat(c) === "Microphone");
    const collab = chambers.filter(c => cat(c) === "Collaboration");
    let seats = 0;
    const room = state.studio?.design?.rooms?.find(r => r.id === state.studio.activeRoomId);
    const m = String(room?.name || room?.template || "").match(/(\d+)\D+(\d+)?\s*seat/i);
    if (m) seats = m[2] ? Math.round((+m[1] + +m[2]) / 2) : +m[1];
    if (!seats) seats = Math.max(6, collab.length * 4 || chambers.length || 10);
    return { seats, aps, mics, collab, deviceCount: chambers.length };
  }

  function makeOutcomeCard(THREE, title, value, sub, accent) {
    const tex = makeCanvasTexture(THREE, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(8,20,34,0.92)";
      roundRect(ctx, 6, 6, w - 12, h - 12, 22); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = accent;
      ctx.font = "bold 22px system-ui,sans-serif"; ctx.textAlign = "left";
      ctx.fillText(title.toUpperCase().slice(0, 22), 26, 40);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 58px system-ui,sans-serif";
      ctx.fillText(value, 26, 108);
      if (sub) { ctx.fillStyle = "#9fc6e8"; ctx.font = "22px system-ui,sans-serif"; ctx.fillText(sub.slice(0, 28), 26, 144); }
    }, 360, 172);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 20;
    state.disposables.push(mat);
    return sp;
  }

  function buildOutcomeOverlay(THREE) {
    if (!THREE || !state.scene || !state.bounds) return;
    const b = state.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const radius = Math.max(6, Math.min(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 2);
    const st = outcomeStats();
    const isRoom = state.graph?.kind === "room";
    const g = new THREE.Group();
    g.userData.noShadow = true;

    const coverageHalos = [];
    const chambers = state.chambers || [];
    const frame = state.graph?.semanticFrame || {};
    const targetX = Number.isFinite(frame.tableCx) ? frame.tableCx : cx;
    const targetZ = Number.isFinite(frame.tableCz) ? frame.tableCz : cz;

    // 1. Camera FoV cones (Room cameras, Room Bars, Board Pro)
    let camCount = 0;
    chambers.forEach(ch => {
      const id = `${ch.stencilId || ""} ${ch.label || ""}`.toLowerCase();
      const isCam = ch.semantic?.kind === "camera" || /quad|cam|room-bar|bar pro|board-pro/i.test(id);
      if (!isCam) return;
      camCount++;
      const p = chamberWorldPos(ch);
      const y0 = Math.max(1.5, p.y || 1.9);
      const dx = targetX - p.x, dz = targetZ - p.z;
      const dist = Math.max(3.2, Math.min(7.5, Math.hypot(dx, dz) || 4.8));
      const coneR = dist * 0.52;
      const coneGeo = new THREE.ConeGeometry(coneR, dist, 4, 1, true);
      coneGeo.translate(0, -dist / 2, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0x02c8ff, transparent: true, opacity: 0.14,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(p.x, y0, p.z);
      cone.lookAt(targetX, 0.95, targetZ);
      g.add(cone);
      coverageHalos.push({ mesh: cone, baseOpacity: 0.14 });
    });

    // 2. Ceiling Mic acoustic pickup domes
    let micCount = 0;
    chambers.forEach(ch => {
      const id = `${ch.stencilId || ""} ${ch.label || ""}`.toLowerCase();
      const isCeilMic = ch.semantic?.kind === "ceiling-mic" || (ch.zone === "ceiling" && /mic/i.test(id)) || /ceiling-mic/i.test(id);
      if (!isCeilMic) return;
      micCount++;
      const p = chamberWorldPos(ch);
      const yTop = Math.max(2.6, p.y || 3.0);
      const domeH = Math.max(1.8, yTop - 0.78);
      const domeGeo = new THREE.ConeGeometry(2.15, domeH, 24, 1, true);
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7, transparent: true, opacity: 0.13,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.set(p.x, yTop - domeH / 2, p.z);
      g.add(dome);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.95, 2.18, 32),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.82, p.z);
      g.add(ring);
      coverageHalos.push({ mesh: ring, baseOpacity: 0.42 });
    });

    // 3. Wi-Fi AP radial coverage halos (both Room & Network)
    st.aps.forEach(ap => {
      const p = chamberWorldPos(ap);
      const apR = isRoom ? 4.8 : 5.4;
      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(apR, 36),
        new THREE.MeshBasicMaterial({
          color: 0x02c8ff, transparent: true, opacity: 0.11,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(p.x, 0.08, p.z);
      g.add(fill);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(apR * 0.92, apR, 36),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.09, p.z);
      g.add(ring);
      coverageHalos.push({ mesh: ring, baseOpacity: 0.48 });
    });
    g.userData.coverageHalos = coverageHalos;

    if (isRoom) {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 48),
        new THREE.MeshBasicMaterial({ color: 0x16b35a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      disc.rotation.x = -Math.PI / 2; disc.position.set(cx, 0.06, cz);
      g.add(disc); g.userData.disc = disc;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.93, radius, 48),
        new THREE.MeshBasicMaterial({ color: 0x44e08c, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.set(cx, 0.07, cz);
      g.add(ring); g.userData.ring = ring;

      const people = [];
      const n = Math.max(3, Math.round(st.seats * 0.55));
      for (let i = 0; i < n; i++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.82 }));
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 18), new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
        halo.rotation.x = -Math.PI / 2; halo.position.y = -0.8; dot.add(halo);
        g.add(dot);
        people.push({ mesh: dot, ang0: Math.random() * Math.PI * 2, baseR: (0.25 + Math.random() * 0.6) * radius, speed: 0.15 + Math.random() * 0.35, phase: Math.random() * 6 });
      }
      g.userData.people = people;

      const central = makeOutcomeCard(THREE, "Live Occupancy", "55%", `${n} of ${st.seats} seats`, "#16b35a");
      central.position.set(cx, 3.4, cz); central.scale.set(3.8, 1.8, 1);
      g.add(central); g.userData.central = central;
    } else {
      const central = makeOutcomeCard(THREE, "Topology Telemetry", `${chambers.length} nodes`, `${(state.graph?.corridors || []).length} active links · ${st.aps.length} APs`, "#02c8ff");
      central.position.set(cx, 4.2, cz); central.scale.set(4.1, 1.9, 1);
      g.add(central); g.userData.central = central;
    }

    st.aps.slice(0, 3).forEach((ap, i) => {
      const card = makeOutcomeCard(THREE, "Wi-Fi Coverage", String(Math.max(6, Math.round(st.seats * 0.6)) + i * 2), "Clients detected · Spaces", "#02c8ff");
      const p = chamberWorldPos(ap); card.position.set(p.x, 2.7, p.z); card.scale.set(3.0, 1.45, 1);
      g.add(card);
    });
    const envHost = st.mics[0] || st.collab[0];
    if (isRoom && envHost) {
      const card = makeOutcomeCard(THREE, "Environment", "23°C", "CO₂ 540ppm · 41% RH", "#a855f7");
      const p = chamberWorldPos(envHost); card.position.set(p.x, 2.7, p.z); card.scale.set(3.0, 1.45, 1);
      g.add(card);
    }

    state.scene.add(g);
    state.outcomeGroup = g;
    state.outcomeStats = { ...st, camCount, micCount, isRoom };
  }

  function removeOutcomeOverlay() {
    const g = state.outcomeGroup;
    if (!g) return;
    state.scene?.remove(g);
    g.traverse(o => {
      o.geometry?.dispose?.();
      const m = o.material;
      if (Array.isArray(m)) m.forEach(x => x?.dispose?.()); else m?.dispose?.();
    });
    state.outcomeGroup = null;
  }

  function animateOutcomes(t) {
    const g = state.outcomeGroup;
    if (!g) return;
    const b = state.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
    const occ = 0.55 + 0.12 * Math.sin(t * 0.4);
    if (g.userData.ring) { g.userData.ring.material.opacity = 0.3 + 0.3 * pulse; g.userData.ring.scale.setScalar(1 + 0.02 * pulse); }
    if (g.userData.disc) {
      g.userData.disc.material.opacity = 0.10 + 0.06 * pulse;
      g.userData.disc.material.color.setHSL(0.33 - occ * 0.18, 0.7, 0.45); // green→amber as it fills
    }
    (g.userData.people || []).forEach(p => {
      const ang = p.ang0 + t * p.speed * 0.3;
      const r = p.baseR + Math.sin(t * 0.5 + p.phase) * 0.7;
      p.mesh.position.set(cx + Math.cos(ang) * r, 0.9 + Math.sin(t * 2 + p.phase) * 0.05, cz + Math.sin(ang) * r);
    });
    if (g.userData.central) {
      const baseY = state.outcomeStats?.isRoom === false ? 4.2 : 3.4;
      g.userData.central.position.y = baseY + Math.sin(t * 0.8) * 0.08;
    }
    (g.userData.coverageHalos || []).forEach((h, i) => {
      const p = 0.72 + 0.28 * Math.sin(t * 1.9 + i * 0.9);
      if (h.mesh?.material) h.mesh.material.opacity = h.baseOpacity * p;
    });
  }

  function insightsUserDismissed() {
    try { return sessionStorage.getItem(WALK_INSIGHTS_OFF_KEY) === "1"; } catch (e) { return false; }
  }

  function syncOutcomesHud() {
    const btn = state.overlay?.querySelector('[data-action="outcomes"]');
    const panel = document.getElementById("ds-walk-outcomes");
    if (!btn) return;
    if (state.outcomes) {
      btn.classList.add("active");
      btn.textContent = usesGlassHud() ? "Insights · on" : "Insights: on";
      panel?.removeAttribute("hidden");
    } else {
      btn.classList.remove("active");
      btn.textContent = "Insights";
      panel?.setAttribute("hidden", "");
    }
  }

  function toggleOutcomes() {
    state.outcomes = !state.outcomes;
    if (state.outcomes) {
      try { sessionStorage.removeItem(WALK_INSIGHTS_OFF_KEY); } catch (e) { /* ignore */ }
      if (!state.outcomeGroup) buildOutcomeOverlay(state.THREE);
      renderOutcomeReadout();
      setStatus(state.graph?.kind === "room"
        ? "Insights on — Camera FoV, Mic pickup domes, Wi-Fi halos & live occupancy"
        : "Insights on — Wi-Fi coverage halos & live topology telemetry");
    } else {
      try { sessionStorage.setItem(WALK_INSIGHTS_OFF_KEY, "1"); } catch (e) { /* ignore */ }
      removeOutcomeOverlay();
      setStatus("Insights off");
    }
    window.__DS_WALK_AUDIO?.sfx?.toggle?.();
    syncOutcomesHud();
  }

  function layerFilterHtml(tab) {
    if (tab !== "network") return "";
    const chips = NET_LAYER_FILTERS.map(f =>
      `<button type="button" class="ds-walk-layer${f.key === "all" ? " active" : ""}" data-layer="${f.key}">${f.label}</button>`
    ).join("");
    return `<div class="ds-walk-layer-filters" id="ds-walk-layer-filters" aria-label="Filter Prev/Next by layer">${chips}</div>`;
  }

  function showWalkOnboardHint() {
    let seen = true;
    try { seen = localStorage.getItem(WALK_ONBOARD_KEY) === "1"; } catch (e) { /* ignore */ }
    if (seen || !state.overlay) return;
    try { localStorage.setItem(WALK_ONBOARD_KEY, "1"); } catch (e) { /* ignore */ }
    const el = document.createElement("div");
    const style = activeWalkStyle();
    el.className = "ds-walk-onboard";
    el.innerHTML = style.features.manualMove
      ? `<strong>${esc(style.label)} controls</strong>
        <p>Drag to look · <kbd>WASD</kbd> move · Tap a <em>connected link</em> or use ‹ Prev / Next › · <kbd>E</kbd> inspect · <kbd>Esc</kbd> back to diagram</p>`
      : `<strong>Presentation walkthrough</strong>
        <p>Select a device, tap a <em>connected link</em>, use ‹ Prev / Next ›, or open <em>Where to?</em> for guided camera paths · <kbd>Esc</kbd> back to diagram</p>`;
    state.overlay.appendChild(el);
    setTimeout(() => el.classList.add("ds-walk-onboard-out"), 4800);
    setTimeout(() => el.remove(), 5600);
  }

  function renderOutcomeReadout() {
    const el = document.getElementById("ds-walk-outcomes");
    if (!el || !state.outcomeStats) return;
    const st = state.outcomeStats, t = state.clock;
    if (st.isRoom === false) {
      el.innerHTML = `<div class="ds-oc-head">3D COVERAGE &amp; TELEMETRY</div>
        <div class="ds-oc-row"><span class="ds-oc-dot" style="background:#02c8ff"></span><strong>${st.deviceCount}</strong> devices · ${(state.graph?.corridors || []).length} live links</div>
        <div class="ds-oc-row"><span class="ds-oc-dot" style="background:#38bdf8"></span>Wi-Fi coverage halos · ${st.aps.length} AP${st.aps.length === 1 ? "" : "s"}</div>`;
      return;
    }
    const occ = Math.round((0.55 + 0.12 * Math.sin(t * 0.4)) * 100);
    const people = Math.max(0, Math.round(st.seats * occ / 100));
    const clients = people + st.deviceCount + 2;
    const covBits = [];
    if (st.camCount) covBits.push(`${st.camCount} camera FoV`);
    if (st.micCount) covBits.push(`${st.micCount} mic dome${st.micCount > 1 ? "s" : ""}`);
    if (st.aps.length) covBits.push(`${st.aps.length} AP halo${st.aps.length > 1 ? "s" : ""}`);
    el.innerHTML = `<div class="ds-oc-head">LIVE INSIGHTS · 3D COVERAGE</div>
      <div class="ds-oc-row"><span class="ds-oc-dot" style="background:#16b35a"></span><strong>${occ}%</strong> occupancy · ${people}/${st.seats} seats</div>
      <div class="ds-oc-row"><span class="ds-oc-dot" style="background:#02c8ff"></span>${covBits.length ? covBits.join(" · ") : `Detect &amp; Locate · ${clients} clients`}</div>
      <div class="ds-oc-row"><span class="ds-oc-dot" style="background:#a855f7"></span>IoT · 23°C · CO₂ 540ppm</div>`;
  }

  function loadPacketPrefs() {
    try {
      const raw = sessionStorage.getItem(WALK_PACKETS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.enabled === "boolean") state.packetsEnabled = p.enabled;
      if (Number.isFinite(p.speedIdx)) {
        state.packetSpeedIdx = Math.max(0, Math.min(PACKET_SPEEDS.length - 1, p.speedIdx | 0));
      }
    } catch (e) { /* ignore */ }
  }

  function savePacketPrefs() {
    try {
      sessionStorage.setItem(WALK_PACKETS_KEY, JSON.stringify({
        enabled: !!state.packetsEnabled,
        speedIdx: state.packetSpeedIdx
      }));
    } catch (e) { /* ignore */ }
  }

  function applyPacketVisibility() {
    state.cables.forEach(g => {
      g.children.forEach(ch => {
        if (ch.userData?.packet) ch.visible = !!state.packetsEnabled;
      });
    });
  }

  function syncPacketsHud() {
    const btn = state.overlay?.querySelector('[data-action="packets"]');
    const spd = state.overlay?.querySelector('[data-action="packet-speed"]');
    const preset = PACKET_SPEEDS[state.packetSpeedIdx] || PACKET_SPEEDS[1];
    const glass = usesGlassHud();
    if (btn) {
      btn.classList.toggle("active", !!state.packetsEnabled);
      btn.textContent = glass
        ? (state.packetsEnabled ? "Packets · on" : "Packets")
        : (state.packetsEnabled ? "Packets: on" : "Packets");
    }
    if (spd) {
      spd.textContent = glass ? `Speed · ${preset.label}` : preset.label;
      spd.disabled = !state.packetsEnabled;
      spd.title = state.packetsEnabled
        ? `Packet speed — ${preset.label} (click to change)`
        : "Turn packets on to change speed";
    }
  }

  function togglePackets() {
    state.packetsEnabled = !state.packetsEnabled;
    applyPacketVisibility();
    savePacketPrefs();
    syncPacketsHud();
    setStatus(state.packetsEnabled
      ? `Link packets on · ${PACKET_SPEEDS[state.packetSpeedIdx]?.label || "Normal"} speed`
      : "Link packets off — cables stay visible");
  }

  function cyclePacketSpeed() {
    if (!state.packetsEnabled) return;
    state.packetSpeedIdx = (state.packetSpeedIdx + 1) % PACKET_SPEEDS.length;
    savePacketPrefs();
    syncPacketsHud();
    setStatus(`Packet speed · ${PACKET_SPEEDS[state.packetSpeedIdx].label}`);
  }

  function hudHtmlGlass(tab, style) {
    const outcomesBtn = `<button type="button" class="ds-walk-btn ds-walk-btn-ghost ds-walk-btn-spaces" data-action="outcomes" title="3D Camera FoV, Mic pickup domes, Wi-Fi halos &amp; occupancy">Insights</button>`;
    const styleBtns = Object.entries(WALK_STYLES).map(([key, cfg]) =>
      `<button type="button" class="ds-walk-style${key === currentWalkStyle() ? " active" : ""}" data-action="walk-style" data-style="${key}" title="${esc(cfg.hint)}">${esc(cfg.label.toUpperCase())}</button>`
    ).join("");
    const avatarBtn = style.features.avatar
      ? `<button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="avatar-open" title="Customize your walk avatar">Avatar</button>`
      : "";
    const questBtn = style.features.quest
      ? `<button type="button" class="ds-walk-btn ds-walk-btn-ghost ds-walk-btn-quest" data-action="cable-quest" title="Cable Quest — wire devices in 3D">Quest</button>`
      : "";
    const todMeta = { day: "☀ Day", sunset: "🌅 Sunset", night: "🌙 Night" }[state.timeOfDay || "day"] || "☀ Day";
    const timeBtn = style.features.voxel
      ? `<button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="time-of-day" title="Cycle Voxel lighting: Day / Sunset / Night (T)">${todMeta}</button>`
      : "";
    const flyBtn = style.features.manualMove
      ? `<button type="button" class="ds-walk-btn ds-walk-btn-ghost${state.creativeFly ? " active" : ""}" data-action="creative-fly" title="Creative Jetpack Fly (double-tap Space)">${state.creativeFly ? "Fly · ON" : "Fly"}</button>`
      : "";
    return `<div class="ds-walk-hud ds-walk-hud-glass">
      <div class="ds-walk-hud-row1">
        <strong class="ds-walk-title">${esc(style.title)}</strong>
        <div class="ds-walk-style-switch" aria-label="Walkthrough mode">${styleBtns}</div>
        <button type="button" class="ds-walk-close" title="Exit walkthrough" aria-label="Close">✕</button>
      </div>
      <p class="ds-walk-context" id="ds-walk-context">${esc(style.hint || "WASD move · drag look · O dollhouse · C cables · Esc exit")}</p>
      <div class="ds-walk-hud-row2">
        <button type="button" class="ds-walk-btn ds-walk-btn-primary" data-action="prev-dev" title="Previous device">‹ Prev</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-primary" data-action="next-dev" title="Next device">Next ›</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="guided-tour" title="Auto-guided walkthrough of this design">Tour</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="dollhouse" title="Bird's-eye isometric orbit view (O)">Dollhouse</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="wayfind-open" title="Where to? — get directions">
          <span class="ds-walk-btn-ico" aria-hidden="true">◎</span> Where to?
        </button>
        ${outcomesBtn}
        ${timeBtn}
        ${flyBtn}
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="cable-routing" title="Switch between tidy chases and overhead X-Ray arcs (C)">Cables · Tidy</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost" data-action="packets" title="Show or hide data packets on links">Packets</button>
        <button type="button" class="ds-walk-btn ds-walk-btn-ghost ds-walk-pkt-speed" data-action="packet-speed" title="Packet speed">Speed · Normal</button>
        ${questBtn}
        ${avatarBtn}
      </div>
      ${layerFilterHtml(tab)}
      <div class="ds-walk-outcomes" id="ds-walk-outcomes" hidden></div>
      <div class="ds-walk-quest" id="ds-walk-quest" hidden>
        <div class="ds-walk-quest-head">
          <strong id="ds-walk-quest-title">Cable Quest</strong>
          <button type="button" class="ds-walk-quest-x" data-action="cable-quest-cancel" title="Cancel quest">✕</button>
        </div>
        <p id="ds-walk-quest-step" class="ds-walk-quest-step"></p>
      </div>
      <div class="ds-walk-wayfind" id="ds-walk-wayfind" hidden></div>
      <div class="ds-walk-links ds-walk-link-chips" id="ds-walk-links" hidden></div>
      <div class="ds-walk-legend" id="ds-walk-legend" hidden></div>
      <div class="ds-walk-focus" id="ds-walk-focus" hidden></div>
      <div class="ds-walk-status" id="ds-walk-status">Loading…</div>
    </div>`;
  }

  function hudHtml(tab) {
    return hudHtmlGlass(tab, activeWalkStyle());
  }

  // The device hotbar lives as a direct child of the overlay (not inside the
  // compact, absolutely-positioned top bar) so it anchors to the bottom-center
  // of the full screen instead of floating over the HUD.
  function hudPanelsHtml() {
    const fab = usesGlassHud() ? "" : `<button type="button" class="ds-wf-fab" data-action="wayfind-open" title="Where to? — get directions">
        <span class="ds-wf-fab-ico">◎</span><span class="ds-wf-fab-txt">Where to?</span>
      </button>`;
    return `${fab}
      <div class="ds-walk-devices" id="ds-walk-devices"></div>`;
  }

  function bindDpad() {
    const style = activeWalkStyle();
    if (!style.features.manualMove || !style.features.dpad) return;
    const map = { fwd: "w", back: "s", left: "a", right: "d" };
    state.overlay?.querySelectorAll("[data-move]").forEach(btn => {
      const key = map[btn.dataset.move];
      if (!key) return;
      const down = e => { e.preventDefault(); cancelMotion(); state.keys[key] = true; };
      const up = () => { state.keys[key] = false; };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointerleave", up);
      btn.addEventListener("pointercancel", up);
    });
  }

  function bindHud() {
    bindDpad();
    if (state._hudClick && state.overlay) {
      state.overlay.removeEventListener("click", state._hudClick);
      state._hudClick = null;
    }
    state.overlay?.querySelector(".ds-walk-close")?.addEventListener("click", () => close());
    state._hudClick = e => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const a = btn.dataset.action;
      if (a === "outcomes") { e.preventDefault(); e.stopPropagation(); toggleOutcomes(); }
      else if (a === "avatar-open") { e.preventDefault(); e.stopPropagation(); openAvatarBuilder(); }
      else if (a === "avatar-close") { e.preventDefault(); e.stopPropagation(); closeAvatarBuilder(true); setStatus("Avatar changes discarded"); }
      else if (a === "avatar-apply") { e.preventDefault(); e.stopPropagation(); applyAvatarDraft(); }
      else if (a === "avatar-reset") {
        e.preventDefault();
        e.stopPropagation();
        const VOX = window.__DS_WALK_VOXEL;
        state.avatarDraft = VOX?.normalizeAvatarConfig?.(VOX?.DEFAULT_AVATAR_CONFIG) || {};
        const panel = document.getElementById("ds-walk-avatar-panel");
        if (panel) {
          panel.innerHTML = avatarBuilderHtml(state.avatarDraft);
          bindAvatarBuilder(panel);
        }
        rebuildAvatar(state.avatarDraft, false);
      }
      else if (a === "packets") { e.preventDefault(); e.stopPropagation(); togglePackets(); }
      else if (a === "packet-speed") { e.preventDefault(); e.stopPropagation(); cyclePacketSpeed(); }
      else if (a === "cable-routing") { e.preventDefault(); e.stopPropagation(); toggleCableRouting(); }
      else if (a === "dollhouse") { e.preventDefault(); e.stopPropagation(); toggleDollhouse(); }
      else if (a === "guided-tour") { e.preventDefault(); e.stopPropagation(); startGuidedTour(); }
      else if (a === "tour-pause") {
        e.preventDefault(); e.stopPropagation();
        if (state.tour) { state.tour.paused = !state.tour.paused; renderTourBanner(); }
      }
      else if (a === "tour-next") {
        e.preventDefault(); e.stopPropagation();
        if (state.tour) goToTourStop(state.tour.idx + 1);
      }
      else if (a === "tour-stop") { e.preventDefault(); e.stopPropagation(); stopGuidedTour(); }
      else if (a === "links-expand") {
        e.preventDefault();
        e.stopPropagation();
        state.linksExpanded = true;
        buildConnectedNav(state.chambers[state.navIndex], true);
      }
      else if (a === "walk-style") {
        e.preventDefault();
        e.stopPropagation();
        const key = btn.dataset.style;
        if (!WALK_STYLES[key] || key === currentWalkStyle()) return;
        const studio = state.studio;
        setWalkStyle(key);
        close(true);
        open(studio);
      }
      else if (a === "time-of-day") { e.preventDefault(); e.stopPropagation(); cycleTimeOfDay(); }
      else if (a === "creative-fly") { e.preventDefault(); e.stopPropagation(); toggleCreativeFly(); }
      else if (a === "wayfind-open") openWayfindMenu();
      else if (a === "wayfind-close") closeWayfindMenu();
      else if (a === "wayfind-stop") { clearWayfinding(); setStatus("Wayfinding stopped"); }
      else if (a === "prev-dev") cycleDevice(-1);
      else if (a === "next-dev") cycleDevice(1);
      else if (a === "inspect") interactNearby();
      else if (a === "cable-quest") {
        e.preventDefault();
        e.stopPropagation();
        if (!activeWalkStyle().features.quest) return;
        window.__DS_WALK_QUEST?.start?.(state.studio);
      }
      else if (a === "cable-quest-cancel") {
        e.preventDefault();
        e.stopPropagation();
        window.__DS_WALK_QUEST?.end?.(false);
      }
      else if (a === "fp-close") {
        if (state.avatarPanelOpen) {
          e.preventDefault();
          e.stopPropagation();
          closeAvatarBuilder(true);
          setStatus("Avatar changes discarded");
          return;
        }
        window.__DS_FIELD_PANEL?.close?.();
      }
      else if (a === "fp-fly") {
        const id = document.getElementById("ds-field-panel")?.dataset?.chamberId;
        const ch = state.chambers.find(c => c.id === id);
        if (ch) teleportToChamber(ch, false);
      }
    };
    state.overlay?.addEventListener("click", state._hudClick);
    state.overlay?.querySelectorAll("[data-layer]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.layerFilter = btn.dataset.layer || "all";
        state.overlay.querySelectorAll("[data-layer]").forEach(b =>
          b.classList.toggle("active", b === btn));
        const label = NET_LAYER_FILTERS.find(f => f.key === state.layerFilter)?.label || "All";
        setStatus(`Layer ${label} — ‹ Prev / Next › walks this layer only`);
      });
    });
  }

  function setStatus(msg) {
    const el = document.getElementById("ds-walk-status");
    if (el) { el.textContent = msg; el.classList.remove("ds-walk-error"); }
  }

  function chamberWorldPos(ch) {
    return ch.pos;
  }

  function pickDeviceAt(clientX, clientY, canvas) {
    if (!state.raycaster || !state.camera) return null;
    const rect = canvas.getBoundingClientRect();
    const ndc = new state.THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    state.raycaster.setFromCamera(ndc, state.camera);
    const hits = state.raycaster.intersectObjects(state.devicePods, true);
    for (const hit of hits) {
      let o = hit.object;
      while (o && !o.userData?.chamber) o = o.parent;
      if (o?.userData?.chamber) return o.userData.chamber;
    }
    return null;
  }

  function bindInput(canvas) {
    const onKey = e => {
      const style = activeWalkStyle();
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (style.features.manualMove || !MOVE_KEYS.has(e.key)) state.keys[k] = e.type === "keydown";
      if (e.type === "keydown") {
        if (MOVE_KEYS.has(e.key)) {
          if (!style.features.manualMove) return;
          if (state.dollhouse) toggleDollhouse(false);
          if (state.tour?.active) stopGuidedTour();
          cancelMotion();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (state.avatarPanelOpen) {
            closeAvatarBuilder(true);
            setStatus("Avatar changes discarded");
            return;
          }
          if (state.tour?.active) {
            stopGuidedTour();
            setStatus("Guided tour stopped");
            return;
          }
          if (window.__DS_WALK_QUEST?.isActive?.()) {
            window.__DS_WALK_QUEST.end(false);
            return;
          }
          const panel = document.getElementById("ds-field-panel");
          if (panel && !panel.hidden) {
            window.__DS_FIELD_PANEL?.close?.();
            return;
          }
          if (state.dollhouse) {
            toggleDollhouse(false);
            return;
          }
          close();
          return;
        }
        if (e.key === "[" || e.key === "{") { e.preventDefault(); cycleDevice(-1); return; }
        if (e.key === "]" || e.key === "}") { e.preventDefault(); cycleDevice(1); return; }
        if (e.key === "Tab") { e.preventDefault(); cycleDevice(e.shiftKey ? -1 : 1); return; }
        if (e.key === "e" || e.key === "E") { e.preventDefault(); interactNearby(); return; }
        if (e.key === "o" || e.key === "O") { e.preventDefault(); toggleDollhouse(); return; }
        if (e.key === "c" || e.key === "C") { e.preventDefault(); toggleCableRouting(); return; }
        if ((e.key === "t" || e.key === "T") && style.features.voxel) { e.preventDefault(); cycleTimeOfDay(); return; }
        if (style.features.manualMove && e.code === "Space" && !state.fly && !state.dollhouse) {
          e.preventDefault();
          if (!e.repeat) {
            const now = performance.now();
            if (now - (state.lastSpaceTs || 0) < 340) {
              state.lastSpaceTs = 0;
              toggleCreativeFly();
              return;
            }
            state.lastSpaceTs = now;
          }
          if (!state.creativeFly && state.onGround) {
            state.vel.y = 10.5;
            state.onGround = false;
          }
          return;
        }
        if (style.features.avatar && (e.key === "v" || e.key === "V")) { e.preventDefault(); toggleCameraMode(); return; }
      }
    };
    const onLook = (dx, dy) => {
      if (state.dollhouse) {
        state.orbit.yaw -= dx * 0.005;
        state.orbit.pitch = Math.max(0.22, Math.min(1.38, state.orbit.pitch + dy * 0.004));
        return;
      }
      state.yaw += dx * 0.003;
      state.pitch = Math.max(-0.55, Math.min(0.55, state.pitch - dy * 0.003));
    };
    let downPos = null;
    const onDown = e => {
      const style = activeWalkStyle();
      if (e.button !== 0 && e.button !== 2) return;
      const mm = e.target.closest("#ds-walk-minimap");
      if (mm) {
        const r = mm.getBoundingClientRect();
        const scaleX = mm.width / r.width;
        const scaleY = mm.height / r.height;
        minimapTeleport((e.clientX - r.left) * scaleX, (e.clientY - r.top) * scaleY, mm.width, mm.height);
        return;
      }
      if (!canvas.contains(e.target) && e.target !== canvas) return;
      window.__DS_WALK_AUDIO?.start?.();
      state.lookDrag = !!style.features.manualMove;
      downPos = { x: e.clientX, y: e.clientY };
      state.lookLast = { x: e.clientX, y: e.clientY };
    };
    const onMove = e => {
      if (state.pointerLocked) {
        onLook(e.movementX, e.movementY);
        return;
      }
      if (!state.lookDrag) return;
      onLook(e.clientX - state.lookLast.x, e.clientY - state.lookLast.y);
      state.lookLast = { x: e.clientX, y: e.clientY };
    };
    const onUp = e => {
      if (e.button === 0 && downPos) {
        const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        if (moved < 6) {
          if (window.__DS_WALK_QUEST?.isActive?.()) {
            const port = window.__DS_WALK_QUEST.pickAt?.(e.clientX, e.clientY, canvas);
            if (port && window.__DS_WALK_QUEST.handlePick?.(port)) return;
          }
          const ch = pickDeviceAt(e.clientX, e.clientY, canvas) || state.reticleChamber;
          if (ch && !window.__DS_WALK_QUEST?.isActive?.()) openFieldPanel(ch);
          else if (state.overlay?.classList.contains("ds-field-panel-open"))
            window.__DS_FIELD_PANEL?.close?.();
        }
      }
      state.lookDrag = false;
      downPos = null;
    };
    const onDbl = () => { if (activeWalkStyle().features.pointerLock) safePointerLock(canvas); };
    const onWheel = e => {
      if (!activeWalkStyle().features.manualMove) return;
      if (!canvas.matches(":hover")) return;
      e.preventDefault();
      if (state.dollhouse) {
        const scale = e.deltaY > 0 ? 1.08 : 0.92;
        state.orbit.dist = Math.max(8, Math.min(65, state.orbit.dist * scale));
        return;
      }
      const boost = e.deltaY < 0 ? 1.12 : 0.9;
      state.vel.x *= boost;
      state.vel.z *= boost;
    };
    const onLock = () => {
      state.pointerLocked = document.pointerLockElement === canvas;
      state.overlay?.classList.toggle("ds-walk-locked", state.pointerLocked);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    canvas.addEventListener("mousedown", onDown);
    canvas.addEventListener("dblclick", onDbl);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("pointerlockchange", onLock);
    state._inputCleanup = () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      canvas.removeEventListener("mousedown", onDown);
      canvas.removeEventListener("dblclick", onDbl);
      canvas.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerlockchange", onLock);
      document.exitPointerLock?.();
    };
  }

  function showWalkError(msg) {
    const status = document.getElementById("ds-walk-status");
    if (status) { status.textContent = msg; status.classList.add("ds-walk-error"); }
  }

  function disposeScene() {
    stopGuidedTour();
    state.dollhouse = false;
    state.focusedChamberId = null;
    state.voxelClouds = null;
    clearWayfinding();
    removeOutcomeOverlay();
    state.outcomes = false;
    state.outcomeStats = null;
    syncOutcomesHud();
    state._qualityDropped = false;
    state._fpsAcc = 0; state._fpsN = 0; state._miniT = 0; state._outcomeT = 0;
    if (state.envRT) { state.envRT.dispose?.(); state.envRT = null; }
    if (state.scene) state.scene.environment = null;
    if (state.viewmodel && state.camera) state.camera.remove(state.viewmodel);
    if (state.avatar && state.scene) state.scene.remove(state.avatar);
    state.viewmodel = null;
    state.avatar = null;
    state.disposables.forEach(d => d.dispose?.());
    state.disposables = [];
    state.texCache.clear();
    state.devicePods = [];
    state.cables = [];
    state.colliders = [];
    state.bounds = null;
    state.fly = null;
    state.vel = { x: 0, y: 0, z: 0 };
    state.lastFrame = 0;
    state.dustParticles = null;
    if (state.scene) {
      state.scene.traverse(obj => {
        obj.geometry?.dispose?.();
        const m = obj.material;
        if (Array.isArray(m)) m.forEach(x => x?.dispose?.());
        else m?.dispose?.();
      });
    }
    state.renderer?.dispose?.();
    state.renderer = null;
    state.scene = null;
    state.camera = null;
    state.topology = null;
    state.graph = null;
    window.__DS_WALK_QUEST?.end?.(false);
  }

  async function open(studio) {
    if (!studio || (studio.tab !== "room" && studio.tab !== "network")) {
      studio?.toast?.("Open Network or Room tab first");
      return;
    }
    const graph = buildGraph(studio);
    if (!graph?.chambers.length) {
      studio.toast?.(studio.tab === "room" ? "Add a room template with devices first" : "Add network devices first");
      return;
    }

    if (state.mode) close(true);
    state.studio = studio;
    state.mode = "walk";
    state.walkStyle = savedWalkStyle();
    const style = activeWalkStyle();

    let overlay = document.getElementById("ds-walk-overlay");
    const wrap = document.getElementById("ds-canvas-wrap");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "ds-walk-overlay";
      wrap?.appendChild(overlay);
    } else if (wrap) wrap.appendChild(overlay);

    state.overlay = overlay;
    overlay.hidden = false;
    overlay.removeAttribute("hidden");
    overlay.setAttribute("aria-hidden", "false");
    overlay.className = `ds-walk-overlay ${style.className}`;
    overlay.innerHTML = `${hudHtml(studio.tab)}
      <div class="ds-walk-stage">
        <div class="ds-walk-vignette" aria-hidden="true"></div>
        <div class="ds-walk-letterbox ds-walk-letterbox-top" aria-hidden="true"></div>
        <div class="ds-walk-letterbox ds-walk-letterbox-bottom" aria-hidden="true"></div>
        <div class="ds-walk-panel-backdrop" id="ds-walk-panel-backdrop" hidden data-action="fp-close" title="Click to keep walking" aria-label="Close panel"></div>
        <div class="ds-walk-crosshair ds-walk-crosshair-plus" aria-hidden="true"></div>
        <div class="ds-walk-prompt" id="ds-walk-prompt" hidden>Press E to inspect</div>
        <div class="ds-walk-compass" id="ds-walk-compass" aria-hidden="true"><span>N</span></div>
        <canvas id="ds-walk-minimap" class="ds-walk-minimap" title="Click a device to jump there"></canvas>
        <div class="ds-walk-dpad" id="ds-walk-dpad" aria-label="Move">
          <button type="button" class="ds-walk-dpad-btn" data-move="fwd" aria-label="Forward">▲</button>
          <button type="button" class="ds-walk-dpad-btn ds-walk-dpad-mid" data-move="left" aria-label="Left">◀</button>
          <button type="button" class="ds-walk-dpad-btn ds-walk-dpad-mid" data-move="right" aria-label="Right">▶</button>
          <button type="button" class="ds-walk-dpad-btn" data-move="back" aria-label="Back">▼</button>
        </div>
        <div class="ds-walk-canvas-wrap">
          <canvas id="ds-walk-canvas"></canvas>
        </div>
        <div class="ds-walk-tour-banner" id="ds-walk-tour-banner" hidden aria-live="polite"></div>
        <aside class="ds-field-panel" id="ds-field-panel" hidden aria-label="Device inspect"></aside>
      </div>
      ${hudPanelsHtml()}`;
    bindHud();
    loadPacketPrefs();
    applyPacketVisibility();
    syncOutcomesHud();
    syncPacketsHud();
    syncCableRoutingHud();
    syncDollhouseHud();
    syncTourHud();

    const canvas = overlay.querySelector("#ds-walk-canvas");
    bindInput(canvas);
    setStatus("Loading walkthrough…");
    await waitForCanvasSize(canvas);

    try {
      state.overlay?.classList.add("ds-walk-loading");
      await initCorridor(studio, canvas, graph);
      initFieldSystems(graph);
      bindRenderLifecycle();
      resumeRenderLoop();
      state.overlay?.classList.remove("ds-walk-loading");
      state.overlay?.classList.remove("ds-walk-fade-out");
      state.overlay?.classList.add("ds-walk-fade-in");
      requestAnimationFrame(() => state.overlay?.classList.remove("ds-walk-fade-in"));
      studio.roomView = "walk";
      window.__DS_PREMIUM?.renderCanvasViewToggle?.(studio);
      setStatus("Pick a device below or tap a connected link to walk your diagram");
    } catch (err) {
      console.error("[DS Walk]", err);
      showWalkError(err?.message === "three-load" ? "3D library failed to load — hard-refresh" : `Walkthrough failed: ${err.message}`);
      studio.toast?.("Walkthrough failed — see overlay message");
    }

    state._resize = () => resizeRenderer();
    window.addEventListener("resize", state._resize);
  }

  async function rebuild(studio) {
    if (!state.mode || !studio) return;
    if (studio.tab !== "room" && studio.tab !== "network") return;
    const graph = buildGraph(studio);
    if (!graph?.chambers.length) {
      setStatus(studio.tab === "room" ? "No room devices to walk" : "No network devices to walk");
      return;
    }
    const canvas = state.overlay?.querySelector("#ds-walk-canvas");
    if (!canvas) return;
    window.__DS_FIELD_PANEL?.close?.();
    pauseRenderLoop();
    disposeScene();
    state.studio = studio;
    state.mode = "walk";
    try {
      await initCorridor(studio, canvas, graph);
      applyPacketVisibility();
      state.chamberWorldPos = chamberWorldPos;
      window.__DS_FIELD_PANEL?.bindWalk?.(state);
      syncOutcomesHud();
      syncPacketsHud();
      setStatus(`Switched to ${graph.kind} layout`);
      syncRenderLoop();
    } catch (err) {
      console.error("[DS Walk rebuild]", err);
      showWalkError(`Rebuild failed: ${err.message}`);
    }
  }

  function close(silent) {
    unbindRenderLifecycle();
    pauseRenderLoop();
    state._inputCleanup?.();
    if (state._resize) window.removeEventListener("resize", state._resize);
    disposeScene();
    state.fly = null;
    state.creativeFly = false;
    state.keys = {};
    state.pointerLocked = false;
    if (state.overlay) {
      state.overlay.hidden = true;
      state.overlay.setAttribute("aria-hidden", "true");
      state.overlay.innerHTML = "";
    }
    state.mode = null;
    if (state.studio && !silent) {
      state.studio.roomView = "diagram";
      window.__DS_PREMIUM?.renderRoomViewToggle?.(state.studio);
      state.studio.scheduleFitView?.();
    }
    window.__DS_FIELD_PANEL?.close?.();
    window.__DS_WALK_QUEST?.end?.(false);
    closeAvatarBuilder(false);
    window.__DS_WALK_AUDIO?.stop?.();
    if (!silent) state.studio = null;
  }

  function debugStats() {
    return {
      mode: state.mode,
      graphKind: state.graph?.kind,
      pos: { x: state.pos.x, z: state.pos.z },
      pods: state.devicePods.length,
      cables: state.cables.length,
      hasRenderer: !!state.renderer,
      photos: state.devicePods.filter(p => p.userData?.chamber?.photoUrl).length,
      outcomes: !!state.outcomes,
      outcomeObjects: state.outcomeGroup?.children?.length || 0,
      environmentTags: { ...(state.environmentTags || {}) },
      semanticFrame: state.graph?.semanticFrame || null,
      chambers: (state.chambers || []).map(ch => ({
        id: ch.id, label: ch.label, zone: ch.zone,
        x: ch.pos?.x, y: ch.pos?.y, z: ch.pos?.z,
        kind: ch.semantic?.kind, why: ch.semantic?.why
      }))
    };
  }

  window.__DS_WALK_QUEST?.register?.({
    getState: () => state,
    THREE: () => state.THREE,
    makeCableRun,
    podLift,
    MEDIA_COLORS,
    setStatus,
    teleportToChamber,
    applyPacketVisibility,
    buildConnectedNav
  });

  window.__DS_WALK = {
    open, close, rebuild, toggle: s => state.mode ? close(true) : open(s),
    isOpen: () => !!state.mode, debugStats, hasRoute: () => !!state.route,
    flyToChamberById
  };
})();
