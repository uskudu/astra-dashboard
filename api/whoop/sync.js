import { configured, session, pull, json, clearTok } from '../../lib/whoop.js';
export const config = { maxDuration: 60 };
export default { async fetch(req) {
  if (!configured()) return json({ error: 'not configured' }, 503);
  const u = new URL(req.url), days = Math.min(400, Math.max(1, +u.searchParams.get('days') || 30));
  try {
    const s = await session(req); if (!s.t) return json({ error: 'not connected' }, 401);
    const end = new Date(), start = new Date(end.getTime() - days * 864e5);
    const data = await pull(s.t, start.toISOString(), end.toISOString());
    return json({ ok: true, ...data }, 200, s.set ? { 'Set-Cookie': s.set } : {});
  } catch (e) {
    console.error('sync failed:', e.message);
    if (e.oauth === 'invalid_grant' || e.status === 401) return json({ error: 'WHOOP access expired or was revoked. Connect again.' }, 401, { 'Set-Cookie': clearTok });
    return json({ error: e.message }, 502);
  }
} };
