/* Curated CC-BY-4.0 Cisco 3D GLB hardware catalog for Portfolio Navigator sidebar.
 * 27 real Cisco PBR .glb models covering 46 products & 11 families.
 * Models sourced from Danbyte Device Library (Christian Rose, CC-BY-4.0):
 * https://danbyte.net/library/cisco/
 */
(function () {
  "use strict";

  const PRESETS = {
    rack: {
      studio:  { theta: 0.56, phi: 1.24, dist: 2.8 },
      front:   { theta: 0.0,  phi: 1.52, dist: 2.5 },
      rear:    { theta: Math.PI + 0.42, phi: 1.32, dist: 2.75 },
      closeup: { theta: 0.22, phi: 1.44, dist: 1.35 }
    },
    ap: {
      studio:  { theta: 0.52, phi: 1.28, dist: 3.55 },
      front:   { theta: 0.0,  phi: 1.52, dist: 3.45 },
      rear:    { theta: Math.PI + 0.35, phi: 1.46, dist: 3.5 },
      closeup: { theta: 0.42, phi: 1.48, dist: 2.05 }
    },
    compact: {
      studio:  { theta: 0.54, phi: 1.22, dist: 2.75 },
      front:   { theta: 0.0,  phi: 1.52, dist: 2.5 },
      rear:    { theta: Math.PI + 0.38, phi: 1.34, dist: 2.7 },
      closeup: { theta: 0.2,  phi: 1.42, dist: 1.38 }
    }
  };

  function m(file, preset, label) {
    return {
      url: "assets/models-3d/" + file,
      preset: preset || "rack",
      angles: PRESETS[preset || "rack"] || PRESETS.rack,
      label: label || file.replace(/\.glb$/i, ""),
      credit: "Christian Rose / Danbyte Device Library (CC-BY-4.0)",
      creditUrl: "https://danbyte.net/library/cisco/"
    };
  }

  const PRODUCTS = {
    // Catalyst Access & Meraki Campus Switches
    "c9200":      m("C9200-48P.glb", "rack", "Catalyst 9200-48P"),
    "c9200l":     m("C9200L-48P-4X.glb", "rack", "Catalyst 9200L-48P-4X"),
    "c9300":      m("C9300-48P.glb", "rack", "Catalyst 9300-48P"),
    "c9300x":     m("C9300-48U.glb", "rack", "Catalyst 9300-48U"),
    "c9300m":     m("C9300-48P.glb", "rack", "Catalyst 9300-M"),
    "c9350":      m("C9300-48U.glb", "rack", "Catalyst C9350 / 9300"),
    "ms390":      m("C9300-48U.glb", "rack", "Meraki MS390 (Catalyst Hardware)"),
    "c3650":      m("WS-C3650-48PD.glb", "rack", "Catalyst 3650-48PD"),
    "c3850":      m("WS-C3650-48PD.glb", "rack", "Catalyst 3850 / 3650"),

    // Catalyst Core Switches
    "c9500":      m("C9500-40X.glb", "rack", "Catalyst 9500-40X"),
    "c9500x":     m("C9500-48Y4C.glb", "rack", "Catalyst 9500-48Y4C"),

    // Catalyst & Meraki Wireless Access Points + Controller (Wi-Fi 6 / 6E / 7)
    "c9115":          m("C9120AXI-E.glb", "ap", "Catalyst 9115 / 9120AX"),
    "c9117":          m("C9120AXI-E.glb", "ap", "Catalyst 9117 / 9120AX"),
    "c9120":          m("C9120AXI-E.glb", "ap", "Catalyst 9120AXI"),
    "c9130":          m("C9130AXI-E.glb", "ap", "Catalyst 9130AXI"),
    "c9136":          m("C9136I-E.glb", "ap", "Catalyst 9136I"),
    "c9162":          m("CW9166I-E.glb", "ap", "Catalyst 9162I / CW9166I"),
    "cw9162":         m("CW9166I-E.glb", "ap", "Cisco CW9162I / CW9166I"),
    "c9164":          m("CW9166I-E.glb", "ap", "Catalyst 9164I / CW9166I"),
    "cw9164":         m("CW9166I-E.glb", "ap", "Cisco CW9164I / CW9166I"),
    "c9166":          m("CW9166I-E.glb", "ap", "Catalyst CW9166I"),
    "cw9166":         m("CW9166I-E.glb", "ap", "Cisco CW9166I"),
    "c9172":          m("CW9172I.glb", "ap", "Cisco Wireless CW9172I"),
    "c9174":          m("CW9174I.glb", "ap", "Cisco Wireless CW9174I"),
    "c9176":          m("CW9176I.glb", "ap", "Cisco Wireless CW9176I"),
    "cw9176i":        m("CW9176I.glb", "ap", "Cisco CW9176I"),
    "cw9176d1":       m("CW9176D1.glb", "ap", "Cisco CW9176D1"),
    "c9178":          m("CW9178I.glb", "ap", "Cisco Wireless CW9178I"),
    "cw9178i":        m("CW9178I.glb", "ap", "Cisco CW9178I"),
    "campus-gateway": m("C9800-L-C.glb", "compact", "Catalyst 9800-L Wireless Controller"),

    // Secure Routers, Catalyst 8000 WAN & ISR
    "sr-8100":      m("C8231-G2.glb", "compact", "Cisco 8100 / 8231-G2 Secure Router"),
    "sr-8200":      m("C8235-G2.glb", "rack", "Cisco 8235-G2 Secure Router"),
    "c8235-g2-mx":  m("C8235-G2.glb", "rack", "Cisco C8235-G2-MX"),
    "sr-8300":      m("C8300-2N2S-4T2X.glb", "rack", "Catalyst 8300-2N2S-4T2X"),
    "c8355-g2-mx":  m("C8300-2N2S-4T2X.glb", "rack", "Cisco 8300 Series"),
    "c8000":        m("C8200-1N-4T.glb", "rack", "Catalyst 8200-1N-4T"),
    "isr-2900":     m("2911-ISR.glb", "rack", "Cisco 2911 ISR"),

    // Industrial Ethernet
    "ie3300":     m("IE-3100-8P2C-E.glb", "compact", "Catalyst IE3100 / IE3300"),
    "ie3400":     m("IE-3100-8P2C-E.glb", "compact", "Catalyst IE3100 / IE3400"),
    "ie3500":     m("IE-3100-8P2C-E.glb", "compact", "Catalyst IE3100 / IE3500"),
    "ie9300":     m("IE-9310-16P8S4X-E.glb", "rack", "Catalyst IE9310"),

    // Secure Firewall / Firepower 1000 Series
    "ftd-1010":   m("FPR1010-NGFW-K9.glb", "compact", "Firepower 1010 NGFW"),
    "ftd-1120":   m("FPR1120-NGFW-K9.glb", "rack", "Firepower 1120 NGFW"),
    "ftd-1140":   m("FPR1140-NGFW-K9.glb", "rack", "Firepower 1140 NGFW"),
    "ftd-1150":   m("FPR1140-NGFW-K9.glb", "rack", "Firepower 1140 / 1150")
  };

  const FAMILIES = {
    "catalyst-access":   m("C9300-48P.glb", "rack", "Catalyst 9300-48P"),
    "catalyst-core":     m("C9500-48Y4C.glb", "rack", "Catalyst 9500-48Y4C"),
    "catalyst-wireless": m("CW9178I.glb", "ap", "Cisco Wireless CW9178I"),
    "meraki-wireless":   m("CW9176I.glb", "ap", "Cisco CW9176I"),
    "meraki-switches":   m("C9300-48U.glb", "rack", "Meraki MS390 / Catalyst 9300-M"),
    "secure-routers":    m("C8235-G2.glb", "rack", "Cisco 8235-G2 Secure Router"),
    "isr-routers":       m("2911-ISR.glb", "rack", "Cisco ISR Router"),
    "wan-routers":       m("C8300-2N2S-4T2X.glb", "rack", "Catalyst 8300 Edge"),
    "sdwan":             m("C8300-2N2S-4T2X.glb", "rack", "Catalyst 8300 SD-WAN Edge"),
    "industrial-eth":    m("IE-9310-16P8S4X-E.glb", "rack", "Catalyst IE9310"),
    "sf-branch":         m("FPR1120-NGFW-K9.glb", "rack", "Firepower 1120 NGFW")
  };

  const BIM_BASE = "https://www.bimobject.com/en/cisco/product/";
  const OFFICIAL_3D_LINKS = {
    "room-bar":        BIM_BASE + "cisco-webex-room-bar",
    "room-bar-byod":   BIM_BASE + "cisco-webex-room-bar",
    "room-bar-pro":    BIM_BASE + "cisco-webex-room-bar-pro",
    "board-pro-55":    BIM_BASE + "cisco-board-pro-55",
    "board-pro-75":    BIM_BASE + "cisco-board-pro-75",
    "board-pro-g3-55": BIM_BASE + "cisco-board-pro-55",
    "board-pro-g3-75": BIM_BASE + "cisco-board-pro-75",
    "room-kit-eqx":    BIM_BASE + "Cisco-Room-Kit-EQX",
    "desk":            BIM_BASE + "cisco-webex-desk",
    "desk-pro":        BIM_BASE + "cisco-webex-desk-pro",
    "desk-pro-g2":     BIM_BASE + "cisco-webex-desk-pro",
    "room-navigator":  BIM_BASE + "cisco-webex-room-navigator-table",
    "table-mic-pro":   BIM_BASE + "cisco-webex-table-microphone-pro",
    "table-mic":       BIM_BASE + "cisco-webex-table-microphone-pro",
    "ceiling-mic-pro": BIM_BASE + "cisco-ceiling-mic-pro",
    "ceiling-mic":     BIM_BASE + "cisco-ceiling-mic-pro"
  };

  window.CPN_3D_CATALOG = {
    PRODUCTS,
    FAMILIES,
    OFFICIAL_3D_LINKS,
    WORKSPACE_DESIGNER_URL: "https://designer.cisco.com/",
    get(id, kind) {
      if (!id) return null;
      return kind === "node" ? (FAMILIES[id] || null) : (PRODUCTS[id] || null);
    },
    getOfficial3DLinks(id) {
      const out = [];
      const bim = id ? OFFICIAL_3D_LINKS[id] : null;
      if (bim) out.push({ label: "Official 3D / CAD ↗", url: bim, title: "View official Cisco 3D / BIM object on BIMobject" });
      out.push({ label: "3D Room Designer ↗", url: "https://designer.cisco.com/", title: "Explore Cisco rooms in 3D via Cisco Workspace Designer" });
      return out;
    }
  };
})();
