import { afterEach, describe, expect, it, vi } from 'vitest';

import { publishHeight } from './publish-height.ts';

describe('publishHeight', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('writes the border box height to its variable as it changes, and clears it', () => {
    let observed: (entries: { borderBoxSize: { blockSize: number }[] }[]) => void = () => {};
    const notify = (blockSize: number) => observed([{ borderBoxSize: [{ blockSize }] }]);
    const observe = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: typeof observed) {
          observed = callback;
        }
        observe = observe;
        disconnect = vi.fn();
      }
    );
    const header = document.createElement('header');
    const root = document.documentElement.style;

    const cleanup = publishHeight('--nav-height')(header);
    expect(observe).toHaveBeenCalledWith(header, { box: 'border-box' });
    notify(60);
    expect(root.getPropertyValue('--nav-height')).toBe('60px');

    notify(114);
    expect(root.getPropertyValue('--nav-height')).toBe('114px');

    cleanup();
    expect(root.getPropertyValue('--nav-height')).toBe('');
  });
});
