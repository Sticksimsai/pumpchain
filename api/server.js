// PumpChain's small backend. It only holds keys a public page can't: Solana Tracker (who traded) and,
// if set, Pump's developer API (profiles and callouts). No packages, no database.
const http = require('http');
const ST = process.env.SOLANATRACKER_API_KEY || '', PUMP = process.env.PUMP_API_KEY || '', CAP = +process.env.DAILY_CALLS || 5000;
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

/* one polite queue per provider, and a daily ceiling because the Solana Tracker key is shared with Trenched */
let day = '', used = 0;
function queue(gap) { let tail = Promise.resolve(); return (f) => { const p = tail.then(f); tail = p.catch(() => {}).then(() => wait(gap)); return p; }; }
const stQ = queue(350), pumpQ = queue(520);
async function get(url, opt, name) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(12000) });
  if (!r.ok) { const e = Error(`${name} ${r.status} ${new URL(url).pathname.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, ':a')}`); e.status = r.status; throw e; }
  return r.json();
}
const st = (path) => stQ(() => { const d = new Date().toISOString().slice(0, 10); if (d !== day) { day = d; used = 0; } if (++used > CAP) throw Error('daily cap'); return get('https://data.solanatracker.io' + path, { headers: { 'x-api-key': ST, accept: 'application/json' } }, 'tracker'); });
const pump = (path, body) => pumpQ(() => get('https://api.pump.fun/v1' + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${PUMP}`, accept: 'application/json', ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }, 'pump'));

/* cache: fresh for ttl, and the old answer is used if a refresh fails */
const mem = new Map();
function cached(key, ttl, f) {
  const h = mem.get(key); if (h && (h.busy || Date.now() - h.at < ttl)) return h.p;
  const old = h?.v, e = { at: Date.now(), busy: true, v: old };
  e.p = f().then((v) => { e.v = v; return v; }).catch((x) => { log(x.message); if (old !== undefined) return old; throw x; }).finally(() => { e.busy = false; });
  e.p.catch(() => { if (mem.get(key) === e) setTimeout(() => mem.get(key) === e && mem.delete(key), 20000); });
  mem.delete(key); mem.set(key, e); if (mem.size > 1500) mem.delete(mem.keys().next().value); return e.p;
}

/* ---------- who a wallet is ---------- */
const pic = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u.slice(0, 400) : undefined), text = (s, n) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, n) : undefined);
function person(id) {
  if (!id) return null; const tags = [id.type, ...(id.tags || [])], kol = tags.includes('kol') || id.kol, name = text(id.name || id.kol?.name, 32);
  if (tags.some((t) => /pool|bot|hacker|spam/i.test(t || '')) && !kol) return null; if (!name || !(kol || tags.includes('sns') || tags.includes('exchange'))) return null;
  const tw = String(id.twitter || id.kol?.twitter || '').replace(/^@+/, '').replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//, '').split(/[/?]/)[0];
  return { n: name, a: pic(id.avatar), tw: /^\w{1,20}$/.test(tw) ? tw : undefined, k: kol ? 1 : 0 };
}
const row = (x) => ({ t: x.time, b: x.type === 'buy', u: +(+x.volume).toFixed(2), n: +x.amount, w: x.wallet, x: x.tx });
const good = (x) => x && ADDRESS.test(x.wallet || '') && x.amount > 0 && x.volume > .5 && x.tx && /buy|sell/.test(x.type);

const known = () => cached('known', 12 * 3600e3, async () => { const r = await st('/v2/pnl/leaderboard/kols?limit=100'), who = {}; for (const t of r.traders || []) { const p = person({ type: 'kol', ...t.identity }); if (p) who[t.wallet] = p; } return who; });
const trades = (m) => cached('t' + m, 40e3, async () => (await st(`/trades/${m}?limit=250&enrich=identity&hideArb=true`)).trades || []);
const kols = (m) => cached('k' + m, 120e3, async () => (await st(`/trades/kols/${m}?limit=250&hideArb=true`)).trades || []);

/* ---------- Pump profiles and callouts, when PUMP_API_KEY is set ---------- */
const first = (o, ...k) => { for (const p of k) { const v = p.split('.').reduce((a, b) => a?.[b], o); if (v) return v; } };
const face = (u) => { const n = text(first(u, 'username', 'user.username', 'author.username', 'displayName', 'user.displayName'), 32), a = pic(first(u, 'profile_image', 'profileImage', 'user.profile_image', 'user.profileImage', 'author.profile_image', 'author.profileImage', 'profile_image_url', 'avatar')); return n || a ? { n, a, p: 1 } : null; };
const prof = new Map(); // kept for a day at most, as Pump's terms ask
async function profiles(list) {
  const now = Date.now(), need = list.filter((w) => !(prof.get(w)?.at > now - 20 * 3600e3)).slice(0, 50);
  if (need.length) { const r = await pump('/users/batch', { addresses: need }), rows = Array.isArray(r) ? r : r.users || r.data || Object.values(r); for (const w of need) prof.set(w, { at: now }); for (const u of rows) { const w = first(u, 'address', 'wallet', 'walletAddress'), f = face(u); if (w && f) prof.set(w, { at: now, f }); } }
  for (const [w, v] of prof) if (v.at < now - 23 * 3600e3) prof.delete(w);
  return Object.fromEntries(list.map((w) => [w, prof.get(w)?.f]).filter((x) => x[1]));
}
const calls = (m) => cached('c' + m, 90e3, async () => ((await pump(`/callout/coin/${m}?limit=40`)).callouts || []).map((c) => ({ id: String(c.calloutId), t: +c.createdAt, mc: +c.calloutPriceUsd * 1e9 || undefined, say: text(c.thesis, 280), likes: +c.likes || 0, ...(face(c) || {}), w: first(c, 'address', 'user.address', 'author.address', 'userAddress', 'userId') })).filter((c) => c.id && c.t));

async function coin(m) {
  const safe = (p) => p.catch(() => []), [a, b, k, cs] = await Promise.all([ST ? safe(trades(m)) : [], ST ? safe(kols(m)) : [], ST ? known().catch(() => ({})) : {}, PUMP ? safe(calls(m)) : null]);
  const who = {}, seen = new Set(), list = [];
  for (const x of [...b, ...a]) { if (!good(x)) continue; const p = person(x.identity) || k[x.wallet]; if (p) who[x.wallet] = p; const key = x.tx + x.type + x.wallet; if (seen.has(key)) continue; seen.add(key); list.push(row(x)); }
  list.sort((x, y) => y.t - x.t);
  if (PUMP) { const want = [...new Set(list.filter((x) => x.b && !who[x.w]).sort((x, y) => y.u - x.u).map((x) => x.w))].slice(0, 50); const p = await profiles(want).catch((e) => (log(e.message), {})); for (const w in p) who[w] = { ...p[w], ...who[w] }; }
  return { trades: list.slice(0, 420), who, calls: cs, pump: !!PUMP };
}

const hits = new Map(); setInterval(() => hits.clear(), 60e3).unref();
http.createServer(async (q, r) => {
  const send = (c, b, age = 0) => { r.writeHead(c, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': age ? `public, max-age=${age}` : 'no-store' }); r.end(JSON.stringify(b)); };
  try {
    const p = new URL(q.url, 'http://x').pathname; if (q.method !== 'GET') return send(405, {});
    if (p === '/health') return send(200, { ok: true, tracker: !!ST, pump: !!PUMP, used });
    const ip = (q.headers['x-forwarded-for'] || '').split(',')[0], n = (hits.get(ip) || 0) + 1; hits.set(ip, n); if (n > 40) return send(429, { error: 'Slow down' });
    if (p === '/known') return send(200, ST ? await known() : {}, 3600);
    const m = p.match(/^\/coin\/(\w+)$/)?.[1]; if (m && ADDRESS.test(m)) return send(200, await coin(m), 20);
    send(404, {});
  } catch (e) { log(e.message); send(502, { error: 'No data right now' }); }
}).listen(process.env.PORT || 8300, () => log('up', { tracker: !!ST, pump: !!PUMP }));
