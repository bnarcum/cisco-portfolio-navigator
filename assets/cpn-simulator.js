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
      id: "office-day1",
      short: "Day 1: Open an App",
      title: "How Your Laptop Opens a Cloud App at Work",
      beginner: true,
      with: {
        outcome: "Fast, safe connection · IT sees every hop automatically",
        plainOutcome: "Your laptop connects safely in seconds — and IT can see every hop if anything slows down",
        color: "#34d399",
        steps: [
          { t: "STEP 1", from: "catalyst-wireless", to: "catalyst-access", role: "lit",
            label: "Laptop joins office Wi-Fi; AP sends traffic to the closet switch",
            plain: "Your laptop joins office Wi-Fi, and the ceiling access point passes traffic to the closet switch" },
          { t: "STEP 2", from: "catalyst-access", to: "ise", role: "shield",
            label: "Switch asks ISE (NAC) to confirm user identity & device health",
            plain: "The switch checks with ISE (the network bouncer) to confirm who you are and that your laptop is safe" },
          { t: "STEP 3", from: "ise", to: "sf-branch", role: "shield",
            label: "Verified session passes through Secure Firewall for threat inspection",
            plain: "Now verified, your traffic passes through the office firewall, which blocks dangerous sites and malware" },
          { t: "STEP 4", from: "sf-branch", to: "sdwan", role: "shield",
            label: "SD-WAN steers your request onto the fastest, cleanest ISP path",
            plain: "SD-WAN acts like GPS, picking the fastest internet line out to your cloud app (like Webex or Salesforce)" },
          { t: "STEP 5", from: "sdwan", to: "thousandeyes", role: "shield",
            label: "ThousandEyes monitors every internet hop so IT spots slowdowns early",
            plain: "ThousandEyes watches every hop across the internet so IT spots problems before you even complain" }
        ]
      },
      without: {
        outcome: "Slow apps · unverified devices · hours of guessing",
        plainOutcome: "Slow Wi-Fi, risky open ports, and hours of guessing who to blame",
        color: "#ff2d5f",
        steps: [
          { t: "GAP 1", from: "catalyst-wireless", to: "catalyst-access", role: "threat",
            label: "Laptop joins Wi-Fi with zero visibility into client health",
            plain: "Your laptop connects to Wi-Fi, but IT can't see whether slowness is Wi-Fi, the switch, or the internet" },
          { t: "GAP 2", from: "catalyst-access", to: "isr-routers", role: "threat",
            label: "No NAC check — personal or infected devices share the same VLAN",
            plain: "With no network bouncer, an infected personal laptop sits on the same network as company servers" },
          { t: "GAP 3", from: "isr-routers", to: "sf-branch", role: "threat",
            label: "Static single-ISP route clogs up; video & SaaS apps stall",
            plain: "All office traffic squeezes down one busy internet line — video calls freeze and cloud apps time out" },
          { t: "GAP 4", from: "sf-branch", to: "webex-app", role: "threat",
            label: "Users file 'Wi-Fi is broken' tickets while teams guess at root cause",
            plain: "Employees blame the Wi-Fi while IT spends hours calling the internet provider with no proof" }
        ]
      }
    },
    {
      id: "ransomware",
      short: "Ransomware",
      title: "Ransomware Lateral Movement",
      with: {
        outcome: "1 endpoint isolated · 0 lateral spread · 1.4s containment",
        plainOutcome: "1 infected laptop locked down in 1.4 seconds — the rest of the company stays safe",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "alert",
            label: "Anomalous encryption detected on endpoint",
            plain: "Laptop security software catches ransomware trying to lock files on one computer" },
          { t: "T+0.4s", from: "catalyst-access", to: "ise", role: "shield",
            label: "ISE quarantines MAC & revokes SGT policy",
            plain: "ISE (the network bouncer) immediately tells the office switch to isolate that laptop" },
          { t: "T+0.9s", from: "ise", to: "hypershield", role: "shield",
            label: "Hypershield drops East–West lateral probes",
            plain: "Hypershield blocks the virus from trying to hop sideways into company servers" },
          { t: "T+1.4s", from: "hypershield", to: "xdr", role: "shield",
            label: "XDR + Splunk correlate & close incident",
            plain: "XDR connects every clue into one timeline so security analysts see what happened in seconds" },
          { t: "T+1.8s", from: "xdr", to: "splunk", role: "shield",
            label: "Agentic SOC publishes verified containment",
            plain: "Splunk logs the full incident and confirms the threat is completely stopped" }
        ]
      },
      without: {
        outcome: "9 families exposed · hours of manual triage",
        plainOutcome: "One infected laptop spreads across the building and into company servers",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "secure-endpoint", to: "catalyst-access", role: "threat",
            label: "Compromised laptop enters flat access VLAN",
            plain: "An infected laptop plugs into an open office network with no guardrails" },
          { t: "T+0.8s", from: "catalyst-access", to: "catalyst-core", role: "threat",
            label: "No NAC segmentation — spreads to campus core",
            plain: "With no network bouncer blocking it, the ransomware spreads across every floor" },
          { t: "T+1.5s", from: "catalyst-core", to: "nexus", role: "threat",
            label: "Lateral scan breaches data center switching",
            plain: "The attack reaches the data center where core company applications live" },
          { t: "T+2.2s", from: "nexus", to: "ucs", role: "threat",
            label: "Compute & workload tiers encrypted across cluster",
            plain: "Company servers get locked up by ransomware, causing a major business outage" },
          { t: "T+3.0s", from: "catalyst-core", to: "sf-enterprise", role: "threat",
            label: "Disconnected SOC alerts buried in noise",
            plain: "Security analysts drown in separate, disconnected alerts across too many screens" }
        ]
      }
    },
    {
      id: "brownout",
      short: "Branch Brownout",
      title: "Global Branch ISP Brownout",
      with: {
        outcome: "Sub-second SD-WAN failover · 0 dropped Webex calls",
        plainOutcome: "Traffic shifts to a healthy internet line in under a second — nobody's call drops",
        color: "#02c8ff",
        steps: [
          { t: "T+0.0s", from: "secure-routers", to: "thousandeyes", role: "alert",
            label: "ThousandEyes spots 6% transit packet loss",
            plain: "ThousandEyes notices the main internet provider is dropping data packets" },
          { t: "T+0.4s", from: "thousandeyes", to: "sdwan", role: "shield",
            label: "App-aware policy triggers automated path shift",
            plain: "SD-WAN automatically reroutes office traffic onto the backup internet line" },
          { t: "T+0.8s", from: "sdwan", to: "secure-access", role: "shield",
            label: "Secure Access preserves ZTNA & SSE inspection",
            plain: "Cloud security stays active on the new path with zero interruption" },
          { t: "T+1.2s", from: "secure-access", to: "webex-app", role: "shield",
            label: "Webex & Room Systems stay crystal clear",
            plain: "Video meetings and cloud apps keep running smoothly" },
          { t: "T+1.5s", from: "webex-app", to: "room-systems", role: "shield",
            label: "Hybrid meeting continues without interruption",
            plain: "People in the conference room never even realize an ISP brownout happened" }
        ]
      },
      without: {
        outcome: "45 min finger-pointing · calls & SaaS stall",
        plainOutcome: "Video calls freeze and teams spend 45 minutes guessing what broke",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "isr-routers", to: "wan-routers", role: "threat",
            label: "Primary ISP circuit degrades with hidden jitter",
            plain: "The main internet connection slows down, though it hasn't gone completely offline" },
          { t: "T+0.9s", from: "wan-routers", to: "webex-meetings", role: "threat",
            label: "Static routing keeps pinning video to bad path",
            plain: "Traditional routers keep sending video calls down the broken internet line" },
          { t: "T+1.8s", from: "webex-meetings", to: "room-systems", role: "threat",
            label: "Executive boardroom video freezes & drops",
            plain: "Conference room calls freeze, stutter, and drop mid-meeting" },
          { t: "T+2.6s", from: "isr-routers", to: "webex-calling", role: "threat",
            label: "No shared visibility between ISP & IT teams",
            plain: "IT and the internet provider point fingers with no shared proof of where traffic slowed" }
        ]
      }
    },
    {
      id: "ai-burst",
      short: "256-GPU AI Burst",
      title: "256-GPU AI Training & Inference Burst",
      with: {
        outcome: "Lossless 800G Ethernet · runtime AI guardrails active",
        plainOutcome: "AI servers run at full speed without traffic jams, while AI Defense guards against unsafe prompts",
        color: "#5b8cff",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "silicon-one", role: "shield",
            label: "UCS AI Pods fire synchronized RoCEv2 bursts",
            plain: "AI servers send massive bursts of training data across the data center" },
          { t: "T+0.5s", from: "silicon-one", to: "nexus", role: "shield",
            label: "Silicon One / Nexus 9000 balances 800G fabric",
            plain: "High-speed Nexus switches powered by Silicon One chips balance traffic with zero drops" },
          { t: "T+1.0s", from: "nexus", to: "nexus-dashboard", role: "shield",
            label: "Nexus Dashboard + Intersight tune congestion",
            plain: "Nexus Dashboard watches for traffic jams and keeps AI jobs moving smoothly" },
          { t: "T+1.5s", from: "nexus-dashboard", to: "intersight", role: "shield",
            label: "Power, thermal & GPU utilization synchronized",
            plain: "Intersight monitors server power, heat, and GPU health from one cloud screen" },
          { t: "T+2.0s", from: "nexus", to: "ai-defense", role: "shield",
            label: "AI Defense + Hypershield guard runtime prompts",
            plain: "AI Defense blocks prompt-injection tricks and stops company AI from leaking private data" }
        ]
      },
      without: {
        outcome: "38% idle GPU stalls · unguarded model endpoints",
        plainOutcome: "Expensive AI chips sit idle waiting on network jams, and AI apps lack safety guardrails",
        color: "#ff2d5f",
        steps: [
          { t: "T+0.0s", from: "ucs", to: "nexus", role: "threat",
            label: "Elephant flows collide on oversubscribed fabric",
            plain: "Huge AI data transfers collide on an overloaded data center network" },
          { t: "T+0.9s", from: "nexus", to: "wan-routers", role: "threat",
            label: "Tail-latency spikes stall GPU collective ops",
            plain: "Expensive AI GPUs sit waiting for delayed data instead of doing useful work" },
          { t: "T+1.8s", from: "ucs", to: "sf-enterprise", role: "threat",
            label: "Legacy perimeter blind to prompt injection",
            plain: "Older firewalls can't tell when someone is trying to trick a company AI model" },
          { t: "T+2.6s", from: "nexus", to: "appdynamics", role: "threat",
            label: "Siloed compute & network tools miss root cause",
            plain: "Server and network teams use separate tools and struggle to find the bottleneck" }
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
        plainOutcome: "Upgrading encryption now so future quantum computers can't unlock today's recorded data",
        color: "#02c8ff",
        steps: [
          { t: "SCAN 1", from: "cisco-iq", to: "secure-routers", role: "shield",
            label: "Cisco IQ inventories crypto across WAN & edge",
            plain: "Cisco IQ checks every office router and device to see which encryption upgrades are needed" },
          { t: "SCAN 2", from: "secure-routers", to: "catalyst-core", role: "shield",
            label: "IOS-XE MACsec, IPsec & SSH target Dec 2026 PQC",
            plain: "Office switches and routers prepare quantum-safe encryption on cables and tunnels" },
          { t: "SCAN 3", from: "catalyst-core", to: "sf-enterprise", role: "shield",
            label: "Secure Firewall & ISE enforce quantum-safe tunnels",
            plain: "Firewalls and identity tools switch to next-generation encryption that resists quantum attacks" },
          { t: "SCAN 4", from: "sf-enterprise", to: "nexus", role: "shield",
            label: "Data center fabric & Cloud Control align to CNSA 2.0",
            plain: "Data center networks align to government quantum-safety standards (CNSA 2.0)" }
        ]
      },
      without: {
        outcome: "Harvest-Now-Decrypt-Later exposure on legacy tunnels",
        plainOutcome: "Hackers record encrypted traffic today, planning to crack it later with quantum computers",
        color: "#ff9000",
        steps: [
          { t: "RISK 1", from: "isr-routers", to: "wan-routers", role: "threat",
            label: "Classical RSA/ECC VPN traffic recorded in transit",
            plain: "Attackers quietly save copies of today's older encrypted office traffic" },
          { t: "RISK 2", from: "wan-routers", to: "sf-branch", role: "threat",
            label: "Long-lived financial & clinical data remains exposed",
            plain: "Sensitive medical or financial records that must stay secret for decades are put at risk" },
          { t: "RISK 3", from: "sf-branch", to: "nexus", role: "threat",
            label: "Manual cert inventory misses shadow tunnels",
            plain: "Without automated tracking, forgotten legacy connections stay un-upgraded" }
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
        window.__cpnDeepLink?.syncUrl?.();
      });
    });
  }

  const SIM_STEP_MS = 1450;
  const SIM_HOLD_MS = 1800;

  function renderArcsAtElapsed(elapsed) {
    state.activeArcs.forEach(arc => {
      const start = arc.idx * SIM_STEP_MS;
      const localT = (elapsed - start) / SIM_STEP_MS;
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

  function jumpToStep(stepIdx) {
    if (!state.active) return;
    const count = Math.max(1, state.activeArcs.length);
    const idx = Math.max(0, Math.min(count - 1, Number(stepIdx) || 0));
    const targetElapsed = idx * SIM_STEP_MS + SIM_STEP_MS * 0.72;
    state.paused = true;
    state.elapsedBeforePause = targetElapsed;
    state.lastStepIdx = idx;
    const pauseBtn = document.getElementById("sim-pause-btn");
    if (pauseBtn) pauseBtn.textContent = "▶ Play";
    applyNodeHighlights(idx);
    updateStepCards(idx);
    renderArcsAtElapsed(targetElapsed);
    const arc = state.activeArcs[idx];
    const layer = document.getElementById("cpn-sim-layer");
    if (arc && layer) {
      spawnRing(layer, arc.a.x, arc.a.y, arc.col);
      spawnRing(layer, arc.b.x, arc.b.y, arc.col);
    }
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
    const provLabel = sc.isPqc ? "PUBLIC ROADMAP" : (sc.beginner ? "BEGINNER WALKTHROUGH" : "ILLUSTRATIVE");
    const usePlain = !!window.__cpnLearn?.isPlainEnglish?.();
    const outcomeText = (usePlain && track.plainOutcome) ? track.plainOutcome : track.outcome;
    bot.classList.toggle("is-without", state.mode === "without");
    bot.innerHTML = `
      <div class="sim-bot-top">
        <div class="sim-bot-title">
          <span>${sc.title}</span>
          <span class="${provClass}">${provLabel}</span>
          <span class="sim-scrub-hint">Click any step or glowing node to inspect</span>
        </div>
        <span class="sim-outcome-pill">${outcomeText}</span>
      </div>
      <div class="sim-steps-row">
        ${track.steps.map((s, i) => `
          <button type="button" class="sim-step-card" data-sim-step="${i}" title="Click to jump to ${s.t}">
            <div class="sim-step-t">${s.t}</div>
            <div class="sim-step-lbl">${(usePlain && s.plain) ? s.plain : s.label}</div>
          </button>`).join("")}
      </div>`;
    bot.querySelectorAll(".sim-step-card").forEach(btn => {
      btn.addEventListener("click", () => jumpToStep(Number(btn.dataset.simStep)));
    });
    window.__cpnLearn?.annotateGlossary?.(bot);
  }

  function updateStepCards(curIdx) {
    document.querySelectorAll("#sim-hud-bot .sim-step-card").forEach(c => {
      const i = Number(c.dataset.simStep);
      c.classList.toggle("cur", i === curIdx);
      c.classList.toggle("done", i < curIdx);
      c.setAttribute("aria-pressed", i === curIdx ? "true" : "false");
    });
  }

  function tick(now) {
    if (!state.active) return;
    state.rafId = requestAnimationFrame(tick);
    if (state.paused || document.hidden) return;
    if (state._lastFrameMs && now - state._lastFrameMs < 15.5) return;
    state._lastFrameMs = now;

    const count = Math.max(1, state.activeArcs.length);
    const totalMs = count * SIM_STEP_MS + SIM_HOLD_MS;
    const elapsed = (now - state.startTime + state.elapsedBeforePause) % totalMs;
    const curStep = Math.min(count - 1, Math.floor(elapsed / SIM_STEP_MS));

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
        }, Math.round(SIM_STEP_MS * 0.62));
      }
    }

    renderArcsAtElapsed(elapsed);
  }

  function fitScenarioViewport() {
    if (typeof window.__cpnFitSimNodes !== "function") return;
    const track = currentTrack();
    if (!track?.steps?.length) return;
    const ids = new Set();
    track.steps.forEach(st => {
      if (st.from) ids.add(st.from);
      if (st.to) ids.add(st.to);
    });
    requestAnimationFrame(() => {
      if (!state.active) return;
      const svgRect = document.getElementById("gs")?.getBoundingClientRect();
      const topRect = document.getElementById("sim-hud-top")?.getBoundingClientRect();
      const botRect = document.getElementById("sim-hud-bot")?.getBoundingClientRect();
      const topPad = svgRect && topRect ? Math.max(96, Math.round(topRect.bottom - svgRect.top + 34)) : 124;
      const botPad = svgRect && botRect ? Math.max(175, Math.round(svgRect.bottom - botRect.top + 48)) : 205;
      window.__cpnFitSimNodes([...ids], { top: topPad, bottom: botPad, side: 72 });
    });
  }

  function restartPlayback() {
    cancelAnimationFrame(state.rafId);
    state.lastStepIdx = -1;
    state.elapsedBeforePause = 0;
    state.startTime = performance.now();
    state._lastFrameMs = 0;
    state.paused = false;
    rebuildArcs();
    renderHud();
    applyNodeHighlights(0);
    updateStepCards(0);
    fitScenarioViewport();
    state.rafId = requestAnimationFrame(tick);
  }

  function open(opts = {}) {
    window.__cpnPqcStudio?.close?.();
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

    if (!state.active) {
      const curMode = typeof window.getViewMode === "function" ? window.getViewMode() : "overview";
      const curPillar = typeof window.getFocusedPillarId === "function" ? window.getFocusedPillarId() : null;
      state.returnView = { mode: curMode, focusPillar: curPillar };
      if (typeof window.__cpnClearFiltersForSim === "function") {
        state.restoreFilters = window.__cpnClearFiltersForSim();
      }
    }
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

  function close(opts = {}) {
    if (!state.active) return;
    const ret = state.returnView;
    const restoreFilters = state.restoreFilters;
    state.returnView = null;
    state.restoreFilters = null;
    state.active = false;
    cancelAnimationFrame(state.rafId);
    document.body.classList.remove("sim-active");
    document.getElementById("sim-hud-top")?.classList.remove("show");
    document.getElementById("sim-hud-bot")?.classList.remove("show");
    document.getElementById("tools-sim-btn")?.classList.remove("active");
    clearNodeClasses();
    const layer = document.getElementById("cpn-sim-layer");
    if (layer) layer.innerHTML = "";
    if (typeof restoreFilters === "function") restoreFilters();
    if (!opts?.skipRestore && ret && typeof window.applyViewLevel === "function") {
      if (ret.mode === "overview") window.applyViewLevel("overview");
      else if (ret.mode === "families" && ret.focusPillar) window.applyViewLevel("families", { focusPillar: ret.focusPillar });
    }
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
      <button type="button" class="sim-ctrl-btn" id="sim-pause-btn">❚❚ Pause</button>
      <button type="button" class="sim-ctrl-btn" id="sim-share-btn" title="Copy direct link to this scenario">Copy Link</button>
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
        window.__cpnDeepLink?.syncUrl?.();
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
    document.getElementById("sim-share-btn")?.addEventListener("click", (e) => {
      window.__cpnDeepLink?.copy?.("simulator", { scenario: state.scenarioId, mode: state.mode }, e.currentTarget);
    });
    document.getElementById("sim-close-btn")?.addEventListener("click", close);

    document.addEventListener("keydown", e => {
      if (!state.active) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = Math.min(Math.max(0, state.activeArcs.length - 1), (state.lastStepIdx < 0 ? 0 : state.lastStepIdx) + 1);
        jumpToStep(next);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = Math.max(0, (state.lastStepIdx < 0 ? 0 : state.lastStepIdx) - 1);
        jumpToStep(prev);
      } else if (e.key === " ") {
        e.preventDefault();
        document.getElementById("sim-pause-btn")?.click();
      }
    });

    // Clicking any glowing node during Live Sim pauses and opens its product drawer
    document.getElementById("gs")?.addEventListener("click", (e) => {
      if (!state.active) return;
      const nd = e.target?.closest?.("g.nd");
      if (!nd) return;
      const isParticipating = nd.classList.contains("sim-lit") || nd.classList.contains("sim-shield")
        || nd.classList.contains("sim-threat") || nd.classList.contains("sim-pqc-dec")
        || nd.classList.contains("sim-pqc-2027") || nd.classList.contains("sim-pqc-assess");
      const id = nd.__data__?.id;
      if (!isParticipating || !id) return;
      e.stopPropagation();
      if (!state.paused) {
        state.elapsedBeforePause += performance.now() - state.startTime;
        state.paused = true;
        const pauseBtn = document.getElementById("sim-pause-btn");
        if (pauseBtn) pauseBtn.textContent = "▶ Play";
      }
      window.__cpnInspectFamilyInSim?.(id);
    }, true);

    // Inject crisp trigger button into #tools bar
    const tools = document.getElementById("tools");
    if (tools && !document.getElementById("tools-sim-btn")) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "tools-sim-btn";
      b.className = "tools-btn";
      b.title = "Live Scenario & Packet Simulator (With vs. Without Cisco)";
      b.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5l8 4.5-8 4.5v-9z"/></svg><span>Simulate</span>`;
      b.addEventListener("click", () => (state.active ? close() : open()));
      tools.appendChild(b);
    }

    setTimeout(refreshDomainHalos, 1200);
  }

  function findScenarioForFamily(familyId) {
    if (!familyId) return null;
    for (const sc of SCENARIOS) {
      if (sc.with?.steps?.some(st => st.from === familyId || st.to === familyId)) {
        return { kind: "flagship", id: sc.id, short: sc.short, title: sc.title };
      }
    }
    for (const [sid, sc] of Object.entries(SOLUTION_SCENARIOS)) {
      if (sc.with?.steps?.some(st => st.from === familyId || st.to === familyId)) {
        return { kind: "solution", id: "sol:" + sid, scenario: { id: "sol:" + sid, isCustom: true, ...sc }, short: sc.short, title: sc.title };
      }
    }
    return null;
  }

  function openForFamily(familyId) {
    const match = findScenarioForFamily(familyId);
    if (!match) {
      open({ scenario: "ransomware", mode: "with" });
      return false;
    }
    if (match.kind === "flagship") {
      open({ scenario: match.id, mode: "with" });
    } else {
      open({ customScenario: match.scenario, mode: "with" });
    }
    return true;
  }

  window.__cpnSimulator = { open, openForSolution, openForFamily, findScenarioForFamily, jumpToStep, close, refreshDomainHalos, refreshHud: renderHud, isActive: () => state.active, getState: () => ({ scenario: state.scenarioId, mode: state.mode }) };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountHud);
  } else {
    mountHud();
  }
})();
