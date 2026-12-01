import type { AnyRouter } from '@tanstack/react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { arrive, followNavigations } from './navigation-journey.ts';

type Listener = (event: { toLocation: { pathname: string } }) => void;

function fakeRouter(pathname: string) {
  const listeners: Listener[] = [];
  const router = {
    state: { location: { pathname } },
    subscribe: (_type: string, listener: Listener) => {
      listeners.push(listener);
      return () => listeners.splice(listeners.indexOf(listener), 1);
    },
  } as unknown as AnyRouter;
  const go = (to: string) => {
    for (const listener of listeners) listener({ toLocation: { pathname: to } });
  };
  return { router, go };
}

let stop = () => {};
afterEach(() => stop());

describe('the navigation journey', () => {
  it('has left nowhere on the cold start', () => {
    const { router } = fakeRouter('/');
    stop = followNavigations(router);

    expect(arrive()).toBeUndefined();
  });

  it('names the path the last navigation left once a view has shown', () => {
    const { router, go } = fakeRouter('/settings');
    stop = followNavigations(router);
    arrive();

    go('/settings/general');
    expect(arrive()).toBe('/settings');
    go('/settings');
    expect(arrive()).toBe('/settings/general');
  });

  it('keeps a redirect before any view has shown on the cold start', () => {
    const { router, go } = fakeRouter('/settings/account');
    stop = followNavigations(router);

    go('/settings');
    expect(arrive()).toBeUndefined();
  });

  it('ignores a navigation that stays on the same path', () => {
    const { router, go } = fakeRouter('/settings/general');
    stop = followNavigations(router);
    arrive();

    go('/settings/general');
    expect(arrive()).toBeUndefined();
  });

  it('forgets the journey once stopped', () => {
    const { router, go } = fakeRouter('/');
    followNavigations(router)();
    go('/archive');

    expect(arrive()).toBeUndefined();
  });
});
