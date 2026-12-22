/**
 * Standalone Post-Quantum Cryptography Interactive Experience
 * Cisco Portfolio Navigator — top-level section (window.__cpnPqcStudio)
 *
 * Features:
 * - Stepped 5-stage narrative with plain-language headers (zero AI outline jargon)
 * - Live animated HTML5 canvases on every step (throttled ~60fps, auto-paused when closed/hidden)
 * - Strict clickable vs non-clickable visual affordances
 * - Direct live bridge to window.__cpnPQC public Cisco/NSA roadmap & Portfolio Navigator graph
 */
(function () {
  "use strict";

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const isLight = () => document.documentElement.getAttribute("data-theme") === "light";

  const SURFACE_META = {
    certs: {
      label: "Certificates & PKI",
      sub: "HTTPS, CAs, ECDSA P-256",
      text: "<strong>Certificates &amp; PKI — Act ahead of March 15, 2027:</strong> Chrome intends to stop trusting website certificate chains relying on <strong>ECDSA P-256</strong> CA keys starting <strong>March 15, 2027</strong>. Use a cryptographic inventory to verify full certificate chains (including intermediates) and test larger PQC certificates early.",
      families: ["ise", "duo", "meraki-mx", "webex-app", "thousandeyes", "cisco-iq"]
    },
    vpns: {
      label: "VPNs & Links",
      sub: "IPsec, SD-WAN, MACsec, SSH",
      text: "<strong>VPNs &amp; Encrypted Links — Highest harvest-now priority:</strong> Site-to-site IPsec, SD-WAN tunnels, MACsec, and SSH carry long-lived data across public wires today. Enabling pure and hybrid key exchange (ECDH + ML-KEM) closes the capture window while preserving crypto diversity.",
      families: ["secure-routers", "sdwan", "wan-routers", "sf-branch", "sf-enterprise", "secure-client", "catalyst-access", "catalyst-core"]
    },
    firmware: {
      label: "Firmware & Gear",
      sub: "Root of trust & refresh",
      text: "<strong>Firmware &amp; Hardware — Build on a hardware root of trust:</strong> Switches, routers, and firewalls stay deployed for 7–10+ years. Keep infrastructure current, prioritize platforms with a hardware root of trust (Cisco began integrating LDWM secure-boot signatures in 2013), and check PQC roadmaps before multi-year refresh.",
      families: ["catalyst-access", "catalyst-core", "catalyst-wireless", "industrial-eth", "nexus", "aci", "secure-routers", "sf-enterprise"]
    },
    hsms: {
      label: "Inventory & CBOM",
      sub: "Cisco IQ, HSMs & trust",
      text: "<strong>Cryptographic Inventory (CBOM) &amp; Root Keys — Know before you migrate:</strong> Inventory algorithms, key sizes, protocols, devices, and HSMs. <strong>Cisco IQ</strong> surfaces cryptographic assets via a <strong>CBOM</strong> and turns Quantum Readiness Assessment findings into a validated <strong>90-day execution plan</strong>.",
      families: ["cisco-iq", "ise", "splunk", "nexus-dashboard", "secure-access", "umbrella"]
    }
  };

  const LOCK_COPY = {
    mlkem: "<strong>ML-KEM (Key Encapsulation · NIST FIPS 203):</strong> Replaces RSA and ECDH key exchange. Think of a courier lockbox: the server sends an open box, your device drops a fresh session key inside and snaps it shut, and only the server can open it. Used in <strong>TLS 1.3, IPsec VPNs, MACsec, and SSH</strong>.",
    mldsa: "<strong>ML-DSA (Digital Signatures · NIST FIPS 204):</strong> Replaces RSA and ECDSA signatures. Stamps every website certificate, router firmware image, and software update with a quantum-safe seal so devices immediately reject forged or tampered code.",
    backups: "<strong>Hash-Based (NIST SLH-DSA / FIPS 205) &amp; Code-Based Crypto:</strong> Good security never bets everything on one branch of math. Hash-based signatures rely solely on hash-function security, while code-based algorithms use decades-old error-correcting codes as an independent backup."
  };

  const state = {
    open: false,
    explainerOpen: false,
    step: 0,
    showAll: false,
    quantumOn: false,
    shelfYears: 7,
    lockTab: "mlkem",
    hybridBroken: false,
    surface: "certs",
    rafId: 0,
    lastFrameMs: 0,
    t: 0,
    shorFlash: 0,
    hybridFlash: 0,
    vaultDrops: [],
    sparks: []
  };

  function el(id) { return document.getElementById(id); }

  function mountDOM() {
    if (el("pqc-ov")) return;
    const ov = document.createElement("div");
    ov.id = "pqc-ov";
    ov.setAttribute("aria-hidden", "true");
    ov.setAttribute("role", "region");
    ov.setAttribute("aria-label", "Post-Quantum Cryptography interactive guide");

    ov.innerHTML = `
      <div class="pqcs-bar">
        <div class="pqcs-bar-inner">
          <div class="pqcs-steps" role="tablist" aria-label="Post-Quantum walkthrough steps">
            <button type="button" class="pqcs-step-btn active" data-pqcs-goto="0" role="tab" aria-selected="true"><span class="pqcs-step-num">0</span>Start Here</button>
            <button type="button" class="pqcs-step-btn" data-pqcs-goto="1" role="tab" aria-selected="false"><span class="pqcs-step-num">1</span>Today's math</button>
            <button type="button" class="pqcs-step-btn" data-pqcs-goto="2" role="tab" aria-selected="false"><span class="pqcs-step-num">2</span>What quantum changes</button>
            <button type="button" class="pqcs-step-btn" data-pqcs-goto="3" role="tab" aria-selected="false"><span class="pqcs-step-num">3</span>The new locks</button>
            <button type="button" class="pqcs-step-btn" data-pqcs-goto="4" role="tab" aria-selected="false"><span class="pqcs-step-num">4</span>What you can actually do</button>
          </div>
          <div class="pqcs-bar-actions">
            <button type="button" class="pqcs-util-btn explainer" id="pqcs-explainer-btn" title="Watch the 3-minute narrated Cisco PQC explainer">▶ Watch Explainer</button>
            <button type="button" class="pqcs-util-btn" id="pqcs-all-btn" title="Show all 5 steps stacked vertically">View All</button>
            <button type="button" class="pqcs-util-btn" id="pqcs-share-btn" title="Copy direct link to Post-Quantum section">Copy Link</button>
            <button type="button" class="pqcs-close-btn" id="pqcs-close-btn" title="Return to Portfolio Navigator (Esc)">✕ Close</button>
          </div>
        </div>
      </div>

      <div class="pqcs-body">
        <!-- STEP 0: START HERE -->
        <section class="pqcs-card active" data-step="0" aria-labelledby="pqcs-h0">
          <div class="pqcs-grid">
            <div>
              <div class="pqcs-kicker">Post-Quantum Cryptography · Plain-English Guide</div>
              <h1 class="pqcs-h" id="pqcs-h0">Why today's encryption is changing — and what comes next</h1>
              <p class="pqcs-p">
                Almost every HTTPS website, VPN tunnel, and device certificate relies on public-key math from the 1970s.
                Future quantum computers will break those locks, so the networking industry is already transitioning to quantum-safe standards.
              </p>
              <div class="pqcs-note">
                <b>Don't pause. Accelerate. (Dec 2026 update)</b>
                AI-assisted research (Nov 30, 2026) stress-tested lattice math with a theoretical shortcut requiring over 2<sup>1000</sup> quantum operations — no practical threat to standardized ML-KEM or ML-DSA. Both Cisco and the Dec 2, 2026 NSA, CISA, and ONCD joint statement urge teams to accelerate PQC migration and build <strong>crypto agility</strong> now.
                <div class="pqcs-note-actions">
                  <button type="button" class="pqcs-explainer-cta" data-pqcs-open-explainer>▶ Watch 3-min Interactive Explainer</button>
                  <a class="pqcs-explainer-link" href="pqc-explainer.html" target="_blank" rel="noopener noreferrer">Open standalone ↗</a>
                </div>
              </div>
              <p class="pqcs-meta"><strong>3-minute interactive guide</strong> &nbsp;·&nbsp; Built for everyone on the team &nbsp;·&nbsp; Connected to Cisco's public PQC roadmap</p>
            </div>
            <div class="pqcs-stage">
              <div class="pqcs-stage-head">
                <span class="pqcs-cue">Click any chapter to jump in</span>
              </div>
              <div class="pqcs-canvas-box compact" aria-hidden="true">
                <canvas id="pqcs-cv-0"></canvas>
              </div>
              <div class="pqcs-chapters">
                <button type="button" class="pqcs-ch-btn" data-pqcs-goto="1">
                  <span class="pqcs-ch-ico" style="background:rgba(255,0,127,0.16);color:#ff6eb8">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" stroke-width="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="2"/></svg>
                  </span>
                  <span class="pqcs-ch-copy">
                    <strong>1. The problem with today's math</strong>
                    <span>Watch Shor's algorithm crack RSA &amp; ECC while AES-256 holds up</span>
                  </span>
                  <span class="pqcs-ch-arr" aria-hidden="true">→</span>
                </button>
                <button type="button" class="pqcs-ch-btn" data-pqcs-goto="2">
                  <span class="pqcs-ch-ico" style="background:rgba(255,144,0,0.16);color:#ff9000">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                  </span>
                  <span class="pqcs-ch-copy">
                    <strong>2. What quantum changes right now</strong>
                    <span>See Harvest Now, Decrypt Later live &amp; slide your data's shelf life</span>
                  </span>
                  <span class="pqcs-ch-arr" aria-hidden="true">→</span>
                </button>
                <button type="button" class="pqcs-ch-btn" data-pqcs-goto="3">
                  <span class="pqcs-ch-ico" style="background:rgba(2,200,255,0.16);color:#02c8ff">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z" stroke="currentColor" stroke-width="2"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                  </span>
                  <span class="pqcs-ch-copy">
                    <strong>3. The new locks replacing them</strong>
                    <span>Watch lattice, hash-based, and code-based math deflect quantum attacks</span>
                  </span>
                  <span class="pqcs-ch-arr" aria-hidden="true">→</span>
                </button>
                <button type="button" class="pqcs-ch-btn" data-pqcs-goto="4">
                  <span class="pqcs-ch-ico" style="background:rgba(45,206,92,0.16);color:#2dce5c">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3L22 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                  </span>
                  <span class="pqcs-ch-copy">
                    <strong>4. What you can actually do</strong>
                    <span>Test a hybrid dual-lock door &amp; jump straight to Cisco PQC families</span>
                  </span>
                  <span class="pqcs-ch-arr" aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
          <div class="pqcs-foot">
            <span class="pqcs-meta">Use <strong>← →</strong> arrow keys or click Next to step through.</span>
            <button type="button" class="pqcs-btn primary" data-pqcs-goto="1">Start: The problem with today's math →</button>
          </div>
        </section>

        <!-- STEP 1: THE PROBLEM WITH TODAY'S MATH -->
        <section class="pqcs-card" data-step="1" aria-labelledby="pqcs-h1">
          <div class="pqcs-grid">
            <div>
              <div class="pqcs-kicker">Today's Cryptography</div>
              <h2 class="pqcs-h" id="pqcs-h1">The problem with today's math</h2>
              <p class="pqcs-p">
                Every encrypted connection uses <strong>two separate locks</strong>: public-key crypto (<strong>RSA</strong> or <strong>Elliptic-Curve / ECC</strong>)
                to prove identity and trade a secret key, and symmetric crypto (<strong>AES-256</strong>) to scramble your actual packets.
              </p>
              <p class="pqcs-p">
                Classical supercomputers need billions of years to crack RSA or ECC. A large quantum computer running
                <strong>Shor's algorithm</strong> solves that math directly — popping the handshake padlock and exposing the session key.
              </p>
              <div class="pqcs-note">
                <b>Plain-English picture</b>
                A classical computer tests padlock combinations one by one. Shor's algorithm hears the hidden pattern in the tumblers and opens the lock directly.
              </div>
            </div>
            <div class="pqcs-stage">
              <div class="pqcs-stage-head">
                <span class="pqcs-cue">Switch attacker to trigger live simulation</span>
                <div class="pqcs-seg" role="group" aria-label="Attacker simulation">
                  <button type="button" class="pqcs-seg-btn active" id="pqcs-btn-classical">Classical Today</button>
                  <button type="button" class="pqcs-seg-btn" id="pqcs-btn-quantum">Quantum (Shor's)</button>
                </div>
              </div>
              <div class="pqcs-canvas-box">
                <canvas id="pqcs-cv-1" aria-label="Animated encrypted connection comparing Classical versus Quantum attack on RSA/ECC and AES-256"></canvas>
              </div>
              <div class="pqcs-caption" id="pqcs-cap-1">
                <strong>Classical world:</strong> Brute-force probes bounce harmlessly off the RSA/ECC padlock while AES-256 shields your packets. Click <strong>Quantum (Shor's)</strong> above to see what snaps.
              </div>
            </div>
          </div>
          <div class="pqcs-foot">
            <button type="button" class="pqcs-btn" data-pqcs-goto="0">← Back to Start</button>
            <button type="button" class="pqcs-btn primary" data-pqcs-goto="2">Next: What quantum changes →</button>
          </div>
        </section>

        <!-- STEP 2: WHAT QUANTUM CHANGES (HARVEST NOW, DECRYPT LATER) -->
        <section class="pqcs-card" data-step="2" aria-labelledby="pqcs-h2">
          <div class="pqcs-grid">
            <div>
              <div class="pqcs-kicker">Harvest Now, Decrypt Later</div>
              <h2 class="pqcs-h" id="pqcs-h2">What quantum changes — before the hardware even exists</h2>
              <p class="pqcs-p">
                Attackers don't need a quantum computer today to hurt you. They can silently copy encrypted traffic off public networks
                <strong>right now</strong>, archive it cheaply, and unlock it years later once quantum hardware arrives.
              </p>
              <div class="pqcs-note">
                <b>Plain-English picture</b>
                Like stealing a locked safe today and stashing it in a warehouse until a master lockpick is invented. If the secrets inside still matter in 5–10 years, the risk already started.
              </div>
              <div class="pqcs-note">
                <b>Near-term legacy deadline: March 15, 2027</b>
                Legacy cryptography is shifting before quantum hardware arrives: starting <strong>March 15, 2027</strong>, Chrome intends to stop trusting website certificate chains using <strong>ECDSA P-256</strong> CA keys. Verify full certificate chains (including intermediates) in your inventory now.
              </div>
              <p class="pqcs-meta"><strong>Most exposed today:</strong> Healthcare records &nbsp;·&nbsp; R&amp;D &amp; IP &nbsp;·&nbsp; Financial &amp; government VPNs</p>
            </div>
            <div class="pqcs-stage">
              <div class="pqcs-stage-head">
                <span class="pqcs-cue">Drag the slider to test your data's exposure</span>
              </div>
              <div class="pqcs-canvas-box">
                <canvas id="pqcs-cv-2" aria-label="Animated Harvest Now Decrypt Later wiretap and vault timeline"></canvas>
              </div>
              <div class="pqcs-slider-box">
                <div class="pqcs-slider-top">
                  <label for="pqcs-shelf-slider">How long must this data stay confidential?</label>
                  <span class="pqcs-slider-val" id="pqcs-shelf-val">7 years</span>
                </div>
                <input type="range" id="pqcs-shelf-slider" min="1" max="15" value="7"/>
                <div class="pqcs-slider-ticks">
                  <span>1 yr (ephemeral)</span>
                  <span>7 yrs (enterprise)</span>
                  <span>15 yrs (healthcare / gov)</span>
                </div>
              </div>
              <div class="pqcs-verdict" id="pqcs-verdict"></div>
            </div>
          </div>
          <div class="pqcs-foot">
            <button type="button" class="pqcs-btn" data-pqcs-goto="1">← Today's math</button>
            <button type="button" class="pqcs-btn primary" data-pqcs-goto="3">Next: The new locks →</button>
          </div>
        </section>

        <!-- STEP 3: THE NEW LOCKS -->
        <section class="pqcs-card" data-step="3" aria-labelledby="pqcs-h3">
          <div class="pqcs-grid">
            <div>
              <div class="pqcs-kicker">Post-Quantum Standards</div>
              <h2 class="pqcs-h" id="pqcs-h3">The new locks quantum computers don't solve well</h2>
              <p class="pqcs-p">
                <strong>Post-Quantum Cryptography (PQC)</strong> runs as normal software and firmware on everyday routers, switches, firewalls, and laptops —
                no quantum hardware needed on your side.
              </p>
              <p class="pqcs-p">
                It swaps vulnerable factoring math for problems quantum algorithms have no shortcut for — primarily <strong>lattices</strong>,
                backed up by <strong>hash-based</strong> and <strong>code-based</strong> algorithms.
              </p>
              <div class="pqcs-note">
                <b>NIST workhorses &amp; the AI stress test</b>
                <strong>ML-KEM</strong> (FIPS 203) and <strong>ML-DSA</strong> (FIPS 204) remain the benchmarks — Anthropic's Nov 30, 2026 theoretical lattice shortcut is less efficient than existing tools at real key sizes (&gt;2<sup>1000</sup> quantum ops). Still, AI speeds up cryptanalysis, so the real goal is <strong>crypto agility</strong> and <strong>cryptographic diversity</strong> (pure + hybrid PQC across independent math families).
              </div>
              <p class="pqcs-meta"><strong>Cisco direction:</strong> Quantum-safe communications across the majority of Cisco's core portfolio by <strong>mid-2027</strong> (NIST &amp; CNSA 2.0 aligned), backed by IETF, OpenSSL Foundation, and Open Quantum Safe.</p>
            </div>
            <div class="pqcs-stage">
              <div class="pqcs-stage-head">
                <span class="pqcs-cue">Select a standard to inspect live</span>
                <div class="pqcs-seg" role="tablist" aria-label="PQC standards">
                  <button type="button" class="pqcs-seg-btn active" data-pqcs-lock="mlkem" role="tab" aria-selected="true">ML-KEM</button>
                  <button type="button" class="pqcs-seg-btn" data-pqcs-lock="mldsa" role="tab" aria-selected="false">ML-DSA</button>
                  <button type="button" class="pqcs-seg-btn" data-pqcs-lock="backups" role="tab" aria-selected="false">Hash &amp; Code</button>
                </div>
              </div>
              <div class="pqcs-canvas-box">
                <canvas id="pqcs-cv-3" aria-label="Animated comparison of retiring RSA/ECC locks versus quantum-resistant PQC standards"></canvas>
              </div>
              <div class="pqcs-caption" id="pqcs-cap-3">${LOCK_COPY.mlkem}</div>
            </div>
          </div>
          <div class="pqcs-foot">
            <button type="button" class="pqcs-btn" data-pqcs-goto="2">← What quantum changes</button>
            <button type="button" class="pqcs-btn primary" data-pqcs-goto="4">Next: What you can actually do →</button>
          </div>
        </section>

        <!-- STEP 4: WHAT YOU CAN ACTUALLY DO + LIVE CISCO PORTFOLIO BRIDGE -->
        <section class="pqcs-card" data-step="4" aria-labelledby="pqcs-h4">
          <div class="pqcs-grid">
            <div>
              <div class="pqcs-kicker">Actionable Takeaway</div>
              <h2 class="pqcs-h" id="pqcs-h4">What you can actually do right now</h2>
              <p class="pqcs-p">
                The math will keep evolving — your ability to respond is what you control. Migration alone isn't the goal; <strong>crypto agility</strong> is. Three immediate steps from Cisco's Dec 2026 guidance:
              </p>
              <ol class="pqcs-cta-list">
                <li><strong>Establish visibility:</strong> Build a cryptographic inventory (<strong>CBOM</strong> via Cisco IQ) and run a Quantum Readiness Assessment for a validated <strong>90-day execution plan</strong>.</li>
                <li><strong>Enhance resilience:</strong> Keep infrastructure current, prioritize platforms with a hardware root of trust, segment networks, and shield with <strong>Cisco Live Protect</strong>.</li>
                <li><strong>Prioritize crypto agility:</strong> Deploy pure and <strong>hybrid</strong> PQC capabilities so algorithms can switch without an architectural overhaul.</li>
              </ol>

              <div class="pqcs-stage" style="padding:14px 15px">
                <div class="pqcs-stage-head" style="margin-bottom:9px">
                  <span class="pqcs-cue">Test why Hybrid Mode stays safe</span>
                  <button type="button" class="pqcs-btn danger-outline" id="pqcs-hybrid-btn" style="padding:5px 11px;font-size:11.5px">Break Classical Lock</button>
                </div>
                <div class="pqcs-canvas-box compact" style="margin-bottom:9px">
                  <canvas id="pqcs-cv-4" aria-label="Animated dual-lock hybrid handshake diagram"></canvas>
                </div>
                <div class="pqcs-caption" id="pqcs-cap-4" style="font-size:12px;padding:9px 11px">
                  <strong>Two locks on one door:</strong> Both ECDH and ML-KEM protect the handshake. Click <strong>Break Classical Lock</strong> to see the door stay sealed.
                </div>
              </div>
            </div>

            <div class="pqcs-stage">
              <div class="pqcs-stage-head">
                <span class="pqcs-cue">Select a network layer to inspect</span>
              </div>
              <div class="pqcs-surfaces" role="tablist" aria-label="Four migration layers">
                ${Object.entries(SURFACE_META).map(([k, v], idx) => `
                  <button type="button" class="pqcs-surf-btn${idx === 0 ? " active" : ""}" data-pqcs-surf="${k}" role="tab" aria-selected="${idx === 0 ? "true" : "false"}">
                    <span class="pqcs-radio" aria-hidden="true"></span>
                    <span><strong>${v.label}</strong><span>${v.sub}</span></span>
                  </button>`).join("")}
              </div>
              <div class="pqcs-caption" id="pqcs-surf-detail">${SURFACE_META.certs.text}</div>

              <div class="pqcs-roadmap">
                <div class="pqcs-roadmap-head">
                  <span class="pqcs-cue">Click a Cisco family to open it in the Navigator</span>
                </div>
                <div class="pqcs-fam-chips" id="pqcs-fam-chips"></div>
                <div class="pqcs-roadmap-foot" id="pqcs-roadmap-foot"></div>
              </div>
            </div>
          </div>
          <div class="pqcs-foot">
            <button type="button" class="pqcs-btn" data-pqcs-goto="3">← The new locks</button>
            <button type="button" class="pqcs-btn primary" data-pqcs-goto="0">↺ Back to Start</button>
          </div>
        </section>
      </div>
    `;

    document.body.appendChild(ov);

    if (!el("pqcs-explainer-modal")) {
      const modal = document.createElement("div");
      modal.id = "pqcs-explainer-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "pqcs-explainer-title");
      modal.setAttribute("aria-hidden", "true");
      modal.innerHTML = `
        <div class="pqcs-explainer-shell">
          <div class="pqcs-explainer-head">
            <div class="pqcs-explainer-title" id="pqcs-explainer-title">
              <span class="dot" aria-hidden="true"></span>
              <span>AI Just Stress-Tested Post-Quantum Cryptography — Interactive Explainer (3:13)</span>
            </div>
            <div class="pqcs-explainer-head-actions">
              <button type="button" class="pqcs-util-btn" id="pqcs-explainer-share" title="Copy direct link to the PQC Explainer">Copy Link</button>
              <a class="pqcs-util-btn" href="pqc-explainer.html" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open in New Tab ↗</a>
              <button type="button" class="pqcs-close-btn" id="pqcs-explainer-close" title="Close Explainer (Esc)">✕ Close</button>
            </div>
          </div>
          <iframe id="pqcs-explainer-frame" class="pqcs-explainer-frame" title="Cisco Post-Quantum Cryptography Interactive Explainer" allow="autoplay; fullscreen" allowfullscreen src="about:blank"></iframe>
        </div>
      `;
      document.body.appendChild(modal);
    }

    bindEvents();
    updateShelfUI();
    renderCiscoFamilies();
  }

  function renderCiscoFamilies() {
    const chipsEl = el("pqcs-fam-chips");
    const footEl = el("pqcs-roadmap-foot");
    if (!chipsEl) return;
    const Q = window.__cpnPQC;
    const meta = SURFACE_META[state.surface] || SURFACE_META.certs;
    const ids = meta.families.filter(id => window.nodeById?.[id]);

    chipsEl.innerHTML = ids.map(id => {
      const node = window.nodeById[id];
      const st = Q?.status?.(id) || "none";
      const dotCls = st === "dec" ? "dec" : st === "2027" ? "y2027" : "assess";
      const stTip = Q?.STATUS_LABEL?.[st] || "";
      const name = node?.name || id;
      return `<button type="button" class="pqcs-fam-btn" data-pqcs-jump="${id}" title="${stTip} — click to inspect in Navigator">
        <span class="pqcs-fam-dot ${dotCls}" aria-hidden="true"></span>
        <span>${name}</span>
        <span aria-hidden="true" style="opacity:.65">↗</span>
      </button>`;
    }).join("");

    chipsEl.querySelectorAll("[data-pqcs-jump]").forEach(btn => {
      btn.addEventListener("click", () => {
        const famId = btn.dataset.pqcsJump;
        close();
        if (typeof window.applyViewLevel === "function") {
          window.applyViewLevel("families");
        }
        setTimeout(() => {
          if (typeof window.jumpTo === "function") window.jumpTo(famId);
        }, 120);
      });
    });

    if (footEl && Q) {
      footEl.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:5px">
          <span><span class="pqcs-fam-dot dec" style="display:inline-block;margin-right:4px"></span>Dec 2026 target</span>
          <span><span class="pqcs-fam-dot y2027" style="display:inline-block;margin-right:4px"></span>2027 target</span>
          <span><span class="pqcs-fam-dot assess" style="display:inline-block;margin-right:4px"></span>Assessment / Overview</span>
        </span><br/>
        Public Cisco roadmap as of ${Q.AS_OF} — majority of core portfolio targeting quantum-safe communications by mid-2027; support varies by model, release, and protocol.
        <a href="${Q.SOURCES.landing}" target="_blank" rel="noopener noreferrer">Cisco PQC Overview ↗</a> ·
        <a href="${Q.SOURCES.blogAiStressTest}" target="_blank" rel="noopener noreferrer">Cisco Blog: Don't Pause, Accelerate ↗</a> ·
        <a href="${Q.SOURCES.iqWhatsNew}" target="_blank" rel="noopener noreferrer">Cisco IQ Quantum Assessment ↗</a>`;
    }
  }

  function updateShelfUI() {
    const yrs = state.shelfYears;
    const total = 4 + yrs;
    const exposed = total > 10;
    const valEl = el("pqcs-shelf-val");
    const verEl = el("pqcs-verdict");
    if (valEl) valEl.textContent = yrs === 1 ? "1 year" : `${yrs} years`;
    if (verEl) {
      verEl.className = "pqcs-verdict" + (exposed ? "" : " low");
      verEl.innerHTML = exposed
        ? `<strong>Exposed today (4 yr upgrade + ${yrs} yr shelf life = ${total} yrs &gt; ~10 yr horizon):</strong> Traffic captured right now will still be sensitive when quantum hardware arrives. Migration must start before that hardware exists.`
        : `<strong>Lower harvest-now urgency (4 yr upgrade + ${yrs} yr shelf life = ${total} yrs &le; ~10 yr horizon):</strong> Short-lived sessions carry less immediate capture risk, though certificates and hardware still require multi-year planning.`;
    }
  }

  function goToStep(idx) {
    state.step = Math.max(0, Math.min(4, Number(idx) || 0));
    const ov = el("pqc-ov");
    if (!ov) return;
    ov.querySelectorAll(".pqcs-card").forEach((c, i) => c.classList.toggle("active", i === state.step));
    ov.querySelectorAll(".pqcs-step-btn").forEach((b, i) => {
      const on = i === state.step;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (state.showAll) {
      ov.querySelector(`.pqcs-card[data-step="${state.step}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      ov.scrollTo({ top: 0, behavior: "smooth" });
    }
    drawVisibleCanvases(0);
  }

  function bindEvents() {
    const ov = el("pqc-ov");
    ov.querySelectorAll("[data-pqcs-goto]").forEach(btn => {
      btn.addEventListener("click", () => goToStep(btn.dataset.pqcsGoto));
    });

    el("pqcs-close-btn")?.addEventListener("click", close);
    el("pqcs-explainer-btn")?.addEventListener("click", openExplainer);
    ov.querySelectorAll("[data-pqcs-open-explainer]").forEach(btn => {
      btn.addEventListener("click", openExplainer);
    });
    el("pqcs-explainer-close")?.addEventListener("click", closeExplainer);
    el("pqcs-explainer-modal")?.addEventListener("click", (e) => {
      if (e.target === el("pqcs-explainer-modal")) closeExplainer();
    });
    window.addEventListener("message", (e) => {
      if (e.data && e.data.type === "cpn-pqc-explainer-close" && state.explainerOpen) {
        closeExplainer();
      }
    });

    el("pqcs-all-btn")?.addEventListener("click", () => {
      state.showAll = !state.showAll;
      ov.classList.toggle("pqcs-all", state.showAll);
      const b = el("pqcs-all-btn");
      b.classList.toggle("on", state.showAll);
      b.textContent = state.showAll ? "Stepped View" : "View All";
      drawVisibleCanvases(0);
    });

    el("pqcs-share-btn")?.addEventListener("click", async () => {
      const shareUrl = window.__cpnDeepLink?.urlFor
        ? window.__cpnDeepLink.urlFor("pqc", state.step > 0 ? { step: state.step } : undefined)
        : (() => {
            const u = new URL(location.href);
            u.hash = "";
            u.searchParams.set("open", "pqc");
            if (state.step > 0) u.searchParams.set("step", String(state.step));
            else u.searchParams.delete("step");
            return u.toString();
          })();
      try {
        await navigator.clipboard.writeText(shareUrl);
        if (typeof window.showToast === "function") window.showToast("Copied Post-Quantum link");
        const b = el("pqcs-share-btn");
        if (b) { b.textContent = "Copied ✓"; setTimeout(() => { b.textContent = "Copy Link"; }, 1600); }
      } catch (_) {
        if (typeof window.showToast === "function") window.showToast("Share URL: ?open=pqc" + (state.step > 0 ? `&step=${state.step}` : ""));
      }
    });

    el("pqcs-explainer-share")?.addEventListener("click", async () => {
      const shareUrl = window.__cpnDeepLink?.urlFor
        ? window.__cpnDeepLink.urlFor("pqc-explainer")
        : (() => {
            const u = new URL(location.href);
            u.hash = "";
            u.search = "";
            u.searchParams.set("open", "pqc-explainer");
            return u.toString();
          })();
      try {
        await navigator.clipboard.writeText(shareUrl);
        if (typeof window.showToast === "function") window.showToast("Copied PQC Explainer link");
        const b = el("pqcs-explainer-share");
        if (b) { b.textContent = "Copied ✓"; setTimeout(() => { b.textContent = "Copy Link"; }, 1600); }
      } catch (_) {
        if (typeof window.showToast === "function") window.showToast("Share URL: ?open=pqc-explainer");
      }
    });

    // Step 1 attacker toggle
    const setQuantum = (on) => {
      state.quantumOn = on;
      if (on) {
        state.shorFlash = 1;
        state.sparks = Array.from({ length: 14 }, (_, i) => {
          const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
          return { x: 0, y: 0, vx: Math.cos(ang) * (55 + Math.random() * 55), vy: Math.sin(ang) * (45 + Math.random() * 50), life: 1 };
        });
      }
      el("pqcs-btn-classical")?.classList.toggle("active", !on);
      const qb = el("pqcs-btn-quantum");
      qb?.classList.toggle("active", on);
      qb?.classList.toggle("danger", on);
      const cap = el("pqcs-cap-1");
      if (cap) {
        cap.innerHTML = on
          ? "<strong>Quantum world (Shor's algorithm):</strong> AES-256 itself holds firm, but snapping the RSA/ECC handshake lock lets the attacker extract the session key right off the wire."
          : "<strong>Classical world:</strong> Brute-force probes bounce harmlessly off the RSA/ECC padlock while AES-256 shields your packets. Click <strong>Quantum (Shor's)</strong> above to see what snaps.";
      }
      drawVisibleCanvases(0);
    };
    el("pqcs-btn-classical")?.addEventListener("click", () => setQuantum(false));
    el("pqcs-btn-quantum")?.addEventListener("click", () => setQuantum(true));

    // Step 2 slider
    el("pqcs-shelf-slider")?.addEventListener("input", (e) => {
      state.shelfYears = Number(e.target.value) || 7;
      updateShelfUI();
      drawVisibleCanvases(0);
    });

    // Step 3 lock family tabs
    ov.querySelectorAll("[data-pqcs-lock]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.lockTab = btn.dataset.pqcsLock;
        ov.querySelectorAll("[data-pqcs-lock]").forEach(b => {
          const on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        const cap = el("pqcs-cap-3");
        if (cap) cap.innerHTML = LOCK_COPY[state.lockTab] || "";
        drawVisibleCanvases(0);
      });
    });

    // Step 4 hybrid door test
    el("pqcs-hybrid-btn")?.addEventListener("click", () => {
      state.hybridBroken = !state.hybridBroken;
      if (state.hybridBroken) state.hybridFlash = 1;
      const b = el("pqcs-hybrid-btn");
      if (b) b.textContent = state.hybridBroken ? "Restore Classical Lock" : "Break Classical Lock";
      const cap = el("pqcs-cap-4");
      if (cap) {
        cap.innerHTML = state.hybridBroken
          ? "<strong>Door stays sealed!</strong> Even after a quantum computer cracks ECDH, the NIST ML-KEM lock still protects the session key."
          : "<strong>Two locks on one door:</strong> Both ECDH and ML-KEM protect the handshake. Click <strong>Break Classical Lock</strong> to see the door stay sealed.";
      }
      drawVisibleCanvases(0);
    });

    // Step 4 migration layer radios
    ov.querySelectorAll("[data-pqcs-surf]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.surface = btn.dataset.pqcsSurf;
        ov.querySelectorAll("[data-pqcs-surf]").forEach(b => {
          const on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        const det = el("pqcs-surf-detail");
        if (det) det.innerHTML = SURFACE_META[state.surface]?.text || "";
        renderCiscoFamilies();
      });
    });

    // Keyboard shortcuts when overlay is open
    document.addEventListener("keydown", (e) => {
      if (!state.open) return;
      if (state.explainerOpen) {
        if (e.key === "Escape") { e.preventDefault(); closeExplainer(); }
        return;
      }
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (state.showAll || e.target?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); goToStep(state.step + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goToStep(state.step - 1); }
    });

    document.addEventListener("visibilitychange", () => {
      if (!state.open) return;
      if (document.hidden) stopLoop();
      else startLoop();
    });
  }

  // ==========================================================================
  // ANIMATED CANVAS RENDERERS (GPU-clean 2D canvas, <= 1.5 DPR, 60fps cap)
  // ==========================================================================
  function prepCanvas(canvasId) {
    const cv = el(canvasId);
    if (!cv) return null;
    const rect = cv.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 40 || rect.height < 40) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
      cv.width = Math.floor(w * dpr);
      cv.height = Math.floor(h * dpr);
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h, light: isLight() };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawPadlock(ctx, cx, cy, color, broken) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    // Shackle
    ctx.beginPath();
    if (broken) {
      ctx.arc(cx + 3, cy - 12, 9, Math.PI, Math.PI * 1.88);
    } else {
      ctx.arc(cx, cy - 10, 9, Math.PI, 0);
      ctx.lineTo(cx + 9, cy - 3);
      ctx.moveTo(cx - 9, cy - 10);
      ctx.lineTo(cx - 9, cy - 3);
    }
    ctx.stroke();
    // Body
    ctx.fillStyle = broken ? "rgba(255,0,127,0.22)" : "rgba(2,200,255,0.20)";
    roundRect(ctx, cx - 14, cy - 3, 28, 22, 5);
    ctx.fill();
    ctx.stroke();
    if (broken) {
      ctx.strokeStyle = "#ff8cc8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 3);
      ctx.lineTo(cx - 5, cy + 7);
      ctx.lineTo(cx + 3, cy + 9);
      ctx.lineTo(cx - 1, cy + 19);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.lineTo(cx, cy + 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Step 0: Live flowing network ribbon (Hero visual motion)
  function drawStep0(t) {
    const p = prepCanvas("pqcs-cv-0");
    if (!p) return;
    const { ctx, w, h, light } = p;
    const cy = h * 0.52;
    const txt = light ? "#07182d" : "#eef6fc";
    const sub = light ? "#52667a" : "#8da6c2";

    // Subtle grid backdrop
    ctx.strokeStyle = light ? "rgba(10,96,255,0.06)" : "rgba(2,200,255,0.07)";
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }

    // Three encrypted lanes
    const lanes = [cy - 30, cy, cy + 30];
    lanes.forEach((y, idx) => {
      ctx.strokeStyle = idx === 1 ? "rgba(2,200,255,0.42)" : "rgba(10,96,255,0.28)";
      ctx.lineWidth = idx === 1 ? 2.2 : 1.4;
      ctx.beginPath(); ctx.moveTo(86, y); ctx.lineTo(w - 86, y); ctx.stroke();

      // Animated encrypted packets
      for (let k = 0; k < 4; k++) {
        const prog = ((t * (0.24 + idx * 0.05) + k * 0.25 + idx * 0.13) % 1);
        const px = 92 + prog * (w - 184);
        const col = prog > 0.52 ? "#2dce5c" : "#02c8ff";
        ctx.fillStyle = col;
        roundRect(ctx, px - 8, y - 4, 16, 8, 4);
        ctx.fill();
      }
    });

    // Center Upgrade Prism Gate
    const gx = w * 0.5;
    ctx.save();
    ctx.fillStyle = light ? "#f0f7ff" : "#08172e";
    ctx.strokeStyle = "#02c8ff";
    ctx.lineWidth = 1.8;
    roundRect(ctx, gx - 58, cy - 46, 116, 92, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = txt;
    ctx.font = "800 11.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PQC UPGRADE", gx, cy - 12);
    ctx.fillStyle = "#02c8ff";
    ctx.font = "700 10.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("ML-KEM · ML-DSA", gx, cy + 6);
    ctx.fillStyle = "#2dce5c";
    ctx.font = "700 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("Quantum-Safe Traffic", gx, cy + 26);
    ctx.restore();

    // Endpoints
    const drawNode = (x, label, sublbl) => {
      ctx.fillStyle = light ? "#edf3fa" : "#0d1d36";
      ctx.strokeStyle = light ? "rgba(7,24,45,0.22)" : "rgba(140,210,255,0.34)";
      ctx.lineWidth = 1.4;
      roundRect(ctx, x - 36, cy - 34, 72, 68, 12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = txt;
      ctx.font = "700 11px CiscoSansTT, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, x, cy - 2);
      ctx.fillStyle = sub;
      ctx.font = "600 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText(sublbl, x, cy + 14);
    };
    drawNode(48, "Today", "RSA / ECC");
    drawNode(w - 48, "Future", "PQC Ready");
  }

  // Step 1: Animated Two-Lock Wire + Shor's Algorithm Attack
  function drawStep1(t, dt) {
    const p = prepCanvas("pqcs-cv-1");
    if (!p) return;
    const { ctx, w, h, light } = p;
    const txt = light ? "#07182d" : "#f5f9ff";
    const sub = light ? "#52667a" : "#9db2cc";
    const q = state.quantumOn;

    const leftX = 56, rightX = w - 56;
    const boxW = Math.min(286, w - 210);
    const boxX = (w - boxW) / 2;
    const topY = 26, topH = 88;
    const botY = 136, botH = 86;

    // Wires
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = q ? "rgba(255,0,127,0.55)" : "rgba(2,200,255,0.55)";
    ctx.beginPath(); ctx.moveTo(leftX + 36, topY + 44); ctx.lineTo(boxX, topY + 44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(boxX + boxW, topY + 44); ctx.lineTo(rightX - 36, topY + 44); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "rgba(45,206,92,0.70)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(leftX + 36, botY + 43); ctx.lineTo(boxX, botY + 43); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(boxX + boxW, botY + 43); ctx.lineTo(rightX - 36, botY + 43); ctx.stroke();

    // Animated packets along AES tunnel
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.34 + i * 0.25) % 1;
      const px = leftX + 40 + u * (rightX - leftX - 80);
      if (px < boxX - 4 || px > boxX + boxW + 4) {
        ctx.fillStyle = "#2dce5c";
        ctx.beginPath(); ctx.arc(px, botY + 43, 3.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Animated probes hitting Top Lock
    if (!q) {
      // Classical brute-force dots bouncing off
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.55 + i * 0.33) % 1;
        const py = u < 0.5 ? (u * 2) * (topY - 2) : topY - 2 - (u - 0.5) * 26;
        const px = boxX + boxW * (0.35 + i * 0.16) + (u > 0.5 ? (i - 1) * (u - 0.5) * 40 : 0);
        ctx.fillStyle = "rgba(148,163,184,0.75)";
        ctx.beginPath(); ctx.arc(px, Math.max(6, py), 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Quantum interference wave pulsing straight into RSA/ECC padlock!
      const lockCx = boxX + 36;
      ctx.strokeStyle = "#ff007f";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let y = 4; y <= topY + 20; y += 3) {
        const wave = Math.sin(y * 0.38 - t * 14) * 7;
        if (y === 4) ctx.moveTo(lockCx + wave, y);
        else ctx.lineTo(lockCx + wave, y);
      }
      ctx.stroke();

      // Flying stolen golden key pulse along top wire
      const ku = (t * 0.45) % 1;
      const kx = boxX + boxW + ku * (rightX - 40 - (boxX + boxW));
      ctx.fillStyle = "#ff9000";
      ctx.beginPath(); ctx.arc(kx, topY + 44, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Endpoints
    const drawEnd = (cx, title, sublbl) => {
      ctx.fillStyle = light ? "#edf3fa" : "#0d1d36";
      ctx.strokeStyle = light ? "rgba(7,24,45,0.22)" : "rgba(140,210,255,0.34)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx - 38, h * 0.5 - 38, 76, 76, 12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = txt;
      ctx.font = "700 11px CiscoSansTT, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(title, cx, h * 0.5 - 2);
      ctx.fillStyle = sub;
      ctx.font = "600 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText(sublbl, cx, h * 0.5 + 14);
    };
    drawEnd(leftX, "Your Device", "Laptop / Router");
    drawEnd(rightX, "Server", "HTTPS / VPN");

    // TOP BOX: RSA / ECC
    ctx.fillStyle = q ? "rgba(255,0,127,0.13)" : "rgba(2,200,255,0.10)";
    ctx.strokeStyle = q ? "#ff007f" : "#02c8ff";
    ctx.lineWidth = 1.8;
    roundRect(ctx, boxX, topY, boxW, topH, 12);
    ctx.fill(); ctx.stroke();
    drawPadlock(ctx, boxX + 36, topY + 46, q ? "#ff007f" : "#02c8ff", q);

    ctx.textAlign = "left";
    ctx.fillStyle = txt;
    ctx.font = "800 12.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("1. Key Exchange (RSA / ECC)", boxX + 66, topY + 30);
    ctx.fillStyle = sub;
    ctx.font = "600 10.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(q ? "Shor's cracks key -> session exposed!" : "Establishes trust & session key", boxX + 66, topY + 48);

    // Status pill
    ctx.fillStyle = q ? "rgba(255,0,127,0.25)" : "rgba(2,200,255,0.22)";
    roundRect(ctx, boxX + 66, topY + 58, q ? 116 : 94, 20, 10);
    ctx.fill();
    ctx.fillStyle = q ? (light ? "#be185d" : "#ff8cc8") : (light ? "#0a60ff" : "#02c8ff");
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(q ? "BROKEN BY SHOR" : "SAFE TODAY", boxX + 76, topY + 71.5);

    // Crack sparks on toggle
    if (state.sparks.length) {
      state.sparks.forEach(sp => {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 1.8;
        if (sp.life > 0) {
          ctx.fillStyle = `rgba(255,110,184,${sp.life.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(boxX + 36 + sp.x, topY + 46 + sp.y, 2.6 * sp.life, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      state.sparks = state.sparks.filter(s => s.life > 0);
    }

    // BOTTOM BOX: AES-256
    ctx.fillStyle = "rgba(45,206,92,0.10)";
    ctx.strokeStyle = "#2dce5c";
    ctx.lineWidth = 1.8;
    roundRect(ctx, boxX, botY, boxW, botH, 12);
    ctx.fill(); ctx.stroke();

    // Shield icon
    const sx = boxX + 36, sy = botY + 43;
    ctx.fillStyle = "rgba(45,206,92,0.22)";
    ctx.strokeStyle = "#2dce5c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16);
    ctx.lineTo(sx + 14, sy - 10);
    ctx.lineTo(sx + 14, sy + 1);
    ctx.quadraticCurveTo(sx + 14, sy + 14, sx, sy + 18);
    ctx.quadraticCurveTo(sx - 14, sy + 14, sx - 14, sy + 1);
    ctx.lineTo(sx - 14, sy - 10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy + 1); ctx.lineTo(sx - 1, sy + 5); ctx.lineTo(sx + 7, sy - 4);
    ctx.stroke();

    ctx.fillStyle = txt;
    ctx.font = "800 12.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("2. Data Tunnel (AES-256)", boxX + 66, botY + 30);
    ctx.fillStyle = sub;
    ctx.font = "600 10.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("Scrambles bulk network traffic", boxX + 66, botY + 48);
    ctx.fillStyle = "rgba(45,206,92,0.22)";
    roundRect(ctx, boxX + 66, botY + 58, 108, 20, 10);
    ctx.fill();
    ctx.fillStyle = light ? "#167a36" : "#6be892";
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("STILL RESILIENT", boxX + 76, botY + 71.5);
  }

  // Step 2: Animated Harvest Now, Decrypt Later Wire-Tap & Vault Timeline
  function drawStep2(t) {
    const p = prepCanvas("pqcs-cv-2");
    if (!p) return;
    const { ctx, w, h, light } = p;
    const txt = light ? "#07182d" : "#f5f9ff";
    const sub = light ? "#52667a" : "#9db2cc";
    const yrs = state.shelfYears;
    const exposed = (4 + yrs) > 10;

    // Top live wire
    const wireY = 44;
    ctx.strokeStyle = "rgba(2,200,255,0.45)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(126, wireY); ctx.lineTo(w - 126, wireY); ctx.stroke();
    ctx.setLineDash([]);

    // Live packets moving across wire
    const tapX = Math.round(w * 0.40);
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.28 + i * 0.25) % 1;
      const px = 130 + u * (w - 260);
      ctx.fillStyle = "#02c8ff";
      roundRect(ctx, px - 6, wireY - 4, 12, 8, 3);
      ctx.fill();
    }

    // Wire endpoints
    const drawMini = (x, title, sublbl) => {
      ctx.fillStyle = light ? "#edf3fa" : "#0d1d36";
      ctx.strokeStyle = light ? "rgba(7,24,45,0.2)" : "rgba(140,210,255,0.32)";
      ctx.lineWidth = 1.4;
      roundRect(ctx, x, 20, 112, 48, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = txt;
      ctx.font = "700 11px CiscoSansTT, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(title, x + 56, 41);
      ctx.fillStyle = sub;
      ctx.font = "600 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText(sublbl, x + 56, 56);
    };
    drawMini(14, "Encrypted Traffic", "VPN / HTTPS today");
    drawMini(w - 126, "Destination", "No alarm raised");

    // Silent Tap Conduit -> Vault
    const vaultX = tapX + 40;
    const vaultY = 82;
    const vaultW = w - vaultX - 16;
    const vaultH = 56;
    ctx.strokeStyle = "#ff9000";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tapX, wireY);
    ctx.lineTo(tapX, vaultY + 28);
    ctx.lineTo(vaultX - 4, vaultY + 28);
    ctx.stroke();
    ctx.fillStyle = "#ff9000";
    ctx.beginPath(); ctx.arc(tapX, wireY, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = "800 9.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SILENT TAP", tapX, 24);

    // Animated cloned packet traveling down tap conduit
    for (let k = 0; k < 2; k++) {
      const cu = (t * 0.45 + k * 0.5) % 1;
      const distV = vaultY + 28 - wireY;
      const distH = vaultX - tapX;
      const totalD = distV + distH;
      const d = cu * totalD;
      const cx = d < distV ? tapX : tapX + (d - distV);
      const cy = d < distV ? wireY + d : vaultY + 28;
      ctx.fillStyle = "#ff9000";
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Vault Box
    const pulse = exposed ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    ctx.fillStyle = exposed ? `rgba(255,0,127,${(0.11 + pulse * 0.08).toFixed(2)})` : "rgba(255,144,0,0.12)";
    ctx.strokeStyle = exposed ? "#ff007f" : "#ff9000";
    ctx.lineWidth = 1.8;
    roundRect(ctx, vaultX, vaultY, vaultW, vaultH, 11);
    ctx.fill(); ctx.stroke();

    // Small vault padlock
    drawPadlock(ctx, vaultX + 28, vaultY + 30, exposed ? "#ff007f" : "#ff9000", exposed);
    ctx.textAlign = "left";
    ctx.fillStyle = txt;
    ctx.font = "800 11.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(exposed ? "Vault Unlocked While Still Secret!" : "Recorded Traffic Vault", vaultX + 52, vaultY + 25);
    ctx.fillStyle = sub;
    ctx.font = "600 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(exposed ? "Archived packets readable on Quantum Day" : "Copied today · expires before unlock", vaultX + 52, vaultY + 42);

    // Bottom Timeline
    const axisY = 198;
    const x0 = 20, x1 = w - 20;
    const span = x1 - x0;
    const qX = x0 + span * (10 / 15);
    const migW = span * (4 / 15);
    const shelfW = Math.min(x1 - (x0 + migW + 2), span * (yrs / 15));

    ctx.strokeStyle = light ? "rgba(7,24,45,0.18)" : "rgba(140,210,255,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, axisY); ctx.lineTo(x1, axisY); ctx.stroke();

    // Bars
    ctx.fillStyle = "#0a60ff";
    roundRect(ctx, x0, axisY - 16, migW, 13, 4);
    ctx.fill();
    ctx.fillStyle = exposed ? "#ff007f" : "#2dce5c";
    roundRect(ctx, x0 + migW + 2, axisY - 16, shelfW, 13, 4);
    ctx.fill();

    // Labels
    ctx.font = "700 9.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = light ? "#0a60ff" : "#6bb0ff";
    ctx.fillText("Upgrade (~4y)", x0 + migW / 2, axisY - 22);
    ctx.fillStyle = exposed ? (light ? "#be185d" : "#ff7ec2") : (light ? "#167a36" : "#6be892");
    ctx.fillText(`Secret shelf life (${yrs}y)`, x0 + migW + 2 + shelfW / 2, axisY - 22);

    // Quantum threshold vertical line
    ctx.strokeStyle = "#ff007f";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(qX, axisY - 34); ctx.lineTo(qX, axisY + 12); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = sub;
    ctx.font = "700 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Today (Yr 0)", x0, axisY + 24);
    ctx.fillStyle = "#ff007f";
    ctx.textAlign = "center";
    ctx.fillText("Quantum Hardware (~Yr 10)", qX, axisY + 24);
    ctx.fillStyle = sub;
    ctx.textAlign = "right";
    ctx.fillText("Yr 15+", x1, axisY + 24);
  }

  // Step 3: Animated Old Shortcut vs New Quantum-Resistant Lock
  function drawStep3(t) {
    const p = prepCanvas("pqcs-cv-3");
    if (!p) return;
    const { ctx, w, h, light } = p;
    const txt = light ? "#07182d" : "#f5f9ff";
    const sub = light ? "#52667a" : "#9db2cc";
    const tab = state.lockTab;

    const pad = 16;
    const leftW = Math.floor(w * 0.38);
    const rightX = pad + leftW + 38;
    const rightW = w - rightX - pad;
    const boxY = 18, boxH = h - 36;

    // LEFT: Retiring Lock (Shor slice animation)
    ctx.fillStyle = "rgba(255,0,127,0.07)";
    ctx.strokeStyle = "rgba(255,0,127,0.45)";
    ctx.lineWidth = 1.6;
    roundRect(ctx, pad, boxY, leftW, boxH, 14);
    ctx.fill(); ctx.stroke();

    const lcx = pad + leftW / 2;
    ctx.textAlign = "center";
    ctx.fillStyle = light ? "#be185d" : "#ff7ec2";
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("RETIRING LOCK", lcx, boxY + 24);
    ctx.fillStyle = txt;
    ctx.font = "800 14px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(tab === "mlkem" ? "RSA / ECDH" : tab === "mldsa" ? "RSA / ECDSA" : "Single-Math Bet", lcx, boxY + 44);

    // Factoring circles + animated quantum laser slicing through
    const cy = boxY + boxH * 0.54;
    ctx.fillStyle = "rgba(255,0,127,0.14)";
    ctx.strokeStyle = "#ff007f";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(lcx - 28, cy, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(lcx + 28, cy, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = txt;
    ctx.font = "800 11px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("P", lcx - 28, cy + 4);
    ctx.fillText("Q", lcx + 28, cy + 4);
    ctx.fillStyle = "#ff7ec2";
    ctx.fillText("×", lcx, cy + 4);

    // Animated slicing pulse
    const sliceU = (t * 0.7) % 1;
    const sx0 = lcx - 56, sy0 = cy + 24, sx1 = lcx + 56, sy1 = cy - 24;
    ctx.strokeStyle = "rgba(255,0,127,0.38)";
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ff007f";
    ctx.beginPath();
    ctx.arc(sx0 + (sx1 - sx0) * sliceU, sy0 + (sy1 - sy0) * sliceU, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = light ? "#be185d" : "#ff7ec2";
    ctx.font = "700 10.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("Quantum shortcut breaks it", lcx, boxY + boxH - 18);

    // Center Arrow
    const ax = pad + leftW + 8;
    ctx.strokeStyle = "#02c8ff";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(ax, h / 2); ctx.lineTo(ax + 18, h / 2); ctx.stroke();
    ctx.fillStyle = "#02c8ff";
    ctx.beginPath(); ctx.moveTo(ax + 16, h / 2 - 6); ctx.lineTo(ax + 26, h / 2); ctx.lineTo(ax + 16, h / 2 + 6); ctx.fill();

    // RIGHT: New NIST PQC Lock
    ctx.fillStyle = "rgba(2,200,255,0.09)";
    ctx.strokeStyle = "#02c8ff";
    ctx.lineWidth = 1.8;
    roundRect(ctx, rightX, boxY, rightW, boxH, 14);
    ctx.fill(); ctx.stroke();

    const rcx = rightX + rightW / 2;
    ctx.fillStyle = light ? "#0a60ff" : "#02c8ff";
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(
      tab === "mlkem" ? "NIST FIPS 203 · LATTICE" : tab === "mldsa" ? "NIST FIPS 204 · LATTICE" : "CRYPTO-AGILITY BACKUPS",
      rcx, boxY + 24
    );
    ctx.fillStyle = txt;
    ctx.font = "800 14px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(
      tab === "mlkem" ? "ML-KEM (Key Encapsulation)" : tab === "mldsa" ? "ML-DSA (Digital Signatures)" : "Hash-Based & Code-Based",
      rcx, boxY + 44
    );

    if (tab === "mlkem") {
      // Animated noisy lattice grid with quantum probes deflecting!
      const gx0 = rcx - 80, gy0 = boxY + 70;
      ctx.strokeStyle = "rgba(2,200,255,0.28)";
      ctx.lineWidth = 1.1;
      for (let r = 0; r < 4; r++) {
        const y = gy0 + r * 24;
        ctx.beginPath(); ctx.moveTo(gx0 - r * 5, y); ctx.lineTo(gx0 + 150 - r * 5, y); ctx.stroke();
      }
      for (let c = 0; c < 5; c++) {
        const x = gx0 + c * 36;
        ctx.beginPath(); ctx.moveTo(x, gy0); ctx.lineTo(x - 16, gy0 + 74); ctx.stroke();
      }
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = "#02c8ff";
          ctx.beginPath(); ctx.arc(gx0 + c * 36 - r * 5, gy0 + r * 24, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Hidden target secret offset gently pulsing
      const tx = rcx + 16, ty = gy0 + 34;
      const rad = 8 + Math.sin(t * 4) * 2.5;
      ctx.strokeStyle = "#ff9000";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(tx, ty, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ff9000";
      ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill();

      // Deflected quantum probe bouncing off left border of grid
      const pu = (t * 0.85) % 1;
      const px = pu < 0.5 ? (rightX + 12 + pu * 2 * 40) : (rightX + 52 - (pu - 0.5) * 2 * 24);
      const py = pu < 0.5 ? (gy0 + 36) : (gy0 + 36 - (pu - 0.5) * 2 * 26);
      ctx.fillStyle = "#ff007f";
      ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
    } else if (tab === "mldsa") {
      // Animated Certificate & Firmware Seal Verification conveyor
      const y = boxY + boxH * 0.55;
      ctx.strokeStyle = "rgba(2,200,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rightX + 26, y); ctx.lineTo(rightX + rightW - 26, y); ctx.stroke();

      // Center Seal Verifier
      ctx.fillStyle = "rgba(45,206,92,0.16)";
      ctx.strokeStyle = "#2dce5c";
      ctx.lineWidth = 2;
      roundRect(ctx, rcx - 32, y - 30, 64, 60, 12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = light ? "#167a36" : "#6be892";
      ctx.font = "800 10.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText("ML-DSA", rcx, y - 4);
      ctx.fillText("SEAL ✓", rcx, y + 12);

      for (let i = 0; i < 3; i++) {
        const u = (t * 0.30 + i * 0.33) % 1;
        const px = rightX + 34 + u * (rightW - 68);
        const passed = px > rcx;
        ctx.fillStyle = passed ? "#2dce5c" : "#02c8ff";
        roundRect(ctx, px - 12, y - 8, 24, 16, 4);
        ctx.fill();
      }
    } else {
      // Hash Tree + Code-Based dual blocks with animated verification cascade
      const midY = boxY + boxH * 0.55;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      // Hash tree left
      const hx = rcx - 56;
      ctx.fillStyle = "rgba(2,200,255,0.12)";
      ctx.strokeStyle = "#02c8ff";
      ctx.lineWidth = 1.5;
      roundRect(ctx, hx - 46, midY - 34, 92, 68, 10);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx, midY - 18); ctx.lineTo(hx - 20, midY + 4);
      ctx.moveTo(hx, midY - 18); ctx.lineTo(hx + 20, midY + 4);
      ctx.stroke();
      ctx.fillStyle = "#02c8ff";
      ctx.beginPath(); ctx.arc(hx, midY - 18, 4.5 + pulse * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx - 20, midY + 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + 20, midY + 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = txt;
      ctx.font = "700 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText("SLH-DSA (Hash)", hx, midY + 24);

      // Code-based right
      const cx2 = rcx + 56;
      ctx.fillStyle = "rgba(45,206,92,0.12)";
      ctx.strokeStyle = "#2dce5c";
      roundRect(ctx, cx2 - 48, midY - 34, 96, 68, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = light ? "#167a36" : "#6be892";
      ctx.font = "800 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(Math.sin(t * 2) > 0 ? "1011 · 010" : "0110 · 101", cx2, midY - 4);
      ctx.fillStyle = sub;
      ctx.font = "600 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText("+ error noise", cx2, midY + 10);
      ctx.fillStyle = txt;
      ctx.font = "700 9.5px CiscoSansTT, -apple-system, sans-serif";
      ctx.fillText("Code-Based", cx2, midY + 24);
    }

    ctx.fillStyle = light ? "#167a36" : "#6be892";
    ctx.font = "700 10.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("No quantum shortcut · runs on normal CPUs", rcx, boxY + boxH - 18);
  }

  // Step 4: Animated Dual-Lock Hybrid Door
  function drawStep4(t) {
    const p = prepCanvas("pqcs-cv-4");
    if (!p) return;
    const { ctx, w, h, light } = p;
    const txt = light ? "#07182d" : "#f5f9ff";
    const broken = state.hybridBroken;

    const pad = 12;
    const lockW = Math.floor((w - 148) / 2);
    const lockH = h - 36;
    const y0 = 18;

    // Animated stream behind locks proving traffic keeps flowing safely
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.35 + i * 0.25) % 1;
      const px = 14 + u * (w - 28);
      ctx.fillStyle = "rgba(45,206,92,0.55)";
      ctx.beginPath(); ctx.arc(px, h - 9, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Lock 1: Classical ECDH
    const x1 = pad;
    ctx.fillStyle = broken ? "rgba(255,0,127,0.14)" : "rgba(10,96,255,0.14)";
    ctx.strokeStyle = broken ? "#ff007f" : "#0a60ff";
    ctx.lineWidth = 1.8;
    roundRect(ctx, x1, y0, lockW, lockH, 11);
    ctx.fill(); ctx.stroke();
    drawPadlock(ctx, x1 + 28, y0 + lockH / 2 + 2, broken ? "#ff007f" : "#5ea2ff", broken);
    ctx.textAlign = "left";
    ctx.fillStyle = txt;
    ctx.font = "800 11.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("Classical ECDH", x1 + 50, y0 + lockH / 2 - 4);
    ctx.fillStyle = broken ? (light ? "#be185d" : "#ff8cc8") : "#5ea2ff";
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText(broken ? "BROKEN" : "LOCKED", x1 + 50, y0 + lockH / 2 + 13);

    // Plus sign
    ctx.textAlign = "center";
    ctx.fillStyle = light ? "#52667a" : "#9db2cc";
    ctx.font = "800 18px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("+", x1 + lockW + 13, y0 + lockH / 2 + 6);

    // Lock 2: NIST ML-KEM
    const x2 = x1 + lockW + 26;
    const glow = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(2,200,255,${(0.11 + glow * 0.07).toFixed(2)})`;
    ctx.strokeStyle = "#02c8ff";
    ctx.lineWidth = 1.8;
    roundRect(ctx, x2, y0, lockW, lockH, 11);
    ctx.fill(); ctx.stroke();
    drawPadlock(ctx, x2 + 28, y0 + lockH / 2 + 2, "#02c8ff", false);
    ctx.textAlign = "left";
    ctx.fillStyle = txt;
    ctx.font = "800 11.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("NIST ML-KEM", x2 + 50, y0 + lockH / 2 - 4);
    ctx.fillStyle = light ? "#0a60ff" : "#02c8ff";
    ctx.font = "800 10px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("HOLDING FIRM", x2 + 50, y0 + lockH / 2 + 13);

    // Door Status Shield
    const x3 = x2 + lockW + 14;
    const w3 = w - x3 - pad;
    ctx.fillStyle = "rgba(45,206,92,0.16)";
    ctx.strokeStyle = "#2dce5c";
    ctx.lineWidth = 1.9;
    roundRect(ctx, x3, y0, w3, lockH, 11);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = light ? "#167a36" : "#6be892";
    ctx.font = "800 16px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("✓", x3 + w3 / 2, y0 + lockH / 2 - 4);
    ctx.font = "800 9.5px CiscoSansTT, -apple-system, sans-serif";
    ctx.fillText("DOOR SAFE", x3 + w3 / 2, y0 + lockH / 2 + 15);
  }

  function drawVisibleCanvases(dt) {
    if (!state.open) return;
    const t = state.t;
    if (state.showAll || state.step === 0) drawStep0(t);
    if (state.showAll || state.step === 1) drawStep1(t, dt);
    if (state.showAll || state.step === 2) drawStep2(t);
    if (state.showAll || state.step === 3) drawStep3(t);
    if (state.showAll || state.step === 4) drawStep4(t);
  }

  function tick(now) {
    if (!state.open || document.hidden) {
      state.rafId = 0;
      return;
    }
    state.rafId = requestAnimationFrame(tick);
    if (state.lastFrameMs && now - state.lastFrameMs < 15.5) return;
    const dt = state.lastFrameMs ? Math.min(0.05, (now - state.lastFrameMs) / 1000) : 0.016;
    state.lastFrameMs = now;
    if (!reducedMotion()) state.t += dt;
    drawVisibleCanvases(dt);
  }

  function startLoop() {
    if (!state.open || document.hidden || state.rafId) return;
    state.lastFrameMs = 0;
    drawVisibleCanvases(0);
    if (!reducedMotion()) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.lastFrameMs = 0;
  }

  function open(opts = {}) {
    mountDOM();
    // Mutual exclusion with other standalone overlays
    window.__cpnSolutionsUI?.closeOverlay?.();
    window.__cpnWorlds3D?.close?.();
    window.__cpnSimulator?.close?.();
    window.__cpnTimeMachine?.close?.();
    window.CPN_RefreshTimeline?.close?.();
    window.CPN_AcquisitionTimeline?.close?.();
    window.closeGuidedWizard?.(false);

    const ov = el("pqc-ov");
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
    document.body.classList.add("pqc-open");
    el("pqc-btn")?.classList.add("active");
    el("pqc-btn")?.setAttribute("aria-pressed", "true");
    state.open = true;
    if (typeof opts.step === "number") goToStep(opts.step);
    renderCiscoFamilies();
    startLoop();
  }

  function openExplainer() {
    mountDOM();
    if (!state.open) open({ step: 0 });
    const modal = el("pqcs-explainer-modal");
    const frame = el("pqcs-explainer-frame");
    if (!modal || !frame) return;
    const v = encodeURIComponent(window.__CPN_BUILD || "1");
    frame.src = `pqc-explainer.html?embed=1&v=${v}`;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    state.explainerOpen = true;
    stopLoop();
  }

  function closeExplainer() {
    if (!state.explainerOpen) return;
    state.explainerOpen = false;
    const modal = el("pqcs-explainer-modal");
    const frame = el("pqcs-explainer-frame");
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
    if (frame) frame.src = "about:blank";
    if (state.open) startLoop();
  }

  function close() {
    if (state.explainerOpen) closeExplainer();
    if (!state.open) return;
    state.open = false;
    stopLoop();
    const ov = el("pqc-ov");
    if (ov) {
      ov.classList.remove("open");
      ov.setAttribute("aria-hidden", "true");
    }
    document.body.classList.remove("pqc-open");
    el("pqc-btn")?.classList.remove("active");
    el("pqc-btn")?.setAttribute("aria-pressed", "false");
  }

  function wireLauncher() {
    const btn = el("pqc-btn");
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => (state.open ? close() : open()));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireLauncher);
  } else {
    wireLauncher();
  }
  window.addEventListener("resize", () => {
    if (state.open) drawVisibleCanvases(0);
  });

  window.__cpnPqcStudio = {
    open,
    close,
    goToStep,
    openExplainer,
    closeExplainer,
    isOpen: () => state.open,
    isExplainerOpen: () => state.explainerOpen
  };
})();
