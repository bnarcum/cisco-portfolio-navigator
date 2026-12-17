/**
 * Post-quantum (PQC) readiness layer — PUBLIC Cisco sources only.
 *
 * Every entry below is quoted or closely paraphrased from a public Cisco or
 * NSA document listed in SOURCES. Nothing here comes from internal material.
 * Roadmap items are targets, not product guarantees: support varies by model,
 * release, protocol, and deployment mode (per Cisco's own PQC FAQ).
 *
 * window.__cpnPQC:
 *   ROADMAP        family id -> [{ when, row, text }]   (Cisco public roadmap)
 *   NOTES          product id -> { text, sourceUrl }    (explicit product facts)
 *   status(id)     'dec' | '2027' | 'assess' | 'none'
 *   matches(id, q) search helper for PQC terms
 *   panelHtml(id)  family detail-panel block ('' when nothing to show)
 *   productHtml(id) product detail-panel note ('' when none)
 */
(function () {
  "use strict";

  const AS_OF = "December 17, 2026";
  const SOURCES = {
    // Cisco's PQC overview page links the roadmap PDF. The PDF URL itself
    // returned 404 when checked (Dec 7, 2026), so link the overview instead.
    landing: "https://www.cisco.com/site/us/en/about/why-cisco/secure-networking/post-quantum-cryptography.html",
    blogAiStressTest: "https://blogs.cisco.com/security/ai-just-stress-tested-post-quantum-cryptography-dont-pause-accelerate",
    macsecGuide: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/sec-crypto/macsec/macsec-encryption-configuration-guide/macsec-encryption.html",
    iqWhatsNew: "https://www.cisco.com/c/en/us/support/docs/cx/cisco-iq/onboarding-guide/cx225783-cisco-iq-what-s-new.html",
    iqWebinar: "https://www.cisco.com/c/en/us/customer-success/video/webinar/cisco-iq-fundamentals-turning-insights-into-action.html",
    iqWhitePaper: "https://www.cisco.com/c/en/us/services/collateral/beyond-crypto-quantum-safe-migration-wp.html",
    secureRouterFaq: "https://www.cisco.com/c/en/us/products/collateral/networking/sdwan-routers/8000-secure-routers/8000-secure-router-pqc-faq.html",
    sshGuide: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/security-vpn/security-vpn/pqc-for-ssh.html",
    nsaFaq: "https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0_FAQ_.PDF"
  };

  const STATUS_LABEL = {
    dec: "Roadmap: Dec 2026 target",
    "2027": "Roadmap: 2027 target",
    assess: "Assessment tool",
    none: "Not on public PQC roadmap yet"
  };

  // Row labels and wording follow the public roadmap. Where the roadmap is
  // portfolio-level (e.g. "EN Switching (IOS-XE)"), the panel says so.
  const ROADMAP = {
    "secure-routers": [
      { when: "Dec 2026", row: "EN Routing (IOS-XE)", text: "IKEv2 IPsec, DMVPN, FlexVPN, SD-WAN IPsec, MACsec, SSH, TLS" },
      { when: "Jun 2027", row: "EN Routing (IOS-XE)", text: "TLS, DTLS, authentication capabilities" },
      { when: "Cisco Live US 2026", row: "Planned launches", text: "Secure Router 8131H, 8151H-C, 8211, 8221, 8221L, 8225, 8650; Cisco 8255 Secure Router Node (Unified Edge)" }
    ],
    "sdwan": [
      { when: "Dec 2026", row: "EN Routing (IOS-XE)", text: "SD-WAN IPsec" }
    ],
    "wan-routers": [
      { when: "Dec 2026", row: "Internet Infrastructure (IOS-XR)", text: "SSH, TLS, MACsec (EAP-TLS), TLS/DTLS clients for TACACS, RADIUS, syslog. Platforms: Cisco 8000, NCS 5700 (excluding NCS 57C3), NCS 540 (excluding listed SKUs)" },
      { when: "Jun 2027", row: "Internet Infrastructure (IOS-XR)", text: "TLS clients: gRPC, http-client" },
      { when: "Aug 2027", row: "Internet Infrastructure (IOS-XR)", text: "SSH on ASR 9000, NCS 540 (listed SKUs), NCS 560, NCS 55xx, NCS 57C3" }
    ],
    "catalyst-access": [
      { when: "Dec 2026", row: "EN Switching (IOS-XE)", text: "IPsec, MACsec, SSH, TLS" },
      { when: "Jun 2027", row: "EN Switching (IOS-XE)", text: "TLS, additional use cases" },
      { when: "Cisco Live US 2026", row: "Planned products", text: "C9350 Fixed Access Switches" }
    ],
    "catalyst-core": [
      { when: "Dec 2026", row: "EN Switching (IOS-XE)", text: "IPsec, MACsec, SSH, TLS" },
      { when: "Jun 2027", row: "EN Switching (IOS-XE)", text: "TLS, additional use cases" },
      { when: "Cisco Live US 2026", row: "Planned products", text: "C9550 Fixed Core Switches" }
    ],
    "catalyst-wireless": [
      { when: "Dec 2026", row: "Wireless (IOS-XE)", text: "IPsec, MACsec, SSH, TLS" },
      { when: "Jun 2027", row: "Wireless (IOS-XE)", text: "Over-the-air PQC with security profiles 16 and 18 (coming early January 2027); DTLS for RADSec, TACACS, LDAP, CAPWAP, VXLAN; additional TLS 1.3 applications" },
      { when: "Cisco Live US 2026", row: "Future shipments", text: "CW9800H1, CW9800H1-MCG, CW9800H2, CW9800M, CW9800L, CW9800L-MCG" }
    ],
    "industrial-eth": [
      { when: "Dec 2026", row: "IIoT (IOS-XE)", text: "IKEv2 IPsec, MACsec, SSH, TLS" }
    ],
    "nexus": [
      { when: "Dec 2026", row: "Data Center (Nexus OS)", text: "SSH" },
      { when: "Jun 2027", row: "Data Center (Nexus OS)", text: "MACsec" },
      { when: "Cisco Live US 2026", row: "Planned products", text: "N9300 Fixed Switch (P200 based)" }
    ],
    "nexus-dashboard": [
      { when: "Jun 2027", row: "Data Center (Nexus Dashboard)", text: "SSH" }
    ],
    "aci": [
      { when: "Jun 2027", row: "Data Center (ACI)", text: "SSH (rescue user access); TLS (HTTPS/API)" }
    ],
    "sf-branch": [
      { when: "Jun 2027", row: "Security: Firewall", text: "IPsec, SSH and TLS decryption" },
      { when: "Cisco Live US 2026", row: "Firewalls & VPNs", text: "Future PQC SKUs for 1200, 3100, 4200 and 6100" }
    ],
    "sf-enterprise": [
      { when: "Jun 2027", row: "Security: Firewall", text: "IPsec, SSH and TLS decryption" },
      { when: "Cisco Live US 2026", row: "Firewalls & VPNs", text: "Future PQC SKUs for 1200, 3100, 4200 and 6100" }
    ],
    "secure-client": [
      { when: "Jun 2027", row: "Security: Cisco Secure Client", text: "IPsec" }
    ],
    "ise": [
      { when: "Jun 2027", row: "Security: ISE", text: "RADIUS, EAP, TACACS, HTTPS (critical services), LDAPS, IPsec, SSH" }
    ],
    "duo": [
      { when: "Jun 2027", row: "Security: Duo", text: "TLS with fallback options for systems not yet updated in customer environments" }
    ],
    "meraki-mx": [
      { when: "Jun 2027", row: "Meraki Dashboard", text: "TLS implemented in Secure OS, NGINX, and Envoy Gateway" }
    ],
    "meraki-switches": [
      { when: "Jun 2027", row: "Meraki Dashboard", text: "TLS implemented in Secure OS, NGINX, and Envoy Gateway" }
    ],
    "meraki-wireless": [
      { when: "Jun 2027", row: "Meraki Dashboard", text: "TLS implemented in Secure OS, NGINX, and Envoy Gateway" }
    ],
    "thousandeyes": [
      { when: "Jun 2027", row: "ThousandEyes", text: "TLS for agent communications and APIs/application access; PQC-enabled signing for embedded agents" }
    ],
    "splunk": [
      { when: "Dec 2026", row: "Splunk", text: "Hybrid PQC capabilities for all DoD IL5 authorized Splunk Cloud offerings" },
      { when: "Jun 2027", row: "Splunk", text: "Secure management communications" }
    ],
    "webex-app": [
      { when: "Dec 2026", row: "Collaboration", text: "TLS and MLS for Webex App and Devices supporting end-to-end encrypted meetings" }
    ],
    // Cisco's PQC overview includes these areas in the plan. It does not
    // publish a dated roadmap row for them.
    "secure-access": [],
    "umbrella": []
  };

  // Four capabilities from Cisco's public PQC overview. Titles are Cisco's.
  const CAPABILITIES = [
    { title: "Boot with trust", text: "Verify the software infrastructure starts with. Supported platforms validate signed code at boot. Check hardware and release requirements for PQC boot and software-signature support." },
    { title: "Keep communications confidential", text: "Protect long-lived data on priority connections. Supported Cisco routers have documented support for hybrid post-quantum key establishment. Confirm platform, release, and deployment, then verify the mode actually negotiated." },
    { title: "Assess and prioritize", text: "Identify long-lived data, critical systems, and cryptographic dependencies. Weigh findings for supported Cisco equipment against business priorities, and account for inventory outside the assessment scope." },
    { title: "Modernize in phases", text: "Plan supported software updates and selective hardware refresh. Test interoperability and policy continuity, confirm the protection in place, and track progress before expanding adoption." }
  ];

  const CAVEAT = "Support for one model or function does not establish support across a product family. Separate released capabilities from roadmap plans, then confirm the platform, release, protocol, deployment mode, and the cryptographic mode observed in operation.";

  const FAQ = [
    "There is no agreed arrival date for a quantum computer capable of breaking today's public-key cryptography. Prioritize information that must remain confidential for years.",
    "NIST has published FIPS 203 (ML-KEM) for key establishment and FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) for digital signatures. These standards do not set one deadline for every organization.",
    "AI-assisted research (Nov 30, 2026) described a theoretical quantum shortcut targeting lattice math behind ML-KEM and ML-DSA, but it requires over 2^1000 quantum operations and poses no practical threat at standardized key sizes. On Dec 2, 2026, NSA, CISA, and ONCD reinforced that organizations should accelerate—not pause—PQC migration.",
    "Legacy certificate trust is shifting ahead of quantum hardware: starting March 15, 2027, Chrome intends to stop trusting website certificate chains relying on ECDSA P-256 CA keys. Use a cryptographic inventory to verify full certificate chains (including intermediates).",
    "Where supported, hybrid key establishment combines post-quantum and classical methods. Support and negotiation vary by product, protocol, and configuration.",
    "Migration alone is not the goal—crypto agility is: building cryptographic diversity (pure and hybrid PQC) so algorithms can be switched as AI and quantum research evolve, backed by timely updates, hardware root of trust, segmentation, and Cisco Live Protect.",
    "Some changes may be available through supported software updates; others may require hardware prerequisites or refresh.",
    "Boot-integrity evidence alone does not prove that a post-quantum signature was checked."
  ];

  const ROUTING = "Share sensitive information between offices, branches, and data centers. Include the routers and connections carrying it.";
  const FIREWALL = "Connect remote employees and sites while controlling access. Include the firewall and VPN connections in the plan.";
  const SWITCHING = "Keep employees and business systems connected. Check how campus switches verify the software they run.";
  const WIRELESS = "Include wireless controllers and the connections used to manage them. This family lists access points; controller and management-connection support is a separate check.";
  const DATACENTER = "Connect the systems that run your applications. Plan for the network and management connections the data center relies on.";
  const SASE = "Bring networking and security into one access plan for users, sites, and cloud applications. Include the connections and identities behind it.";
  const SASE_UNDATED = SASE + " Cisco's overview includes this area in the plan and does not publish a dated roadmap row for it.";

  const WHY = {
    "secure-routers": ROUTING,
    "sdwan": ROUTING,
    "wan-routers": ROUTING,
    "sf-branch": FIREWALL,
    "sf-enterprise": FIREWALL,
    "secure-client": FIREWALL,
    "catalyst-access": SWITCHING,
    "catalyst-core": SWITCHING,
    "meraki-switches": SWITCHING,
    "catalyst-wireless": WIRELESS,
    "meraki-wireless": WIRELESS,
    "nexus": DATACENTER,
    "nexus-dashboard": DATACENTER,
    "aci": DATACENTER,
    "duo": SASE,
    "ise": SASE,
    "secure-access": SASE_UNDATED,
    "umbrella": SASE_UNDATED,
    "cisco-iq": "Identify long-lived data, critical systems, and cryptographic dependencies via CBOM visibility, bridge to a validated 90-day execution plan, and account for inventory outside the assessment scope."
  };

  // Product-level facts that Cisco documents for a specific model.
  const NOTES = {
    "sr-8100": { text: "Cisco documents PQC configuration for SSH on this platform from IOS XE 26.1 (autonomous mode).", sourceUrl: SOURCES.sshGuide },
    "sr-8200": { text: "Cisco documents PQC configuration for SSH on this platform from IOS XE 26.1 (autonomous mode).", sourceUrl: SOURCES.sshGuide },
    "sr-8300": { text: "Cisco documents PQC configuration for SSH on this platform from IOS XE 26.1 (autonomous mode).", sourceUrl: SOURCES.sshGuide },
    "sr-8400": { text: "Cisco documents PQC configuration for SSH on this platform from IOS XE 26.1 (autonomous mode).", sourceUrl: SOURCES.sshGuide },
    "sr-8500": { text: "Cisco documents PQC configuration for SSH on this platform from IOS XE 26.1 (autonomous mode).", sourceUrl: SOURCES.sshGuide },
    "c9350": { text: "Cisco documents post-quantum MACsec key establishment (ML-KEM) on this switch from IOS XE 26.1.1.", sourceUrl: SOURCES.macsecGuide }
  };

  // Families Cisco IQ assesses for quantum readiness (public scope).
  const IQ_ASSESS = ["cisco-iq"];

  function esc(s) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function status(famId) {
    if (IQ_ASSESS.includes(famId)) return "assess";
    const items = ROADMAP[famId] || [];
    if (items.some(i => i.when === "Dec 2026")) return "dec";
    if (items.some(i => /2027/.test(i.when))) return "2027";
    return "none";
  }

  function hasPqcInfo(famId) {
    return !!ROADMAP[famId] || IQ_ASSESS.includes(famId);
  }

  function matches(famId, q) {
    const s = String(q || "").toLowerCase();
    if (!/quantum|pqc|cryptograph/.test(s)) return false;
    return hasPqcInfo(famId);
  }

  function panelHtml(famId) {
    if (!hasPqcInfo(famId)) return "";
    const st = status(famId);
    const items = ROADMAP[famId] || [];
    const rows = items.map(i =>
      `<li><b>${esc(i.when)}</b> · ${esc(i.row)}: ${esc(i.text)}</li>`
    ).join("");
    const body = items.length
      ? `<ul class="pqc-list">${rows}</ul>`
      : (IQ_ASSESS.includes(famId)
        ? `<p class="pqc-iq-line" style="margin:0 0 6px">Cisco IQ assesses the post-quantum readiness of supported devices.</p>`
        : "");
    const why = WHY[famId] ? `<p class="pqc-iq-line" style="margin:0 0 8px">${esc(WHY[famId])}</p>` : "";
    const caps = `<ul class="pqc-list">${CAPABILITIES.map(c => `<li><b>${esc(c.title)}.</b> ${esc(c.text)}</li>`).join("")}</ul>`;
    return `<div class="p-sec pqc-sec" data-pqc-status="${st}">
      <div class="p-sec-t">Post-quantum (PQC) readiness</div>
      <span class="pqc-chip pqc-${st}">${esc(STATUS_LABEL[st])}</span>
      ${why}
      ${caps}
      <p class="pqc-note" style="margin-top:0">${esc(CAVEAT)}</p>
      ${body}
      <ul class="pqc-list">${FAQ.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <p class="pqc-iq-line">Check your own devices: <a href="${SOURCES.iqWhatsNew}" target="_blank" rel="noopener noreferrer">Cisco IQ Quantum Readiness Assessment ↗</a> (CBOM cryptographic visibility + prioritized 90-day execution plan). Supported platforms and Cisco IQ Link telemetry apply.</p>
      <p class="pqc-note">As of ${AS_OF}. Portfolio-level targets from Cisco's public roadmap (majority of core portfolio targeting quantum-safe communications by mid-2027); support varies by model, release, and protocol. Roadmap may change. <a href="${SOURCES.landing}" target="_blank" rel="noopener noreferrer">Cisco PQC overview ↗</a> · <a href="${SOURCES.blogAiStressTest}" target="_blank" rel="noopener noreferrer">Cisco Security Blog: Don't Pause, Accelerate (Dec 2026) ↗</a> · <a href="${SOURCES.nsaFaq}" target="_blank" rel="noopener noreferrer">NSA CNSA 2.0 FAQ ↗</a> (National Security Systems: new acquisitions from Jan 1, 2027; non-compliant equipment phased out by Dec 31, 2030).</p>
    </div>`;
  }

  function productHtml(productId) {
    const n = NOTES[productId];
    if (!n) return "";
    return `<div class="p-sec pqc-sec">
      <div class="p-sec-t">Post-quantum (PQC)</div>
      <p class="pqc-iq-line" style="margin:0">${esc(n.text)} <a href="${n.sourceUrl}" target="_blank" rel="noopener noreferrer">Source ↗</a></p>
      <p class="pqc-note">As of ${AS_OF}. Support varies by release and deployment mode.</p>
    </div>`;
  }

  function injectStyle() {
    if (document.getElementById("cpn-pqc-style")) return;
    const st = document.createElement("style");
    st.id = "cpn-pqc-style";
    st.textContent = `
      .pqc-sec .pqc-chip{display:inline-block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;
        padding:3px 9px;border-radius:999px;border:1px solid rgba(2,200,255,.45);background:rgba(2,200,255,.12);color:#b8f0ff;margin:0 0 8px}
      .pqc-sec .pqc-2027{background:rgba(124,58,237,.16);border-color:rgba(167,139,250,.5);color:#ddd6fe}
      .pqc-sec .pqc-none,.pqc-sec .pqc-assess{background:rgba(148,163,184,.12);border-color:rgba(148,163,184,.4);color:#cbd5e1}
      .pqc-list{margin:0 0 8px;padding-left:16px;font-size:11.5px;line-height:1.45}
      .pqc-list li{margin-bottom:5px}
      .pqc-iq-line{font-size:11.5px;line-height:1.45;margin:6px 0 0}
      .pqc-note{font-size:10.5px;color:var(--muted);line-height:1.45;margin:8px 0 0}
      .pqc-sec a{color:#9fdcff}`;
    document.head.appendChild(st);
  }
  injectStyle();

  const pqcProblem = window.__cpnProblems?.getProblem?.("pqc-readiness");
  if (pqcProblem) pqcProblem.guide = { capabilities: CAPABILITIES, faq: FAQ };

  window.__cpnPQC = {
    AS_OF,
    SOURCES,
    ROADMAP,
    CAPABILITIES,
    FAQ,
    WHY,
    NOTES,
    STATUS_LABEL,
    status,
    matches,
    panelHtml,
    productHtml
  };
})();
