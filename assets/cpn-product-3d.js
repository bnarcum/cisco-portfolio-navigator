/* Reusable lazy-loaded PBR 3D Hardware Sidebar Viewer for Cisco Portfolio Navigator.
 * Uses a SINGLE shared WebGLRenderer across product/family clicks (zero GPU context leaks).
 */
(function () {
  "use strict";

  let depsPromise = null;
  let shared = null; // { THREE, renderer, scene, camera, loader, shadowDisc, cache, currentRoot, rafId, activeMount }
  let state = {
    theta: 0.56, phi: 1.24, dist: 2.8,
    targetTheta: 0.56, targetPhi: 1.24, targetDist: 2.8,
    autoSpin: true, dragging: false, lastX: 0, lastY: 0,
    active: false, mountToken: 0
  };

  function isFileProtocol() {
    return typeof location !== "undefined" && location.protocol === "file:";
  }

  async function loadDeps() {
    if (!depsPromise) {
      const base = new URL(".", document.baseURI).href;
      depsPromise = Promise.all([
        import(new URL("vendor/three.module.min.js", base).href),
        import(new URL("vendor/GLTFLoader.module.js", base).href),
        import(new URL("vendor/RoomEnvironment.js", base).href),
        import(new URL("vendor/meshopt_decoder.module.js", base).href)
      ]).then(([THREE, gltfMod, envMod, meshoptMod]) => ({
        THREE,
        GLTFLoader: gltfMod.GLTFLoader,
        RoomEnvironment: envMod.RoomEnvironment,
        MeshoptDecoder: meshoptMod.MeshoptDecoder
      }));
    }
    return depsPromise;
  }

  function makeShadowDisc(THREE) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    g.addColorStop(0, "rgba(0,0,0,0.44)");
    g.addColorStop(0.55, "rgba(0,0,0,0.16)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.65),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -0.35;
    return mesh;
  }

  async function ensureEngine() {
    if (shared) return shared;
    const { THREE, GLTFLoader, RoomEnvironment, MeshoptDecoder } = await loadDeps();

    const canvas = document.createElement("canvas");
    canvas.className = "cpn3d-canvas";
    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: true, powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1.6, 0.05, 50);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.8;

    const key = new THREE.DirectionalLight(0xffffff, 0.92);
    key.position.set(3.8, 3.6, 3.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x98dcff, 0.65);
    rim.position.set(-3.8, 2.2, -4.0);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xdce8f8, 0.35);
    fill.position.set(0.5, -3.5, 2.0);
    scene.add(fill);

    const shadowDisc = makeShadowDisc(THREE);
    scene.add(shadowDisc);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    // Orbit pointer controls bound once to the shared canvas
    canvas.addEventListener("pointerdown", (e) => {
      state.dragging = true;
      state.autoSpin = false;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.targetTheta -= dx * 0.011;
      state.targetPhi = Math.max(0.14, Math.min(Math.PI - 0.14, state.targetPhi - dy * 0.009));
    });
    const endDrag = () => { state.dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      state.targetDist = Math.max(0.95, Math.min(4.5, state.targetDist + e.deltaY * 0.0018));
    }, { passive: false });

    shared = {
      THREE, renderer, canvas, scene, camera, loader, shadowDisc,
      cache: new Map(), currentRoot: null, rafId: 0, hostStage: null, resizeObs: null
    };

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopLoop();
      else if (state.active && shared?.hostStage?.isConnected) startLoop();
    });

    return shared;
  }

  function resizeToHost() {
    if (!shared || !shared.hostStage) return;
    const r = shared.hostStage.getBoundingClientRect();
    const w = Math.max(120, Math.round(r.width));
    const h = Math.max(120, Math.round(r.height));
    shared.renderer.setSize(w, h, false);
    shared.camera.aspect = w / h;
    shared.camera.updateProjectionMatrix();
  }

  function stopLoop() {
    if (shared && shared.rafId) {
      cancelAnimationFrame(shared.rafId);
      shared.rafId = 0;
    }
  }

  function startLoop() {
    if (!shared || shared.rafId) return;
    const tick = () => {
      if (!state.active || !shared.hostStage || !shared.hostStage.isConnected) {
        shared.rafId = 0;
        return;
      }
      const panel = document.getElementById("panel");
      if (panel && !panel.classList.contains("open")) {
        shared.rafId = 0;
        return;
      }
      shared.rafId = requestAnimationFrame(tick);
      if (state.autoSpin) state.targetTheta += 0.0032;
      state.theta += (state.targetTheta - state.theta) * 0.13;
      state.phi += (state.targetPhi - state.phi) * 0.13;
      state.dist += (state.targetDist - state.dist) * 0.13;

      shared.camera.position.set(
        state.dist * Math.sin(state.phi) * Math.sin(state.theta),
        state.dist * Math.cos(state.phi),
        state.dist * Math.sin(state.phi) * Math.cos(state.theta)
      );
      shared.camera.lookAt(0, 0, 0);
      shared.renderer.render(shared.scene, shared.camera);
    };
    shared.rafId = requestAnimationFrame(tick);
  }

  function normalizeModel(THREE, renderer, obj) {
    const wrapper = new THREE.Group();
    wrapper.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.75 / maxDim;
    obj.scale.setScalar(scale);
    obj.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    obj.traverse((n) => {
      if (n.isMesh && n.material) {
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        mats.forEach((m) => {
          ["map", "roughnessMap", "metalnessMap", "normalMap"].forEach((k) => {
            if (m[k]) m[k].anisotropy = Math.min(8, maxAniso);
          });
        });
      }
    });

    const scaledBox = new THREE.Box3().setFromObject(wrapper);
    wrapper.userData.minY = scaledBox.min.y;
    return wrapper;
  }

  function setAngle(entry, name, heroEl) {
    const a = entry.angles[name] || entry.angles.studio;
    state.targetTheta = a.theta;
    state.targetPhi = a.phi;
    state.targetDist = a.dist;
    state.autoSpin = (name === "studio");
    heroEl.querySelectorAll(".cpn3d-ang").forEach((b) => {
      b.classList.toggle("on", b.dataset.ang === name);
    });
  }

  async function mount(heroEl, entry, opts) {
    const hasPhoto = !!(opts && opts.hasPhoto);
    const token = ++state.mountToken;

    const stage = heroEl.querySelector(".cpn3d-stage");
    const loadingEl = heroEl.querySelector(".cpn3d-loading");
    if (!stage) return;

    // Under file:// (offline local open / Playwright file:// tests), fall back cleanly to 2D
    if (isFileProtocol()) {
      if (hasPhoto) heroEl.classList.add("is-photo-mode");
      if (loadingEl) loadingEl.classList.add("is-hidden");
      return;
    }

    // Wire mode toggle buttons
    const btn3d = heroEl.querySelector('[data-cpn3d-mode="3d"]');
    const btn2d = heroEl.querySelector('[data-cpn3d-mode="2d"]');
    const setMode = (mode) => {
      const show3d = mode === "3d";
      heroEl.classList.toggle("is-photo-mode", !show3d);
      btn3d?.classList.toggle("on", show3d);
      btn2d?.classList.toggle("on", !show3d);
      state.active = show3d;
      if (show3d) { resizeToHost(); startLoop(); } else stopLoop();
    };
    btn3d?.addEventListener("click", (e) => { e.stopPropagation(); setMode("3d"); });
    btn2d?.addEventListener("click", (e) => { e.stopPropagation(); setMode("2d"); });

    // Wire studio backdrop toggle (dark vs light studio independently of page theme)
    const studioBtn = heroEl.querySelector(".cpn3d-studio-btn");
    const pageIsLight = document.documentElement.getAttribute("data-theme") === "light";
    let studioLight = pageIsLight;
    const syncStudioBtn = () => {
      if (!studioBtn) return;
      studioBtn.textContent = studioLight ? "☾ Dark" : "☀ Light";
      heroEl.classList.toggle("p-hero--3d-light", studioLight);
      heroEl.classList.toggle("p-hero--3d-dark", !studioLight);
    };
    syncStudioBtn();
    studioBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      studioLight = !studioLight;
      syncStudioBtn();
    });

    // Wire angle buttons
    heroEl.querySelectorAll(".cpn3d-ang").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        setAngle(entry, b.dataset.ang, heroEl);
      });
    });

    try {
      if (loadingEl) {
        loadingEl.textContent = `Loading 3D ${entry.label}…`;
        loadingEl.classList.remove("is-hidden");
      }
      const eng = await ensureEngine();
      if (token !== state.mountToken || !stage.isConnected) return;

      // Move the single shared canvas into this sidebar hero
      stage.appendChild(eng.canvas);
      eng.hostStage = stage;
      if (eng.resizeObs) eng.resizeObs.disconnect();
      if (typeof ResizeObserver === "function") {
        eng.resizeObs = new ResizeObserver(() => resizeToHost());
        eng.resizeObs.observe(stage);
      }
      resizeToHost();

      let root = eng.cache.get(entry.url);
      if (!root) {
        const gltf = await eng.loader.loadAsync(new URL(entry.url, document.baseURI).href);
        if (token !== state.mountToken) return;
        root = normalizeModel(eng.THREE, eng.renderer, gltf.scene);
        eng.cache.set(entry.url, root);
      }

      if (eng.currentRoot) eng.scene.remove(eng.currentRoot);
      eng.currentRoot = root;
      eng.scene.add(root);
      eng.shadowDisc.position.y = (root.userData.minY || -0.3) - 0.04;

      // Jump immediately to initial studio framing (no jarring spin-in from prior model)
      const initAng = entry.angles.studio;
      state.theta = state.targetTheta = initAng.theta;
      state.phi = state.targetPhi = initAng.phi;
      state.dist = state.targetDist = initAng.dist;
      state.autoSpin = true;
      state.active = true;
      heroEl.querySelectorAll(".cpn3d-ang").forEach((b) => {
        b.classList.toggle("on", b.dataset.ang === "studio");
      });

      if (loadingEl) loadingEl.classList.add("is-hidden");
      startLoop();
    } catch (err) {
      if (loadingEl) loadingEl.classList.add("is-hidden");
      if (hasPhoto) heroEl.classList.add("is-photo-mode");
      console.warn("[CPNProduct3D] 3D preview fallback:", err?.message || err);
    }
  }

  function unmount() {
    state.active = false;
    stopLoop();
  }

  window.CPNProduct3D = { mount, unmount };
})();
