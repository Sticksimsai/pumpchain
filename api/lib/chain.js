// Solana: account reads, sending, and a live feed of every trade on $PUMP-paired coins.
import { createRequire } from 'node:module';
import WebSocket from 'ws';
import { getJson, wait } from './util.js';

export const require = createRequire(import.meta.url);
export const w = require('@solana/web3.js'), P = require('@pump-fun/pump-sdk'), T = require('@solana/spl-token'), BN = require('bn.js');
export const PUMP = 'pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn', PUMP_KEY = new w.PublicKey(PUMP);
export const SDK = P.PUMP_SDK, T22 = T.TOKEN_2022_PROGRAM_ID;
export const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const own = process.env.SOLANA_RPC_URL;
const RPCS = [own, 'https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'].filter(Boolean);
const FINAL = new Set([-32002, -32003, -32602]); // a real answer, so asking someone else would only hide it
export async function rpc(method, params, timeout = 9000) {
  let last;
  for (const url of RPCS) {
    try {
      const j = await getJson(url, { body: { jsonrpc: '2.0', id: 1, method, params }, timeout });
      if (j.error) throw Object.assign(new Error(j.error.message), { rpc: j.error.code, data: j.error.data });
      return j.result;
    } catch (e) { if (FINAL.has(e.rpc)) throw e; last = e; }
  }
  throw last;
}
export async function accounts(keys) {
  const out = [];
  for (let i = 0; i < keys.length; i += 100) {
    const { value } = await rpc('getMultipleAccounts', [keys.slice(i, i + 100).map(String), { encoding: 'base64', commitment: 'confirmed' }]);
    out.push(...value.map((a) => a && { data: Buffer.from(a.data[0], 'base64'), owner: new w.PublicKey(a.owner), lamports: a.lamports, executable: a.executable }));
  }
  return out;
}
export const tokenAmount = (a) => (a && a.data.length >= 72 ? a.data.readBigUInt64LE(64) : 0n);

/* ---------- events ---------- */
const events = [];
const learn = (idl, names, decode) => { for (const e of idl.events) { const n = e.name[0].toLowerCase() + e.name.slice(1); if (names[n]) events.push([Buffer.from(e.discriminator).toString('hex'), names[n], decode[n]]); } };
learn(P.pumpIdl, { tradeEvent: 'trade', createEvent: 'create', completeEvent: 'complete', distributeFeeToHoldersEvent: 'payout' }, {
  tradeEvent: (b) => SDK.decodeTradeEventBc(b), createEvent: (b) => SDK.decodeCreateEventBc(b), completeEvent: (b) => SDK.decodeCompleteEventBc(b), distributeFeeToHoldersEvent: (b) => SDK.decodeDistributeFeeToHoldersEvent(b),
});
for (const [hex, kind, f] of [['67f4521f2cf57777', 'buy', 'decodeBuyEventAmm'], ['3e2f370aa503dc2a', 'sell', 'decodeSellEventAmm']]) events.push([hex, kind, (b) => SDK[f](b)]);
const BY = new Map(events.map(([hex, kind, f]) => [hex, { kind, f }]));
export const kinds = () => events.map((e) => e[1]);
export function readLogs(logs) {
  const out = [];
  for (const l of logs || []) {
    if (!l.startsWith('Program data: ')) continue;
    const b = Buffer.from(l.slice(14), 'base64'), k = BY.get(b.subarray(0, 8).toString('hex'));
    if (k) try { out.push({ kind: k.kind, e: k.f(b.subarray(8)) }); } catch { /* a layout we don't know yet */ }
  }
  return out;
}

/* ---------- live feed ---------- */
export const feed = { up: false, seen: 0, events: 0, last: 0, host: null };
const WSS = [process.env.SOLANA_WS_URL || (own && own.replace(/^http/, 'ws')), 'wss://api.mainnet-beta.solana.com', 'wss://solana-rpc.publicnode.com'].filter(Boolean);
export async function listen(on) {
  for (let n = 0; ; n++) {
    const url = WSS[n % WSS.length];
    await new Promise((done) => {
      let ws, beat, quiet; const end = () => { clearInterval(beat); clearInterval(quiet); feed.up = false; try { ws.terminate(); } catch { /* gone */ } done(); };
      try { ws = new WebSocket(url, { handshakeTimeout: 10_000 }); } catch { return end(); }
      let last = Date.now();
      ws.on('open', () => { ws.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'logsSubscribe', params: [{ mentions: [PUMP] }, { commitment: 'confirmed' }] })); beat = setInterval(() => ws.ping(), 20_000); });
      quiet = setInterval(() => { if (Date.now() - last > 90_000) end(); }, 15_000);
      ws.on('message', (m) => {
        last = Date.now(); let j; try { j = JSON.parse(m); } catch { return; }
        if (j.error) return end();
        if (j.id === 1) { feed.up = true; feed.host = new URL(url).host.replace(/^.*(helius|quiknode|alchemy).*$/, '$1'); return; }
        const v = j.params?.result?.value; if (!v || v.err) return;
        feed.seen++; const got = readLogs(v.logs); if (!got.length) return;
        feed.events += got.length; feed.last = Date.now(); try { on(got, v.signature); } catch (e) { console.error('event', e.message); }
      });
      ws.on('error', () => {}); ws.on('close', end);
    });
    await wait(Math.min(30_000, 1500 * (1 + (n % 6))));
  }
}
