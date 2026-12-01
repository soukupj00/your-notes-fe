import { type ReactNode, useState } from 'react';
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
  /** Where focus goes on close, for a dialog without a trigger to return it to. */
  onCloseAutoFocus?: (event: Event) => void;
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
  onCloseAutoFocus,
}: ConfirmDialogProps) {
  // Held while it fades out: callers clear what the dialog was about as it closes.
  const [words, setWords] = useState({ title, description });
  if (open && (words.title !== title || words.description !== description)) {
    setWords({ title, description });
  }
  const shown = open ? { title, description } : words;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus}>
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

export default ConfirmDialog;
