import { useTranslation } from 'react-i18next';
import { Toaster as Sonner } from 'sonner';
import { useTheme } from '@/context/themeProvider.tsx';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme();
  const { t } = useTranslation();

  return (
    <Sonner
      theme={resolvedTheme}
      // Sonner's unlayered stylesheet beats any Tailwind utility, so its font and colours are set
      // here, the colours through the variables it paints with.
      style={
        {
          fontFamily: 'var(--font-sans)',
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as React.CSSProperties
      }
      // No hotkey: its Alt+T is Option+T, a typed character, on a Mac. Sonner has no off switch and
      // `[]` matches every key, so this names a code no key has, which its label then strips to "".
      hotkey={['Key']}
      offset={{ bottom: 'var(--toast-bottom, 24px)' }}
      mobileOffset={{ bottom: 'var(--toast-bottom, 16px)' }}
      duration={3000}
      closeButton
      toastOptions={{
        closeButtonAriaLabel: t('toast.close'),
        // Sonner positions the disc absolutely, which the halo needs and its own rule keeps.
        classNames: { closeButton: 'touch-reach' },
      }}
      {...props}
    />
  );
};

export { Toaster };
