/** RMS → blowing after `sustainMs` above threshold. Pure. */
export function createBlowDetector({ threshold = 0.12, sustainMs = 120 } = {}) {
  let since = null;
  return {
    feed(rms, nowMs) {
      if (rms < threshold) { since = null; return { blowing: false, strength: 0 }; }
      if (since === null) since = nowMs;
      const strength = Math.min(1, Math.max(0, (rms - threshold) / 0.25));
      return { blowing: nowMs - since >= sustainMs, strength };
    }
  };
}

/** One candle per 90 ms of blowing at full strength; slower when softer. */
export function candlesToExtinguish(strength, heldMs, total = 16) {
  return Math.min(total, Math.max(0, Math.floor((heldMs * Math.max(0, strength)) / 90)));
}

/** Microphone RMS reader. Rejects when the mic is unavailable or denied. Never records. */
export async function openMic(audioCtx) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no mic');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = audioCtx || new AC();
  if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { /* ignore */ } }
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  return {
    rms() {
      an.getFloatTimeDomainData(buf);
      let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
      return Math.sqrt(s / buf.length);
    },
    close() {
      try { src.disconnect(); } catch { /* ignore */ }
      stream.getTracks().forEach((t) => t.stop());
    }
  };
}
