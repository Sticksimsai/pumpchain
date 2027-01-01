// Every $PUMP-paired coin on Pump: found through GeckoTerminal and the live feed, priced from the chain.
import { getJson, cached, queue, wait } from './util.js';
import { w, P, SDK, T, T22, PUMP, PUMP_KEY, ADDRESS, rpc, own, watch, readLogs, accounts, tokenAmount } from './chain.js';

export const usd = { pump: 0, sol: 0 }, start = { p: 0 }; // start.p is the price every new coin opens at
const coins = new Map(), pools = new Map(), here = new Set();
const SUPPLY = 1e9, CURVE = 793_100_000, MAX = 260, D6 = 1e6;
const HIDE = new Set(globalThis.PUMPCHAIN?.hide || []);
// Names that single out a group of people, or slurs. A launch board shouldn't put them on its front page.
const RUDE = new RegExp(['n[i1]gg', 'k[i1]ke', 'f[a4]gg?ot', 'hitler', 'nazi', '\\bjews?\\b', 'jewish', 'יהוד', 'retard', 'tranny', 'rape', 'child ?porn', 'epstein'].filter(Boolean).join('|'), 'i');
const shown = (c) => !HIDE.has(c.mint) && !RUDE.test(`${c.name} ${c.symbol}`) && c.price > 0;
const gt = queue(2600);
let rest = 0; // when it says slow down, the browser only sees a failed fetch
const gecko = async (path, first) => { const ask = () => gt(async () => { if (rest > Date.now()) await wait(rest - Date.now()); try { return await getJson(`https://api.geckoterminal.com/api/v2/networks/solana/${path}`); } catch (e) { if (!e.code || e.code === 429) rest = Date.now() + 12_000; throw e; } }, first); try { return await ask(); } catch (e) { if (e.code && e.code !== 429) throw e; return ask(); } };

export const get = (m) => coins.get(m);
export const count = () => coins.size;
export const isHere = (m) => here.has(m);
export function add(mint, x = {}) {
  let c = coins.get(mint);
  if (!c) { c = { mint, name: '', symbol: '', img: null, born: Date.now(), cut: 0, holder: false, progress: 0, grad: false, price: 0, vol: 0, tx: 0, chg: null, trades: [], pays: [], trail: [], bump: 0, curve: String(P.bondingCurvePda(new w.PublicKey(mint))) }; coins.set(mint, c); }
  for (const [k, v] of Object.entries(x)) if (v !== undefined && v !== null && v !== '') c[k] = v;
  if (coins.size > MAX) { const old = [...coins.values()].filter((k) => !here.has(k.mint) && k !== c).sort((a, b) => Math.max(a.bump, a.born) - Math.max(b.bump, b.born) || a.vol - b.vol)[0]; if (old) { coins.delete(old.mint); if (old.pool) pools.delete(old.pool); } }
  return c;
}
const trail = (c, now = Date.now()) => { const l = c.trail; if (l.length && now - l.at(-1)[0] < 120_000) l.at(-1)[1] = c.price; else l.push([now, c.price]); while (l.length > 400) l.shift(); };

/* ---------- discovery ---------- */
async function page(n, sort) {
  const j = await gecko(`tokens/${PUMP}/pools?include=base_token&page=${n}&sort=${sort}`), tok = new Map((j.included || []).map((t) => [t.id, t.attributes]));
  for (const { attributes: a, relationships: r } of j.data || []) {
    const q = r.quote_token.data.id, b = r.base_token.data.id, dex = r.dex.data.id;
    if (b === `solana_${PUMP}`) { usd.pump = Number(a.base_token_price_usd) || usd.pump; if (q.endsWith('So11111111111111111111111111111111111111112')) usd.sol = Number(a.quote_token_price_usd) || usd.sol; continue; }
    if (q !== `solana_${PUMP}` || !['pump-fun', 'pumpswap'].includes(dex)) continue;
    const t = tok.get(b), mint = b.slice(7), was = coins.get(mint), amm = dex === 'pumpswap';
    if (was?.pool && was.amm && !amm) continue; // the finished curve of a coin that has moved to a pool
    const ch = Number(a.price_change_percentage?.h24), v = Number(a.volume_usd?.h24) || 0;
    const c = add(mint, { name: t?.name, symbol: t?.symbol, img: /^https:/.test(t?.image_url || '') && !/missing/.test(t.image_url) ? t.image_url : null, gt: a.address, amm, liq: Number(a.reserve_in_usd) || 0 });
    // Gecko's % and dollar price are quoted for the token we asked about, so the coin's own change is worked out from its price history.
    c.vol = v; c.tx = (a.transactions?.h24?.buys || 0) + (a.transactions?.h24?.sells || 0);
    const at = Date.parse(a.pool_created_at); if (at) { c.born = Math.min(c.born, at); c.sure = true; }
    const p = Number(a.base_token_price_quote_token); if (p > 0 && (!c.price || (amm && Date.now() - c.bump > 60_000))) c.price = p;
    if (amm) { c.grad = true; c.pool = a.address; pools.set(a.address, mint); }
    trail(c);
  }
  await Promise.all([curves([...coins.values()].filter((c) => !c.by)), enrich()]).catch((e) => console.warn('read', e.message));
}
// DexScreener fills in the 24h change, pictures and links, 30 coins at a time.
const dexAt = new Map();
export async function enrich(list = [...coins.values()]) {
  const now = Date.now(), want = list.filter((c) => now - (dexAt.get(c.mint) || 0) > 90_000).sort((a, b) => b.vol - a.vol).slice(0, 90);
  for (let i = 0; i < want.length; i += 30) {
    const part = want.slice(i, i + 30); part.forEach((c) => dexAt.set(c.mint, now));
    const l = await getJson(`https://api.dexscreener.com/tokens/v1/solana/${part.map((c) => c.mint).join(',')}`).catch(() => []);
    for (const c of part) {
      const ps = l.filter((p) => p.baseToken?.address === c.mint), p = ps.find((x) => x.quoteToken?.address === PUMP) || ps[0]; if (!p) continue;
      // the launch date comes first: the windows below depend on it
      const since = Math.min(...ps.map((x) => Number(x.pairCreatedAt) || Infinity)); if (since < Infinity) { c.born = Math.min(c.born, since); c.sure = true; }
      // pool balances alone read low (Pump adds virtual reserves), so the listed price wins until a trade is seen
      const px = p.quoteToken?.address === PUMP ? Number(p.priceNative) : 0; if (px > 0 && c.grad && now - c.bump > 60_000) c.price = px;
      const f = (k) => { const v = Number(p.priceChange?.[k]); return Number.isFinite(v) && v > -100 ? c.price / (1 + v / 100) : null; }, old = [[864e5, f('h24')], [216e5, f('h6')], [36e5, f('h1')], [3e5, f('m5')]].filter(([ms, v]) => v && now - ms > c.born - 6e5).map(([ms, v]) => [now - ms, v]);
      if (c.price && old.length) { c.trail = [...old, ...c.trail.filter((x) => x[0] > now - 3e5), [now, c.price]].slice(-400); } if (c.price) c.day0 = f('h24') || c.day0;
      const vol = ps.reduce((n, x) => n + (Number(x.volume?.h24) || 0), 0); if (vol > c.vol) c.vol = vol;
      c.name ||= p.baseToken.name; c.symbol ||= p.baseToken.symbol; if (/^https:/.test(p.info?.imageUrl || '')) { c.img ||= p.info.imageUrl; c.alt = p.info.imageUrl; }
      const soc = (t) => p.info?.socials?.find((x) => x.type === t)?.url; if (soc('twitter')) c.x ||= safeUrl(soc('twitter')); if (soc('telegram')) c.tg ||= safeUrl(soc('telegram')); if (p.info?.websites?.[0]?.url) c.web ||= safeUrl(p.info.websites[0].url);
    }
  }
}
let round = 0;
export async function discover() {
  const n = round++ === 0 ? 3 : round % 10 === 0 ? 4 : 1;
  for (let i = 1; i <= n; i++) for (const s of i === 1 && round % 3 === 1 ? ['h24_volume_usd_desc', 'h24_tx_count_desc'] : ['h24_volume_usd_desc']) { await page(i, s).catch((e) => console.warn('gecko', e.message)); tell('board'); }
}

/* ---------- the curve itself ---------- */
export function applyCurve(c, b) {
  const vq = Number(b.virtualQuoteReserves), vt = Number(b.virtualTokenReserves);
  c.pumpPair = String(b.quoteMint) === PUMP; c.holder = Boolean(b.isHolderReward); c.cut = Number(b.creatorFeeBps) / 1e4; c.by = String(b.creator); c.done = b.complete;
  if (b.complete) c.progress = 1; else { c.progress = Math.max(0, Math.min(1, 1 - Number(b.realTokenReserves) / D6 / CURVE)); if (vt > 0) c.price = vq / vt; c.vq = vq / D6; c.vt = vt / D6; c.real = Number(b.realQuoteReserves) / D6; c.liq = (c.real * usd.pump) || c.liq; }
}
export async function curves(list = [...coins.values()]) {
  const want = list.filter((c) => !c.done || !c.by).sort((a, b) => (a.by ? 1 : 0) - (b.by ? 1 : 0) || b.vol - a.vol).slice(0, own ? 200 : 40), got = await accounts(want.map((c) => c.curve));
  want.forEach((c, i) => { if (!got[i]) { if (!c.price) coins.delete(c.mint); return; } try { applyCurve(c, SDK.decodeBondingCurve(got[i])); if (!c.pumpPair) coins.delete(c.mint); else trail(c); } catch { /* not a curve */ } });
}

/* ---------- names and pictures ---------- */
export const ipfs = (u) => { const m = /(?:ipfs:\/\/|\/ipfs\/)([A-Za-z0-9]{40,}[^\s?#]*)/.exec(u || ''); return m ? `https://ipfs.io/ipfs/${m[1]}` : /^https:\/\//.test(u || '') ? u : null; };
const safeUrl = (u) => { try { const x = new URL(/^https?:/.test(u) ? u : `https://${u}`); return /^https?:$/.test(x.protocol) ? x.href.slice(0, 300) : null; } catch { return null; } };
export async function describe(c, uri) {
  // Only read metadata from ordinary public hosts, never from an address inside our own network.
  const u = ipfs(uri); if (!u || !/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}\//i.test(u) || /(^|\.)(internal|local|localhost)$/i.test(new URL(u).hostname)) return;
  const r = await fetch(u, { signal: AbortSignal.timeout(9000), redirect: 'error' }); if (!r.ok || Number(r.headers.get('content-length')) > 60_000) return;
  const j = JSON.parse((await r.text()).slice(0, 60_000));
  c.img ||= ipfs(j.image); c.about = String(j.description || '').slice(0, 600); c.x = j.twitter ? safeUrl(j.twitter) : null; c.web = j.website ? safeUrl(j.website) : null; c.tg = j.telegram ? safeUrl(j.telegram) : null; c.told = true;
}
const naming = queue(400);

/* ---------- events from the feed ---------- */
let tell = () => {}; export const onChange = (f) => { tell = f; };
const seen = new Set();
export function take(list, sig) {
  if (seen.has(sig)) return; seen.add(sig); if (seen.size > 6000) seen.delete(seen.values().next().value);
  for (const { kind, e } of list) {
    if (kind === 'create') {
      if (String(e.quoteMint) !== PUMP) continue;
      const c = add(String(e.mint), { name: e.name, symbol: e.symbol, born: Date.now(), sure: true, by: String(e.user), maker: String(e.user), cut: Number(e.creatorFeeBps || 0) / 1e4, holder: Boolean(e.isHolderReward), vq: Number(e.virtualQuoteReserves) / D6, vt: Number(e.virtualTokenReserves) / D6 });
      if (c.vt) c.price = c.vq / c.vt; c.uri = e.uri; trail(c); naming(() => describe(c, e.uri)).catch(() => {}).finally(() => shown(c) && tell('coin', slim(c)));
    } else if (kind === 'trade') {
      if (String(e.quoteMint) !== PUMP) continue;
      const m = String(e.mint), c = coins.get(m) || add(m), vq = Number(e.virtualQuoteReserves) / D6, vt = Number(e.virtualTokenReserves) / D6;
      c.vq = vq; c.vt = vt; if (vt) c.price = vq / vt; c.progress = Math.max(0, Math.min(1, 1 - Number(e.realTokenReserves) / D6 / CURVE)); c.real = Number(e.realQuoteReserves) / D6; c.liq = c.real * usd.pump;
      if (Number(e.holderRewardsBps)) { c.holder = true; c.cut = Number(e.holderRewardsBps) / 1e4; }
      trade(c, { b: e.isBuy, q: Number(e.quoteAmount) / D6, n: Number(e.tokenAmount) / D6, w: String(e.user), r: Number(e.holderRewards || 0) / D6, x: sig });
      if (!c.name) naming(() => fill(c)).catch(() => {});
    } else if (kind === 'buy' || kind === 'sell') {
      const m = pools.get(String(e.pool)), c = m && coins.get(m); if (!c) continue;
      const b = kind === 'buy', q = Number(b ? e.userQuoteAmountIn : e.userQuoteAmountOut) / D6, n = Number(b ? e.baseAmountOut : e.baseAmountIn) / D6, pb = Number(e.poolBaseTokenReserves), pq = Number(e.poolQuoteTokenReserves) + Number(e.virtualQuoteReserves || 0);
      if (pb > 0 && pq > 0) { c.price = pq / pb; c.liq = (Number(e.poolQuoteTokenReserves) / D6) * usd.pump * 2; }
      trade(c, { b, q, n, w: String(e.user), r: Number(e.holderRewards || 0) / D6, x: sig });
    } else if (kind === 'complete') { const c = coins.get(String(e.mint)); if (c) { c.progress = 1; c.done = true; tell('coin', slim(c)); } }
    else if (kind === 'payout') { if (String(e.quoteMint) !== PUMP) continue; const c = coins.get(String(e.mint)), p = { t: Date.now(), q: Number(e.total) / D6, n: Number(e.recipients), x: sig }; paid.push(p); while (paid.length > 5000) paid.shift(); if (c) { c.pays.unshift(p); c.pays.length = Math.min(c.pays.length, 40); if (shown(c)) tell('pay', { m: c.mint, ...p }); } }
  }
}
export const paid = [];
function trade(c, x) {
  if (!(x.q > 0) || !(x.n > 0)) return;
  x.t = Date.now(); c.bump = x.t; c.trades.unshift(x); if (c.trades.length > 120) c.trades.pop(); c.vol += x.q * usd.pump; c.tx++; trail(c);
  if (shown(c) && c.name) tell('trade', { m: c.mint, ...x, p: c.price, g: c.progress, d: c.grad });
}
async function fill(c) { // a coin we met through a trade, before any index knew it
  if (c.name) return;
  const a = (await rpc('getAccountInfo', [c.mint, { encoding: 'jsonParsed' }])).value, md = a?.data?.parsed?.info?.extensions?.find((e) => e.extension === 'tokenMetadata')?.state;
  if (!md) return; c.name = md.name; c.symbol = md.symbol; await describe(c, md.uri).catch(() => {}); if (shown(c)) tell('coin', slim(c));
}

/* ---------- what pages get ---------- */
const r = (n, d = 6) => (n ? Number(n.toPrecision(d)) : 0);
export function change(c) { const l = c.trail, day = Date.now() - 864e5; if (c.day0 > 0) return (c.price / c.day0 - 1) * 100; if (c.vt && c.born > day && !c.grad) { if (start.p) return (c.price / start.p - 1) * 100; } return l.length > 1 && l[0][0] < Date.now() - 36e5 ? (c.price / l[0][1] - 1) * 100 : null; }
export const slim = (c) => ({ m: c.mint, n: c.name, s: c.symbol, i: c.img, j: c.alt && c.alt !== c.img ? c.alt : undefined, b: c.born, z: c.sure || undefined, c: c.cut, h: c.holder, g: r(c.progress, 4), d: c.grad, p: r(c.price, 8), v: Math.round(c.vol), l: Math.round(c.liq || 0), x: c.tx, u: c.bump, e: here.has(c.mint) || undefined, q: change(c) === null ? null : r(change(c), 4), k: c.trail.filter((_, i, a) => i % Math.ceil(a.length / 40) === 0 || i === a.length - 1).map((x) => [Math.round(x[0] / 1000), r(x[1], 4)]) });
export function board() {
  const all = [...coins.values()].filter((c) => shown(c) && c.name && c.pumpPair !== false && (c.holder || c.cut || c.vol > 0 || c.bump));
  const top = (f, n) => [...all].sort((a, b) => f(b) - f(a)).slice(0, n);
  const pick = new Set([...top((c) => c.bump, 60), ...top((c) => c.vol, 60), ...top((c) => c.born, 40), ...top((c) => (c.grad || c.done ? -1 : c.progress), 30), ...all.filter((c) => here.has(c.mint))]);
  const recent = all.flatMap((c) => c.trades.slice(0, 3).map((x) => ({ m: c.mint, ...x }))).sort((a, b) => b.t - a.t).slice(0, 20);
  return { usd, total: all.length, vol: Math.round(all.reduce((n, c) => n + c.vol, 0)), paid: Math.round(paid.reduce((n, p) => n + p.q, 0)), since: started, coins: [...pick].map(slim), recent };
}
const started = Date.now();

export async function detail(mint, on = () => {}) {
  if (!ADDRESS.test(mint)) return null;
  let c = coins.get(mint);
  if (!c || !c.by) { // any $PUMP-paired coin opens by address, even one the board hasn't met
    const key = P.bondingCurvePda(new w.PublicKey(mint)), [a] = await accounts([key]); if (!a) return null;
    const b = SDK.decodeBondingCurve(a); if (String(b.quoteMint) !== PUMP) return null;
    c = add(mint); applyCurve(c, b); await fill(c).catch(() => {});
    if (b.complete) { c.grad = true; c.pool ||= String(P.canonicalPumpPoolPdaWithQuote(new w.PublicKey(mint), PUMP_KEY)); pools.set(c.pool, mint); if (!c.price) await poolPrice(c).catch(() => {}); }
  }
  let old = [], holders = [], vault = null;
  const full = () => { const have = new Set(c.trades.map((x) => x.x)); return { usd, ...slim(c), about: c.about || '', links: { x: c.x, web: c.web, tg: c.tg }, by: c.maker || (c.holder ? null : c.by), hold: c.hold || null, split: c.split || null, vault, vq: c.vq, vt: c.vt, real: c.real, trades: [...c.trades, ...old.filter((x) => !have.has(x.x))].slice(0, 60), pays: c.pays, holders }; };
  const jobs = [
    cached(`v:${mint}`, 30_000, () => vaultOf(mint)).then((v) => { vault = v; }), enrich([c]),
    own ? cached(`h:${mint}`, 45_000, () => top(c)).then((v) => { holders = v; }) : null,
    cached(`i:${mint}`, 300_000, () => gecko(`tokens/${mint}/info`, true)).then((info) => { const a = info?.data?.attributes; if (!a) return; c.hold = a.holders?.count || c.hold; c.split = a.holders?.distribution_percentage || null; c.about ||= String(a.description || '').slice(0, 600); c.x ||= a.twitter_handle ? safeUrl(`https://x.com/${a.twitter_handle}`) : null; c.web ||= a.websites?.[0] ? safeUrl(a.websites[0]) : null; if (/^https:/.test(a.image_url || '')) c.img ||= a.image_url; }),
    cached(`t:${mint}`, 30_000, () => past(c)).then((v) => { old = v; }),
  ].filter(Boolean).map((p) => p.then(() => on(full())).catch((e) => console.warn('detail', e.message)));
  Promise.all(jobs).then(() => on({ ...full(), all: true })); return full();
}
async function poolPrice(c) {
  const p = new w.PublicKey(c.pool), at = (m) => T.getAssociatedTokenAddressSync(m, p, true, T22), [b, q] = await accounts([at(new w.PublicKey(c.mint)), at(PUMP_KEY)]), n = Number(tokenAmount(b));
  if (n > 0) { c.price = Number(tokenAmount(q)) / n; c.liq = (Number(tokenAmount(q)) / D6) * usd.pump * 2; }
}
async function past(c) {
  const pool = c.gt || c.pool || c.curve, j = await gecko(`pools/${pool}/trades`, true);
  return (j.data || []).slice(0, 60).map(({ attributes: a }) => { const b = a.to_token_address === c.mint, q = Number(b ? a.from_token_amount : a.to_token_amount), n = Number(b ? a.to_token_amount : a.from_token_amount), pump = (b ? a.from_token_address : a.to_token_address) === PUMP; return { t: Date.parse(a.block_timestamp), b, q: pump ? q : Number(a.volume_in_usd) / (usd.pump || 1), n, w: a.tx_from_address, r: c.holder ? q * c.cut : 0, x: a.tx_hash }; });
}
async function top(c) {
  const l = (await rpc('getTokenLargestAccounts', [c.mint, { commitment: 'confirmed' }])).value.filter((a) => a.uiAmount > 0).slice(0, 20), got = await accounts(l.map((a) => a.address));
  return l.map((a, i) => { const o = got[i] && String(new w.PublicKey(got[i].data.subarray(32, 64))); return { w: o, s: a.uiAmount / SUPPLY, k: o === c.curve ? 'curve' : o === c.pool ? 'pool' : undefined }; });
}
async function vaultOf(mint) { // everything waiting to be paid to holders, wherever Pump is keeping it
  const m = new w.PublicKey(mint), h = P.holderRewardsPda(m), ata = (o) => T.getAssociatedTokenAddressSync(PUMP_KEY, o, true, T22), [a, b, c] = await accounts([ata(P.creatorVaultPda(h)), ata(h), P.bondingCurvePda(m)]);
  return (Number(tokenAmount(a)) + Number(tokenAmount(b)) + (c ? Number(SDK.decodeBondingCurve(c).creatorFee || 0) : 0)) / D6;
}
const FRAMES = { 1: 'minute?aggregate=1', 5: 'minute?aggregate=5', 15: 'minute?aggregate=15', 60: 'hour?aggregate=1' };
export async function candles(mint, iv) {
  const c = coins.get(mint); if (!c || !FRAMES[iv]) return [];
  const pool = c.gt || c.pool || c.curve;
  const list = await cached(`c:${mint}:${iv}`, iv === '1' ? 25_000 : 60_000, async () => {
    const j = await gecko(`pools/${pool}/ohlcv/${FRAMES[iv]}&limit=500&currency=token&token=base`, true);
    return (j.data?.attributes?.ohlcv_list || []).map(([t, o, h, l, k, v]) => [t, o, h, l, k, v]).sort((a, b) => a[0] - b[0]).filter((x, i, a) => !i || x[0] > a[i - 1][0]);
  }).catch(() => []);
  if (iv === '60' && list.length > 1) { const d = list.filter((x) => x[0] * 1000 > Date.now() - 864e5)[0]; if (d) c.day0 = d[1]; }
  if (list.length) return list;
  const s = iv * 60, m = new Map(); // too new for any index: draw it from the trades we saw
  for (const x of [...c.trades].reverse()) { const t = Math.floor(x.t / 1000 / s) * s, p = x.q / x.n, k = m.get(t); if (!k) m.set(t, [t, p, p, p, p, x.q]); else { k[2] = Math.max(k[2], p); k[3] = Math.min(k[3], p); k[4] = p; k[5] += x.q; } }
  return [...m.values()];
}

/* ---------- which coins were launched here ---------- */
// Launches carry a marker address nobody controls, so the list survives restarts without a database.
export const MARK = w.PublicKey.findProgramAddressSync([Buffer.from('pumpchain')], w.SystemProgram.programId)[0];
export async function remember() {
  const sigs = (await rpc('getSignaturesForAddress', [String(MARK), { limit: 200, commitment: 'confirmed' }])).filter((s) => !s.err);
  for (const { signature, blockTime } of sigs) {
    if (seen.has(`h${signature}`)) continue;
    const t = await rpc('getTransaction', [signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]).catch(() => null); if (!t) continue;
    seen.add(`h${signature}`);
    for (const { kind, e } of readLogs(t.meta?.logMessages)) if (kind === 'create' && String(e.quoteMint) === PUMP) { const m = String(e.mint); here.add(m); const c = add(m, { name: e.name, symbol: e.symbol, maker: String(e.user), born: (blockTime || 0) * 1000 || Date.now() }); describe(c, e.uri).catch(() => {}); }
  }
}
export const markHere = (m) => here.add(m);

const USDC = new w.PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
export async function wallet(address, extra = []) {
  const me = new w.PublicKey(address), list = [...new Set([...extra, ...[...coins.values()].sort((a, b) => b.vol - a.vol).filter((c) => c.holder).map((c) => c.mint)])].slice(0, own ? 150 : 37);
  const got = await accounts([me, T.getAssociatedTokenAddressSync(USDC, me, true), T.getAssociatedTokenAddressSync(PUMP_KEY, me, true, T22), ...list.map((m) => T.getAssociatedTokenAddressSync(new w.PublicKey(m), me, true, T22))]);
  const have = {}; list.forEach((m, i) => { const n = Number(tokenAmount(got[i + 3])) / D6; if (n > 0) have[m] = n; });
  return { sol: (got[0]?.lamports || 0) / 1e9, usdc: Number(tokenAmount(got[1])) / D6, pump: Number(tokenAmount(got[2])) / D6, have };
}

// The feed follows coins that pay holders first, then the busiest of the rest.
let open = null; export const looking = (mint) => { open = mint; refollow(); };
export function refollow() { const l = [...coins.values()].filter((c) => c.name && shown(c)).sort((a, b) => (b.holder ? 1 : 0) - (a.holder ? 1 : 0) || Math.max(b.bump, b.born) - Math.max(a.bump, a.born)).slice(0, 30).map((c) => c.mint); watch([...new Set([...(open ? [open] : []), ...l])]); }
