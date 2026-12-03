import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";
import { AuthLink, AuthShell } from "@/components/auth-shell";
import { SocialLogins } from "@/components/social-logins";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell
      title="Log in"
      intro="Pick up your garage where you left it."
      footer={
        <>
          <p>
            <AuthLink href="/reset-password">Forgot your password?</AuthLink>
          </p>
          <p>
            New here? <AuthLink href="/signup">Create an account</AuthLink>
          </p>
        </>
      }
    >
      <SocialLogins from="login">
        <LoginForm />
      </SocialLogins>
    </AuthShell>
  );
}
