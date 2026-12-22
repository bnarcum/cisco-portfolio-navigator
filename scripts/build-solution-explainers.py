#!/usr/bin/env python3
"""
Generate 4 flagship narrated Pillar Explainers for the Solutions tab:
  - connectivity
  - workplaces
  - ai-dc
  - resilience

Uses edge-tts (en-US-AndrewMultilingualNeural, +2% rate) mixed at 48 kHz stereo
over subtle pillar-tuned ducked ambient music beds, encoded to compact 128k AAC
M4A files in assets/solution-explainers/ alongside timelines.js (works on file://
and GitHub Pages with zero CORS issues).
"""
import argparse
import asyncio
import json
import math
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
CACHE_DIR = ROOT / "mockups" / "solution-explainers-cache"
OUT_DIR.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+2%"
SAMPLE_RATE = 48000

PILLARS = {
    "connectivity": {
        "id": "connectivity",
        "label": "Connectivity",
        "title": "Intelligent Connectivity",
        "subtitle": "Branch, Campus & Agentic Traffic Scale",
        "accent": "#02C8FF",
        "accent2": "#0A60FF",
        "outcomeCount": 4,
        "chords": [
            [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
            [110.00, 164.81, 220.00, 246.94, 329.63],  # Am9
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
            [98.00,  146.83, 196.00, 220.00, 293.66],  # G6/9
        ],
        "arp": [523.25, 659.25, 783.99, 987.77, 880.00, 783.99, 659.25, 587.33],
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
                "lead_in": 0.85,
                "tail_pad": 0.70,
                "narration": (
                    "Every cloud app, branch site, hybrid employee, and autonomous AI agent depends on one thing: "
                    "a network that steers traffic intelligently and proves experience end to end."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Where Legacy Networks Break",
                "chapter": "THE FRICTION",
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "When SaaS or voice lags, teams lose hours blaming the network without shared evidence. "
                    "Manual CLI changes bottleneck campus ops, while legacy VPN tunnels hairpin traffic and grant overly broad access."
                ),
                "tts_narration": (
                    "When Sass or voice lags, teams lose hours blaming the network without shared evidence. "
                    "Manual C-L-I changes bottleneck campus ops, while legacy VPN tunnels hairpin traffic and grant overly broad access."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco Connectivity Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.50,
                "tail_pad": 0.75,
                "narration": (
                    "Cisco unites four layers into one architecture: SD-WAN, Meraki MX, and Silicon One route around brownouts at scale; "
                    "Catalyst Center standardizes campus operations; Secure Access enforces zero-trust access; "
                    "and ThousandEyes pinpoints failing hops across any ISP or cloud."
                ),
                "tts_narration": (
                    "Cisco unites four layers into one architecture: S-D-WAN, Meraki M-X, and Silicon One route around brownouts at scale; "
                    "Catalyst Center standardizes campus operations; Secure Access enforces zero-trust access; "
                    "and ThousandEyes pinpoints failing hops across any I-S-P or cloud."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "The shift is immediate: move from hours of finger-pointing to minutes of per-hop clarity, "
                    "replace manual CLI drift with intent-based automation, and secure hybrid users with least-privilege ZTNA."
                ),
                "tts_narration": (
                    "The shift is immediate: move from hours of finger-pointing to minutes of per-hop clarity, "
                    "replace manual C-L-I drift with intent-based automation, and secure hybrid users with least-privilege Z-T-N-A."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore Connectivity Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.45,
                "tail_pad": 1.80,
                "narration": (
                    "Explore all four Connectivity outcomes in Solutions to inspect product families on the live graph, "
                    "run an interactive simulation, or launch a hands-on dCloud lab."
                ),
                "tts_narration": (
                    "Explore all four Connectivity outcomes in Solutions to inspect product families on the live graph, "
                    "run an interactive simulation, or launch a hands-on d-Cloud lab."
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
        "chords": [
            [146.83, 220.00, 277.18, 329.63, 369.99],  # Dmaj9
            [123.47, 185.00, 246.94, 293.66, 369.99],  # Bm9
            [98.00,  146.83, 196.00, 246.94, 293.66],  # Gmaj7
            [110.00, 164.81, 220.00, 277.18, 329.63],  # A6/9
        ],
        "arp": [587.33, 739.99, 880.00, 1108.73, 987.77, 880.00, 739.99, 659.25],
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
                "lead_in": 0.85,
                "tail_pad": 0.70,
                "narration": (
                    "Great hybrid work feels invisible. Employees walk into any office or log in from home, "
                    "and wireless, meeting rooms, calling, and customer interactions simply work."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Where Workplace Friction Hits",
                "chapter": "THE FRICTION",
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "Instead, IT fields endless Wi-Fi complaints with no root cause, remote participants feel sidelined in rooms, "
                    "aging PBX hardware hits end of life, and contact centers struggle to connect digital and voice channels."
                ),
                "tts_narration": (
                    "Instead, I-T fields endless Wi-Fi complaints with no root cause, remote participants feel sidelined in rooms, "
                    "aging P-B-X hardware hits end of life, and contact centers struggle to connect digital and voice channels."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco Workplace Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.50,
                "tail_pad": 0.75,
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
                "lead_in": 0.50,
                "tail_pad": 0.70,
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
                "lead_in": 0.45,
                "tail_pad": 1.80,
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
        "chords": [
            [110.00, 164.81, 220.00, 261.63, 329.63],  # Am9
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
            [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
            [98.00,  146.83, 196.00, 246.94, 293.66],  # Gmaj7
        ],
        "arp": [440.00, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88],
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
                "lead_in": 0.85,
                "tail_pad": 0.70,
                "narration": (
                    "AI changes everything inside the data center. "
                    "When clusters scale to thousands of GPUs, fabric latency, compute lifecycle, and power economics decide who ships first."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Data Center Bottlenecks Under Pressure",
                "chapter": "THE FRICTION",
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "Network congestion silently starves high-value GPUs, sprawling tools slow routine lifecycle updates, "
                    "HyperFlex estates face a clear modernization deadline, and teams often discover real power and token costs too late."
                ),
            },
            {
                "id": "03_architecture",
                "title": "The Cisco AI & Data Center Stack",
                "chapter": "ARCHITECTURE",
                "lead_in": 0.50,
                "tail_pad": 0.75,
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
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "Organizations gain policy-driven fabric automation, pinpoint congestion telemetry to keep GPUs saturated, "
                    "and clear visibility into power, fabric, and token economics before workloads ever hit production."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore AI & Data Center Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.45,
                "tail_pad": 1.80,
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
        "chords": [
            [116.54, 174.61, 220.00, 261.63, 349.23],  # Bbmaj9
            [98.00,  146.83, 196.00, 233.08, 293.66],  # Gm9
            [130.81, 196.00, 233.08, 293.66, 329.63],  # C9sus
            [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
        ],
        "arp": [466.16, 587.33, 698.46, 880.00, 783.99, 698.46, 587.33, 523.25],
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
                "lead_in": 0.85,
                "tail_pad": 0.70,
                "narration": (
                    "Resilience is no longer just blocking at the perimeter. "
                    "Modern enterprises need security and observability working as one system across users, workloads, OT, and AI agents."
                ),
                "tts_narration": (
                    "Resilience is no longer just blocking at the perimeter. "
                    "Modern enterprises need security and observability working as one system across users, workloads, O-T, and AI agents."
                ),
            },
            {
                "id": "02_challenge",
                "title": "Why Siloed Tools Fall Behind",
                "chapter": "THE FRICTION",
                "lead_in": 0.50,
                "tail_pad": 0.70,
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
                "lead_in": 0.50,
                "tail_pad": 0.75,
                "narration": (
                    "Cisco ISE, Secure Firewall, and Hypershield shrink blast radius with adaptive segmentation. "
                    "Duo, AI Defense, and Identity Intelligence protect human and agent identities. "
                    "And Cisco XDR, Splunk, ThousandEyes, Cloud Control, and Cisco IQ unify detection, evidence, and post-quantum readiness."
                ),
                "tts_narration": (
                    "Cisco Ice, Secure Firewall, and Hypershield shrink blast radius with adaptive segmentation. "
                    "Duo, AI Defense, and Identity Intelligence protect human and agent identities. "
                    "And Cisco X-D-R, Splunk, ThousandEyes, Cloud Control, and Cisco I-Q unify detection, evidence, and post-quantum readiness."
                ),
            },
            {
                "id": "04_impact",
                "title": "Before vs. After Impact",
                "chapter": "OUTCOMES",
                "lead_in": 0.50,
                "tail_pad": 0.70,
                "narration": (
                    "Security and operations teams replace manual guesswork with shared cross-domain proof, "
                    "validate attacks in minutes with agentic SOC workflows, and gain continuous visibility from asset lifecycle to cryptographic agility."
                ),
            },
            {
                "id": "05_cta",
                "title": "Explore 17 Resilience Outcomes",
                "chapter": "ACTIVATE",
                "lead_in": 0.45,
                "tail_pad": 1.80,
                "narration": (
                    "Explore all seventeen Resilience and Operations outcomes — "
                    "including live threat simulations and our dedicated three-minute Post-Quantum Cryptography explainer."
                ),
            },
        ],
    },
}


async def generate_tts_for_pillar(pillar_id: str, scenes: list, force: bool = False):
    p_cache = CACHE_DIR / pillar_id
    p_cache.mkdir(parents=True, exist_ok=True)
    for s in scenes:
        out_mp3 = p_cache / f"{s['id']}.mp3"
        if not force and out_mp3.exists() and out_mp3.stat().st_size > 6_000:
            continue
        spoken = s.get("tts_narration", s["narration"])
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(spoken, VOICE, rate=RATE)
                await comm.save(str(out_mp3))
                print(f"  [TTS] {pillar_id}/{out_mp3.name}")
                break
            except Exception as err:
                if attempt == 3:
                    raise
                print(f"  [Retry {attempt + 1}] {pillar_id}/{out_mp3.name}: {err}")
                await asyncio.sleep(2.0 * (attempt + 1))
        await asyncio.sleep(0.35)


def decode_to_mono_float(mp3_path: Path) -> np.ndarray:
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
    arr = np.frombuffer(res.stdout, dtype=np.float32).copy()
    nz = np.where(np.abs(arr) > 0.004)[0]
    if len(nz) > 0:
        start = max(0, nz[0] - int(0.03 * SAMPLE_RATE))
        end = min(len(arr), nz[-1] + int(0.07 * SAMPLE_RATE))
        arr = arr[start:end]
    return arr


def synthesize_music_bed(total_seconds: float, chords: list, arp_notes: list) -> np.ndarray:
    n = int(math.ceil(total_seconds * SAMPLE_RATE))
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    chord_dur = 5.5
    xfade = 1.3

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

    step = 1.15
    for k in range(int(total_seconds / step)):
        ts = k * step + 0.25
        i0 = int(ts * SAMPLE_RATE)
        i1 = min(n, i0 + int(1.4 * SAMPLE_RATE))
        if i0 >= i1:
            continue
        tn = np.arange(i1 - i0) / SAMPLE_RATE
        f = arp_notes[k % len(arp_notes)]
        env_n = np.exp(-tn * 3.4) * np.minimum(1.0, tn / 0.015)
        tone = 0.030 * env_n * (np.sin(2 * np.pi * f * tn) + 0.18 * np.sin(4 * np.pi * f * tn))
        pan = 0.36 if (k % 2 == 0) else 0.64
        left[i0:i1] += tone * (1.0 - pan) * 1.4
        right[i0:i1] += tone * pan * 1.4

    b_lp, a_lp = butter(3, 1800.0 / (SAMPLE_RATE / 2.0), btype="low")
    left = filtfilt(b_lp, a_lp, left)
    right = filtfilt(b_lp, a_lp, right)

    fi_n = min(n, int(1.0 * SAMPLE_RATE))
    fo_n = min(n, int(2.2 * SAMPLE_RATE))
    left[:fi_n] *= np.linspace(0.0, 1.0, fi_n) ** 1.5
    right[:fi_n] *= np.linspace(0.0, 1.0, fi_n) ** 1.5
    left[-fo_n:] *= np.linspace(1.0, 0.0, fo_n) ** 1.8
    right[-fo_n:] *= np.linspace(1.0, 0.0, fo_n) ** 1.8

    stereo = np.stack([left, right], axis=1)
    peak = np.max(np.abs(stereo)) + 1e-9
    return ((stereo / peak) * 0.44).astype(np.float32)


def build_pillar(pillar_id: str, cfg: dict, force: bool = False) -> dict:
    print(f"\nBuilding pillar explainer: {pillar_id}")
    asyncio.run(generate_tts_for_pillar(pillar_id, cfg["scenes"], force=force))

    p_cache = CACHE_DIR / pillar_id
    voice_clips = []
    scenes_out = []
    cursor = 0.0

    for idx, s in enumerate(cfg["scenes"]):
        wav = decode_to_mono_float(p_cache / f"{s['id']}.mp3")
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
        d0 = max(0, i0 - int(0.18 * SAMPLE_RATE))
        d1 = min(total_samples, i1 + int(0.30 * SAMPLE_RATE))
        duck_mask[d0:d1] = 1.0

    b_d, a_d = butter(2, 1.5 / (SAMPLE_RATE / 2.0), btype="low")
    duck_env = np.clip(filtfilt(b_d, a_d, duck_mask), 0.0, 1.0)

    vo_peak = np.max(np.abs(vo_track)) + 1e-9
    vo_track = (vo_track / vo_peak) * 0.84

    music = synthesize_music_bed(total_duration, cfg["chords"], cfg["arp"])[:total_samples]
    music_gain = (0.30 * (1.0 - duck_env) + 0.105 * duck_env)[:, None]
    mix = np.clip(np.tanh((music * music_gain + vo_track[:, None]) * 1.04) / 1.04, -0.98, 0.98)

    aac_out = OUT_DIR / f"{pillar_id}.m4a"
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
        pcm16 = (mix * 32767.0).astype(np.int16)
        with wave.open(tmp.name, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SAMPLE_RATE)
            wf.writeframes(pcm16.tobytes())
        subprocess.run(
            [FFMPEG, "-y", "-i", tmp.name, "-c:a", "aac", "-b:a", "128k", "-ar", str(SAMPLE_RATE), str(aac_out)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )

    size_kb = aac_out.stat().st_size // 1024
    print(f"  -> {aac_out.name}: {total_duration:.1f}s ({size_kb} KB)")

    return {
        "id": cfg["id"],
        "label": cfg["label"],
        "title": cfg["title"],
        "subtitle": cfg["subtitle"],
        "accent": cfg["accent"],
        "accent2": cfg["accent2"],
        "outcomeCount": cfg["outcomeCount"],
        "audio": f"assets/solution-explainers/{pillar_id}.m4a",
        "voice": VOICE,
        "rate": RATE,
        "total_duration": total_duration,
        "metrics": cfg["metrics"],
        "tiers": cfg["tiers"],
        "challenges": cfg["challenges"],
        "scenes": scenes_out,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rebuild-tts", action="store_true", help="Force regenerate edge-tts clips")
    parser.add_argument("--pillar", choices=list(PILLARS.keys()), help="Build only one pillar")
    args = parser.parse_args()

    keys = [args.pillar] if args.pillar else list(PILLARS.keys())
    all_data = {}
    existing_json = OUT_DIR / "timelines.json"
    if args.pillar and existing_json.exists():
        all_data = json.loads(existing_json.read_text())

    for pid in keys:
        all_data[pid] = build_pillar(pid, PILLARS[pid], force=args.rebuild_tts)

    payload = json.dumps(all_data, indent=2)
    existing_json.write_text(payload)
    (OUT_DIR / "timelines.js").write_text(f"window.__CPN_PILLAR_EXPLAINERS = {payload};\n")
    print(f"\nWrote {OUT_DIR / 'timelines.js'} ({len(all_data)} pillars)")


if __name__ == "__main__":
    main()
