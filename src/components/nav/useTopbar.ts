import { useRouterState } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NAV_ITEMS } from '@/components/nav/navItems.ts';
import { resolveTopbar, type TopbarConfig } from '@/components/nav/topbar.ts';
import { useAccount } from '@/context/AccountProvider.tsx';
import { useTag } from '@/hooks/data/useTags.ts';

export type ResolvedTopbar = Omit<TopbarConfig, 'title'> & {
  /** Already a display string; `null` means the bar shows no title. */
  title: string | null;
  /** The drawer's own mark for this page, so the two never disagree. */
  glyph?: { icon: LucideIcon } | { tagColor: string | undefined };
};

/**
 * The tag title is a deliberate second subscription to a row the tag route already watches:
 * threading the name up from the view is the parent-write `resolveTopbar` exists to avoid.
 */
export function useTopbar(): ResolvedTopbar {
  const { t } = useTranslation();
  const { status } = useAccount();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const config = resolveTopbar(pathname);

  const tagId = config.title?.kind === 'tag' ? config.title.id : undefined;
  const tag = useTag(tagId);

  let title: string | null = null;
  if (config.title?.kind === 'key') {
    title = t(config.title.key);
  } else if (config.title?.kind === 'tag') {
    // Late by a frame, or missing if the tag was deleted elsewhere. Same fallback as the
    // route's heading, so the two never disagree.
    title = tag?.name ?? t('nav.labels');
  } else if (config.title?.kind === 'settingsData') {
    title = t(status === 'signed-in' ? 'settings.pages.dataSync' : 'settings.pages.dataLocal');
  }

  const navIcon = NAV_ITEMS.find((item) => item.to === pathname)?.icon;
  const glyph =
    config.title?.kind === 'tag'
      ? { tagColor: tag?.color }
      : navIcon && config.title
        ? { icon: navIcon }
        : undefined;

  return { kind: config.kind, title, parent: config.parent, glyph };
}
