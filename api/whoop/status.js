import { configured, readTok, json } from '../../lib/whoop.js';
export default { async fetch(req) { const t = configured() ? await readTok(req) : null; return json({ configured: configured(), connected: !!(t && t.a) }) } };
