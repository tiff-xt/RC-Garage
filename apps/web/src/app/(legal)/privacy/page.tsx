import { brand } from "@rc-fleets/core";
import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalDocument } from "@/components/legal-document";

export const metadata: Metadata = { title: "Privacy Policy" };

/*
 * Starting draft. It describes what the app does today plus the account and
 * chat features as designed. Re-check every statement here whenever a new
 * service, tracker or data use is added.
 */
export default function PrivacyPage() {
  const { legal } = brand;
  return (
    <LegalDocument title="Privacy Policy">
      <p>
        This policy explains what information {brand.name} collects, why, and
        the choices you have. {brand.name} is operated by{" "}
        <Fill value={legal.operator} /> (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
        Questions go to <Fill value={legal.contactEmail} />.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>
          In guest mode, your garage stays in your browser. It is never sent to
          us.
        </li>
        <li>
          We count which features get used, without recording anything you type,
          so we know what to build next.
        </li>
        <li>
          With an account, we store your email address and the garage
          information you enter, so you can use it on any device.
        </li>
        <li>We do not sell your information and we do not show ads.</li>
        <li>You can download or delete your information at any time.</li>
      </ul>

      <h2>What we collect</h2>
      <h3>Guest mode</h3>
      <p>
        Everything you add as a guest (rigs, parts, specs, notes and history) is
        saved in your own browser&rsquo;s storage on your device. We cannot see
        it. Clearing your browser data erases it.
      </p>
      <h3>With an account</h3>
      <ul>
        <li>
          Your email address and a password. The password is stored in a
          scrambled (hashed) form by our sign-in provider. We never see it.
        </li>
        <li>
          If you sign in with another service, such as Google, that service
          tells us your email address, and usually your name and profile
          picture. We use the email address to find your account. We do not use
          the name or picture, and we never see your password for that service.
        </li>
        <li>
          The content you add: rigs, parts, specs, notes, history entries and
          any photos you upload.
        </li>
        <li>
          So that your garage opens with no signal, your browser may keep a copy
          of it on your device, along with any changes waiting to be sent.
          Signing out removes the copy.
        </li>
        <li>
          Messages you send to the chat assistant, and the replies it gives.
        </li>
        <li>
          When you add a rig without picking it from the list of known models,
          the make, model and type you typed, so we can add that model to the
          list. These are kept apart from your garage and deleted with your
          account.
        </li>
        <li>
          If you choose to add your own AI key, we do not store it. It is saved
          in your browser, sent to us with each chat message so the reply can be
          made, and not kept or logged afterwards.
        </li>
      </ul>
      <h3>Automatically</h3>
      <p>
        Like most websites, our hosting provider records basic technical details
        when you visit, such as your IP address, browser type and the time of
        the request. These are used to keep the service running and secure.
      </p>
      <h3>How the app is used</h3>
      <p>
        We record which features are used so we can see what is worth building:
        actions such as creating an account, adding a rig, logging a part or
        sending a chat message, and which kind of page was opened. These records
        carry a random identifier for your browser and, if you are signed in,
        the random identifier of your account. They do not carry your email
        address, your IP address, the address of the page, or anything you type:
        no rig names, notes, parts, chat messages or feedback. This applies in
        guest mode too.
      </p>
      <h3>Feedback</h3>
      <p>
        If you send feedback, we keep what you wrote, the kind of page you sent
        it from, your browser type and screen size, your account if you were
        signed in, and an email address if you chose to give one.
      </p>
      <h3>Cookies and browser storage</h3>
      <p>
        We do not use cookies for advertising or tracking. We use browser
        storage for things the site needs to work: your guest garage, your light
        or dark theme choice, and keeping you signed in. It also holds the
        random identifier used for the usage records described above.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To provide the service: save your garage and show it to you.</li>
        <li>
          To answer your chat messages, using your garage information so the
          answers are about your own rigs.
        </li>
        <li>
          To send messages about your account, such as an email confirmation or
          a password reset link.
        </li>
        <li>To keep the service secure and to fix problems.</li>
      </ul>
      <p>
        We do not use your information for advertising, and we do not send
        marketing email unless you have asked for it.
      </p>

      <h2>Who we share it with</h2>
      <p>
        We share information only with the companies that run parts of the
        service for us, and only so they can do that job:
      </p>
      <ul>
        <li>Supabase, which stores accounts and garage data.</li>
        <li>Vercel, which hosts the website.</li>
        <li>
          Amplitude, which holds the usage records described above. It receives
          no garage content and no email addresses.
        </li>
        <li>
          Sentry, which receives reports when something on the site breaks: the
          error, the page it happened on, and your browser and device type. We
          remove keys, passwords, email addresses and share links from these
          reports before they are sent, and they do not include your garage or
          chat messages.
        </li>
        <li>
          {/*
            Based on Groq's published data page
            (console.groq.com/docs/your-data). Re-read it before launch and
            whenever the provider or plan changes.
          */}
          <Fill value={legal.aiProvider} />, which generates the chat
          assistant&rsquo;s replies. When you use chat, your message and the
          relevant parts of your garage are sent to it. When you import rigs
          from a list, the text of that list is sent to it to be read, and we do
          not keep the list ourselves. Groq says it does not keep this content
          by default and does not use it to train AI models, though it may hold
          it for a short time to investigate errors or abuse.
        </li>
        <li>
          If you add your own AI key in Settings, the AI service you chose
          (Groq, OpenAI, Anthropic or Google) instead. Your chat messages, any
          list you import and the relevant parts of your garage are sent to that
          service under your own account with it, and its terms and privacy
          policy apply to how it handles them. When the assistant searches the
          web on your key, that service runs the search; the search words it
          writes can include details from your question.
        </li>
      </ul>
      <p>
        We may also disclose information if the law requires it, or to protect
        the rights and safety of our users or the service. If the service is
        ever transferred to a new operator, your information would move with it,
        and we would tell you first.
      </p>

      <h2>Sharing a rig</h2>
      <p>
        Your rigs are private unless you choose to share one. If you create a
        share link for a rig, anyone who has the link can see that rig&rsquo;s
        name, type, make, model, photos, current parts and specs, and its
        history log unless you switch that off. They cannot see your notes on
        the rig, your other rigs, your email address or your account. You can
        stop sharing at any time, and the link stops working straight away.
        Think about what your photos and history entries show before you share
        them.
      </p>

      <h2>Where it is stored</h2>
      <p>
        Our providers store and process information in the United States and
        other countries. If you use {brand.name} from outside the United States,
        your information will be transferred to and processed there.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep account information for as long as your account exists. When you
        delete something, or delete your account, we remove it from our live
        systems. Copies in routine backups are removed as those backups expire.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>
          Download your data: use &ldquo;Download backup&rdquo; in{" "}
          <Link href="/settings">Settings</Link>.
        </li>
        <li>Correct it: edit any rig or entry you wrote.</li>
        <li>
          Delete it: delete rigs and entries in the app, or delete your whole
          account with &ldquo;Delete account&rdquo; in{" "}
          <Link href="/settings">Settings</Link>.
        </li>
      </ul>
      <p>
        Depending on where you live, the law may give you further rights, such
        as asking for a copy of your information, asking us to correct or delete
        it, or objecting to how it is used. To use any of these, email{" "}
        <Fill value={legal.contactEmail} />. We will not treat you differently
        for asking. If you are in the European Economic Area or the United
        Kingdom, you also have the right to complain to your local data
        protection authority.
      </p>

      <h2>Children</h2>
      <p>
        {brand.name} is not directed to children under 13, and we do not
        knowingly collect personal information from them. If you believe a child
        under 13 has created an account, email us and we will delete it.
      </p>

      <h2>Security</h2>
      <p>
        We use reasonable measures to protect your information, including
        encrypted connections and access rules that limit each account to its
        own data. No online service can promise perfect security.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we change this policy we will update the date at the top. If a change
        is significant, we will tell account holders by email or with a notice
        in the app before it takes effect.
      </p>

      <h2>Contact</h2>
      <p>
        <Fill value={legal.operator} />, <Fill value={legal.contactEmail} />
      </p>
    </LegalDocument>
  );
}
