import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeading } from '@/components/PageHeading.tsx';

/**
 * The frame every Settings page shares, the Home included. `settled` marks the Home once the
 * server has answered, which the Tour waits for (CLAUDE.md, Onboarding).
 */
export function SettingsFrame({
  titleKey,
  home = false,
  settled,
  children,
}: {
  titleKey: string;
  home?: boolean;
  settled?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  // Back from a subpage lands on the link that opened it, not above every row.
  const linkTo = (path: string) =>
    [...(frameRef.current?.querySelectorAll('a') ?? [])].find(
      (link) => link.getAttribute('href') === path
    );

  return (
    <div ref={frameRef} className="mx-auto max-w-2xl" data-settled={settled || undefined}>
      {/* Below `sm:` the app bar's Back arrow does this. */}
      {!home && (
        <Link
          to="/settings"
          className="mb-2 -ml-2 hidden min-h-11 items-center gap-1.5 rounded-control px-2 text-foreground text-sm hover:bg-accent sm:inline-flex [&_svg]:size-4"
        >
          <ArrowLeft aria-hidden />
          {t('nav.settings')}
        </Link>
      )}
      <PageHeading returnTarget={home ? linkTo : undefined}>{t(titleKey)}</PageHeading>
      {children}
    </div>
  );
}
