// Astra state sync: one document per top-level state key, last writer wins per key (by client timestamp).
// Auth: the password middleware (session cookie, or Bearer ASTRA_SYNC_TOKEN for the local copy's proxy).
// Safety (2026-12-17): every overwritten value goes to astra:h:<key> (last 40 kept), a full copy of all docs
// is taken once a day into astra:snap:<YYYY-MM-DD> (kept 90 days), an empty value never replaces a filled one
// and a list never loses more than half its items unless the client sends force, and base (the version the
// client last saw) turns a stale write into a rejection instead of an overwrite.
import { kvOn, kv, kvPipe, pairs } from '../lib/kv.js';
export const config = { maxDuration: 30 };
const H = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const DOC = 'astra:doc', TIME = 'astra:t', KEYRE = /^[A-Za-z][\w]{0,40}$/, HIST = k => 'astra:h:' + k, HN = 40, SNAPD = 90;
const day = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10); // Moscow day
const count = s => { try { const v = JSON.parse(s); if (v == null || v === '') return 0; if (Array.isArray(v)) return v.length; if (typeof v === 'object') return Object.values(v).reduce((n, x) => n + (Array.isArray(x) ? x.length : 1), 0); return 1 } catch { return -1 } };
async function snapshot() {
  const key = 'astra:snap:' + day();
  if (await kv('EXISTS', key)) return;
  const all = await kv('HGETALL', DOC);
  if (!all || !all.length) return;
  await kvPipe([['HSET', key, ...all], ['EXPIRE', key, String(SNAPD * 86400)]]);
}
export default { async fetch(req) {
  if (!kvOn()) return json({ error: 'not configured', hint: 'Add Upstash Redis to the Vercel project' }, 503);
  try {
    const url = new URL(req.url), q = url.searchParams;
    if (req.method === 'GET' && q.has('hist')) { // versions of one key, newest first
      const k = q.get('hist'); if (!KEYRE.test(k)) return json({ error: 'bad key' }, 400);
      const full = q.get('full') === '1', list = await kv('LRANGE', HIST(k), '0', String(HN - 1));
      return json({ k, versions: list.map(x => { try { const o = JSON.parse(x); return full ? o : { t: o.t, dev: o.dev, by: o.by, at: o.at, n: count(o.s), len: o.s.length } } catch { return null } }).filter(Boolean) });
    }
    if (req.method === 'GET' && q.has('snaps')) { const ks = await kv('KEYS', 'astra:snap:*'); return json({ days: ks.map(k => k.slice(11)).sort().reverse() }) }
    if (req.method === 'GET' && q.has('snap')) {
      const d = q.get('snap'); if (!/^\d{4}-\d\d-\d\d$/.test(d)) return json({ error: 'bad day' }, 400);
      const p = pairs(await kv('HGETALL', 'astra:snap:' + d)), docs = {};
      for (const [k, v] of Object.entries(p)) try { docs[k] = JSON.parse(v) } catch { }
      return json({ day: d, docs });
    }
    if (req.method === 'GET') {
      const since = +q.get('since') || 0, times = pairs(await kv('HGETALL', TIME));
      const keys = Object.keys(times).filter(k => +times[k] > since), docs = {};
      if (keys.length) { const vals = await kv('HMGET', DOC, ...keys); keys.forEach((k, i) => { if (vals[i]) try { docs[k] = JSON.parse(vals[i]) } catch { } }) }
      return json({ now: Date.now(), times: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, +v])), docs });
    }
    if (req.method === 'POST') {
      const body = await req.json().catch(() => null), list = Array.isArray(body?.docs) ? body.docs : null;
      if (!list) return json({ error: 'bad body' }, 400);
      const ok = list.filter(d => d && KEYRE.test(d.k) && typeof d.s === 'string' && +d.t > 0 && d.s.length < 3e6);
      if (!ok.length) return json({ ok: true, now: Date.now(), results: {} });
      await snapshot().catch(e => console.error('snapshot:', e.message));
      const ks = ok.map(d => d.k), [cur, old] = await Promise.all([kv('HMGET', TIME, ...ks), kv('HMGET', DOC, ...ks)]), res = {}, batches = [[]];
      let size = 0;
      ok.forEach((d, i) => {
        const have = +cur[i] || 0;
        if (+d.t <= have) { res[d.k] = { accepted: false, t: have }; return }
        if (d.base != null && have && +d.base < have) { res[d.k] = { accepted: false, t: have, reason: 'stale' }; return }
        let prev = null; try { prev = old[i] ? JSON.parse(old[i]) : null } catch { }
        if (prev && !d.force) {
          const a = count(prev.s), b = count(d.s);
          if (a > 0 && b === 0) { res[d.k] = { accepted: false, t: have, reason: 'empty' }; return }
          if (a >= 6 && b >= 0 && b < a / 2) { res[d.k] = { accepted: false, t: have, reason: 'shrink' }; return }
        }
        const v = JSON.stringify({ t: +d.t, dev: String(d.dev || '').slice(0, 40), s: d.s });
        if (size + v.length > 700000 && batches[batches.length - 1].length) { batches.push([]); size = 0 }
        const b = batches[batches.length - 1];
        if (old[i]) b.push(['LPUSH', HIST(d.k), old[i]], ['LTRIM', HIST(d.k), '0', String(HN - 1)]);
        b.push(['HSET', DOC, d.k, v], ['HSET', TIME, d.k, String(+d.t)]); size += v.length + (old[i] ? old[i].length : 0);
        res[d.k] = { accepted: true, t: +d.t };
      });
      for (const b of batches) await kvPipe(b);
      return json({ ok: true, now: Date.now(), results: res });
    }
    return json({ error: 'method' }, 405);
  } catch (e) { console.error('sync:', e.message); return json({ error: e.message }, 502) }
} };
