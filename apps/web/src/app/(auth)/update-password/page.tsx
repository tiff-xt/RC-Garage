import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth-forms";
import { AuthLink, AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Choose a new password" };

/** Where the emailed reset link lands. */
export default function UpdatePasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      intro="Pick a password you do not use anywhere else."
      footer={
        <p>
          <AuthLink href="/login">Back to log in</AuthLink>
        </p>
      }
    >
      <NewPasswordForm />
    </AuthShell>
  );
}
