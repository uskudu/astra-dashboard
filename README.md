# Astra

A fast personal dashboard in a clean solid style: focus timer, goals, notes, content pipeline, prayer times, health, money, reading, a knowledge base and Sharabazan, the built-in AI assistant. The previous liquid-glass look is kept under the tag `liquid-glass-final-version`.

The app is `index.html` plus `whoop-lab.js`, with no build step. `api/`, `lib/` and `middleware.js` are the Vercel functions (login, sync via Upstash Redis, WHOOP OAuth); secrets live in Vercel env vars, never in the repo. `start.bat` / `server.ps1` run it locally on http://localhost:5173.

- Data stays in your browser (localStorage). Use Settings → Backup to move it between devices.
- Sharabazan uses the DeepSeek API with a key you enter in Settings; the key never leaves your browser except to call DeepSeek.
- Installable: on iPhone open the site in Safari → Share → Add to Home Screen.
- Press ` anywhere for the console (math, `py` for Python, `goto <page>`).
