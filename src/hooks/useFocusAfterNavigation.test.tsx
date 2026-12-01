import type { AnyRouter } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { arrive, followNavigations } from '@/lib/navigation-journey.ts';
import { useFocusAfterNavigation } from './useFocusAfterNavigation.ts';

function Heading({ returnTarget }: { returnTarget: () => HTMLElement | undefined }) {
  const ref = useFocusAfterNavigation<HTMLHeadingElement>(returnTarget);
  return (
    <h1 ref={ref} tabIndex={-1}>
      Settings
    </h1>
  );
}

let stop = () => {};
afterEach(() => stop());

/** A journey that has left `/settings/general` for the view under test. */
function cameBack() {
  let navigate = (_to: string) => {};
  const router = {
    state: { location: { pathname: '/settings/general' } },
    subscribe: (_type: string, listener: (event: { toLocation: { pathname: string } }) => void) => {
      navigate = (to) => listener({ toLocation: { pathname: to } });
      return () => {};
    },
  } as unknown as AnyRouter;
  stop = followNavigations(router);
  arrive();
  navigate('/settings');
}

it('falls back to the heading when the return target cannot take focus', () => {
  cameBack();
  const detached = document.createElement('a');
  detached.href = '/settings/general';

  render(<Heading returnTarget={() => detached} />);

  expect(screen.getByRole('heading', { name: 'Settings' })).toHaveFocus();
});
