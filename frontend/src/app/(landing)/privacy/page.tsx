import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "How this HireLoop instance handles your data.",
};

/**
 * A short, generic notice for a self-hosted instance. HireLoop has no company
 * behind it: whoever runs this server is the operator, and the operator should
 * edit this page to add a contact address and anything their setup changes
 * (an AI provider, an email service, a CAPTCHA).
 */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Notice">
      <p>
        This HireLoop instance is run by its operator, the person or team who installed it on their
        own server. HireLoop is open-source software; its authors do not run this instance and do
        not receive your data.
      </p>

      <h2>What Is Stored</h2>
      <p>
        Your account (email address and a password hash), the profile, resumes, cover letters,
        answers and applications you add, the jobs you save, and the files you upload. All of it
        lives in the database and file storage on the operator&apos;s server.
      </p>

      <h2>Who Can See It</h2>
      <p>
        The operator controls the server and can read what it holds, including backups. Other users
        of this instance cannot see your data. Ask the operator who else has access.
      </p>

      <h2>Services The Operator May Turn On</h2>
      <p>
        By default the server sends nothing to outside services. The operator may connect an AI
        model provider (to write drafts and tailor resumes), an email service (for sign-in and
        alert emails), or a CAPTCHA. If they do, the text those features need is sent to that
        provider. Ask the operator which ones are on.
      </p>

      <h2>The Browser Extension</h2>
      <p>
        The HireLoop Chrome extension talks only to the server address you give it. It fills job
        application forms from your saved data, and you review and submit every application
        yourself.
      </p>

      <h2>Your Choices</h2>
      <p>
        You can edit or delete your data in the app. To delete your account or get a copy of
        everything stored, contact the operator.
      </p>

      <p>
        See also the <Link href="/terms">Terms</Link>.
      </p>
    </LegalPage>
  );
}
