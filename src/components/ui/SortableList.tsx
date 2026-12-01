import {
  type Announcements,
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  type ScreenReaderInstructions,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.tsx';
import { useReducedMotion } from '@/hooks/useReducedMotion.ts';
import { slideRow } from '@/lib/flip-rows.ts';
import { cn } from '@/lib/utils.ts';

interface SortableListProps {
  /** In current order; the announcements count positions against it. */
  ids: string[];
  /** Called with the dragged row and the row it was dropped onto. */
  onReorder: (activeId: string, overId: string) => void;
  /** Human name of a row, for the screen-reader announcements. */
  nameOf: (id: string) => string;
  children: ReactNode;
}

type Step = -1 | 1;

interface RowMoves {
  listId: string;
  arm: () => void;
  canMove: (id: string, by: Step) => boolean;
  /** Returns the words that announce the move. */
  move: (id: string, by: Step) => string;
  say: (words: string) => void;
}

const RowMovesContext = createContext<RowMoves | null>(null);

/**
 * Order is user data, so the keyboard sensor is mandatory, and a tap on a handle offers Move up
 * and Move down for anyone who cannot drag (WCAG 2.5.7, ADR 0011 decision 12).
 */
export function SortableList({ ids, onReorder, nameOf, children }: SortableListProps) {
  const { t } = useTranslation();
  // Keyed by count, so the same words said twice are still a change to hear.
  const [said, setSaid] = useState({ text: '', count: 0 });
  // The region joins `body` when a menu first opens, not with the list: a sheet opening with
  // the list hides what `body` holds at that moment.
  const [armed, setArmed] = useState(false);
  const listId = useId();
  const reducedMotion = useReducedMotion();
  const order = ids.join('\n');
  // A drag slides its rows itself; a menu move is a jump unless its rows are played from here.
  const travelFrom = useRef<{ order: string; tops: Map<string, number> } | null>(null);
  const rowsOnScreen = () =>
    document.querySelectorAll<HTMLElement>(`[data-sortable-list="${window.CSS.escape(listId)}"]`);

  useLayoutEffect(() => {
    const from = travelFrom.current;
    if (!from || from.order === order) return;
    travelFrom.current = null;
    for (const row of rowsOnScreen()) {
      const was = from.tops.get(row.dataset.sortableId ?? '');
      if (was !== undefined) slideRow(row, was - row.getBoundingClientRect().top);
    }
  });

  const moves: RowMoves = {
    listId,
    arm: () => setArmed(true),
    canMove: (id, by) => ids[ids.indexOf(id) + by] !== undefined,
    move: (id, by) => {
      const to = ids.indexOf(id) + by;
      if (!reducedMotion) {
        const tops = new Map(
          [...rowsOnScreen()].map((row) => [
            row.dataset.sortableId ?? '',
            row.getBoundingClientRect().top,
          ])
        );
        travelFrom.current = { order, tops };
      }
      onReorder(id, ids[to]);
      return t('dnd.over', { name: nameOf(id), position: to + 1 });
    },
    say: (words) => setSaid(({ count }) => ({ text: words, count: count + 1 })),
  };
  const sensors = useSensors(
    // A few pixels of slop, so a tap on the handle can still be a tap - on touch
    // an immediate activation makes the row impossible to scroll past.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const position = (id: string) => ids.indexOf(id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      t('dnd.lifted', { name: nameOf(String(active.id)), position: position(String(active.id)) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('dnd.over', { name: nameOf(String(active.id)), position: position(String(over.id)) })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('dnd.dropped', { name: nameOf(String(active.id)), position: position(String(over.id)) })
        : t('dnd.cancelled', { name: nameOf(String(active.id)) }),
    onDragCancel: ({ active }) => t('dnd.cancelled', { name: nameOf(String(active.id)) }),
  };
  const screenReaderInstructions: ScreenReaderInstructions = {
    draggable: t('dnd.instructions'),
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      // In `body`, not beside the list: a live region inside a card is a child it rounds and divides.
      accessibility={{ announcements, screenReaderInstructions, container: document.body }}
      onDragStart={() => {
        travelFrom.current = null;
      }}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) onReorder(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <RowMovesContext.Provider value={moves}>{children}</RowMovesContext.Provider>
      </SortableContext>
      {armed &&
        createPortal(
          <div role="status" data-slot="sortable-status" className="sr-only">
            <span key={said.count}>{said.text}</span>
          </div>,
          document.body
        )}
    </DndContext>
  );
}

/**
 * Radix opens its menu on pointer down and on these keys; here a click that did not drag opens it,
 * and Down arrow outside a drag, since Enter and Space pick the row up.
 */
const RADIX_OPEN_KEYS = ['Enter', ' ', 'ArrowDown'];

interface SortableRowProps {
  id: string;
  /** Accessible name of the handle - it is the control, so it carries the name. */
  handleLabel: string;
  className?: string;
  handleClassName?: string;
  children: ReactNode;
}

/**
 * The handle is the only drag origin: rows carry switches, menus and a drill-in, and
 * a row that dragged from anywhere would swallow the start of those gestures.
 */
export function SortableRow({
  id,
  handleLabel,
  className,
  handleClassName,
  children,
}: SortableRowProps) {
  const { t } = useTranslation();
  const moves = useContext(RowMovesContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const unsaid = useRef<string | null>(null);
  const reducedMotion = useReducedMotion();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    // `null` opts out of dnd-kit's own reflow animation; the row still moves,
    // it just arrives rather than slides.
    transition: reducedMotion ? null : undefined,
  });
  const openMenu = () => {
    moves?.arm();
    setMenuOpen(true);
  };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition: transition ?? undefined }}
      data-dragging={isDragging || undefined}
      data-sortable-list={moves?.listId}
      data-sortable-id={id}
      className={cn(
        'flex min-h-11 items-center gap-1 px-2',
        isDragging && 'relative z-10 rounded-md bg-card shadow-lift',
        className
      )}
    >
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          asChild
          {...attributes}
          onPointerDown={(event) => {
            listeners?.onPointerDown?.(event);
            event.preventDefault();
            // The browser's own focus on press went with the default.
            event.currentTarget.focus({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            listeners?.onKeyDown?.(event);
            if (!RADIX_OPEN_KEYS.includes(event.key)) return;
            event.preventDefault();
            if (event.key === 'ArrowDown' && !isDragging) openMenu();
          }}
          // dnd-kit swallows the click that ends a drag, and a keyboard drag's Space makes none.
          onClick={openMenu}
        >
          <button
            type="button"
            data-slot="sortable-handle"
            aria-label={handleLabel}
            // `touch-none` is required rather than cosmetic: without it the browser
            // claims the gesture for scrolling and the pointer sensor never fires.
            className={cn(
              'flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing aria-expanded:bg-muted',
              handleClassName
            )}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          // Said only once the menu is gone: while it is open, Radix hides the rest of the page.
          onCloseAutoFocus={() => {
            if (unsaid.current) moves?.say(unsaid.current);
            unsaid.current = null;
          }}
        >
          {([-1, 1] as const).map((by) => (
            <DropdownMenuItem
              key={by}
              disabled={!moves?.canMove(id, by)}
              onSelect={() => {
                unsaid.current = moves?.move(id, by) ?? null;
              }}
            >
              {t(by < 0 ? 'dnd.moveUp' : 'dnd.moveDown')}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {children}
    </div>
  );
}
