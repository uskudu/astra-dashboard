// WHOOP API v2 connector for Astra. Tokens live in an AES-GCM encrypted, HttpOnly cookie (per device).
// Env: WHOOP_CLIENT_ID, WHOOP_CLIENT_SECRET (set by Mark in Vercel), ASTRA_SECRET (cookie key).
// Never log tokens or secrets. With Upstash Redis present, the sealed token also lives there, so one Connect covers every device.
import { kvOn, kv } from './kv.js';
const KVK = 'astra:whoop', LOCK = 'astra:whoop:lock';
const AUTH = 'https://api.prod.whoop.com/oauth/oauth2/auth', TOKEN = 'https://api.prod.whoop.com/oauth/oauth2/token', API = 'https://api.prod.whoop.com/developer';
export const SCOPES = 'offline read:recovery read:cycles read:sleep read:workout read:profile read:body_measurement';
const TOK = 'astra_w', ST = 'astra_ws', enc = new TextEncoder(), dec = new TextDecoder();
const NOSTORE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export const env = () => ({ id: process.env.WHOOP_CLIENT_ID || '', secret: process.env.WHOOP_CLIENT_SECRET || '', key: process.env.ASTRA_SECRET || '' });
export const configured = () => { const e = env(); return !!(e.id && e.secret && e.key.length >= 32) };
export const redirectUri = req => new URL('/api/whoop/callback', req.url).origin + '/api/whoop/callback';
export const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...NOSTORE, ...extra } });
export const redirect = (to, extra = {}) => new Response(null, { status: 303, headers: { Location: to, ...NOSTORE, ...extra } });

const b64u = b => Buffer.from(b).toString('base64url'), ub64 = s => new Uint8Array(Buffer.from(s, 'base64url'));
async function aesKey() { const raw = await crypto.subtle.digest('SHA-256', enc.encode('astra-whoop-token.' + env().key)); return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) }
async function seal(obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), enc.encode(JSON.stringify(obj))); return b64u(iv) + '.' + b64u(new Uint8Array(ct)) }
async function open(v) { try { const [iv, ct] = String(v).split('.'); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(iv) }, await aesKey(), ub64(ct)))) } catch { return null } }
export const cookie = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).map(c => c.split('=')).find(([k]) => k === name)?.slice(1).join('=') || '';
const setTok = v => `${TOK}=${v}; Path=/api/whoop; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`;
export const clearTok = `${TOK}=; Path=/api/whoop; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export async function readTok(req) { if (kvOn()) { try { const v = await kv('GET', KVK); if (v) { const t = await open(v); if (t) return t } } catch (e) { console.error('whoop kv read:', e.message) } } return open(cookie(req, TOK)) }
async function store(t) { const v = await seal(t); if (kvOn()) { try { await kv('SET', KVK, v) } catch (e) { console.error('whoop kv write:', e.message) } } return v }
export async function forget() { if (kvOn()) { try { await kv('DEL', KVK) } catch { } } }

// ---- OAuth ----
export function startAuth(req) {
  const state = b64u(crypto.getRandomValues(new Uint8Array(18))), e = env();
  const u = new URL(AUTH); u.search = new URLSearchParams({ response_type: 'code', client_id: e.id, redirect_uri: redirectUri(req), scope: SCOPES, state }).toString();
  return redirect(u.toString(), { 'Set-Cookie': `${ST}=${state}; Path=/api/whoop; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });
}
async function tokenCall(params) {
  const e = env(), body = new URLSearchParams({ ...params, client_id: e.id, client_secret: e.secret });
  let r = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body });
  if (r.status === 401 || r.status === 400) { // some OAuth servers want client_secret_basic instead of client_secret_post
    const t = await r.clone().text();
    if (/invalid_client|unauthorized_client/i.test(t)) { const b = new URLSearchParams(params); r = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Authorization: 'Basic ' + Buffer.from(encodeURIComponent(e.id) + ':' + encodeURIComponent(e.secret)).toString('base64') }, body: b }) }
  }
  const t = await r.text(); let j = {}; try { j = JSON.parse(t) } catch { }
  if (!r.ok || !j.access_token) { const err = new Error(`WHOOP token ${params.grant_type} failed: HTTP ${r.status} ${j.error || ''} ${j.error_description || ''}`.trim()); err.status = r.status; err.oauth = j.error; throw err }
  return { a: j.access_token, r: j.refresh_token || params.refresh_token || '', e: Date.now() + ((+j.expires_in || 3600) - 120) * 1000 };
}
export async function finishAuth(req) {
  const u = new URL(req.url), code = u.searchParams.get('code'), state = u.searchParams.get('state'), want = cookie(req, ST), clr = `${ST}=; Path=/api/whoop; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  if (u.searchParams.get('error')) return redirect('/?whoop=denied#whoop', { 'Set-Cookie': clr });
  if (!code || !state || !want || state !== want) return redirect('/?whoop=badstate#whoop', { 'Set-Cookie': clr });
  try {
    const t = await tokenCall({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(req) });
    const h = new Headers({ Location: '/?whoop=connected#whoop', ...NOSTORE }); h.append('Set-Cookie', clr); h.append('Set-Cookie', setTok(await store(t)));
    return new Response(null, { status: 303, headers: h });
  } catch (e) { console.error(e.message); return redirect('/?whoop=tokenerror#whoop', { 'Set-Cookie': clr }) }
}

// Returns a valid token and the cookie to set if it was refreshed. One refresh per request; the client serializes requests across tabs.
export async function session(req) {
  const t = await readTok(req); if (!t || !t.a) return { t: null };
  if (Date.now() < t.e) return { t, set: null };
  if (!t.r) return { t: null };
  // refresh tokens rotate: only one refresh at a time across all devices (Redis lock), others wait and reuse the new token
  if (kvOn()) {
    let got = false; try { got = (await kv('SET', LOCK, '1', 'NX', 'PX', '20000')) === 'OK' } catch (e) { console.error('whoop lock:', e.message); got = true }
    if (!got) { for (let i = 0; i < 10; i++) { await sleep(1000); const x = await readTok(req); if (x && Date.now() < x.e) return { t: x, set: setTok(await seal(x)) } } throw Object.assign(new Error('WHOOP token refresh is busy on another device'), { status: 503 }) }
    try { const fresh = await readTok(req); if (fresh && Date.now() < fresh.e) return { t: fresh, set: setTok(await seal(fresh)) }
      const n = await tokenCall({ grant_type: 'refresh_token', refresh_token: (fresh || t).r, scope: 'offline' }); return { t: n, set: setTok(await store(n)) } }
    finally { try { await kv('DEL', LOCK) } catch { } }
  }
  const n = await tokenCall({ grant_type: 'refresh_token', refresh_token: t.r, scope: 'offline' });
  return { t: n, set: setTok(await seal(n)) };
}

// ---- API ----
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function api(t, path, q = {}, method = 'GET') {
  const u = new URL(API + path); for (const [k, v] of Object.entries(q)) if (v != null && v !== '') u.searchParams.set(k, v);
  for (let tries = 0; ; tries++) {
    const r = await fetch(u, { method, headers: { Authorization: 'Bearer ' + t.a, Accept: 'application/json' } });
    if (r.status === 429 && tries < 3) { const s = Math.min(20, Math.max(1, +r.headers.get('x-ratelimit-reset') || 2 ** (tries + 1))); await sleep(s * 1000); continue }
    if (r.status >= 500 && tries < 2) { await sleep(800 * (tries + 1)); continue }
    if (r.status === 204) return null;
    if (!r.ok) { const e = new Error(`WHOOP ${method} ${path}: HTTP ${r.status}`); e.status = r.status; throw e }
    return r.json();
  }
}
async function all(t, path, start, end, cap = 40) {
  const out = []; let next = '';
  for (let i = 0; i < cap; i++) { const j = await api(t, path, { limit: 25, start, end, nextToken: next }); out.push(...(j.records || [])); next = j.next_token || ''; if (!next) break }
  return out;
}

// ---- mapping into Astra's day records (same shape as the CSV import) ----
const offMin = o => { const m = /^([+-])(\d\d):?(\d\d)$/.exec(o || ''); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0 };
const local = (iso, off) => { if (!iso) return null; const d = new Date(Date.parse(iso) + offMin(off) * 60e3); return d.toISOString().slice(0, 19).replace('T', ' ') }; // "YYYY-MM-DD HH:MM:SS" wall time
const hr = s => s ? +s.slice(11, 13) + +s.slice(14, 16) / 60 : null;
const nextDay = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10) };
const wDay = s => s ? (+s.slice(11, 13) >= 18 ? nextDay(s.slice(0, 10)) : s.slice(0, 10)) : null;
const min = ms => ms == null ? null : Math.round(ms / 60000);
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
const title = s => String(s || 'Activity').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export async function pull(t, startISO, endISO) {
  const [cycles, recs, sleeps, wks] = [await all(t, '/v2/cycle', startISO, endISO), await all(t, '/v2/recovery', startISO, endISO), await all(t, '/v2/activity/sleep', startISO, endISO), await all(t, '/v2/activity/workout', startISO, endISO)];
  const byCycle = {}, days = {}, naps = {};
  for (const s of sleeps) {
    const on = local(s.start, s.timezone_offset), off = local(s.end, s.timezone_offset), sc = s.score || {}, st = sc.stage_summary || {}, nd = sc.sleep_needed || {};
    if (s.nap) { if (st.total_in_bed_time_milli != null) { const d = on.slice(0, 10); naps[d] = (naps[d] || 0) + min((st.total_light_sleep_time_milli || 0) + (st.total_slow_wave_sleep_time_milli || 0) + (st.total_rem_sleep_time_milli || 0)) } continue }
    const date = off.slice(0, 10), asleep = st.total_in_bed_time_milli != null ? (st.total_light_sleep_time_milli || 0) + (st.total_slow_wave_sleep_time_milli || 0) + (st.total_rem_sleep_time_milli || 0) : null;
    const o = { date, bed: hr(on), wake: hr(off) };
    if (s.score_state === 'SCORED' && s.score) Object.assign(o, { sleep: sc.sleep_performance_percentage, resp: r1(sc.respiratory_rate), asleep: min(asleep), sleepH: asleep != null ? r1(asleep / 3600000) : null, inBed: min(st.total_in_bed_time_milli), light: min(st.total_light_sleep_time_milli), deep: min(st.total_slow_wave_sleep_time_milli), rem: min(st.total_rem_sleep_time_milli), awake: min(st.total_awake_time_milli), need: min((nd.baseline_milli || 0) + (nd.need_from_sleep_debt_milli || 0) + (nd.need_from_recent_strain_milli || 0) + (nd.need_from_recent_nap_milli || 0)), debt: min(nd.need_from_sleep_debt_milli), eff: r1(sc.sleep_efficiency_percentage), cons: sc.sleep_consistency_percentage });
    if (s.cycle_id != null) byCycle[s.cycle_id] = date;
    // if WHOOP split a night, keep the longer one
    if (!days[date] || (o.asleep || 0) >= (days[date].asleep || 0)) days[date] = { ...days[date], ...o };
  }
  for (const c of cycles) {
    const date = byCycle[c.id] || wDay(local(c.start, c.timezone_offset)); if (!date) continue; byCycle[c.id] = date;
    const sc = c.score || {}, o = days[date] = days[date] || { date };
    if (c.score_state === 'SCORED' && c.score) Object.assign(o, { strain: r1(sc.strain), kcal: sc.kilojoule != null ? Math.round(sc.kilojoule / 4.184) : null, avgHr: sc.average_heart_rate, maxHr: sc.max_heart_rate });
  }
  for (const r of recs) {
    const date = byCycle[r.cycle_id]; if (!date || r.score_state !== 'SCORED' || !r.score) continue; const sc = r.score;
    Object.assign(days[date] = days[date] || { date }, { recovery: Math.round(sc.recovery_score), rhr: Math.round(sc.resting_heart_rate), hrv: Math.round(sc.hrv_rmssd_milli), spo2: sc.spo2_percentage != null ? Math.round(sc.spo2_percentage * 100) / 100 : null, skin: sc.skin_temp_celsius != null ? Math.round(sc.skin_temp_celsius * 100) / 100 : null });
  }
  const workouts = wks.filter(w => w.score_state === 'SCORED' && w.score).map(w => {
    const s = local(w.start, w.timezone_offset), sc = w.score, z = sc.zone_durations || {}, Z = [z.zone_one_milli, z.zone_two_milli, z.zone_three_milli, z.zone_four_milli, z.zone_five_milli].map(v => v || 0), tot = Z.reduce((a, b) => a + b, 0) + (z.zone_zero_milli || 0);
    return { start: s, d: s.slice(0, 10), min: Math.round((Date.parse(w.end) - Date.parse(w.start)) / 60000), name: title(w.sport_name), strain: r1(sc.strain), kcal: sc.kilojoule != null ? Math.round(sc.kilojoule / 4.184) : null, maxHr: sc.max_heart_rate, avgHr: sc.average_heart_rate, z: Z.map(v => tot ? Math.round(v / tot * 100) : 0), zm: [z.zone_zero_milli || 0, ...Z].map(v => Math.round(v / 6000) / 10), km: sc.distance_meter != null ? Math.round(sc.distance_meter / 10) / 100 : null, src: 'api' };
  });
  for (const d of Object.values(days)) for (const k of Object.keys(d)) if (d[k] == null) delete d[k];
  return { days: Object.values(days), naps, workouts, counts: { cycles: cycles.length, recoveries: recs.length, sleeps: sleeps.length, workouts: wks.length } };
}
