// The live side of PumpChain, bundled to public/engine.js. Everything runs in the visitor's browser: no server, no keys.
import { Buffer } from 'buffer';
globalThis.Buffer ||= Buffer;
import { wait } from './util.js';
import { feed, listen, PUMP } from './chain.js';
import * as M from './market.js';
import * as X from './trade.js';

const every = async (ms, f, name) => { for (;;) { if (!document.hidden) try { await f(); } catch (e) { console.warn(name, e.message); } await wait(ms); } };
globalThis.ENGINE = {
  PUMP, feed, usd: M.usd, start: M.start, board: M.board, looking: M.looking, detail: M.detail, candles: M.candles, wallet: M.wallet, slim: (m) => { const c = M.get(m); return c && M.slim(c); },
  quote: X.quote, trade: X.trade, launch: X.launch, mintKey: X.mintKey, upload: X.upload, store: X.store, send: X.send, status: X.status, terms: X.terms,
  run(on, mine = []) {
    M.onChange(on); mine.forEach(M.markHere); listen(M.take);
    every(300_000, async () => { const t = await X.terms(); M.start.p = t.vq / t.vt; on('terms', t); }, 'terms');
    // on a coin's own page its chart and trades go first
    setTimeout(() => every(45_000, async () => { await M.discover(); M.refollow(); }, 'discover'), /coin/.test(location.href) ? 9000 : 0); setTimeout(M.refollow, 5000); setTimeout(M.refollow, 9000);
    setTimeout(() => every(60_000, async () => { await M.curves(); await M.enrich(); M.refollow(); on('board'); }, 'curves'), 20_000);
    if (globalThis.PUMPCHAIN?.rpc) every(600_000, M.remember, 'remember');
  },
};
globalThis.dispatchEvent(new Event('engine'));
