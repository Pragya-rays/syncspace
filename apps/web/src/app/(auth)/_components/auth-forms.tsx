"use client";
// Folders starting with "_" are private in the App Router: never turned into URLs.
// A handy place for components that only these pages use.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { FormError, TextField } from "@/components/ui/field";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { DEFAULT_AFTER_LOGIN } from "@/lib/safe-redirect";
import { useLogin, useMe, useRegister } from "@/queries/auth";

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

  // Uncontrolled inputs: the browser keeps the values; we read them once, on submit.
  // No re-render on every keystroke, and password managers work as expected.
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
        <p className="body-6 text-fg-subtle">Pick up where your team left off.</p>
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
          placeholder="dana@company.com"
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
        <p className="body-6 text-fg-subtle">Start a workspace and bring your team in.</p>
      </div>

      <FormError message={formError} />

      <div className="flex flex-col gap-4">
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          placeholder="Dana Reyes"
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
          placeholder="dana@company.com"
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
