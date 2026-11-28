import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/Spinner.tsx';
import { DeviceName, Password, Username } from '@/contract/index.ts';
import { ProblemError } from '@/data/http/hal.ts';
import { platformOf } from '@/lib/deviceName.ts';
import { cn } from '@/lib/utils';

export type AccountValues = { username: string; password: string; deviceName: string };

/**
 * A 401 means a wrong password when one was typed, and a spent or expired link when a
 * Pairing Link was followed: the server never says why (backend ADR 0001).
 */
function accountErrorKey(error: unknown, via: 'password' | 'link'): string {
  if (error instanceof ProblemError) {
    if (error.status === 401) {
      return via === 'password' ? 'account.errors.wrongCredentials' : 'account.errors.linkUsed';
    }
    if (error.status === 409) return 'account.errors.usernameTaken';
    return 'account.errors.unknown';
  }
  // `fetch` rejects with a TypeError when nothing answered at all.
  return error instanceof TypeError ? 'account.errors.unreachable' : 'account.errors.unknown';
}

/** A submit that shows its failure in the form: `busy` while `act` runs, `error` a locale key. */
export function useAccountSubmit(via: 'password' | 'link') {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (act: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await act();
    } catch (caught) {
      setError(accountErrorKey(caught, via));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, clearError: () => setError(null), submit };
}

function useDefaultDeviceName(): string {
  const { t } = useTranslation();
  const { browser, system } = platformOf(navigator.userAgent);
  return system ? t('account.deviceName.default', { browser, system }) : browser;
}

type FieldProps = { label: string; hint?: string } & React.ComponentProps<typeof Input>;

function Field({ label, hint, end, className, ...input }: FieldProps & { end?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          className={cn('touch-target', className)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          required
          {...input}
        />
        {end}
      </div>
      {hint && (
        <span id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </span>
      )}
    </div>
  );
}

/** Edge draws its own reveal, hidden here so a field never shows two. */
export function PasswordField(props: Omit<FieldProps, 'type' | 'className'>) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={shown ? 'text' : 'password'}
      className="coarse:pe-12 pe-10 [&::-ms-reveal]:hidden"
      end={
        <Button
          type="button"
          variant="transparent"
          size="icon"
          aria-pressed={shown}
          aria-label={t('account.showPassword')}
          // A tap would take focus from the field and close a phone's keyboard mid-password. Not for a
          // mouse: Chrome then puts the caret back at the start when `type` changes.
          onPointerDown={(event) => event.pointerType !== 'mouse' && event.preventDefault()}
          onClick={() => setShown((s) => !s)}
          className="absolute inset-y-0 end-0 h-auto hover:text-foreground"
        >
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      }
    />
  );
}

/**
 * The one form behind sign-in, creating the Owner, joining by Invite and pairing.
 * `onSubmit` throws to show an error; `via` says what a 401 means.
 */
export function AccountForm({
  credentials,
  submitLabel,
  via,
  onSubmit,
  secondary,
}: {
  /** `current` signs in with a password; `new` chooses one; absent asks for none. */
  credentials?: 'current' | 'new';
  submitLabel: string;
  via: 'password' | 'link';
  onSubmit: (values: AccountValues) => Promise<void>;
  /** A second action beside submit, such as Cancel in a dialog. */
  secondary?: ReactNode;
}) {
  const { t } = useTranslation();
  const defaultName = useDefaultDeviceName();
  const [values, setValues] = useState<AccountValues>({
    username: '',
    password: '',
    deviceName: defaultName,
  });
  const { busy, error, submit } = useAccountSubmit(via);
  const errorId = useId();

  const set = (key: keyof AccountValues) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: event.target.value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(() => onSubmit({ ...values, username: values.username.trim() }));
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={handleSubmit}
      aria-describedby={error ? errorId : undefined}
    >
      {credentials && (
        <>
          <Field
            label={t('account.username')}
            value={values.username}
            onChange={set('username')}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            pattern="\s*\S+\s*"
            maxLength={Username.maxLength ?? undefined}
            hint={credentials === 'new' ? t('account.usernameHint') : undefined}
          />
          <PasswordField
            label={t('account.password')}
            value={values.password}
            onChange={set('password')}
            autoComplete={credentials === 'new' ? 'new-password' : 'current-password'}
            minLength={Password.minLength ?? undefined}
            maxLength={Password.maxLength ?? undefined}
            hint={credentials === 'new' ? t('account.passwordHint') : undefined}
          />
        </>
      )}
      <Field
        label={t('account.deviceName.label')}
        hint={t('account.deviceName.hint')}
        value={values.deviceName}
        onChange={set('deviceName')}
        maxLength={DeviceName.maxLength ?? undefined}
      />
      {error && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {t(error)}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {secondary}
        <Button type="submit" aria-disabled={busy} className="gap-1">
          {busy && <Spinner />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
