import { configured, startAuth, json } from '../../lib/whoop.js';
export default { async fetch(req) { if (!configured()) return json({ error: 'WHOOP is not configured: set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET in Vercel.' }, 503); return startAuth(req) } };
