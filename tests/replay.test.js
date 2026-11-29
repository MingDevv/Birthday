// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createReplayMenu, shouldShowReplay } from '../src/app/ending/replayMenu.js';
import { createProgress } from '../src/app/core/progress.js';

const mapStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
const flags = { ch: null, demo: null };

describe('replay menu', () => {
  it('has 7 chapters + restart; picking chapter 4 calls onPick(4)', () => {
    const root = document.createElement('div'); document.body.append(root);
    const onPick = vi.fn();
    const m = createReplayMenu({ root, onPick });
    m.show();
    const buttons = root.querySelectorAll('button');
    expect(buttons.length).toBe(8);
    root.querySelector('[data-ch="4"]').click();
    expect(onPick).toHaveBeenCalledWith(4);
  });
  it('shows only after finishing, unlocked, with no chapter flag', () => {
    const s = mapStorage(); const p = createProgress(s);
    expect(shouldShowReplay(p, flags)).toBe(false);
    p.setUnlocked(); p.setFinished();
    expect(shouldShowReplay(createProgress(s), flags)).toBe(true);
    expect(shouldShowReplay(createProgress(s), { ch: 3, demo: null })).toBe(false);
  });
  it('hidden when storage throws', () => {
    const p = createProgress(bad);
    expect(shouldShowReplay(p, flags)).toBe(false);
  });
});
