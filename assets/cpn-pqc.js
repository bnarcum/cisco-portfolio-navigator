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

  const AS_OF = "December 7, 2026";
  const SOURCES = {
    // Cisco's PQC overview page links the roadmap PDF. The PDF URL itself
    // returned 404 when checked (Dec 7, 2026), so link the overview instead.
    landing: "https://www.cisco.com/site/us/en/about/why-cisco/secure-networking/post-quantum-cryptography.html",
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
    ]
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
      : `<p class="pqc-iq-line" style="margin:0 0 6px">Cisco IQ assesses the post-quantum readiness of supported devices.</p>`;
    return `<div class="p-sec pqc-sec" data-pqc-status="${st}">
      <div class="p-sec-t">Post-quantum (PQC) readiness</div>
      <span class="pqc-chip pqc-${st}">${esc(STATUS_LABEL[st])}</span>
      ${body}
      <p class="pqc-iq-line">Check your own devices: <a href="${SOURCES.iqWhatsNew}" target="_blank" rel="noopener noreferrer">Cisco IQ Quantum Readiness Assessment ↗</a>. Supported platforms and Cisco IQ Link telemetry apply.</p>
      <p class="pqc-note">As of ${AS_OF}. Portfolio-level targets from Cisco's public roadmap; support varies by model, release, and protocol. Roadmap may change. <a href="${SOURCES.landing}" target="_blank" rel="noopener noreferrer">Cisco PQC overview (links roadmap) ↗</a> · <a href="${SOURCES.nsaFaq}" target="_blank" rel="noopener noreferrer">NSA CNSA 2.0 FAQ ↗</a> (National Security Systems: new acquisitions from Jan 1, 2027; non-compliant equipment phased out by Dec 31, 2030).</p>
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

  window.__cpnPQC = {
    AS_OF,
    SOURCES,
    ROADMAP,
    NOTES,
    STATUS_LABEL,
    status,
    matches,
    panelHtml,
    productHtml
  };
})();
