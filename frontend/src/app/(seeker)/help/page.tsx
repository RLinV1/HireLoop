import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { publicSetting } from "@/lib/public-settings";

import { SEEKER_GUTTER } from "../gutter";
import { FeedbackButton } from "./feedback-button";

export const metadata: Metadata = {
  title: "Help",
  description: "How to find your way around HireLoop and use its Chrome extension.",
};

const STORE_URL = publicSetting("NEXT_PUBLIC_EXTENSION_INSTALL_URL");

const PAGES = [
  { href: "/home", name: "Home", text: "Your numbers, your best matches and your activity." },
  { href: "/jobs", name: "Jobs", text: "Search and filter open jobs, or browse by company." },
  {
    href: "/auto-apply",
    name: "Auto Apply",
    text: "Queue jobs here, and the extension opens and fills their forms for you.",
  },
  {
    href: "/applications",
    name: "Tracker",
    text: "Every job you saved, started or applied to, and its stage.",
  },
  {
    href: "/resumes",
    name: "Documents",
    text: "Your resumes, cover letters and the answers used on application forms.",
  },
  {
    href: "/experiences",
    name: "Experiences",
    text: "Your work, projects and skills. Tailored resumes and drafted answers use these.",
  },
  {
    href: "/passwords",
    name: "Passwords",
    text: "Accounts HireLoop saved for you on job sites.",
  },
];

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const { feedback } = await searchParams;

  return (
    <div
      className={cn(
        "max-w-dashboard mx-auto flex w-full flex-1 flex-col gap-4 py-6",
        SEEKER_GUTTER,
      )}
    >
      <Guide id="site" title="Find Your Way Around">
        <ul className="flex flex-col gap-2">
          {PAGES.map(({ href, name, text }) => (
            <li key={href}>
              <TextLink href={href}>{name}</TextLink>: {text}
            </li>
          ))}
        </ul>
        <p className="mt-4">
          Your photo at the top right opens your profile, settings and Send Feedback.
        </p>
      </Guide>

      <Guide id="extension" title="Add the Chrome Extension">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          {STORE_URL ? (
            <li>
              <TextLink href={STORE_URL} target="_blank" rel="noopener noreferrer">
                Add HireLoop to Chrome
              </TextLink>{" "}
              on your computer.
            </li>
          ) : (
            <>
              <li>
                On your computer, download the <code>hireloop-extension</code> zip from the{" "}
                <TextLink
                  href="https://github.com/RLinV1/HireLoop/releases/latest"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  latest release
                </TextLink>{" "}
                and unzip it.
              </li>
              <li>
                Open <code>chrome://extensions</code> in Chrome and turn on Developer mode.
              </li>
              <li>Press Load unpacked and pick the unzipped folder.</li>
            </>
          )}
          <li>Pin HireLoop to the toolbar, then click its icon to open the panel.</li>
          <li>
            Press Connect and allow the access Chrome asks for. If you run your own HireLoop server,
            press Settings in the panel first and enter its API address.
          </li>
          <li>Sign in with your HireLoop account.</li>
        </ol>
      </Guide>

      <Guide id="fill" title="Fill an Application">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Open a job&apos;s application form and click the HireLoop icon.</li>
          <li>Press Fill. HireLoop fills what it knows and attaches your resume.</li>
          <li>Check each answer, and finish anything listed under Needs you.</li>
          <li>Submit the form yourself. HireLoop then marks the job as applied.</li>
        </ol>
        <p className="mt-4">
          For jobs in your Auto Apply queue, HireLoop can press Submit when nothing is left for you.
          Turn that on or off in{" "}
          <TextLink href="/settings/auto-apply">Auto Apply settings</TextLink>.
        </p>
      </Guide>

      <Guide id="more" title="Still Stuck?">
        <p>Tell us what went wrong or what you were looking for.</p>
        <FeedbackButton defaultOpen={feedback === "1"} />
      </Guide>
    </div>
  );
}

function Guide({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card as="section" padding="lg" id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4">
      <SectionHeading id={`${id}-title`}>{title}</SectionHeading>
      <div className="text-body text-ink-muted mt-4 max-w-3xl">{children}</div>
    </Card>
  );
}
