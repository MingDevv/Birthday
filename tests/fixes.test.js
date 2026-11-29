// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createProgress } from '../src/app/core/progress.js';
import { createDirector } from '../src/app/core/director.js';
import { saveCertificateFile } from '../src/app/ending/certificate.js';
import { createSfx } from '../src/app/audio/sfx.js';
import { ensureTilt } from '../src/app/chapters/ch3Sky.js';
import { syncPixelRatio } from '../src/app/core/pixelRatio.js';
import { keypad } from '../src/app/chapters/ch1Gift.js';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('review fixes', () => {
  it('progress survives a localStorage getter that throws (Safari blocked cookies)', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
    try {
      expect(() => createProgress()).not.toThrow();
      expect(createProgress().unlocked).toBe(false);
    } finally { if (desc) Object.defineProperty(globalThis, 'localStorage', desc); }
  });

  it('director keeps going when a chapter throws', async () => {
    const log = [];
    const chapters = [1, 2, 3].map((id) => ({ id, run: async () => { log.push(id); if (id === 2) throw new Error('boom'); }, dispose() {} }));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await createDirector({ chapters, ctx: {} }).start();
    expect(log).toEqual([1, 2, 3]);
    expect(err).toHaveBeenCalled();
  });

  it('cancelling the share sheet does not trigger a download', async () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    navigator.canShare = () => true;
    navigator.share = () => Promise.reject(Object.assign(new Error('cancel'), { name: 'AbortError' }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await saveCertificateFile(file)).toBe('cancelled');
    expect(click).not.toHaveBeenCalled();
  });

  it('share is called synchronously inside the tap (no await before it)', () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    navigator.canShare = () => true;
    const share = vi.fn(() => Promise.resolve());
    navigator.share = share;
    saveCertificateFile(file);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('sfx.resume restarts an interrupted audio context and the music', () => {
    const resume = vi.fn(() => Promise.resolve());
    const sm = { ctx: { state: 'interrupted', resume }, isMuted: false, isPlaying: () => false, startBGM: vi.fn(), initAudioContext() {} };
    createSfx(sm).resume();
    expect(resume).toHaveBeenCalled();
    expect(sm.startBGM).toHaveBeenCalled();
  });

  it('sfx.resume stays quiet when muted', () => {
    const sm = { ctx: { state: 'interrupted', resume: vi.fn(() => Promise.resolve()) }, isMuted: true, isPlaying: () => false, startBGM: vi.fn(), initAudioContext() {} };
    createSfx(sm).resume();
    expect(sm.startBGM).not.toHaveBeenCalled();
  });

  it('motion permission is requested on click, not pointerdown (iOS user gesture)', async () => {
    const el = document.createElement('canvas'); document.body.append(el);
    const DOE = function () {}; DOE.requestPermission = vi.fn(() => Promise.resolve('granted'));
    globalThis.DeviceOrientationEvent = DOE;
    const ctx = { renderer: { domElement: el }, backdrop: { setParallax() {} } };
    ensureTilt(ctx);
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(DOE.requestPermission).not.toHaveBeenCalled();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(DOE.requestPermission).toHaveBeenCalledTimes(1);
    ctx.tilt.dispose(); delete globalThis.DeviceOrientationEvent;
  });

  it('point sprites follow the governor pixel ratio', () => {
    const ctx = { renderer: { getPixelRatio: () => 1 }, stardust: { setPixelRatio: vi.fn() }, backdrop: { setPixelRatio: vi.fn() } };
    syncPixelRatio(ctx);
    expect(ctx.stardust.setPixelRatio).toHaveBeenCalledWith(1);
    expect(ctx.backdrop.setPixelRatio).toHaveBeenCalledWith(1);
  });

  it('keypad keeps a digit typed right after a wrong code', async () => {
    vi.useFakeTimers();
    const layer = document.createElement('div'); document.body.append(layer);
    const ctx = {
      ui: { panel: () => { const d = document.createElement('div'); layer.append(d); return d; }, remove: (n) => n.remove() },
      cat: { say() {} }, sfx: { unlock() {}, yearTick() {}, chime() {}, startMusic() {} }
    };
    keypad(ctx);
    const press = (k) => [...layer.querySelectorAll('button')].find((b) => b.textContent === k).click();
    for (const k of '111111') press(k);
    press('0');
    vi.advanceTimersByTime(400);
    expect(layer.querySelectorAll('.kp-dots i.on').length).toBe(1);
  });
});
