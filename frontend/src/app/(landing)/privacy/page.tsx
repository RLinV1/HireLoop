import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What this HireLoop server stores, where it lives and what it sends out.",
};

/**
 * The privacy policy of a HireLoop server. Most copies are self-hosted, and
 * the same code runs one shared live site; HireLoop has no company behind
 * it. Whoever runs the server is the operator. Keep
 * the outbound list in step with `selfhost/NO-PHONE-HOME.md`, and change
 * `LEGAL_UPDATED` in `../legal-page.tsx` with every edit.
 */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        HireLoop is free, open-source software (MIT license). Most people run it on their own
        computer or server, and one shared copy runs as a live website. There is no HireLoop
        company. The person who installed this copy, the <strong>operator</strong>, runs it. If you
        installed it yourself, that is you.
      </p>
      <p>
        The live site, gethireloop.me, is run by HireLoop&apos;s authors, so they are its operator
        and it holds the data you save there. If you use any other copy, the authors never receive
        your data. WorkIt, the open-source project HireLoop is built on, never does. HireLoop has no
        analytics, no tracking and no ads.
      </p>

      <h2>What HireLoop Stores</h2>
      <ul>
        <li>Your account: email address and a password hash.</li>
        <li>
          Your profile, experience bank, resumes, cover letters, application answers (including any
          self-identification answers you choose to save) and uploaded files.
        </li>
        <li>The jobs you save and the applications you track.</li>
        <li>
          If you upload your LinkedIn connections file: each person&apos;s name, profile link,
          company, position and the date you connected, not their email address. Other users of this
          server cannot see them. HireLoop never opens LinkedIn and sends them to no one. You can
          remove them in Settings &gt; Integrations.
        </li>
        <li>
          If you search the web for people to contact: each person&apos;s name, job title and the
          public page that names them, kept for you until your next search of that company or until
          you delete your account.
        </li>
        <li>
          If you connect them: your Gmail and Google Calendar sign-ins, the job-site passwords in
          the password manager, your own Anthropic or OpenAI API key, and a Claude token.
        </li>
        <li>
          If an admin of this server changes or deletes your account, or answers your waitlist
          request: your email address, what they did and when. The main admin can see this, and it
          is removed after a year.
        </li>
        <li>
          If you report a job: the job, your reason, any copies you name and your note. Admins see
          them with your name and email. When an admin merges two jobs, your applications to them as
          they were, kept for 90 days so the merge can be undone.
        </li>
      </ul>
      <p>
        All of it lives in the database and file storage of this server&apos;s own Docker Compose
        stack (a self-hosted Supabase). The live site runs on Google Cloud, which also keeps its
        daily backups for 7 days.
      </p>
      <p>
        Some records are deleted by themselves: notifications you have read, the log of how each
        upload was read and the extension&apos;s record of each fill after 90 days, daily usage
        counts after 30 days, and problem reports about a fill after a year.
      </p>

      <h2>How Secrets Are Protected</h2>
      <ul>
        <li>
          Your Gmail app password or Google sign-in tokens are encrypted with a key kept in the
          stack. No page or API answer shows them again.
        </li>
        <li>
          Job-site passwords in the password manager are encrypted with their own key in the stack,
          each one bound to your account.
        </li>
        <li>
          Your own API key is encrypted in the stack too. HireLoop shows only its last four
          characters.
        </li>
        <li>HireLoop keeps only a hash of your Claude token, never the token itself.</li>
      </ul>

      <h2>Who Can See It</h2>
      <p>
        The operator controls the server and its backups, so they can read what it holds. Other
        users of this server cannot see your data. If someone else runs this server for you, ask
        them who else has access.
      </p>

      <h2>AI Features</h2>
      <p>
        The live site has no AI model of its own. AI features there use only what you connect: your
        own Claude or ChatGPT, or your own Anthropic or OpenAI API key.
      </p>
      <p>
        On a copy you run yourself, Local AI is off until someone turns it on in Settings &gt; AI
        Models. It uses Ollama, a model that runs inside the stack, so your text stays on that
        server. The operator can point HireLoop at a different model service instead; then the text
        a feature needs goes to that service.
      </p>
      <p>
        If you save your own API key, HireLoop sends the question and the parts of your experience
        it needs to that provider, under your account, to draft answers and interview prep.
      </p>
      <p>
        You can also connect your own Claude or ChatGPT through HireLoop&apos;s MCP server. It then
        reads only what HireLoop&apos;s tools return, and only when you ask it to. It never gets
        your contact details, your application answers or your resume files. What it does with that
        text is covered by your own agreement with Anthropic or OpenAI. See{" "}
        <Link href="/docs/mcp">HireLoop Connector for Claude</Link> for the full list.
      </p>

      <h2 id="gmail">Notifications and Gmail</h2>
      <p>
        On the live site, HireLoop sends your notification emails from its own address to your
        sign-in email, through an email service. They are off until you turn them on. On a copy you
        run yourself, HireLoop can send them from your own Gmail, to you, once you connect it. You
        can disconnect Gmail at any time, which deletes the saved sign-in.
      </p>
      <p>
        You can also let HireLoop read your Gmail. You connect it in Settings &gt; Integrations.
        Both switches are in Settings &gt; Notifications and are off until you connect or turn them
        on. The live site offers only Fill Verification Codes From Gmail. They need Google sign-in.
        Google asks you to let HireLoop read your mail, which covers your whole mailbox. It asks to
        send mail only on a copy you run yourself where Gmail also sends your notifications.
        HireLoop never reads with an app password.
      </p>
      <ul>
        <li>
          <strong>Suggest Stage Changes From Gmail</strong> looks for emails about your applications
          every 15 minutes. It keeps the sender, subject, date, one sentence and Gmail&apos;s id of
          an email it matches to an application.
        </li>
        <li>
          <strong>Fill Verification Codes From Gmail</strong> looks for a code at three times only:
          while a page asks for one after HireLoop filled its Create Account form (for at most 2
          minutes), the same way after HireLoop filled Oracle&apos;s email step, and when you press
          the envelope in the extension. The first two read only emails from that site or its hiring
          system, except on an Oracle page for a job on your tracker: there it reads up to 20 of the
          newest emails since the step and takes only a code whose sender is that company, by its
          name or domain, never by the subject alone. The envelope reads up to 20 of the newest
          emails from the last 15 minutes. If it finds no code but the site emailed you a
          verification link, the extension shows you a button that opens it. HireLoop never opens
          the link itself, and never stores or logs the code, the link, the subject or the text.
        </li>
      </ul>

      <h2 id="calendar">Google Calendar</h2>
      <p>
        You can connect Google Calendar in Settings &gt; Integrations, where the operator has set it
        up. HireLoop then makes its own calendar, named HireLoop, in your Google account. It sends
        Google the interviews, assessments and follow-ups you add, with their job title, company,
        notes and meeting link, the day to apply by until you apply, and the day to answer an offer
        by. HireLoop can see and change only that calendar, never your others. Disconnect deletes
        that calendar and the saved sign-in.
      </p>

      <h2>The Chrome Extension</h2>
      <p>
        The HireLoop extension talks only to the server you connect it to. It fills job applications
        from your own HireLoop data for you to review. It never solves a CAPTCHA: you always do that
        yourself. Auto Apply runs only after you allow it, and you can turn it off in Settings. In
        the tabs Auto Apply opens, it creates accounts on job sites and signs in to them with the
        account saved for you: it presses Create Account once for each account and Sign In once. On
        a page you fill yourself, it does the same with Create Accounts and Sign In for Me on in the
        extension (on until you turn it off). With Fill Verification Codes From Gmail on, it types
        only a code whose email matches the page (on an Oracle page, also one from the company of
        your tracked application for that page). When you press the envelope, it can also show you a
        code from another hiring system or a company on your tracker, for you to copy. It presses
        the Verify button (it may say Confirm, Continue or Submit Code) on a code it filled only in
        the tabs Auto Apply opens, with Submit for Me on, and on Oracle&apos;s code step in a tab
        where you pressed Fill, with Create Accounts and Sign In for Me on. For jobs in your Auto
        Apply queue, with Submit for Me on in Settings (on until you turn it off), it goes through
        the form&apos;s steps and presses Submit without you reading it first. That includes answers
        AI wrote. With Tick Agreement Boxes for Me on in the extension (on until you turn it off),
        it accepts the terms, privacy, required agreement and application message boxes on the forms
        it fills and lists each one so you can untick it. It also presses I Agree on a site&apos;s
        own privacy or terms notice and lists that too. Installing it lets it work on every https
        site, because job applications are on many sites; it sends nothing about a page that is not
        a job or an application, unless you turned on Fill Verification Codes From Gmail and press
        the envelope there, which sends that page&apos;s address to this server. You can limit its
        site access in Chrome. It has no analytics and loads no code from the internet. When an
        application goes in, it marks the job as Applied in your tracker.
      </p>
      <p>
        While its panel is open on a job page, it sends that page&apos;s address and title to this
        server, to find the job, pick a resume and work out its ATS score. After a fill it also
        sends the job&apos;s text and any written questions, and saves your answers as you type so
        you can come back to them. As answers, it never saves passwords, emailed codes, government
        IDs, birth dates, payment fields or self-identification answers from a form.
      </p>
      <p>
        The extension&apos;s use of information follows the Chrome Web Store User Data Policy,
        including its Limited Use requirements. Its{" "}
        <a href="https://github.com/RLinV1/HireLoop/blob/main/extension/PRIVACY.md">
          own privacy policy
        </a>{" "}
        lists each kind of data and where it goes.
      </p>

      <h2>What The Server Contacts</h2>
      <p>These connections send no data about you:</p>
      <ul>
        <li>
          <strong>Company job boards</strong>, to read job postings for the Jobs page, at start-up
          and every few hours. It honors each site&apos;s robots.txt.
        </li>
        <li>
          <strong>Public job lists on GitHub</strong>, for more software postings.
        </li>
        <li>
          <strong>Company websites</strong>, once a month at most, to fetch each company&apos;s
          logo.
        </li>
        <li>
          <strong>GitHub</strong>, at most every 12 hours, to see whether a newer HireLoop release
          exists.
        </li>
        <li>
          <strong>Ollama&apos;s model library</strong>, only when someone presses Download in
          Settings &gt; AI Models.
        </li>
      </ul>
      <p>
        One connection sends something you type: while you type your street address on My Profile,
        the server sends the street and your ZIP or city to the{" "}
        <strong>US Census Bureau&apos;s</strong> address lookup, to suggest the full address. It
        sends no name, email or account.
      </p>
      <p>
        The operator can turn each of these off. Other services (Google sign-in, a sign-up CAPTCHA,
        an email service for alerts) are off unless the operator turns them on. The full list, with
        each setting, is in <code>selfhost/NO-PHONE-HOME.md</code> in the HireLoop source.
      </p>

      <h2>Your Choices</h2>
      <p>
        You can edit or delete your data in the app at any time, disconnect Gmail or Google
        Calendar, and revoke your Claude token. To delete your account or get a copy of everything
        stored, ask the operator. If you run HireLoop yourself, you have full control of the
        database and can back it up or erase it.
      </p>

      <h2>Changes</h2>
      <p>
        This policy changes with HireLoop releases. The date at the top shows the last change. See
        also the <Link href="/terms">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}
