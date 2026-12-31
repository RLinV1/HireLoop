import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { Logo } from "@/components/logo";
import { publicSetting } from "@/lib/public-settings";
import { latestExtension } from "@/lib/update-check";

import { ExtensionStatus } from "./extension-status";

export const metadata: Metadata = {
  title: "Set Up the Extension",
  description: "How to add the HireLoop extension to Chrome and fill your first application.",
};

const STORE_URL = publicSetting("NEXT_PUBLIC_EXTENSION_INSTALL_URL");

type Step = { title: string; body: ReactNode };

const ADD_STEPS: Step[] = STORE_URL
  ? [
      {
        title: "Add HireLoop to Chrome",
        body: (
          <ButtonLink
            href={STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 self-start"
          >
            Add to Chrome
          </ButtonLink>
        ),
      },
    ]
  : [
      {
        title: "Download and unzip the extension",
        body: (
          <span>
            On your computer, get the zip file from the{" "}
            <TextLink href="#download">bottom of this page</TextLink>. Right-click it and press
            Extract All (on a Mac, double-click it). Keep the folder, because Chrome runs the
            extension from it.
          </span>
        ),
      },
      {
        title: "Turn on Developer mode",
        body: (
          <span>
            Type <code>chrome://extensions</code> in Chrome&apos;s address bar and press Enter. Turn
            on Developer mode at the top right.
          </span>
        ),
      },
      {
        title: "Load the folder",
        body: "Press Load unpacked at the top left and pick the unzipped folder, the one with manifest.json in it. HireLoop then shows in the list.",
      },
    ];

const NEXT_STEPS: Step[] = [
  {
    title: "Pin it, and turn off other autofillers",
    body: "Pin HireLoop from the puzzle piece beside the address bar. Turn off Simplify, Jobright and similar tools, because two autofillers can fight over the same field.",
  },
  {
    title: "Connect your account",
    body: "Click the HireLoop icon to open the panel, press Connect and sign in. Then add your resume, so HireLoop has details to fill in.",
  },
  {
    title: "Fill an application",
    body: "Open a job's application form, press Fill in the panel and review every field before you submit.",
  },
];

/**
 * Where "Add to Chrome" goes until the extension has a Chrome Web Store
 * listing. Until then its steps load the zip in Developer mode, and the card
 * at the bottom downloads the newest GitHub release's zip
 * (`latestExtension`). Outside both the (seeker) and (landing) groups, same
 * tier as /connect/claude, since a visitor may not be signed in yet, and this
 * is instructional product UI, not a marketing page.
 */
export default async function ExtensionSetupPage() {
  await connection();
  const zip = STORE_URL ? null : await latestExtension();
  const steps = [...ADD_STEPS, ...NEXT_STEPS];
  return (
    <main className="flex flex-1 justify-center p-6 py-16">
      <div className="w-full max-w-2xl">
        <Logo size="card" className="mx-auto" />

        <h1 className="text-title text-ink mt-4 text-center">Set Up the Extension</h1>
        <p className="text-body text-ink-muted mt-2 text-center">
          The HireLoop extension for Chrome fills in job applications from your profile.
        </p>

        <ExtensionStatus />

        <ol className="mt-8 flex flex-col gap-4">
          {steps.map(({ title, body }, i) => (
            <Card as="li" key={title} padding="lg" className="flex gap-4">
              <span
                aria-hidden
                className="bg-brand-tint text-brand text-body flex size-8 shrink-0 items-center justify-center rounded-full font-semibold"
              >
                {i + 1}
              </span>
              <div className="text-body text-ink-muted flex min-w-0 flex-1 flex-col">
                <h2 className="text-subtitle text-ink mb-1">{title}</h2>
                {body}
              </div>
            </Card>
          ))}
        </ol>

        {zip && (
          <Card as="section" id="download" padding="lg" className="mt-4 flex flex-col items-start">
            <h2 className="text-subtitle text-ink mb-1">Download the Extension</h2>
            <p className="text-body text-ink-muted">
              Version {zip.version}, from HireLoop&apos;s GitHub. To update later, download the new
              zip, replace the folder&apos;s files and press the reload arrow on HireLoop in{" "}
              <code>chrome://extensions</code>.
            </p>
            <ButtonLink href={zip.href} size="lg" className="mt-4">
              Download From GitHub
            </ButtonLink>
          </Card>
        )}
      </div>
    </main>
  );
}
