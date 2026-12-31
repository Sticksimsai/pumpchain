// Solana: account reads, sending, and a live feed of every trade on $PUMP-paired coins.
import * as w from '@solana/web3.js';
import * as P from '@pump-fun/pump-sdk';
import * as T from '@solana/spl-token';
import BN from 'bn.js';
import { getJson, wait } from './util.js';

export { w, P, T, BN };
export const PUMP = 'pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn', PUMP_KEY = new w.PublicKey(PUMP);
export const SDK = P.PUMP_SDK, T22 = T.TOKEN_2022_PROGRAM_ID;
export const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const own = globalThis.PUMPCHAIN?.rpc || '';
const RPCS = [own, 'https://solana-rpc.publicnode.com'].filter(Boolean);
const FINAL = new Set([-32002, -32003, -32602]); // a real answer, so asking someone else would only hide it
export async function rpc(method, params, timeout = 9000) {
  let last;
  for (const url of RPCS) {
    try {
      const j = await getJson(url, { body: { jsonrpc: '2.0', id: 1, method, params }, timeout });
      if (j.error) throw Object.assign(new Error(j.error.message), { rpc: j.error.code, data: j.error.data });
      return j.result;
    } catch (e) { if (FINAL.has(e.rpc)) throw e; last = e; if (e.code === 429 && !own) { await wait(1200); try { const j = await getJson(url, { body: { jsonrpc: '2.0', id: 1, method, params }, timeout }); if (!j.error) return j.result; } catch (again) { last = again; } } }
  }
  throw last;
}
// The free public node only takes small batches, so reads are split up and spaced out. With your own node they go in one call.
let batch = own ? 100 : 10;
export async function accounts(keys) {
  const out = [];
  while (out.length < keys.length) {
    const part = keys.slice(out.length, out.length + batch).map(String); let r;
    try { r = await rpc('getMultipleAccounts', [part, { encoding: 'base64', commitment: 'confirmed' }]); }
    catch (e) { if (e.code === 403 && part.length > 3) { batch = Math.max(3, Math.floor(part.length / 2)); await wait(400); continue; } throw e; }
    out.push(...r.value.map((a) => a && { data: Buffer.from(a.data[0], 'base64'), owner: new w.PublicKey(a.owner), lamports: a.lamports, executable: a.executable }));
    if (out.length < keys.length && !own) await wait(150);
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

/* ---------- live feed ----------
   Follows the coins on the board one by one. Following $PUMP itself would be about 100 messages a second, nearly all of it noise. */
export const feed = { up: false, seen: 0, events: 0, last: 0, following: 0 };
let follow = () => {}, wanted = [];
export const watch = (mints) => { wanted = mints; follow(); };
const WSS = [own && own.replace(/^http/, 'ws'), 'wss://solana-rpc.publicnode.com'].filter(Boolean);
export async function listen(on) {
  for (let round = 0; ; round++) {
    const url = WSS[round % WSS.length];
    await new Promise((done) => {
      let ws, quiet, over, n = 1; const subs = new Map(), asked = new Map(); const end = () => { if (over) return; over = true; clearInterval(quiet); feed.up = false; follow = () => {}; try { ws.close(); } catch { /* gone */ } done(); };
      try { ws = new WebSocket(url); } catch { return end(); }
      let last = Date.now();
      const send = (method, params, mint) => { const id = n++; if (mint) asked.set(id, mint); ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params })); };
      const sync = () => { if (ws.readyState !== 1) return; const want = new Set(wanted), have = new Set([...subs.keys(), ...asked.values()]); for (const m of want) if (!have.has(m)) send('logsSubscribe', [{ mentions: [m] }, { commitment: 'confirmed' }], m); for (const [m, id] of subs) if (!want.has(m)) { send('logsUnsubscribe', [id]); subs.delete(m); } feed.following = want.size; };
      ws.onopen = () => { follow = sync; sync(); };
      quiet = setInterval(() => { if (Date.now() - last > 180_000) end(); }, 15_000);
      ws.onmessage = ({ data }) => {
        last = Date.now(); let j; try { j = JSON.parse(data); } catch { return; }
        if (j.id) { const m = asked.get(j.id); asked.delete(j.id); if (m && !j.error) { subs.set(m, j.result); feed.up = true; } return; }
        const v = j.params?.result?.value; if (!v || v.err) return;
        feed.seen++; const got = readLogs(v.logs); if (!got.length) return;
        feed.events += got.length; feed.last = Date.now(); try { on(got, v.signature); } catch (e) { console.warn('event', e.message); }
      };
      ws.onerror = end; ws.onclose = end;
    });
    await wait(Math.min(30_000, 1500 * (1 + (round % 6))));
  }
}
