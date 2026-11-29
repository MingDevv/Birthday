import { SoundManager } from '../../audio/soundManager.js';

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];

/** Thin layer of story sounds on top of the old SoundManager (all synthesized). */
export function createSfx(sm = new SoundManager()) {
  const ctx = () => { sm.initAudioContext(); return sm.ctx; };
  const noise = (dur, { type = 'bandpass', freq = 1200, q = 0.8, gain = 0.08 } = {}) => {
    if (sm.isMuted || !ctx()) return;
    const c = sm.ctx; const now = c.currentTime;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f); f.connect(g); sm.connectOutput(g); src.start(now);
  };
  return {
    manager: sm,
    get muted() { return sm.isMuted; },
    toggleMute() { sm.toggleMute(); },
    unlock() { ctx(); },
    startMusic() { if (!sm.isPlaying()) sm.startBGM(); },
    /** After a phone lock / tab switch: wake the context (any non-running state) and bring the music back. */
    resume() {
      const c = sm.ctx;
      if (c && c.state !== 'running') { try { c.resume(); } catch { /* ignore */ } }
      if (!sm.isMuted && !sm.isPlaying()) sm.startBGM();
    },
    duck(on) {
      const g = sm.bgmGain; if (!g || !sm.ctx) return;
      const now = sm.ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(on ? 0.18 : 1, now, 0.35);
    },
    yearTick(i) { sm.playMusicBoxTone(PENTA[Math.min(PENTA.length - 1, Math.max(0, i % PENTA.length))], 1.1, 0.12); },
    warpRise(sec = 2.4) { sm.playWarpRiser(sec); },
    whoosh() { sm.playWhooshSound(); },
    supernova() { sm.playGateBoom(); setTimeout(() => sm.playStarBurstSound(), 120); },
    candleOut() { noise(0.25, { type: 'highpass', freq: 1800, gain: 0.05 }); },
    fireworks() { sm.playSparkleBurstSound(); setTimeout(() => sm.playChimeSound(), 300); },
    chime() { sm.playChimeSound(); },
    pop() { sm.playPopSound(); },
    meow() {
      if (sm.isMuted || !ctx()) return;
      const c = sm.ctx; const now = c.currentTime;
      const o = c.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(620, now); o.frequency.linearRampToValueAtTime(1050, now + 0.12); o.frequency.exponentialRampToValueAtTime(520, now + 0.55);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(900, now); f.frequency.linearRampToValueAtTime(1800, now + 0.15); f.frequency.linearRampToValueAtTime(800, now + 0.55);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.16, now + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      o.connect(f); f.connect(g); sm.connectOutput(g); o.start(now); o.stop(now + 0.62);
    }
  };
}
