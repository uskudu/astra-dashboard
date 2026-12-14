// Upstash Redis over REST. Env names from the Vercel Marketplace integration (either naming scheme).
const envEnd = suf => { const k = Object.keys(process.env).find(k => k.endsWith(suf) && !/READ_ONLY/.test(k)); return k ? process.env[k] : '' };
const U = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || envEnd('KV_REST_API_URL') || envEnd('REDIS_REST_URL') || '';
const T = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || envEnd('KV_REST_API_TOKEN') || envEnd('REDIS_REST_TOKEN') || '';
export const kvOn = () => !!(U() && T());
async function call(path, body) {
  const r = await fetch(U().replace(/\/$/, '') + path, { method: 'POST', headers: { Authorization: 'Bearer ' + T(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`KV HTTP ${r.status}`);
  return j;
}
export async function kv(...cmd) { const j = await call('', cmd); if (j.error) throw new Error('KV: ' + j.error); return j.result }
export async function kvPipe(cmds) { if (!cmds.length) return []; const j = await call('/pipeline', cmds); return j.map(x => { if (x.error) throw new Error('KV: ' + x.error); return x.result }) }
export const pairs = a => { const o = {}; for (let i = 0; i + 1 < (a || []).length; i += 2) o[a[i]] = a[i + 1]; return o };
