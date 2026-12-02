import type { Metadata } from "next";
import { ResetRequestForm } from "@/components/auth-forms";
import { AuthLink, AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Reset your password" };

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      intro="Enter the email you signed up with and we will send you a link to choose a new password."
      footer={
        <p>
          Remembered it? <AuthLink href="/login">Back to log in</AuthLink>
        </p>
      }
    >
      <ResetRequestForm />
    </AuthShell>
  );
}
