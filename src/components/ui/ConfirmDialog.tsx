import { type ReactNode, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Invoked once, only on confirm. The dialog closes itself first. */
  onConfirm: () => void;
  /** Defaults to true: most uses delete something. */
  destructive?: boolean;
  /** A choice that belongs to the confirmation itself, e.g. "back up first". */
  body?: ReactNode;
  /** A trigger, for the cases that want to feel uncontrolled. */
  children?: ReactNode;
}

/**
 * The app's one "are you sure?" dialog. Controlled, so it works equally as a
 * button's own confirm step (`ConfirmDeleteButton`) and as the follow-up to a
 * choice made elsewhere (picking a merge target from a menu).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  destructive = true,
  body,
  children,
}: ConfirmDialogProps) {
  // Held while it fades out: callers clear what the dialog was about as it closes.
  const [words, setWords] = useState({ title, description });
  if (open && (words.title !== title || words.description !== description)) {
    setWords({ title, description });
  }
  const shown = open ? { title, description } : words;
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent
        className="sm:max-w-sm"
        onOpenAutoFocus={() => {
          opener.current = openerOf(document.activeElement);
        }}
        // Without a trigger Radix hands focus back to nothing, so it would fall to `body`.
        onCloseAutoFocus={(event) => {
          if (children || !opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
          <DialogDescription>{shown.description}</DialogDescription>
        </DialogHeader>
        {body}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What opened the dialog: a menu row leaves with its menu, so its menu's button stands in. */
function openerOf(element: Element | null) {
  const menu = element?.closest('[role="menu"]');
  const trigger = menu && document.getElementById(menu.getAttribute('aria-labelledby') ?? '');
  const opener = trigger ?? element;
  return opener instanceof HTMLElement && opener !== document.body ? opener : null;
}

export default ConfirmDialog;
