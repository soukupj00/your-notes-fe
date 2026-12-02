import { type Action, type ExternalToast, toast } from 'sonner';
import { whenNoModal } from './modal.ts';

type ToastId = string | number;

/** How long an Undo with no other way back stays, against the Toaster's 3 s (Jan, 2026-12-02). */
export const SOLE_UNDO_MS = 10_000;

const held = new Map<ToastId, () => void>();

/**
 * A toast with a button, held while a modal is open: under one its button can be neither pressed
 * nor reached. A toast with no button needs neither and shows at once through `toast`.
 */
export function actionToast(message: string, data: ExternalToast & { action: Action }): void {
  const { id } = data;
  if (id !== undefined) dismissHeld(id);
  let shown = false;
  const cancel = whenNoModal(() => {
    shown = true;
    if (id !== undefined) held.delete(id);
    toast(message, data);
  });
  if (!shown && id !== undefined) held.set(id, cancel);
}

function dismissHeld(id: ToastId) {
  held.get(id)?.();
  held.delete(id);
}

/** Takes the toast `id` away, shown or still held. */
export function dismissActionToast(id: ToastId): void {
  dismissHeld(id);
  toast.dismiss(id);
}
