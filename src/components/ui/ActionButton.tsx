import { Slot } from '@radix-ui/react-slot';
import * as ToolbarPrimitive from '@radix-ui/react-toolbar';
import type { TooltipContentProps } from '@radix-ui/react-tooltip';
import type { VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { type IconName, icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Toggle, toggleVariants } from '@/components/ui/toggle';
import { Tooltip, TooltipContent, TooltipTrigger, useTooltipFloor } from '@/components/ui/tooltip';
import { useKeyboardAffordances } from '@/hooks/useKeyboardAffordances.ts';
import { ariaKeyShortcuts } from '@/lib/key-combo.ts';
import { getShortcutKeys } from '@/lib/shortcut-keys.ts';
import { cn } from '@/lib/utils';
import type { ButtonViewReturnComponentProps } from '@/types';

/**
 * A button's name as a menu row, or `null` on a bar; why context: editor/CLAUDE.md.
 * Trap: a portal keeps its tree place, so an `ActionButton` inside a leaf's popover
 * would draw as a row too. None do today.
 */
const MenuRowLabelContext = React.createContext<string | null>(null);

type ToggleLookProps = React.ComponentProps<'button'> & VariantProps<typeof toggleVariants>;

const ToggleLookButton = React.forwardRef<HTMLButtonElement, ToggleLookProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
);
ToggleLookButton.displayName = 'ToggleLookButton';

export const MenuRowLabelProvider = MenuRowLabelContext.Provider;

/**
 * Closes the collapsed family's menu a row sits in, focus back on its trigger as after Escape.
 * For a row whose act moves focus on, which the open modal menu's focus trap would pull back.
 */
const CloseMenuContext = React.createContext<(() => void) | null>(null);

export const CloseMenuProvider = CloseMenuContext.Provider;

export function useCloseMenu(): (() => void) | null {
  return React.useContext(CloseMenuContext);
}

/** Set by the editor toolbar around its own row; its menus' rows are not on it. */
const ToolbarRowContext = React.createContext(false);

export const ToolbarRowProvider = ToolbarRowContext.Provider;

/** On the toolbar's row a control keeps its drawn size and takes `.touch-slot` (DESIGN.md). */
export function useOnToolbarRow(): boolean {
  const onRow = React.useContext(ToolbarRowContext);
  const menuRowLabel = React.useContext(MenuRowLabelContext);
  return onRow && menuRowLabel === null;
}

/** On the toolbar's row a control is one of the bar's arrow-key stops; elsewhere it is itself. */
export const ToolbarRowItem = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof Slot>
>((props, ref) =>
  useOnToolbarRow() ? (
    <ToolbarPrimitive.Button asChild {...props} ref={ref} />
  ) : (
    <Slot {...props} ref={ref} />
  )
);
ToolbarRowItem.displayName = 'ToolbarRowItem';

/** An unavailable button refuses the press before any handler, a popover trigger's included. */
function refusePress(event: React.MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

export interface ActionButtonProps {
  /** Drawn and announced unavailable (`aria-disabled`); it keeps focus and its arrow-key stop. */
  disabled?: boolean;
  shortcutKeys?: string[];
  className?: string;
  /** For runtime-only values: the colour triggers wear the colour they would apply. */
  style?: React.CSSProperties;
  tooltip?: string;
  tooltipOptions?: TooltipContentProps;
  action?: ButtonViewReturnComponentProps['action'];
  isActive?: ButtonViewReturnComponentProps['isActive'];
  icon?: IconName;
  children?: React.ReactNode;
  asChild?: boolean;
  /** An on/off button: pressed while `isActive`. */
  toggle?: boolean;
  /** Drawn like a toggle with no on/off state: a popover or sheet trigger, or an action. */
  toggleLook?: boolean;
  /** Off where the label is already visible. `tooltip` stays the accessible name either way. */
  showTooltip?: boolean;
}

const ActionButton = React.forwardRef<HTMLButtonElement, ActionButtonProps>(
  (
    {
      disabled = false,
      className,
      shortcutKeys,
      tooltip,
      tooltipOptions,
      action,
      isActive,
      icon,
      children,
      asChild = false,
      toggle = false,
      toggleLook = false,
      showTooltip = true,
      ...rest
    },
    ref
  ) => {
    const Comp = asChild ? Slot : toggle ? Toggle : toggleLook ? ToggleLookButton : Button;
    const active = isActive?.() ?? false;
    const looksLikeToggle = toggle || toggleLook;
    const menuRowLabel = React.useContext(MenuRowLabelContext);
    const onToolbarRow = useOnToolbarRow();
    // Without a keyboard a shortcut is noise in the one place the user reads the
    // button's name, so it is hidden (ADR 0028).
    const keyboard = useKeyboardAffordances();
    const floor = useTooltipFloor();

    // Flattens Button's filled `default` variant with classes rather than `variant`,
    // because `Comp` is a union and TS only sees Toggle's narrower variant type.
    const flatButton = !looksLikeToggle && 'bg-transparent text-foreground shadow-none';

    // A class, not just `data-[state=on]`: a `PopoverTrigger asChild` overwrites
    // `data-state` with `open`/`closed`, which hid the active highlight.
    const activeToggle = looksLikeToggle && active && 'bg-accent text-accent-foreground';

    const Icon = icon ? icons[icon] : undefined;

    return (
      <Tooltip {...floor.root}>
        <TooltipTrigger asChild {...floor.trigger}>
          <ToolbarRowItem>
            <Comp
              ref={ref}
              onClick={action}
              onClickCapture={disabled ? refusePress : undefined}
              aria-disabled={disabled || undefined}
              {...(toggle && { pressed: active })}
              data-state={active ? 'on' : 'off'}
              size="sm"
              // Icon-only buttons need an accessible name; the tooltip does not describe the button.
              aria-label={tooltip}
              // Not on a menu row: the keys act from the text, never from inside the menu.
              aria-keyshortcuts={
                shortcutKeys?.length && menuRowLabel === null
                  ? ariaKeyShortcuts(shortcutKeys.join('-'))
                  : undefined
              }
              className={cn(
                'flex size-8 items-center justify-center p-0',
                flatButton,
                'hover:bg-muted hover:text-foreground',
                // Forced colours draws a `disabled` button in GrayText, and no `aria-disabled` one.
                'aria-disabled:pointer-events-none aria-disabled:opacity-50 forced-colors:aria-disabled:text-[GrayText]',
                activeToggle,
                // Before `className`, so a caller can still override the menu-row shape.
                menuRowLabel !== null && 'h-9 coarse:min-h-11 w-full justify-start gap-2 px-2.5',
                onToolbarRow && 'touch-slot',
                // Not `.touch-target`: the toggle's `min-w-8` is a utility and outranks that rule.
                menuRowLabel === null && !onToolbarRow && 'coarse:min-h-11 coarse:min-w-11',
                className
              )}
              {...rest}
            >
              {Icon && <Icon className="size-4" />}
              {menuRowLabel !== null && (
                <span className="flex-1 text-left font-normal text-sm">{menuRowLabel}</span>
              )}
              {children}
            </Comp>
          </ToolbarRowItem>
        </TooltipTrigger>

        {/* Inside a menu the name is already on the row, and a tooltip would float
            over the popover rather than beside the row. */}
        {tooltip && showTooltip && menuRowLabel === null && (
          <TooltipContent side="top" align="center" {...tooltipOptions} {...floor.content}>
            <div className="flex max-w-[200px] flex-col items-center gap-1 text-center">
              <span>{tooltip}</span>
              {/* Not `text-muted-foreground`: page ink measured ~1.1:1 on the accent
                  surface in both themes. Hierarchy comes from spacing, not dimming. */}
              {keyboard && !!shortcutKeys?.length && (
                <span className="text-primary-foreground text-xs tracking-wide">
                  {getShortcutKeys(shortcutKeys)
                    .map((k) => k.symbol)
                    .join(' + ')}
                </span>
              )}
            </div>
          </TooltipContent>
        )}
      </Tooltip>
    );
  }
);

ActionButton.displayName = 'ActionButton';

export { ActionButton };
