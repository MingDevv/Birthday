/** Query flags for QA and chapter jumping. */
export function parseFlags(search = '') {
  const p = new URLSearchParams(search);
  const ch = Number(p.get('ch'));
  return {
    ch: Number.isInteger(ch) && ch >= 1 && ch <= 7 ? ch : null,
    skipGate: p.get('skipgate') === '1',
    tier: p.get('tier') || null,
    fps: p.get('fps') === '1',
    noMic: p.get('nomic') === '1',
    qa: p.get('qa') === '1',
    nobloom: p.get('bloom') === '0',
    demo: p.get('demo') || null
  };
}
