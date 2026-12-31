// Fetching with timeouts, a small cache that keeps the last good answer, and a polite queue.
const store = new Map(), busy = new Map();
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const bad = (m, status = 400) => Object.assign(new Error(m), { status, say: true });
export async function getJson(url, { body, headers, timeout = 9000 } = {}) {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw Object.assign(new Error(`${new URL(url).host} said ${r.status}`), { code: r.status, detail: (await r.text().catch(() => '')).slice(0, 300) });
  return r.json();
}
export async function cached(key, ttl, load, stale = 600_000) {
  const hit = store.get(key), now = Date.now();
  if (hit && now - hit.at < ttl) return hit.v;
  if (busy.has(key)) return busy.get(key);
  const p = (async () => {
    try { const v = await load(); store.delete(key); store.set(key, { v, at: Date.now() }); if (store.size > 1500) store.delete(store.keys().next().value); return v; }
    catch (e) { if (hit && now - hit.at < stale) return hit.v; throw e; } finally { busy.delete(key); }
  })();
  busy.set(key, p); return p;
}
// One at a time, `gap` apart. Things a visitor is waiting for jump ahead of background refreshes.
export function queue(gap) {
  const q = []; let on = false;
  const run = async () => { if (on) return; on = true; while (q.length) { const x = q.shift(); try { x.ok(await x.f()); } catch (e) { x.no(e); if (e.code === 429) await wait(gap * 6); } await wait(gap); } on = false; };
  return (f, first) => new Promise((ok, no) => { if (q.length > 60) return no(new Error('Too busy')); q[first ? 'unshift' : 'push']({ f, ok, no }); run(); });
}
