import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { LocaleFlag } from '@/components/LocaleFlag.tsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.tsx';
import { THEMES, useTheme } from '@/context/themeProvider.tsx';
import { listLocales } from '@/lib/locales.ts';
import { SegmentedSetting, SettingsRow, SettingsSection } from './SettingsSection.tsx';

/**
 * Not a `PreferencesProvider` field: i18next's detector owns the language and keeps it in
 * `localStorage` itself (CLAUDE.md, i18n). A Select, because the list outgrows a segmented control.
 */
export function LanguageAndThemeSection() {
  const { t, i18n } = useTranslation();
  const locales = listLocales();
  const id = useId();

  return (
    <SettingsSection title={t('settings.general.languageAndTheme')}>
      <SettingsRow label={t('settings.locale.label')} controlId={id}>
        <Select
          value={i18n.resolvedLanguage}
          onValueChange={(code) => {
            void i18n.changeLanguage(code);
          }}
        >
          <SelectTrigger id={id} className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {locales.map((locale) => (
              <SelectItem key={locale.code} value={locale.code}>
                <LocaleFlag locale={locale} />
                <span lang={locale.code}>{locale.name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingsRow>
      <ThemeSetting />
    </SettingsSection>
  );
}

/** Not a Preference: `ThemeProvider` keeps the theme under its own storage key (CLAUDE.md, Theming). */
function ThemeSetting() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  return (
    <SegmentedSetting
      label={t('settings.theme.label')}
      value={theme}
      options={THEMES.map((option) => ({ value: option, label: t(`settings.theme.${option}`) }))}
      onChange={setTheme}
    />
  );
}
