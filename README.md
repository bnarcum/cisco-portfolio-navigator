# Cisco Portfolio Navigator

<p align="center">
  <img src="docs/hero.png" alt="Cisco Portfolio Navigator — interactive 5-domain Cisco portfolio atlas" width="100%">
</p>

An interactive, client-side web application for exploring the Cisco product portfolio, mapping business outcomes, planning customer accounts, and designing validated network & room architectures — built with vanilla JavaScript, D3.js, and Three.js with no build step required.

**Live:** [bnarcum.github.io/cisco-portfolio-navigator](https://bnarcum.github.io/cisco-portfolio-navigator/) · **Kiosk Mode:** [kiosk.html](https://bnarcum.github.io/cisco-portfolio-navigator/kiosk.html) · **Preview:** [cisco-portfolio-navigator-preview](https://bnarcum.github.io/cisco-portfolio-navigator-preview/)

---

## Highlights

- **Interactive Portfolio Atlas** — Switch between **Overview** (One Cisco pillars), **Families**, **Everything** (5-domain Solar System Atlas), and **3D Map** views with live filtering, search (`⌘K`), and product composition drill-downs.
- **3D Worlds Studio** — Interactive WebGL experiences including the **Mission Globe** (4D scenario playback across global hubs), **Hex Digital Twin**, and **Cutaway 3D Walk** with guided 4-step story cards.
- **Design Studio & 3D Walk** — Netformx-style presales workspace with SVG stencils, port-to-port linking, Cisco Validated network & room templates, PoE tracking, design scoring, 3D room walkthroughs, and CCW prep exports. See [DESIGN-STUDIO.md](DESIGN-STUDIO.md).
- **Post-Quantum Cryptography (PQC) Guide** — Animated 5-step interactive guide covering Shor's algorithm, Harvest Now / Decrypt Later, NIST ML-KEM & ML-DSA standards, and Cisco's public PQC roadmap.
- **Beginner Learn Mode** — Plain-English product cards, interactive IT glossary, 5-step office network mental model, and Day-1 traffic simulator.
- **Account Planner & Guided Plan** — Build customer stacks, flag EOS/EOL refresh paths, map **Problems → Outcomes** by persona (NetOps / CIO / CISO), launch dCloud & Cisco U learning recommendations, and export to Markdown, CSV, JSON, PDF, or PowerPoint.
- **AI Canvas (Cloud Control Demo)** — Generative-UI AgenticOps briefing reconstruction (`cloud-control-briefing.html`) composed from the active account plan (illustrative demo data, not live telemetry).
- **Refresh & Acquisitions Timelines** — Interactive lifecycle and Cisco acquisition history views.
- **Bring-Your-Own-Key (BYOK) AI Assistant** — Optional browser-side LLM integration (OpenRouter, OpenAI, Anthropic, Groq, or local Ollama/LM Studio) for stack recommendations and customer narratives.
- **Kiosk Mode** — Touch-friendly attract screen (`kiosk.html`) with idle reset for Cisco Desk Pro / Board Pro displays.

---

## Feature Previews

<table>
  <tr>
    <td width="50%">
      <strong>3D Worlds Studio — Mission Globe</strong><br/>
      <img src="docs/worlds-3d.png" alt="3D Worlds Studio — Mission Globe" width="100%"/>
    </td>
    <td width="50%">
      <strong>Design Studio — Cisco Validated Topology</strong><br/>
      <img src="docs/design-studio.png" alt="Design Studio — Network Topology" width="100%"/>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <strong>Post-Quantum Cryptography Interactive Guide</strong><br/>
      <img src="docs/pqc-studio.png" alt="Post-Quantum Cryptography interactive guide" width="100%"/>
    </td>
  </tr>
</table>

---

## Local Development

No bundler or build step is required — serve the repository root over HTTP:

```bash
git clone https://github.com/bnarcum/cisco-portfolio-navigator.git
cd cisco-portfolio-navigator
python3 -m http.server 8765
# Open http://localhost:8765/
```

### Tests & Scripts

```bash
npm install
npm test                         # Run full Playwright & link validation suite
node scripts/capture-readme-screenshots.mjs  # Regenerate docs/ screenshots locally
```

See [DEVELOPING.md](DEVELOPING.md) for the `dev` → `main` branch workflow, preview sandbox, and GitHub Pages deploy verification.

---

## Privacy, Security & Public Information

- **Static & client-side only** — No backend server or telemetry collection. Account plans and optional BYOK AI API keys are stored exclusively in your browser's `localStorage`.
- **Public documentation only** — Product metadata, PQC roadmap targets, lifecycle notes, and architecture references are curated strictly from publicly available Cisco, NIST, and NSA sources. Demo metrics (AI Canvas, 3D Worlds) are labeled illustrative.
- **Supply-chain hardening** — Third-party runtime dependencies (`Three.js`, `3d-force-graph`) are vendored locally under `vendor/`; external CDN scripts (`d3`, lazy-loaded `pptxgenjs`) use Subresource Integrity (`sha384`).

---

## License

Released under the [MIT License](LICENSE).

Cisco, Cisco product names, logos, and trademarks are the property of Cisco Systems, Inc. and/or its affiliates. This is an independent educational and presales reference project and is not affiliated with or endorsed by Cisco.
