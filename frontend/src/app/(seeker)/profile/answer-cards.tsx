"use client";

import { useEffect, useState } from "react";

import { PROFILE_QUESTIONS, SELF_ID_KEYS, type AutofillAnswers } from "@/lib/autofill-answers";

import { ApplicationAnswers } from "./application-answers";
import { ApplicationQuestions } from "./application-questions";

const WORK_QUESTIONS = PROFILE_QUESTIONS.filter((q) => !SELF_ID_KEYS.includes(q.key));
const SELF_ID_QUESTIONS = PROFILE_QUESTIONS.filter((q) => SELF_ID_KEYS.includes(q.key));

/**
 * My Profile's answer cards (./profile-answers.tsx): Work Authorization,
 * Voluntary Self-Identification and Application Answers, the standard
 * questions every application asks and the extension fills. One copy of
 * the answers for all three: a Save hands the whole set back (the PATCH
 * answers it), and every card counts its answers from it.
 *
 * THEY LIVE ON THE PROFILE SINCE 2026-12-12. They were parts of Auto
 * Apply's Application Info (KAN-550 had moved them off this page), and the
 * user asked to edit them here: these are facts about the user, so the
 * profile is where they look for them. Application Info keeps what only
 * auto apply uses (the Answer Bank and Files). The old addresses
 * (`/auto-apply/info/work-authorization` and the rest) forward to each
 * card's hash here (auto-apply/info/sections.ts, MOVED_PARTS).
 *
 * The cards stream in after the page, so the browser's own jump to a hash
 * has already passed when they arrive: the forward's hash is scrolled to
 * here, once, as they mount.
 */
export function AnswerCards({
  initial,
  software,
}: {
  initial: AutofillAnswers;
  software: boolean;
}) {
  const [answers, setAnswers] = useState(initial);

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#section-")) return;
    const target = document.getElementById(hash.slice(1));
    if (hash.startsWith("#section-answers-")) {
      target?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click();
    }
    target?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <>
      <ApplicationQuestions
        id="work-authorization"
        title="Work Authorization"
        description="Whether you can work here and under what status. Most applications ask."
        questions={WORK_QUESTIONS}
        answers={answers}
        onSaved={setAnswers}
      />
      <ApplicationAnswers answers={answers} onSaved={setAnswers} software={software} />
      <ApplicationQuestions
        id="self-identification"
        title="Voluntary Self-Identification"
        description="The equal opportunity questions U.S. employers ask. Answering is optional."
        questions={SELF_ID_QUESTIONS}
        concealed
        answers={answers}
        onSaved={setAnswers}
      />
    </>
  );
}
