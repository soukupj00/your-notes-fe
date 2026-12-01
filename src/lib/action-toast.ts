import { type Action, type ExternalToast, toast } from 'sonner';
import { whenNoModal } from './modal.ts';

/**
 * A toast with a button, held while a modal is open: under one its button can be neither pressed
 * nor reached. A toast with no button needs neither and shows at once through `toast`.
 */
export function actionToast(message: string, data: ExternalToast & { action: Action }): void {
  whenNoModal(() => toast(message, data));
}
