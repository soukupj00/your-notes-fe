import type { AnyRouter } from '@tanstack/react-router';

interface Journey {
  from?: string;
  at: string;
  /** A view has shown, so the cold start is over; a redirect before it is still the cold start. */
  shown: boolean;
}

let journey: Journey | undefined;

/**
 * Records the path each navigation leaves, from the cold start on; returns the stop. Paths are
 * compared here, not through the router's `resolvedLocation`, which lags when a click beats a load.
 */
export function followNavigations(router: AnyRouter): () => void {
  const current: Journey = { at: router.state.location.pathname, shown: false };
  journey = current;
  const stop = router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    if (toLocation.pathname === current.at) return;
    if (current.shown) current.from = current.at;
    current.at = toLocation.pathname;
  });
  return () => {
    stop();
    if (journey === current) journey = undefined;
  };
}

/** Called as a view mounts: the path the user navigated from, or none on the cold start. */
export function arrive(): string | undefined {
  if (!journey) return undefined;
  journey.shown = true;
  return journey.from;
}
