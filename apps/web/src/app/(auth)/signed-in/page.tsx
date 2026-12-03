import type { Metadata } from "next";
import { AuthLink, AuthShell } from "@/components/auth-shell";
import { SignedInScreen } from "@/components/signed-in-screen";

export const metadata: Metadata = {
  title: "Signing you in",
  robots: { index: false },
};

/** Where a sign-in service, such as Google, sends people back to. */
export default function SignedInPage() {
  return (
    <AuthShell
      title="Signing you in"
      intro="One moment while we open your garage."
      footer={
        <p>
          <AuthLink href="/garage">Open the garage as a guest</AuthLink>
        </p>
      }
    >
      <SignedInScreen />
    </AuthShell>
  );
}
