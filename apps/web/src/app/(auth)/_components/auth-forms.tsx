"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormError, TextField } from "@/components/ui/field";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { DEFAULT_AFTER_LOGIN } from "@/lib/safe-redirect";
import { useForgotPassword, useLogin, useMe, useRegister, useResetPassword } from "@/queries/auth";

/** Already logged in (e.g. opened /login in a new tab)? Go straight on. */
function useRedirectIfLoggedIn(next: string) {
  const router = useRouter();
  const { data: user } = useMe();
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);
}

/** Keep ?next= when switching between login and register, e.g. during an invite. */
function withNext(path: string, next: string) {
  return next === DEFAULT_AFTER_LOGIN ? path : `${path}?next=${encodeURIComponent(next)}`;
}

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const login = useLogin();
  useRedirectIfLoggedIn(next);

  // Uncontrolled so password managers work as expected.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate(
      { email: String(form.get("email")), password: String(form.get("password")) },
      { onSuccess: () => router.replace(next) },
    );
  }

  const fieldErrors = getFieldErrors(login.error);
  // 401 = wrong email or password: a form-level message, not attached to one field.
  const formError =
    login.isError && getStatus(login.error) !== 400 ? getErrorMessage(login.error) : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="heading-5">Log in</h1>
      </div>

      <FormError message={formError} />

      <div className="flex flex-col gap-4">
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          placeholder="you@company.com"
          required
          error={fieldErrors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={fieldErrors.password}
          labelAside={
            <Link href="/forgot-password" className="rounded-sm caption-1 text-action hover:underline">
              Forgot password?
            </Link>
          }
        />
      </div>

      <Button type="submit" disabled={login.isPending}>
        {login.isPending ? "Logging in…" : "Log in"}
      </Button>

      <p className="body-6 text-center text-fg-subtle">
        New to SyncSpace?{" "}
        <Link href={withNext("/register", next)} className="body-5 text-action hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const register = useRegister();
  useRedirectIfLoggedIn(next);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    register.mutate(
      {
        name: String(form.get("name")),
        email: String(form.get("email")),
        password: String(form.get("password")),
      },
      { onSuccess: () => router.replace(next) },
    );
  }

  const fieldErrors = getFieldErrors(register.error);
  const formError =
    register.isError && getStatus(register.error) !== 400 ? getErrorMessage(register.error) : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="heading-5">Create your account</h1>
        <p className="body-6 text-fg-subtle">Free, no credit card.</p>
      </div>

      <FormError message={formError} />

      <div className="flex flex-col gap-4">
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          required
          maxLength={50}
          error={fieldErrors.name}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          placeholder="you@company.com"
          required
          error={fieldErrors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          error={fieldErrors.password}
        />
      </div>

      <Button type="submit" disabled={register.isPending}>
        {register.isPending ? "Creating account…" : "Create account"}
      </Button>

      <p className="body-6 text-center text-fg-subtle">
        Already have an account?{" "}
        <Link href={withNext("/login", next)} className="body-5 text-action hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const forgot = useForgotPassword();
  const [sentTo, setSentTo] = useState<string>();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    forgot.mutate({ email }, { onSuccess: () => setSentTo(email.trim()) });
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="heading-5">Check your email</h1>
          <p className="body-6 text-fg-subtle">
            If there&apos;s an account for {sentTo}, we&apos;ve sent it a link to choose a new password. The link
            works once, for the next hour.
          </p>
        </div>
        <Link href="/login" className={buttonClasses("secondary", "md")}>
          Back to log in
        </Link>
      </div>
    );
  }

  const fieldErrors = getFieldErrors(forgot.error);
  const formError =
    forgot.isError && getStatus(forgot.error) !== 400 ? getErrorMessage(forgot.error) : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="heading-5">Reset your password</h1>
        <p className="body-6 text-fg-subtle">Enter the email you log in with and we&apos;ll send you a link.</p>
      </div>

      <FormError message={formError} />

      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        spellCheck={false}
        placeholder="you@company.com"
        required
        error={fieldErrors.email}
      />

      <Button type="submit" disabled={forgot.isPending}>
        {forgot.isPending ? "Sending…" : "Send reset link"}
      </Button>

      <p className="body-6 text-center text-fg-subtle">
        Remembered it?{" "}
        <Link href="/login" className="body-5 text-action hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const reset = useResetPassword();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reset.mutate({ token, password: String(new FormData(event.currentTarget).get("password")) });
  }

  if (reset.isSuccess) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="heading-5">Password changed</h1>
          <p className="body-6 text-fg-subtle">
            Log in with your new password. Any other devices you were logged in on have been signed out.
          </p>
        </div>
        <Link href="/login" className={buttonClasses("primary", "md")}>
          Log in
        </Link>
      </div>
    );
  }

  const fieldErrors = getFieldErrors(reset.error);
  // An expired or used link is a 400 without field errors.
  const formError = reset.isError && !fieldErrors.password ? getErrorMessage(reset.error) : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="heading-5">Choose a new password</h1>
      </div>

      {formError ? (
        <div className="flex flex-col gap-2">
          <FormError message={formError} />
          <Link href="/forgot-password" className="w-fit rounded-sm body-5 text-action hover:underline">
            Send a new link
          </Link>
        </div>
      ) : null}

      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={fieldErrors.password}
      />

      <Button type="submit" disabled={reset.isPending}>
        {reset.isPending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
