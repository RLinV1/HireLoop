import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using HireLoop, free self-hosted software.",
};

/**
 * The terms of a HireLoop server. Most copies are self-hosted, and the same
 * code runs one shared live site; HireLoop has no company behind it. Whoever
 * runs the server is the operator, and may add their own rules here. Change `LEGAL_UPDATED` in `../legal-page.tsx` with
 * every edit.
 */
export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        HireLoop is free, open-source software for your own job search. Most people run it on their
        own computer or server, and one shared copy runs as a live website. There is no HireLoop
        company and no paid plan. The person who installed this copy, the <strong>operator</strong>,
        runs it and may add their own rules. If you installed it yourself, that is you.
      </p>

      <h2>The License</h2>
      <p>
        HireLoop is released under the MIT license. You may use, copy, change and share it, as long
        as the license and copyright notices stay with it. HireLoop is built on the MIT-licensed
        code of WorkIt, and WorkIt&apos;s copyright notice stays in HireLoop&apos;s license.
        HireLoop is not made, run or endorsed by WorkIt.
      </p>

      <h2>Using HireLoop</h2>
      <ul>
        <li>Use it for your own job search, and give employers true information.</li>
        <li>
          Follow the rules of each hiring system and company job board you apply through. You are
          the applicant; HireLoop only helps you fill in the forms.
        </li>
        <li>Do not break the law, and do not try to disrupt the server or other users.</li>
      </ul>
      <p>The operator may suspend or delete accounts that break these rules.</p>

      <h2>Auto-Apply And The Extension</h2>
      <p>
        The Chrome extension fills application forms from your saved data. It never solves a
        CAPTCHA: you do that yourself. You also enter any emailed code that HireLoop does not fill
        with Fill Verification Codes From Gmail (off until you turn it on, and not on the live
        site). Auto Apply runs only after you allow it, and you can turn it off in Settings at any
        time. When you allow it, you let HireLoop create accounts on job sites in your name, sign in
        to them, accept their terms and privacy boxes, write answers with AI and submit the
        applications you queue. On a page you fill yourself, it presses Create Account or Sign In
        with Create Accounts and Sign In for Me on in the extension (on until you turn it off). In
        the tabs Auto Apply opens, with Submit for Me on, it also presses Verify on a code it
        filled. On Oracle&apos;s code step it also does so in a tab where you pressed Fill, with
        Create Accounts and Sign In for Me on. It accepts the terms and privacy boxes on the forms
        it fills. With Submit for Me on in Settings (on until you turn it off), Auto Apply submits
        the jobs you queue without you reading them first, answers AI wrote included. Turn it off to
        press Submit yourself. An application can&apos;t be taken back once it is sent. You are
        responsible for every application you send.
      </p>

      <h2>AI Suggestions</h2>
      <p>
        AI features (tailoring, cover letters, answers, the ATS score) can be wrong. HireLoop checks
        that a tailored resume adds no facts you did not give it, but read everything before you
        send it. The AI is your own Claude or ChatGPT, your own Anthropic or OpenAI API key, or, on
        a copy you run yourself, a model its operator picked.
      </p>

      <h2>Your Content</h2>
      <p>
        You own what you put into HireLoop. It is stored on the operator&apos;s server, as the{" "}
        <Link href="/privacy">Privacy Policy</Link> explains. Keep your own copies of anything
        important.
      </p>

      <h2>Other Services</h2>
      <p>
        Gmail, Claude, Ollama&apos;s models, and the job boards and hiring systems HireLoop reads
        each have their own terms. Your use of them is between you and them.
      </p>

      <h2>If You Run HireLoop For Others</h2>
      <p>
        If you let other people use your server, you are the operator of their data. You are
        responsible for keeping the server secure, for backups, and for the laws where you and they
        live. Edit these pages to add your own rules and a way to reach you.
      </p>

      <h2>No Warranty</h2>
      <p>
        HireLoop is provided as is, without any warranty, as the MIT license says. The authors and
        the operator are not liable for missed or rejected applications, lost data, or anything else
        that comes from using it.
      </p>

      <h2>Changes</h2>
      <p>
        These terms change with HireLoop releases. The date at the top shows the last change.
        Questions go to the operator of this server.
      </p>
    </LegalPage>
  );
}
