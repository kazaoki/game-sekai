// 保存（IndexedDB）。使えない環境では、そのページを開いている間だけ覚えておく
const NAME = 'planet-journal';
let db = null;
const mem = { meta: new Map(), finds: new Map() };

export function openStore() {
  return new Promise(resolve => {
    let req;
    try { req = indexedDB.open(NAME, 1); } catch { return resolve(false); }
    req.onupgradeneeded = () => { req.result.createObjectStore('meta'); req.result.createObjectStore('finds', { keyPath: 'id' }); };
    req.onsuccess = () => { db = req.result; resolve(true); };
    req.onerror = req.onblocked = () => resolve(false);
  });
}

function run(store, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode), req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const loadSave = async () => db ? run('meta', 'readonly', s => s.get('save')) : mem.meta.get('save');
export const putSave = async v => { db ? await run('meta', 'readwrite', s => s.put(v, 'save')) : mem.meta.set('save', v); };
export const loadFinds = async () => db ? run('finds', 'readonly', s => s.getAll()) : [...mem.finds.values()];
export const putFind = async v => { db ? await run('finds', 'readwrite', s => s.put(v)) : mem.finds.set(v.id, v); };
export const clearFinds = async () => { db ? await run('finds', 'readwrite', s => s.clear()) : mem.finds.clear(); };
// 地球で撮った写真。16枚までなので、まとめて1つの記録にする
export const loadShots = async () => (db ? await run('meta', 'readonly', s => s.get('shots')) : mem.meta.get('shots')) || [];
export const putShots = async v => { db ? await run('meta', 'readwrite', s => s.put(v, 'shots')) : mem.meta.set('shots', v); };
