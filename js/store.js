// 数据只存在这台设备的 IndexedDB 里
const open = () => new Promise((ok, no) => { const r = indexedDB.open('suri', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db;
const run = async (mode, f) => { db ||= await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
export const load = (k = 'state') => run('readonly', s => s.get(k));
export const save = (v, k = 'state') => run('readwrite', s => s.put(v, k));
export const drop = k => run('readwrite', s => s.delete(k));
// 只读记账本。它还不存在时绝不替它建库
export const ledger = () => new Promise(ok => {
  const r = indexedDB.open('yubai-ledger'); r.onupgradeneeded = () => r.transaction.abort(); r.onerror = e => { e.preventDefault(); ok(null); };
  r.onsuccess = () => { const d = r.result; try { const g = d.transaction('kv').objectStore('kv').get('state'); g.onsuccess = () => { ok(g.result || null); d.close(); }; g.onerror = () => { ok(null); d.close(); }; } catch { d.close(); ok(null); } };
});
