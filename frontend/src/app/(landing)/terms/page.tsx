import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using this HireLoop instance.",
};

/**
 * A short, generic notice for a self-hosted instance. The operator of the
 * server should edit this page to add their own rules and a contact address.
 */
export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p>
        This HireLoop instance is run by its operator, the person or team who installed it on their
        own server. By using it you agree to the rules the operator sets and to these terms.
      </p>

      <h2>Use Of The Service</h2>
      <p>
        Use this instance to manage your own job search. Do not give false information to
        employers, do not break the law, and do not try to disrupt the server or other people&apos;s
        use of it. The operator may suspend or delete accounts that do.
      </p>

      <h2>Your Content</h2>
      <p>
        You own what you upload. You are responsible for the accuracy of the resumes, answers and
        applications you send. Review everything the app or the extension fills in before you
        submit it.
      </p>

      <h2>No Warranty</h2>
      <p>
        HireLoop is open-source software provided as is, without warranty, under the MIT license.
        The operator and the authors are not liable for missed or rejected applications, or for
        lost data. Keep your own copies of anything important.
      </p>

      <h2>Privacy And Contact</h2>
      <p>
        See the <Link href="/privacy">Privacy Notice</Link> for how data is handled. Questions go to
        the operator of this instance.
      </p>
    </LegalPage>
  );
}
