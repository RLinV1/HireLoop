import type { Metadata } from "next";
import type { ReactNode } from "react";

import { OutsideApp } from "@/components/workit-app";

import { AnswerBank } from "./answer-bank";
import { AppAnswers } from "./app-answers";
import { InfoNav } from "./info-nav";
import { InfoPart, InfoParts } from "./info-part";
import { Transcript } from "./transcript";
import { InfoDiscardBar, InfoUnsaved } from "./unsaved";
import { WritingSamples } from "./writing-samples";
import { WrittenAnswersLink } from "./written-answers-link";

export const metadata: Metadata = {
  title: "Application Info",
  description: "The answer bank and files HireLoop fills into your applications.",
};

/**
 * /auto-apply/info — Application Info (KAN-550): everything the extension
 * and the student's Claude fill into a form that is not on a resume. It all
 * sat on My Profile until KAN-550, which made that page a long form the
 * student scrolled past to find their own name and links: what an employer
 * sees stays there, and what only the autofiller reads moved here, under
 * the feature that uses it. It is Documents' third tab (2026-12-26): the
 * frame over the menu is ../layout.tsx's, the tabs ../../resumes/document-tabs.tsx's.
 *
 * IT WORKS AS SETTINGS DOES (2026-11-24, ./sections.ts says why): a menu
 * (./info-nav.tsx) beside one part at a time, each part at its own address
 * (`/auto-apply/info/<part>`), each card an open form with Save. **The
 * parts are drawn here, in the layout, all at once**, and stay mounted,
 * shown only while open (./info-part.tsx), so the menu switches them with no
 * read and an unsaved edit in one survives a look at another. The part's
 * page (./[section]/page.tsx) draws nothing: a layout stays mounted while
 * the part in the address changes, and a page would be drawn again, and
 * drop its forms' edits, on every refresh of a different part's address.
 *
 * Work Authorization, Voluntary Self-Identification and Application
 * Answers were parts here until 2026-12-12, when they moved to My Profile
 * ((seeker)/profile/answer-cards.tsx): the user edits those facts about
 * themselves there. Their old addresses forward (./sections.ts). The
 * Answer Bank (./answer-bank.tsx, W11), Transcript (./transcript.tsx) and
 * Writing Samples (./writing-samples.tsx) read their own data.
 *
 * On a phone the menu is a row above the part.
 *
 * In HireLoop Auto Apply's window (D36) the two Chrome extension cards go
 * (`OutsideApp`): Written Answers, the extension's essays.
 */
export default function ApplicationInfoLayout({ children }: { children: ReactNode }) {
  return (
    <InfoUnsaved>
      <div className="grid gap-6 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8">
        <InfoNav />
        {/* At most 48rem, design.md's settled form width (2026-11-11): at the
            page's full width a card's two columns of fields sat far apart and
            its description ran past 150 characters a line. */}
        <InfoParts>
          <InfoPart name="answer-bank">
            <AnswerBank />
            <AppAnswers />
            <OutsideApp>
              <WrittenAnswersLink />
            </OutsideApp>
          </InfoPart>
          <InfoPart name="files">
            <Transcript />
            <WritingSamples />
          </InfoPart>
          {/* The part's page: nothing, or the 404 of an unknown part. */}
          {children}
          <InfoDiscardBar />
        </InfoParts>
      </div>
    </InfoUnsaved>
  );
}
