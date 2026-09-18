# Hub Diagrams on the Other Pages — Exact Colors & Spacing

Companion to `HUB-DIAGRAM-SPEC.md` (which covers the Operational Awareness page's radar). Every other page's centerpiece diagram turns out to be **the same reusable component** with different props: `viewBox="0 0 400 400"`, center `(200,200)`, a themed radial-gradient core, 3 pulsing "wave" rings + 3 slow-spinning dashed rings, traveling dot particles on each spoke, and 8–10 icon-badge nodes placed by percentage `left/top` (not SVG coordinates) so they lay out responsively. Only the **theme color**, **node count/labels/icons**, and minor radii shift page to page. Two pages (Executive Briefing, Alerts) use a genuinely different diagram — noted separately below.

## Shared component anatomy (400×400 viewBox, center 200,200)

```
3× wave ring     r=56–58   stroke <theme>, opacity 0.35, dasharray none
                 animation: 4.2s ease-out, staggered starts (0s / 1.4s / 2.8s), infinite
3× spin rings    r=110/150/190   stroke <theme>, opacity 0.12/0.10/0.08, dasharray "2 6"
                 animation: 28–50s linear, alternating normal/reverse, infinite
core glow        r pulses via url(#<page>-glow) radial gradient — see per-page table
                 animation: 3.6s ease-in-out "breath", infinite
inner ring       r=34–36, fill <theme> @ 0.16–0.18 opacity, stroke <theme> @ 0.7, stroke-width 1
spokes           <line> from (200,200) to each node position, stroke <node-color>, opacity 0.18
traveling dots   r=2.4 (outbound) + r=1.8 (return), <animateMotion> along each spoke,
                 durations spread 2.6s–4.4s so they drift out of sync
```

Node badge (HTML overlay, positioned `absolute`, `left/top` as %, `-translate-x-1/2 -translate-y-1/2`):

```css
width/height: 28–32px (h-7/w-7 or h-8/w-8 depending on page);
border-radius: 9999px;
background: rgba(<node-color-rgb>, 0.11);
border: 1px solid rgba(<node-color-rgb>, 0.333);   /* 0.8 instead, for the ONE "primary" node */
box-shadow: 0 0 16px rgba(<node-color-rgb>, 0.2);
```
Icon inside is a lucide-react SVG, stroked in the same node color. **The top-most node (12 o'clock) in every diagram is the "primary" one and gets `border-opacity: 0.8` instead of `0.333`** — that's the one visual tell marking it as the anchor role.

---

## Executive Agents — "Agent Command Core"

- **Theme:** sky blue. `cmd-glow` gradient: `0% #bae6fd op.9 → 40% #7dd3fc op.5 → 100% #0ea5e9 op.0`. Ring/spin strokes: `#7dd3fc`.
- **10 nodes**, every 36°, positions (percent, starting at top going clockwise):
  `(50,8) (74.687,16.021) (89.944,37.021) (89.944,62.979) (74.687,83.979) (50,92) (25.313,83.979) (10.056,62.979) (10.056,37.021) (25.313,16.021)`
- **Node colors** in order: `#c4b5fd` (Executive, primary — border 0.8), `#fbbf24` (amber), `#a78bfa` (violet), `#38bdf8` (light blue), `#34d399` (emerald), `#f472b6` (pink), `#7dd3fc` (sky), `#22d3ee` (cyan), `#a78bfa` (violet, repeats), `#34d399` (emerald, repeats).
- Node badge size: `h-8 w-8` (32px).

## Projects / "Operations Core" (Engine Room)

- **Theme:** sky blue. `ops-glow` gradient: identical stops to `cmd-glow` (`#bae6fd`/`#7dd3fc`/`#0ea5e9`).
- **8 nodes**, every 45°: `(50,8) (79.699,20.302) (92,50) (79.699,79.699) (50,92) (20.302,79.699) (8,50) (20.302,20.302)`.
- **Node colors** in order: `#f97316` (orange — Operations, primary, border 0.8), `#fbbf24` (amber), `#7dd3fc` (sky), `#34d399` (emerald), `#c4b5fd` (violet-light), `#22d3ee` (cyan), `#a78bfa` (violet), `#f472b6` (pink).
- Node badge size: `h-7 w-7` (28px) — one size step smaller than Executive Agents/Intelligence Hub.

## Reports / "Growth Core"

- **Theme:** green. `grw-glow` gradient: `0% #dcfce7 op.9 → 40% #86efac op.55 → 100% #22c55e op.0` — the only page whose glow isn't blue-based.
- Same 8-node ring layout/percentages as Projects.
- **Node colors** in order: `#7dd3fc` (sky — Growth, primary, border 0.8), `#34d399` (emerald), `#a5f3fc` (cyan-100), `#86efac` (green-300), `#a78bfa` (violet), `#c4b5fd` (violet-light), `#fbbf24` (amber), `#bef264` (lime-300).
- Node badge size: `h-7 w-7` (28px).

## Intelligence Hub — "Intelligence Core"

- **Theme:** violet. `core-glow` gradient: `0% #c4b5fd op.9 → 40% #a78bfa op.5 → 100% #7c3aed op.0`. There's also a `core-line` linear gradient (`#a78bfa` op.0 → `#c4b5fd` op.7 → `#a78bfa` op.0`) used on one accent line, not seen on the other pages.
- Only **5 nodes** (this diagram is sparser than the others), at `(50,10) (88.042,37.639) (73.511,82.361) (26.489,82.361) (11.958,37.639)`:
  1. **Signals** — `#7dd3fc` (sky), radar icon — primary, border 0.8
  2. **Context** — `#a78bfa` (violet), compass icon
  3. **History** — `#fbbf24` (amber), clock icon
  4. **Goals** — `#34d399` (emerald), target icon
  5. **Observations** — `#f472b6` (pink), message icon
- Node badge size: `h-8 w-8` (32px).

## Executive Briefing — "Executive Core" (different diagram, org-chart style)

This one is NOT the same component — smaller `viewBox="0 0 480 480"`, center `(240,240)`, and only 5 spokes with double-ring node badges instead of icon badges.

- **3 static dashed rings** (no animation, no wave pulses): r=130/165/200, all stroke `#f59e0b` (amber-500), opacity 0.16/0.12/0.08, dasharray `3 6`.
- **Core**: two concentric circles, no separate glow-ring layer:
  - Outer: r=62, `fill: url(#exec-core)` — gradient `0% #fcd34d op.95 → 50% #d97706 op.55 → 100% #3b1d05 op.0` (amber/gold, matches this page's whole amber theme, unlike every other page's blue-ish glow).
  - Inner: r=44, `fill: rgba(20,14,4,0.85)`, `stroke: rgba(252,211,77,0.55)` — a dark plate with gold outline.
  - Text: "MATTAR" at `font-size:14, weight:600, fill:#fde68a, letter-spacing:0.2em`; "EXECUTIVE CORE" beneath at `font-size:7, fill:rgba(252,211,77,0.65), letter-spacing:0.3em`.
- **5 nodes**, each a double circle (outer r=22 dark plate + inner r=22 tinted fill at 10% opacity) rather than an HTML badge — this diagram is pure SVG, no HTML overlay:
  - **CGO / Growth** — top (240,75) — `#86efac` (green-300)
  - **CFO / Finance** — right (396.9,189.0) — `#34d399` (emerald-400)
  - **COO / Operations** — bottom-right (337.0,373.5) — `#fbbf24` (amber-400)
  - **CEO / Strategic** — bottom-left (143.0,373.5) — `#a78bfa` (violet-400)
  - **CX / Customer** — left (83.1,189.0) — `#7dd3fc` (sky-300)
  - Each node: outer plate `fill: rgba(6,12,22,0.9)` + `stroke: <node-color>` @ opacity 0.7; inner tint `fill: <node-color>` @ opacity 0.10. Spoke line from center to node, `stroke: <node-color>`, opacity 0.35.
  - Node label pattern: role code (e.g. "CGO") at `font-size:9, weight:700, letter-spacing:0.12em`, department name (e.g. "Growth") below it at `font-size:8, fill:rgba(255,255,255,0.55), letter-spacing:0.18em, uppercase`.

## Alerts — "Signal Origin Map" (different diagram again, plain radar)

Simplest of the bunch — `viewBox="0 0 100 100"`, center `(50,50)`, percentage-scale coordinates baked directly into the SVG rather than a 400/600-unit system.

- **3 static rings**: r=16/28/38, `stroke: rgba(125,211,252,0.18)`, `stroke-width: 0.2` — no animation at all on this one.
- **~11 faint spokes** radiating to r≈38–40 at roughly 30° apart, `stroke: rgba(125,211,252,0.06)`, `stroke-width: 0.15` — barely visible, just texture.
- **Center**: HTML overlay (not SVG), centered text — `"Health"` label at `text-[8px] uppercase tracking-[0.25em] text-sky-200/80`, big number below at `text-[15px] font-medium text-white` (the live health score, 0–100).
- **Nodes**: plain HTML dots, not icon badges — `h-2 w-2` (8px) circles, uniform `background: rgba(255,255,255,0.4)` for every node regardless of category, with a small label underneath: `text-[7.5px] uppercase tracking-[0.18em] text-white/45`.
- Nodes seen: Finance (top, 50%/12%), Sales, Operations, Communication, Leadership, Human Context, and more around the ring (matches the Signal Stream's category-filter list) — positions follow the same even-angle-around-circle logic as the other diagrams, just rendered plainer.

## Cross-page palette cheat sheet

| Page | Theme / primary hue | Glow gradient stops |
|---|---|---|
| Operational Awareness | Orange (state-variable) | `#fb923c` fading through blue/orange mix |
| Executive Briefing | **Amber/gold** (unique) | `#fcd34d → #d97706 → #3b1d05` |
| Intelligence Hub | Violet | `#c4b5fd → #a78bfa → #7c3aed` |
| Executive Agents | Sky blue | `#bae6fd → #7dd3fc → #0ea5e9` |
| Projects | Sky blue (same as Agents) | `#bae6fd → #7dd3fc → #0ea5e9` |
| Reports | **Green** (unique) | `#dcfce7 → #86efac → #22c55e` |
| Alerts | Sky blue (flat, no glow gradient) | n/a — plain rings only |

Node accent colors are drawn from one consistent small palette reused across every page in different combinations: `#7dd3fc` sky-300, `#a78bfa` violet-400, `#c4b5fd` violet-300, `#fbbf24` amber-400, `#34d399` emerald-400, `#f472b6` pink-400, `#22d3ee` cyan-400, `#38bdf8` sky-400, `#86efac` green-300, `#bef264` lime-300, `#f97316` orange-500. Build these as a shared design-token array and assign per node — that's clearly how the original was built (the numbers repeat across pages in slightly different orders).
