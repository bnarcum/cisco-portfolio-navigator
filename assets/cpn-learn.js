/**
 * Beginner & Learning Layer — Cisco Portfolio Navigator
 *
 * Provides:
 *  1. Plain-English explanations for every product family (role, what it does, what breaks without it)
 *  2. Plain-English link explanations ("how these two products work together")
 *  3. Inline acronym glossary tooltips + searchable IT Glossary modal
 *  4. Learn Mode preset (hides seller/architect chrome + shows 5-step Office Network Mental Model)
 */
(function () {
  "use strict";

  const LEARN_KEY = "cpn-learn-v1";
  const PLAIN_KEY = "cpn-plain-v1";

  /* ── 5-Step Office Network Mental Model ────────────────────────── */
  const LAYERS = [
    {
      id: "connect",
      step: 1,
      short: "Connect",
      sub: "Wi-Fi & Switches",
      summary: "First, laptops, phones, cameras, and conference rooms plug into a wall switch or connect to office Wi-Fi.",
      families: [
        "catalyst-wireless", "meraki-wireless", "catalyst-access", "catalyst-core",
        "meraki-switches", "industrial-eth", "catalyst-center"
      ]
    },
    {
      id: "identity",
      step: 2,
      short: "Check ID",
      sub: "Who & What",
      summary: "Before granting access, Cisco verifies who the person is, checks whether the laptop is healthy, and puts guests or IoT devices in their own lane.",
      families: [
        "ise", "duo", "secure-client", "identity-intel", "secure-equipment"
      ]
    },
    {
      id: "protect",
      step: 3,
      short: "Protect",
      sub: "Firewalls & Defense",
      summary: "Security tools block bad websites, phishing emails, and viruses — and stop a single infected device from spreading across the company.",
      families: [
        "sf-branch", "sf-enterprise", "umbrella", "secure-access", "secure-endpoint",
        "secure-email", "xdr", "talos", "hypershield", "ai-defense",
        "stealthwatch", "secure-workload", "multicloud-defense", "cyber-vision",
        "vuln-mgmt", "secure-web"
      ]
    },
    {
      id: "reach",
      step: 4,
      short: "Reach Apps",
      sub: "Internet & Data Center",
      summary: "Smart routers steer traffic over the best internet line to cloud apps, while high-speed data center switches and servers run company workloads and AI.",
      families: [
        "sdwan", "secure-routers", "meraki-mx", "isr-routers", "wan-routers",
        "nexus", "aci", "nexus-dashboard", "nexus-one", "silicon-one",
        "ucs", "intersight", "hyperflex"
      ]
    },
    {
      id: "smooth",
      step: 5,
      short: "Keep It Smooth",
      sub: "Meetings & Monitoring",
      summary: "Collaboration tools run calls and meeting rooms, while monitoring platforms watch the network and apps so IT finds slowdowns before users complain.",
      families: [
        "webex-app", "webex-meetings", "webex-calling", "unified-cm", "webex-cc",
        "room-systems", "desk-devices", "ip-phones", "conf-phones", "cisco-headsets",
        "webex-connect", "thousandeyes", "splunk", "appdynamics", "fso",
        "cloud-control", "cisco-iq"
      ]
    }
  ];

  /* ── Plain-English Knowledge Base (all 58 NODES families) ─────── */
  const FAMILIES = {
    // Networking
    "catalyst-center": {
      role: "Office network control center",
      plain: "One central dashboard that sets up, updates, and troubleshoots an entire building's switches and Wi-Fi automatically — instead of engineers typing commands into one box at a time.",
      without: "IT has to log into dozens or hundreds of switches manually, so changes take days and small typos cause outages.",
      layer: "connect"
    },
    "catalyst-access": {
      role: "Wall-jack network switch",
      plain: "The switch in the wiring closet that desk computers, office phones, printers, and Wi-Fi access points plug into. It delivers both data and electrical power over the network cable.",
      without: "Devices in the office have nowhere to plug in, and Wi-Fi access points or desk phones would need separate power cords.",
      layer: "connect"
    },
    "catalyst-core": {
      role: "Building traffic highway",
      plain: "High-speed central switches that connect all the closet switches across every floor of a campus so traffic moves quickly without bottlenecks.",
      without: "Floor-to-floor and building-to-data-center traffic jams up as soon as lots of people join video calls or transfer large files.",
      layer: "connect"
    },
    "catalyst-wireless": {
      role: "Enterprise office Wi-Fi",
      plain: "Ceiling-mounted Wi-Fi access points built for busy offices, hospitals, stadiums, and campuses where hundreds of people connect at once.",
      without: "Calls drop as you walk down the hall, conference rooms slow to a crawl, and IT has no visibility into why Wi-Fi feels bad.",
      layer: "connect"
    },
    "meraki-mx": {
      role: "All-in-one branch box",
      plain: "A cloud-managed router, firewall, and smart internet manager in one simple box — popular for retail stores, clinics, and small-to-medium branch offices.",
      without: "Small branches need separate boxes for routing, security, and internet failover, making remote offices expensive and slow to set up.",
      layer: "reach"
    },
    "meraki-switches": {
      role: "Cloud-managed office switches",
      plain: "Network switches that plug in and configure themselves from a simple web browser dashboard — no command-line expertise required.",
      without: "Setting up or fixing a switch at a remote store requires sending a specialist on site or walking someone through terminal commands.",
      layer: "connect"
    },
    "meraki-wireless": {
      role: "Cloud-managed Wi-Fi",
      plain: "Easy-to-manage Wi-Fi access points controlled from the Meraki web dashboard, giving IT a clear live picture of coverage and connected devices.",
      without: "Branch Wi-Fi requires on-site controllers and manual tuning whenever a new office opens or interference pops up.",
      layer: "connect"
    },
    "sdwan": {
      role: "Smart GPS for office internet",
      plain: "Software that watches multiple internet connections at every branch and automatically steers important apps like Webex or Salesforce onto the fastest, cleanest line.",
      without: "When one internet provider hiccups, everyone's calls freeze and apps stall — even if a backup line is sitting idle.",
      layer: "reach"
    },
    "isr-routers": {
      role: "Classic branch office router",
      plain: "Cisco's long-running branch routers that connect an office to the internet and headquarters. For brand-new offices, Cisco now recommends the newer 8000 Secure Routers.",
      without: "Branch offices can't connect their local network to the wider internet or company headquarters.",
      layer: "reach"
    },
    "wan-routers": {
      role: "Carrier-grade mega routers",
      plain: "Heavy-duty routers built for huge headquarters, telecom carriers, and internet service providers moving massive volumes of traffic between cities and clouds.",
      without: "Large networks and service providers wouldn't have enough speed or reliability to carry traffic across regions.",
      layer: "reach"
    },
    "secure-routers": {
      role: "Modern all-in-one branch router",
      plain: "Cisco's newest branch router that combines fast internet routing, smart path selection, and built-in firewall security in a single box.",
      without: "Branches have to buy, rack, and manage separate router and firewall appliances just to stay fast and secure.",
      layer: "reach"
    },
    "nexus": {
      role: "Data center super-switches",
      plain: "Ultra-fast, heavy-duty switches inside a data center that connect servers, storage, and AI GPU clusters at massive speeds (up to 800 Gbps).",
      without: "Servers and AI workloads wait on slow connections, wasting expensive computing hardware and slowing down company apps.",
      layer: "reach"
    },
    "aci": {
      role: "Data center autopilot",
      plain: "Software that lets IT describe which apps are allowed to talk to each other in a data center, then automatically programs all the Nexus switches to match.",
      without: "Launching a new app or isolating sensitive servers means manually editing rules on dozens of data center switches.",
      layer: "reach"
    },
    "nexus-dashboard": {
      role: "Data center health monitor",
      plain: "One control panel that watches data center switches for congestion, misconfigurations, and outages — especially important for high-speed AI networks.",
      without: "Data center teams juggle separate tools and often find out about fabric congestion only after apps slow down.",
      layer: "reach"
    },
    "nexus-one": {
      role: "AI-assisted data center platform",
      plain: "Cisco's unified management layer for Nexus data centers, using AI to spot network issues faster and keep operations consistent across sites.",
      without: "Operating large modern data centers and AI clusters stays manual and fragmented across separate consoles.",
      layer: "reach"
    },
    "industrial-eth": {
      role: "Rugged factory & outdoor switches",
      plain: "Extra-tough network switches and Wi-Fi built to survive extreme heat, cold, dust, and vibration in factories, power plants, warehouses, and railways.",
      without: "Standard office switches overheat or fail on a factory floor, halting assembly lines or utility systems.",
      layer: "connect"
    },
    "silicon-one": {
      role: "Cisco's custom networking chip",
      plain: "The high-speed processor chip Cisco designs in-house to power its fastest routers and data center switches — similar to how Apple builds M-series chips for Macs.",
      without: "Cisco would have to use different off-the-shelf chips for every product line, making networks slower, hotter, and harder to unify.",
      layer: "reach"
    },

    // Security
    "sf-branch": {
      role: "Branch office security gate",
      plain: "A security checkpoint at the edge of a branch office that inspects internet traffic coming in and going out, blocking hackers, malware, and risky sites.",
      without: "External attackers can probe branch networks directly and malware can phone home undetected.",
      layer: "protect"
    },
    "sf-enterprise": {
      role: "Headquarters & data center firewall",
      plain: "High-capacity firewalls built to inspect huge amounts of encrypted traffic at headquarters and data centers without slowing everything down.",
      without: "High-volume company traffic either goes uninspected or slows to a crawl when security checks are turned on.",
      layer: "protect"
    },
    "hypershield": {
      role: "Security built inside the network",
      plain: "AI-powered security that lives directly inside data center switches and servers — stopping attackers from hopping between servers and shielding newly discovered flaws before IT can even patch them.",
      without: "If an attacker slips past the front door, they can move freely from server to server inside the data center.",
      layer: "protect"
    },
    "ai-defense": {
      role: "Safety guardrails for AI apps",
      plain: "Finds every AI model and agent a company is using, tests them for weaknesses, and blocks prompt-injection attacks or sensitive data leaks in real time.",
      without: "Employees or attackers can trick company AI tools into leaking customer records, source code, or taking unsafe actions.",
      layer: "protect"
    },
    "secure-access": {
      role: "Cloud security for remote & office work",
      plain: "A cloud-delivered security service that replaces clunky old VPNs — checking who you are and protecting your web and app access whether you're at home, in a café, or at the office.",
      without: "Remote workers fight slow VPN tunnels that give too much broad network access once connected.",
      layer: "protect"
    },
    "duo": {
      role: "Approve-on-your-phone login check",
      plain: "Confirms you are really you (like tapping 'Approve' on your phone) and checks that your laptop is up to date before letting you sign in to company apps.",
      without: "Anyone who steals or guesses an employee's password can walk straight into email, payroll, or cloud apps.",
      layer: "identity"
    },
    "umbrella": {
      role: "Internet address blocker",
      plain: "Acts like a smart phonebook for the internet — blocking laptops from ever connecting to known malicious websites, phishing links, or ransomware servers before a connection even opens.",
      without: "Clicking a bad link immediately connects the laptop to an attacker's server and starts downloading malware.",
      layer: "protect"
    },
    "secure-email": {
      role: "Inbox bodyguard",
      plain: "Scans incoming and outgoing emails to stop phishing scams, fake executive requests, dangerous attachments, and spam before they reach employees.",
      without: "A single convincing phishing email in an employee's inbox can hand attackers passwords or trigger ransomware.",
      layer: "protect"
    },
    "secure-endpoint": {
      role: "Smart antivirus for laptops & servers",
      plain: "Software installed on laptops and servers that watches for suspicious behavior (like files suddenly being encrypted by ransomware) and isolates the machine automatically.",
      without: "Malware that slips past email or web filters can run unchecked on a user's computer.",
      layer: "protect"
    },
    "ise": {
      role: "The network bouncer",
      plain: "Checks every person and device trying to join the office Wi-Fi or plug into a wall jack, then decides exactly what they're allowed to touch (guests get internet only; printers stay separate from finance).",
      without: "Anyone who plugs into an empty conference room jack or gets the Wi-Fi password could reach sensitive company servers.",
      layer: "identity"
    },
    "talos": {
      role: "Cisco's global threat research team",
      plain: "Hundreds of full-time security researchers and automated systems tracking hackers worldwide — feeding live warnings automatically into every Cisco security product.",
      without: "Firewalls, email filters, and endpoint tools wouldn't know about brand-new attacks discovered minutes ago on the other side of the world.",
      layer: "protect"
    },
    "xdr": {
      role: "Security detective & command center",
      plain: "Pulls alerts from laptops, email, firewalls, and the network into one clear timeline so security analysts see the whole attack story and stop it with one click.",
      without: "Analysts drown in thousands of disconnected alerts across 6 different screens and miss a real breach hiding in plain sight.",
      layer: "protect"
    },
    "cyber-vision": {
      role: "Factory floor security camera",
      plain: "Automatically maps every robot, sensor, and industrial controller on a factory network and alerts IT if anything behaves strangely or has a known vulnerability.",
      without: "Companies often don't even know what industrial machines are connected — leaving critical manufacturing equipment blind to attacks.",
      layer: "protect"
    },
    "secure-client": {
      role: "All-in-one Cisco laptop app",
      plain: "A single lightweight app installed on employee laptops that handles remote access, device health checks, and web protection without cluttering the computer with five separate agents.",
      without: "Employees and IT have to install, update, and troubleshoot separate apps for VPN, security checks, and roaming protection.",
      layer: "identity"
    },
    "secure-workload": {
      role: "App-to-app security walls",
      plain: "Maps how your data center and cloud applications talk to each other and locks down rules so each server can only talk to the exact neighbors it needs.",
      without: "One hacked web server can reach right into the customer database sitting next to it.",
      layer: "protect"
    },
    "stealthwatch": {
      role: "Inside-the-network traffic radar",
      plain: "Watches normal network traffic patterns inside the company to spot sneaky activity — like a laptop quietly copying gigabytes of files at 3 a.m. — even when traffic is encrypted.",
      without: "Hackers who already got inside can quietly explore the network and steal data for weeks without tripping perimeter alarms.",
      layer: "protect"
    },
    "secure-web": {
      role: "On-site web traffic filter",
      plain: "A gateway appliance that inspects web browsing from the office, blocking unsafe downloads and risky websites (many organizations now move this to cloud-based Secure Access).",
      without: "Organizations that must keep web inspection on-premises would lack centralized web filtering and malware scanning.",
      layer: "protect"
    },
    "multicloud-defense": {
      role: "One firewall across AWS, Azure & GCP",
      plain: "Gives security teams one consistent firewall and set of rules across Amazon AWS, Microsoft Azure, Google Cloud, and Oracle Cloud.",
      without: "Teams have to learn and maintain totally different security rules in each cloud provider, leading to accidental gaps.",
      layer: "protect"
    },
    "vuln-mgmt": {
      role: "Security fix-it priority list",
      plain: "Ranks thousands of software security bugs by which ones hackers are actually exploiting right now, so IT fixes the truly urgent 5% first.",
      without: "IT gets an overwhelming spreadsheet of 10,000 'critical' vulnerabilities and wastes weeks patching ones nobody is attacking.",
      layer: "protect"
    },
    "secure-equipment": {
      role: "Safe remote access for factory gear",
      plain: "Lets technicians and vendors safely troubleshoot specific factory machines remotely — without giving them access to the whole plant network.",
      without: "Companies either fly technicians on site or open risky remote-desktop tunnels straight into sensitive factory equipment.",
      layer: "identity"
    },
    "identity-intel": {
      role: "Stolen-account radar",
      plain: "Watches user accounts and automated AI/service accounts across apps to catch suspicious logins, over-privileged accounts, and stolen credentials.",
      without: "Attackers using valid stolen logins look just like normal employees and go unnoticed.",
      layer: "identity"
    },

    // Collaboration
    "webex-app": {
      role: "All-in-one team chat, calls & meetings",
      plain: "One app on your laptop or phone for team messaging, video meetings, phone calls, and AI meeting summaries.",
      without: "Teams bounce between separate tools for chat, video calls, and office phones, losing context every day.",
      layer: "smooth"
    },
    "webex-meetings": {
      role: "Enterprise video meetings",
      plain: "Video conferencing built for business, with AI background-noise removal, live translation in 100+ languages, and automatic notes.",
      without: "Remote and hybrid teams struggle with choppy calls, noisy audio, and manual note-taking.",
      layer: "smooth"
    },
    "webex-calling": {
      role: "Cloud office phone system",
      plain: "Gives employees a business phone number that works on their desk phone, laptop, or mobile app — run from Cisco's cloud instead of a closet full of phone servers.",
      without: "Offices have to maintain aging phone hardware on site, and hybrid employees miss calls when away from their desk.",
      layer: "smooth"
    },
    "unified-cm": {
      role: "On-premises enterprise phone system",
      plain: "Cisco's proven in-house phone server software for large organizations (like hospitals or governments) that need full local control over their calling system.",
      without: "Organizations with strict on-site calling rules couldn't run large, resilient internal phone networks.",
      layer: "smooth"
    },
    "webex-cc": {
      role: "Customer support call center",
      plain: "Cloud software that routes customer phone calls, chats, and emails to the right support agent — with AI virtual agents handling routine questions first.",
      without: "Customers wait on hold forever, repeat their problem to three departments, and managers can't see call queues.",
      layer: "smooth"
    },
    "room-systems": {
      role: "Smart conference room cameras & bars",
      plain: "Dedicated video bars, cameras, and touch displays for meeting rooms that automatically frame everyone in the room and join Webex, Teams, or Zoom with one tap.",
      without: "People huddle around a laptop webcam where remote teammates can't see faces or hear who's speaking.",
      layer: "smooth"
    },
    "desk-devices": {
      role: "All-in-one video desk monitor",
      plain: "A crisp desktop screen with a studio-grade camera, microphone, and speakers built in — doubling as your main work monitor and one-touch meeting device.",
      without: "Home and executive desks rely on tangled webcams, echoey laptop mics, and cluttered cables.",
      layer: "smooth"
    },
    "ip-phones": {
      role: "Modern office desk phones",
      plain: "Reliable business desk and wireless phones that connect over the office network, ideal for front desks, hospitals, warehouses, and shared spaces.",
      without: "Shared spaces, nurses' stations, and reception desks lack a dedicated, always-ready business phone.",
      layer: "smooth"
    },
    "conf-phones": {
      role: "Tabletop conference speakerphone",
      plain: "A 360-degree room speakerphone built so everyone around a conference table sounds clear on audio calls.",
      without: "Voices at the far end of the table sound distant, muffled, or cut out during group calls.",
      layer: "smooth"
    },
    "cisco-headsets": {
      role: "Noise-canceling work headsets",
      plain: "Wired and wireless headsets designed for all-day calls in busy offices, managed centrally by IT so firmware and audio settings stay reliable.",
      without: "Background office chatter leaks into customer calls and IT can't troubleshoot mismatched personal headphones.",
      layer: "smooth"
    },
    "webex-connect": {
      role: "Automated customer text & alerts",
      plain: "Lets companies automatically send appointment reminders, delivery alerts, or two-way support chats over SMS, WhatsApp, email, and push notifications.",
      without: "Customers have to call in for simple status updates instead of getting instant automated messages.",
      layer: "smooth"
    },

    // Computing
    "ucs": {
      role: "Company data center servers",
      plain: "Powerful, modular servers that run a company's databases, business apps, virtual machines, and AI models inside the data center.",
      without: "Organizations have no on-site computing engines to run private workloads, local databases, or dedicated AI clusters.",
      layer: "reach"
    },
    "hyperflex": {
      role: "Legacy all-in-one server & storage",
      plain: "An older Cisco server-plus-storage platform that is now retiring — teams still running it are planning their move to modern UCS servers or cloud platforms.",
      without: "Knowing it's retiring helps beginners understand why customers migrate away from older platforms before support ends.",
      layer: "reach"
    },
    "intersight": {
      role: "Cloud control panel for servers",
      plain: "A web-based dashboard that lets IT set up, update, and monitor servers across every data center and remote site from anywhere.",
      without: "Server engineers have to manage hardware separately at every site, making firmware updates slow and error-prone.",
      layer: "reach"
    },

    // Observability
    "cloud-control": {
      role: "Unified Cisco operations hub",
      plain: "Cisco's newer cloud platform bringing networking, security, and collaboration management together with AI assistants that help IT investigate issues across domains.",
      without: "IT teams have to switch back and forth between separate consoles to connect the dots during an outage.",
      layer: "smooth"
    },
    "thousandeyes": {
      role: "Internet X-ray vision",
      plain: "Continuously tests the path from every office and remote laptop to cloud apps (like Microsoft 365 or Salesforce) so IT can prove in minutes whether a slowdown is the Wi-Fi, the ISP, or the app itself.",
      without: "When an app feels slow, network, cloud, and ISP teams spend hours pointing fingers with no proof.",
      layer: "smooth"
    },
    "appdynamics": {
      role: "Inside-the-app health monitor",
      plain: "Watches the actual software code of company apps (like an online store checkout) to show which slow database query or server error is hurting customers.",
      without: "Developers know the website is slow, but have to guess which piece of code or server is causing it.",
      layer: "smooth"
    },
    "splunk": {
      role: "Company-wide log search & alert engine",
      plain: "Collects activity logs from every computer, firewall, switch, and app into one ultra-fast searchable system so IT and security teams can spot outages or attacks immediately.",
      without: "Evidence of a cyberattack or major outage stays scattered across hundreds of devices with no way to search it all together.",
      layer: "smooth"
    },
    "fso": {
      role: "End-to-end health picture",
      plain: "Connects app monitoring (AppDynamics), internet visibility (ThousandEyes), and log analytics (Splunk) so teams see how any tech hiccup affects real users and business revenue.",
      without: "Each IT team sees only its own small slice of the puzzle and misses how problems ripple across systems.",
      layer: "smooth"
    },
    "cisco-iq": {
      role: "Smart Cisco support & inventory portal",
      plain: "A single front door for Cisco customers that inventories all their Cisco gear, flags security advisories or expiring support, and helps troubleshoot faster with AI.",
      without: "Teams track serial numbers, software bugs, and support contracts manually in spreadsheets.",
      layer: "smooth"
    }
  };

  /* ── Plain-English Link Explanations ──────────────────────────── */
  const LINK_PAIR_PLAIN = {
    "catalyst-access|ise": "The wall switch checks with Cisco ISE before letting a laptop, phone, or printer join the office network.",
    "catalyst-center|catalyst-access": "Catalyst Center automatically configures and monitors every closet switch from one dashboard.",
    "catalyst-center|catalyst-core": "Catalyst Center manages the building's high-speed core switches and watches for bottlenecks.",
    "catalyst-center|catalyst-wireless": "Catalyst Center tunes office Wi-Fi access points and tracks every user's wireless experience.",
    "catalyst-center|ise": "Catalyst Center and ISE share rules so user permissions follow people automatically across Wi-Fi and wired ports.",
    "catalyst-center|thousandeyes": "Catalyst Center pulls in ThousandEyes tests so IT can see both office Wi-Fi and outside internet health together.",
    "catalyst-access|catalyst-core": "Closet switches send each floor's traffic up into the high-speed building core.",
    "sdwan|thousandeyes": "ThousandEyes spots internet slowdowns and feeds that data to SD-WAN so traffic moves to a cleaner path.",
    "sdwan|secure-access": "SD-WAN automatically sends branch internet traffic through Cisco Secure Access for cloud security inspection.",
    "sdwan|sf-branch": "Branch firewalls and SD-WAN share security rules so traffic stays protected whichever internet line it takes.",
    "secure-routers|sdwan": "8000 Secure Routers run Cisco SD-WAN natively to pick the fastest path for every branch app.",
    "secure-routers|secure-access": "8000 Secure Routers connect branches straight into cloud-delivered security without extra appliances.",
    "secure-access|duo": "Before letting a remote user open a company app, Secure Access asks Duo to verify their identity.",
    "secure-access|umbrella": "Secure Access uses Umbrella's internet address blocking to stop malicious websites before they load.",
    "secure-endpoint|xdr": "When Secure Endpoint catches suspicious activity on a laptop, it alerts XDR to investigate across the whole company.",
    "xdr|splunk": "XDR correlates security incidents with Splunk's company-wide logs so analysts see the complete attack timeline.",
    "sf-branch|ise": "ISE tells the branch firewall who is logged in, so firewall rules can follow the person instead of just an IP address.",
    "sf-enterprise|ise": "ISE shares user and device identity with the enterprise firewall for smarter, identity-based access rules.",
    "ise|duo": "ISE works with Duo to require phone-based login approval before granting sensitive network access.",
    "ise|hypershield": "ISE shares identity groups with Hypershield so servers enforce strict segmentation automatically.",
    "nexus|ucs": "Nexus data center switches connect UCS servers together at ultra-high speed.",
    "nexus|aci": "ACI acts as the software brain that automatically programs rules across Nexus data center switches.",
    "nexus|nexus-dashboard": "Nexus Dashboard monitors Nexus switches for congestion, errors, and compliance.",
    "intersight|ucs": "Intersight lets IT deploy, update, and monitor UCS servers from a single cloud dashboard.",
    "webex-app|room-systems": "You can pair your laptop's Webex App to walk into a conference room and start or share to the room screen wirelessly.",
    "webex-meetings|room-systems": "Conference room cameras and displays join Webex Meetings natively with one tap.",
    "webex-calling|ip-phones": "Office desk phones register with Webex Calling in the cloud to make and receive business calls.",
    "webex-calling|sdwan": "SD-WAN gives voice calls top priority on the cleanest internet line so phone calls never sound choppy.",
    "webex-app|thousandeyes": "ThousandEyes checks the exact path of Webex calls so IT can tell whether choppy audio was home Wi-Fi or the ISP.",
    "appdynamics|thousandeyes": "AppDynamics watches inside the app while ThousandEyes watches the internet path — together showing the full user experience.",
    "appdynamics|splunk": "App performance alerts from AppDynamics combine with Splunk's logs for faster root-cause troubleshooting.",
    "meraki-switches|meraki-mx": "Meraki switches and MX branch gateways are managed side by side in the same simple web dashboard.",
    "meraki-wireless|meraki-mx": "Meraki Wi-Fi and MX branch gateways share one web dashboard for quick branch setup.",
    "meraki-mx|umbrella": "The Meraki branch box uses Umbrella to block dangerous websites at the internet address level.",
    "secure-client|secure-access": "The single Cisco app on a user's laptop connects them securely to cloud-delivered Secure Access.",
    "secure-client|duo": "Cisco Secure Client works with Duo to verify both the person and laptop health at login.",
    "secure-client|ise": "Cisco Secure Client reports laptop health (like whether disk encryption is on) to ISE before network entry."
  };

  const LINK_LABEL_PLAIN = [
    [/manages?\s*(&|and)?\s*automates?/i, (a, b) => `${a} sets up, updates, and monitors ${b} automatically from one place.`],
    [/manages?\s+core|manages?\s+aps|manages?\s+ucs|manages?\s+hyperflex|manages?\s+ie|managed by/i, (a, b) => `${a} provides central setup, health monitoring, and updates for ${b}.`],
    [/nac|radius/i, (a, b) => `${a} checks with ${b} to verify a user or device before letting it onto the network.`],
    [/policy sync|identity-aware|identity policy|unified policy/i, (a, b) => `${a} and ${b} share security rules so the same access policy applies consistently.`],
    [/threat intel|url \/ malware|exploit intel/i, (a, b) => `${b} feeds live warnings about new hackers and bad websites straight into ${a}.`],
    [/telemetry|edr telemetry|network telemetry|cloud telemetry|ai threat telemetry/i, (a, b) => `${a} automatically sends security clues to ${b} so analysts see the bigger picture.`],
    [/siem|log collection/i, (a, b) => `${b} sends its activity logs into ${a} so IT and security teams can search everything in one place.`],
    [/mfa|sso/i, (a, b) => `${a} uses ${b} to confirm who is signing in before granting access.`],
    [/dns/i, (a, b) => `${a} pairs with ${b} to block dangerous websites before a device even connects.`],
    [/sase|sse|ztna/i, (a, b) => `${a} connects users and offices directly into ${b} for cloud-delivered security.`],
    [/network assurance|wan monitoring|saas visibility|embedded wan/i, (a, b) => `${b} tests connection quality so teams using ${a} spot slowdowns before users complain.`],
    [/powered by/i, (a, b) => `${a} runs on ${b} hardware under the hood for higher speed and efficiency.`],
    [/same dashboard/i, (a, b) => `${a} and ${b} are managed together in the same simple web dashboard.`],
    [/uplinks|interconnect|hierarchy/i, (a, b) => `${a} carries traffic directly up into ${b} as part of the network backbone.`],
    [/fabric operations|fabric assurance|operations platform/i, (a, b) => `${b} monitors and operates ${a} from one control panel.`],
    [/registers phones|conference rooms/i, (a, b) => `${a} provides the phone service and numbers that ${b} connect to.`],
    [/integrated suite/i, (a, b) => `${a} and ${b} work together inside the same unified Webex experience.`],
    [/voice transport|optimized media/i, (a, b) => `${b} prioritizes calls from ${a} onto the cleanest internet path so audio stays clear.`],
    [/audio accessory/i, (a, b) => `${b} pairs with ${a} for clear, noise-canceling calls.`],
    [/succession|migration/i, (a, b) => `${b} is the modern upgrade path for teams moving forward from ${a}.`],
    [/ot visibility|ot context|ot policy|ot threat|embedded in ie/i, (a, b) => `${a} and ${b} work together to see and protect industrial equipment on factory floors.`],
    [/risk prioritization|risk-based|endpoint risk/i, (a, b) => `${a} helps teams using ${b} focus on the security flaws most likely to be attacked first.`],
    [/inventory|estate|lifecycle|ops|admin/i, (a, b) => `${a} pulls visibility and health status from ${b} into a unified view for IT teams.`]
  ];

  function explainLink(sourceId, targetId, rawLabel, sourceName, targetName) {
    const k1 = `${sourceId}|${targetId}`;
    const k2 = `${targetId}|${sourceId}`;
    if (LINK_PAIR_PLAIN[k1]) return LINK_PAIR_PLAIN[k1];
    if (LINK_PAIR_PLAIN[k2]) return LINK_PAIR_PLAIN[k2];
    const a = sourceName || sourceId;
    const b = targetName || targetId;
    const lbl = String(rawLabel || "");
    for (let i = 0; i < LINK_LABEL_PLAIN.length; i++) {
      const [re, fn] = LINK_LABEL_PLAIN[i];
      if (re.test(lbl)) return fn(a, b);
    }
    return `${a} and ${b} exchange data and policies so IT doesn't have to stitch them together by hand.`;
  }

  /* ── IT & Cisco Acronym Glossary ──────────────────────────────── */
  const GLOSSARY = [
    // Networking
    { term: "LAN", full: "Local Area Network", cat: "Networking",
      plain: "The private network inside one office, building, or home connecting computers, printers, and Wi-Fi.",
      analogy: "Like the hallways and rooms inside a single office building." },
    { term: "WAN", full: "Wide Area Network", cat: "Networking",
      plain: "The long-distance connections linking separate office buildings, data centers, and cloud providers together.",
      analogy: "Like the highways connecting offices in different cities." },
    { term: "SD-WAN", full: "Software-Defined Wide Area Network", cat: "Networking",
      plain: "Smart software that uses multiple internet lines at an office and automatically sends each app down the fastest, healthiest path.",
      analogy: "Like Waze or Google Maps rerouting your drive around traffic automatically." },
    { term: "VLAN", full: "Virtual Local Area Network", cat: "Networking",
      plain: "A way to split one physical office network into separate digital lanes — for example keeping guest Wi-Fi away from accounting computers.",
      analogy: "Like separate lanes on the same highway separated by guardrails." },
    { term: "PoE", full: "Power over Ethernet", cat: "Networking",
      plain: "Sending both data and electricity over one standard network cable so Wi-Fi access points, desk phones, and cameras don't need wall outlets.",
      analogy: "Like a USB-C cable that transfers files and charges your phone at the same time." },
    { term: "AP", full: "Access Point", cat: "Networking",
      plain: "The ceiling- or wall-mounted radio box that broadcasts Wi-Fi in an office and connects wireless devices to the wired network.",
      analogy: "Like a mini cell tower inside your building." },
    { term: "ISP", full: "Internet Service Provider", cat: "Networking",
      plain: "The telecom company (like Comcast, AT&T, or Verizon) that supplies your internet connection.",
      analogy: "Like the electric utility bringing power from the street into your building." },
    { term: "DNS", full: "Domain Name System", cat: "Networking",
      plain: "The internet's address book that translates human website names (like cisco.com) into numeric computer addresses.",
      analogy: "Like looking up a friend's name in your phone contacts to get their phone number." },
    { term: "CLI", full: "Command-Line Interface", cat: "Networking",
      plain: "A text-only screen where engineers type technical commands directly into a switch or router to configure it.",
      analogy: "Like controlling a car by typing engine instructions instead of using a dashboard." },
    { term: "RF", full: "Radio Frequency", cat: "Networking",
      plain: "The invisible wireless radio waves that Wi-Fi access points and laptops use to talk through the air.",
      analogy: "Like radio stations sharing airwaves without overlapping channels." },
    { term: "QoS", full: "Quality of Service", cat: "Networking",
      plain: "Network rules that put time-sensitive traffic like voice and video calls ahead of less urgent downloads.",
      analogy: "Like an ambulance lane that lets emergency traffic pass regular cars." },
    { term: "ACL", full: "Access Control List", cat: "Networking",
      plain: "A list of allow/deny rules on a router or switch specifying which network traffic can pass through.",
      analogy: "Like a guest list checked at a venue door." },
    { term: "SDN", full: "Software-Defined Networking", cat: "Networking",
      plain: "Managing network switches and routers from central software instead of configuring every device individually.",
      analogy: "Like air-traffic control guiding all planes centrally instead of pilots coordinating one by one." },
    { term: "RoCEv2", full: "RDMA over Converged Ethernet v2", cat: "Networking",
      plain: "A super-fast, ultra-low-delay way for AI GPU servers to share memory across an Ethernet data center network.",
      analogy: "Like a high-speed bullet train built specifically so AI chips don't sit around waiting on data." },
    { term: "Wi-Fi 6E", full: "Wi-Fi 6 Extended (6 GHz band)", cat: "Networking",
      plain: "A newer Wi-Fi generation that adds a wide, uncluttered 6 GHz highway for faster speeds and less interference.",
      analogy: "Like opening a brand-new expressway next to a crowded local road." },
    { term: "Wi-Fi 7", full: "Next-Generation Wi-Fi (802.11be)", cat: "Networking",
      plain: "The newest Wi-Fi standard delivering multi-gigabit speeds and ultra-low delay for crowded offices and modern video/AR workloads.",
      analogy: "Like letting your device drive on two express lanes at once for maximum speed." },
    { term: "IoT", full: "Internet of Things", cat: "Networking",
      plain: "Everyday non-computer devices connected to a network — cameras, badge readers, smart thermostats, medical monitors, and factory sensors.",
      analogy: "Everything connected to the network that doesn't have a human sitting at a keyboard." },
    { term: "OT", full: "Operational Technology", cat: "Networking",
      plain: "The computers and machinery that run physical industrial operations — factory robots, power grids, water treatment, and rail systems.",
      analogy: "IT runs offices and spreadsheets; OT runs the physical factory floor." },
    { term: "ICS", full: "Industrial Control Systems", cat: "Networking",
      plain: "The specialized controllers and software that monitor and operate machinery in factories, utilities, and energy plants.",
      analogy: "The nervous system controlling physical motors, valves, and assembly lines." },

    // Security
    { term: "VPN", full: "Virtual Private Network", cat: "Security",
      plain: "An encrypted tunnel that connects a remote laptop back into the company's private office network over the internet.",
      analogy: "Like a locked private bridge connecting your home desk directly into the office building." },
    { term: "ZTNA", full: "Zero Trust Network Access", cat: "Security",
      plain: "A modern replacement for VPN that checks your identity and laptop health, then lets you open only the specific apps you need — not the entire company network.",
      analogy: "Like a hotel keycard that opens only your room, not every door in the building." },
    { term: "SASE", full: "Secure Access Service Edge", cat: "Security",
      plain: "Combining smart branch networking (SD-WAN) with cloud-delivered security (SSE) so every office and remote worker gets fast, consistent protection.",
      analogy: "A single travel pass covering both the fastest highway and every security checkpoint along the way." },
    { term: "SSE", full: "Security Service Edge", cat: "Security",
      plain: "Cloud-based security services (web filtering, app access, and data protection) that protect users wherever they work without routing traffic back to headquarters.",
      analogy: "Moving the company security checkpoint into the cloud so it travels with every employee." },
    { term: "NGFW", full: "Next-Generation Firewall", cat: "Security",
      plain: "A smart firewall that doesn't just block ports — it understands which apps are running, inspects for hidden malware, and blocks intrusions.",
      analogy: "Like airport security that checks both your boarding pass and what's inside your luggage." },
    { term: "NAC", full: "Network Access Control", cat: "Security",
      plain: "Security technology (like Cisco ISE) that verifies every device plugging into the office or joining Wi-Fi before granting network access.",
      analogy: "Like a building receptionist who checks badges before letting anyone past the lobby." },
    { term: "MFA", full: "Multi-Factor Authentication", cat: "Security",
      plain: "Requiring a second proof of identity beyond a password — like tapping Approve on a phone app or using a fingerprint.",
      analogy: "Like needing both your house key and an alarm code to get inside." },
    { term: "SSO", full: "Single Sign-On", cat: "Security",
      plain: "Signing in once with one company login to open all your approved work apps without typing separate passwords everywhere.",
      analogy: "Like a theme park wristband that gets you onto every ride after one check-in." },
    { term: "EDR", full: "Endpoint Detection and Response", cat: "Security",
      plain: "Security software on laptops and servers that watches for attack behavior in real time and can automatically lock down an infected machine.",
      analogy: "Like a smoke detector and sprinkler system built right into every individual computer." },
    { term: "XDR", full: "Extended Detection and Response", cat: "Security",
      plain: "A security hub that connects clues across laptops, email, firewalls, identity, and the network into one clear incident so teams stop attacks faster.",
      analogy: "Like a lead detective assembling security camera footage, badge logs, and alarm alerts onto one board." },
    { term: "SIEM", full: "Security Information and Event Management", cat: "Security",
      plain: "A central system (like Splunk) that collects and searches security logs from across the entire company to spot threats and prove compliance.",
      analogy: "Like a black-box flight recorder for every IT system in the business." },
    { term: "SOAR", full: "Security Orchestration, Automation, and Response", cat: "Security",
      plain: "Automated playbooks that help security teams handle routine threat steps (like blocking a bad IP or isolating a laptop) in seconds.",
      analogy: "Like pre-programmed emergency checklists that kick in automatically when an alarm trips." },
    { term: "SOC", full: "Security Operations Center", cat: "Security",
      plain: "The team (and command center) responsible for watching for cyberattacks, investigating alerts, and containing incidents 24/7.",
      analogy: "The company's digital 911 dispatch and response team." },
    { term: "SGT", full: "Security Group Tag", cat: "Security",
      plain: "A digital label attached to a user or device (like 'Employee', 'Contractor', or 'Printer') so network rules stay simple instead of tracking thousands of IP addresses.",
      analogy: "Like color-coded lanyards ('Staff', 'Visitor', 'VIP') that tell security where each person may go." },
    { term: "pxGrid", full: "Platform Exchange Grid", cat: "Security",
      plain: "Cisco's behind-the-scenes bridge that lets security and networking products (like ISE, firewalls, and XDR) share context and trigger instant containment.",
      analogy: "Like a shared walkie-talkie channel connecting every security guard in the building." },
    { term: "DLP", full: "Data Loss Prevention", cat: "Security",
      plain: "Security controls that stop sensitive information — like credit card numbers, medical records, or source code — from accidentally or maliciously leaving the company.",
      analogy: "Like a scanner at the exit that flags confidential folders before they leave the office." },
    { term: "CASB", full: "Cloud Access Security Broker", cat: "Security",
      plain: "Security that monitors how employees use cloud apps (like Google Drive, Dropbox, or Salesforce) to prevent unsafe sharing or shadow IT.",
      analogy: "Like a compliance guard watching which cloud filing cabinets employees upload company files to." },
    { term: "SWG", full: "Secure Web Gateway", cat: "Security",
      plain: "A filter that inspects web browsing to block malicious links, risky downloads, and prohibited websites.",
      analogy: "Like a safety filter on every employee's web browser managed centrally by IT." },
    { term: "IPS", full: "Intrusion Prevention System", cat: "Security",
      plain: "A security engine that recognizes known attack patterns in network traffic and blocks them automatically before they reach servers.",
      analogy: "Like a security guard trained to spot pickpocket techniques and stop them mid-move." },
    { term: "ITDR", full: "Identity Threat Detection and Response", cat: "Security",
      plain: "Security focused specifically on catching stolen logins, hijacked accounts, and misused automated or AI service accounts.",
      analogy: "Spotting someone using a stolen employee badge even when the badge itself looks real." },
    { term: "TLS", full: "Transport Layer Security", cat: "Security",
      plain: "The encryption standard (the padlock icon in your browser) that scrambles web traffic so outsiders can't read it in transit.",
      analogy: "Like sealing a letter inside a tamper-proof locked envelope before mailing it." },
    { term: "IPsec", full: "Internet Protocol Security", cat: "Security",
      plain: "A standard way routers and firewalls encrypt traffic traveling between offices or over a VPN.",
      analogy: "Like an armored truck carrying company data safely across public roads." },
    { term: "MACsec", full: "Media Access Control Security", cat: "Security",
      plain: "Hardware-speed encryption directly on physical Ethernet cables between switches and routers so nobody tapping a wire can read traffic.",
      analogy: "Scrambling the conversation right on the copper or fiber wire itself." },
    { term: "PQC", full: "Post-Quantum Cryptography", cat: "Security",
      plain: "Next-generation encryption designed to stay safe even against future quantum computers that could break today's math.",
      analogy: "Upgrading bank vault locks today so tomorrow's super-tools can't crack stored secrets." },
    { term: "CNSA 2.0", full: "Commercial National Security Algorithm Suite 2.0", cat: "Security",
      plain: "The U.S. government's published timeline and set of quantum-safe encryption standards guiding how organizations upgrade security.",
      analogy: "An official building-code checklist for upgrading to quantum-safe locks." },
    { term: "RADIUS", full: "Remote Authentication Dial-In User Service", cat: "Security",
      plain: "A standard protocol switches and Wi-Fi access points use to ask an identity server (like Cisco ISE) whether a user should be allowed on the network.",
      analogy: "The intercom a door guard uses to call the front desk and verify a visitor's ID." },
    { term: "NetFlow", full: "Network Flow Telemetry", cat: "Security",
      plain: "Summary records switches and routers create showing who talked to whom, when, and how much data moved — great for spotting anomalies.",
      analogy: "Like a phone bill showing who called whom and for how long, without recording the actual conversation." },
    { term: "BEC", full: "Business Email Compromise", cat: "Security",
      plain: "A scam where an attacker impersonates a boss or vendor over email to trick someone into wiring money or sharing credentials.",
      analogy: "A forged letter pretending to be from the CEO asking accounting to pay a fake invoice." },
    { term: "BYOD", full: "Bring Your Own Device", cat: "Security",
      plain: "A workplace policy letting employees use personal phones or laptops for work — requiring extra security checks before granting access.",
      analogy: "Letting employees drive their own cars into the company garage after a quick safety check." },
    { term: "MDM", full: "Mobile Device Management", cat: "Security",
      plain: "Software IT uses to set security rules, push work apps, and remotely wipe lost company phones or laptops.",
      analogy: "A remote control that keeps company phones locked, updated, and safe if left in a taxi." },

    // Cloud, Compute & Apps
    { term: "SaaS", full: "Software as a Service", cat: "Cloud & Apps",
      plain: "Applications you open in a web browser and pay for by subscription (like Webex, Microsoft 365, or Salesforce) instead of installing on your own servers.",
      analogy: "Like streaming movies on Netflix instead of buying and maintaining a DVD library." },
    { term: "HCI", full: "Hyperconverged Infrastructure", cat: "Cloud & Apps",
      plain: "Combining servers, storage, and networking into one pre-integrated box managed from one screen.",
      analogy: "Like an all-in-one printer/scanner/copier instead of three separate machines." },
    { term: "DPU", full: "Data Processing Unit", cat: "Cloud & Apps",
      plain: "A specialized co-processor card inside modern servers that handles networking and security tasks so the main CPU can focus on running apps.",
      analogy: "Like hiring a dedicated receptionist so the doctor can focus purely on patients." },
    { term: "OpenTelemetry", full: "OpenTelemetry Standard", cat: "Cloud & Apps",
      plain: "A widely adopted open standard for collecting performance traces, metrics, and logs from applications without getting locked into one vendor.",
      analogy: "Like a universal USB port for app monitoring data." },

    // Collaboration
    { term: "PSTN", full: "Public Switched Telephone Network", cat: "Collaboration",
      plain: "The traditional global phone network that lets you dial regular 10-digit phone numbers and emergency services like 911.",
      analogy: "The public phone system connecting landlines and cell networks worldwide." },
    { term: "SIP", full: "Session Initiation Protocol", cat: "Collaboration",
      plain: "The standard internet language phones and video systems use to start, connect, and hang up calls over a network.",
      analogy: "The dialing rules that let internet desk phones ring and connect calls." },
    { term: "CCaaS", full: "Contact Center as a Service", cat: "Collaboration",
      plain: "Cloud-hosted customer support center software (like Webex Contact Center) handling calls, chat, email, and AI self-service.",
      analogy: "Renting a full modern call center in the cloud instead of building one from scratch." },
    { term: "CPaaS", full: "Communications Platform as a Service", cat: "Collaboration",
      plain: "Tools (like Webex Connect) that let apps automatically send texts, WhatsApp messages, emails, or automated calls to customers.",
      analogy: "Building blocks that let your bank app text you a fraud alert automatically." },

    // IT Operations & Lifecycle
    { term: "MTTR", full: "Mean Time to Resolve", cat: "IT Ops",
      plain: "The average time it takes an IT or security team to figure out what broke and fix it.",
      analogy: "How long it takes from calling a plumber to having running water again." },
    { term: "EOS", full: "End of Sale", cat: "IT Ops",
      plain: "The date a vendor stops selling a product model — existing units still get support for a while, so it's the signal to plan upgrades.",
      analogy: "When a carmaker stops selling a model year, even though mechanics still service it." },
    { term: "EOL", full: "End of Life", cat: "IT Ops",
      plain: "The final date a product stops receiving support and security updates — running past EOL leaves systems exposed and unserviceable.",
      analogy: "When replacement parts and warranty service are no longer available at all." },
    { term: "BOM", full: "Bill of Materials", cat: "IT Ops",
      plain: "The itemized shopping list of exact hardware models, cables, licenses, and support contracts needed for an IT project.",
      analogy: "Like a contractor's detailed parts list before remodeling a kitchen." },
    { term: "CCW", full: "Cisco Commerce Workspace", cat: "IT Ops",
      plain: "Cisco's official quoting and ordering portal where partners and sellers turn a hardware list into a price quote.",
      analogy: "Cisco's enterprise checkout and quoting counter." },
    { term: "AgenticOps", full: "Agentic IT Operations", cat: "IT Ops",
      plain: "Using supervised AI assistants to help IT teams investigate alerts, correlate data across domains, and propose safe fixes faster.",
      analogy: "Like having a tireless junior engineer gather all the diagnostics before you approve the fix." }
  ];

  const GLOSSARY_BY_KEY = new Map();
  GLOSSARY.forEach(item => {
    GLOSSARY_BY_KEY.set(item.term.toLowerCase(), item);
  });

  // Sort longest-first so multi-word / longer terms (e.g. "Wi-Fi 6E", "SD-WAN", "CNSA 2.0") match before shorter substrings.
  const TERM_PATTERN = new RegExp(
    "\\b(" +
      GLOSSARY
        .map(g => g.term)
        .sort((a, b) => b.length - a.length)
        .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|") +
    ")\\b",
    "g"
  );

  /* ── Mode State ────────────────────────────────────────────────── */
  let learnMode = !!window.__CPN_LEARN_MODE;
  let plainEnglish = learnMode;
  try {
    if (!learnMode && localStorage.getItem(PLAIN_KEY) === "1") plainEnglish = true;
  } catch (e) {}

  let activeLayerId = null;

  function isLearnMode() {
    return document.documentElement.classList.contains("cpn-learn-mode") || learnMode;
  }
  function isPlainEnglish() {
    return isLearnMode() || plainEnglish;
  }

  function escapeHtml(s) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ── Inline Glossary Annotator ─────────────────────────────────── */
  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION",
    "BUTTON", "A", "CODE", "PRE", "SVG", "KBD"
  ]);

  function annotateGlossary(root) {
    if (!root || !root.ownerDocument) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.length < 2) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest(".cpn-term, script, style, button, a, input, textarea, select, svg, kbd, .gt-term")) {
          return NodeFilter.FILTER_REJECT;
        }
        if (SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
        TERM_PATTERN.lastIndex = 0;
        return TERM_PATTERN.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });

    const targets = [];
    let cur;
    while ((cur = walker.nextNode())) targets.push(cur);

    targets.forEach(textNode => {
      const txt = textNode.nodeValue;
      TERM_PATTERN.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let match;
      let changed = false;
      while ((match = TERM_PATTERN.exec(txt)) !== null) {
        const raw = match[1];
        const entry = GLOSSARY_BY_KEY.get(raw.toLowerCase());
        if (!entry) continue;
        // Skip lowercase common-word collisions like "ap" or "ot" unless exact case
        if (raw.length <= 3 && raw !== entry.term) continue;
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(txt.slice(lastIdx, match.index)));
        }
        const span = document.createElement("span");
        span.className = "cpn-term";
        span.tabIndex = 0;
        span.dataset.term = entry.term;
        span.setAttribute("role", "button");
        span.setAttribute("aria-label", `${entry.term}: ${entry.full}`);
        span.textContent = raw;
        frag.appendChild(span);
        lastIdx = match.index + raw.length;
        changed = true;
      }
      if (!changed) return;
      if (lastIdx < txt.length) {
        frag.appendChild(document.createTextNode(txt.slice(lastIdx)));
      }
      textNode.parentNode?.replaceChild(frag, textNode);
    });
  }

  /* ── Shared Glossary Popover ───────────────────────────────────── */
  let tipEl = null;
  let tipHideTimer = 0;
  let activeTermEl = null;

  function ensureGlossaryTip() {
    if (tipEl) return tipEl;
    tipEl = document.createElement("div");
    tipEl.id = "cpn-glossary-tip";
    tipEl.setAttribute("role", "tooltip");
    tipEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(tipEl);

    tipEl.addEventListener("mouseenter", () => clearTimeout(tipHideTimer));
    tipEl.addEventListener("mouseleave", () => scheduleHideTip(160));
    tipEl.addEventListener("click", (e) => {
      const openBtn = e.target.closest("[data-gt-open]");
      if (openBtn) {
        const q = openBtn.dataset.gtOpen || "";
        hideGlossaryTip();
        openGlossary(q);
      }
    });
    return tipEl;
  }

  function showGlossaryTip(targetEl) {
    const key = targetEl?.dataset?.term;
    if (!key) return;
    const entry = GLOSSARY_BY_KEY.get(key.toLowerCase());
    if (!entry) return;
    clearTimeout(tipHideTimer);
    activeTermEl = targetEl;
    const tip = ensureGlossaryTip();
    tip.innerHTML = `
      <div class="gt-head">
        <span class="gt-term">${escapeHtml(entry.term)}</span>
        <span class="gt-cat">${escapeHtml(entry.cat)}</span>
      </div>
      <div class="gt-full">${escapeHtml(entry.full)}</div>
      <p class="gt-plain">${escapeHtml(entry.plain)}</p>
      ${entry.analogy ? `<p class="gt-analogy">Analogy: ${escapeHtml(entry.analogy)}</p>` : ""}
      <div class="gt-foot">
        <button type="button" class="gt-open" data-gt-open="${escapeHtml(entry.term)}">Open IT Glossary →</button>
      </div>`;
    tip.classList.add("show");
    tip.setAttribute("aria-hidden", "false");

    const rect = targetEl.getBoundingClientRect();
    const tw = tip.offsetWidth || 300;
    const th = tip.offsetHeight || 150;
    let left = rect.left + rect.width / 2 - tw / 2;
    left = Math.max(12, Math.min(window.innerWidth - tw - 12, left));
    let top = rect.bottom + 8;
    if (top + th > window.innerHeight - 12) {
      top = Math.max(12, rect.top - th - 8);
    }
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideGlossaryTip() {
    clearTimeout(tipHideTimer);
    activeTermEl = null;
    if (tipEl) {
      tipEl.classList.remove("show");
      tipEl.setAttribute("aria-hidden", "true");
    }
  }

  function scheduleHideTip(ms) {
    clearTimeout(tipHideTimer);
    tipHideTimer = setTimeout(hideGlossaryTip, ms || 140);
  }

  function wireGlossaryEvents() {
    document.addEventListener("mouseover", (e) => {
      const term = e.target.closest?.(".cpn-term");
      if (term) showGlossaryTip(term);
    });
    document.addEventListener("mouseout", (e) => {
      const term = e.target.closest?.(".cpn-term");
      if (term && term === activeTermEl) scheduleHideTip(160);
    });
    document.addEventListener("focusin", (e) => {
      const term = e.target.closest?.(".cpn-term");
      if (term) showGlossaryTip(term);
    });
    document.addEventListener("focusout", (e) => {
      const term = e.target.closest?.(".cpn-term");
      if (term) scheduleHideTip(160);
    });
    document.addEventListener("click", (e) => {
      const term = e.target.closest?.(".cpn-term");
      if (term) {
        e.stopPropagation();
        showGlossaryTip(term);
      } else if (tipEl && !tipEl.contains(e.target)) {
        hideGlossaryTip();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        hideGlossaryTip();
        closeGlossary();
      }
    });
  }

  /* ── Searchable IT Glossary Modal ──────────────────────────────── */
  let modalEl = null;
  let glossaryCat = "All";

  function renderGlossaryList(query) {
    if (!modalEl) return;
    const listEl = modalEl.querySelector(".gm-list");
    if (!listEl) return;
    const q = String(query || "").trim().toLowerCase();
    const filtered = GLOSSARY.filter(item => {
      if (glossaryCat !== "All" && item.cat !== glossaryCat) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.full.toLowerCase().includes(q) ||
        item.plain.toLowerCase().includes(q) ||
        (item.analogy || "").toLowerCase().includes(q)
      );
    }).sort((a, b) => a.term.localeCompare(b.term));

    if (!filtered.length) {
      listEl.innerHTML = `<div style="grid-column:1/-1;color:var(--muted);padding:20px 4px;font-size:13px">No matching terms for "${escapeHtml(q)}".</div>`;
      return;
    }
    listEl.innerHTML = filtered.map(item => `
      <article class="gm-card">
        <div class="gm-card-top">
          <span class="gm-card-term">${escapeHtml(item.term)}</span>
          <span class="gm-card-cat">${escapeHtml(item.cat)}</span>
        </div>
        <div class="gm-card-full">${escapeHtml(item.full)}</div>
        <p class="gm-card-plain">${escapeHtml(item.plain)}</p>
        ${item.analogy ? `<p class="gm-card-analogy">Analogy: ${escapeHtml(item.analogy)}</p>` : ""}
      </article>`).join("");
  }

  function ensureGlossaryModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement("div");
    modalEl.id = "cpn-glossary-modal";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-labelledby", "gm-title");
    const cats = ["All", "Networking", "Security", "Cloud & Apps", "Collaboration", "IT Ops"];
    modalEl.innerHTML = `
      <div class="gm-dialog">
        <div class="gm-head">
          <div>
            <h2 class="gm-title" id="gm-title">Plain-English IT &amp; Cisco Glossary</h2>
            <p class="gm-sub">${GLOSSARY.length} everyday definitions &amp; analogies — hover any dotted acronym in the app for instant help.</p>
          </div>
          <div class="gm-head-actions">
            <button type="button" class="cpn-share-pill" id="gm-share-btn" title="Copy direct link to IT Glossary">Copy Link</button>
            <button type="button" class="gm-close" aria-label="Close glossary">×</button>
          </div>
        </div>
        <div class="gm-controls">
          <input type="search" class="gm-search" placeholder="Search acronyms (e.g. ZTNA, SD-WAN, NAC, PoE)…" aria-label="Search IT glossary"/>
          <div class="gm-cats" role="tablist" aria-label="Filter glossary by category">
            ${cats.map(c => `<button type="button" class="gm-cat${c === "All" ? " on" : ""}" data-gm-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("")}
          </div>
        </div>
        <div class="gm-list"></div>
      </div>`;
    document.body.appendChild(modalEl);

    const searchInput = modalEl.querySelector(".gm-search");
    searchInput.addEventListener("input", () => renderGlossaryList(searchInput.value));
    modalEl.querySelector(".gm-close").addEventListener("click", closeGlossary);
    modalEl.querySelector("#gm-share-btn")?.addEventListener("click", (e) => {
      const term = (searchInput.value || "").trim();
      window.__cpnDeepLink?.copy?.("glossary", term ? { term } : {}, e.currentTarget);
    });
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) closeGlossary();
    });
    modalEl.querySelectorAll("[data-gm-cat]").forEach(btn => {
      btn.addEventListener("click", () => {
        glossaryCat = btn.dataset.gmCat;
        modalEl.querySelectorAll("[data-gm-cat]").forEach(b => b.classList.toggle("on", b === btn));
        renderGlossaryList(searchInput.value);
      });
    });
    return modalEl;
  }

  function openGlossary(initialQuery) {
    const m = ensureGlossaryModal();
    glossaryCat = "All";
    m.querySelectorAll("[data-gm-cat]").forEach(b => b.classList.toggle("on", b.dataset.gmCat === "All"));
    const input = m.querySelector(".gm-search");
    input.value = initialQuery || "";
    renderGlossaryList(input.value);
    m.classList.add("show");
    window.__cpnDeepLink?.syncUrl?.();
    setTimeout(() => input.focus(), 30);
  }

  function closeGlossary() {
    if (modalEl) modalEl.classList.remove("show");
    window.__cpnDeepLink?.syncUrl?.();
  }

  /* ── 5-Step Mental Model Strip (Learn Mode) ────────────────────── */
  let stripEl = null;

  let layerHighlightTimer = 0;

  function clearLayerClasses() {
    clearTimeout(layerHighlightTimer);
    document.querySelectorAll("#gs g.nd").forEach(el => {
      el.classList.remove("learn-dim", "learn-lit");
    });
    document.querySelectorAll("#gs line.lv").forEach(el => {
      el.classList.remove("learn-dim", "learn-lit");
    });
  }

  function applyLayerHighlight(layerId) {
    activeLayerId = layerId || null;
    updateLearnStrip();
    const layer = LAYERS.find(l => l.id === activeLayerId);
    if (!layer) {
      clearLayerClasses();
      if (typeof window.applyFilters === "function") window.applyFilters();
      return;
    }

    const needFamilies = typeof window.getViewMode === "function" && window.getViewMode() !== "families";
    const highlightNow = () => {
      if (activeLayerId !== layer.id) return;
      const set = new Set(layer.families);
      document.querySelectorAll("#gs g.nd").forEach(el => {
        const d = el.__data__;
        if (!d) return;
        const hit = set.has(d.id);
        el.classList.toggle("learn-lit", hit);
        el.classList.toggle("learn-dim", !hit);
      });
      document.querySelectorAll("#gs line.lv").forEach(el => {
        const l = el.__data__;
        if (!l) return;
        const s = typeof l.source === "object" ? l.source.id : l.source;
        const t = typeof l.target === "object" ? l.target.id : l.target;
        const hit = set.has(s) && set.has(t);
        el.classList.toggle("learn-lit", hit);
        el.classList.toggle("learn-dim", !hit);
      });
    };

    if (needFamilies && typeof window.applyViewLevel === "function") {
      window.applyViewLevel("families");
      clearTimeout(layerHighlightTimer);
      layerHighlightTimer = setTimeout(highlightNow, 380);
    } else {
      highlightNow();
    }
  }

  function ensureLearnStrip() {
    if (stripEl) return stripEl;
    stripEl = document.createElement("div");
    stripEl.id = "learn-strip";
    stripEl.setAttribute("role", "region");
    stripEl.setAttribute("aria-label", "Beginner learning path");
    const chrome = document.getElementById("app-chrome");
    if (chrome) chrome.appendChild(stripEl);
    else document.body.appendChild(stripEl);
    updateLearnStrip();
    return stripEl;
  }

  function updateLearnStrip() {
    if (!stripEl) return;
    const active = LAYERS.find(l => l.id === activeLayerId);
    const stepsHtml = LAYERS.map((l, idx) => `
      ${idx > 0 ? '<span class="ls-arrow" aria-hidden="true">→</span>' : ""}
      <button type="button" class="ls-step${l.id === activeLayerId ? " on" : ""}" data-ls-layer="${escapeHtml(l.id)}" title="${escapeHtml(l.sub)}">
        <span class="ls-step-num">${l.step}</span>
        <span>${escapeHtml(l.short)}</span>
      </button>`).join("");

    stripEl.innerHTML = `
      <div class="ls-row">
        <span class="ls-badge">Learn Mode</span>
        <div class="ls-steps" role="group" aria-label="Five stages of an office network">${stepsHtml}</div>
        <div class="ls-actions">
          <button type="button" class="ls-act ls-act--sim" data-ls-sim="1">▶ Watch a Packet Travel</button>
          <button type="button" class="ls-act" data-ls-glossary="1">IT Glossary</button>
        </div>
      </div>
      ${active ? `
      <div class="ls-caption">
        <span><b>Step ${active.step} · ${escapeHtml(active.short)} (${escapeHtml(active.sub)}):</b> ${escapeHtml(active.summary)} Click any glowing Cisco family to read it in Plain English.</span>
        <button type="button" class="ls-caption-clear" data-ls-clear="1">Show all families</button>
      </div>` : ""}`;

    stripEl.querySelectorAll("[data-ls-layer]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.lsLayer;
        applyLayerHighlight(activeLayerId === id ? null : id);
      });
    });
    stripEl.querySelector("[data-ls-clear]")?.addEventListener("click", () => applyLayerHighlight(null));
    stripEl.querySelector("[data-ls-sim]")?.addEventListener("click", () => {
      applyLayerHighlight(null);
      window.__cpnSimulator?.open?.({ scenario: "office-day1", mode: "with" });
    });
    stripEl.querySelector("[data-ls-glossary]")?.addEventListener("click", () => openGlossary(""));
    stripEl.querySelector("[data-ls-exit]")?.addEventListener("click", () => setLearnMode(false));
  }

  /* ── Refresh active surfaces when Learn / Plain English changes ─ */
  function refreshSurfaces() {
    // Re-render open family panel if one is visible
    const panel = document.getElementById("panel");
    const pb = document.getElementById("pbody");
    if (panel?.classList.contains("open") && pb?.dataset?.lastId && pb?.dataset?.lastKind === "node") {
      const node = window.nodeById?.[pb.dataset.lastId];
      if (node && typeof window.showDetailPanel === "function") {
        window.showDetailPanel(node);
      }
    }
    // Re-render Solutions detail if overlay is open
    const solOv = document.getElementById("solutions-ov");
    if (solOv?.classList.contains("open")) {
      window.__cpnSolutionsUI?.refreshActive?.();
    }
    // Re-render Simulator HUD if open
    if (document.body.classList.contains("sim-active")) {
      window.__cpnSimulator?.refreshHud?.();
    }
  }

  function setPlainEnglish(on) {
    plainEnglish = !!on;
    try { localStorage.setItem(PLAIN_KEY, plainEnglish ? "1" : "0"); } catch (e) {}
    refreshSurfaces();
  }

  function setLearnMode(on, opts) {
    if (window.__CPN_KIOSK_MODE) on = false;
    learnMode = !!on;
    window.__CPN_LEARN_MODE = learnMode;
    document.documentElement.classList.toggle("cpn-learn-mode", learnMode);

    if (learnMode) {
      // Mutually exclusive with Present Mode
      if (typeof window.isPresentMode === "function" && window.isPresentMode()) {
        if (typeof window.applyPresentMode === "function") window.applyPresentMode(false);
        try { localStorage.setItem("cpn-present-v1", "0"); } catch (e) {}
      }
      plainEnglish = true;
      ensureLearnStrip();
      // Keep views simple if user was in Spatial or Everything
      if (typeof window.getViewMode === "function") {
        const vm = window.getViewMode();
        if (vm === "spatial" || vm === "all-products") {
          window.applyViewLevel?.("overview");
        }
      }
    } else {
      applyLayerHighlight(null);
    }

    if (!opts?.skipStore) {
      try { localStorage.setItem(LEARN_KEY, learnMode ? "1" : "0"); } catch (e) {}
    }

    const btn = document.getElementById("learn-btn");
    if (btn) {
      btn.classList.toggle("active", learnMode);
      btn.setAttribute("aria-pressed", learnMode ? "true" : "false");
      btn.textContent = learnMode ? "Exit Learn" : "Learn";
      btn.title = learnMode
        ? "Exit Learn Mode — restore full seller and architect tools"
        : "Learn Mode — plain English, 5-step IT mental model, and simplified workspace";
    }

    if (typeof window.syncFirstPathVisibility === "function") {
      window.syncFirstPathVisibility();
    }
    if (!opts?.silent) refreshSurfaces();
  }

  function getFamilyPlain(id) {
    return FAMILIES[id] || null;
  }

  /* ── Init wiring ───────────────────────────────────────────────── */
  function init() {
    wireGlossaryEvents();
    const btn = document.getElementById("learn-btn");
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => setLearnMode(!isLearnMode()));
    }
    const resGlossary = document.getElementById("res-glossary-btn");
    if (resGlossary && !resGlossary.dataset.wired) {
      resGlossary.dataset.wired = "1";
      resGlossary.addEventListener("click", () => openGlossary(""));
    }
    const resLearn = document.getElementById("res-learn-btn");
    if (resLearn && !resLearn.dataset.wired) {
      resLearn.dataset.wired = "1";
      resLearn.addEventListener("click", () => setLearnMode(!isLearnMode()));
    }
    if (window.__CPN_LEARN_MODE) {
      setLearnMode(true, { skipStore: true, silent: true });
    } else {
      setLearnMode(false, { skipStore: true, silent: true });
    }
  }

  window.__cpnLearn = {
    LAYERS,
    FAMILIES,
    GLOSSARY,
    isLearnMode,
    setLearnMode,
    isPlainEnglish,
    setPlainEnglish,
    getFamilyPlain,
    explainLink,
    annotateGlossary,
    openGlossary,
    closeGlossary,
    selectLayer: applyLayerHighlight
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
