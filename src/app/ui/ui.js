import './ui.css';
import { CAT_NAME } from '../content.js';

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;

/** Split into user-perceived characters so Thai marks stay with their base. */
export function splitGraphemes(text) {
  if (segmenter) return [...segmenter.segment(text)].map((s) => s.segment);
  return text.match(/[฀-๿][ัิ-ฺ็-๎]*|./gsu) || [];
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function createUi(root) {
  const layer = el('div', 'ui-layer');
  root.append(layer);
  const bubble = el('div', 'cat-bubble');
  bubble.dataset.name = CAT_NAME;
  layer.append(bubble);
  let bubbleTimer = 0;
  const owned = new Set();

  function track(node) { owned.add(node); layer.append(node); return node; }

  return {
    layer,
    /** Cat speech: one line, auto-hide. */
    say(text, { ms = 3500 } = {}) {
      bubble.textContent = String(text).replace(/\s*\n\s*/g, ' ');
      bubble.classList.add('on');
      clearTimeout(bubbleTimer);
      if (ms > 0) bubbleTimer = setTimeout(() => bubble.classList.remove('on'), ms);
    },
    hush() { bubble.classList.remove('on'); },
    get talking() { return bubble.classList.contains('on'); },
    /** Move the bubble near a screen point (the cat). */
    /** Keep the bubble above a screen point (the cat's head), its tail pointing at it. */
    anchorBubble(x, y) {
      const half = Math.min(bubble.offsetWidth || 200, innerWidth - 24) / 2;
      const cx = Math.max(12 + half, Math.min(innerWidth - 12 - half, x));
      bubble.style.left = `${cx}px`; bubble.style.top = `${Math.max(70, y)}px`;
      bubble.style.setProperty('--tail', `${Math.max(22, Math.min(half * 2 - 22, x - (cx - half)))}px`);
    },
    /** "บทที่ n/7 · name" pill at the top for a few seconds. */
    chapterChip(n, total, name) {
      const chip = el('div', 'chapter-chip');
      chip.innerHTML = '<b></b><span></span>';
      chip.querySelector('b').textContent = `บทที่ ${n}/${total}`;
      chip.querySelector('span').textContent = name;
      layer.append(chip);
      requestAnimationFrame(() => requestAnimationFrame(() => chip.classList.add('on')));
      setTimeout(() => { chip.classList.remove('on'); setTimeout(() => chip.remove(), 600); }, 3400);
    },

    /** Press-and-hold control with a progress ring. */
    hold({ label, duration = 1.5, onProgress = () => {}, onDone = () => {}, onPress = () => {}, onRelease = () => {}, className = '' }) {
      const btn = track(el('button', `hold-btn ${className}`));
      btn.type = 'button';
      btn.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="track" cx="32" cy="32" r="28"/><circle class="ring" cx="32" cy="32" r="28"/></svg><span></span>';
      btn.querySelector('span').textContent = label;
      const ring = btn.querySelector('.ring');
      const C = 2 * Math.PI * 28;
      ring.style.strokeDasharray = `${C}`;
      let p = 0; let pressed = false; let done = false; let pointer = null; let timer = 0; let last = 0;
      const render = () => { ring.style.strokeDashoffset = `${C * (1 - p)}`; };
      const tick = () => {
        const now = Date.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (pressed) p = Math.min(1, p + dt / duration);
        else p = Math.max(0, p - dt / (duration * 0.6));
        onProgress(p); render();
        if (pressed && p >= 1 && !done) { done = true; onDone(); }
        if (pressed || p > 0) timer = setTimeout(tick, 16); else timer = 0;
      };
      const start = () => { if (!timer) { last = Date.now(); timer = setTimeout(tick, 16); } };
      const down = (e) => {
        if (pointer !== null || done) return;
        pointer = e.pointerId ?? 1; pressed = true; btn.classList.add('pressed'); onPress(); start();
        e.preventDefault?.();
      };
      const up = (e) => {
        if (pointer === null || (e.pointerId !== undefined && e.pointerId !== pointer)) return;
        pointer = null; pressed = false; btn.classList.remove('pressed'); onRelease(); start();
      };
      btn.addEventListener('pointerdown', down);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      render();
      return {
        el: btn,
        get pressed() { return pressed; },
        get progress() { return p; },
        setLabel(t) { btn.querySelector('span').textContent = t; },
        dispose() {
          clearTimeout(timer); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          btn.classList.add('out'); setTimeout(() => btn.remove(), 400); owned.delete(btn);
        }
      };
    },

    /** Handwriting reveal; tap anywhere to finish instantly. */
    write(container, lines, { cps = 18, lineClass = 'line', lineClasses = [] } = {}) {
      const glyphs = [];
      container.classList.add('writing');
      for (const [li, line] of lines.entries()) {
        const row = el('div', `${lineClass} ${lineClasses[li] || ''}`.trim());
        for (const g of splitGraphemes(line)) {
          const s = el('span', g.trim() ? 'g' : 'g sp', g);
          row.append(s); glyphs.push(s);
        }
        container.append(row);
      }
      return new Promise((resolve) => {
        let i = 0; let timer = 0;
        const finish = () => {
          clearTimeout(timer);
          document.removeEventListener('pointerdown', skip, true);
          for (; i < glyphs.length; i++) glyphs[i].classList.add('on');
          resolve();
        };
        const skip = () => finish();
        const step = () => {
          if (i >= glyphs.length) return finish();
          glyphs[i++].classList.add('on');
          timer = setTimeout(step, 1000 / cps);
        };
        document.addEventListener('pointerdown', skip, true);
        step();
      });
    },

    /** A text panel in the middle of the screen. */
    panel(className = '') { return track(el('div', `panel ${className}`)); },
    button({ label, onClick, className = '' }) {
      const b = track(el('button', `soft-btn ${className}`, label));
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); onClick?.(e); });
      return b;
    },
    /** A plain same-tab link (real <a href>): reliable even inside LINE / IG / FB in-app browsers. */
    link({ label, href, className = '' }) {
      const a = track(el('a', `soft-btn ${className}`, label));
      a.href = href;
      a.addEventListener('click', (e) => e.stopPropagation());
      return a;
    },
    remove(node) { if (!node) return; node.classList.add('out'); setTimeout(() => node.remove(), 450); owned.delete(node); },
    clear() { for (const n of owned) { n.classList.add('out'); setTimeout(() => n.remove(), 450); } owned.clear(); this.hush(); },

    /** Soft pink flash (never white), skipped for reduced motion. */
    flash({ alpha = 0.3, ms = 700, reduced = false } = {}) {
      if (reduced) return;
      const f = el('div', 'flash'); layer.append(f);
      f.animate([{ opacity: 0 }, { opacity: Math.min(0.35, alpha), offset: 0.25 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => f.remove();
    },
    /** Pulsing hint ring at a screen point. */
    hint(x, y) { const h = track(el('div', 'tap-hint')); h.style.left = `${x}px`; h.style.top = `${y}px`; return h; },

    /** The only permanent control. */
    muteButton(sfx) {
      const b = el('button', 'mute-btn');
      b.type = 'button';
      b.setAttribute('aria-label', 'เปิด/ปิดเสียง');
      const paint = () => { b.textContent = sfx.muted ? '♪̸' : '♪'; b.classList.toggle('off', sfx.muted); };
      b.addEventListener('click', (e) => { e.stopPropagation(); sfx.toggleMute(); paint(); });
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      paint();
      layer.append(b);
      return b;
    }
  };
}
