# Claude Usage Inline

Userscript that shows your personal Claude usage (Session %, Weekly %, Usage
Spent $used/$limit) as a single-row bar directly above the message box on
claude.ai. Uses the same API + personal `spend` field as the desktop widget
in `../claude-usage-widget` — not the org-wide numbers.

## Install

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser
   extension (Chrome or Edge).
2. Open Tampermonkey's dashboard → **Create a new script**.
3. Delete the placeholder content and paste in the full contents of
   `claude-usage-inline.user.js`.
4. Save (Ctrl+S). Make sure the script is enabled.
5. Open or refresh claude.ai. The usage bar should appear above the message
   box within a couple seconds.

## If the bar doesn't show up

claude.ai's page structure can change. Open DevTools (F12) on the message
box, right-click it → Inspect, and see what it actually looks like now.
Update the `COMPOSER_ANCHOR_SELECTORS` list near the top of the script to
match — it tries each selector in order and uses the first one that finds
something.

If you belong to more than one Claude organization, a small dropdown
appears in the bar itself — pick the one you want and it's remembered from
then on. No console needed.

## If it shows "Usage unavailable (...)"

The org lookup or usage fetch failed — usually a session/auth hiccup, or
Anthropic changed the `/api/organizations` / `/api/organizations/{id}/usage`
response shape. This one does need a look in DevTools (F12 → Console) to
see the actual error, since it means something on Anthropic's side moved —
not something a script setting can route around.
