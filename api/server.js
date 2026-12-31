import http from 'node:http';
import { wait, bad, cached } from './lib/util.js';
import { feed, listen, ADDRESS } from './lib/chain.js';
import * as M from './lib/market.js';
import * as X from './lib/trade.js';

const SITE = (process.env.SITE_URL || 'https://pumpchain-qrkk.onrender.com').replace(/\/$/, '');
const live = new Set();
M.onChange((kind, x) => { const s = `event: ${kind}\ndata: ${JSON.stringify(x)}\n\n`; for (const r of live) r.write(s); });

const hits = new Map(); setInterval(() => hits.clear(), 60_000).unref();
const limit = (ip, what, n) => { const k = `${ip} ${what}`, v = (hits.get(k) || 0) + 1; hits.set(k, v); if (v > n) throw bad('Slow down a little and try again in a minute.', 429); };
const read = (req, max) => new Promise((ok, no) => { const b = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > max) { no(bad('That’s too big.', 413)); req.destroy(); } else b.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(b).toString() || '{}')); } catch { no(bad('Bad request.')); } }); req.on('error', no); });

const GET = [
  [/^\/healthz$/, () => ({ ok: true, coins: M.count(), feed, live: live.size, usd: M.usd })],
  [/^\/api\/board$/, () => cached('board', 1500, async () => M.board()), 60],
  [/^\/api\/coin\/(\w+)$/, async (m) => (await M.detail(m)) || Promise.reject(bad('That coin isn’t paired with $PUMP on Pump.', 404)), 60],
  [/^\/api\/candles\/(\w+)\/(1|5|15|60)$/, (m, iv) => M.candles(m, iv), 60],
  [/^\/api\/wallet\/(\w+)$/, (a) => { if (!ADDRESS.test(a)) throw bad('Unknown wallet.'); return cached(`w:${a}`, 2500, () => M.wallet(a), 1); }, 40],
  [/^\/api\/tx\/(\w+)$/, (s) => X.status(s), 90],
  [/^\/api\/terms$/, () => X.terms(), 30],
];
const POST = { '/api/quote': [X.quote, 60, 4e3], '/api/trade': [X.trade, 20, 4e3], '/api/upload': [(b) => X.upload(b, SITE), 6, 7.5e6], '/api/launch': [X.launch, 10, 4e3], '/api/send': [X.send, 20, 8e3] };

http.createServer(async (req, res) => {
  const { pathname: path } = new URL(req.url, 'http://x'), ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', 'content-type'); res.setHeader('access-control-max-age', '86400'); res.setHeader('x-content-type-options', 'nosniff');
  const out = (code, body) => { if (res.headersSent) return; res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if (path === '/api/stream') {
      if (live.size > 2000) throw bad('Too many viewers right now.', 503);
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' }); res.write(`retry: 4000\nevent: usd\ndata: ${JSON.stringify(M.usd)}\n\n`); live.add(res); req.on('close', () => live.delete(res)); return;
    }
    if (req.method === 'POST' && POST[path]) { const [f, n, max] = POST[path]; limit(ip, path, n); return out(200, await f(await read(req, max))); }
    if (req.method === 'GET') for (const [re, f, n] of GET) { const m = re.exec(path); if (m) { if (n) limit(ip, String(re), n); return out(200, await f(...m.slice(1))); } }
    out(404, { error: 'Not found.' });
  } catch (e) { if (!e.say) console.error(path, e.message, e.detail || ''); out(e.say ? e.status : 502, { error: e.say ? e.message : 'Solana is slow to answer right now. Try again in a moment.' }); }
}).listen(process.env.PORT || 8300, () => console.log('PumpChain API up'));

const every = async (ms, f, name) => { for (;;) { try { await f(); } catch (e) { console.error(name, e.message); } await wait(ms); } };
listen(M.take);
every(25_000, M.discover, 'discover'); every(20_000, () => M.curves(), 'curves'); every(600_000, M.remember, 'remember');
every(300_000, async () => { const t = await X.terms(); M.start.p = t.vq / t.vt; }, 'terms');
setInterval(() => { const s = `event: usd\ndata: ${JSON.stringify(M.usd)}\n\n`; for (const r of live) r.write(s); }, 25_000);
process.on('unhandledRejection', (e) => console.error('unhandled', e?.message));
