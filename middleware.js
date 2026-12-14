// Astra login gate. Every path goes through here; only /login (GET + POST) is public.
// Env vars (set in Vercel, never in code): ASTRA_PASSWORD, ASTRA_SECRET (random signing key).
import { next } from '@vercel/functions';

export const config = { matcher: '/:path*' };

const COOKIE = 'astra_s', MAX_AGE = 60 * 60 * 24 * 30, enc = new TextEncoder();
const LOCK_N = 5, LOCK_MS = 15 * 60e3, fails = new Map(); // best effort, per instance

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function same(a, b) { // constant time for equal-length strings
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cookieOf = req => (req.headers.get('cookie') || '').split(/;\s*/).map(c => c.split('=')).find(([k]) => k === COOKIE)?.slice(1).join('=') || '';
const ipOf = req => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
const PRIV = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' };

// session = "<expiry>.<sig>", signed with secret + password, so changing the password logs every device out
const sigKey = (S, P) => S + '\u0000' + P;
async function makeSession(S, P) { const exp = Math.floor(Date.now() / 1000) + MAX_AGE; return `${exp}.${await hmac(sigKey(S, P), 'astra.' + exp)}`; }
async function validSession(v, S, P) {
  const [exp, sig] = String(v).split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || +exp < Date.now() / 1000) return false;
  return same(sig, await hmac(sigKey(S, P), 'astra.' + exp));
}

function page(err = '', status = 200, extra = {}) {
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Astra</title>
<style>
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{display:grid;place-items:center;font:15px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,sans-serif;color:#f4efe6;background:#0b0a09;overflow:hidden}
body:before{content:"";position:fixed;inset:-20%;background:radial-gradient(40% 35% at 25% 30%,rgba(255,160,60,.35),transparent 70%),radial-gradient(35% 30% at 75% 70%,rgba(255,110,40,.22),transparent 70%),radial-gradient(30% 30% at 60% 20%,rgba(120,140,255,.12),transparent 70%);filter:blur(30px);z-index:-1}
.card{width:min(360px,calc(100vw - 32px));padding:30px 26px 26px;border-radius:28px;background:linear-gradient(160deg,rgba(255,255,255,.13),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 30px 80px -20px rgba(0,0,0,.7);-webkit-backdrop-filter:blur(28px) saturate(170%);backdrop-filter:blur(28px) saturate(170%);display:grid;gap:16px}
.logo{width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(145deg,#ffb35a,#ff7a2f);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 10px 30px -8px rgba(255,140,50,.7);font-weight:700;font-size:24px;color:#1a0f05}
h1{margin:4px 0 0;font-size:24px;font-weight:600;letter-spacing:-.02em}p{margin:0;color:rgba(244,239,230,.6);font-size:14px}
input{width:100%;height:46px;padding:0 16px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.25);color:#fff;font:inherit;outline:none;box-shadow:inset 0 1px 2px rgba(0,0,0,.4)}
input:focus{border-color:rgba(255,170,80,.7);box-shadow:0 0 0 4px rgba(255,150,50,.18)}
button{height:46px;border:0;border-radius:999px;font:inherit;font-weight:600;color:#1a0f05;background:linear-gradient(180deg,#ffc070,#ff8a3a);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 10px 24px -10px rgba(255,140,50,.9);cursor:pointer}
button:active{transform:scale(.98)}.err{color:#ff8a8a;font-size:13px;min-height:18px}
</style></head><body><form class="card" method="post" action="/login" autocomplete="on">
<div class="logo">A</div><div><h1>Astra</h1><p>Private dashboard. Sign in to continue.</p></div>
<input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required aria-label="Password">
<div class="err" role="alert">${err}</div><button type="submit">Sign in</button></form></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIV, ...extra } });
}
const redirect = (to, extra = {}) => new Response(null, { status: 303, headers: { Location: to, ...PRIV, ...extra } });

export default async function middleware(req) {
  const url = new URL(req.url), P = process.env.ASTRA_PASSWORD || '', S = process.env.ASTRA_SECRET || '';
  if (!P || !S || S.length < 32) return new Response('Astra is not configured yet.', { status: 503, headers: { 'Content-Type': 'text/plain', ...PRIV } }); // fail closed
  // the local copy (localhost) reaches /api/sync through its own server.ps1 proxy with a long bearer token
  const ST = (process.env.ASTRA_LOCAL_KEY || '').trim(), bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (url.pathname === '/api/sync' && ST.length >= 32 && bearer && same(await hmac(S, 'tok.' + bearer), await hmac(S, 'tok.' + ST))) return next({ headers: PRIV });
  const authed = await validSession(cookieOf(req), S, P);

  if (url.pathname === '/logout') return redirect('/login', { 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, 'Clear-Site-Data': '"cache"' });

  if (url.pathname === '/login') {
    if (req.method === 'POST') {
      const ip = ipOf(req), f = fails.get(ip);
      if (f && f.n >= LOCK_N && Date.now() - f.t < LOCK_MS) { await sleep(1000); return page('Too many attempts. Try again in 15 minutes.', 429); }
      let pw = '';
      try { pw = String((await req.formData()).get('password') || ''); } catch { }
      if (same(await hmac(S, 'pw.' + pw), await hmac(S, 'pw.' + P))) {
        fails.delete(ip);
        return redirect('/', { 'Set-Cookie': `${COOKIE}=${await makeSession(S, P)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}` });
      }
      const n = (f && Date.now() - f.t < LOCK_MS ? f.n : 0) + 1; fails.set(ip, { n, t: Date.now() });
      await sleep(800 + Math.random() * 400);
      return page('Wrong password.', 401);
    }
    return authed ? redirect('/') : page();
  }

  if (!authed) {
    const wantsHtml = req.method === 'GET' && (url.pathname === '/' || url.pathname.endsWith('.html') || (req.headers.get('accept') || '').includes('text/html'));
    return wantsHtml ? redirect('/login') : new Response('Unauthorized', { status: 401, headers: { 'Content-Type': 'text/plain', ...PRIV } });
  }
  // static files may sit in the browser cache but are revalidated (ETag, 304) on every use; /api stays no-store. /logout clears the cache.
  if (!url.pathname.startsWith('/api/')) return next({ headers: { ...PRIV, 'Cache-Control': 'private, no-cache' } });
  return next({ headers: PRIV });
}
