import { Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TagPopover } from '@/components/tags/TagPopover.tsx';
import type { NoteLabels } from '@/components/tags/useNoteLabels.ts';
import { IconTooltip } from '@/components/ui/tooltip.tsx';
import { useTags } from '@/hooks/data/useTags.ts';
import { useIsMobile } from '@/hooks/use-mobile.tsx';

/**
 * The one place labels are assigned (CLAUDE.md, Tags). On a phone it is an icon like its
 * neighbours, so the pinned row keeps one line with Share in it.
 */
export function NoteLabelTrigger({ labels, className }: { labels: NoteLabels; className: string }) {
  const { t } = useTranslation();
  const tags = useTags();
  const isMobile = useIsMobile();

  return (
    <TagPopover
      tags={tags}
      assignedIds={labels.assignedIds}
      onToggle={(tag) => void labels.toggle(tag)}
      onCreate={(name) => void labels.create(name)}
      trigger={
        isMobile ? (
          <IconTooltip label={t('tags.add')}>
            <button type="button" aria-label={t('tags.add')} className={className}>
              <Tag className="size-4" aria-hidden />
            </button>
          </IconTooltip>
        ) : undefined
      }
    />
  );
}
