"use client";

import {
  newPasswordInputSchema,
  passwordResetRequestSchema,
  signInInputSchema,
  signUpInputSchema,
} from "@rc-fleets/core";
import { Button, TextField } from "@rc-fleets/ui";
import { useRouter } from "next/navigation";
import { useState, type ReactNode, type SyntheticEvent } from "react";
import type { z } from "zod";
import {
  accountsClosedMessage,
  getAuthClient,
  type AuthResult,
} from "@/lib/auth";
import {
  fieldErrorsFrom,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { track } from "@/lib/analytics";
import { FormStatus } from "./form-status";

const emailMessage = "Enter an email address, like name@example.com.";
const newPasswordMessage = "Use at least 8 characters.";
const confirmMessage = "The two passwords do not match.";

function failureMessage(result: Exclude<AuthResult, { ok: true }>): string {
  switch (result.reason) {
    case "not_configured":
      return accountsClosedMessage;
    case "invalid_credentials":
      return "That email and password do not match an account.";
    case "email_not_confirmed":
      return "Confirm your email first. Open the link we sent when you signed up.";
    case "no_session":
      return "This reset link has expired or was already used. Ask for a new one.";
    case "rate_limited":
      return "Too many attempts. Wait a few minutes and try again.";
    case "failed":
      return "Something went wrong on our side. Try again in a moment.";
  }
}

interface AuthFormProps<Schema extends z.ZodType> {
  schema: Schema;
  /** Names of the fields to read from the form. */
  fields: readonly string[];
  messages: Record<string, string>;
  submit: (input: z.output<Schema>) => Promise<AuthResult>;
  successMessage: string;
  /** Where to send the person after success, unless an email step comes first. */
  redirectTo?: string;
  submitLabel: string;
  children: (errors: FieldErrors, showPasswords: boolean) => ReactNode;
  /** Adds a "Show passwords" checkbox when the form has password fields. */
  hasPasswords?: boolean;
  /** Called once the account action has gone through. */
  onSuccess?: () => void;
}

/** Validation, submission and status handling shared by every account form. */
function AuthForm<Schema extends z.ZodType>({
  schema,
  fields,
  messages,
  submit,
  successMessage,
  redirectTo,
  submitLabel,
  children,
  hasPasswords = false,
  onSuccess,
}: AuthFormProps<Schema>) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const formData = new FormData(event.currentTarget);
    const parsed = schema.safeParse(
      Object.fromEntries(
        fields.map((name) => [name, textValue(formData, name)]),
      ),
    );
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error, messages) ?? {});
      setStatus({
        tone: "error",
        message: "Fix the fields below and try again.",
      });
      return;
    }

    setErrors({});
    setIsPending(true);
    const result = await submit(parsed.data);
    if (result.ok) onSuccess?.();
    if (result.ok && redirectTo && !result.confirmEmail) {
      router.push(redirectTo);
      return;
    }
    setIsPending(false);
    setStatus(
      result.ok
        ? { tone: "success", message: successMessage }
        : {
            tone: result.reason === "not_configured" ? "info" : "error",
            message: failureMessage(result),
          },
    );
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="flex flex-col gap-5"
    >
      {children(errors, showPasswords)}
      {hasPasswords ? (
        <label className="flex min-h-11 items-center gap-3 self-start text-[0.9375rem]">
          <input
            type="checkbox"
            className="size-5 accent-(--color-secondary)"
            checked={showPasswords}
            onChange={(event) => {
              setShowPasswords(event.target.checked);
            }}
          />
          Show password
        </label>
      ) : null}
      <Button
        type="submit"
        variant="confirm"
        aria-disabled={isPending}
        className="self-start"
      >
        {isPending ? "Working…" : submitLabel}
      </Button>
      <FormStatus status={status} />
    </form>
  );
}

function EmailField({ error }: { error: string | undefined }) {
  return (
    <TextField
      label="Email"
      name="email"
      type="email"
      autoComplete="email"
      inputMode="email"
      autoCapitalize="none"
      spellCheck={false}
      required
      error={error}
    />
  );
}

export function LoginForm() {
  return (
    <AuthForm
      schema={signInInputSchema}
      fields={["email", "password"]}
      messages={{ email: emailMessage, password: "Enter your password." }}
      submit={(input) => getAuthClient().signIn(input)}
      onSuccess={() => {
        track("Logged In", { method: "email" });
      }}
      successMessage="You are logged in."
      redirectTo="/garage"
      submitLabel="Log in"
      hasPasswords
    >
      {(errors, show) => (
        <>
          <EmailField error={errors.email} />
          <TextField
            label="Password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            error={errors.password}
          />
        </>
      )}
    </AuthForm>
  );
}

export function SignupForm() {
  return (
    <AuthForm
      schema={signUpInputSchema}
      fields={["email", "password", "confirmPassword"]}
      messages={{
        email: emailMessage,
        password: newPasswordMessage,
        confirmPassword: confirmMessage,
      }}
      submit={(input) => getAuthClient().signUp(input)}
      onSuccess={() => {
        track("Signed Up", { method: "email" });
      }}
      successMessage="Almost there. Open the link we just emailed you to finish creating your account."
      redirectTo="/garage"
      submitLabel="Create account"
      hasPasswords
    >
      {(errors, show) => (
        <>
          <EmailField error={errors.email} />
          <TextField
            label="Password"
            name="password"
            type={show ? "text" : "password"}
            hint="At least 8 characters."
            autoComplete="new-password"
            required
            error={errors.password}
          />
          <TextField
            label="Confirm password"
            name="confirmPassword"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            required
            error={errors.confirmPassword}
          />
        </>
      )}
    </AuthForm>
  );
}

export function ResetRequestForm() {
  return (
    <AuthForm
      schema={passwordResetRequestSchema}
      fields={["email"]}
      messages={{ email: emailMessage }}
      submit={(input) => getAuthClient().requestPasswordReset(input)}
      successMessage="If that email has an account, a reset link is on its way."
      submitLabel="Send reset link"
    >
      {(errors) => <EmailField error={errors.email} />}
    </AuthForm>
  );
}

export function NewPasswordForm() {
  return (
    <AuthForm
      schema={newPasswordInputSchema}
      fields={["password", "confirmPassword"]}
      messages={{
        password: newPasswordMessage,
        confirmPassword: confirmMessage,
      }}
      submit={(input) => getAuthClient().setNewPassword(input)}
      successMessage="Password changed."
      redirectTo="/garage"
      submitLabel="Save new password"
      hasPasswords
    >
      {(errors, show) => (
        <>
          <TextField
            label="New password"
            name="password"
            type={show ? "text" : "password"}
            hint="At least 8 characters."
            autoComplete="new-password"
            required
            error={errors.password}
          />
          <TextField
            label="Confirm new password"
            name="confirmPassword"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            required
            error={errors.confirmPassword}
          />
        </>
      )}
    </AuthForm>
  );
}
