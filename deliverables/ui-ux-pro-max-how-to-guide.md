# How to use the UI/UX Pro Max skills

Seven skills, installed globally in `~/.claude/skills/`. Restart Claude Code if one doesn't show up in a fresh session.

## The short version

You don't run these. You ask for UI work in plain English and Claude loads the right skill. To force one, name it in the prompt or type `/skill-name`.

| Skill | Use it when you want | Example prompt |
|---|---|---|
| `ui-ux-pro-max` | Design decisions and review for any screen: style, colors, fonts, accessibility, charts | "Use ui-ux-pro-max to redesign executive-dashboard.html" |
| `ui-styling` | Real code in shadcn/ui + Tailwind | "Build a settings page with shadcn dialogs and dark mode" |
| `design-system` | Design tokens (colors, spacing, type) as CSS variables | "Create a token set for our ValueLens dashboards" |
| `brand` | Brand voice, style guide, asset consistency | "Write a brand guide for the AI & Innovations team" |
| `slides` | HTML presentations with Chart.js | "Build a 10-slide exec readout from these Copilot numbers" |
| `banner-design` | Banners and headers (social, web hero, print) | "Design a LinkedIn banner for the AI program" |
| `design` | Umbrella that routes to all of the above, plus logos, icons, CIP mockups | "design logo for ..." (see the warning below) |

## Start here: ui-ux-pro-max

This is the one you'll use most. Good for new pages, redesigns, and "why does this look off" reviews.

1. Tell Claude the product, audience, and stack. Example: "Internal KPI dashboard, execs on laptops, plain HTML and Chart.js. Use ui-ux-pro-max."
2. Claude runs a local search over its data (styles, palettes, font pairings, UX rules) and proposes a design system: pattern, style, colors, type, things to avoid.
3. Review the proposal. Push back on anything that doesn't fit.
4. Claude builds or edits your files to match, then checks them against the accessibility and usability list (contrast, focus states, touch size, responsive widths).

Run the search yourself if you want to see the raw output:

```bash
python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "executive dashboard analytics" --design-system -p "ValueLens"
```

Narrow searches:

```bash
python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "data dense" --domain style
python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "elegant serif" --domain typography
python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "dashboard" --domain chart
python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "focus not obscured" --domain ux
```

Domains: `style`, `color`, `typography`, `chart`, `ux`, `product`, `icons`, `gsap`. Add `--stack <name>` for framework-specific tips (for example `html-tailwind`).

Note: the skill's own instructions reference a `${CLAUDE_PLUGIN_ROOT}` path that doesn't exist for a manual install. If Claude errors on the script path, tell it to use `~/.claude/skills/ui-ux-pro-max/scripts/search.py`.

## Common recipes

- **Review an existing page:** "Use ui-ux-pro-max to audit executive-dashboard.html for accessibility and layout. List fixes by priority, then apply them."
- **New dashboard:** "Design system first with ui-ux-pro-max, then build it with ui-styling."
- **Consistent look across projects:** run `design-system` once to make tokens, then tell every later prompt to use them.
- **Exec deck:** "Use slides. Audience is Francis and Claudia. Story: Copilot adoption, cost, next steps." Bring your real numbers. Claude shapes the story, it doesn't know your data.
- **Fix one thing:** name the issue. "Chips wrap badly on mobile, use ui-ux-pro-max." Small targeted asks beat "make it better."

## Warnings

- **Gemini image generation.** The logo, icon, and CIP parts of `design` call Google Gemini and need an API key plus `pip install google-genai`. Neither is set up. Don't enable it without a governance look, since prompts and brand material leave the machine.
- **`ui-styling` runs `npx shadcn`** when adding components. That pulls npm packages into a project. Expect an approval prompt, and watch for CrowdStrike blocking freshly built launchers.
- **Overlap with your other design skills.** `design-taste-frontend`, `brandkit`, `high-end-visual-design`, `minimalist-ui`, and others cover similar ground. If output looks mixed, name the one skill you want.
- **Design data is opinionated.** It ships 79 styles and 192 palettes. It knows nothing about IXS branding. Hand it the IXS/GFX logo, colors, and fonts, or it will invent a look.

## Remove them

Delete these folders under `C:\Users\awashington\.claude\skills\`: `ui-ux-pro-max`, `banner-design`, `brand`, `design`, `design-system`, `slides`, `ui-styling`.
