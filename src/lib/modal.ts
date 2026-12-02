// A native modal `<dialog>` (the Welcome) is `:modal`; the primitives in `components/ui` and the
// Tour mark theirs with `aria-modal`.
const OPEN_MODAL = ':modal, [aria-modal="true"]';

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
    attributeFilter: ['aria-modal', 'open'],
  });
  return () => observer.disconnect();
}
