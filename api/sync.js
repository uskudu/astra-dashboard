// Astra state sync: one document per top-level state key, last writer wins per key (by client timestamp).
// Auth: the password middleware (session cookie, or Bearer ASTRA_SYNC_TOKEN for the local copy's proxy).
import { kvOn, kv, kvPipe, pairs } from '../lib/kv.js';
export const config = { maxDuration: 30 };
const H = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const DOC = 'astra:doc', TIME = 'astra:t', KEYRE = /^[A-Za-z][\w]{0,40}$/;
export default { async fetch(req) {
  if (!kvOn()) return json({ error: 'not configured', hint: 'Add Upstash Redis to the Vercel project' }, 503);
  try {
    if (req.method === 'GET') {
      const since = +new URL(req.url).searchParams.get('since') || 0, times = pairs(await kv('HGETALL', TIME));
      const keys = Object.keys(times).filter(k => +times[k] > since), docs = {};
      if (keys.length) { const vals = await kv('HMGET', DOC, ...keys); keys.forEach((k, i) => { if (vals[i]) try { docs[k] = JSON.parse(vals[i]) } catch { } }) }
      return json({ now: Date.now(), times: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, +v])), docs });
    }
    if (req.method === 'POST') {
      const body = await req.json().catch(() => null), list = Array.isArray(body?.docs) ? body.docs : null;
      if (!list) return json({ error: 'bad body' }, 400);
      const ok = list.filter(d => d && KEYRE.test(d.k) && typeof d.s === 'string' && +d.t > 0 && d.s.length < 3e6);
      const cur = ok.length ? await kv('HMGET', TIME, ...ok.map(d => d.k)) : [], res = {}, batches = [[]];
      let size = 0;
      ok.forEach((d, i) => {
        const have = +cur[i] || 0;
        if (+d.t <= have) { res[d.k] = { accepted: false, t: have }; return }
        const v = JSON.stringify({ t: +d.t, dev: String(d.dev || '').slice(0, 40), s: d.s });
        if (size + v.length > 700000 && batches[batches.length - 1].length) { batches.push([]); size = 0 }
        batches[batches.length - 1].push(['HSET', DOC, d.k, v], ['HSET', TIME, d.k, String(+d.t)]); size += v.length;
        res[d.k] = { accepted: true, t: +d.t };
      });
      for (const b of batches) await kvPipe(b);
      return json({ ok: true, now: Date.now(), results: res });
    }
    return json({ error: 'method' }, 405);
  } catch (e) { console.error('sync:', e.message); return json({ error: e.message }, 502) }
} };
