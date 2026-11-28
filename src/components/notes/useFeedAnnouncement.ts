import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ResolvedNoteSearch, sortOrderKey } from '@/lib/note-search-params.ts';

/** Long enough that a word typed at speed is announced once, when the typing settles. */
export const FEED_ANNOUNCE_DELAY_MS = 600;

type Watched = { scope: string; filter: string; sort: string };

/**
 * The text of the Feed's status region: written once a search, label filter or sort the user
 * changed settles. A mount, a sync, a move to another view and a change under an open Note's
 * dialog say nothing; a count of zero says the empty state's own title.
 */
export function useFeedAnnouncement({
  scope,
  search,
  count,
  emptyTitle,
  hidden,
}: {
  scope: string;
  search: ResolvedNoteSearch;
  count: number;
  emptyTitle: string;
  hidden: boolean;
}): string {
  const { t } = useTranslation();
  const watched: Watched = {
    scope,
    filter: JSON.stringify([search.q.trim(), search.tags]),
    sort: `${search.sort} ${search.dir}`,
  };
  const [seen, setSeen] = useState(watched);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<{ sorted: boolean } | null>(null);
  const latest = useRef({ search, count, emptyTitle, hidden, t });

  useEffect(() => {
    latest.current = { search, count, emptyTitle, hidden, t };
  });

  if (
    watched.scope !== seen.scope ||
    watched.filter !== seen.filter ||
    watched.sort !== seen.sort
  ) {
    setSeen(watched);
    // Emptied at once, so the same words said again are still a change to hear.
    setMessage('');
    const userChange = watched.scope === seen.scope && !hidden;
    const sorted = watched.sort !== seen.sort || Boolean(pending?.sorted);
    setPending(userChange ? { sorted } : null);
  }

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      setPending(null);
      const { search, count, emptyTitle, hidden, t } = latest.current;
      if (hidden) return;
      if (count === 0) setMessage(emptyTitle);
      else if (pending.sorted) {
        setMessage(
          t('notes.announce.sorted', {
            count,
            field: t(`notes.sort.field.${search.sort}`),
            order: t(sortOrderKey(search.sort, search.dir)),
          })
        );
      } else setMessage(t('notes.announce.count', { count }));
    }, FEED_ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  return message;
}
