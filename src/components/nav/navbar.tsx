import { Link } from '@tanstack/react-router';
import { Check, Globe, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { LocaleFlag } from '@/components/LocaleFlag.tsx';
import { BackButton } from '@/components/nav/BackButton.tsx';
import { publishNavHeight } from '@/components/nav/navHeight.ts';
import { type ResolvedTopbar, useTopbar } from '@/components/nav/useTopbar.ts';
import { SearchInput } from '@/components/searchInput.tsx';
import { ThemeModeToggleButton } from '@/components/themeModeToggleButton';
import { AppBar } from '@/components/ui/AppBar.tsx';
import { Button } from '@/components/ui/button.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar.tsx';
import { IconTooltip } from '@/components/ui/tooltip.tsx';
import { useIsFeedRoute } from '@/hooks/useNoteSearchState.ts';
import { CHROME_ICON_BUTTON } from '@/lib/chrome-controls.ts';
import { listLocales } from '@/lib/locales.ts';
import { noteColorAttrs } from '@/lib/note-colors.ts';

function Navbar() {
  const { t, i18n } = useTranslation();
  // Settings has no feed, so it gets no search box: a control that silently
  // does nothing is worse than an absent one.
  const searchable = useIsFeedRoute();
  // Shared with Settings → Language, so the two never offer different languages.
  const locales = listLocales();
  // Mobile only. Desktop needs none of it: the rail is permanently visible, so
  // it already says where you are and reaches everywhere in one click.
  const topbar = useTopbar();

  return (
    // z-10 matches the sidebar panel and stays under QuickCaptureBar's z-40. The safe
    // insets pad the header itself, so `bg-chrome` paints under the status bar.
    <header
      ref={publishNavHeight}
      className="nav-scroll-shadow sticky top-0 z-10 bg-chrome pt-[var(--safe-top)] pr-[var(--safe-right)] pl-[var(--safe-left)] sm:border-b"
    >
      {/* Search sits over the capture bar at its width (`--feed-column`), so this container is
          as wide as the bar's. The open sidebar decides whether one row fits; else search drops
          below. */}
      <div className="@container hidden px-4 py-2 sm:block">
        <div className="grid feed-row:grid-cols-[minmax(var(--header-side),1fr)_var(--feed-column)_minmax(var(--header-side),1fr)] grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2">
          <SidebarTrigger className="justify-self-start" />

          {searchable && (
            <div className="col-span-3 feed-row:col-span-1 feed-row:col-start-2 feed-row:row-start-1 row-start-2 mx-auto w-full max-w-lg">
              <SearchInput />
            </div>
          )}

          <div className="col-start-3 flex items-center gap-3 justify-self-end">
            <DropdownMenu>
              <IconTooltip label={t('settings.locale.label')}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={CHROME_ICON_BUTTON}
                    aria-label={t('settings.locale.label')}
                  >
                    <Globe />
                  </Button>
                </DropdownMenuTrigger>
              </IconTooltip>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  {locales.map((locale) => {
                    const isActive = i18n.resolvedLanguage === locale.code;
                    return (
                      <DropdownMenuItem
                        key={locale.code}
                        onClick={() => {
                          void i18n.changeLanguage(locale.code);
                        }}
                      >
                        <Check className={isActive ? 'opacity-100' : 'opacity-0'} />
                        <LocaleFlag locale={locale} />
                        {locale.name}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <ThemeModeToggleButton />
            <IconTooltip label={t('nav.settings')}>
              <Button variant="ghost" size="icon" className={CHROME_ICON_BUTTON} asChild>
                <Link to="/settings" aria-label={t('nav.settings')} data-tour="settings-gear">
                  <Settings />
                </Link>
              </Button>
            </IconTooltip>
          </div>
        </div>
      </div>

      {/* A Destination gets the drawer trigger, a page with a parent gets back
          (`topbar.ts`). */}
      <div className="sm:hidden">
        <AppBar
          // One height on every page, with room for a feed's legend, so the bar never jumps.
          className="min-h-17.5 py-3"
          left={
            topbar.kind === 'destination' ? (
              <SidebarTrigger />
            ) : (
              <BackButton fallback={topbar.parent} />
            )
          }
          // A feed keeps one row like the Feed's; its title rides on the search box's edge.
          center={
            searchable ? (
              <SearchInput
                scope={
                  topbar.title && (
                    <>
                      <TopbarGlyph glyph={topbar.glyph} />
                      <span className="truncate">{topbar.title}</span>
                    </>
                  )
                }
              />
            ) : (
              topbar.title && (
                <span className="truncate font-medium text-title">{topbar.title}</span>
              )
            )
          }
          right={
            topbar.kind === 'destination' && (
              <Button variant="ghost" size="icon" className={CHROME_ICON_BUTTON} asChild>
                <Link to="/settings" aria-label={t('nav.settings')} data-tour="settings-gear">
                  <Settings />
                </Link>
              </Button>
            )
          }
        />
      </div>
    </header>
  );
}

function TopbarGlyph({ glyph }: { glyph: ResolvedTopbar['glyph'] }) {
  if (!glyph) return null;
  if ('icon' in glyph) return <glyph.icon aria-hidden />;
  return (
    <span
      {...noteColorAttrs(glyph.tagColor)}
      className="size-3 shrink-0 rounded-full border border-input bg-note-swatch-ring"
      aria-hidden
    />
  );
}

export { Navbar };
