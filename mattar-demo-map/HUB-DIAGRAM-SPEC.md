# Hub Diagram — Exact Colors & Spacing

Pulled straight from the live DOM/SVG of the "Operational Awareness" radar (page 1's central diagram — the one with Finance/Operations/Communication/etc. around a glowing core). This is a single inline SVG, `viewBox="0 0 600 600"`, layered absolutely under the interactive card panels, with one small HTML overlay for the center label.

**Real rendered size at time of capture:** 792×792px square (scales with its container — build it as a responsive `viewBox` and let width/height be 100%, don't hardcode 792).

**Center point:** `(300, 300)` in viewBox units — everything below is relative to that.

## 1. Static background rings (5 concentric circles)

All same stroke color `#60a5fa` (Tailwind `blue-400`), `fill: none`, `stroke-width: 1`. Opacity increases as radius shrinks (inner rings slightly more visible):

| Radius | stroke-opacity |
|---|---|
| 280 | 0.26 |
| 240 | 0.285 |
| 200 | 0.31 |
| 160 | 0.335 |
| 120 | 0.36 |

## 2. Animated "orbit" rings (3 dashed circles, always spinning/pulsing)

| Radius | stroke | stroke-width | dasharray | notes |
|---|---|---|---|---|
| 270 | `url(#liveRing)` gradient (see below) | 1.5 | `2 9` | the "active" ring — color reflects system state |
| 220 | `#60a5fa` @ opacity 0.6 | 1 | `1 16` | |
| 180 | `#60a5fa` @ opacity 0.7 | 0.8 | `4 24` | |

**`liveRing` gradient** (linear, 0%→100% diagonal):
```
0%:  #fb923c  opacity 0.05
50%: #fb923c  opacity 0.75
100%: #fb923c opacity 0.05
```
`#fb923c` is Tailwind `orange-400`. **This color is state-dependent** — orange = "escalation forming" state observed during this capture. Earlier captures in a healthy state showed green tones instead, so treat this as a variable, not a hardcoded value (swap the gradient's base hue per system status: green/blue/orange/red).

## 3. Outer tick-mark ring

Many short radial line segments just outside the rings, from **r≈290 to r≈304** (i.e. each tick is 14 units long, sitting right at the edge of the 280-radius ring). Stroke `#60a5fa`, stroke-width 1, opacity mostly **0.18**, with the first tick (at 0°/3-o'clock) emphasized at **opacity 0.5**. Read as evenly-spaced minute-marks around the full 360°.

## 4. Center glow core (4 stacked circles, all animating, all centered at 300,300)

Outside-in:

1. **r pulses 83 ↔ 94** over `3.2s`, `fill: url(#liveCore)` — radial gradient: `0% #fb923c op.95 → 45% #fb923c op.25 → 100% #fb923c op.0` (state color again — orange here, swap per status).
2. **r = 50 (static)**, `fill: #60a5fa`, `fill-opacity` pulses **0.16 ↔ 0.42** over `3.4s`.
3. **r pulses 24 ↔ 27** over `2.2s`, `fill: #fb923c`, `fill-opacity: 0.85` (static opacity, only radius animates).
4. Scattered tiny **twinkle particles**: r≈1.3, `fill: #bae6fd` (Tailwind `sky-200`), `opacity` pulses 0.15 ↔ 0.9, randomized positions near the core, staggered start times.

## 5. Center label (HTML overlay, not SVG)

A pill sits centered on top of the glow, `position: absolute; inset:0` flex-centered container, `transform: scale(1)` (this scales down slightly on hover/interaction elsewhere in the app — build it as a transform-origin: center transition target).

```css
/* pill container */
margin-top: 16px;        /* mt-4 */
padding: 6px 16px;       /* py-1.5 px-4 */
border-radius: 9999px;   /* rounded-full */
display: flex; flex-direction: column; align-items: center;
background: rgba(6, 12, 22, 0.55);
backdrop-filter: blur(10px) saturate(140%);
border: 1px solid rgba(186, 230, 253, 0.18);   /* sky-200 @ 18% */
box-shadow: 0px 6px 22px -10px rgba(0, 0, 0, 0.75);
```

```css
/* line 1: "Mattar™" */
font-size: 11px;
text-transform: uppercase;
letter-spacing: 0.4em;
color: #bae6fd;           /* text-sky-200 */
font-weight: 500;
text-shadow: 0px 1px 4px rgba(0, 0, 0, 0.9);
```

```css
/* line 2: "Executive operating system" */
margin-top: 4px;          /* mt-1 */
font-size: 10px;
text-transform: uppercase;
letter-spacing: 0.3em;
color: rgba(255, 255, 255, 0.85);
text-shadow: 0px 1px 4px rgba(0, 0, 0, 0.9);
```

## 6. The 11 domain nodes

Evenly distributed every **360°/11 ≈ 32.73°**, starting straight up (12 o'clock) and going clockwise:

**Finance → Operations → Communication → Growth → Energy → Focus → Health → Relationships → Recovery → Calendar → Strategy**

Two elements per node, both centered on the same ray from (300,300):

- **Node marker dot**: at **radius 236** from center. `r=2.8`, `fill: #60a5fa`, `opacity: 0.85`.
- **Label text**: at **radius 214** from center (i.e. pulled in slightly from the dot, toward the core). `text-anchor: middle; dominant-baseline: middle`, `fill: #e0eeff` (a custom light blue, close to but not exactly Tailwind `sky-100`), `font-size: 8.5`, `opacity: 0.95`, `letter-spacing: 1.5px`. Outlined for legibility over the busy background: `paint-order: stroke; stroke: rgba(6, 12, 22, 0.85); stroke-width: 2.5; stroke-linejoin: round`.

**Animated connector**: each node fires a small traveling dot from the node's position inward to the center, on a loop:
- Traveling dot: `r=2.4`, `fill: #7dd3fc` (Tailwind `sky-300`), via `<animateMotion>` along path `M<nodeX>,<nodeY> L300,300`.
- Duration cycles through **2.2s / 2.7s / 3.2s / 3.7s** across the 11 nodes (repeats every 4th node), all `repeatCount: indefinite` — this staggering is what makes the "pulses converging on the core" effect feel organic instead of synced.

## Quick reference — full color palette used in this diagram

| Color | Hex/rgba | Tailwind equivalent | Used for |
|---|---|---|---|
| Blue | `#60a5fa` | `blue-400` | static rings, node dots, mid-core glow |
| Orange | `#fb923c` | `orange-400` | **state color** — live ring, core glow (swap for green/red per status) |
| Sky light | `#bae6fd` | `sky-200` | twinkle particles, center pill title text, pill border tint |
| Sky lighter | `#7dd3fc` | `sky-300` | traveling connector dots |
| Label blue | `#e0eeff` | custom (~`sky-100` but bespoke) | node labels |
| Backdrop | `rgba(6, 12, 22, 0.55)` | custom near-black navy | center pill background |
| Label outline | `rgba(6, 12, 22, 0.85)` | same navy, higher opacity | text stroke for legibility |

## Rebuild note

This is pure inline SVG + CSS animation (`<animate>` / `<animateMotion>`), not Canvas, not a charting library — trivially portable to any framework. No drag/physics library involved in this particular diagram (that's specific to the floating card panels elsewhere on the page, not this SVG).
