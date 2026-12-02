// The primitives in `components/ui` mark every modal so; the Welcome and the Tour mark their own.
const OPEN_MODAL = '[aria-modal="true"]';

/** Whether a modal holds the page, leaving everything outside it out of reach. */
export function modalIsOpen(): boolean {
  return document.querySelector(OPEN_MODAL) !== null;
}

/** Runs `then` now, or as soon as no modal is open; the returned function cancels a wait. */
export function whenNoModal(then: () => void): () => void {
  if (!modalIsOpen()) {
    then();
    return () => undefined;
  }
  const observer = new MutationObserver(() => {
    if (modalIsOpen()) return;
    observer.disconnect();
    then();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributeFilter: ['aria-modal'],
  });
  return () => observer.disconnect();
}
