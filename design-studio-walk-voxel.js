/**
 * Design Studio Walk — 3D floor built only from diagram node + link positions
 */
(function () {
  "use strict";

  const WOOL = {
    cat6: 0xc2a060, cat6a: 0xd4b878, hdmi: 0x3eb489, usb: 0x44bb88,
    "fiber-sm": 0x5ca8e8, "fiber-mm": 0x6eb8ff, speaker: 0xb888e8, control: 0xd8a0ff,
    default: 0x9aa0a8
  };

  const ZONE_PAD = {
    rack: 0x4ab8d8, ceiling: 0x9b7bd4, display: 0x5a9e3a, table: 0xc8a060,
    wall: 0x7a8a9a, default: 0x6a8a72
  };

  function makePixelTexture(THREE, drawFn, size = 16) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    drawFn(canvas.getContext("2d"), size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function grassTop(THREE, repeatX = 16, repeatZ = 16) {
    const tex = makePixelTexture(THREE, (ctx, s) => {
      ctx.fillStyle = "#529438";
      ctx.fillRect(0, 0, s, s);
      // Deterministic crisp 1m voxel grass tile (no stretched blur)
      const tones = ["#488530", "#5ca140", "#65ab46", "#447c2c", "#569b3a"];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const h = ((x * 73 + y * 151 + x * y * 13) >>> 0) % 19;
          if (h < tones.length) {
            ctx.fillStyle = tones[h];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Subtle 1px block seam so 1m voxel tiles read clearly
      ctx.fillStyle = "rgba(18, 42, 12, 0.14)";
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
    }, 16);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(4, Math.round(repeatX)), Math.max(4, Math.round(repeatZ)));
    return tex;
  }

  function stoneTileTop(THREE, repeatX = 16, repeatZ = 16) {
    const tex = makePixelTexture(THREE, (ctx, s) => {
      ctx.fillStyle = "#18283c";
      ctx.fillRect(0, 0, s, s);
      const tones = ["#1e324a", "#142234", "#223952", "#1a2d44"];
      for (let y = 1; y < s - 1; y++) {
        for (let x = 1; x < s - 1; x++) {
          const h = ((x * 97 + y * 131 + (x ^ y) * 17) >>> 0) % 13;
          if (h < tones.length) {
            ctx.fillStyle = tones[h];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Raised-floor voxel bevel & subtle cyan micro-joint
      ctx.fillStyle = "rgba(2, 200, 255, 0.16)";
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
      ctx.fillStyle = "rgba(4, 10, 20, 0.35)";
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(s - 1, 0, 1, s);
    }, 16);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(4, Math.round(repeatX)), Math.max(4, Math.round(repeatZ)));
    return tex;
  }

  function blockMat(THREE, tex, color) {
    return new THREE.MeshLambertMaterial({ map: tex || null, color: color ?? 0xffffff });
  }

  function woolMat(THREE, media) {
    return blockMat(THREE, null, WOOL[media] || WOOL.default);
  }

  /** Flat painted strip along one diagram link (exact from → to). */
  function addLinkPath(THREE, scene, ax, az, bx, bz, mat, width = 1.5) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 0.1;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.06, width),
      mat
    );
    mesh.position.set((ax + bx) / 2, 0.04, (az + bz) / 2);
    mesh.rotation.y = Math.atan2(dx, dz);
    scene.add(mesh);
    return mesh;
  }

  /**
   * Floor + stepped voxel curb + device pads — positions come from diagram layout only.
   * Uses tiled 1m voxel textures (grass for Room Lab, raised-floor stone for Network Lab).
   */
  function addDiagramWorld(THREE, scene, bounds, graph, disposables) {
    const pad = 7;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 18);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 18);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const isNetwork = graph?.kind === "network";

    const floorTex = isNetwork
      ? stoneTileTop(THREE, w / 1.4, d / 1.4)
      : grassTop(THREE, w / 1.5, d / 1.5);
    disposables.push(floorTex);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.5, d),
      blockMat(THREE, floorTex)
    );
    floor.position.set(cx, -0.25, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle stepped perimeter curb so the voxel platform feels crafted
    const curbColor = isNetwork ? 0x0e1c2e : 0x3b6e28;
    const curbMat = blockMat(THREE, null, curbColor);
    const curbTrimMat = new THREE.MeshBasicMaterial({
      color: isNetwork ? 0x02c8ff : 0x76c052,
      transparent: true,
      opacity: isNetwork ? 0.35 : 0.25
    });
    const edgeStrips = [
      [w + 0.4, 0.14, 0.35, cx, 0.02, cz - d / 2 - 0.15],
      [w + 0.4, 0.14, 0.35, cx, 0.02, cz + d / 2 + 0.15],
      [0.35, 0.14, d + 0.4, cx - w / 2 - 0.15, 0.02, cz],
      [0.35, 0.14, d + 0.4, cx + w / 2 + 0.15, 0.02, cz]
    ];
    edgeStrips.forEach(([sx, sy, sz, ex, ey, ez]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), curbMat);
      m.position.set(ex, ey, ez);
      m.receiveShadow = true;
      scene.add(m);
    });
    const trim = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.1, d + 0.1),
      curbTrimMat
    );
    trim.rotation.x = -Math.PI / 2;
    trim.position.set(cx, -0.52, cz);
    scene.add(trim);

    // Stepped voxel device pads — clean dark inner recess + accent rim
    const innerPadMat = blockMat(THREE, null, isNetwork ? 0x0b1626 : 0x243428);
    (graph?.chambers || []).forEach(ch => {
      const px = ch.pos.x, pz = ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      const accent = ZONE_PAD[ch.zone] || ZONE_PAD.default;
      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.62, 1.72, 0.09, 28),
        blockMat(THREE, null, accent)
      );
      baseMesh.position.set(px, 0.045, pz);
      baseMesh.receiveShadow = true;
      scene.add(baseMesh);

      const innerMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.36, 1.4, 0.11, 28),
        innerPadMat
      );
      innerMesh.position.set(px, 0.055, pz);
      innerMesh.receiveShadow = true;
      scene.add(innerMesh);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.56, 0.045, 8, 32),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.72 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.11, pz);
      scene.add(rim);
    });
  }

  function addVoxelClouds(THREE, scene, bounds, isNetwork = false) {
    const group = new THREE.Group();
    group.userData.voxelClouds = true;
    const cx = bounds ? (bounds.minX + bounds.maxX) / 2 : 0;
    const cz = bounds ? (bounds.minZ + bounds.maxZ) / 2 : 0;
    const span = bounds ? Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ, 40) : 52;
    const mat = new THREE.MeshLambertMaterial({
      color: isNetwork ? 0x7cb8e8 : 0xffffff,
      transparent: true,
      opacity: isNetwork ? 0.28 : 0.86
    });
    const shapes = [
      [[0, 0, 6, 3], [2, 1.5, 4, 2.5]],
      [[0, 0, 8, 3.5], [-2.5, -1, 4.5, 2.5], [2, 1.2, 3.5, 2]],
      [[0, 0, 5, 2.8], [1.8, -0.8, 3.8, 2.2]],
      [[0, 0, 7, 3.2], [-2, 1.1, 4, 2.4]]
    ];
    for (let i = 0; i < 10; i++) {
      const cloud = new THREE.Group();
      const blocks = shapes[i % shapes.length];
      blocks.forEach(([bx, bz, bw, bd]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.9, bd), mat);
        m.position.set(bx, 0, bz);
        cloud.add(m);
      });
      const ang = (i / 10) * Math.PI * 2 + 0.35;
      const dist = span * (0.35 + (i % 3) * 0.26);
      cloud.position.set(
        cx + Math.cos(ang) * dist,
        29 + (i % 4) * 2.5,
        cz + Math.sin(ang) * dist
      );
      cloud.userData = { speed: 0.35 + (i % 3) * 0.18, minX: cx - span * 0.95, maxX: cx + span * 0.95 };
      group.add(cloud);
    }
    scene.add(group);
    return group;
  }

  function setBlockSky(THREE, scene, isNetwork = false) {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    if (isNetwork) {
      g.addColorStop(0, "#09182e");
      g.addColorStop(0.55, "#153254");
      g.addColorStop(1, "#254e78");
    } else {
      g.addColorStop(0, "#3b8be8");
      g.addColorStop(0.52, "#7ec0fa");
      g.addColorStop(1, "#cbe7ff");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    scene.fog = new THREE.Fog(isNetwork ? 0x18375a : 0xb2d8f8, 52, 130);
    return tex;
  }

  const DEFAULT_AVATAR_CONFIG = Object.freeze({
    skin: "#d8aa78",
    hair: "#43301f",
    hairStyle: "cap",
    shirt: "#1289b0",
    pants: "#2d3748",
    shoes: "#191f2b",
    face: "friendly",
    lanyardColor: "#161b24",
    eyeColor: "#2b3a4a",
    glasses: false,
    glassesColor: "#1a202c",
    headAccessory: "none",
    height: 1
  });

  /** Outfit themes only — presets never include skin (applied separately in walk.js). */
  const AVATAR_PRESETS = Object.freeze([
    { id: "classic", label: "Classic", config: { hair: "#43301f", hairStyle: "cap", shirt: "#1289b0", pants: "#2d3748", shoes: "#191f2b", face: "friendly", lanyardColor: "#161b24", eyeColor: "#2b3a4a", glasses: false, headAccessory: "none", height: 1 } },
    { id: "ocean", label: "Ocean", config: { hair: "#1a1208", hairStyle: "cap", shirt: "#049fd9", pants: "#1e293b", shoes: "#0f172a", face: "friendly", lanyardColor: "#0b3044", eyeColor: "#1e3a5f", glasses: false, headAccessory: "headset", height: 1 } },
    { id: "business", label: "Business", config: { hair: "#2c1810", hairStyle: "short", shirt: "#1e293b", pants: "#0f172a", shoes: "#020617", face: "neutral", lanyardColor: "#111827", eyeColor: "#334155", glasses: true, glassesColor: "#0f172a", headAccessory: "none", height: 1.02 } },
    { id: "night", label: "Night Ops", config: { hair: "#0a0a0a", hairStyle: "cap", shirt: "#14532d", pants: "#111827", shoes: "#000000", face: "friendly", lanyardColor: "#0a0f0a", eyeColor: "#4ade80", glasses: false, headAccessory: "hardhat", height: 0.98 } }
  ]);

  function hexColor(v, fallback) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    const s = String(v || "").trim().replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(s)) return fallback;
    return parseInt(s, 16);
  }

  function hexInput(v, fallback = "#000000") {
    const n = hexColor(v, null);
    if (n == null) return fallback;
    return "#" + n.toString(16).padStart(6, "0");
  }

  function normalizeAvatarConfig(input) {
    const base = { ...DEFAULT_AVATAR_CONFIG };
    if (input && typeof input === "object") {
      if (input.skin) base.skin = hexInput(input.skin, base.skin);
      if (input.hair) base.hair = hexInput(input.hair, base.hair);
      if (input.shirt) base.shirt = hexInput(input.shirt, base.shirt);
      if (input.pants) base.pants = hexInput(input.pants, base.pants);
      if (input.shoes) base.shoes = hexInput(input.shoes, base.shoes);
      if (input.lanyardColor) base.lanyardColor = hexInput(input.lanyardColor, base.lanyardColor);
      if (input.eyeColor) base.eyeColor = hexInput(input.eyeColor, base.eyeColor);
      if (input.glassesColor) base.glassesColor = hexInput(input.glassesColor, base.glassesColor);
      if (["cap", "short", "bald"].includes(input.hairStyle)) base.hairStyle = input.hairStyle;
      if (["friendly", "smile", "neutral"].includes(input.face)) base.face = input.face;
      if (["none", "headset", "hardhat"].includes(input.headAccessory)) base.headAccessory = input.headAccessory;
      if (typeof input.glasses === "boolean") base.glasses = input.glasses;
      if (input.height != null) {
        const h = Number(input.height);
        if (Number.isFinite(h)) base.height = Math.min(1.08, Math.max(0.92, h));
      }
    }
    return base;
  }

  function randomizeOutfit(baseConfig) {
    const skin = (baseConfig && baseConfig.skin) || DEFAULT_AVATAR_CONFIG.skin;
    const pick = arr => arr[(Math.random() * arr.length) | 0];
    const randHex = () => "#" + ((Math.random() * 0xffffff) | 0).toString(16).padStart(6, "0");
    return normalizeAvatarConfig({
      skin,
      hair: randHex(),
      shirt: randHex(),
      pants: randHex(),
      shoes: randHex(),
      lanyardColor: randHex(),
      eyeColor: randHex(),
      glassesColor: randHex(),
      hairStyle: pick(["cap", "short", "bald"]),
      face: pick(["friendly", "smile", "neutral"]),
      glasses: Math.random() > 0.55,
      headAccessory: pick(["none", "none", "headset", "hardhat"]),
      height: 0.92 + Math.random() * 0.16
    });
  }

  /** Front-facing head texture: simple voxel face variants. */
  function avatarFaceTex(THREE, faceId = "friendly", skinHex = "#d8aa78", eyeHex = "#2b3a4a") {
    const eye = hexInput(eyeHex, "#2b3a4a");
    return makePixelTexture(THREE, (ctx, s) => {
      ctx.fillStyle = hexInput(skinHex, "#d8aa78");
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#c79566";
      ctx.fillRect(0, 0, s, 3);
      if (faceId === "neutral") {
        ctx.fillStyle = eye;
        ctx.fillRect(5, 7, 2, 2);
        ctx.fillRect(9, 7, 2, 2);
        ctx.fillStyle = "#6a4f38";
        ctx.fillRect(6, 11, 4, 1);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(4, 7, 3, 2);
      ctx.fillRect(9, 7, 3, 2);
      ctx.fillStyle = eye;
      ctx.fillRect(5, 7, 2, 2);
      ctx.fillRect(10, 7, 2, 2);
      ctx.fillStyle = "#6a4f38";
      ctx.fillRect(4, 5, 3, 1);
      ctx.fillRect(9, 5, 3, 1);
      ctx.fillStyle = faceId === "smile" ? "#8b4513" : "#a06a4e";
      if (faceId === "smile") {
        ctx.fillRect(5, 11, 6, 1);
        ctx.fillRect(4, 10, 1, 1);
        ctx.fillRect(11, 10, 1, 1);
      } else {
        ctx.fillRect(6, 11, 4, 1);
      }
    }, 16);
  }

  function part(THREE, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  function pivotGroup(THREE, x, y, z) {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    return p;
  }

  /**
   * Polished voxel field engineer — head with a face, hair, collared shirt
   * off shoulder/hip pivots so walk.js can drive a natural walk cycle. Group origin
   * sits at the feet; eyes land near EYE_HEIGHT (1.62) for a clean 1st/3rd swap.
   */
  function addHair(THREE, head, hairMat, style) {
    if (style === "bald") return;
    head.add(part(THREE, 0.8, 0.26, 0.82, hairMat, 0, 0.3, 0));
    if (style === "short") return;
    head.add(part(THREE, 0.8, 0.46, 0.16, hairMat, 0, 0.02, -0.33));
    head.add(part(THREE, 0.18, 0.16, 0.1, hairMat, -0.28, 0.18, 0.3));
    head.add(part(THREE, 0.18, 0.16, 0.1, hairMat, 0.28, 0.18, 0.3));
  }

  function addGlasses(THREE, head, frameMat) {
    const lensMat = blockMat(THREE, null, 0x9ecae8);
    const y = -0.04;
    const z = 0.39;
    head.add(part(THREE, 0.18, 0.14, 0.04, frameMat, -0.2, y, z));
    head.add(part(THREE, 0.12, 0.1, 0.02, lensMat, -0.2, y, z + 0.015));
    head.add(part(THREE, 0.18, 0.14, 0.04, frameMat, 0.2, y, z));
    head.add(part(THREE, 0.12, 0.1, 0.02, lensMat, 0.2, y, z + 0.015));
    head.add(part(THREE, 0.08, 0.03, 0.03, frameMat, 0, y + 0.02, z));
    head.add(part(THREE, 0.24, 0.04, 0.05, frameMat, -0.36, y + 0.02, 0.1));
    head.add(part(THREE, 0.24, 0.04, 0.05, frameMat, 0.36, y + 0.02, 0.1));
  }

  function addHeadAccessory(THREE, head, acc, mats) {
    if (acc === "headset") {
      head.add(part(THREE, 0.82, 0.08, 0.12, mats.strap, 0, 0.34, -0.28));
      head.add(part(THREE, 0.12, 0.22, 0.14, mats.strap, -0.38, 0.02, 0.08));
      head.add(part(THREE, 0.12, 0.22, 0.14, mats.strap, 0.38, 0.02, 0.08));
      head.add(part(THREE, 0.08, 0.08, 0.06, mats.badge, -0.38, -0.06, 0.1));
      head.add(part(THREE, 0.08, 0.08, 0.06, mats.badge, 0.38, -0.06, 0.1));
      return;
    }
    if (acc === "hardhat") {
      head.add(part(THREE, 0.92, 0.18, 0.92, mats.hat, 0, 0.42, 0));
      head.add(part(THREE, 0.98, 0.06, 0.98, mats.hatBrim, 0, 0.34, 0));
    }
  }

  function makeAvatar(THREE, config) {
    const cfg = normalizeAvatarConfig(config);
    const g = new THREE.Group();
    g.userData.kind = "avatar";
    g.userData.avatarConfig = cfg;

    const skin = blockMat(THREE, null, hexColor(cfg.skin, 0xd8aa78));
    const shirtCol = hexColor(cfg.shirt, 0x1289b0);
    const shirt = blockMat(THREE, null, shirtCol);
    const shirtDark = blockMat(THREE, null, ((shirtCol >> 1) & 0x7f7f7f));
    const pants = blockMat(THREE, null, hexColor(cfg.pants, 0x2d3748));
    const shoe = blockMat(THREE, null, hexColor(cfg.shoes, 0x191f2b));
    const hair = blockMat(THREE, null, hexColor(cfg.hair, 0x43301f));
    const strap = blockMat(THREE, null, hexColor(cfg.lanyardColor, 0x161b24));
    const glassesMat = blockMat(THREE, null, hexColor(cfg.glassesColor, 0x1a202c));
    const faceTex = avatarFaceTex(THREE, cfg.face, cfg.skin, cfg.eyeColor);
    const faceMat = blockMat(THREE, faceTex);

    // Head: face texture on the front (+Z) face only.
    const headMats = [skin, skin, skin, skin, faceMat, skin];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.74), headMats);
    head.position.y = 1.62;
    head.castShadow = true;
    addHair(THREE, head, hair, cfg.hairStyle);
    if (cfg.glasses) addGlasses(THREE, head, glassesMat);
    addHeadAccessory(THREE, head, cfg.headAccessory, {
      strap: blockMat(THREE, null, hexColor(cfg.lanyardColor, 0x161b24)),
      badge: blockMat(THREE, null, 0x64748b),
      hat: blockMat(THREE, null, 0xfacc15),
      hatBrim: blockMat(THREE, null, 0xeab308)
    });
    g.add(head);

    // Torso with collar and belt.
    const torso = part(THREE, 0.86, 0.92, 0.44, shirt, 0, 0.86, 0);
    torso.add(part(THREE, 0.86, 0.12, 0.46, shirtDark, 0, 0.4, 0));
    torso.add(part(THREE, 0.9, 0.12, 0.48, strap, 0, -0.46, 0));
    g.add(torso);

    // Legs on hip pivots (pivot at hip height; mesh hangs below).
    const hipL = pivotGroup(THREE, -0.2, 0.82, 0);
    hipL.add(part(THREE, 0.34, 0.64, 0.34, pants, 0, -0.32, 0));
    hipL.add(part(THREE, 0.36, 0.16, 0.48, shoe, 0, -0.66, 0.06));
    g.add(hipL);
    const hipR = pivotGroup(THREE, 0.2, 0.82, 0);
    hipR.add(part(THREE, 0.34, 0.64, 0.34, pants, 0, -0.32, 0));
    hipR.add(part(THREE, 0.36, 0.16, 0.48, shoe, 0, -0.66, 0.06));
    g.add(hipR);

    // Arms on shoulder pivots, with skin hands at the cuffs.
    const shoulderL = pivotGroup(THREE, -0.56, 1.28, 0);
    shoulderL.add(part(THREE, 0.3, 0.6, 0.3, shirt, 0, -0.32, 0));
    shoulderL.add(part(THREE, 0.3, 0.18, 0.3, skin, 0, -0.7, 0));
    g.add(shoulderL);
    const shoulderR = pivotGroup(THREE, 0.56, 1.28, 0);
    shoulderR.add(part(THREE, 0.3, 0.6, 0.3, shirt, 0, -0.32, 0));
    shoulderR.add(part(THREE, 0.3, 0.18, 0.3, skin, 0, -0.7, 0));
    g.add(shoulderR);

    g.userData.parts = { head, torso, legL: hipL, legR: hipR, armL: shoulderL, armR: shoulderR };
    g.scale.setScalar(cfg.height);
    return g;
  }

  function makeBlockViewmodel(THREE, camera, config) {
    const cfg = normalizeAvatarConfig(config);
    const g = new THREE.Group();
    g.userData.kind = "viewmodel";
    const skin = blockMat(THREE, null, hexColor(cfg.skin, 0xd4a574));
    const sleeve = blockMat(THREE, null, hexColor(cfg.shirt, 0x1289b0));
    // Forearm + cuff
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), skin);
    arm.position.set(0.32, -0.34, -0.44);
    arm.rotation.set(0.55, -0.18, 0.12);
    g.add(arm);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), sleeve);
    cuff.position.set(0.36, -0.46, -0.34);
    cuff.rotation.set(0.55, -0.18, 0.12);
    g.add(cuff);
    // Voxel field inspector tablet
    const tablet = new THREE.Group();
    tablet.position.set(0.24, -0.19, -0.52);
    tablet.rotation.set(-0.34, -0.32, 0.08);
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, 0.028),
      blockMat(THREE, null, 0x0b1626)
    );
    tablet.add(bezel);
    const screenTex = makePixelTexture(THREE, (ctx, s) => {
      ctx.fillStyle = "#061529";
      ctx.fillRect(0, 0, s, s);
      // Mini cyan topology bars & status dots
      ctx.fillStyle = "#02c8ff";
      ctx.fillRect(2, 2, 12, 2);
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(3, 6, 3, 3);
      ctx.fillRect(10, 6, 3, 3);
      ctx.fillStyle = "#34d399";
      ctx.fillRect(6, 7, 4, 1);
      ctx.fillStyle = "#0a60ff";
      ctx.fillRect(2, 11, 8, 2);
      ctx.fillStyle = "#ff9000";
      ctx.fillRect(11, 11, 3, 2);
    }, 16);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.16),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 0, 0.016);
    tablet.add(screen);
    g.add(tablet);
    camera.add(g);
    return g;
  }

  window.__DS_WALK_VOXEL = {
    WOOL, woolMat, addDiagramWorld, addVoxelClouds, setBlockSky,
    DEFAULT_AVATAR_CONFIG, AVATAR_PRESETS, normalizeAvatarConfig, randomizeOutfit,
    makeAvatar, makeBlockViewmodel
  };
})();
