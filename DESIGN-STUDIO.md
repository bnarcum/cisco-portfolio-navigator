# Design Studio

Netformx-style presales topology, room floor-plan, and 3D walkthrough workspace inside Cisco Portfolio Navigator.

## Capabilities

- **Intent brief composer** — Describe a customer scenario in plain language to select validated network & room templates automatically.
- **SVG device silhouettes & port-based linking** — Switches, routers, firewalls, APs, codecs, displays, and Cisco Spaces sensors with automatic media/PID suggestions.
- **Cisco Validated network templates** — Campus, Unified Branch, SD-Access, SD-WAN, ACI, AI/ML DC fabric, healthcare, retail, zero trust, and more, linking to public CVD documentation.
- **Hybrid-work room floor plans** — Huddle, small/medium collaboration, dual-display, conference, boardroom, training, Teams/Zoom, and divisible spaces.
- **3D Walk mode** — First-person Three.js room walkthrough with interactive device inspection, wayfinding, Cable Quest, and Cisco Spaces occupancy/outcome overlays.
- **Validation, design score (0–100), & suggestions** — One-click fixes (add core, wire APs, PoE budget checks, Meraki MT sensor gateway checks, auto-wire).
- **Presentation mode & snapshots** — `P` hides chrome for customer sessions; named checkpoints preserve design iterations.
- **Export Pack** — CCW prep CSV, cable schedule, Markdown solution narrative, JSON, and SVG.

## Surfaces

| Tab | Purpose |
|-----|---------|
| **Intent** | Natural-language brief → recommended templates + room mix |
| **Network** | Logical topology with layer bands, port-to-port links, and PoE tracking |
| **Room** | Collaboration floor plans with zone labels + **3D Walk** launch |

## Shortcuts

| Key | Action |
|-----|--------|
| `L` | Link mode (port-to-port) |
| `F` | Fit view |
| `P` | Presentation mode |
| `/` | Focus stencil search |
| `⌘Z` / `⌘⇧Z` | Undo / redo |
| `⌘D` | Duplicate |
| `Del` | Delete selection |
| `Esc` | Close / dismiss gallery |

## Files

| File | Role |
|------|------|
| `design-studio.js` / `design-studio.css` | Core UI shell, canvas, toolbar, and exports |
| `design-studio-stencils.js` | Device definitions, SVG shapes, port anchors |
| `design-studio-templates.js` | Cisco Validated network & room template library |
| `design-studio-rules.js` | Design score, validation, suggestions, PoE & Spaces checks |
| `design-studio-intent.js` | Natural-language brief parser & rationale builder |
| `design-studio-walk*.js` | 3D Walk renderer, procedural models, layout, audio, and quests |
| `design-studio-explore.js` / `design-studio-expert.js` / `design-studio-premium.js` | Catalog explorer, expert panels, and polish |

## CCW Note

Exports are **CCW prep** drafts — verify PIDs, licensing, and quantities before quoting or import.
