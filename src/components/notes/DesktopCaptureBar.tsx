import { animate, m, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CaptureStarts } from '@/components/notes/CaptureStarts.tsx';
import { resolveDesktopQuickCapture } from '@/components/notes/quickCaptureLayout.ts';
import { useStartPicker } from '@/components/notes/useStartPicker.tsx';
import { useStartsThatFit } from '@/components/notes/useStartsThatFit.ts';
import { usePreferences } from '@/context/PreferencesProvider.tsx';
import { useIsMobile } from '@/hooks/use-mobile.tsx';
import { useFinePointer } from '@/hooks/useFinePointer.ts';
import { useKeyboardAffordances } from '@/hooks/useKeyboardAffordances.ts';
import { useReducedMotion } from '@/hooks/useReducedMotion.ts';
import { useShortcuts } from '@/hooks/useShortcuts.ts';
import type { Intent } from '@/lib/intent.ts';
import { ariaKeyShortcuts, comboLabel } from '@/lib/key-combo.ts';
import { resolveTransition } from '@/lib/motion.ts';

/** The first is the resting copy. */
const PLACEHOLDER_KEYS = [
  'notes.placeholders.default',
  'notes.placeholders.thought',
  'notes.placeholders.todo',
  'notes.placeholders.idea',
  'notes.placeholders.remember',
] as const;

const ROTATE_MS = 5000;
// Per character: the longest prompt (22 chars in cs) types in under a second.
const CHAR_MS = 45;

/** One round per page load keeps the motion short (WCAG 2.2.2) and ends on the button's name. */
let roundStarted = false;

/**
 * The desktop twin of the mobile speed-dial, minus plain text, which the bar itself is.
 * The rotating prompt is decoration, so reduced motion, a round already played, or a bar where
 * turning would cost a Start (`planCaptureBar`), pins it to the resting copy.
 */
export function DesktopCaptureBar({ onStart }: { onStart: (intent?: Intent) => void }) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const hidden = useIsMobile();
  const [step, setStep] = useState(0);
  const [roundPlayed] = useState(() => roundStarted);
  const { preferences } = usePreferences();
  const finePointer = useFinePointer();
  const actions = resolveDesktopQuickCapture(preferences.quickCapture, finePointer);
  const newNoteKey = useShortcuts().bindings['new-note'];
  const showShortcut = useKeyboardAffordances();
  // A picker Start opens the OS picker here, inside the click (`useStartPicker`).
  const picker = useStartPicker(onStart);
  const rests = reducedMotion || roundPlayed;
  const candidates = rests ? PLACEHOLDER_KEYS.slice(0, 1) : PLACEHOLDER_KEYS;
  const { rotate, fit, barRef, promptRef, measureRef, shortcutRef, startsRef } = useStartsThatFit(
    actions.length,
    `${candidates.length}:${showShortcut}:${newNoteKey}`
  );
  const turning = !rests && rotate && !hidden;
  const shownPrompts = turning ? PLACEHOLDER_KEYS : PLACEHOLDER_KEYS.slice(0, 1);

  // Until a rotation fires, a prompt appears rather than types: on a cold load the copy swaps
  // from its raw key to words as translations arrive, which nobody should watch being typed.
  const hasRotated = step > 0;
  const roundDone = step >= PLACEHOLDER_KEYS.length;

  useEffect(() => {
    if (!turning || roundDone) return;
    // Spent by the first turn someone could see, not by a mount that was about to stop turning.
    const id = setInterval(() => {
      if (document.hidden) return;
      roundStarted = true;
      setStep((s) => s + 1);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [turning, roundDone]);

  const key = PLACEHOLDER_KEYS[turning ? step % PLACEHOLDER_KEYS.length : 0];
  const placeholder = t(key);

  // A MotionValue writes each character to the DOM directly, rather than re-rendering the
  // feed's parent 20 times a second.
  const revealed = useMotionValue(placeholder.length);
  const typed = useTransform(revealed, (count) => placeholder.slice(0, Math.round(count)));

  // Keyed on the string, so a language switch retypes instead of truncating. A layout effect,
  // or every new prompt paints in full for a frame before typing.
  useLayoutEffect(() => {
    const instant = !turning || !hasRotated;
    // From 1, not 0 - the swap should never flash an empty line.
    if (!instant) revealed.jump(1);
    const animation = animate(
      revealed,
      placeholder.length,
      resolveTransition(instant, {
        duration: (placeholder.length * CHAR_MS) / 1000,
        ease: 'linear',
      })
    );
    return () => animation.stop();
  }, [placeholder, turning, hasRotated, revealed]);

  return (
    // As wide as the navbar's search container, so `--feed-column` agrees with the search box.
    <div className="@container mb-6 hidden sm:block">
      {/* The Welcome marks this or its `QuickCaptureBar` twin. */}
      <div
        ref={barRef}
        data-tour="capture"
        className="@container mx-auto flex feed-row:max-w-(--feed-column) max-w-lg items-center gap-1 rounded-card border bg-card pr-2 shadow-rest transition-shadow hover:shadow-lift"
      >
        <button
          ref={promptRef}
          type="button"
          onClick={() => onStart()}
          aria-keyshortcuts={newNoteKey ? ariaKeyShortcuts(newNoteKey) : undefined}
          className="relative flex min-h-11 flex-1 cursor-text items-center gap-3 px-4 py-3 text-left text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          {/* One stable label for assistive tech, not a prompt renaming itself every five seconds.
            Tests read `data-prompt`: the MotionValue writes the text outside React. The unseen
            copies hold the longest shown prompt's width, so the Starts stay put as it turns. */}
          <span aria-hidden className="grid whitespace-nowrap">
            {shownPrompts.map((prompt) => (
              <span key={prompt} className="invisible col-start-1 row-start-1">
                {t(prompt)}
              </span>
            ))}
            <m.span
              data-testid="capture-prompt"
              data-prompt={key}
              className="col-start-1 row-start-1"
            >
              {typed}
            </m.span>
          </span>
          <span
            ref={measureRef}
            aria-hidden
            className="pointer-events-none invisible absolute top-0 left-0 whitespace-nowrap"
          >
            {candidates.map((prompt) => (
              <span key={prompt} className="block w-max">
                {t(prompt)}
              </span>
            ))}
          </span>
          <span className="sr-only">{t('notes.createPlaceholder')}</span>
          {/* Only once there is a keyboard (ADR 0028), and only where the longest prompt still fits
            beside it; `aria-keyshortcuts` tells assistive tech either way. */}
          {newNoteKey && showShortcut && (
            <kbd
              ref={shortcutRef}
              aria-hidden
              className="ml-auto @md:block hidden select-none rounded border bg-muted px-1.5 py-0.5 font-medium font-sans text-label text-muted-foreground tracking-normal"
            >
              {comboLabel(newNoteKey)}
            </kbd>
          )}
        </button>

        <CaptureStarts ref={startsRef} actions={actions} fit={fit} onPick={picker.start} />
        {picker.input}
      </div>
    </div>
  );
}
