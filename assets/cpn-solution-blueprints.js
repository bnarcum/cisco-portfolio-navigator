/**
 * Curated, architecturally accurate 3D solution blueprints + live event simulations
 * for all 31 Cisco outcomes.
 *
 * Every blueprint defines:
 *   - stages[]: 3 or 4 left-to-right architectural tiers (max 3 nodes per tier)
 *     each with `label`, `explain` (concise educational walkthrough copy), and `nodes[]`
 *   - flows[]: realistic directional flows ({ from, to, plane: "data" | "policy" | "telemetry", label })
 *   - sim: tailored live interactive event simulation ({ btn, threat, defenderStage, withHud, beforeHud })
 */
(function () {
  "use strict";

  const PLANE_META = {
    data: { id: "data", label: "Traffic / Data", color: "#02c8ff" },
    policy: { id: "policy", label: "Control & Policy", color: "#a855f7" },
    telemetry: { id: "telemetry", label: "Telemetry & Assurance", color: "#f59e0b" }
  };

  const BLUEPRINTS = {
    "branch-app-experience": {
      sim: {
        btn: "Simulate ISP Brownout",
        threat: "ISP Brownout · 18% Packet Loss",
        defenderStage: 1,
        withHud: "SD-WAN steered around brownout · ThousandEyes isolated ISP hop · 0 dropped sessions",
        beforeHud: "Traffic stuck on degraded ISP · SaaS & Webex freeze · No shared hop evidence"
      },
      stages: [
        { label: "Branch Edge", explain: "Branch routers (Cisco 8000, ISR, or Meraki MX) classify SaaS, voice, and Webex flows at line rate before packets leave the site.", nodes: ["secure-routers", "isr-routers", "meraki-mx"] },
        { label: "SD-WAN & SSE", explain: "Cisco SD-WAN steers critical apps around brownouts while Cisco Secure Access inspects cloud-bound traffic without hair-pinning to a data center.", nodes: ["sdwan", "secure-access"] },
        { label: "Assurance & Apps", explain: "ThousandEyes continuously probes underlay, ISP, and SaaS hops so NetOps proves the exact failing hop in minutes instead of hours.", nodes: ["thousandeyes", { env: "saas-apps", label: "SaaS & Cloud Apps", sub: "M365 · Webex · Private", icon: "cloud" }] }
      ],
      flows: [
        { from: "secure-routers", to: "sdwan", plane: "data", label: "Native SD-WAN overlay" },
        { from: "isr-routers", to: "sdwan", plane: "data", label: "Branch SD-WAN tunnel" },
        { from: "meraki-mx", to: "secure-access", plane: "data", label: "Direct-to-SSE tunnel" },
        { from: "sdwan", to: "secure-access", plane: "data", label: "App-aware SSE steering" },
        { from: "secure-access", to: "env:saas-apps", plane: "data", label: "Inspected SaaS access" },
        { from: "secure-routers", to: "thousandeyes", plane: "telemetry", label: "Embedded WAN probes" },
        { from: "sdwan", to: "thousandeyes", plane: "telemetry", label: "Path loss & jitter" },
        { from: "secure-access", to: "thousandeyes", plane: "telemetry", label: "Hop-by-hop SaaS view" }
      ]
    },

    "campus-manual-ops": {
      sim: {
        btn: "Simulate Config Drift",
        threat: "Unauthorized VLAN & ACL Drift",
        defenderStage: 2,
        withHud: "Catalyst Center detected drift & pushed golden intent template across all access sites",
        beforeHud: "Manual CLI drift cascades into outages · Engineers spend nights rolling back site-by-site"
      },
      stages: [
        { label: "Access Edge", explain: "Wired and wireless endpoints connect across Catalyst Wireless, Catalyst Access, and Meraki Switches at the campus and branch edge.", nodes: ["catalyst-wireless", "catalyst-access", "meraki-switches"] },
        { label: "Campus Core", explain: "Catalyst Core aggregates site traffic into a resilient, policy-consistent campus fabric.", nodes: ["catalyst-core"] },
        { label: "Intent & Assurance", explain: "Catalyst Center replaces manual CLI changes with reusable templates and streams real-time client and switch assurance.", nodes: ["catalyst-center"] }
      ],
      flows: [
        { from: "catalyst-wireless", to: "catalyst-core", plane: "data", label: "Campus wireless uplink" },
        { from: "catalyst-access", to: "catalyst-core", plane: "data", label: "Fabric access uplink" },
        { from: "meraki-switches", to: "catalyst-core", plane: "data", label: "Branch switch uplink" },
        { from: "catalyst-center", to: "catalyst-core", plane: "policy", label: "Intent templates & config" },
        { from: "catalyst-center", to: "catalyst-access", plane: "policy", label: "Zero-touch provisioning" },
        { from: "catalyst-access", to: "catalyst-center", plane: "telemetry", label: "Client & switch assurance" },
        { from: "catalyst-wireless", to: "catalyst-center", plane: "telemetry", label: "AI RF & client telemetry" },
        { from: "meraki-switches", to: "catalyst-center", plane: "telemetry", label: "Unified campus visibility" }
      ]
    },

    "wifi-complaints": {
      sim: {
        btn: "Simulate RF Interference",
        threat: "Co-Channel Congestion Spike",
        defenderStage: 2,
        withHud: "AI-RRM auto-tuned channels & power · Client health scores restored before tickets filed",
        beforeHud: "Users drop off calls · IT walks floors guessing with a laptop · Root cause missed"
      },
      stages: [
        { label: "Wireless Clients", explain: "Laptops, mobile devices, and IoT roam continuously across offices, hospitals, and campuses.", nodes: [{ env: "clients", label: "Users & IoT Clients", sub: "Laptops · Phones · IoT", icon: "users" }] },
        { label: "Access Points", explain: "Catalyst and Meraki Wi-Fi 6E/7 APs carry high-density client traffic while capturing per-client onboarding and RF metrics.", nodes: ["catalyst-wireless", "meraki-wireless"] },
        { label: "AI RF & Assurance", explain: "Catalyst Center scores every client's health and dynamically tunes RF channels and power with AI-RRM.", nodes: ["catalyst-center"] }
      ],
      flows: [
        { from: "env:clients", to: "catalyst-wireless", plane: "data", label: "Enterprise Wi-Fi 6E/7" },
        { from: "env:clients", to: "meraki-wireless", plane: "data", label: "Cloud-managed Wi-Fi" },
        { from: "catalyst-wireless", to: "catalyst-center", plane: "telemetry", label: "Per-client health scores" },
        { from: "catalyst-center", to: "catalyst-wireless", plane: "policy", label: "AI-RRM RF optimization" },
        { from: "meraki-wireless", to: "catalyst-center", plane: "telemetry", label: "Client & AP telemetry" }
      ]
    },

    "flat-network-breach": {
      sim: {
        btn: "Simulate Lateral Breach",
        threat: "Compromised Host East-West Scan",
        defenderStage: 1,
        withHud: "ISE revoked SGT trust · Catalyst Access & Firewall quarantined host in <2s · Zero lateral spread",
        beforeHud: "Attacker pivots freely across flat VLANs from edge switch straight to core servers"
      },
      stages: [
        { label: "Access & Branch", explain: "Every wired switch port and branch edge authenticates users and devices before granting network access.", nodes: ["catalyst-access", "sf-branch"] },
        { label: "Identity & Policy", explain: "Cisco ISE assigns dynamic Security Group Tags (SGTs) while Catalyst Center automates group-based segmentation across switches.", nodes: ["ise", "catalyst-center"] },
        { label: "Core Enforcement", explain: "Secure Firewall enforces identity-aware rules via pxGrid so a single compromised endpoint can never move laterally.", nodes: ["sf-enterprise"] }
      ],
      flows: [
        { from: "catalyst-access", to: "ise", plane: "policy", label: "802.1X / NAC auth" },
        { from: "ise", to: "catalyst-access", plane: "policy", label: "Dynamic SGT tagging" },
        { from: "catalyst-center", to: "catalyst-access", plane: "policy", label: "Group-based segmentation" },
        { from: "ise", to: "sf-branch", plane: "policy", label: "pxGrid identity context" },
        { from: "ise", to: "sf-enterprise", plane: "policy", label: "Identity firewall rules" },
        { from: "catalyst-access", to: "sf-enterprise", plane: "data", label: "Segmented campus transit" },
        { from: "sf-branch", to: "sf-enterprise", plane: "data", label: "Inspected branch traffic" }
      ]
    },

    "vpn-overload": {
      sim: {
        btn: "Simulate Untrusted Login",
        threat: "Stolen Creds · Unmanaged Laptop",
        defenderStage: 1,
        withHud: "Duo blocked unmanaged posture · Secure Access denied private app tunnel · Zero blast radius",
        beforeHud: "Legacy VPN grants broad Layer-3 network access once credentials pass"
      },
      stages: [
        { label: "Endpoint Agent", explain: "Cisco Secure Client verifies endpoint posture and establishes seamless ZTNA or VPNaaS connectivity.", nodes: ["secure-client"] },
        { label: "Identity & Trust", explain: "Cisco Duo validates phishing-resistant MFA and continuous device trust on every access request.", nodes: ["duo"] },
        { label: "Cloud SSE Edge", explain: "Cisco Secure Access enforces least-privilege, per-app ZTNA policies from global cloud PoPs.", nodes: ["secure-access"] },
        { label: "Applications", explain: "Users reach only the exact private and SaaS applications authorized for their identity and posture.", nodes: [{ env: "priv-saas", label: "Private & SaaS Apps", sub: "Per-app least privilege", icon: "cloud" }] }
      ],
      flows: [
        { from: "secure-client", to: "duo", plane: "policy", label: "MFA & posture check" },
        { from: "duo", to: "secure-access", plane: "policy", label: "Continuous trust grant" },
        { from: "secure-client", to: "secure-access", plane: "data", label: "ZTNA / VPNaaS tunnel" },
        { from: "secure-access", to: "env:priv-saas", plane: "data", label: "Per-app ZTNA access" }
      ]
    },

    "threat-dwell-time": {
      sim: {
        btn: "Simulate Ransomware C2",
        threat: "Encrypted Beacon & Payload Drop",
        defenderStage: 1,
        withHud: "XDR correlated EDR + NetFlow with Talos IOCs · Compromised host auto-isolated in seconds",
        beforeHud: "Alerts scatter across disconnected consoles · Attack dwells undetected for weeks"
      },
      stages: [
        { label: "Telemetry Sensors", explain: "Secure Endpoint watches process behavior while Secure Network Analytics detects anomalous east-west NetFlow.", nodes: ["secure-endpoint", "stealthwatch"] },
        { label: "Correlated XDR", explain: "Cisco XDR fuses endpoint and network alerts into one prioritized incident and triggers automated host isolation.", nodes: ["xdr"] },
        { label: "Threat Intel", explain: "Cisco Talos continuously feeds global threat intelligence and verified IOCs directly into detection and response.", nodes: ["talos"] }
      ],
      flows: [
        { from: "secure-endpoint", to: "xdr", plane: "telemetry", label: "EDR process & file alerts" },
        { from: "stealthwatch", to: "xdr", plane: "telemetry", label: "East-west NetFlow signals" },
        { from: "talos", to: "xdr", plane: "policy", label: "Live IOCs & threat intel" },
        { from: "talos", to: "secure-endpoint", plane: "policy", label: "Real-time malware verdicts" },
        { from: "xdr", to: "secure-endpoint", plane: "policy", label: "Automated host isolation" }
      ]
    },

    "phishing-email": {
      sim: {
        btn: "Simulate Targeted BEC",
        threat: "Zero-Day Phish + Credential Link",
        defenderStage: 1,
        withHud: "Talos flagged campaign · XDR clawed back every inbox copy & quarantined clicked endpoints",
        beforeHud: "Native mail filter misses targeted BEC · User clicks link · Account takeover spreads"
      },
      stages: [
        { label: "Email & Endpoint", explain: "Secure Email Threat Defense inspects inbound BEC and malicious URLs while Secure Endpoint protects users if a link is clicked.", nodes: ["secure-email", "secure-endpoint"] },
        { label: "XDR Correlation", explain: "Cisco XDR correlates email campaigns with endpoint activity and triggers automated mailbox clawback and host containment.", nodes: ["xdr"] },
        { label: "Threat Intel", explain: "Cisco Talos updates URL, domain, and sender reputation globally in real time.", nodes: ["talos"] }
      ],
      flows: [
        { from: "secure-email", to: "xdr", plane: "telemetry", label: "Phishing & BEC verdicts" },
        { from: "secure-endpoint", to: "xdr", plane: "telemetry", label: "Payload execution alerts" },
        { from: "talos", to: "secure-email", plane: "policy", label: "URL & sender reputation" },
        { from: "talos", to: "xdr", plane: "policy", label: "Campaign intelligence" },
        { from: "xdr", to: "secure-email", plane: "policy", label: "Auto-clawback mailbox" },
        { from: "xdr", to: "secure-endpoint", plane: "policy", label: "Endpoint quarantine" }
      ]
    },

    "identity-attacks": {
      sim: {
        btn: "Simulate MFA Fatigue",
        threat: "Push Bombing + Session Hijack",
        defenderStage: 2,
        withHud: "Identity Intelligence flagged anomaly · Duo enforced FIDO2 step-up & revoked hijacked session",
        beforeHud: "User accidentally approves push prompt · Attacker inherits full SSO & network access"
      },
      stages: [
        { label: "Access Enforcement", explain: "Cisco ISE and Secure Access enforce access decisions across on-premises networks and cloud apps.", nodes: ["ise", "secure-access"] },
        { label: "Phishing-Resistant MFA", explain: "Cisco Duo verifies hardware-bound FIDO2 authentication and continuous device posture.", nodes: ["duo"] },
        { label: "Continuous ITDR", explain: "Cisco Identity Intelligence analyzes cross-source identity behavior and revokes risky sessions automatically.", nodes: ["identity-intel"] }
      ],
      flows: [
        { from: "ise", to: "duo", plane: "policy", label: "Network MFA challenge" },
        { from: "secure-access", to: "duo", plane: "policy", label: "Cloud SSO & FIDO2 MFA" },
        { from: "duo", to: "identity-intel", plane: "telemetry", label: "Auth & posture signals" },
        { from: "ise", to: "identity-intel", plane: "telemetry", label: "Session & NAC context" },
        { from: "identity-intel", to: "duo", plane: "policy", label: "Risk step-up & revoke" }
      ]
    },

    "ai-app-security": {
      sim: {
        btn: "Simulate Prompt Injection",
        threat: "Jailbreak + Sensitive PII Exfil",
        defenderStage: 1,
        withHud: "Cisco AI Defense blocked prompt injection & redacted PII before model inference",
        beforeHud: "Unguarded prompt bypasses system instructions & leaks sensitive enterprise data"
      },
      stages: [
        { label: "AI Apps & Agents", explain: "Enterprise copilots, chatbots, and autonomous agents send prompts and tool calls toward AI models.", nodes: [{ env: "ai-apps", label: "AI Apps & Agents", sub: "Prompts · Tool calls", icon: "cpu" }] },
        { label: "Runtime Guardrails", explain: "Cisco AI Defense validates models continuously and inspects live prompts and responses for injection, toxicity, and data leakage.", nodes: ["ai-defense"] },
        { label: "Models & Data", explain: "Cloud and self-hosted LLMs receive only vetted, policy-compliant traffic with continuous red-team validation.", nodes: [{ env: "llms", label: "LLMs & AI Models", sub: "Cloud & self-hosted", icon: "cloud" }] }
      ],
      flows: [
        { from: "env:ai-apps", to: "ai-defense", plane: "data", label: "Prompts & agent traffic" },
        { from: "ai-defense", to: "env:llms", plane: "data", label: "Inspected model inference" },
        { from: "ai-defense", to: "env:ai-apps", plane: "policy", label: "Injection & DLP guardrails" },
        { from: "env:llms", to: "ai-defense", plane: "telemetry", label: "Model validation & red-team" }
      ]
    },

    "workload-runtime-protection": {
      sim: {
        btn: "Simulate Zero-Day Exploit",
        threat: "Unpatched Workload CVE Probe",
        defenderStage: 2,
        withHud: "Hypershield applied compensating runtime control at kernel/DPU · Zero reboot · Exploit blocked",
        beforeHud: "Static firewall rules miss east-west workload exploit while waiting weeks for patch window"
      },
      stages: [
        { label: "Hybrid Workloads", explain: "VMs, containers, and bare-metal apps communicate rapidly across data center and cloud clusters.", nodes: [{ env: "workloads", label: "VMs & Containers", sub: "DC · Cloud · Bare metal", icon: "server" }] },
        { label: "Visibility & Policy", explain: "Cisco Secure Workload maps real application dependencies and recommends verified micro-segmentation policies.", nodes: ["secure-workload"] },
        { label: "Distributed Enforce", explain: "Cisco Hypershield enforces adaptive runtime controls right at the host kernel and smart-NIC / DPU.", nodes: ["hypershield"] }
      ],
      flows: [
        { from: "env:workloads", to: "secure-workload", plane: "telemetry", label: "Process & flow discovery" },
        { from: "secure-workload", to: "hypershield", plane: "policy", label: "Validated micro-seg policy" },
        { from: "hypershield", to: "env:workloads", plane: "policy", label: "Kernel / DPU enforcement" }
      ]
    },

    "hybrid-meeting-equity": {
      sim: {
        btn: "Simulate Noisy Room",
        threat: "Background Noise + Distant Voices",
        defenderStage: 0,
        withHud: "Room AI framed every speaker individually · Noise removal isolated voices across all Webex clients",
        beforeHud: "Remote participants hear echo & table chatter while unable to see who is speaking"
      },
      stages: [
        { label: "Devices & Rooms", explain: "AI-powered Cisco Room Systems, Desk Devices, and Headsets frame every participant and strip background noise at the source.", nodes: ["room-systems", "desk-devices", "cisco-headsets"] },
        { label: "Unified Client", explain: "Webex App pairs seamlessly with rooms and personal devices for one-button-to-push hybrid work.", nodes: ["webex-app"] },
        { label: "Cloud Meetings", explain: "Webex Meetings delivers equitable video layouts, real-time translation, and AI summaries for in-room and remote users.", nodes: ["webex-meetings"] }
      ],
      flows: [
        { from: "cisco-headsets", to: "webex-app", plane: "data", label: "AI noise-removed audio" },
        { from: "desk-devices", to: "webex-app", plane: "data", label: "Personal HD video & audio" },
        { from: "room-systems", to: "webex-meetings", plane: "data", label: "AI speaker-framed room feed" },
        { from: "webex-app", to: "webex-meetings", plane: "data", label: "Hybrid participant session" },
        { from: "webex-app", to: "room-systems", plane: "policy", label: "Ultrasonic room pairing" }
      ]
    },

    "pbx-eol": {
      sim: {
        btn: "Simulate Site Failover",
        threat: "Primary WAN Cut During Business Hours",
        defenderStage: 1,
        withHud: "Webex Calling + survivable local gateway preserved active calls & E911 seamlessly",
        beforeHud: "Aging PBX hardware fails with no supported patch or cloud survivability"
      },
      stages: [
        { label: "Calling Endpoints", explain: "Current Cisco IP Phones and the Webex App unify desk, mobile, and hybrid calling experiences.", nodes: ["ip-phones", "webex-app"] },
        { label: "Call Control", explain: "Unified CM and Webex Calling coexist cleanly so organizations migrate site-by-site at their own pace.", nodes: ["unified-cm", "webex-calling"] },
        { label: "Enterprise Voice", explain: "Resilient cloud PSTN and survivable local trunks keep voice and emergency E911 operational.", nodes: [{ env: "pstn", label: "PSTN & Cloud Voice", sub: "Global dial tone & E911", icon: "cloud" }] }
      ],
      flows: [
        { from: "ip-phones", to: "unified-cm", plane: "data", label: "On-prem SIP registration" },
        { from: "ip-phones", to: "webex-calling", plane: "data", label: "Cloud MPP registration" },
        { from: "webex-app", to: "webex-calling", plane: "data", label: "Softphone & mobile calls" },
        { from: "unified-cm", to: "webex-calling", plane: "policy", label: "Hybrid dial-plan coexistence" },
        { from: "webex-calling", to: "env:pstn", plane: "data", label: "Resilient cloud PSTN" },
        { from: "unified-cm", to: "env:pstn", plane: "data", label: "Survivable on-prem trunk" }
      ]
    },

    "contact-center-cx": {
      sim: {
        btn: "Simulate Peak Call Surge",
        threat: "4× Customer Inquiry Spike",
        defenderStage: 2,
        withHud: "Webex AI Agent deflected 60% via SMS/chat self-service · Agents received full omnichannel context",
        beforeHud: "Voice-only queues overflow · Long hold times · Agents ask customers to repeat everything"
      },
      stages: [
        { label: "Customer Channels", explain: "Customers reach out across voice, web chat, SMS, WhatsApp, and email.", nodes: [{ env: "customers", label: "Customer Channels", sub: "Voice · Chat · SMS · WhatsApp", icon: "users" }] },
        { label: "Digital CPaaS", explain: "Webex Connect orchestrates proactive digital notifications and two-way messaging journeys.", nodes: ["webex-connect"] },
        { label: "AI Contact Center", explain: "Webex Contact Center applies AI self-service, intelligent routing, and full customer context for every agent.", nodes: ["webex-cc"] }
      ],
      flows: [
        { from: "env:customers", to: "webex-connect", plane: "data", label: "Digital & messaging events" },
        { from: "env:customers", to: "webex-cc", plane: "data", label: "Inbound voice & AI IVR" },
        { from: "webex-connect", to: "webex-cc", plane: "data", label: "Omnichannel customer context" },
        { from: "webex-cc", to: "webex-connect", plane: "policy", label: "Proactive journey triggers" }
      ]
    },

    "room-quality": {
      sim: {
        btn: "Simulate Jitter Spike",
        threat: "Boardroom Video Freeze · 90ms Jitter",
        defenderStage: 2,
        withHud: "ThousandEyes correlated RoomOS + ISP hop in 90s · Isolated upstream transit packet loss",
        beforeHud: "Collab team blames Wi-Fi · Network team blames Webex · Executive meeting ruined with no proof"
      },
      stages: [
        { label: "Meeting Rooms", explain: "Cisco Room Systems run an embedded ThousandEyes RoomOS endpoint agent alongside HD media.", nodes: ["room-systems"] },
        { label: "Cloud Media", explain: "Webex Meetings streams real-time audio/video quality metrics into Control Hub.", nodes: ["webex-meetings"] },
        { label: "Cross-Domain Assurance", explain: "ThousandEyes correlates device, local network, ISP, and Webex cloud hops into one root-cause view.", nodes: ["thousandeyes"] }
      ],
      flows: [
        { from: "room-systems", to: "webex-meetings", plane: "data", label: "Real-time HD room media" },
        { from: "room-systems", to: "thousandeyes", plane: "telemetry", label: "Embedded RoomOS agent" },
        { from: "webex-meetings", to: "thousandeyes", plane: "telemetry", label: "Media & ISP path correlation" }
      ]
    },

    "ai-infra-ready": {
      sim: {
        btn: "Simulate All-Reduce Burst",
        threat: "800G Distributed GPU Training Burst",
        defenderStage: 1,
        withHud: "Silicon One + Nexus lossless RoCEv2 sustained 99% GPU utilization · Zero tail-latency stalls",
        beforeHud: "Congested hand-built fabric drops packets · Expensive GPUs sit idle waiting on retransmits"
      },
      stages: [
        { label: "Silicon & Compute", explain: "Cisco Silicon One powers 800G switching while Cisco UCS GPU servers run AI training and inference workloads.", nodes: ["silicon-one", "ucs"] },
        { label: "Lossless AI Fabric", explain: "Cisco Nexus delivers validated, lossless RoCEv2 Ethernet fabrics engineered for zero-drop GPU scale.", nodes: ["nexus"] },
        { label: "Fabric & Cloud Ops", explain: "Nexus One automates AI fabric intent while Intersight manages GPU server firmware, BIOS, and lifecycle from the cloud.", nodes: ["nexus-one", "intersight"] }
      ],
      flows: [
        { from: "silicon-one", to: "nexus", plane: "data", label: "High-radix 800G switching" },
        { from: "ucs", to: "nexus", plane: "data", label: "Lossless RoCEv2 GPU fabric" },
        { from: "nexus-one", to: "nexus", plane: "policy", label: "Automated AI fabric intent" },
        { from: "intersight", to: "ucs", plane: "policy", label: "GPU server lifecycle & BIOS" },
        { from: "nexus", to: "nexus-one", plane: "telemetry", label: "ECN & fabric health telemetry" }
      ]
    },

    "hyperflex-migration": {
      sim: {
        btn: "Simulate Cutover Wave",
        threat: "HXDP End-of-Maintenance Risk",
        defenderStage: 1,
        withHud: "Intersight automated target UCS + Nutanix provisioning · Workloads migrated cleanly before EoS",
        beforeHud: "Legacy HyperFlex runs unpatched past Sept 2025 with rising hardware & compliance exposure"
      },
      stages: [
        { label: "Legacy HCI", explain: "Existing HyperFlex clusters are inventoried for VM sizing, storage IOPS, and lifecycle risk ahead of Feb 2029 EoS.", nodes: ["hyperflex"] },
        { label: "Migration Control", explain: "Cisco Intersight orchestrates sizing, firmware baselines, and automated target cluster provisioning.", nodes: ["intersight"] },
        { label: "Target Platform", explain: "Workloads land cleanly on modern Cisco UCS X-Series / C-Series running Nutanix or another supported platform.", nodes: ["ucs"] }
      ],
      flows: [
        { from: "hyperflex", to: "intersight", plane: "telemetry", label: "Cluster inventory & sizing" },
        { from: "intersight", to: "ucs", plane: "policy", label: "Target UCS / Nutanix setup" },
        { from: "hyperflex", to: "ucs", plane: "data", label: "Phased workload cutover" }
      ]
    },

    "dc-sprawl": {
      sim: {
        btn: "Simulate Workload Move",
        threat: "Cross-Site VM & Cloud Egress Shift",
        defenderStage: 1,
        withHud: "ACI EPG policy & Multicloud Defense followed workload automatically · Zero manual ACL tickets",
        beforeHud: "Disconnected DC silos require manual VLAN & firewall rewrites across multiple teams"
      },
      stages: [
        { label: "Compute & Fabric", explain: "Cisco UCS compute connects across high-speed Cisco Nexus data center switching.", nodes: ["ucs", "nexus"] },
        { label: "Policy & Cloud Ops", explain: "Cisco ACI automates intent-based fabric policy while Intersight unifies compute lifecycle across sites.", nodes: ["aci", "intersight"] },
        { label: "Multicloud Security", explain: "Cisco Multicloud Defense protects hybrid-cloud ingress and egress with consistent policy.", nodes: ["multicloud-defense"] }
      ],
      flows: [
        { from: "ucs", to: "nexus", plane: "data", label: "East-west server fabric" },
        { from: "aci", to: "nexus", plane: "policy", label: "Intent-based EPG policy" },
        { from: "intersight", to: "ucs", plane: "policy", label: "Cloud-operated lifecycle" },
        { from: "aci", to: "intersight", plane: "telemetry", label: "Fabric & workload context" },
        { from: "nexus", to: "multicloud-defense", plane: "data", label: "Hybrid-cloud egress defense" }
      ]
    },

    "ai-fabric-bottleneck": {
      sim: {
        btn: "Simulate ECN Microburst",
        threat: "Leaf-Spine Buffer Pressure Spike",
        defenderStage: 2,
        withHud: "Nexus Dashboard pinpointed ECN hotspot · Nexus One applied uniform QoS template · Job speed restored",
        beforeHud: "GPU training jobs stall unpredictably · Operators blind to millisecond ECN & PFC pressure"
      },
      stages: [
        { label: "Switching Silicon", explain: "Cisco Silicon One exposes hardware-level buffer, ECN, and PFC counters at line rate.", nodes: ["silicon-one"] },
        { label: "Lossless Fabric", explain: "Cisco Nexus switches carry collective GPU traffic across leaf-spine RoCEv2 fabrics.", nodes: ["nexus"] },
        { label: "Congestion Analytics", explain: "Nexus Dashboard and Nexus One score fabric congestion and push consistent QoS/ECN templates automatically.", nodes: ["nexus-dashboard", "nexus-one"] }
      ],
      flows: [
        { from: "silicon-one", to: "nexus", plane: "data", label: "Deep-buffer 400G/800G fabric" },
        { from: "nexus", to: "nexus-dashboard", plane: "telemetry", label: "ECN, PFC & microburst metrics" },
        { from: "nexus-dashboard", to: "nexus-one", plane: "telemetry", label: "Fabric congestion scoring" },
        { from: "nexus-one", to: "nexus", plane: "policy", label: "Consistent QoS & ECN templates" }
      ]
    },

    "ot-blind": {
      sim: {
        btn: "Simulate Rogue OT Scan",
        threat: "Unauthorized PLC Firmware Probe",
        defenderStage: 1,
        withHud: "Cyber Vision identified PLC anomaly · ISE + Secure Firewall isolated OT zone · Plant kept running",
        beforeHud: "Unknown PLC on flat OT network compromised silently · Risk of unscheduled plant shutdown"
      },
      stages: [
        { label: "Industrial Edge", explain: "Ruggedized Industrial Ethernet switches and embedded sensors connect PLCs, robotics, and field telemetry.", nodes: ["industrial-eth", "secure-equipment"] },
        { label: "OT Visibility & NAC", explain: "Cisco Cyber Vision passively inventories OT assets via DPI and feeds device context to Cisco ISE for zone segmentation.", nodes: ["cyber-vision", "ise"] },
        { label: "IT/OT Boundary", explain: "Secure Firewall enforces industrial zone rules between enterprise IT and sensitive plant floors.", nodes: ["sf-branch"] }
      ],
      flows: [
        { from: "industrial-eth", to: "cyber-vision", plane: "telemetry", label: "Passive DPI OT discovery" },
        { from: "secure-equipment", to: "cyber-vision", plane: "telemetry", label: "Embedded OT sensor feed" },
        { from: "cyber-vision", to: "ise", plane: "policy", label: "OT device profiles & zones" },
        { from: "ise", to: "industrial-eth", plane: "policy", label: "Dynamic OT segmentation" },
        { from: "cyber-vision", to: "sf-branch", plane: "policy", label: "Zone firewall policy" },
        { from: "industrial-eth", to: "sf-branch", plane: "data", label: "Segmented IT/OT transit" }
      ]
    },

    "observability-blindspots": {
      sim: {
        btn: "Simulate Checkout Outage",
        threat: "API Latency Spike · 502 Errors",
        defenderStage: 1,
        withHud: "FSO + Splunk correlated AppD slow DB query + ThousandEyes BGP shift · Root cause proved in 3m",
        beforeHud: "20-person war room argues app vs network vs cloud · Each team stares at a different dashboard"
      },
      stages: [
        { label: "Domain Telemetry", explain: "AppDynamics traces application code and APIs while ThousandEyes monitors WAN, ISP, and cloud paths.", nodes: ["appdynamics", "thousandeyes"] },
        { label: "Cross-Domain Context", explain: "Cisco FSO correlates application traces with network hop health in real time.", nodes: ["fso"] },
        { label: "Unified Logs & SIEM", explain: "Splunk unifies logs, metrics, traces, and security events so NetOps, DevOps, and SecOps share one source of truth.", nodes: ["splunk"] }
      ],
      flows: [
        { from: "appdynamics", to: "fso", plane: "telemetry", label: "APM traces & code spans" },
        { from: "thousandeyes", to: "fso", plane: "telemetry", label: "WAN, ISP & SaaS hop probes" },
        { from: "fso", to: "splunk", plane: "telemetry", label: "Correlated MELT signals" },
        { from: "appdynamics", to: "splunk", plane: "telemetry", label: "App logs & business KPIs" },
        { from: "thousandeyes", to: "splunk", plane: "telemetry", label: "Outage & BGP event stream" }
      ]
    },

    "tool-sprawl-ops": {
      sim: {
        btn: "Simulate Multi-Domain Incident",
        threat: "Simultaneous WAN + Firewall Alert Storm",
        defenderStage: 1,
        withHud: "Cloud Control unified cross-domain evidence into one AI Canvas · Guided fix approved in minutes",
        beforeHud: "Operators swivel-chair across 8 disconnected consoles losing context on every handoff"
      },
      stages: [
        { label: "Domain Consoles", explain: "Signals stream in from networking, security, and data center infrastructure across the Cisco estate.", nodes: [{ env: "domains", label: "Network · Sec · DC", sub: "Cross-portfolio estate", icon: "server" }] },
        { label: "Shared AI Workspace", explain: "Cisco Cloud Control preserves evidence, correlates cross-domain state, and coordinates AI-assisted triage.", nodes: ["cloud-control"] },
        { label: "Human + AI Ops", explain: "NetOps and SecOps inspect transparent evidence and approve guided remediation in one shared workspace.", nodes: [{ env: "ops-teams", label: "NetOps & SecOps", sub: "Guided investigation", icon: "users" }] }
      ],
      flows: [
        { from: "env:domains", to: "cloud-control", plane: "telemetry", label: "Cross-domain evidence" },
        { from: "cloud-control", to: "env:ops-teams", plane: "policy", label: "Shared AI investigation" },
        { from: "env:ops-teams", to: "cloud-control", plane: "policy", label: "Approved remediation" }
      ]
    },

    "agentic-soc-trust": {
      sim: {
        btn: "Simulate Multi-Stage Attack",
        threat: "Identity Escalation + Lateral Move",
        defenderStage: 2,
        withHud: "Cloud Control Instant Attack Verification validated chain in 90s · Analyst approved containment",
        beforeHud: "Analysts burn hours manually stitching SIEM, EDR, and identity logs while attacker escalates"
      },
      stages: [
        { label: "Threat & Identity", explain: "Identity Intelligence and Cisco XDR capture high-fidelity identity risk and cross-vector threat signals.", nodes: ["identity-intel", "xdr"] },
        { label: "SIEM & Detection", explain: "Splunk correlates enterprise-wide security logs and threat detections at scale.", nodes: ["splunk"] },
        { label: "Agentic SOC Ops", explain: "Cloud Control verifies attacks in minutes with transparent evidence the human analyst inspects and approves.", nodes: ["cloud-control"] }
      ],
      flows: [
        { from: "identity-intel", to: "xdr", plane: "telemetry", label: "ITDR identity risk signals" },
        { from: "xdr", to: "splunk", plane: "telemetry", label: "Correlated incident telemetry" },
        { from: "splunk", to: "cloud-control", plane: "telemetry", label: "Instant attack verification" },
        { from: "cloud-control", to: "xdr", plane: "policy", label: "Analyst-approved containment" }
      ]
    },

    "nhi-agent-identity": {
      sim: {
        btn: "Simulate Rogue Agent Token",
        threat: "Over-Privileged API Key Abuse",
        defenderStage: 1,
        withHud: "Identity Intelligence caught rogue NHI scope · AI Defense blocked unauthorized tool call",
        beforeHud: "Shadow service account & unrotated agent token exfiltrate data with no owner notified"
      },
      stages: [
        { label: "Non-Human Identities", explain: "AI agents, automation bots, service accounts, and API keys multiply faster than human users.", nodes: [{ env: "nhi", label: "Agents & API Tokens", sub: "Service accts · Keys · Bots", icon: "cpu" }] },
        { label: "Discovery & Auth", explain: "Duo and Cisco Identity Intelligence continuously inventory non-human credentials and detect risky token behavior.", nodes: ["duo", "identity-intel"] },
        { label: "Runtime Guardrails", explain: "Cisco AI Defense enforces runtime tool-call guardrails and revokes compromised agent actions.", nodes: ["ai-defense"] }
      ],
      flows: [
        { from: "env:nhi", to: "identity-intel", plane: "telemetry", label: "Continuous NHI discovery" },
        { from: "duo", to: "identity-intel", plane: "telemetry", label: "Credential & token posture" },
        { from: "identity-intel", to: "ai-defense", plane: "policy", label: "Risky agent revocation" },
        { from: "env:nhi", to: "ai-defense", plane: "data", label: "Guarded agent tool calls" }
      ]
    },

    "ai-stack-deploy": {
      sim: {
        btn: "Simulate New AI Pod Request",
        threat: "Urgent 32-GPU Cluster Rollout",
        defenderStage: 0,
        withHud: "Cloud Control + Intersight provisioned validated Nexus + UCS AI pod in days, zero manual drift",
        beforeHud: "Weeks of manual tickets, rack-and-stack handoffs, and mismatched fabric/BIOS settings"
      },
      stages: [
        { label: "Stack Automation", explain: "Cisco Cloud Control launches governed, self-service AI stack blueprints across compute and fabric.", nodes: ["cloud-control"] },
        { label: "Infrastructure Ops", explain: "Cisco Intersight automates bare-metal GPU server firmware, BIOS, and cluster lifecycle.", nodes: ["intersight"] },
        { label: "Validated AI Stack", explain: "Cisco Nexus and UCS come online pre-configured as a production-ready AI pod.", nodes: ["nexus", "ucs"] }
      ],
      flows: [
        { from: "cloud-control", to: "intersight", plane: "policy", label: "Governed stack blueprints" },
        { from: "cloud-control", to: "nexus", plane: "policy", label: "Automated fabric intent" },
        { from: "intersight", to: "ucs", plane: "policy", label: "GPU server & BIOS setup" },
        { from: "ucs", to: "nexus", plane: "data", label: "Production AI fabric link" }
      ]
    },

    "unknown-assets": {
      sim: {
        btn: "Simulate Critical Advisory",
        threat: "New PSIRT Advisory + EoL Exposure",
        defenderStage: 1,
        withHud: "Cisco IQ mapped every exposed serial & software version instantly into a prioritized fix plan",
        beforeHud: "Teams scramble through stale spreadsheets and incomplete CMDBs unsure which sites are exposed"
      },
      stages: [
        { label: "Cisco Estate", explain: "Devices across campus, WAN, data center, and security continuously report live hardware and software state.", nodes: [{ env: "estate", label: "Distributed Estate", sub: "Campus · WAN · DC · Sec", icon: "server" }] },
        { label: "Asset & Lifecycle AI", explain: "Cisco IQ consolidates live inventory, PSIRT advisories, EoL dates, and hardening gaps in one view.", nodes: ["cisco-iq"] },
        { label: "Prioritized Action", explain: "Operations teams execute risk-ranked upgrades and hardening instead of chasing stale spreadsheets.", nodes: [{ env: "hardening", label: "Hardening & EoL Plan", sub: "Advisories · Risk queue", icon: "shield" }] }
      ],
      flows: [
        { from: "env:estate", to: "cisco-iq", plane: "telemetry", label: "Live inventory & telemetry" },
        { from: "cisco-iq", to: "env:hardening", plane: "policy", label: "Risk-ranked lifecycle insights" }
      ]
    },

    "vulnerability-prioritization": {
      sim: {
        btn: "Simulate 10,000 CVE Flood",
        threat: "Monthly Scanner Dump · 10k CVEs",
        defenderStage: 1,
        withHud: "Cisco Vulnerability Management filtered noise down to top 2% actively exploited exposures",
        beforeHud: "Teams drown in raw CVSS scores patching low-risk bugs while exploited assets stay open"
      },
      stages: [
        { label: "Scanners & Threat Intel", explain: "Vulnerability scanners, asset context, and live exploit intelligence feed into risk analysis.", nodes: [{ env: "cves", label: "Assets & CVE Feeds", sub: "Scanners · Exploit intel", icon: "server" }] },
        { label: "Risk Prioritization", explain: "Cisco Vulnerability Management predicts exploitability and weights findings by real business asset risk.", nodes: ["vuln-mgmt"] },
        { label: "Targeted Fixes", explain: "IT and SecOps patch the tiny fraction of exposures that actually matter first.", nodes: [{ env: "remediate", label: "Patching & ITSM", sub: "Highest-risk fixes first", icon: "shield" }] }
      ],
      flows: [
        { from: "env:cves", to: "vuln-mgmt", plane: "telemetry", label: "Vuln & asset context ingest" },
        { from: "vuln-mgmt", to: "env:remediate", plane: "policy", label: "Exploit-weighted fix queue" }
      ]
    },

    "app-performance": {
      sim: {
        btn: "Simulate Microservice Stall",
        threat: "Payment API 4.2s Tail Latency",
        defenderStage: 1,
        withHud: "FSO + Splunk tied slow API span to downstream cloud network congestion · Fixed in minutes",
        beforeHud: "Dev blames infra · Infra blames code · Customers abandon slow app during peak traffic"
      },
      stages: [
        { label: "App & Path Probes", explain: "AppDynamics instruments code transactions while ThousandEyes monitors external cloud and WAN dependencies.", nodes: ["appdynamics", "thousandeyes"] },
        { label: "Full-Stack Context", explain: "Cisco FSO binds application latency directly to underlying infrastructure and network paths.", nodes: ["fso"] },
        { label: "Unified Observability", explain: "Splunk unifies real-time logs, SLOs, and traces for rapid root-cause resolution.", nodes: ["splunk"] }
      ],
      flows: [
        { from: "appdynamics", to: "fso", plane: "telemetry", label: "Transaction & API latency" },
        { from: "thousandeyes", to: "fso", plane: "telemetry", label: "Cloud & WAN path health" },
        { from: "fso", to: "splunk", plane: "telemetry", label: "Correlated root cause" },
        { from: "appdynamics", to: "splunk", plane: "telemetry", label: "Real-time logs & SLOs" }
      ]
    },

    "agent-trust-gap": {
      sim: {
        btn: "Simulate Agent Drift",
        threat: "Hallucinated Refund + Token Runaway",
        defenderStage: 1,
        withHud: "Splunk Agent Observability caught tool-loop drift & tripped runtime guardrail before customer impact",
        beforeHud: "Agent silently hallucinates answers and burns token budget until sampled days later"
      },
      stages: [
        { label: "Production Agents", explain: "Customer-facing and internal AI agents execute multi-step workflows, prompts, and API tool calls.", nodes: [{ env: "agents", label: "AI Agents & Tools", sub: "Workflows · Prompts · APIs", icon: "cpu" }] },
        { label: "Agent Observability", explain: "Splunk traces every reasoning step, evaluates output quality, tracks token cost, and flags drift in real time.", nodes: ["splunk"] },
        { label: "Governance & FinOps", explain: "Runtime guardrails, cost caps, and SOC alerts keep autonomous agents safe and auditable.", nodes: [{ env: "gov", label: "Eval, Cost & Guardrails", sub: "Drift · Token spend · SOC", icon: "shield" }] }
      ],
      flows: [
        { from: "env:agents", to: "splunk", plane: "telemetry", label: "Agent traces & token cost" },
        { from: "splunk", to: "env:gov", plane: "policy", label: "Drift alerts & guardrails" }
      ]
    },

    "ai-run-cost": {
      sim: {
        btn: "Simulate Unplanned AI Scale",
        threat: "3× Token & Rack Power Surge",
        defenderStage: 2,
        withHud: "Intersight + Splunk surfaced rack power, GPU utilization & token cost before production rollout",
        beforeHud: "Hidden power, cooling, fabric, and token costs shock the business on the quarterly invoice"
      },
      stages: [
        { label: "AI Infrastructure", explain: "Silicon One, Nexus, and UCS run high-density AI training and inference workloads.", nodes: ["silicon-one", "nexus", "ucs"] },
        { label: "Power & Capacity", explain: "Cisco Intersight meters real-time rack power, thermal draw, and GPU utilization.", nodes: ["intersight"] },
        { label: "Token & Run-Cost View", explain: "Splunk correlates infrastructure energy and fabric load with token economics before workloads scale.", nodes: ["splunk"] }
      ],
      flows: [
        { from: "silicon-one", to: "nexus", plane: "data", label: "Power-efficient 800G fabric" },
        { from: "ucs", to: "nexus", plane: "data", label: "GPU cluster interconnect" },
        { from: "ucs", to: "intersight", plane: "telemetry", label: "Rack power & GPU draw" },
        { from: "intersight", to: "splunk", plane: "telemetry", label: "Infra power & cost metrics" },
        { from: "nexus", to: "splunk", plane: "telemetry", label: "Fabric & token economics" }
      ]
    },

    "agent-traffic-scale": {
      sim: {
        btn: "Simulate Agent Swarm Burst",
        threat: "100× Machine-to-Machine Fan-Out",
        defenderStage: 1,
        withHud: "SD-WAN + Nexus 800G Silicon One routed bursty agent flows with deterministic low latency",
        beforeHud: "Human-sized WAN paths saturate under machine-speed agent fan-out · Critical apps starve"
      },
      stages: [
        { label: "Campus & Branch", explain: "Catalyst Center and Cisco SD-WAN classify bursty AI agent flows and steer them onto optimal paths.", nodes: ["catalyst-center", "sdwan"] },
        { label: "High-Radix Fabric", explain: "Cisco Nexus absorbs high-fan-out east-west agent and model-to-tool traffic.", nodes: ["nexus"] },
        { label: "Silicon Engine", explain: "Cisco Silicon One provides deterministic 800G line-rate routing without becoming a bottleneck.", nodes: ["silicon-one"] }
      ],
      flows: [
        { from: "catalyst-center", to: "sdwan", plane: "policy", label: "Agent-aware QoS & intent" },
        { from: "sdwan", to: "nexus", plane: "data", label: "Steered multi-agent traffic" },
        { from: "silicon-one", to: "nexus", plane: "data", label: "Line-rate 800G routing fabric" }
      ]
    },

    "pqc-readiness": {
      estateNote: "Flagship PQC flow across 11 anchor families (all 24 families detailed below)",
      sim: {
        btn: "Simulate Quantum Harvest",
        threat: "Harvest-Now-Decrypt-Later Intercept",
        defenderStage: 2,
        withHud: "PQC-capable IPsec, MACsec & E2EE shielded traffic · Cisco IQ + Splunk verified 100% CBOM coverage",
        beforeHud: "Legacy RSA/ECC tunnels silently captured today for future quantum decryption · No CBOM visibility"
      },
      stages: [
        { label: "Edge & Identity", explain: "Quantum-resistant Webex E2EE, PQC-ready Duo authentication, and Industrial Ethernet anchor the edge.", nodes: ["webex-app", "duo", "industrial-eth"] },
        { label: "WAN & Fabric Crypto", explain: "Cisco 8000 Secure Routers, SD-WAN, and Nexus fabrics enforce quantum-safe IPsec and MACsec.", nodes: ["secure-routers", "sdwan", "nexus"] },
        { label: "Zero-Trust Boundary", explain: "Secure Access and Secure Firewall inspect and protect cloud and perimeter sessions with crypto-agile TLS.", nodes: ["secure-access", "sf-enterprise"] },
        { label: "CBOM & Assurance", explain: "Cisco IQ builds the live cryptographic inventory (CBOM) while ThousandEyes and Splunk monitor TLS posture.", nodes: ["cisco-iq", "thousandeyes", "splunk"] }
      ],
      flows: [
        { from: "webex-app", to: "secure-routers", plane: "data", label: "Quantum-resistant E2EE media" },
        { from: "duo", to: "secure-access", plane: "policy", label: "PQC-ready auth & certs" },
        { from: "industrial-eth", to: "sf-enterprise", plane: "data", label: "Hardened OT crypto transit" },
        { from: "secure-routers", to: "sdwan", plane: "data", label: "PQC-capable IPsec overlay" },
        { from: "sdwan", to: "secure-access", plane: "data", label: "Quantum-safe SSE tunnels" },
        { from: "nexus", to: "sf-enterprise", plane: "data", label: "MACsec & DC crypto transit" },
        { from: "secure-access", to: "thousandeyes", plane: "telemetry", label: "TLS handshake & cert checks" },
        { from: "secure-access", to: "cisco-iq", plane: "telemetry", label: "Cloud crypto CBOM feed" },
        { from: "sf-enterprise", to: "cisco-iq", plane: "telemetry", label: "Hardware & software CBOM" },
        { from: "sf-enterprise", to: "splunk", plane: "telemetry", label: "Crypto posture audit logs" }
      ]
    }
  };

  /* ── 10 Bespoke 3D Architectural Worlds & Live Telemetry Gauges ── */
  const SCENE_META = {
    "wan-globe":        { tag: "GLOBAL WAN & SASE TOPOLOGY",     accent: "#02c8ff", meter: "wave"  },
    "campus-floor":     { tag: "SMART CAMPUS & WI-FI RF HEATMAP",accent: "#00d4ff", meter: "rf"    },
    "microseg-zones":   { tag: "SGT ZERO-TRUST SEGMENTATION",    accent: "#a855f7", meter: "zones" },
    "workplace-room":   { tag: "HYBRID WORKPLACE & AI AUDIO",    accent: "#2dce5c", meter: "eq"    },
    "ai-datacenter":    { tag: "800G AI DATA CENTER & GPU RACKS",accent: "#3b82f6", meter: "gpu"   },
    "soc-radar":        { tag: "CYBER DEFENSE SOC RADAR",        accent: "#fb7185", meter: "radar" },
    "zero-trust-vault": { tag: "ZERO-TRUST & AI GUARDRAIL MATRIX",accent: "#c084fc", meter: "shield"},
    "ot-factory":       { tag: "INDUSTRIAL PLANT FLOOR & IT/OT", accent: "#f59e0b", meter: "ot"    },
    "telemetry-strata": { tag: "FULL-STACK TELEMETRY STRATA",    accent: "#38bdf8", meter: "wave"  },
    "quantum-lattice":  { tag: "POST-QUANTUM CRYPTO LATTICE",    accent: "#22d3ee", meter: "pqc"   }
  };

  const SCENE_BY_ID = {
    "branch-app-experience":      { scene: "wan-globe",        kpi: { label: "SaaS Latency",   withVal: "18 ms",  beforeVal: "340 ms", unit: "App SLA" } },
    "vpn-overload":               { scene: "wan-globe",        kpi: { label: "ZTNA Scope",     withVal: "1 App",  beforeVal: "Full LAN", unit: "Blast Radius" } },
    "agent-traffic-scale":        { scene: "wan-globe",        kpi: { label: "Agent Fan-Out",  withVal: "800G",   beforeVal: "Saturated", unit: "Fabric Headroom" } },

    "campus-manual-ops":          { scene: "campus-floor",     kpi: { label: "Provisioning",   withVal: "Minutes",beforeVal: "Days",   unit: "Intent Drift 0%" } },
    "wifi-complaints":            { scene: "campus-floor",     kpi: { label: "Client Health",  withVal: "98 / 100",beforeVal: "54 / 100", unit: "AI-RRM Active" } },
    "flat-network-breach":        { scene: "microseg-zones",   kpi: { label: "Blast Radius",   withVal: "1 Port", beforeVal: "All VLANs", unit: "SGT Zones" } },

    "hybrid-meeting-equity":      { scene: "workplace-room",   kpi: { label: "Audio / Video",  withVal: "4.5 MOS",beforeVal: "2.2 MOS",unit: "AI Noise Strip" } },
    "pbx-eol":                    { scene: "workplace-room",   kpi: { label: "Voice Uptime",   withVal: "99.99%", beforeVal: "EoS Risk",unit: "Cloud + E911" } },
    "contact-center-cx":          { scene: "workplace-room",   kpi: { label: "AI Deflection",  withVal: "60%",    beforeVal: "Voice Queue", unit: "Omnichannel" } },
    "room-quality":               { scene: "workplace-room",   kpi: { label: "Root Cause",     withVal: "< 2 min",beforeVal: "Blame Game", unit: "Room + ISP" } },

    "ai-infra-ready":             { scene: "ai-datacenter",    kpi: { label: "GPU Utilization",withVal: "98%",    beforeVal: "44%",    unit: "Lossless RoCEv2" } },
    "hyperflex-migration":        { scene: "ai-datacenter",    kpi: { label: "Lifecycle",      withVal: "UCS Ready",beforeVal: "HXDP EoM", unit: "Pre-2029 Plan" } },
    "dc-sprawl":                  { scene: "ai-datacenter",    kpi: { label: "Policy Sync",    withVal: "Unified",beforeVal: "Siloed", unit: "ACI + Intersight" } },
    "ai-fabric-bottleneck":       { scene: "ai-datacenter",    kpi: { label: "ECN / Tail Drop",withVal: "0.0%",   beforeVal: "Congested", unit: "Buffer Health" } },
    "ai-stack-deploy":            { scene: "ai-datacenter",    kpi: { label: "AI Pod Rollout", withVal: "Days",   beforeVal: "Weeks",  unit: "Stack Automation" } },
    "ai-run-cost":                { scene: "ai-datacenter",    kpi: { label: "Power & Tokens", withVal: "Metered",beforeVal: "Invoice Shock", unit: "Pre-Prod Clarity" } },

    "threat-dwell-time":          { scene: "soc-radar",        kpi: { label: "Containment",    withVal: "< 90 s", beforeVal: "21 days",unit: "XDR + Talos" } },
    "phishing-email":             { scene: "soc-radar",        kpi: { label: "Inbox Clawback", withVal: "Auto",   beforeVal: "Manual", unit: "Campaign Blocked" } },
    "agentic-soc-trust":          { scene: "soc-radar",        kpi: { label: "Attack Verify",  withVal: "90 sec", beforeVal: "Hours",  unit: "Human Approved" } },
    "vulnerability-prioritization":{ scene: "soc-radar",       kpi: { label: "Fix Focus",      withVal: "Top 2%", beforeVal: "10k CVEs",unit: "Exploit Risk" } },

    "identity-attacks":           { scene: "zero-trust-vault", kpi: { label: "Auth Trust",     withVal: "FIDO2",  beforeVal: "Push Fatigue", unit: "ITDR Continuous" } },
    "ai-app-security":            { scene: "zero-trust-vault", kpi: { label: "Guardrail",      withVal: "100%",   beforeVal: "Unguarded", unit: "Prompt + DLP" } },
    "workload-runtime-protection":{ scene: "zero-trust-vault", kpi: { label: "Exploit Shield", withVal: "Kernel", beforeVal: "Patch Wait", unit: "Zero Reboot" } },
    "nhi-agent-identity":         { scene: "zero-trust-vault", kpi: { label: "NHI Coverage",   withVal: "100%",   beforeVal: "Shadow Keys", unit: "Token Lifecycle" } },
    "agent-trust-gap":            { scene: "zero-trust-vault", kpi: { label: "Agent Eval",     withVal: "Real-Time",beforeVal: "Sampled", unit: "Drift & Cost" } },

    "ot-blind":                   { scene: "ot-factory",       kpi: { label: "OT Visibility",  withVal: "100%",   beforeVal: "Unknown PLCs", unit: "Passive DPI" } },

    "observability-blindspots":   { scene: "telemetry-strata", kpi: { label: "MTTR",           withVal: "Minutes",beforeVal: "War Rooms", unit: "App + Net + Logs" } },
    "tool-sprawl-ops":            { scene: "telemetry-strata", kpi: { label: "Ops Workspace",  withVal: "1 Canvas",beforeVal: "8 Tools", unit: "Shared Context" } },
    "unknown-assets":             { scene: "telemetry-strata", kpi: { label: "Asset Inventory",withVal: "Live AI",beforeVal: "Spreadsheets", unit: "PSIRT + EoL" } },
    "app-performance":            { scene: "telemetry-strata", kpi: { label: "Full-Stack Trace",withVal: "Correlated",beforeVal: "Dev vs Ops", unit: "MELT Signals" } },

    "pqc-readiness":              { scene: "quantum-lattice",  kpi: { label: "Crypto Posture", withVal: "PQC + CBOM",beforeVal: "RSA Harvest", unit: "90-Day Plan" } }
  };

  window.__cpnSolutionBlueprints = {
    PLANE_META,
    SCENE_META,
    BLUEPRINTS,
    get(problemId) {
      const bp = BLUEPRINTS[problemId];
      if (!bp) return null;
      const sc = SCENE_BY_ID[problemId] || { scene: "telemetry-strata", kpi: { label: "Status", withVal: "Active", beforeVal: "Siloed", unit: "Architecture" } };
      return {
        ...bp,
        scene: sc.scene,
        sceneMeta: SCENE_META[sc.scene] || SCENE_META["telemetry-strata"],
        kpi: sc.kpi
      };
    }
  };
})();
