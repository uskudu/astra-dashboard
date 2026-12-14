import { configured, session, api, json, clearTok, forget } from '../../lib/whoop.js';
export default { async fetch(req) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let revoked = false;
  if (configured()) { try { const s = await session(req); if (s.t) { await api(s.t, '/v2/user/access', {}, 'DELETE'); revoked = true } } catch (e) { console.error('revoke failed:', e.message) } }
  await forget();
  return json({ ok: true, revoked }, 200, { 'Set-Cookie': clearTok });
} };
