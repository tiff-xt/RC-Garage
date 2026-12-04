import { brand } from "@rc-fleets/core";
import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalDocument } from "@/components/legal-document";

export const metadata: Metadata = { title: "Terms of Use" };

/*
 * Starting draft for a free hobby service with no payments. It needs a
 * lawyer's review before paid plans, public sharing features or a business
 * entity are added.
 */
export default function TermsPage() {
  const { legal } = brand;
  return (
    <LegalDocument title="Terms of Use">
      <p>
        These terms are an agreement between you and{" "}
        <Fill value={legal.operator} /> (&ldquo;we&rdquo;, &ldquo;us&rdquo;),
        who operates {brand.name}. By using {brand.name} you agree to them. If
        you do not agree, please do not use it.
      </p>

      <h2>Who can use it</h2>
      <p>
        You must be at least 13 years old. If you are under 18, you need a
        parent or guardian&rsquo;s permission.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Give a real email address you can receive mail at.</li>
        <li>
          Keep your password to yourself. You are responsible for what happens
          under your account.
        </li>
        <li>Tell us if you think someone else has got into your account.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        What you put into {brand.name} (your rigs, parts, notes and history) is
        yours. You give us permission to store and process it only as needed to
        run the service for you. How we handle it is described in the{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>break the law or infringe anyone else&rsquo;s rights;</li>
        <li>
          try to get into other people&rsquo;s accounts or data, or probe or
          disrupt the service;
        </li>
        <li>
          use automated tools to scrape the service or to overload it, including
          the chat assistant;
        </li>
        <li>upload anything harmful, such as malware.</li>
      </ul>
      <p>We may suspend or close an account that breaks these terms.</p>

      <h2>The chat assistant</h2>
      <p>
        The assistant is an automated tool. It can be wrong, out of date or
        incomplete, including about your own garage. Check anything that matters
        against the manufacturer&rsquo;s documentation before you rely on it.
      </p>
      <p>
        You can choose to run the assistant on your own account with an AI
        service by adding your key in Settings. If you do, that service&rsquo;s
        terms apply to your use of it, any charges it makes are yours to pay,
        and keeping your key safe is your responsibility. With your own key the
        assistant may search the web, which that service may charge for. Web
        pages can be wrong too: the assistant lists the pages it used so you can
        check them.
      </p>

      <h2>Safety</h2>
      <p>
        Radio-controlled vehicles, their batteries (especially lithium
        batteries) and their electronics can cause fire, injury and damage.
        Information in {brand.name}, whether written by you or produced by the
        assistant, is for record keeping and general reference. It is not
        professional advice. You are responsible for building, charging,
        maintaining and running your vehicles safely, and for following the laws
        that apply where you run them, including rules for drones and other
        aircraft.
      </p>

      <h2>The service</h2>
      <p>
        {brand.name} is provided free of charge. We may change it, add or remove
        features, or stop offering it. If we plan to shut it down we will try to
        give notice so you can download your data. Keep your own backup of
        anything important: use &ldquo;Download backup&rdquo; in{" "}
        <Link href="/settings">Settings</Link>.
      </p>

      <h2>No warranty</h2>
      <p>
        {brand.name} is provided &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo;, without warranties of any kind, whether express or
        implied, including implied warranties of merchantability, fitness for a
        particular purpose and non-infringement. We do not promise that it will
        be uninterrupted, error-free or that your data will never be lost.
      </p>

      <h2>Limit of liability</h2>
      <p>
        To the fullest extent the law allows, we are not liable for any
        indirect, incidental, special, consequential or punitive damages, or for
        loss of data, arising from your use of {brand.name}. Our total liability
        for any claim relating to the service is limited to the greater of the
        amount you paid us in the twelve months before the claim, or 50 US
        dollars. Some places do not allow some of these limits, so parts of this
        section may not apply to you.
      </p>

      <h2>Ending these terms</h2>
      <p>
        You can stop using {brand.name} at any time and ask us to delete your
        account. We may end or suspend your access if you break these terms. The
        sections on warranty, liability and governing law continue to apply
        afterwards.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. If a change is significant, we will tell
        account holders by email or with a notice in the app before it takes
        effect. Continuing to use {brand.name} after that means you accept the
        new terms.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the State of{" "}
        <Fill value={legal.governingLaw} />, United States, without regard to
        its conflict of law rules. If you are a consumer living outside the
        United States, you keep any protections your local law says cannot be
        waived.
      </p>

      <h2>Contact</h2>
      <p>
        <Fill value={legal.operator} />, <Fill value={legal.contactEmail} />
      </p>
    </LegalDocument>
  );
}
