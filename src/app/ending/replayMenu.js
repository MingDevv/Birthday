import { CHAPTER_TITLES, UI_TEXT } from '../content.js';

export const CHAPTER_NAMES = CHAPTER_TITLES;

export const shouldShowReplay = (progress, flags) => !!(progress.finished && progress.unlocked && !flags.ch && !flags.demo);

/** "Jump to a chapter" menu shown on return visits. */
export function createReplayMenu({ root, onPick, onRestart = () => onPick(1) }) {
  const el = document.createElement('div');
  el.className = 'replay-menu';
  el.innerHTML = '<div class="rm-title"></div><div class="rm-list"></div>';
  el.querySelector('.rm-title').textContent = UI_TEXT.replayTitle;
  const list = el.querySelector('.rm-list');
  CHAPTER_NAMES.forEach((name, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.ch = String(i + 1);
    b.innerHTML = `<i>✦</i><span></span>`;
    b.querySelector('span').textContent = name;
    b.addEventListener('click', () => onPick(i + 1));
    list.append(b);
  });
  const restart = document.createElement('button');
  restart.type = 'button'; restart.className = 'rm-restart'; restart.textContent = UI_TEXT.replayRestart;
  restart.addEventListener('click', () => onRestart());
  el.append(restart);
  return {
    show() { root.append(el); requestAnimationFrame?.(() => el.classList.add('on')); },
    hide() { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }
  };
}
