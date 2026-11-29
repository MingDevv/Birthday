// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mapOrientation, createTilt } from '../src/app/scene/tilt.js';

describe('mapOrientation', () => {
  const base = { beta: 40, gamma: 0 };
  it('maps ±25° to ±1 (gamma → x, beta → y; tilting top away = up)', () => {
    expect(mapOrientation(base.beta + 25, base.gamma - 25, base)).toEqual([-1, 1]);
    expect(mapOrientation(base.beta - 25, base.gamma + 25, base)).toEqual([1, -1]);
  });
  it('clamps', () => {
    const [x, y] = mapOrientation(base.beta + 90, base.gamma + 90, base);
    expect(x).toBe(1); expect(y).toBe(1);
  });
  it('centre is 0', () => {
    expect(mapOrientation(40, 0, base)).toEqual([0, 0]);
  });
});

describe('createTilt', () => {
  it('falls back to drag when permission denied', async () => {
    const el = document.createElement('div');
    document.body.append(el);
    const onChange = vi.fn();
    const tilt = createTilt({ element: el, onChange, permissionFn: async () => 'denied' });
    expect(await tilt.requestPermission()).toBe('denied');
    el.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100, clientY: 100, bubbles: true }));
    el.dispatchEvent(new MouseEvent('pointermove', { clientX: 160, clientY: 100, bubbles: true }));
    expect(onChange).toHaveBeenCalled();
    const [x] = onChange.mock.calls.at(-1);
    expect(x).toBeGreaterThan(0);
    tilt.dispose();
  });
});
