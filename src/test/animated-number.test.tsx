import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import AnimatedNumber from '../components/AnimatedNumber';

afterEach(() => vi.unstubAllGlobals());

describe('big result number', () => {
  it('shows the new result after a second calculation', async () => {
    let show: (e: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: typeof show) { show = cb; }
      observe() {}
      disconnect() {}
    });
    const box = document.createElement('div');
    const root = createRoot(box);
    const put = (value: number) => act(async () => root.render(createElement(AnimatedNumber, { value, duration: 20, suffix: ' kcal' })));
    await put(2710);
    await act(async () => {
      show([{ isIntersecting: true }]);
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(box.textContent).toBe((2710).toLocaleString() + ' kcal');
    await put(2400);
    expect(box.textContent).toBe((2400).toLocaleString() + ' kcal');
    await act(async () => root.unmount());
  });
});
