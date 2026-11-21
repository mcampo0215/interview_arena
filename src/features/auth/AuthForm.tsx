"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { safeRedirectPath, signInSchema, signUpSchema } from "@/lib/validation/profile";

type Mode = "sign-in" | "sign-up";
type FieldErrors = Partial<Record<"email" | "password" | "name" | "handle", string>>;

const inputClass =
  "h-11 w-full rounded-full border-2 border-ink/15 bg-paper px-4 text-sm font-semibold hover:border-ink/40 focus-visible:border-ink aria-[invalid=true]:border-[#d4493b]";

function Field({
  label,
  error,
  hint,
  children,
  id,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  id: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-bold text-[#d4493b]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeRedirectPath(params.get("next"));
  const session = authClient.useSession();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const ids = { email: useId(), password: useId(), name: useId(), handle: useId() };
  const isSignUp = mode === "sign-up";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = isSignUp ? signUpSchema.safeParse(data) : signInSchema.safeParse(data);
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        fieldErrors[key] ??= issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    const signUp = isSignUp ? signUpSchema.safeParse(data) : null;
    const result = signUp?.success
      ? await authClient.signUp.email(signUp.data)
      : await authClient.signIn.email(parsed.data);
    if (result.error) {
      setSubmitting(false);
      setFormError(
        result.error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : isSignUp
            ? (result.error.message ?? "Could not create the account.")
            : "Incorrect email or password.",
      );
      return;
    }
    router.replace(next);
    router.refresh();
  }

  if (session.data) {
    return (
      <div className="space-y-4 rounded-3xl border border-line bg-surface p-6">
        <p className="text-sm">
          You are signed in as <span className="font-mono font-bold">@{session.data.user.handle}</span>.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={next} className={buttonClasses({ variant: "accent" })}>
            Continue
          </Link>
          <Button variant="secondary" onClick={() => void authClient.signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  const describedBy = (key: keyof FieldErrors, hint = false) =>
    errors[key] ? `${ids[key]}-error` : hint ? `${ids[key]}-hint` : undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5 rounded-3xl border-2 border-ink bg-surface p-6 shadow-[6px_6px_0_0_var(--color-ink)] sm:p-8">
      {isSignUp ? (
        <>
          <Field id={ids.name} label="Display name" error={errors.name} hint="Shown on your player card. 1–24 characters.">
            <input
              id={ids.name}
              name="name"
              autoComplete="nickname"
              maxLength={24}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={describedBy("name", true)}
              className={inputClass}
            />
          </Field>
          <Field id={ids.handle} label="Handle" error={errors.handle} hint="Permanent. 3–20 lowercase letters, numbers, or underscores.">
            <input
              id={ids.handle}
              name="handle"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              aria-invalid={Boolean(errors.handle)}
              aria-describedby={describedBy("handle", true)}
              className={cn(inputClass, "font-mono")}
            />
          </Field>
        </>
      ) : null}
      <Field id={ids.email} label="Email" error={errors.email}>
        <input
          id={ids.email}
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={describedBy("email")}
          className={inputClass}
        />
      </Field>
      <Field id={ids.password} label="Password" error={errors.password} hint={isSignUp ? "At least 10 characters." : undefined}>
        <input
          id={ids.password}
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          maxLength={128}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={describedBy("password", isSignUp)}
          className={inputClass}
        />
      </Field>

      <p role="alert" className="min-h-5 text-sm font-bold text-[#d4493b]">
        {formError}
      </p>

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={submitting}>
        {submitting ? (isSignUp ? "Creating account…" : "Signing in…") : isSignUp ? "Create account" : "Sign in"}
      </Button>

      <p className="text-center text-sm text-muted">
        {isSignUp ? "Already have an account? " : "New to the arena? "}
        <Link
          href={`${isSignUp ? "/sign-in" : "/sign-up"}${next !== "/profile" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-bold text-ink underline underline-offset-4 hover:no-underline"
        >
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
      {!isSignUp ? (
        <p className="text-center text-xs text-muted">Password reset needs email delivery, which is not set up yet.</p>
      ) : null}
    </form>
  );
}
