# Inbox x Jev

Local dashboard that classifies emails and saved links with TypeSafe's Jev model.

    cd email-dashboard
    node server.js        # http://localhost:5287

- Key: `TYPESAFE_API_KEY` env var, or `.env` in this folder. Stays server-side.
- Emails: **Pull from Outlook** (Emails view) picks folders and how many emails to load (newest first, max 2,000). It reads through classic Outlook on this PC via COM (`outlook-bridge.ps1`, read-only). Results land in `data/emails.json`. Without it, the synthetic `sample-emails.json` loads.
- Links: `export-outlook-notes.ps1` exports Outlook Notes to `data/notes.json`; the Links view scores every URL in them.
- Run only sends items not scanned before (cache in `data/cache-*.json`). Rescan all forces a full re-send.
- Questions (choice / score / noul), engine, and profile are edited in Settings.
- `node build-artifact.mjs` writes a read-only snapshot page to `data/inbox-jev.html` for publishing as a Claude artifact.

## Performance metrics
`GET /api/perf` returns p50/p95/max per route, timings for outbound calls (`jev`, `page`, `oembed`), and process stats. Slow requests (over 1s) and 30s process samples append to `data/perf.log` (gitignored, rotates at 5 MB). Metadata only: no email content or keys. Code: `perf.js`.
