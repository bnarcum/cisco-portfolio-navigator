#!/usr/bin/env python3
"""
Generate studio-narrated Cisco Solutions Explainers using the EXACT PQC explainer voice:
  VOICE = "en-US-AndrewMultilingualNeural"
  RATE  = "+2%"

Builds:
  - 4 Flagship Pillar Explainers -> assets/solution-explainers/<pillar>.m4a
  - 31 Business Outcome Explainers -> assets/solution-explainers/outcomes/<id>.m4a
  - Consolidated exact-timing manifest -> assets/solution-explainers/timelines.js & timelines.json

All TTS clips are cached under mockups/solution-explainers-cache/ so rebuilds or
resumed runs never re-fetch already-generated clips.
"""
import argparse
import asyncio
import json
import math
import re
import subprocess
import tempfile
import wave
from pathlib import Path

import edge_tts
import imageio_ffmpeg
import numpy as np
from scipy.signal import butter, filtfilt

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "solution-explainers"
OUTCOMES_DIR = OUT_DIR / "outcomes"
CACHE_DIR = ROOT / "mockups" / "solution-explainers-cache"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUTCOMES_DIR.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+2%"
SAMPLE_RATE = 48000

PILLAR_MUSIC = {
    "connectivity": {
        "accent": "#02C8FF",
        "accent2": "#0A60FF",
        "label": "Connectivity",
        "chords": [
            [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
            [110.00, 164.81, 220.00, 246.94, 329.63],  # Am9
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
            [98.00,  146.83, 196.00, 220.00, 293.66],  # G6/9
        ],
        "arp": [523.25, 659.25, 783.99, 987.77, 880.00, 783.99, 659.25, 587.33],
    },
    "workplaces": {
        "accent": "#2DCE5C",
        "accent2": "#02C8FF",
        "label": "Workplaces",
        "chords": [
            [146.83, 220.00, 277.18, 329.63, 369.99],  # Dmaj9
            [123.47, 185.00, 246.94, 293.66, 369.99],  # Bm9
            [98.00,  146.83, 196.00, 246.94, 329.63],  # Gmaj7
            [110.00, 164.81, 220.00, 277.18, 329.63],  # A6/9
        ],
        "arp": [587.33, 739.99, 880.00, 1108.73, 987.77, 880.00, 739.99, 659.25],
    },
    "ai-dc": {
        "accent": "#5B8CFF",
        "accent2": "#02C8FF",
        "label": "AI & Data Center",
        "chords": [
            [110.00, 164.81, 220.00, 261.63, 329.63],  # Am9
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
            [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
            [98.00,  146.83, 196.00, 246.94, 293.66],  # Gmaj7
        ],
        "arp": [440.00, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88],
    },
    "resilience": {
        "accent": "#FF9000",
        "accent2": "#FF007F",
        "label": "Resilience & Ops",
        "chords": [
            [116.54, 174.61, 220.00, 261.63, 349.23],  # Bbmaj9
            [98.00,  146.83, 196.00, 233.08, 293.66],  # Gm9
            [130.81, 196.00, 233.08, 293.66, 329.63],  # C9sus
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
        ],
        "arp": [466.16, 587.33, 698.46, 880.00, 783.99, 698.46, 587.33, 523.25],
    },
}

PILLARS = {
    "connectivity": {
        "id": "connectivity",
        "label": "Connectivity",
        "title": "Intelligent Connectivity",
        "subtitle": "Branch, Campus & Agentic Traffic Scale",
        "accent": "#02C8FF",
        "accent2": "#0A60FF",
        "outcomeCount": 4,
        "metrics": [
            {"label": "MTTR Triage", "before": "Hours of blame", "after": "Minutes per hop"},
            {"label": "Remote Access", "before": "Flat VPN tunnels", "after": "Per-app ZTNA"},
            {"label": "Campus Changes", "before": "Manual CLI drift", "after": "Intent templates"},
        ],
        "tiers": [
            {"name": "Connect & Steer", "color": "#02C8FF", "items": ["Cisco SD-WAN", "Meraki MX", "Catalyst Switching", "Silicon One"]},
            {"name": "Secure Edge", "color": "#FF007F", "items": ["Cisco Secure Access", "Duo", "Secure Client"]},
            {"name": "Assure & Automate", "color": "#FF9000", "items": ["Catalyst Center", "ThousandEyes"]},
        ],
        "challenges": [
            {"tag": "SaaS & Voice", "headline": "Slow branches trigger hours of finger-pointing", "detail": "No shared hop-by-hop proof across ISP, WAN, and cloud apps."},
            {"tag": "Manual Ops", "headline": "After-hours CLI windows slow every site rollout", "detail": "Device-by-device configuration drift compounds ticket queues."},
            {"tag": "Legacy VPN", "headline": "Hairpinned tunnels create latency and over-trust", "detail": "Concentrators struggle to scale for hybrid users and AI agents."},
        ],
        "scenes": [
            {
                "id": "01_hook",
                "title": "Intelligent Connectivity",
                "chapter": "THE SHIFT",
                "lead_in": 0.65,
                "tail_pad": 0.55,
                "narration": (
                    "Every cloud app, branch site, hybrid employee, and autonomous AI agent depends on one thing: "
                    "a network that steers traffic intelligently and proves experience end to end."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Where Legacy Networks Break",
                "chapter": "THE FRICTION",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "When SaaS or voice lags, teams lose hours blaming the network without shared evidence. "
                    "Manual CLI changes bottleneck campus ops, while legacy VPN tunnels hairpin traffic and grant overly broad access."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco Connectivity Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.45,
                "tail_pad": 0.60,
                "narration": (
                    "Cisco unites four layers into one architecture: SD-WAN, Meraki MX, and Silicon One route around brownouts at scale; "
                    "Catalyst Center standardizes campus operations; Secure Access enforces zero-trust access; "
                    "and ThousandEyes pinpoints failing hops across any ISP or cloud."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "The shift is immediate: move from hours of finger-pointing to minutes of per-hop clarity, "
                    "replace manual CLI drift with intent-based automation, and secure hybrid users with least-privilege ZTNA."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore Connectivity Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.40,
                "tail_pad": 1.60,
                "narration": (
                    "Explore all four Connectivity outcomes in Solutions to inspect product families on the live graph, "
                    "run an interactive simulation, or launch a hands-on dCloud lab."
                ),
            },
        ],
    },

    "workplaces": {
        "id": "workplaces",
        "label": "Workplaces",
        "title": "Future-Proofed Workplaces",
        "subtitle": "Wireless, Hybrid Meetings & AI Customer Experience",
        "accent": "#2DCE5C",
        "accent2": "#02C8FF",
        "outcomeCount": 5,
        "metrics": [
            {"label": "Wireless Triage", "before": "Floor-walk guesswork", "after": "AI RF & client scores"},
            {"label": "Meeting Rooms", "before": "Unbalanced audio/video", "after": "AI framing & equity"},
            {"label": "Customer CX", "before": "Siloed call queues", "after": "AI omnichannel CX"},
        ],
        "tiers": [
            {"name": "Self-Optimizing Wireless", "color": "#02C8FF", "items": ["Catalyst Wireless", "Meraki Wireless", "Catalyst Center"]},
            {"name": "Hybrid Collaboration", "color": "#34D399", "items": ["Webex Room Systems", "Webex Calling", "Webex Contact Center"]},
            {"name": "Proactive Assurance", "color": "#FF9000", "items": ["ThousandEyes", "Control Hub Telemetry"]},
        ],
        "challenges": [
            {"tag": "Wireless", "headline": "\"The Wi-Fi is bad\" with zero client visibility", "detail": "Teams waste hours walking floors instead of seeing per-client RF health."},
            {"tag": "Hybrid Rooms", "headline": "Remote attendees feel invisible in conference rooms", "detail": "Static cameras, background noise, and choppy media undermine collaboration."},
            {"tag": "Calling & CX", "headline": "Aging PBX estates & disconnected customer journeys", "detail": "Modernizing voice and self-service without disrupting daily business."},
        ],
        "scenes": [
            {
                "id": "01_hook",
                "title": "Future-Proofed Workplaces",
                "chapter": "THE SHIFT",
                "lead_in": 0.65,
                "tail_pad": 0.55,
                "narration": (
                    "Great hybrid work feels invisible. Employees walk into any office or log in from home, "
                    "and wireless, meeting rooms, calling, and customer interactions simply work."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Where Workplace Friction Hits",
                "chapter": "THE FRICTION",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Instead, IT fields endless Wi-Fi complaints with no root cause, remote participants feel sidelined in rooms, "
                    "aging PBX hardware hits end of life, and contact centers struggle to connect digital and voice channels."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco Workplace Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.45,
                "tail_pad": 0.60,
                "narration": (
                    "Cisco pairs Catalyst and Meraki wireless with AI radio optimization, Webex Room Systems and Desk Devices for cinematic meeting equity, "
                    "flexible cloud or hybrid calling, AI-powered Webex Contact Center, "
                    "and ThousandEyes telemetry that isolates room media issues in minutes."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Teams move from manual site surveys to per-client health scores, "
                    "turn conference spaces into rooms people actually want to book, "
                    "and deliver faster self-service across every customer channel."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore Workplace Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.40,
                "tail_pad": 1.60,
                "narration": (
                    "Browse all five Workplace outcomes to explore layered Cisco architectures, "
                    "preview room layouts in Design Studio 3D, or add a tailored stack directly to your account plan."
                ),
            },
        ],
    },

    "ai-dc": {
        "id": "ai-dc",
        "label": "AI & Data Center",
        "title": "AI-Ready Data Centers",
        "subtitle": "Lossless Fabrics, Compute & AI Run-Cost Clarity",
        "accent": "#5B8CFF",
        "accent2": "#02C8FF",
        "outcomeCount": 5,
        "metrics": [
            {"label": "AI Fabric", "before": "Congestion starves GPUs", "after": "Lossless Silicon One"},
            {"label": "Compute Ops", "before": "Sprawled lifecycle silos", "after": "UCS + Intersight cloud"},
            {"label": "AI Economics", "before": "Surprise power & token bills", "after": "Pre-prod cost clarity"},
        ],
        "tiers": [
            {"name": "Lossless AI Fabric", "color": "#02C8FF", "items": ["Cisco Nexus", "Nexus One", "Silicon One", "Cisco ACI"]},
            {"name": "AI Compute & Modernization", "color": "#5B8CFF", "items": ["Cisco UCS", "Intersight", "HyperFlex Transition"]},
            {"name": "Fabric Telemetry & Automation", "color": "#FF9000", "items": ["Nexus Dashboard", "Congestion Analytics"]},
        ],
        "challenges": [
            {"tag": "GPU Starvation", "headline": "Microbursts and congestion stall expensive GPU clusters", "detail": "Without lossless fabric telemetry, AI training jobs waste idle cycles."},
            {"tag": "Platform Transitions", "headline": "HyperFlex end-of-support & fragmented DC tooling", "detail": "Teams need a clean modernization runway before February 2029."},
            {"tag": "AI Economics", "headline": "Blind spots across power, fabric, and token run-costs", "detail": "Leaders need predictable unit economics before scaling into production."},
        ],
        "scenes": [
            {
                "id": "01_hook",
                "title": "AI-Ready Data Centers",
                "chapter": "THE SHIFT",
                "lead_in": 0.65,
                "tail_pad": 0.55,
                "narration": (
                    "AI changes everything inside the data center. "
                    "When clusters scale to thousands of GPUs, fabric latency, compute lifecycle, and power economics decide who ships first."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Data Center Bottlenecks Under Pressure",
                "chapter": "THE FRICTION",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Network congestion silently starves high-value GPUs, sprawling tools slow routine lifecycle updates, "
                    "HyperFlex estates face a clear modernization deadline, and teams often discover real power and token costs too late."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco AI & Data Center Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.45,
                "tail_pad": 0.60,
                "narration": (
                    "Cisco Nexus, Nexus One, and Silicon One build high-bandwidth, lossless Ethernet fabrics for AI workloads. "
                    "Nexus Dashboard isolates congestion bottlenecks in real time, "
                    "while Cisco UCS and Intersight deliver cloud-operated compute management and a smooth HyperFlex migration path."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Organizations gain policy-driven fabric automation, pinpoint congestion telemetry to keep GPUs saturated, "
                    "and clear visibility into power, fabric, and token economics before workloads ever hit production."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore AI & Data Center Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.40,
                "tail_pad": 1.60,
                "narration": (
                    "Explore all five AI and Data Center outcomes in Solutions to map your target fabric, "
                    "inspect every platform family, and plan modernization timelines with confidence."
                ),
            },
        ],
    },

    "resilience": {
        "id": "resilience",
        "label": "Resilience & Ops",
        "title": "Digital Resilience & Operations",
        "subtitle": "Zero Trust, Agentic SOC, AI Defense & Quantum Agility",
        "accent": "#FF9000",
        "accent2": "#FF007F",
        "outcomeCount": 17,
        "metrics": [
            {"label": "Blast Radius", "before": "Flat lateral movement", "after": "Identity & Hypershield"},
            {"label": "SOC Investigation", "before": "Siloed alert fatigue", "after": "Agentic XDR + Splunk"},
            {"label": "AI & PQC Readiness", "before": "Shadow agents & legacy keys", "after": "AI Defense + CBOM"},
        ],
        "tiers": [
            {"name": "Zero Trust & Runtime Defense", "color": "#FF007F", "items": ["Cisco ISE", "Secure Firewall", "Hypershield", "Duo", "AI Defense"]},
            {"name": "Detection & Agentic SOC", "color": "#FF9000", "items": ["Cisco XDR", "Splunk", "Talos", "Identity Intelligence"]},
            {"name": "Unified Ops & Readiness", "color": "#02C8FF", "items": ["Cloud Control", "ThousandEyes", "Cisco IQ", "Post-Quantum"]},
        ],
        "challenges": [
            {"tag": "Lateral Risk", "headline": "One compromised endpoint or agent reaches everything", "detail": "Flat networks and ungoverned non-human identities expand blast radius."},
            {"tag": "Tool Sprawl", "headline": "SOC & NetOps drown in disconnected alerts", "detail": "Manual cross-console correlation extends dwell time and slows MTTR."},
            {"tag": "Next-Gen Threats", "headline": "AI runtime risks & cryptographic deadlines accelerate", "detail": "Teams need guardrails for AI apps plus a crypto-agile post-quantum plan."},
        ],
        "scenes": [
            {
                "id": "01_hook",
                "title": "Digital Resilience & Operations",
                "chapter": "THE SHIFT",
                "lead_in": 0.65,
                "tail_pad": 0.55,
                "narration": (
                    "Resilience is no longer just blocking at the perimeter. "
                    "Modern enterprises need security and observability working as one system across users, workloads, OT, and AI agents."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Why Siloed Tools Fall Behind",
                "chapter": "THE FRICTION",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Flat networks turn a single infected device into a widespread outage. "
                    "Analysts drown in disconnected alerts across dozens of tools, "
                    "while shadow AI apps, non-human identities, and legacy cryptography introduce urgent new blind spots."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco Resilience Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.45,
                "tail_pad": 0.60,
                "narration": (
                    "Cisco ISE, Secure Firewall, and Hypershield shrink blast radius with adaptive segmentation. "
                    "Duo, AI Defense, and Identity Intelligence protect human and agent identities. "
                    "And Cisco XDR, Splunk, ThousandEyes, Cloud Control, and Cisco IQ unify detection, evidence, and post-quantum readiness."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.45,
                "tail_pad": 0.55,
                "narration": (
                    "Security and operations teams replace manual guesswork with shared cross-domain proof, "
                    "validate attacks in minutes with agentic SOC workflows, and gain continuous visibility from asset lifecycle to cryptographic agility."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore 17 Resilience Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.40,
                "tail_pad": 1.60,
                "narration": (
                    "Explore all seventeen Resilience and Operations outcomes — "
                    "including live threat simulations and our dedicated three-minute Post-Quantum Cryptography explainer."
                ),
            },
        ],
    },
}


# Pronunciation dictionary for en-US-AndrewMultilingualNeural (captions stay exact)
TTS_REPLACEMENTS = [
    (r"\bSD-WAN\b", "S-D-WAN"),
    (r"\bSD-Access\b", "S-D-Access"),
    (r"\bZTNA\b", "Zero Trust Network Access"),
    (r"\bVPNaaS\b", "VPN as a service"),
    (r"\bSaaS\b", "Sass"),
    (r"\bSASE\b", "S-A-S-E"),
    (r"\bMeraki MX\b", "Meraki M-X"),
    (r"\bCatalyst\b", "Catalyst"),
    (r"\bCisco ISE\b", "Cisco Ice"),
    (r"\bISE\b", "Cisco Ice"),
    (r"\bXDR\b", "X-D-R"),
    (r"\bSIEM\b", "S-I-E-M"),
    (r"\bSOC\b", "S-O-C"),
    (r"\bMTTR\b", "mean time to resolve"),
    (r"\bCLI\b", "C-L-I"),
    (r"\bVLAN\b", "V-LAN"),
    (r"\bACL\b", "A-C-L"),
    (r"\bISP\b", "I-S-P"),
    (r"\bPBX\b", "P-B-X"),
    (r"\bOT\b", "O-T"),
    (r"\bIoT\b", "I-O-T"),
    (r"\bRF\b", "R-F"),
    (r"\bIT\b", "I-T"),
    (r"\bACI\b", "A-C-I"),
    (r"\bUCS\b", "U-C-S"),
    (r"\bGPU\b", "G-P-U"),
    (r"\bGPUs\b", "G-P-Us"),
    (r"\bNHI\b", "non-human identity"),
    (r"\bCBOM\b", "C-BOM"),
    (r"\bPQC\b", "post-quantum cryptography"),
    (r"\bCisco IQ\b", "Cisco I-Q"),
    (r"\bdCloud\b", "d-Cloud"),
    (r"\bNetOps\b", "Net-Ops"),
    (r"\bCIO\b", "C-I-O"),
    (r"\bCISO\b", "C-I-S-O"),
    (r"\bCX\b", "customer experience"),
    (r"\bAPs\b", "access points"),
    (r"\bEoL\b", "end of life"),
    (r"\bEOL\b", "end of life"),
    (r"\bSSE\b", "S-S-E"),
    (r"\bLive Protect\b", "Lyve Protect"),
    (r"\bCNSA\b", "C-NSA"),
    (r"\bMFA\b", "M-F-A"),
    (r"\bDC\b", "data center"),
    (r"\bFSO\b", "Full-Stack Observability"),
    (r"\bISR\b", "I-S-R"),
    (r"\bCM\b", "Communications Manager"),
]


def tts_pronounce(text: str) -> str:
    out = text
    for pat, repl in TTS_REPLACEMENTS:
        out = re.sub(pat, repl, out)
    return out


def clean_quote(s: str) -> str:
    return str(s or "").strip().strip('"\'“”').strip()


def clean_family_speech(name: str) -> str:
    # Strip parenthetical subtitles for smooth executive narration
    s = re.sub(r"\s*\([^)]*\)", "", name).strip()
    s = s.replace(" / ", " and ").replace("/", " and ")
    return s


def natural_join(items: list) -> str:
    items = [x for x in items if x]
    if not items:
        return ""
    if len(items) == 1:
        return items[0]
    if len(items) == 2:
        return f"{items[0]} and {items[1]}"
    return ", ".join(items[:-1]) + f", and {items[-1]}"


def split_caption_cues(text: str, vo_start: float, vo_end: float) -> list:
    """Split a scene narration into phrase/sentence caption cues timed proportionally across [vo_start, vo_end]."""
    raw = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    # Sub-split very long sentences at semicolons or em-dashes for punchier single/double-line captions
    chunks = []
    for s in raw:
        if len(s) > 135 and ("; " in s or " — " in s):
            parts = [x.strip() for x in re.split(r"(?:;\s+|\s+—\s+)", s) if x.strip()]
            chunks.extend(parts)
        else:
            chunks.append(s)
    if not chunks:
        return [{"start": round(vo_start, 3), "end": round(vo_end, 3), "text": text}]
    total_chars = sum(max(8, len(c)) for c in chunks)
    dur = max(0.2, vo_end - vo_start)
    cur = vo_start
    cues = []
    for idx, c in enumerate(chunks):
        frac = max(8, len(c)) / total_chars
        c_end = vo_end if idx == len(chunks) - 1 else cur + dur * frac
        cues.append({
            "start": round(cur, 3),
            "end": round(c_end, 3),
            "text": c,
        })
        cur = c_end
    return cues


def load_live_outcomes() -> list:
    """Extract all 31 outcomes + real Cisco family names & layer stacks from index.html + assets/cpn-problems.js."""
    node_code = r"""
    const fs = require("fs");
    const html = fs.readFileSync("index.html", "utf8");
    const m = html.match(/const NODES\s*=\s*(\[[\s\S]*?\n\]);/);
    const nodes = new Function("return " + m[1])();
    const nodeById = Object.fromEntries(nodes.map(n => [n.id, n]));
    const probCode = fs.readFileSync("assets/cpn-problems.js", "utf8");
    const w = {};
    new Function("window", probCode)(w);
    const LAYER_BY_CAT = {
      networking: { key: "connect", label: "Connect & steer", order: 1 },
      security: { key: "secure", label: "Secure", order: 2 },
      collaboration: { key: "collab", label: "Collaborate", order: 3 },
      observability: { key: "observe", label: "Observe & automate", order: 4 },
      computing: { key: "automate", label: "Compute & platform", order: 5 }
    };
    const out = w.__cpnProblems.PROBLEMS.map(p => {
      const validFams = (p.families || []).filter(fid => nodeById[fid]);
      const layerMap = new Map();
      validFams.forEach(fid => {
        const n = nodeById[fid];
        const cat = n.category || "networking";
        const l = LAYER_BY_CAT[cat] || LAYER_BY_CAT.networking;
        if (!layerMap.has(l.key)) layerMap.set(l.key, { key: l.key, label: l.label, order: l.order, category: cat, rows: [] });
        layerMap.get(l.key).rows.push({ familyId: fid, name: n.name, category: cat });
      });
      const layers = [...layerMap.values()].sort((a, b) => a.order - b.order);
      return {
        id: p.id,
        pillar: p.pillar,
        symptom: p.symptom,
        outcome: p.outcome,
        proof: p.proof || {},
        personas: p.personas || {},
        useCases: p.useCases || [],
        bundles: p.bundles || [],
        familyIds: validFams,
        familyNames: validFams.map(fid => nodeById[fid].name),
        layers
      };
    });
    process.stdout.write(JSON.stringify(out));
    """
    res = subprocess.run(["node", "-e", node_code], cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    return json.loads(res.stdout.decode("utf-8"))


def build_outcome_scenes_spec(o: dict) -> list:
    """Create 4 crisp, executive sizzle chapters (~36-44s total) tailored to each of the 31 outcomes."""
    symptom = clean_quote(o["symptom"])
    if not symptom.endswith((".", "!", "?")):
        symptom += "."
    outcome_txt = clean_quote(o["outcome"])
    outcome_lower = outcome_txt[0].lower() + outcome_txt[1:] if outcome_txt and outcome_txt[0].isupper() and not outcome_txt.startswith(("AI", "Cisco", "Webex", "Splunk", "Meraki", "HyperFlex", "Zero")) else outcome_txt
    if outcome_lower.endswith("."):
        outcome_lower = outcome_lower[:-1]

    proof = o.get("proof") or {}
    metric = clean_quote(proof.get("metric") or "operational impact")
    before = clean_quote(proof.get("before") or symptom).rstrip(".")
    after = clean_quote(proof.get("after") or outcome_txt).rstrip(".")
    if before and before[0].isupper() and not before.startswith(("AI", "Cisco", "VPN", "VLAN", "SaaS", "Wi-Fi", "MTTR", "SOC", "OT", "IT")):
        before_s = before[0].lower() + before[1:]
    else:
        before_s = before
    if after and after[0].isupper() and not after.startswith(("AI", "Cisco", "VPN", "Zero", "Per-", "One", "Template", "Cloud", "Identity", "Policy", "Webex", "Splunk", "SD-WAN")):
        after_s = after[0].lower() + after[1:]
    else:
        after_s = after

    layers = o.get("layers") or []
    fam_names = [clean_family_speech(n) for n in (o.get("familyNames") or [])]
    spoken_fams = natural_join(fam_names[:4])
    extra = len(fam_names) - 4
    fam_clause = f"{spoken_fams}, and {extra} supporting Cisco families" if extra > 1 else (
        f"{spoken_fams}, plus one supporting family" if extra == 1 else spoken_fams
    )
    tier_word = "layer" if len(layers) == 1 else "layers"
    tier_labels = natural_join([l["label"].lower() for l in layers[:3]])

    personas = o.get("personas") or {}
    netops = clean_quote((personas.get("netops") or {}).get("line") or "").rstrip(".")
    ciso = clean_quote((personas.get("ciso") or {}).get("line") or "").rstrip(".")
    cio = clean_quote((personas.get("cio") or {}).get("line") or "").rstrip(".")
    exec_line = cio or ciso
    if netops and len(netops) > 125:
        netops = netops.split(".")[0]
    if exec_line and len(exec_line) > 125:
        exec_line = exec_line.split(".")[0]

    scene_impact = (
        f"For NetOps: {netops}. " if netops else ""
    ) + (
        f"For executive leadership: {exec_line}. " if exec_line else ""
    ) + "Inspect this architecture on the live graph, run a simulation, or launch a hands-on dCloud lab right now."

    return [
        {
            "id": "01_hook",
            "title": "The Challenge",
            "chapter": "CUSTOMER CHALLENGE",
            "lead_in": 0.45,
            "tail_pad": 0.45,
            "narration": f"{symptom} Cisco solves this by delivering {outcome_lower}.",
        },
        {
            "id": "02_shift",
            "title": "Before vs. After",
            "chapter": "TRANSFORMATION",
            "lead_in": 0.35,
            "tail_pad": 0.45,
            "narration": f"Look at the shift in {metric}: instead of {before_s}, teams move to {after_s}.",
        },
        {
            "id": "03_stack",
            "title": "Cisco Architecture",
            "chapter": "ARCHITECTURE",
            "lead_in": 0.35,
            "tail_pad": 0.50,
            "narration": f"This solution composes {len(fam_names)} Cisco portfolio {'family' if len(fam_names)==1 else 'families'} across {len(layers)} {tier_word} — {tier_labels} — anchored by {fam_clause}.",
        },
        {
            "id": "04_impact",
            "title": "Value & Next Steps",
            "chapter": "ACTIVATE",
            "lead_in": 0.35,
            "tail_pad": 1.35,
            "narration": scene_impact,
        },
    ]


async def ensure_clip(out_mp3: Path, spoken_text: str, force: bool = False):
    if not force and out_mp3.exists() and out_mp3.stat().st_size > 4_000:
        return False
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(6):
        try:
            comm = edge_tts.Communicate(spoken_text, VOICE, rate=RATE)
            await comm.save(str(out_mp3))
            if out_mp3.stat().st_size > 2_000:
                return True
        except Exception as err:
            wait_s = min(15.0, 2.0 * (attempt + 1))
            print(f"    [retry {attempt+1}/6] {out_mp3.parent.name}/{out_mp3.name}: {err} (sleep {wait_s:.0f}s)", flush=True)
            await asyncio.sleep(wait_s)
    raise RuntimeError(f"Failed to generate TTS for {out_mp3}")


def decode_raw_mono_float(mp3_path: Path) -> np.ndarray:
    """Decode an mp3 to 48kHz mono float32 WITHOUT trimming silence (preserves exact SentenceBoundary timestamps)."""
    cmd = [
        FFMPEG, "-y",
        "-i", str(mp3_path),
        "-f", "f32le",
        "-acodec", "pcm_f32le",
        "-ac", "1",
        "-ar", str(SAMPLE_RATE),
        "pipe:1",
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    return np.frombuffer(res.stdout, dtype=np.float32).copy()


def decode_to_mono_float(mp3_path: Path) -> np.ndarray:
    arr = decode_raw_mono_float(mp3_path)
    nz = np.where(np.abs(arr) > 0.004)[0]
    if len(nz) > 0:
        start = max(0, nz[0] - int(0.025 * SAMPLE_RATE))
        end = min(len(arr), nz[-1] + int(0.06 * SAMPLE_RATE))
        arr = arr[start:end]
    return arr


def synthesize_music_bed(total_seconds: float, chords: list, arp_notes: list) -> np.ndarray:
    n = int(math.ceil(total_seconds * SAMPLE_RATE))
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    chord_dur = 5.2
    xfade = 1.2

    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    num_blocks = int(math.ceil(total_seconds / chord_dur)) + 1

    for b in range(num_blocks):
        c_freqs = chords[b % len(chords)]
        t0 = b * chord_dur
        t1 = t0 + chord_dur + xfade
        i0 = max(0, int(t0 * SAMPLE_RATE))
        i1 = min(n, int(t1 * SAMPLE_RATE))
        if i0 >= i1:
            continue
        tb = t[i0:i1] - t0
        env = np.ones_like(tb)
        fi = tb < xfade
        env[fi] = 0.5 * (1.0 - np.cos(np.pi * tb[fi] / xfade))
        fo = tb > chord_dur
        env[fo] = 0.5 * (1.0 + np.cos(np.pi * np.clip((tb[fo] - chord_dur) / xfade, 0, 1)))

        pad_l = np.zeros_like(tb)
        pad_r = np.zeros_like(tb)
        for idx, f in enumerate(c_freqs):
            detune = 1.0018 if idx % 2 == 0 else 0.9982
            amp = 0.16 if idx == 0 else (0.11 / (1 + 0.12 * idx))
            ph1 = 2 * np.pi * f * t[i0:i1]
            ph2 = 2 * np.pi * f * detune * t[i0:i1]
            pad_l += amp * (np.sin(ph1) + 0.20 * np.sin(2 * ph1 + 0.4))
            pad_r += amp * (np.sin(ph2 + 0.3) + 0.20 * np.sin(2 * ph2 + 0.7))

        pulse = 0.89 + 0.11 * np.sin(2 * np.pi * (96.0 / 60.0) * t[i0:i1] - np.pi / 2)
        left[i0:i1] += pad_l * env * pulse
        right[i0:i1] += pad_r * env * pulse

    step = 1.1
    for k in range(int(total_seconds / step)):
        ts = k * step + 0.2
        i0 = int(ts * SAMPLE_RATE)
        i1 = min(n, i0 + int(1.3 * SAMPLE_RATE))
        if i0 >= i1:
            continue
        tn = np.arange(i1 - i0) / SAMPLE_RATE
        f = arp_notes[k % len(arp_notes)]
        env_n = np.exp(-tn * 3.5) * np.minimum(1.0, tn / 0.015)
        tone = 0.028 * env_n * (np.sin(2 * np.pi * f * tn) + 0.18 * np.sin(4 * np.pi * f * tn))
        pan = 0.36 if (k % 2 == 0) else 0.64
        left[i0:i1] += tone * (1.0 - pan) * 1.4
        right[i0:i1] += tone * pan * 1.4

    b_lp, a_lp = butter(3, 1800.0 / (SAMPLE_RATE / 2.0), btype="low")
    left = filtfilt(b_lp, a_lp, left)
    right = filtfilt(b_lp, a_lp, right)

    fi_n = min(n, int(0.8 * SAMPLE_RATE))
    fo_n = min(n, int(1.8 * SAMPLE_RATE))
    left[:fi_n] *= np.linspace(0.0, 1.0, fi_n) ** 1.5
    right[:fi_n] *= np.linspace(0.0, 1.0, fi_n) ** 1.5
    left[-fo_n:] *= np.linspace(1.0, 0.0, fo_n) ** 1.8
    right[-fo_n:] *= np.linspace(1.0, 0.0, fo_n) ** 1.8

    stereo = np.stack([left, right], axis=1)
    peak = np.max(np.abs(stereo)) + 1e-9
    return ((stereo / peak) * 0.44).astype(np.float32)


def mix_and_encode(scenes: list, clip_dir: Path, aac_out: Path, pillar_key: str, bitrate: str = "96k") -> tuple:
    voice_clips = []
    scenes_out = []
    cursor = 0.0

    for idx, s in enumerate(scenes):
        wav = decode_to_mono_float(clip_dir / f"{s['id']}.mp3")
        fade_n = min(len(wav) // 4, int(0.025 * SAMPLE_RATE))
        if fade_n > 1:
            t_f = np.linspace(0.0, np.pi, fade_n, dtype=np.float32)
            wav[:fade_n] *= 0.5 * (1.0 - np.cos(t_f))
            wav[-fade_n:] *= 0.5 * (1.0 + np.cos(t_f))
        vo_dur = len(wav) / SAMPLE_RATE
        scene_dur = round(s["lead_in"] + vo_dur + s["tail_pad"], 3)
        start = round(cursor, 3)
        end = round(start + scene_dur, 3)
        vo_start = round(start + s["lead_in"], 3)
        vo_end = round(vo_start + vo_dur, 3)
        scenes_out.append({
            "index": idx,
            "id": s["id"],
            "title": s["title"],
            "chapter": s["chapter"],
            "start": start,
            "end": end,
            "duration": scene_dur,
            "vo_start": vo_start,
            "vo_end": vo_end,
            "vo_duration": round(vo_dur, 3),
            "narration": s["narration"],
            "cues": split_caption_cues(s["narration"], vo_start, vo_end),
        })
        voice_clips.append((vo_start, wav))
        cursor = end

    total_duration = round(cursor, 3)
    total_samples = int(math.ceil(total_duration * SAMPLE_RATE))
    vo_track = np.zeros(total_samples, dtype=np.float32)
    duck_mask = np.zeros(total_samples, dtype=np.float32)

    for vo_start, clip in voice_clips:
        i0 = int(vo_start * SAMPLE_RATE)
        i1 = min(total_samples, i0 + len(clip))
        vo_track[i0:i1] += clip[: i1 - i0]
        d0 = max(0, i0 - int(0.16 * SAMPLE_RATE))
        d1 = min(total_samples, i1 + int(0.28 * SAMPLE_RATE))
        duck_mask[d0:d1] = 1.0

    b_d, a_d = butter(2, 1.6 / (SAMPLE_RATE / 2.0), btype="low")
    duck_env = np.clip(filtfilt(b_d, a_d, duck_mask), 0.0, 1.0)

    vo_peak = np.max(np.abs(vo_track)) + 1e-9
    vo_track = (vo_track / vo_peak) * 0.85

    pm = PILLAR_MUSIC.get(pillar_key, PILLAR_MUSIC["connectivity"])
    music = synthesize_music_bed(total_duration, pm["chords"], pm["arp"])[:total_samples]
    music_gain = (0.28 * (1.0 - duck_env) + 0.095 * duck_env)[:, None]
    mix = np.clip(np.tanh((music * music_gain + vo_track[:, None]) * 1.04) / 1.04, -0.98, 0.98)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
        pcm16 = (mix * 32767.0).astype(np.int16)
        with wave.open(tmp.name, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SAMPLE_RATE)
            wf.writeframes(pcm16.tobytes())
        subprocess.run(
            [FFMPEG, "-y", "-i", tmp.name, "-c:a", "aac", "-b:a", bitrate, "-ar", str(SAMPLE_RATE), str(aac_out)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )

    return total_duration, scenes_out


async def ensure_outcome_bundle(oid: str, scenes: list, force: bool = False):
    """
    Generate ONE edge-tts call per outcome using boundary='SentenceBoundary',
    saving full.mp3 + exact sentence boundary timestamps (4x fewer API calls,
    millisecond-exact caption & scene sync!).
    If all 4 per-scene mp3s already exist from a prior cache, skips network call.
    """
    odir = CACHE_DIR / "outcomes" / oid
    odir.mkdir(parents=True, exist_ok=True)
    if not force and all((odir / f"{s['id']}.mp3").exists() and (odir / f"{s['id']}.mp3").stat().st_size > 4_000 for s in scenes):
        return "cached_split"
    full_mp3 = odir / "full.mp3"
    bjson = odir / "boundaries.json"
    if not force and full_mp3.exists() and full_mp3.stat().st_size > 12_000 and bjson.exists():
        return "cached_full"

    # Build clean per-scene sentence groups so SentenceBoundary maps 1:1 back to scenes
    scene_sentences = []
    for s in scenes:
        spoken = tts_pronounce(s["narration"]).strip()
        # Normalize internal sentences cleanly
        sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", spoken) if x.strip()]
        scene_sentences.append(sents)
    full_text = " ".join(" ".join(sents) for sents in scene_sentences)

    for attempt in range(7):
        try:
            comm = edge_tts.Communicate(full_text, VOICE, rate=RATE, boundary="SentenceBoundary")
            audio_buf = bytearray()
            events = []
            async for ch in comm.stream():
                if ch["type"] == "audio":
                    audio_buf.extend(ch["data"])
                elif ch["type"] == "SentenceBoundary":
                    events.append({
                        "start": round(ch["offset"] / 1e7, 4),
                        "end": round((ch["offset"] + ch["duration"]) / 1e7, 4),
                        "text": ch["text"],
                    })
            if len(audio_buf) > 10_000 and len(events) >= len(scenes):
                full_mp3.write_bytes(bytes(audio_buf))
                bjson.write_text(json.dumps({
                    "scene_sentence_counts": [len(x) for x in scene_sentences],
                    "events": events,
                }, indent=2))
                return "generated"
        except Exception as err:
            wait_s = min(14.0, 1.8 * (attempt + 1))
            print(f"    [retry {attempt+1}/7] {oid}: {err} (sleep {wait_s:.1f}s)", flush=True)
            await asyncio.sleep(wait_s)
    raise RuntimeError(f"Failed to generate SentenceBoundary TTS for outcome {oid}")


def mix_and_encode_outcome_from_bundle(scenes: list, odir: Path, aac_out: Path, pillar_key: str, bitrate: str = "96k") -> tuple:
    """Slice exact scenes from full.mp3 using untrimmed Microsoft SentenceBoundary timestamps (zero overlap/hiccup), then mix with ducked ambient bed."""
    if all((odir / f"{s['id']}.mp3").exists() and (odir / f"{s['id']}.mp3").stat().st_size > 4_000 for s in scenes):
        return mix_and_encode(scenes, odir, aac_out, pillar_key, bitrate=bitrate)

    # CRITICAL: Decode WITHOUT trimming front silence so sample offsets match SentenceBoundary timestamps 1:1!
    full_wav = decode_raw_mono_float(odir / "full.mp3")
    total_raw_sec = len(full_wav) / SAMPLE_RATE
    meta = json.loads((odir / "boundaries.json").read_text())
    events = meta["events"]
    counts = meta["scene_sentence_counts"]

    # Map events to the 4 scenes cleanly
    groups = []
    pos = 0
    for idx, cnt in enumerate(counts):
        if idx == len(counts) - 1:
            g = events[pos:]
        else:
            take = max(1, cnt)
            remaining_scenes = len(counts) - idx - 1
            take = min(take, max(1, len(events) - pos - remaining_scenes))
            g = events[pos : pos + take]
            pos += take
        groups.append(g)

    voice_clips = []
    scenes_out = []
    cursor = 0.0

    for idx, (s, g) in enumerate(zip(scenes, groups)):
        # Strict non-overlapping bounds inside the inter-sentence silence window
        raw_t0 = max(0.0, g[0]["start"] if g else 0.0)
        raw_t1 = min(total_raw_sec, g[-1]["end"] if g else total_raw_sec)
        # Never bleed past next scene's start
        if idx + 1 < len(groups) and groups[idx + 1]:
            raw_t1 = min(raw_t1, groups[idx + 1][0]["start"])

        i0 = int(raw_t0 * SAMPLE_RATE)
        i1 = min(len(full_wav), int(raw_t1 * SAMPLE_RATE))
        clip = full_wav[i0:i1].copy()

        # Trim dead leading/trailing silence cleanly inside this clip (preserving relative cue offset)
        trim_lead = 0
        nz = np.where(np.abs(clip) > 0.004)[0]
        if len(nz) > 0:
            trim_lead = max(0, int(nz[0]) - int(0.025 * SAMPLE_RATE))
            trim_end = min(len(clip), int(nz[-1]) + int(0.055 * SAMPLE_RATE))
            clip = clip[trim_lead:trim_end]

        # Smooth 25ms raised-cosine edge fades so transitions are 100% click-free
        fade_n = min(len(clip) // 4, int(0.025 * SAMPLE_RATE))
        if fade_n > 1:
            t_f = np.linspace(0.0, np.pi, fade_n, dtype=np.float32)
            clip[:fade_n] *= 0.5 * (1.0 - np.cos(t_f))
            clip[-fade_n:] *= 0.5 * (1.0 + np.cos(t_f))

        lead_shift_sec = trim_lead / SAMPLE_RATE
        vo_dur = len(clip) / SAMPLE_RATE
        scene_dur = round(s["lead_in"] + vo_dur + s["tail_pad"], 3)
        start = round(cursor, 3)
        end = round(start + scene_dur, 3)
        vo_start = round(start + s["lead_in"], 3)
        vo_end = round(vo_start + vo_dur, 3)

        # Build millisecond-exact cues adjusted for trim_lead
        caption_sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", s["narration"].strip()) if x.strip()]
        if g and len(g) == len(caption_sents):
            cues = []
            for ev, ctext in zip(g, caption_sents):
                cues.append({
                    "start": round(vo_start + max(0.0, ev["start"] - raw_t0 - lead_shift_sec), 3),
                    "end": round(vo_start + min(vo_dur, max(0.1, ev["end"] - raw_t0 - lead_shift_sec)), 3),
                    "text": ctext,
                })
        else:
            cues = split_caption_cues(s["narration"], vo_start, vo_end)

        scenes_out.append({
            "index": idx,
            "id": s["id"],
            "title": s["title"],
            "chapter": s["chapter"],
            "start": start,
            "end": end,
            "duration": scene_dur,
            "vo_start": vo_start,
            "vo_end": vo_end,
            "vo_duration": round(vo_dur, 3),
            "narration": s["narration"],
            "cues": cues,
        })
        voice_clips.append((vo_start, clip))
        cursor = end

    total_duration = round(cursor, 3)
    total_samples = int(math.ceil(total_duration * SAMPLE_RATE))
    vo_track = np.zeros(total_samples, dtype=np.float32)
    duck_mask = np.zeros(total_samples, dtype=np.float32)

    for vo_start, clip in voice_clips:
        i0 = int(vo_start * SAMPLE_RATE)
        i1 = min(total_samples, i0 + len(clip))
        vo_track[i0:i1] += clip[: i1 - i0]
        d0 = max(0, i0 - int(0.16 * SAMPLE_RATE))
        d1 = min(total_samples, i1 + int(0.28 * SAMPLE_RATE))
        duck_mask[d0:d1] = 1.0

    b_d, a_d = butter(2, 1.6 / (SAMPLE_RATE / 2.0), btype="low")
    duck_env = np.clip(filtfilt(b_d, a_d, duck_mask), 0.0, 1.0)
    vo_track = (vo_track / (np.max(np.abs(vo_track)) + 1e-9)) * 0.85

    pm = PILLAR_MUSIC.get(pillar_key, PILLAR_MUSIC["connectivity"])
    music = synthesize_music_bed(total_duration, pm["chords"], pm["arp"])[:total_samples]
    music_gain = (0.28 * (1.0 - duck_env) + 0.095 * duck_env)[:, None]
    mix = np.clip(np.tanh((music * music_gain + vo_track[:, None]) * 1.04) / 1.04, -0.98, 0.98)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
        pcm16 = (mix * 32767.0).astype(np.int16)
        with wave.open(tmp.name, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SAMPLE_RATE)
            wf.writeframes(pcm16.tobytes())
        subprocess.run(
            [FFMPEG, "-y", "-i", tmp.name, "-c:a", "aac", "-b:a", bitrate, "-ar", str(SAMPLE_RATE), str(aac_out)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )

    return total_duration, scenes_out


async def generate_all_outcome_bundles(outcome_specs: dict, force: bool = False):
    sem = asyncio.Semaphore(3)
    done = 0
    total = len(outcome_specs)

    async def worker(oid: str, scenes: list):
        nonlocal done
        async with sem:
            status = await ensure_outcome_bundle(oid, scenes, force=force)
            done += 1
            print(f"  [Outcome TTS {done}/{total}] {oid} ({status})", flush=True)
            if status == "generated":
                await asyncio.sleep(0.3)

    await asyncio.gather(*(worker(oid, scenes) for oid, (_, scenes) in outcome_specs.items()))


async def generate_all_tts(jobs: list, force: bool = False):
    """Generate pillar TTS clips with polite pacing."""
    sem = asyncio.Semaphore(2)
    done = 0
    total = len(jobs)

    async def worker(out_mp3: Path, spoken: str):
        nonlocal done
        async with sem:
            created = await ensure_clip(out_mp3, spoken, force=force)
            done += 1
            if created:
                print(f"  [Pillar TTS {done}/{total}] {out_mp3.parent.name}/{out_mp3.name}", flush=True)
                await asyncio.sleep(0.35)

    await asyncio.gather(*(worker(p, txt) for p, txt in jobs))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rebuild-tts", action="store_true", help="Force regenerate edge-tts clips")
    parser.add_argument("--only-pillars", action="store_true")
    parser.add_argument("--only-outcomes", action="store_true")
    args = parser.parse_args()

    outcomes_raw = load_live_outcomes()
    print(f"Loaded {len(PILLARS)} pillars and {len(outcomes_raw)} outcomes", flush=True)

    pillar_jobs = []
    if not args.only_outcomes:
        for pid, cfg in PILLARS.items():
            for s in cfg["scenes"]:
                spoken = tts_pronounce(s.get("tts_narration", s["narration"]))
                pillar_jobs.append((CACHE_DIR / pid / f"{s['id']}.mp3", spoken))
        asyncio.run(generate_all_tts(pillar_jobs, force=args.rebuild_tts))

    outcome_specs = {}
    if not args.only_pillars:
        for o in outcomes_raw:
            outcome_specs[o["id"]] = (o, build_outcome_scenes_spec(o))
        print(f"Generating single-call SentenceBoundary narration for {len(outcome_specs)} outcomes ({VOICE} @ {RATE})...", flush=True)
        asyncio.run(generate_all_outcome_bundles(outcome_specs, force=args.rebuild_tts))

    existing_json = OUT_DIR / "timelines.json"
    existing = json.loads(existing_json.read_text()) if existing_json.exists() else {}
    pillars_out = existing.get("pillars", existing if "connectivity" in existing else {})
    outcomes_out = existing.get("outcomes", {})

    if not args.only_outcomes:
        pillars_out = {}
        for pid, cfg in PILLARS.items():
            aac_out = OUT_DIR / f"{pid}.m4a"
            total_dur, scenes_out = mix_and_encode(cfg["scenes"], CACHE_DIR / pid, aac_out, pid, bitrate="112k")
            print(f"  [Pillar] {pid}: {total_dur:.1f}s ({aac_out.stat().st_size // 1024} KB)", flush=True)
            pillars_out[pid] = {
                "id": cfg["id"],
                "label": cfg["label"],
                "title": cfg["title"],
                "subtitle": cfg["subtitle"],
                "accent": cfg["accent"],
                "accent2": cfg["accent2"],
                "outcomeCount": cfg["outcomeCount"],
                "audio": f"assets/solution-explainers/{pid}.m4a",
                "voice": VOICE,
                "rate": RATE,
                "total_duration": total_dur,
                "metrics": cfg["metrics"],
                "tiers": cfg["tiers"],
                "challenges": cfg["challenges"],
                "scenes": scenes_out,
            }

    if not args.only_pillars:
        outcomes_out = {}
        for idx, (oid, (o, scenes)) in enumerate(outcome_specs.items(), 1):
            aac_out = OUTCOMES_DIR / f"{oid}.m4a"
            pillar_key = o["pillar"] if o["pillar"] in PILLAR_MUSIC else "connectivity"
            pm = PILLAR_MUSIC[pillar_key]
            total_dur, scenes_out = mix_and_encode_outcome_from_bundle(scenes, CACHE_DIR / "outcomes" / oid, aac_out, pillar_key, bitrate="96k")
            print(f"  [Outcome {idx}/{len(outcome_specs)}] {oid}: {total_dur:.1f}s ({aac_out.stat().st_size // 1024} KB)", flush=True)
            outcomes_out[oid] = {
                "id": oid,
                "pillar": pillar_key,
                "label": pm["label"],
                "title": clean_quote(o["outcome"]),
                "subtitle": clean_quote(o["symptom"]),
                "accent": pm["accent"],
                "accent2": pm["accent2"],
                "audio": f"assets/solution-explainers/outcomes/{oid}.m4a",
                "voice": VOICE,
                "rate": RATE,
                "total_duration": total_dur,
                "scenes": scenes_out,
            }

    bundle = {"pillars": pillars_out, "outcomes": outcomes_out}
    payload = json.dumps(bundle, indent=2)
    existing_json.write_text(payload)
    (OUT_DIR / "timelines.js").write_text(
        f"window.__CPN_PILLAR_EXPLAINERS = {json.dumps(pillars_out)};\n"
        f"window.__CPN_OUTCOME_EXPLAINERS = {json.dumps(outcomes_out)};\n"
    )
    total_mb = sum(p.stat().st_size for p in OUT_DIR.rglob("*.m4a")) / (1024 * 1024)
    print(f"\nDone! {len(pillars_out)} pillars + {len(outcomes_out)} outcomes mastered ({total_mb:.1f} MB total audio).", flush=True)


if __name__ == "__main__":
    main()
