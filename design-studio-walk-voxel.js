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

  function blockMat(THREE, tex, color, opts = {}) {
    if (THREE.MeshStandardMaterial) {
      return new THREE.MeshStandardMaterial({
        map: tex || null,
        color: color ?? 0xffffff,
        roughness: opts.roughness ?? 0.82,
        metalness: opts.metalness ?? 0.06,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0
      });
    }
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
  function addDiagramWorld(THREE, scene, bounds, graph, disposables, timeOfDay = "day") {
    const pad = 7;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 18);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 18);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const isNetwork = graph?.kind === "network";
    const isNight = timeOfDay === "night";
    const isSunset = timeOfDay === "sunset";

    const floorTex = isNetwork
      ? stoneTileTop(THREE, w / 1.4, d / 1.4)
      : grassTop(THREE, w / 1.5, d / 1.5);
    disposables.push(floorTex);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.5, d),
      blockMat(THREE, floorTex, 0xffffff, { roughness: isNetwork ? 0.62 : 0.86, metalness: isNetwork ? 0.14 : 0.02 })
    );
    floor.position.set(cx, -0.25, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle stepped perimeter curb so the voxel platform feels crafted
    const curbColor = isNetwork ? 0x0e1c2e : 0x3b6e28;
    const curbMat = blockMat(THREE, null, curbColor);
    const curbTrimMat = new THREE.MeshBasicMaterial({
      color: isNetwork ? 0x02c8ff : (isNight ? 0x4be37a : 0x76c052),
      transparent: true,
      opacity: isNight ? 0.72 : (isNetwork ? 0.42 : 0.28)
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

    // Stepped voxel device pads — soft AO contact shadow + emissive rim (glows at night!)
    const innerPadMat = blockMat(THREE, null, isNetwork ? 0x0b1626 : 0x243428, { roughness: 0.55, metalness: 0.18 });
    const aoMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: isNight ? 0.48 : 0.28, depthWrite: false });
    (graph?.chambers || []).forEach(ch => {
      const px = ch.pos.x, pz = ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      const accent = ZONE_PAD[ch.zone] || ZONE_PAD.default;

      // Soft ambient-occlusion shadow apron grounding the voxel pad
      const ao = new THREE.Mesh(new THREE.CircleGeometry(1.92, 28), aoMat);
      ao.rotation.x = -Math.PI / 2;
      ao.position.set(px, 0.012, pz);
      ao.userData.noShadow = true;
      scene.add(ao);

      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.62, 1.72, 0.09, 28),
        blockMat(THREE, null, accent, {
          emissive: isNight ? accent : 0x000000,
          emissiveIntensity: isNight ? 0.22 : (isSunset ? 0.08 : 0)
        })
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
        new THREE.TorusGeometry(1.56, isNight ? 0.055 : 0.045, 8, 32),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: isNight ? 0.96 : 0.72 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.11, pz);
      rim.userData.noShadow = true;
      scene.add(rim);
    });

    // Bespoke Voxel Biome Scenery around perimeter (keeps walking paths 100% open!)
    addVoxelBiomeScenery(THREE, scene, { cx, cz, w, d }, graph, timeOfDay);
  }

  function detectVoxelBiome(graph) {
    const chs = graph?.chambers || [];
    const hay = chs.map(c => `${c.label || ""} ${c.stencilId || ""} ${c.zone || ""}`).join(" ").toLowerCase();
    if (/n9k|nexus|ucs|spine|leaf|gpu|apic|ai /.test(hay)) return "ai-dc";
    if (graph?.kind === "network" && /fpr|firewall|ise|umbrella|wan/.test(hay) && !/cw9|mr\d|access|collab/.test(hay)) return "security";
    return "campus";
  }

  function addVoxelTree(THREE, scene, x, z, scale = 1) {
    const g = new THREE.Group();
    const trunkMat = blockMat(THREE, null, 0x6b4423, { roughness: 0.95 });
    const leafMat1 = blockMat(THREE, null, 0x3b862c, { roughness: 0.88 });
    const leafMat2 = blockMat(THREE, null, 0x4ca138, { roughness: 0.85 });
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.5, 0.62), trunkMat);
    trunk.position.y = 1.25;
    g.add(trunk);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 2.3), leafMat1);
    l1.position.y = 2.75;
    g.add(l1);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.9, 1.75), leafMat2);
    l2.position.y = 3.6;
    g.add(l2);
    const l3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.0), leafMat1);
    l3.position.y = 4.35;
    g.add(l3);
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    scene.add(g);
  }

  function addVoxelLantern(THREE, scene, x, z, col, glowOn) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 0.24), blockMat(THREE, null, 0x263547));
    post.position.y = 1.05;
    g.add(post);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.52, 0.52),
      new THREE.MeshBasicMaterial({ color: col })
    );
    lamp.position.y = 2.25;
    lamp.userData.noShadow = true;
    g.add(lamp);
    if (glowOn) {
      const pt = new THREE.PointLight(col, 2.2, 11, 1.6);
      pt.position.set(0, 2.35, 0);
      g.add(pt);
    }
    g.position.set(x, 0, z);
    scene.add(g);
  }

  function addVoxelBiomeScenery(THREE, scene, rect, graph, timeOfDay) {
    const biome = detectVoxelBiome(graph);
    const { cx, cz, w, d } = rect;
    const isNight = timeOfDay === "night";
    const isSunset = timeOfDay === "sunset";
    const hx = w / 2 - 1.1;
    const hz = d / 2 - 1.1;

    const corners = [
      [cx - hx, cz - hz], [cx + hx, cz - hz],
      [cx + hx, cz + hz], [cx - hx, cz + hz]
    ];
    const sideSpots = [
      [cx - hx, cz], [cx + hx, cz],
      [cx, cz - hz], [cx, cz + hz]
    ];

    if (biome === "ai-dc") {
      // Obsidian GPU Server Fortress towers + cyan liquid cooling columns
      const obsMat = blockMat(THREE, null, 0x10192b, { roughness: 0.45, metalness: 0.32 });
      const glassMat = new THREE.MeshBasicMaterial({ color: 0x02c8ff, transparent: true, opacity: isNight ? 0.72 : 0.45 });
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      corners.forEach(([x, z], i) => {
        const h = 4.6 + (i % 2) * 1.4;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.7, h, 1.7), obsMat);
        tower.position.set(x, h / 2, z);
        scene.add(tower);
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, h + 0.35, 0.32), glassMat);
        col.position.set(x, (h + 0.35) / 2, z);
        col.userData.noShadow = true;
        scene.add(col);
        for (let b = 0; b < 3; b++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 1.76), b === 1 ? ledMat : glassMat);
          strip.position.set(x, 1.2 + b * 1.25, z);
          strip.userData.noShadow = true;
          scene.add(strip);
        }
      });
      sideSpots.forEach(([x, z]) => addVoxelLantern(THREE, scene, x, z, 0x02c8ff, isNight || isSunset));
    } else if (biome === "security") {
      // Blocky Stone-Brick Firewall Watchtowers with Magenta/Amber Security Beacons
      const stoneMat = blockMat(THREE, null, 0x2a3548, { roughness: 0.8 });
      const capMat = blockMat(THREE, null, 0x1c2434, { roughness: 0.7 });
      corners.forEach(([x, z], i) => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 1.8), stoneMat);
        base.position.set(x, 1.8, z);
        scene.add(base);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.5, 2.15), capMat);
        crown.position.set(x, 3.85, z);
        scene.add(crown);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff007f : 0xff9000 })
        );
        crystal.position.set(x, 4.75, z);
        crystal.userData.noShadow = true;
        scene.add(crystal);
      });
      sideSpots.forEach(([x, z], i) => addVoxelLantern(THREE, scene, x, z, i % 2 ? 0xff007f : 0xff9000, isNight || isSunset));
    } else {
      // Classic Minecraft Voxel Campus Park — Oak Trees + Glowing Sea-Lantern Posts!
      corners.forEach(([x, z], i) => addVoxelTree(THREE, scene, x, z, 0.92 + (i % 2) * 0.2));
      addVoxelTree(THREE, scene, cx - hx, cz - hz * 0.45, 0.78);
      addVoxelTree(THREE, scene, cx + hx, cz + hz * 0.45, 0.82);
      sideSpots.forEach(([x, z]) => addVoxelLantern(THREE, scene, x, z, isNight ? 0xffe082 : 0x7ef2ff, isNight || isSunset));
    }
  }

  /* =========================================================================
     NEW GAME STYLE 1: LEGO BRICK STUDIO (InstancedMesh Studs + Primary Bricks)
     ========================================================================= */
  function addLegoWorld(THREE, scene, bounds, graph, disposables) {
    // Bright cheerful toy-studio sky
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 4; skyCanvas.height = 256;
    const sctx = skyCanvas.getContext("2d");
    const sg = sctx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, "#3a94eb");
    sg.addColorStop(0.55, "#87cbff");
    sg.addColorStop(1, "#e6f5ff");
    sctx.fillStyle = sg; sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
    scene.fog = new THREE.Fog(0xcfeaff, 55, 135);
    disposables.push(skyTex);

    const pad = 7;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 20);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 20);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const isNet = graph?.kind === "network";

    const plasticMat = (hex) => new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.24, metalness: 0.04
    });

    // Glossy LEGO baseplate
    const baseColor = isNet ? 0x1a569c : 0x2ea043;
    const plateMat = plasticMat(baseColor);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, d), plateMat);
    plate.position.set(cx, -0.22, cz);
    plate.receiveShadow = true;
    scene.add(plate);

    // InstancedMesh LEGO studs across the entire baseplate (1 single draw call!)
    const spacing = 1.4;
    const nx = Math.min(28, Math.floor(w / spacing));
    const nz = Math.min(28, Math.floor(d / spacing));
    const studGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12);
    const studs = new THREE.InstancedMesh(studGeo, plateMat, nx * nz);
    const dummy = new THREE.Object3D();
    let idx = 0;
    const ox = cx - ((nx - 1) * spacing) / 2;
    const oz = cz - ((nz - 1) * spacing) / 2;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        dummy.position.set(ox + ix * spacing, 0.07, oz + iz * spacing);
        dummy.updateMatrix();
        studs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    studs.instanceMatrix.needsUpdate = true;
    studs.receiveShadow = true;
    scene.add(studs);

    // Primary LEGO brick perimeter border blocks
    const legoColors = [0xd92626, 0xf7d117, 0x006cb7, 0x00852b, 0xff7f11];
    const hx = w / 2 - 0.6, hz = d / 2 - 0.6;
    [
      [cx - hx, cz - hz], [cx + hx, cz - hz],
      [cx + hx, cz + hz], [cx - hx, cz + hz]
    ].forEach(([bx, bz], i) => {
      for (let stack = 0; stack < 3; stack++) {
        const brick = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.68, 1.6),
          plasticMat(legoColors[(i + stack) % legoColors.length])
        );
        brick.position.set(bx, 0.34 + stack * 0.68, bz);
        scene.add(brick);
      }
    });

    // Snap-together glossy LEGO pedestals under every device
    const zoneLego = {
      wan: 0x006cb7, security: 0xd92626, core: 0xf7d117, distribution: 0xff7f11,
      dc: 0x006cb7, access: 0x00852b, mgmt: 0x7c3aed, collab: 0x00852b,
      display: 0x00852b, table: 0xf7d117, rack: 0x006cb7, ceiling: 0xd92626
    };
    const pedStudGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12);
    (graph?.chambers || []).forEach(ch => {
      const px = ch.pos.x, pz = ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      const col = zoneLego[ch.zone] || 0xf7d117;
      const mat = plasticMat(col);
      const brick = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, 3.0), mat);
      brick.position.set(px, 0.16, pz);
      brick.receiveShadow = true;
      scene.add(brick);
      [[-1.05, -1.05], [1.05, -1.05], [1.05, 1.05], [-1.05, 1.05]].forEach(([sx, sz]) => {
        const st = new THREE.Mesh(pedStudGeo, mat);
        st.position.set(px + sx, 0.38, pz + sz);
        scene.add(st);
      });
    });
  }

  /* =========================================================================
     NEW GAME STYLE 2: MONUMENT VALLEY ARCHITECTURAL DIORAMA
     ========================================================================= */
  function addDioramaWorld(THREE, scene, bounds, graph, disposables) {
    // Warm sunlit Monument Valley peach-to-teal gradient sky
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 4; skyCanvas.height = 256;
    const sctx = skyCanvas.getContext("2d");
    const sg = sctx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, "#24556b");
    sg.addColorStop(0.45, "#4c8b96");
    sg.addColorStop(0.76, "#e8a088");
    sg.addColorStop(1, "#fae0c2");
    sctx.fillStyle = sg; sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
    scene.fog = new THREE.Fog(0xebd2be, 52, 130);
    disposables.push(skyTex);

    const pad = 7.5;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 20);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 20);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;

    const matte = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0.02 });
    const ivory = matte(0xf2e9dc);
    const terracotta = matte(0xd97964);
    const sage = matte(0x3f8b87);
    const slate = matte(0x2d4859);

    // Floating stepped sandstone diorama plinth
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), ivory);
    topSlab.position.set(cx, -0.25, cz);
    topSlab.receiveShadow = true;
    scene.add(topSlab);

    const underSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 1.4, d - 1.2), terracotta);
    underSlab.position.set(cx, -1.2, cz);
    scene.add(underSlab);

    const deepSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 3.2, 1.8, d - 3.2), slate);
    deepSlab.position.set(cx, -2.7, cz);
    scene.add(deepSlab);

    // Sculptural Monument Valley arches framing north/south/east/west edges
    const hx = w / 2 - 1.2, hz = d / 2 - 1.2;
    [
      [cx - hx, cz - hz, 0], [cx + hx, cz - hz, Math.PI / 2],
      [cx + hx, cz + hz, 0], [cx - hx, cz + hz, Math.PI / 2]
    ].forEach(([ax, az, rot], i) => {
      const arch = new THREE.Group();
      const mat = i % 2 === 0 ? sage : terracotta;
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), mat);
      p1.position.set(-0.9, 1.8, 0);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), mat);
      p2.position.set(0.9, 1.8, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.55, 0.65), ivory);
      lintel.position.set(0, 3.85, 0);
      arch.add(p1, p2, lintel);
      arch.position.set(ax, 0, az);
      arch.rotation.y = rot;
      scene.add(arch);
    });

    // Clean stepped pastel pedestals under each device
    const pedCols = [0x3f8b87, 0xd97964, 0x4879a8, 0xd6a656];
    (graph?.chambers || []).forEach((ch, idx) => {
      const px = ch.pos.x, pz = ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 3.2), matte(pedCols[idx % pedCols.length]));
      base.position.set(px, 0.08, pz);
      base.receiveShadow = true;
      scene.add(base);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.6), ivory);
      cap.position.set(px, 0.22, pz);
      cap.receiveShadow = true;
      scene.add(cap);
    });
  }

  /* =========================================================================
     NEW GAME STYLE 3: SYNTHWAVE / RETRO 80s OUTRUN ARCADE
     ========================================================================= */
  function addSynthwaveWorld(THREE, scene, bounds, graph, disposables) {
    // Deep violet -> hot pink -> orange retro sunset sky
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 4; skyCanvas.height = 256;
    const sctx = skyCanvas.getContext("2d");
    const sg = sctx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, "#070216");
    sg.addColorStop(0.42, "#240846");
    sg.addColorStop(0.72, "#a81978");
    sg.addColorStop(0.92, "#ff5e62");
    sg.addColorStop(1, "#ffae42");
    sctx.fillStyle = sg; sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(0x1b0633, 0.015);
    disposables.push(skyTex);

    const pad = 10;
    const w = Math.max(bounds.maxX - bounds.minX + pad * 2, 26);
    const d = Math.max(bounds.maxZ - bounds.minZ + pad * 2, 26);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;

    // Hot-pink + cyan laser perspective grid floor
    const gridCanvas = document.createElement("canvas");
    gridCanvas.width = gridCanvas.height = 512;
    const gctx = gridCanvas.getContext("2d");
    gctx.fillStyle = "#0b031d";
    gctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 512; i += 32) {
      const major = i % 128 === 0;
      gctx.strokeStyle = major ? "rgba(255, 0, 144, 0.72)" : "rgba(2, 200, 255, 0.25)";
      gctx.lineWidth = major ? 2.5 : 1.1;
      gctx.beginPath(); gctx.moveTo(i, 0); gctx.lineTo(i, 512); gctx.stroke();
      gctx.beginPath(); gctx.moveTo(0, i); gctx.lineTo(512, i); gctx.stroke();
    }
    const gridTex = new THREE.CanvasTexture(gridCanvas);
    gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
    gridTex.repeat.set(10, 10);
    if (THREE.SRGBColorSpace) gridTex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(gridTex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 26, d + 26),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, map: gridTex, metalness: 0.3, roughness: 0.38,
        emissiveMap: gridTex, emissive: 0xffffff, emissiveIntensity: 0.95
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Iconic Striped Outrun Sunset Disc on both -Z and +X horizons (camera looks down +X!)
    const sunCanvas = document.createElement("canvas");
    sunCanvas.width = sunCanvas.height = 256;
    const sunCtx = sunCanvas.getContext("2d");
    const sunGrad = sunCtx.createLinearGradient(0, 0, 0, 256);
    sunGrad.addColorStop(0, "#fff275");
    sunGrad.addColorStop(0.5, "#ff7b3a");
    sunGrad.addColorStop(1, "#ff007f");
    sunCtx.fillStyle = sunGrad;
    sunCtx.beginPath(); sunCtx.arc(128, 128, 120, 0, Math.PI * 2); sunCtx.fill();
    // Classic 80s horizontal scanline cutouts across bottom half of sun
    sunCtx.globalCompositeOperation = "destination-out";
    for (let y = 136; y < 245; y += 16) {
      const h = Math.max(3, (y - 125) * 0.08);
      sunCtx.fillRect(0, y, 256, h);
    }
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    if (THREE.SRGBColorSpace) sunTex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(sunTex);

    const sunMat = new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, side: THREE.DoubleSide });
    const sunMeshX = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), sunMat);
    sunMeshX.position.set(cx + w * 0.55 + 16, 10.5, cz);
    sunMeshX.rotation.y = -Math.PI / 2;
    sunMeshX.userData.noShadow = true;
    scene.add(sunMeshX);

    const sunMeshZ = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), sunMat);
    sunMeshZ.position.set(cx, 11, cz - d * 0.65 - 12);
    sunMeshZ.userData.noShadow = true;
    scene.add(sunMeshZ);

    // Faceted wireframe neon mountain peaks along both +X and -Z horizons
    const mtnMat = new THREE.MeshBasicMaterial({ color: 0xff0090, wireframe: true, transparent: true, opacity: 0.58 });
    const mtnCyanMat = new THREE.MeshBasicMaterial({ color: 0x02c8ff, wireframe: true, transparent: true, opacity: 0.42 });
    const mtnFill = new THREE.MeshBasicMaterial({ color: 0x100328 });
    for (let i = -3; i <= 3; i++) {
      const h = 5.5 + ((Math.abs(i) * 3 + 2) % 6);
      const r = 4.2 + (Math.abs(i) % 3) * 1.3;
      const geo = new THREE.ConeGeometry(r, h, 5);
      // +X ridge (directly in front of the spawn camera!)
      const mx1 = cx + w * 0.5 + 8;
      const mz1 = cz + i * 7.2;
      const f1 = new THREE.Mesh(geo, mtnFill); f1.position.set(mx1, h / 2, mz1); f1.userData.noShadow = true;
      const w1 = new THREE.Mesh(geo, i % 2 === 0 ? mtnMat : mtnCyanMat); w1.position.set(mx1, h / 2 + 0.03, mz1); w1.userData.noShadow = true;
      scene.add(f1, w1);
      // -Z ridge
      const mx2 = cx + i * 7.5;
      const mz2 = cz - d * 0.55 - 8;
      const f2 = new THREE.Mesh(geo, mtnFill); f2.position.set(mx2, h / 2, mz2); f2.userData.noShadow = true;
      const w2 = new THREE.Mesh(geo, mtnMat); w2.position.set(mx2, h / 2 + 0.03, mz2); w2.userData.noShadow = true;
      scene.add(f2, w2);
    }

    // Neon-rimmed retro pedestals
    (graph?.chambers || []).forEach((ch, idx) => {
      const px = ch.pos.x, pz = ch.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      const col = idx % 2 === 0 ? 0x02c8ff : 0xff0090;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.7, 0.16, 8),
        new THREE.MeshStandardMaterial({ color: 0x13062b, emissive: col, emissiveIntensity: 0.25, roughness: 0.35 })
      );
      base.position.set(px, 0.08, pz);
      scene.add(base);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.74, 0.045, 8, 32),
        new THREE.MeshBasicMaterial({ color: col })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 0.19, pz);
      ring.userData.noShadow = true;
      scene.add(ring);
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

  function setBlockSky(THREE, scene, isNetwork = false, timeOfDay = "day") {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    let fogCol = isNetwork ? 0x18375a : 0xb2d8f8;

    if (timeOfDay === "sunset") {
      g.addColorStop(0, "#1d143d");
      g.addColorStop(0.42, "#8f385c");
      g.addColorStop(0.75, "#ef8654");
      g.addColorStop(1, "#ffda8c");
      fogCol = 0xc97b5d;
    } else if (timeOfDay === "night") {
      g.addColorStop(0, "#02050f");
      g.addColorStop(0.55, "#071429");
      g.addColorStop(1, "#12294a");
      fogCol = 0x061020;
    } else if (isNetwork) {
      g.addColorStop(0, "#09182e");
      g.addColorStop(0.55, "#153254");
      g.addColorStop(1, "#254e78");
    } else {
      g.addColorStop(0, "#3b8be8");
      g.addColorStop(0.52, "#7ec0fa");
      g.addColorStop(1, "#cbe7ff");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Crisp scattered pixel stars in Night / Sunset sky (seeded hash — no diagonal stripes)
    if (timeOfDay === "night" || timeOfDay === "sunset") {
      const starCount = timeOfDay === "night" ? 95 : 22;
      const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };
      for (let i = 0; i < starCount; i++) {
        const sx = Math.floor(hash(i * 3 + 1) * 508);
        const sy = Math.floor(hash(i * 3 + 2) * (timeOfDay === "night" ? 132 : 72));
        const sz = hash(i * 3 + 3) > 0.78 ? 2 : 1;
        ctx.fillStyle = i % 6 === 0 ? "#8ceaff" : (i % 9 === 0 ? "#ffe39c" : "#ffffff");
        ctx.globalAlpha = timeOfDay === "night" ? (0.45 + hash(i * 5) * 0.5) : 0.38;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    scene.fog = new THREE.Fog(fogCol, 48, 130);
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
    addLegoWorld, addDioramaWorld, addSynthwaveWorld,
    DEFAULT_AVATAR_CONFIG, AVATAR_PRESETS, normalizeAvatarConfig, randomizeOutfit,
    makeAvatar, makeBlockViewmodel
  };
})();
