# Astra

A personal dashboard in a dark liquid-glass style: focus timer, goals, notes, content pipeline, prayer times, health, money, reading, a knowledge base, a news map and Sharabazan, the built-in AI assistant.

The whole app is `index.html`, with no build step. `src/` keeps the module sources it was assembled from, for reference.

- Data stays in your browser (localStorage). Use Settings → Backup to move it between devices.
- Sharabazan uses the DeepSeek API with a key you enter in Settings; the key never leaves your browser except to call DeepSeek.
- Installable: on iPhone open the site in Safari → Share → Add to Home Screen.
- Press ` anywhere for the console (math, `py` for Python, `goto <page>`).
