/**
 * Live Scenario & Packet Simulator + Soft Domain Cluster Halos
 * Visual-only cinema simulation running directly inside the live D3 SVG graph (#gm).
 * Supports both flagship scenarios and exact solution-tailored simulations for all 31 Solutions.
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  const SCENARIOS = [
    {
      id: "ransomware",
      short: "Ransomware",
      title: "Ransomware Lateral Movement",
      with: {
        outcome: "1 endpoint isolated · 0 lateral spread · 1.4s containment",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "alert", label: "Anomalous encryption detected on endpoint" },
          { t: "T+0.4s", from: "catalyst-access", to: "ise", role: "shield", label: "ISE quarantines MAC & revokes SGT policy" },
          { t: "T+0.9s", from: "ise", to: "hypershield", role: "shield", label: "Hypershield drops East–West lateral probes" },
          { t: "T+1.4s", from: "hypershield", to: "xdr", role: "shield", label: "XDR + Splunk correlate & close incident" },
          { t: "T+1.8s", from: "xdr", to: "splunk", role: "shield", label: "Agentic SOC publishes verified containment" }
        ]
      },
      without: {
        outcome: "9 families exposed · hours of manual triage",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "threat", label: "Compromised laptop enters flat access VLAN" },
          { t: "T+0.8s", from: "catalyst-access", to: "catalyst-core", role: "threat", label: "No NAC segmentation — spreads to campus core" },
          { t: "T+1.5s", from: "catalyst-core", to: "nexus", role: "threat", label: "Lateral scan breaches data center switching" },
          { t: "T+2.2s", from: "nexus", to: "ucs", role: "threat", label: "Compute & workload tiers encrypted across cluster" },
          { t: "T+3.0s", from: "catalyst-core", to: "sf-enterprise", role: "threat", label: "Disconnected SOC alerts buried in noise" }
        ]
      }
    },
    {
      id: "brownout",
      short: "Branch Brownout",
      title: "Global Branch ISP Brownout",
      with: {
        outcome: "Sub-second SD-WAN failover · 0 dropped Webex calls",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-routers", to: "thousandeyes", role: "alert", label: "ThousandEyes spots 6% transit packet loss" },
          { t: "T+0.4s", from: "thousandeyes", to: "sdwan", role: "shield", label: "App-aware policy triggers automated path shift" },
          { t: "T+0.8s", from: "sdwan", to: "secure-access", role: "shield", label: "Secure Access preserves ZTNA & SSE inspection" },
          { t: "T+1.2s", from: "secure-access", to: "webex-app", role: "shield", label: "Webex & Room Systems stay crystal clear" },
          { t: "T+1.5s", from: "webex-app", to: "room-systems", role: "shield", label: "Hybrid meeting continues without interruption" }
        ]
      },
      without: {
        outcome: "45 min finger-pointing · calls & SaaS stall",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "isr-routers", to: "wan-routers", role: "threat", label: "Primary ISP circuit degrades with hidden jitter" },
          { t: "T+0.9s", from: "wan-routers", to: "webex-meetings", role: "threat", label: "Static routing keeps pinning video to bad path" },
          { t: "T+1.8s", from: "webex-meetings", to: "room-systems", role: "threat", label: "Executive boardroom video freezes & drops" },
          { t: "T+2.6s", from: "isr-routers", to: "webex-calling", role: "threat", label: "No shared visibility between ISP & IT teams" }
        ]
      }
    },
    {
      id: "ai-burst",
      short: "256-GPU AI Burst",
      title: "256-GPU AI Training & Inference Burst",
      with: {
        outcome: "Lossless 800G Ethernet · runtime AI guardrails active",
        color: "#5b8cff",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "silicon-one", role: "shield", label: "UCS AI Pods fire synchronized RoCEv2 bursts" },
          { t: "T+0.5s", from: "silicon-one", to: "nexus", role: "shield", label: "Silicon One / Nexus 9000 balances 800G fabric" },
          { t: "T+1.0s", from: "nexus", to: "nexus-dashboard", role: "shield", label: "Nexus Dashboard + Intersight tune congestion" },
          { t: "T+1.5s", from: "nexus-dashboard", to: "intersight", role: "shield", label: "Power, thermal & GPU utilization synchronized" },
          { t: "T+2.0s", from: "nexus", to: "ai-defense", role: "shield", label: "AI Defense + Hypershield guard runtime prompts" }
        ]
      },
      without: {
        outcome: "38% idle GPU stalls · unguarded model endpoints",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "nexus", role: "threat", label: "Elephant flows collide on oversubscribed fabric" },
          { t: "T+0.9s", from: "nexus", to: "wan-routers", role: "threat", label: "Tail-latency spikes stall GPU collective ops" },
          { t: "T+1.8s", from: "ucs", to: "sf-enterprise", role: "threat", label: "Legacy perimeter blind to prompt injection" },
          { t: "T+2.6s", from: "nexus", to: "appdynamics", role: "threat", label: "Siloed compute & network tools miss root cause" }
        ]
      }
    },
    {
      id: "pqc",
      short: "Post-Quantum",
      title: "Post-Quantum Cryptography Readiness Scan",
      isPqc: true,
      with: {
        outcome: "Live Cisco public PQC roadmap — Dec 2026 & 2027 targets",
        color: "#02c8ff",
        steps: [
          { t: "SCAN 1", from: "cisco-iq", to: "secure-routers", role: "shield", label: "Cisco IQ inventories crypto across WAN & edge" },
          { t: "SCAN 2", from: "secure-routers", to: "catalyst-core", role: "shield", label: "IOS-XE MACsec, IPsec & SSH target Dec 2026 PQC" },
          { t: "SCAN 3", from: "catalyst-core", to: "sf-enterprise", role: "shield", label: "Secure Firewall & ISE enforce quantum-safe tunnels" },
          { t: "SCAN 4", from: "sf-enterprise", to: "nexus", role: "shield", label: "Data center fabric & Cloud Control align to CNSA 2.0" }
        ]
      },
      without: {
        outcome: "Harvest-Now-Decrypt-Later exposure on legacy tunnels",
        color: "#ff9000",
        steps: [
          { t: "RISK 1", from: "isr-routers", to: "wan-routers", role: "threat", label: "Classical RSA/ECC VPN traffic recorded in transit" },
          { t: "RISK 2", from: "wan-routers", to: "sf-branch", role: "threat", label: "Long-lived financial & clinical data remains exposed" },
          { t: "RISK 3", from: "sf-branch", to: "nexus", role: "threat", label: "Manual cert inventory misses shadow tunnels" }
        ]
      }
    }
  ];

  // Direct mappings for Solutions that align 1:1 with a flagship scenario
  const FLAGSHIP_BY_SOLUTION = {
    "branch-app-experience": "brownout",
    "flat-network-breach": "ransomware",
    "threat-dwell-time": "ransomware",
    "ai-infra-ready": "ai-burst",
    "ai-fabric-bottleneck": "ai-burst",
    "pqc-readiness": "pqc"
  };

  // Curated solution-exact simulations for every domain-specific Solution
  const SOLUTION_SCENARIOS = {
    "contact-center-cx": {
      short: "Contact Center CX",
      title: "Cloud Contact Center & Omnichannel AI Agents",
      with: {
        outcome: "AI self-service resolves routine requests · seamless warm handoff",
        color: "#2dce5c",
        steps: [
          { t: "T+0.0s", from: "webex-connect", to: "webex-cc", role: "shield", label: "SMS, WhatsApp & voice arrive on Webex Connect CPaaS" },
          { t: "T+0.5s", from: "webex-cc", to: "webex-app", role: "shield", label: "Webex Contact Center AI Agent authenticates & triages intent" },
          { t: "T+1.1s", from: "webex-app", to: "webex-calling", role: "shield", label: "Complex cases warm-transfer with full context to specialists" },
          { t: "T+1.6s", from: "webex-cc", to: "thousandeyes", role: "shield", label: "ThousandEyes assures crystal-clear voice quality end-to-end" }
        ]
      },
      without: {
        outcome: "Long hold queues · customers repeat context across channels",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "unified-cm", to: "ip-phones", role: "threat", label: "Rigid on-prem IVR traps callers in menu loops" },
          { t: "T+1.0s", from: "ip-phones", to: "webex-cc", role: "threat", label: "Chat, SMS & voice sit in disconnected legacy queues" },
          { t: "T+2.0s", from: "webex-cc", to: "webex-app", role: "threat", label: "Agents alt-tab across siloed tools with zero customer history" }
        ]
      }
    },
    "hybrid-meeting-equity": {
      short: "Hybrid Rooms",
      title: "Equitable Hybrid Meetings & AI-Powered Rooms",
      with: {
        outcome: "Automatic speaker framing · zero-friction one-button join",
        color: "#2dce5c",
        steps: [
          { t: "T+0.0s", from: "room-systems", to: "webex-meetings", role: "shield", label: "Room Bar / Kit AI frames every in-room participant equally" },
          { t: "T+0.5s", from: "webex-meetings", to: "desk-devices", role: "shield", label: "Remote Desk Pro & Webex App receive crystal HD streams" },
          { t: "T+1.0s", from: "desk-devices", to: "cisco-headsets", role: "shield", label: "AI noise removal isolates voices across open offices" },
          { t: "T+1.5s", from: "room-systems", to: "webex-app", role: "shield", label: "AI Assistant publishes action items & recap in Webex" }
        ]
      },
      without: {
        outcome: "10 min cable hunts · remote attendees feel invisible",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "room-systems", to: "webex-meetings", role: "threat", label: "Bowling-alley wide camera leaves remote participants excluded" },
          { t: "T+1.0s", from: "webex-meetings", to: "desk-devices", role: "threat", label: "Incompatible USB dongles delay executive meetings by 10+ min" },
          { t: "T+2.0s", from: "desk-devices", to: "webex-app", role: "threat", label: "Echo & room noise disrupt hybrid collaboration" }
        ]
      }
    },
    "pbx-eol": {
      short: "Cloud Calling",
      title: "Modern Calling Architecture (Webex Calling & Hybrid UCM)",
      with: {
        outcome: "Zero-downtime phased cloud migration · unified dial plan",
        color: "#2dce5c",
        steps: [
          { t: "T+0.0s", from: "unified-cm", to: "webex-calling", role: "shield", label: "Site-by-site migration links UCM trunks to Webex Calling" },
          { t: "T+0.6s", from: "webex-calling", to: "ip-phones", role: "shield", label: "Cisco 9800 Series IP Phones register automatically in cloud" },
          { t: "T+1.2s", from: "ip-phones", to: "webex-app", role: "shield", label: "Single enterprise number rings desk phone & Webex App" },
          { t: "T+1.8s", from: "webex-calling", to: "thousandeyes", role: "shield", label: "PSTN & cloud voice quality monitored proactively" }
        ]
      },
      without: {
        outcome: "Aging PBX maintenance risk · stranded branch telephony",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "unified-cm", to: "ip-phones", role: "threat", label: "End-of-life PBX appliances require costly emergency patches" },
          { t: "T+1.0s", from: "ip-phones", to: "isr-routers", role: "threat", label: "Forklift cutovers risk branch voice outages & dial-plan breaks" },
          { t: "T+2.0s", from: "isr-routers", to: "webex-app", role: "threat", label: "Mobile & hybrid staff split across disconnected numbers" }
        ]
      }
    },
    "room-quality": {
      short: "Room Quality",
      title: "Proactive Meeting Quality & Cross-Domain Root Cause",
      with: {
        outcome: "Pinpoint room audio/network jitter in minutes before execs notice",
        color: "#2dce5c",
        steps: [
          { t: "T+0.0s", from: "room-systems", to: "webex-meetings", role: "alert", label: "Boardroom codec reports 3% upstream media jitter" },
          { t: "T+0.5s", from: "webex-meetings", to: "thousandeyes", role: "shield", label: "ThousandEyes correlates Control Hub metrics to exact ISP hop" },
          { t: "T+1.1s", from: "thousandeyes", to: "sdwan", role: "shield", label: "SD-WAN shifts media flow to clean secondary circuit" },
          { t: "T+1.6s", from: "sdwan", to: "room-systems", role: "shield", label: "Executive call stabilizes with zero visible freeze" }
        ]
      },
      without: {
        outcome: "AV blames IT, IT blames ISP — exec meeting ruined",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "room-systems", to: "webex-meetings", role: "threat", label: "Boardroom video freezes mid-board meeting" },
          { t: "T+1.0s", from: "webex-meetings", to: "wan-routers", role: "threat", label: "No shared visibility between AV room logs & WAN path" },
          { t: "T+2.0s", from: "wan-routers", to: "catalyst-access", role: "threat", label: "Hours spent reproducing an intermittent transient fault" }
        ]
      }
    },
    "wifi-complaints": {
      short: "Wi-Fi Assurance",
      title: "Self-Optimizing Wireless & Client-Level Visibility",
      with: {
        outcome: "Per-client health scores · AI-driven RF tuning eliminates dead zones",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "catalyst-wireless", to: "catalyst-center", role: "alert", label: "Client onboarding latency spikes in Wing B auditorium" },
          { t: "T+0.6s", from: "catalyst-center", to: "meraki-wireless", role: "shield", label: "AI RRM auto-tunes channels & power across campus APs" },
          { t: "T+1.2s", from: "catalyst-center", to: "ise", role: "shield", label: "Assurance confirms clean RADIUS auth & DHCP handshakes" },
          { t: "T+1.8s", from: "catalyst-wireless", to: "catalyst-access", role: "shield", label: "Seamless Wi-Fi 7 roaming restored with zero walk-arounds" }
        ]
      },
      without: {
        outcome: "Guesswork & manual laptop site walks on every Wi-Fi ticket",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "catalyst-wireless", to: "catalyst-access", role: "threat", label: "Co-channel interference degrades calls across floor" },
          { t: "T+1.0s", from: "catalyst-access", to: "meraki-wireless", role: "threat", label: "No client-level telemetry — issue disappears before triage" },
          { t: "T+2.0s", from: "meraki-wireless", to: "catalyst-core", role: "threat", label: "Help desk tickets pile up with no root cause proof" }
        ]
      }
    },
    "campus-manual-ops": {
      short: "Campus Ops",
      title: "Intent-Based Campus & Branch Automation",
      with: {
        outcome: "Template-based provisioning · zero config drift across sites",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "catalyst-center", to: "catalyst-core", role: "shield", label: "Intent policy pushed cleanly to core & distribution" },
          { t: "T+0.6s", from: "catalyst-core", to: "catalyst-access", role: "shield", label: "Zero-touch PnP provisions access closets in minutes" },
          { t: "T+1.2s", from: "catalyst-access", to: "catalyst-wireless", role: "shield", label: "Consistent wired + wireless QoS & security profiles applied" },
          { t: "T+1.8s", from: "catalyst-center", to: "meraki-switches", role: "shield", label: "Continuous assurance flags drift before tickets open" }
        ]
      },
      without: {
        outcome: "After-hours CLI pushes · brittle snowflake configs across closets",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "catalyst-core", to: "catalyst-access", role: "threat", label: "Manual CLI edits introduce mismatched VLANs & ACLs" },
          { t: "T+1.0s", from: "catalyst-access", to: "catalyst-wireless", role: "threat", label: "Weekend change window rolls back after outage" },
          { t: "T+2.0s", from: "catalyst-access", to: "meraki-switches", role: "threat", label: "Engineers spend 80% of week firefighting drift" }
        ]
      }
    },
    "vpn-overload": {
      short: "Zero Trust SSE",
      title: "Least-Privilege Remote Access (ZTNA + Secure Access)",
      with: {
        outcome: "Per-app least-privilege access · zero VPN headend bottlenecks",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-client", to: "duo", role: "shield", label: "Duo verifies phishing-resistant MFA & device posture" },
          { t: "T+0.6s", from: "duo", to: "secure-access", role: "shield", label: "Cisco Secure Access grants per-app ZTNA without flat VPN" },
          { t: "T+1.2s", from: "secure-access", to: "thousandeyes", role: "shield", label: "Cloud SSE routes direct to SaaS & private apps cleanly" },
          { t: "T+1.8s", from: "secure-access", to: "xdr", role: "shield", label: "Continuous inspection revokes session if posture drifts" }
        ]
      },
      without: {
        outcome: "Slow hair-pinned VPN · over-privileged network access",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "secure-client", to: "sf-enterprise", role: "threat", label: "Remote workforce congests central on-prem VPN headend" },
          { t: "T+1.0s", from: "sf-enterprise", to: "catalyst-core", role: "threat", label: "Once connected, VPN grants broad internal subnet reachability" },
          { t: "T+2.0s", from: "catalyst-core", to: "nexus", role: "threat", label: "Stolen remote credentials unlock internal data center apps" }
        ]
      }
    },
    "phishing-email": {
      short: "Email Defense",
      title: "Layered Email & Phishing Defense",
      with: {
        outcome: "Phishing payloads neutralized · account takeover blocked automatically",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "talos", to: "secure-email", role: "alert", label: "Talos intelligence flags novel BEC & credential lure" },
          { t: "T+0.5s", from: "secure-email", to: "xdr", role: "shield", label: "Secure Email quarantines message & alerts Cisco XDR" },
          { t: "T+1.1s", from: "xdr", to: "secure-endpoint", role: "shield", label: "XDR sweeps all mailboxes & verifies zero endpoint execution" },
          { t: "T+1.6s", from: "xdr", to: "duo", role: "shield", label: "Suspicious session tokens revoked automatically" }
        ]
      },
      without: {
        outcome: "Credential phish bypasses basic gateway → mailbox compromise",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "secure-email", to: "secure-endpoint", role: "threat", label: "Targeted phishing link slips past static signature filter" },
          { t: "T+1.0s", from: "secure-endpoint", to: "catalyst-access", role: "threat", label: "User enters credentials on spoofed SSO page" },
          { t: "T+2.0s", from: "catalyst-access", to: "nexus", role: "threat", label: "Attacker pivots silently using valid user account" }
        ]
      }
    },
    "identity-attacks": {
      short: "Identity Security",
      title: "Phishing-Resistant Identity & Continuous Trust",
      with: {
        outcome: "Passkey/FIDO2 MFA + Identity Intelligence stop credential abuse",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "identity-intel", to: "duo", role: "alert", label: "Identity Intelligence spots impossible-travel token replay" },
          { t: "T+0.5s", from: "duo", to: "secure-access", role: "shield", label: "Duo enforces FIDO2 step-up & blocks risky session" },
          { t: "T+1.1s", from: "secure-access", to: "ise", role: "shield", label: "ISE restricts campus & VPN privileges in real time" },
          { t: "T+1.6s", from: "identity-intel", to: "xdr", role: "shield", label: "XDR correlates identity graph across SaaS & on-prem" }
        ]
      },
      without: {
        outcome: "MFA fatigue & stolen session cookies bypass perimeter firewalls",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "duo", to: "secure-access", role: "threat", label: "Attacker replays stolen OAuth session token" },
          { t: "T+1.0s", from: "secure-access", to: "nexus", role: "threat", label: "Legacy tools trust login without continuous behavior checks" },
          { t: "T+2.0s", from: "nexus", to: "ucs", role: "threat", label: "Privilege escalation goes unnoticed for weeks" }
        ]
      }
    },
    "ai-app-security": {
      short: "AI Defense",
      title: "AI Runtime Guardrails & Model Security",
      with: {
        outcome: "Prompt injection & PII leakage blocked at runtime across models",
        color: "#5b8cff",
        steps: [
          { t: "T+0.0s", from: "ai-defense", to: "hypershield", role: "alert", label: "AI Defense discovers shadow LLM & intercepts prompt injection" },
          { t: "T+0.6s", from: "ai-defense", to: "secure-access", role: "shield", label: "Runtime guardrails redact PII & block unsafe tool calls" },
          { t: "T+1.2s", from: "ai-defense", to: "splunk", role: "shield", label: "Splunk Agent Observability logs full audit trace & cost" }
        ]
      },
      without: {
        outcome: "Shadow AI leaks proprietary data · unguarded prompt jailbreaks",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "sf-enterprise", role: "threat", label: "Traditional firewall cannot inspect semantic LLM prompts" },
          { t: "T+1.0s", from: "sf-enterprise", to: "wan-routers", role: "threat", label: "Sensitive source code & customer PII exfiltrated via prompt" },
          { t: "T+2.0s", from: "ucs", to: "nexus", role: "threat", label: "Compromised AI agent executes unauthorized internal API calls" }
        ]
      }
    },
    "workload-runtime-protection": {
      short: "Hypershield",
      title: "Autonomous Workload Protection & Microsegmentation",
      with: {
        outcome: "Exploit blocked in dual data plane · zero downtime virtual patching",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-workload", to: "hypershield", role: "alert", label: "CVE exploit targets unpatched workload in hybrid cluster" },
          { t: "T+0.5s", from: "hypershield", to: "nexus", role: "shield", label: "Hypershield tests & deploys compensating control in DPU/eBPF" },
          { t: "T+1.1s", from: "hypershield", to: "xdr", role: "shield", label: "Lateral East–West path sealed without rebooting apps" }
        ]
      },
      without: {
        outcome: "Weeks of patch lag · flat East–West data center exposure",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "nexus", role: "threat", label: "Zero-day exploit hits workload during maintenance freeze" },
          { t: "T+1.0s", from: "nexus", to: "aci", role: "threat", label: "No workload microsegmentation allows East–West spread" },
          { t: "T+2.0s", from: "aci", to: "sf-enterprise", role: "threat", label: "Emergency outage required to patch production tier" }
        ]
      }
    },
    "ot-blind": {
      short: "Industrial OT",
      title: "Passive OT Visibility & Industrial Zero Trust",
      with: {
        outcome: "Every PLC & sensor discovered passively · zero plant disruption",
        color: "#ff9000",
        steps: [
          { t: "T+0.0s", from: "industrial-eth", to: "cyber-vision", role: "shield", label: "Industrial switches stream passive OT telemetry to Cyber Vision" },
          { t: "T+0.6s", from: "cyber-vision", to: "ise", role: "shield", label: "ISE classifies PLCs & pushes zero-trust zone policies" },
          { t: "T+1.2s", from: "ise", to: "sf-branch", role: "shield", label: "Secure Firewall isolates IT/OT boundary cleanly" },
          { t: "T+1.8s", from: "sf-branch", to: "secure-equipment", role: "shield", label: "Vendors get governed remote access via Secure Equipment Access" }
        ]
      },
      without: {
        outcome: "Blind factory floor · vendor VPN exposes critical PLCs",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "industrial-eth", to: "catalyst-access", role: "threat", label: "Active IT scanners crash sensitive legacy industrial PLCs" },
          { t: "T+1.0s", from: "catalyst-access", to: "sf-branch", role: "threat", label: "Shared contractor VPN grants unrestricted plant network access" },
          { t: "T+2.0s", from: "sf-branch", to: "nexus", role: "threat", label: "IT malware crosses straight into OT production lines" }
        ]
      }
    },
    "observability-blindspots": {
      short: "Full-Stack Ops",
      title: "Cross-Domain Observability (Splunk + ThousandEyes + AppDynamics)",
      with: {
        outcome: "Shared evidence from code to cloud to ISP — MTTR cut to minutes",
        color: "#ff9000",
        steps: [
          { t: "T+0.0s", from: "appdynamics", to: "fso", role: "alert", label: "AppDynamics flags checkout latency impacting revenue" },
          { t: "T+0.5s", from: "fso", to: "thousandeyes", role: "shield", label: "ThousandEyes isolates external cloud API transit degradation" },
          { t: "T+1.1s", from: "thousandeyes", to: "splunk", role: "shield", label: "Splunk correlates logs, traces & network telemetry in one view" },
          { t: "T+1.6s", from: "splunk", to: "cloud-control", role: "shield", label: "NetOps & AppOps resolve root cause with shared proof" }
        ]
      },
      without: {
        outcome: "War-room blame game across siloed APM, log & network tools",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "appdynamics", to: "nexus", role: "threat", label: "Checkout slows down — dashboards show conflicting green lights" },
          { t: "T+1.0s", from: "nexus", to: "wan-routers", role: "threat", label: "AppOps, NetOps & Cloud teams open parallel war rooms" },
          { t: "T+2.0s", from: "wan-routers", to: "splunk", role: "threat", label: "Hours lost correlating disjoint logs by hand" }
        ]
      }
    },
    "app-performance": {
      short: "App Performance",
      title: "Full-Stack Application Performance & Digital Experience",
      with: {
        outcome: "Business KPIs tied directly to code, cloud & network health",
        color: "#ff9000",
        steps: [
          { t: "T+0.0s", from: "appdynamics", to: "thousandeyes", role: "shield", label: "AppDynamics traces slow transaction straight to external CDN hop" },
          { t: "T+0.6s", from: "thousandeyes", to: "fso", role: "shield", label: "Full-Stack Observability quantifies business transaction impact" },
          { t: "T+1.2s", from: "fso", to: "splunk", role: "shield", label: "Splunk triggers automated remediation before SLA breach" }
        ]
      },
      without: {
        outcome: "Customers abandon slow apps before IT finds the bottleneck",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "appdynamics", to: "ucs", role: "threat", label: "Application slows down while infrastructure CPU looks normal" },
          { t: "T+1.0s", from: "ucs", to: "wan-routers", role: "threat", label: "No visibility into third-party SaaS & DNS dependencies" },
          { t: "T+2.0s", from: "wan-routers", to: "splunk", role: "threat", label: "Support queues spike before engineering finds root cause" }
        ]
      }
    },
    "agentic-soc-trust": {
      short: "Agentic SOC",
      title: "Agentic SOC — Instant Attack Verification & Governed Response",
      with: {
        outcome: "Attacks validated in minutes with inspectable analyst evidence",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "xdr", to: "splunk", role: "alert", label: "High-severity multi-stage alert enters Splunk + XDR" },
          { t: "T+0.5s", from: "splunk", to: "identity-intel", role: "shield", label: "Agentic SOC verifies identity & lateral telemetry automatically" },
          { t: "T+1.1s", from: "identity-intel", to: "cloud-control", role: "shield", label: "Evidence graph presented for 1-click analyst approval" },
          { t: "T+1.6s", from: "cloud-control", to: "xdr", role: "shield", label: "Governed containment closes incident in minutes" }
        ]
      },
      without: {
        outcome: "Alert fatigue · analysts drown in unverified false positives",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "xdr", to: "splunk", role: "threat", label: "Thousands of unenriched SIEM alerts flood tier-1 queue" },
          { t: "T+1.0s", from: "splunk", to: "secure-endpoint", role: "threat", label: "Manual evidence gathering takes hours per investigation" },
          { t: "T+2.0s", from: "secure-endpoint", to: "nexus", role: "threat", label: "True attack hides in backlog while dwell time grows" }
        ]
      }
    },
    "hyperflex-migration": {
      short: "HX Migration",
      title: "Planned HyperFlex Modernization to UCS X-Series & Intersight",
      with: {
        outcome: "Zero-surprise transition well ahead of Feb 2029 last support",
        color: "#5b8cff",
        steps: [
          { t: "T+0.0s", from: "hyperflex", to: "intersight", role: "alert", label: "Intersight inventories legacy HyperFlex clusters & workloads" },
          { t: "T+0.6s", from: "intersight", to: "ucs", role: "shield", label: "Workloads migrate cleanly onto modular UCS X-Series compute" },
          { t: "T+1.2s", from: "ucs", to: "nexus", role: "shield", label: "Unified Nexus fabric delivers AI-ready density & longevity" }
        ]
      },
      without: {
        outcome: "Unsupported legacy HCI risk · rushed emergency hardware swaps",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "hyperflex", to: "nexus", role: "threat", label: "EOS/EOL HXDP clusters accumulate unpatched security debt" },
          { t: "T+1.0s", from: "nexus", to: "ucs", role: "threat", label: "Last-minute hardware replacement causes unplanned downtime" }
        ]
      }
    }
  };

  /** Synthesize a clean, accurate scenario dynamically from ANY Solution object if not in overrides. */
  function buildDynamicSolutionScenario(o) {
    const fams = (o.familyIds || []).filter(id => nodePos(id));
    // Ensure at least 2 hops by pairing single-family outcomes with closely related Cisco platform nodes
    const chain = fams.slice(0, 5);
    if (chain.length === 1) {
      const only = chain[0];
      const partner = only === "cloud-control" ? ["catalyst-center", "splunk", "cisco-iq"]
        : only === "cisco-iq" ? ["catalyst-center", "intersight", "splunk"]
        : only === "vuln-mgmt" ? ["xdr", "hypershield", "splunk"]
        : only === "splunk" ? ["ai-defense", "thousandeyes", "cloud-control"]
        : ["cloud-control", "splunk"];
      partner.forEach(p => { if (p !== only && nodePos(p) && chain.length < 4) chain.push(p); });
    }
    const nameOf = id => (window.nodeById?.[id]?.name || id);
    const shortTitle = (o.outcome || o.id).replace(/\.$/, "").slice(0, 22) + ((o.outcome || "").length > 22 ? "…" : "");
    const withSteps = [];
    for (let i = 0; i < chain.length - 1; i++) {
      withSteps.push({
        t: `STEP ${i + 1}`,
        from: chain[i],
        to: chain[i + 1],
        role: i === 0 ? "alert" : "shield",
        label: `${nameOf(chain[i])} coordinates with ${nameOf(chain[i + 1])}`
      });
    }
    const withoutSteps = withSteps.slice(0, 3).map((s, i) => ({
      t: `GAP ${i + 1}`,
      from: s.from,
      to: s.to,
      role: "threat",
      label: i === 0 ? (o.symptom || "Disconnected tools slow detection & response").slice(0, 68)
        : `Manual handoff bottleneck between ${nameOf(s.from)} & ${nameOf(s.to)}`
    }));

    const pillarCol = o.pillar === "ai-dc" ? "#5b8cff" : o.pillar === "workplaces" ? "#2dce5c" : "#02c8ff";
    return {
      id: "sol:" + o.id,
      isCustom: true,
      short: shortTitle,
      title: o.outcome || o.id,
      with: {
        outcome: o.proof?.after || `Unified One Cisco flow across ${fams.length} families`,
        color: pillarCol,
        steps: withSteps
      },
      without: {
        outcome: o.proof?.before || "Siloed legacy tools & manual triage",
        color: "#ff2d5f",
        steps: withoutSteps
      }
    };
  }

  const state = {
    active: false,
    paused: false,
    scenarioId: "ransomware",
    customScenario: null,
    mode: "with", // "with" | "without"
    rafId: 0,
    startTime: 0,
    elapsedBeforePause: 0,
    lastStepIdx: -1,
    activeArcs: []
  };

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function currentScenario() {
    if (state.customScenario && state.scenarioId === state.customScenario.id) {
      return state.customScenario;
    }
    return SCENARIOS.find(s => s.id === state.scenarioId) || SCENARIOS[0];
  }

  function currentTrack() {
    const sc = currentScenario();
    return state.mode === "without" ? sc.without : sc.with;
  }

  /** Lookup live SVG coordinates for a family node id from D3 bound data. */
  function nodePos(id) {
    const nodes = document.querySelectorAll("#gs g.nd");
    for (let i = 0; i < nodes.length; i++) {
      const d = nodes[i].__data__;
      if (d && d.id === id && Number.isFinite(d.x) && Number.isFinite(d.y)) {
        return { x: d.x, y: d.y, el: nodes[i], data: d };
      }
    }
    return null;
  }

  function getGraphRoot() {
    return document.getElementById("gm")
      || document.querySelector("#gs g.nd")?.parentNode?.parentNode
      || document.querySelector("#gs > g");
  }

  function ensureSvgLayers() {
    const gm = getGraphRoot();
    if (!gm) return null;
    let layer = document.getElementById("cpn-sim-layer");
    if (!layer) {
      layer = svgEl("g", { id: "cpn-sim-layer" });
      gm.appendChild(layer);
    }
    return layer;
  }

  /** Soft glowing domain cluster halos behind the Families graph (subtle even at rest). */
  function refreshDomainHalos() {
    const gm = getGraphRoot();
    if (!gm) return;
    let halos = document.getElementById("cpn-domain-halos");
    if (!halos) {
      halos = svgEl("g", { id: "cpn-domain-halos" });
      gm.insertBefore(halos, gm.firstChild);
    }
    if (typeof window.getViewMode === "function" && window.getViewMode() !== "families") {
      halos.innerHTML = "";
      return;
    }
    const buckets = {};
    document.querySelectorAll("#gs g.nd").forEach(el => {
      const d = el.__data__;
      if (!d || !d.category || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
      if (!buckets[d.category]) buckets[d.category] = { xs: [], ys: [] };
      buckets[d.category].xs.push(d.x);
      buckets[d.category].ys.push(d.y);
    });
    const COLORS = {
      networking: "rgba(2,200,255,0.09)",
      security: "rgba(255,0,127,0.075)",
      collaboration: "rgba(45,206,92,0.075)",
      observability: "rgba(255,144,0,0.075)",
      computing: "rgba(91,140,255,0.09)"
    };
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    halos.innerHTML = "";
    Object.entries(buckets).forEach(([cat, b]) => {
      if (b.xs.length < 2) return;
      const cx = b.xs.reduce((a, v) => a + v, 0) / b.xs.length;
      const cy = b.ys.reduce((a, v) => a + v, 0) / b.ys.length;
      let maxR = 90;
      for (let i = 0; i < b.xs.length; i++) {
        const dist = Math.hypot(b.xs[i] - cx, b.ys[i] - cy);
        if (dist > maxR) maxR = dist;
      }
      const r = Math.min(260, maxR + 55);
      const circle = svgEl("circle", {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: r.toFixed(1),
        fill: COLORS[cat] || "rgba(2,200,255,0.06)",
        opacity: isLight ? "0.45" : "0.85",
        style: "filter:blur(34px)"
      });
      halos.appendChild(circle);
    });
  }

  function curvedPathD(a, b, bendSign) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const bend = Math.min(84, dist * 0.24) * (bendSign || 1);
    const mx = (a.x + b.x) / 2 - (dy / dist) * bend;
    const my = (a.y + b.y) / 2 + (dx / dist) * bend;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }

  function spawnRing(layer, x, y, color) {
    const c = svgEl("circle", {
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: "16",
      fill: "none",
      stroke: color,
      "stroke-width": "2.4",
      class: "sim-ring"
    });
    layer.appendChild(c);
    setTimeout(() => c.remove(), 1400);
  }

  function clearNodeClasses() {
    document.querySelectorAll("#gs g.nd").forEach(el => {
      el.classList.remove("sim-dim", "sim-lit", "sim-threat", "sim-shield", "sim-pqc-dec", "sim-pqc-2027", "sim-pqc-assess");
    });
  }

  function applyNodeHighlights(stepIndex) {
    const sc = currentScenario();
    const track = currentTrack();
    const touched = new Set();
    const roles = new Map();
    for (let i = 0; i <= stepIndex && i < track.steps.length; i++) {
      const st = track.steps[i];
      touched.add(st.from);
      touched.add(st.to);
      roles.set(st.to, st.role);
      if (!roles.has(st.from)) roles.set(st.from, st.role);
    }

    document.querySelectorAll("#gs g.nd").forEach(el => {
      const d = el.__data__;
      if (!d) return;
      el.classList.remove("sim-dim", "sim-lit", "sim-threat", "sim-shield", "sim-pqc-dec", "sim-pqc-2027", "sim-pqc-assess");

      if (sc.isPqc && state.mode === "with" && window.__cpnPQC?.status) {
        const pqcSt = window.__cpnPQC.status(d.id);
        if (pqcSt === "dec") { el.classList.add("sim-pqc-dec"); return; }
        if (pqcSt === "2027") { el.classList.add("sim-pqc-2027"); return; }
        if (pqcSt === "assess") { el.classList.add("sim-pqc-assess"); return; }
        if (!touched.has(d.id)) { el.classList.add("sim-dim"); return; }
      }

      if (!touched.has(d.id)) {
        el.classList.add("sim-dim");
      } else {
        const r = roles.get(d.id);
        if (state.mode === "without" || r === "threat") el.classList.add("sim-threat");
        else if (r === "shield") el.classList.add("sim-shield");
        else el.classList.add("sim-lit");
      }
    });
  }

  function rebuildArcs() {
    const layer = ensureSvgLayers();
    if (!layer) return;
    layer.innerHTML = "";
    state.activeArcs = [];
    const track = currentTrack();

    track.steps.forEach((st, idx) => {
      const a = nodePos(st.from);
      const b = nodePos(st.to);
      if (!a || !b) return;
      const d = curvedPathD(a, b, idx % 2 === 0 ? 1 : -1);
      const col = state.mode === "without" ? "#ff2d5f" : (st.role === "alert" ? "#ff9000" : track.color);

      const glow = svgEl("path", {
        d,
        class: "sim-arc-glow",
        stroke: col,
        "stroke-width": "7",
        "stroke-opacity": "0"
      });
      const base = svgEl("path", {
        d,
        class: "sim-arc-base",
        stroke: col,
        "stroke-width": "2.4",
        "stroke-opacity": "0"
      });
      const pktHalo = svgEl("circle", {
        r: "11",
        fill: col,
        opacity: "0",
        style: "filter:blur(4px)"
      });
      const pktCore = svgEl("circle", {
        r: "4.5",
        fill: "#ffffff",
        stroke: col,
        "stroke-width": "2",
        opacity: "0"
      });
      layer.appendChild(glow);
      layer.appendChild(base);
      layer.appendChild(pktHalo);
      layer.appendChild(pktCore);
      state.activeArcs.push({ idx, st, a, b, col, base, glow, pktHalo, pktCore, len: base.getTotalLength() });
    });
  }

  function renderScenarioTabs() {
    const tabs = document.querySelector("#sim-hud-top .sim-scen-tabs");
    if (!tabs) return;
    const list = state.customScenario ? [state.customScenario, ...SCENARIOS] : SCENARIOS;
    tabs.innerHTML = list.map(s => `<button type="button" class="sim-scen-btn" data-scen="${s.id}">${s.short}</button>`).join("");
    tabs.querySelectorAll(".sim-scen-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.scenarioId = btn.dataset.scen;
        restartPlayback();
      });
    });
  }

  function renderHud() {
    const top = document.getElementById("sim-hud-top");
    const bot = document.getElementById("sim-hud-bot");
    if (!top || !bot) return;
    renderScenarioTabs();
    const sc = currentScenario();
    const track = currentTrack();

    top.querySelectorAll(".sim-scen-btn").forEach(b => b.classList.toggle("on", b.dataset.scen === state.scenarioId));
    top.querySelectorAll(".sim-mode-btn").forEach(b => b.classList.toggle("on", b.dataset.simMode === state.mode));
    const pauseBtn = document.getElementById("sim-pause-btn");
    if (pauseBtn) pauseBtn.textContent = state.paused ? "▶ Play" : "❚❚ Pause";

    const provClass = sc.isPqc ? "sim-prov is-public" : "sim-prov";
    const provLabel = sc.isPqc ? "PUBLIC ROADMAP" : "ILLUSTRATIVE";
    bot.classList.toggle("is-without", state.mode === "without");
    bot.innerHTML = `
      <div class="sim-bot-top">
        <div class="sim-bot-title">
          <span>${sc.title}</span>
          <span class="${provClass}">${provLabel}</span>
        </div>
        <span class="sim-outcome-pill">${track.outcome}</span>
      </div>
      <div class="sim-steps-row">
        ${track.steps.map((s, i) => `
          <div class="sim-step-card" data-sim-step="${i}">
            <div class="sim-step-t">${s.t}</div>
            <div class="sim-step-lbl">${s.label}</div>
          </div>`).join("")}
      </div>`;
  }

  function updateStepCards(curIdx) {
    document.querySelectorAll("#sim-hud-bot .sim-step-card").forEach(c => {
      const i = Number(c.dataset.simStep);
      c.classList.toggle("cur", i === curIdx);
      c.classList.toggle("done", i < curIdx);
    });
  }

  function tick(now) {
    if (!state.active) return;
    state.rafId = requestAnimationFrame(tick);
    if (state.paused) return;

    const STEP_MS = 1450;
    const HOLD_MS = 1800;
    const count = Math.max(1, state.activeArcs.length);
    const totalMs = count * STEP_MS + HOLD_MS;
    const elapsed = (now - state.startTime + state.elapsedBeforePause) % totalMs;
    const curStep = Math.min(count - 1, Math.floor(elapsed / STEP_MS));

    if (curStep !== state.lastStepIdx) {
      state.lastStepIdx = curStep;
      applyNodeHighlights(curStep);
      updateStepCards(curStep);
      const arc = state.activeArcs[curStep];
      const layer = document.getElementById("cpn-sim-layer");
      if (arc && layer) {
        spawnRing(layer, arc.a.x, arc.a.y, arc.col);
        setTimeout(() => {
          if (state.active && state.lastStepIdx === curStep) spawnRing(layer, arc.b.x, arc.b.y, arc.col);
        }, Math.round(STEP_MS * 0.62));
      }
    }

    state.activeArcs.forEach(arc => {
      const start = arc.idx * STEP_MS;
      const localT = (elapsed - start) / STEP_MS;
      if (localT < 0) {
        arc.base.setAttribute("stroke-opacity", "0");
        arc.glow.setAttribute("stroke-opacity", "0");
        arc.pktHalo.setAttribute("opacity", "0");
        arc.pktCore.setAttribute("opacity", "0");
      } else if (localT <= 1) {
        arc.base.setAttribute("stroke-opacity", "0.92");
        arc.glow.setAttribute("stroke-opacity", "0.42");
        const pt = arc.base.getPointAtLength(Math.min(arc.len, localT * arc.len));
        arc.pktHalo.setAttribute("cx", pt.x.toFixed(1));
        arc.pktHalo.setAttribute("cy", pt.y.toFixed(1));
        arc.pktHalo.setAttribute("opacity", "0.85");
        arc.pktCore.setAttribute("cx", pt.x.toFixed(1));
        arc.pktCore.setAttribute("cy", pt.y.toFixed(1));
        arc.pktCore.setAttribute("opacity", "1");
      } else {
        arc.base.setAttribute("stroke-opacity", "0.52");
        arc.glow.setAttribute("stroke-opacity", "0.18");
        arc.pktHalo.setAttribute("opacity", "0");
        arc.pktCore.setAttribute("opacity", "0");
      }
    });
  }

  function restartPlayback() {
    cancelAnimationFrame(state.rafId);
    state.lastStepIdx = -1;
    state.elapsedBeforePause = 0;
    state.startTime = performance.now();
    state.paused = false;
    rebuildArcs();
    renderHud();
    state.rafId = requestAnimationFrame(tick);
  }

  function open(opts = {}) {
    window.__cpnTimeMachine?.close?.();
    window.__cpnSolutionsUI?.closeOverlay?.();
    window.closeGuidedWizard?.(false);
    window.CPN_RefreshTimeline?.close?.();
    window.CPN_AcquisitionTimeline?.close?.();

    if (opts.customScenario) {
      state.customScenario = opts.customScenario;
      state.scenarioId = opts.customScenario.id;
    } else {
      state.customScenario = null;
      if (opts.scenario) state.scenarioId = opts.scenario;
    }
    if (opts.mode) state.mode = opts.mode;

    const ensureFamilies = typeof window.getViewMode === "function" && window.getViewMode() !== "families";
    if (ensureFamilies && typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
    }

    state.active = true;
    document.body.classList.add("sim-active");
    document.getElementById("sim-hud-top")?.classList.add("show");
    document.getElementById("sim-hud-bot")?.classList.add("show");
    document.getElementById("tools-sim-btn")?.classList.add("active");

    setTimeout(() => {
      if (!state.active) return;
      refreshDomainHalos();
      restartPlayback();
    }, ensureFamilies ? 520 : 60);
  }

  /** Open the exact matching live simulation for ANY Solution from assets/cpn-problems.js */
  function openForSolution(solutionObj) {
    if (!solutionObj || !solutionObj.id) {
      open({ scenario: "ransomware", mode: "with" });
      return;
    }
    const sid = solutionObj.id;
    if (FLAGSHIP_BY_SOLUTION[sid]) {
      open({ scenario: FLAGSHIP_BY_SOLUTION[sid], mode: "with" });
      return;
    }
    if (SOLUTION_SCENARIOS[sid]) {
      const curated = { id: "sol:" + sid, isCustom: true, ...SOLUTION_SCENARIOS[sid] };
      open({ customScenario: curated, mode: "with" });
      return;
    }
    // Wait until Families nodes exist if switching from Overview, then synthesize exact flow
    const ensureFamilies = typeof window.getViewMode === "function" && window.getViewMode() !== "families";
    if (ensureFamilies && typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
      setTimeout(() => open({ customScenario: buildDynamicSolutionScenario(solutionObj), mode: "with" }), 540);
    } else {
      open({ customScenario: buildDynamicSolutionScenario(solutionObj), mode: "with" });
    }
  }

  function close() {
    if (!state.active) return;
    state.active = false;
    cancelAnimationFrame(state.rafId);
    document.body.classList.remove("sim-active");
    document.getElementById("sim-hud-top")?.classList.remove("show");
    document.getElementById("sim-hud-bot")?.classList.remove("show");
    document.getElementById("tools-sim-btn")?.classList.remove("active");
    clearNodeClasses();
    const layer = document.getElementById("cpn-sim-layer");
    if (layer) layer.innerHTML = "";
  }

  function mountHud() {
    if (document.getElementById("sim-hud-top")) return;

    const top = document.createElement("div");
    top.id = "sim-hud-top";
    top.setAttribute("role", "region");
    top.setAttribute("aria-label", "Live Scenario Simulator");
    top.innerHTML = `
      <span class="sim-badge"><i class="sim-live-dot"></i>Live Sim</span>
      <div class="sim-scen-tabs"></div>
      <div class="sim-mode-toggle" role="group" aria-label="Compare with vs without Cisco">
        <button type="button" class="sim-mode-btn" data-sim-mode="without">Without Cisco</button>
        <button type="button" class="sim-mode-btn on" data-sim-mode="with">With One Cisco</button>
      </div>
      <button type="button" class="sim-ctrl-btn" id="sim-globe-btn" title="Open this scenario in the 3D Mission Globe">3D Globe</button>
      <button type="button" class="sim-ctrl-btn" id="sim-pause-btn">❚❚ Pause</button>
      <button type="button" class="sim-ctrl-btn" id="sim-close-btn" aria-label="Close simulator">✕</button>`;
    document.body.appendChild(top);

    const bot = document.createElement("div");
    bot.id = "sim-hud-bot";
    bot.setAttribute("aria-live", "polite");
    document.body.appendChild(bot);

    renderScenarioTabs();

    top.querySelectorAll(".sim-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.simMode;
        restartPlayback();
      });
    });
    document.getElementById("sim-pause-btn")?.addEventListener("click", () => {
      if (state.paused) {
        state.paused = false;
        state.startTime = performance.now();
      } else {
        state.elapsedBeforePause += performance.now() - state.startTime;
        state.paused = true;
      }
      renderHud();
      updateStepCards(state.lastStepIdx);
    });
    document.getElementById("sim-globe-btn")?.addEventListener("click", () => {
      const sc = state.scenarioId;
      const md = state.mode;
      close();
      window.__cpnWorlds3D?.open?.("globe", { scenario: sc, mode: md });
    });
    document.getElementById("sim-close-btn")?.addEventListener("click", close);

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state.active) close();
    });

    // Inject crisp trigger button into #tools bar
    const tools = document.getElementById("tools");
    if (tools && !document.getElementById("tools-sim-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "tools-sim-btn";
      b.className = "tools-btn";
      b.title = "Live Scenario & Packet Simulator (With vs. Without Cisco)";
      b.innerHTML = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 2.8 13.2 8 4 13.2V2.8z" fill="currentColor"/></svg><span>Simulate</span>`;
      b.addEventListener("click", () => (state.active ? close() : open()));
      tools.appendChild(b);
    }

    setTimeout(refreshDomainHalos, 1200);
  }

  window.__cpnSimulator = { open, openForSolution, close, refreshDomainHalos, isActive: () => state.active };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountHud);
  } else {
    mountHud();
  }
})();
