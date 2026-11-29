const KEYS = { unlocked: 'khaohom.v2.unlocked', finished: 'khaohom.v2.finished' };

/** Per-device flags. Storage may be missing or throw (private mode); never crash. */
export function createProgress(storageIn) {
  let storage = null;
  try { storage = storageIn === undefined ? globalThis.localStorage : storageIn; } catch { storage = null; }
  const read = (k) => { try { return storage?.getItem(k) === '1'; } catch { return false; } };
  const write = (k, v) => { try { v ? storage?.setItem(k, '1') : storage?.removeItem(k); } catch { /* ignore */ } };
  const state = { unlocked: read(KEYS.unlocked), finished: read(KEYS.finished) };
  return {
    get unlocked() { return state.unlocked; },
    get finished() { return state.finished; },
    setUnlocked() { state.unlocked = true; write(KEYS.unlocked, true); },
    setFinished() { state.finished = true; write(KEYS.finished, true); },
    reset() { state.unlocked = false; state.finished = false; write(KEYS.unlocked, false); write(KEYS.finished, false); }
  };
}
