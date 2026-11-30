export const CHAPTER_NAMES = ['แกะกล่องของขวัญ', 'วาร์ป 16 ปีแสง', 'ท้องฟ้าของเธอ', 'ความทรงจำ 5 ดวง', 'ดาวลูกหมู-001', 'เป่าเทียน', 'จดหมายและใบรับรองดาว'];

export const shouldShowReplay = (progress, flags) => !!(progress.finished && progress.unlocked && !flags.ch && !flags.demo);

/** "Jump to a chapter" menu shown on return visits. */
export function createReplayMenu({ root, onPick, onRestart = () => onPick(1) }) {
  const el = document.createElement('div');
  el.className = 'replay-menu';
  el.innerHTML = '<div class="rm-title">กลับมาดูอีกแล้วเหรอ</div><div class="rm-list"></div>';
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
  restart.type = 'button'; restart.className = 'rm-restart'; restart.textContent = 'เริ่มใหม่ตั้งแต่ใส่รหัส';
  restart.addEventListener('click', () => onRestart());
  el.append(restart);
  return {
    show() { root.append(el); requestAnimationFrame?.(() => el.classList.add('on')); },
    hide() { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }
  };
}
