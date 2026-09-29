# Inbox x Jev

Local dashboard that classifies emails with TypeSafe's Jev model.

    cd email-dashboard
    node server.js        # http://localhost:5173

- Key: `TYPESAFE_API_KEY` env var, or `.env` in this folder. Stays server-side.
- Emails: `data/emails.json`, an array of `{id, from, subject, received, body}`. Falls back to the synthetic `sample-emails.json`.
- Questions (choice / score / noul), engine, and profile are edited in the Settings drawer and saved to `data/settings.json`.
