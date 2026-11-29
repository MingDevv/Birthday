// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createBlowDetector, candlesToExtinguish } from '../src/app/audio/blow.js';
import { createChapter6 } from '../src/app/chapters/ch6Cake.js';

describe('blow detector', () => {
  const feedFor = (d, rms, ms) => { let r; for (let t = 0; t <= ms; t += 10) r = d.feed(rms, t); return r; };
  it('needs ~120ms above threshold', () => {
    expect(feedFor(createBlowDetector(), 0.2, 100).blowing).toBe(false);
    expect(feedFor(createBlowDetector(), 0.2, 130).blowing).toBe(true);
  });
  it('quiet room never blows', () => {
    expect(feedFor(createBlowDetector(), 0.05, 2000).blowing).toBe(false);
  });
  it('strength is clamped to [0,1]', () => {
    const r = feedFor(createBlowDetector(), 5, 200);
    expect(r.strength).toBe(1);
    expect(feedFor(createBlowDetector(), 0.01, 200).strength).toBe(0);
  });
  it('a dip below threshold restarts the sustain window', () => {
    const d = createBlowDetector();
    for (let t = 0; t <= 100; t += 10) d.feed(0.2, t);
    d.feed(0.01, 110);
    expect(d.feed(0.2, 200).blowing).toBe(false);
  });
});

describe('candlesToExtinguish', () => {
  it('16 candles after 1.44s of full-strength blowing', () => {
    expect(candlesToExtinguish(1, 1440)).toBe(16);
    expect(candlesToExtinguish(1, 5000)).toBe(16);
    expect(candlesToExtinguish(0.5, 1440)).toBeLessThan(16);
    expect(candlesToExtinguish(0, 9999)).toBe(0);
  });
});

describe('chapter 6 fallback', () => {
  it('blow chapter completes with hold when getUserMedia rejects', async () => {
    let holdOpts = null;
    const node = () => document.createElement('div');
    const ctx = {
      stardust: { count: 200, uniforms: { uWind: { value: 0 }, uGain: { value: 1 }, uOpacity: { value: 1 }, uSizeMul: { value: 1 } },
        object: { position: { set() {} }, rotation: { set() {} }, scale: { setScalar() {} } }, set() {}, morphTo: async () => {} },
      ui: { hold(o) { holdOpts = o; return { el: node(), pressed: false, dispose() {} }; }, write: async () => {}, panel: () => node(), remove() {}, say() {}, hush() {}, flash() {}, layer: node() },
      cat: { say() {}, visible: true, enter: async () => {}, leave: async () => {}, home: async () => {} },
      sfx: { duck() {}, candleOut() {}, fireworks() {}, chime() {}, manager: {} },
      loop: { onFrame: () => () => {} },
      backdrop: { setMood: async () => {} },
      camera: { position: { set() {} }, lookAt() {}, aspect: 0.5, fov: 50, updateProjectionMatrix() {} },
      renderer: { domElement: node() },
      rng: Math.random, fitScale: 1, flags: { noMic: false }, reducedMotion: true
    };
    const ch = createChapter6({ openMic: () => Promise.reject(new Error('denied')), nextTap: async () => {} });
    const done = ch.run(ctx);
    await new Promise((r) => setTimeout(r, 20));
    expect(holdOpts).not.toBe(null);
    holdOpts.onDone();
    await done;
    ch.dispose();
  }, 10000);
});
