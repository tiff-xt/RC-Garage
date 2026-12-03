import { brand } from "@rc-garage/core";
import { Badge, SectionHeading } from "@rc-garage/ui";
import {
  IconCloudUpload,
  IconDevices,
  IconHome,
  IconMessage,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import { SignupForm } from "@/components/auth-forms";
import { AuthLink, AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Create an account" };

const benefits = [
  {
    icon: IconCloudUpload,
    title: "Your history is backed up",
    body: "A guest garage lives in one browser. An account keeps it safe if you clear your data or change phones.",
  },
  {
    icon: IconDevices,
    title: "The same garage everywhere",
    body: "Log a change on your phone at the track and see it on your laptop at the bench.",
  },
  {
    icon: IconMessage,
    title: "The chat assistant",
    body: "Say what you changed and it updates the rig and writes the log entry for you.",
  },
  {
    icon: IconHome,
    title: "Your guest garage comes with you",
    body: "Anything you have already added as a guest moves into your account.",
  },
];

export default function SignupPage() {
  return (
    <AuthShell
      title="Create an account"
      intro="Keep every rig and its history safe, on every device."
      footer={
        <>
          <p className="text-fg-muted">
            By creating an account you agree to the{" "}
            <AuthLink href="/terms">Terms</AuthLink> and the{" "}
            <AuthLink href="/privacy">Privacy Policy</AuthLink>.
          </p>
          <p>
            Already have an account? <AuthLink href="/login">Log in</AuthLink>
          </p>
        </>
      }
      aside={
        <section
          aria-labelledby="signup-benefits"
          className="flex flex-col gap-5 md:pt-2"
        >
          <SectionHeading id="signup-benefits">
            What an account adds
          </SectionHeading>
          <ul className="flex flex-col gap-5">
            {benefits.map((benefit) => (
              <li key={benefit.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
                  <benefit.icon aria-hidden className="size-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">{benefit.title}</p>
                  <p className="text-[0.9375rem] text-fg-muted">
                    {benefit.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      }
    >
      {/*
        A promise to early testers. The wording is deliberate and recorded
        in docs/PAYWALL-PLAN.md: change both together, and never in a way
        that takes something back from accounts that already exist.
      */}
      {brand.stage === "beta" ? (
        <div className="mb-6 flex flex-col items-start gap-2 rounded-control bg-surface-raised/60 px-4 py-3">
          <Badge tone="info">Beta</Badge>
          <p className="text-[0.9375rem]">
            {brand.name} is free during the beta. A free plan with a rig limit
            is planned for later. Accounts created during the beta keep
            unlimited rigs.
          </p>
        </div>
      ) : null}
      <SignupForm />
    </AuthShell>
  );
}
