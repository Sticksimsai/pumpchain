// Quotes, trades and launches. Everything is built here, rehearsed against the live chain, and signed only by the visitor's wallet.
import bs58 from 'bs58';
import { ed25519 as ed } from '@noble/curves/ed25519';
import { sha512 } from '@noble/hashes/sha2';
import { getJson, cached, bad } from './util.js';
import { w, P, SDK, T, BN, T22, PUMP, PUMP_KEY, ADDRESS, rpc, accounts, tokenAmount } from './chain.js';
import * as M from './market.js';

const SOL = 'So11111111111111111111111111111111111111112', USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const PAY = { PUMP: [PUMP, 6], SOL: [SOL, 9], USDC: [USDC, 6] };
const PRICE = 150_000; // priority fee, micro-lamports per compute unit
const jup = (path, body) => getJson(`https://api.jup.ag/swap/v1/${path}`, { body, timeout: 12_000 });
const pending = new Map();
const hold = (x) => { const now = Date.now(); for (const [k, p] of pending) if (p.until < now) pending.delete(k); if (pending.size > 1000) throw bad('Very busy right now. Try again in a minute.', 503); const id = String(Math.random()).slice(2) + now; pending.set(id, { until: now + 300_000, ...x }); return id; };
const b64 = (tx) => Buffer.from(tx.serialize()).toString('base64');
const key = (a) => { if (!ADDRESS.test(a || '')) throw bad('Connect a wallet first.'); return new w.PublicKey(a); };

/* ---------- pump settings ---------- */
export const settings = () => cached('settings', 60_000, async () => {
  const [g, q, f] = await accounts([P.GLOBAL_PDA, P.QUOTE_CONTROL_PDA, P.PUMP_FEE_CONFIG_PDA]);
  return { global: SDK.decodeGlobal(g), quoteControl: q ? SDK.decodeQuoteControl(q) : null, feeConfig: f ? SDK.decodeFeeConfig(f) : null };
});
async function curveState(mint, user) {
  const m = new w.PublicKey(mint), pda = P.bondingCurvePda(m), baseAta = T.getAssociatedTokenAddressSync(m, pda, true, T22), [s, a] = await Promise.all([settings(), accounts([pda, m, baseAta, ...(user ? [T.getAssociatedTokenAddressSync(m, user, true, T22), T.getAssociatedTokenAddressSync(PUMP_KEY, user, true, T22)] : [])])]);
  if (!a[0]) throw bad('This coin isn’t on Pump.', 404);
  const bc = SDK.decodeBondingCurve(a[0]), prog = a[1].owner;
  return { ...s, m, bc, prog, base: new BN(tokenAmount(a[2]).toString()), mine: a[3] || null, pump: a[4] || null };
}

/* ---------- quotes ---------- */
function onCurve(s, side, raw) {
  const o = { global: s.global, feeConfig: s.feeConfig, mintSupply: s.bc.tokenTotalSupply, bondingCurve: s.bc, amount: new BN(String(raw)) };
  return side === 'buy' ? P.getBuyV3TokenAmountFromQuoteAmount({ ...o, curveBaseTokenBalance: s.base }) : P.getSellSolAmountFromTokenAmount(o);
}
const route = (from, to, raw, bps, more = '') => jup(`quote?inputMint=${from}&outputMint=${to}&amount=${raw}&slippageBps=${bps}${more}`);
function readAsk(b) {
  const side = b.side === 'sell' ? 'sell' : 'buy', pay = PAY[b.pay] ? b.pay : 'PUMP', [other, dec] = PAY[pay], amount = Number(b.amount), bps = Math.round(Math.min(50, Math.max(0.1, Number(b.slippage) || 2)) * 100);
  if (!ADDRESS.test(b.mint || '')) throw bad('Pick a coin first.');
  if (!(amount > 0) || amount > 1e12) throw bad('Enter an amount.');
  const d = side === 'buy' ? dec : 6, raw = BigInt(Math.floor(amount * 10 ** Math.min(d, 6))) * 10n ** BigInt(d - Math.min(d, 6));
  if (raw <= 0n) throw bad('That amount is too small.');
  return { side, pay, other, dec, raw, bps, mint: b.mint, from: side === 'buy' ? other : b.mint, to: side === 'buy' ? b.mint : other, outDec: side === 'buy' ? 6 : dec };
}
// How a trade gets done: straight on the curve in $PUMP, or through Jupiter for everything else.
async function plan(b, user) {
  const a = readAsk(b), s = await curveState(a.mint, user), curve = !s.bc.complete && String(s.bc.quoteMint) === PUMP;
  if (curve && a.pay === 'PUMP') { const out = onCurve(s, a.side, a.raw); return { a, s, via: 'curve', out: BigInt(out.toString()) }; }
  let q, why; try { q = await route(a.from, a.to, a.raw, a.bps); } catch (e) { why = e; }
  if (q && (!curve || Number(q.outAmount) > 0)) return { a, s, via: 'jupiter', q, out: BigInt(q.outAmount), impact: Number(q.priceImpactPct) || 0 };
  if (!curve) { if (s.bc.complete && why?.code === 400) throw bad('This coin is moving to its pool. Trading opens again in a moment.', 409); throw bad('No price for this coin right now. Try again in a moment.', 502); }
  // Too new for Jupiter: change the money first, then trade on the curve, in the same transaction.
  if (a.side === 'buy') { const leg = await route(a.other, PUMP, a.raw, a.bps, '&maxAccounts=22'), out = onCurve(s, 'buy', leg.otherAmountThreshold); return { a, s, via: 'both', q: leg, mid: BigInt(leg.otherAmountThreshold), out: BigInt(out.toString()) }; }
  const got = onCurve(s, 'sell', a.raw), least = (BigInt(got.toString()) * BigInt(10_000 - a.bps)) / 10_000n, leg = await route(PUMP, a.other, least, a.bps, '&maxAccounts=22');
  return { a, s, via: 'both', q: leg, mid: least, out: BigInt(leg.outAmount) };
}
const show = (p) => {
  const { a } = p, out = Number(p.out) / 10 ** a.outDec, paid = Number(a.raw) / 10 ** (a.side === 'buy' ? a.dec : 6), c = M.get(a.mint), rate = { PUMP: M.usd.pump, SOL: M.usd.sol, USDC: 1 }[a.pay];
  const spot = c?.price || 0, usdIn = a.side === 'buy' ? paid * rate : paid * spot * M.usd.pump, usdOut = a.side === 'buy' ? out * spot * M.usd.pump : out * rate;
  return { via: p.via, out, least: out * (1 - a.bps / 1e4), usd: a.side === 'buy' ? usdIn : usdOut, cost: usdIn > 0 && usdOut > 0 && spot ? Math.max(0, 1 - usdOut / usdIn) : null, slippage: a.bps / 100 };
};
export const quote = async (b) => show(await plan(b));

/* ---------- building ---------- */
const tables = async (list) => { const got = await accounts(list.map((k) => new w.PublicKey(k))); return list.map((k, i) => got[i] && new w.AddressLookupTableAccount({ key: new w.PublicKey(k), state: w.AddressLookupTableAccount.deserialize(got[i].data) })).filter(Boolean); };
const fresh = async () => (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value.blockhash;
const units = (n) => [w.ComputeBudgetProgram.setComputeUnitLimit({ units: n }), w.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRICE })];
const make = (payer, hash, ixs, lut) => new w.VersionedTransaction(new w.TransactionMessage({ payerKey: payer, recentBlockhash: hash, instructions: ixs }).compileToV0Message(lut));
const size = (t) => { try { return t.serialize().length; } catch { return 9999; } };
const ix = (x) => new w.TransactionInstruction({ programId: new w.PublicKey(x.programId), keys: x.accounts.map((k) => ({ pubkey: new w.PublicKey(k.pubkey), isSigner: k.isSigner, isWritable: k.isWritable })), data: Buffer.from(x.data, 'base64') });

function explain(err, logs = []) {
  const l = `${JSON.stringify(err)} ${logs.join(' ')}`;
  if (/AccountNotFound|InsufficientFundsForRent|InsufficientFundsForFee|insufficient lamports/i.test(l)) return bad('This wallet needs a little more SOL for network costs. Nothing was charged.');
  if (/insufficient funds|"Custom":1\}/i.test(l)) return bad('This wallet doesn’t have enough for that. Nothing was charged.');
  if (/TooMuchSolRequired|TooLittleSolReceived|SlippageToleranceExceeded|ExceededSlippage|slippage|6001|6002|6003|6042/i.test(l)) return bad('The price moved past your slippage. Try again, or allow a little more. Nothing was charged.');
  if (/BlockhashNotFound|blockhash not found|expired/i.test(l)) return bad('That took a little too long to sign. Try again. Nothing was charged.');
  return bad('Pump didn’t accept this one. Nothing was charged. Try again in a minute.', 502);
}
async function rehearse(tx, owner) {
  const { value: v } = await rpc('simulateTransaction', [tx, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed', ...(owner ? { accounts: { encoding: 'base64', addresses: [String(owner)] } } : {}) }], 15_000);
  if (v.err) { console.warn('rehearsal', JSON.stringify(v.err), (v.logs || []).filter((l) => /Error|error|fail/i.test(l)).slice(-4).join(' | ')); throw explain(v.err, v.logs); }
  return v;
}
async function curveIxs(s, user, side, amount, quoteAmount, bps) {
  const base = { bondingCurve: s.bc, mint: s.m, user, slippage: bps / 100, tokenProgram: s.prog, quoteTokenProgram: T22 };
  return side === 'buy' ? SDK.buyExactQuoteInV3Instructions({ ...base, associatedUserAccountInfo: s.mine, quoteAmount: new BN(String(quoteAmount)), amount: new BN(String(amount)) })
    : SDK.sellV3Instructions({ ...base, amount: new BN(String(amount)), quoteAmount: new BN(String(quoteAmount)) });
}
export async function trade(b) {
  const user = key(b.wallet), p = await plan(b, user), { a, s } = p; let tx;
  if (a.side === 'sell' && tokenAmount(s.mine) < a.raw) throw bad('You don’t hold that many.');
  if (a.side === 'buy' && a.pay === 'PUMP' && tokenAmount(s.pump) < a.raw) throw bad('You don’t have that much $PUMP. Pay with SOL instead, or enter less.');
  if (p.via === 'jupiter') {
    const r = await jup('swap', { quoteResponse: p.q, userPublicKey: String(user), wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: 'high' } } });
    if (!r.swapTransaction) throw bad('No route for this trade right now. Try again.', 502);
    tx = r.swapTransaction; await rehearse(tx);
  } else {
    let ixs, lut = [];
    if (p.via === 'curve') ixs = await curveIxs(s, user, a.side, a.side === 'buy' ? p.out : a.raw, a.side === 'buy' ? a.raw : p.out, a.bps);
    else {
      const r = await jup('swap-instructions', { quoteResponse: p.q, userPublicKey: String(user), wrapAndUnwrapSol: true }), leg = [...(r.setupInstructions || []), r.swapInstruction, ...(r.cleanupInstruction ? [r.cleanupInstruction] : [])].map(ix);
      lut = await tables(r.addressLookupTableAddresses || []);
      ixs = a.side === 'buy' ? [...leg, ...await curveIxs(s, user, 'buy', p.out, p.mid, a.bps)] : [...await curveIxs(s, user, 'sell', a.raw, onCurve(s, 'sell', a.raw), a.bps), ...leg];
    }
    const hash = await fresh(), first = make(user, hash, [...units(1_000_000), ...ixs], lut);
    if (size(first) > 1232) throw bad('This coin is too new to buy with that directly. Pay with $PUMP for now.');
    const sim = await rehearse(b64(first)); tx = b64(make(user, hash, [...units(Math.ceil((sim.unitsConsumed || 300_000) * 1.3) + 8000), ...ixs], lut));
  }
  return { id: hold({ owner: String(user), kind: 'trade' }), tx, ...show(p) };
}

/* ---------- launching ---------- */
const text = (v) => String(v ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim();
const link = (v, what) => { const t = text(v); if (!t) return ''; try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); if (u.protocol.startsWith('http') && u.hostname.includes('.')) return u.href.slice(0, 200); } catch { /* below */ } throw bad(`That ${what} link doesn’t look right.`); };
/* Pictures and token details live on Arweave: permanent, and free for small files (ArDrive Turbo, up to about 100 KB each).
   Each upload is an ANS-104 data item signed by a throwaway key, so no wallet prompt and no account. */
const utf = (x) => new TextEncoder().encode(x), sha384 = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-384', b)), join = (...a) => Buffer.concat(a.map((x) => Buffer.from(x)));
async function deep(x) {
  if (!Array.isArray(x)) return sha384(join(await sha384(utf(`blob${x.length}`)), await sha384(x)));
  let h = await sha384(utf(`list${x.length}`)); for (const y of x) h = await sha384(join(h, await deep(y))); return h;
}
const zig = (n) => { const o = []; let m = n * 2; do { let b = m & 127; m = Math.floor(m / 128); if (m) b |= 128; o.push(b); } while (m); return o; };
export async function store(data, type) {
  const k = w.Keypair.generate(), list = [['Content-Type', type], ['App-Name', 'PumpChain']].map(([a, b]) => [utf(a), utf(b)]);
  const tags = join(zig(list.length), ...list.flatMap(([a, b]) => [zig(a.length), a, zig(b.length), b]), [0]), le = (n) => { const b = Buffer.alloc(8); b.writeUInt32LE(n); return b; };
  const msg = await deep([utf('dataitem'), utf('1'), utf('2'), k.publicKey.toBytes(), new Uint8Array(), new Uint8Array(), tags, data]);
  const priv = await crypto.subtle.importKey('pkcs8', join(Buffer.from('302e020100300506032b657004220420', 'hex'), k.secretKey.slice(0, 32)), 'Ed25519', false, ['sign']).catch(() => null);
  const sig = priv ? new Uint8Array(await crypto.subtle.sign('Ed25519', priv, msg)) : ed.sign(msg, k.secretKey.slice(0, 32));
  const item = join([2, 0], sig, k.publicKey.toBytes(), [0, 0], le(list.length), le(tags.length), tags, data), id = Buffer.from(await crypto.subtle.digest('SHA-256', sig)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const r = await fetch('https://upload.ardrive.io/v1/tx', { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: item, signal: AbortSignal.timeout(30_000) }), t = await r.text();
  if (!r.ok) { console.warn('arweave', r.status, t.slice(0, 200)); throw bad('The picture couldn’t be stored just now. Nothing was charged. Try again in a minute.', 502); }
  return `https://arweave.net/${JSON.parse(t).id || id}`;
}
export async function upload(b, site) { // b.image: Uint8Array under 100 KB, b.type: its mime type
  const name = text(b.name), symbol = text(b.symbol).replace(/^\$/, '').toUpperCase(), description = text(b.about).slice(0, 500), twitter = link(b.x, 'X'), website = link(b.web, 'website'), telegram = link(b.tg, 'Telegram');
  if (!b.image?.length) throw bad('Add a picture first.');
  const image = await store(b.image, b.type), uri = await store(utf(JSON.stringify({ name, symbol, description, image, showName: true, createdOn: site, ...(twitter && { twitter }), ...(website && { website }), ...(telegram && { telegram }) })), 'application/json');
  return { uri, image };
}
const canLaunch = ({ global: g }) => g.isHolderRewardEnabled && g.creatorFeeConfigurable && g.createV2Enabled !== false;
export const terms = async () => { const s = await settings(), c = P.newBondingCurve(s.global, PUMP_KEY, s.quoteControl, new BN(100), true); return { open: Boolean(canLaunch(s)), maxCut: Math.min(300, Number(s.global.maxConfigurableCreatorFeeBps)) / 1e4, vq: Number(c.virtualQuoteReserves) / 1e6, vt: Number(c.virtualTokenReserves) / 1e6 }; };
// The coin's own key signs once, to create it, and is then forgotten. A chosen address comes as a plain curve scalar from vanity.js.
const N = ed.CURVE.n, num = (le) => BigInt(`0x${Buffer.from(le).reverse().toString('hex')}`), le32 = (n) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex').reverse();
export function mintKey(scalar) {
  if (!scalar) { const k = w.Keypair.generate(); return { publicKey: k.publicKey, sign: (m) => ed.sign(m, k.secretKey.slice(0, 32)) }; }
  const a = BigInt(scalar); if (!(a > 0n && a < N)) throw bad('That address didn’t come through right. Find another one.');
  const A = ed.ExtendedPoint.BASE.multiply(a).toRawBytes();
  return { publicKey: new w.PublicKey(A), sign(m) { const r = num(crypto.getRandomValues(new Uint8Array(64))) % N || 1n, R1 = ed.ExtendedPoint.BASE.multiply(r).toRawBytes(), h = num(sha512(join(R1, A, m))) % N; return new Uint8Array(join(R1, le32((r + h * a) % N))); } };
}
export async function launch(b) {
  const user = key(b.wallet), s = await settings(); if (!canLaunch(s)) throw bad('Pump has paused holder-paying launches for now. Try again later.', 503);
  const name = text(b.name), symbol = text(b.symbol).replace(/^\$/, '').toUpperCase(), cut = Math.round(Number(b.cut) * 100), spend = Number(b.buy) || 0;
  if (!name || Buffer.byteLength(name) > 32 || !symbol || Buffer.byteLength(symbol) > 10 || /\s/.test(symbol)) throw bad('Check the name and ticker.');
  if (!(cut >= 1 && cut <= Math.min(300, Number(s.global.maxConfigurableCreatorFeeBps)))) throw bad('Pick a holder cut between 0.01% and 3%.');
  if (!/^https:\/\/[\w./-]{10,80}$/.test(b.uri || '')) throw bad('Add a picture first.');
  if (!(spend >= 0 && spend < 1e9)) throw bad('Check the first buy.');
  const mint = mintKey(b.mintKey), creatorFeeBps = new BN(cut), ixs = [await SDK.createV2Instruction({ mint: mint.publicKey, name, symbol, uri: b.uri, creator: user, user, mayhemMode: false, holderReward: true, quoteMint: PUMP_KEY, quoteTokenProgram: T22, creatorFeeBps })];
  let got = 0;
  if (spend) {
    const raw = new BN(Math.floor(spend * 1e6)), [acc, sol] = await accounts([T.getAssociatedTokenAddressSync(PUMP_KEY, user, true, T22), user]), short = raw.sub(new BN(tokenAmount(acc).toString()));
    if (short.gtn(0)) { // not enough $PUMP yet, so change some SOL first
      if (b.swapped) throw bad('Your $PUMP is still on its way.', 425);
      let lamports = Math.ceil((Number(short) / 1e6) * (M.usd.pump / (M.usd.sol || 1)) * 1.02 * 1e9), q;
      if (!(lamports > 0)) throw bad('Prices are still loading. Try again in a moment.', 503);
      for (let i = 0; i < 3; i++) { q = await route(SOL, PUMP, lamports, 100); if (Number(q.otherAmountThreshold) >= Number(short)) break; lamports = Math.ceil(lamports * (Number(short) / Number(q.otherAmountThreshold)) * 1.004); }
      if ((sol?.lamports || 0) < lamports + 0.03e9) throw bad(`The first buy needs about ${((lamports + 0.03e9) / 1e9).toFixed(3)} SOL in this wallet, launch costs included. Nothing was charged.`);
      const r = await jup('swap', { quoteResponse: q, userPublicKey: String(user), wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: 'high' } } });
      await rehearse(r.swapTransaction); return { swap: { id: hold({ owner: String(user), kind: 'trade' }), tx: r.swapTransaction, sol: lamports / 1e9, pump: Number(q.outAmount) / 1e6 } };
    }
    const bc = P.newBondingCurve(s.global, PUMP_KEY, s.quoteControl, creatorFeeBps, true), out = P.getBuyV3TokenAmountFromQuoteAmount({ global: s.global, feeConfig: s.feeConfig, mintSupply: bc.tokenTotalSupply, bondingCurve: bc, amount: raw, curveBaseTokenBalance: bc.tokenTotalSupply });
    got = Number(out) / 1e6; const ata = T.getAssociatedTokenAddressSync(mint.publicKey, user, true, T22);
    ixs.push(T.createAssociatedTokenAccountIdempotentInstruction(user, ata, user, mint.publicKey, T22), await SDK.getBuyExactQuoteInV3InstructionRaw({ user, mint: mint.publicKey, spendableQuoteIn: raw, minTokensOut: out.muln(98).divn(100), tokenProgram: T22, quoteMint: PUMP_KEY, quoteTokenProgram: T22 }));
  }
  const hash = await fresh(), mark = w.SystemProgram.transfer({ fromPubkey: user, toPubkey: M.MARK, lamports: 0 });
  // Pack the most useful version that fits in one transaction.
  const pack = (n) => { const [lim, price] = units(n); for (const l of [[lim, price, ...ixs, mark], [price, ...ixs, mark], [lim, price, ...ixs], [lim, ...ixs], ixs]) { const t = make(user, hash, l); if (size(t) <= 1232) return [t, l]; } throw bad('Shorten the name or ticker a little so the first buy fits.'); };
  const [test] = pack(1_000_000), [bal] = await accounts([user]), sim = await rehearse(b64(test), user), after = sim.accounts?.[0]?.lamports, [tx, used] = pack(Math.ceil((sim.unitsConsumed || 400_000) * 1.3) + 10_000);
  return { id: hold({ owner: String(user), kind: 'launch', mint, ixs: used, name, symbol }), tx: b64(tx), mint: String(mint.publicKey), got, sol: after == null || !bal ? null : Math.max(0, bal.lamports - after) / 1e9 };
}

/* ---------- sending ---------- */
const same = (a, b) => a.programId.equals(b.programId) && Buffer.from(a.data).equals(Buffer.from(b.data)) && a.keys.length === b.keys.length && a.keys.every((x, i) => x.pubkey.equals(b.keys[i].pubkey));
export async function send({ id, tx }) {
  const p = pending.get(String(id)); if (!p || p.until < Date.now()) throw bad('This one expired. Start again. Nothing was charged.');
  let t; try { t = w.VersionedTransaction.deserialize(Buffer.from(String(tx), 'base64')); } catch { throw bad('Your wallet sent back something we couldn’t read. Nothing was charged.'); }
  if (String(t.message.staticAccountKeys[0]) !== p.owner) throw bad('That was signed by a different wallet. Nothing was charged.');
  if (p.mint) { // only add the coin's own signature to the launch we built
    const got = w.TransactionMessage.decompile(t.message).instructions; let i = 0; for (const x of got) if (i < p.ixs.length && same(x, p.ixs[i])) i++;
    const own = (x) => x.programId.equals(w.ComputeBudgetProgram.programId);
    if (i < p.ixs.length && p.ixs.filter((x) => !own(x)).some((x) => !got.some((y) => same(x, y)))) throw bad('Your wallet changed the launch. Nothing was charged.');
    t.addSignature(p.mint.publicKey, p.mint.sign(t.message.serialize()));
  }
  if (!t.signatures[0]?.some(Boolean)) throw bad('Your wallet didn’t sign it. Nothing was charged.');
  const sig = bs58.encode(t.signatures[0]);
  try { await rpc('sendTransaction', [b64(t), { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 5 }], 15_000); }
  catch (e) { if (!/already been processed/i.test(e.message)) { if (e.rpc) throw explain(e.message, e.data?.logs); /* the reply was lost, the chain decides */ } }
  if (p.mint) M.markHere(String(p.mint.publicKey));
  pending.delete(String(id)); return { sig, mint: p.mint && String(p.mint.publicKey) };
}
export async function status(sig) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig || '')) throw bad('Unknown transaction.');
  const v = (await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: true }])).value[0];
  if (!v) return { state: 'waiting' }; if (v.err) return { state: 'failed', why: explain(v.err).message.replace('Nothing was charged.', 'Only the network fee was used.') };
  return { state: ['confirmed', 'finalized'].includes(v.confirmationStatus) ? 'done' : 'waiting' };
}
