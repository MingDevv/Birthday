// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createUi, splitGraphemes } from '../src/app/ui/ui.js';

let root; let ui;
beforeEach(() => { document.body.innerHTML = ''; root = document.createElement('div'); document.body.append(root); ui = createUi(root); });
afterEach(() => { vi.useRealTimers(); });

const press = (el, type) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 1, clientY: 1 }));

describe('write', () => {
  it('splits Thai graphemes', () => {
    expect(splitGraphemes('ที่')).toEqual(['ที่']);
    expect(splitGraphemes('ดาว').length).toBe(3);
  });
  it('one span per grapheme', () => {
    const el = document.createElement('div'); root.append(el);
    ui.write(el, ['ที่'], { cps: 1000 });
    expect(el.querySelectorAll('.g').length).toBe(1);
  });
  it('completes on tap', async () => {
    const el = document.createElement('div'); root.append(el);
    const p = ui.write(el, ['สุขสันต์วันเกิด', 'ข้าวหอม'], { cps: 1 });
    press(document.body, 'pointerdown');
    await p;
    expect([...el.querySelectorAll('.g')].every((g) => g.classList.contains('on'))).toBe(true);
    expect(el.textContent).toContain('ข้าวหอม');
  });
});

describe('hold', () => {
  it('fires onDone after duration', () => {
    vi.useFakeTimers();
    const onDone = vi.fn(); const onProgress = vi.fn();
    const h = ui.hold({ label: 'กดค้าง', duration: 1.5, onDone, onProgress });
    press(h.el, 'pointerdown');
    expect(h.pressed).toBe(true);
    vi.advanceTimersByTime(1600);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalled();
  });
  it('resets on early release', () => {
    vi.useFakeTimers();
    const onDone = vi.fn(); const onProgress = vi.fn();
    const h = ui.hold({ label: 'กดค้าง', duration: 1.5, onDone, onProgress });
    press(h.el, 'pointerdown');
    vi.advanceTimersByTime(500);
    press(window, 'pointerup');
    expect(h.pressed).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(onDone).not.toHaveBeenCalled();
    expect(onProgress.mock.calls.at(-1)[0]).toBe(0);
  });
});

describe('say', () => {
  it('shows one line', () => {
    ui.say('บรรทัดแรก\nบรรทัดสอง');
    const b = root.querySelector('.cat-bubble');
    expect(b.textContent).toBe('บรรทัดแรก บรรทัดสอง');
  });
});
