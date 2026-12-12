import { Skeleton } from "@/components/shadcn/skeleton";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeadingSkeleton } from "@/components/ui/section-heading";
import { getAutofillAnswers } from "@/lib/autofill-answers-actions";
import type { Result } from "@/lib/applicant-call";
import type { Bank } from "@/lib/bank-actions";

import { INFO_CARD } from "../auto-apply/info/card-head";
import { AnswerCards } from "./answer-cards";
import { FIELD_GRID } from "./field-styles";

/**
 * My Profile's answer cards, read on the server (./answer-cards.tsx says
 * what they are and why they are here). The answers are read with the
 * experience bank the page already reads, whose education entries give
 * Application Answers' School Year (a failed bank read leaves School Year
 * unknown, not the cards). They stream in their own <Suspense>, so the
 * identity card and Contact & Links never wait on them.
 *
 * A failed answers read shows the failed read's card (KAN-819), never a
 * form of "Not Answered" that would pass for the user's real answers.
 */
export async function ProfileAnswers({ bank }: { bank: Promise<Result<Bank>> }) {
  const [answers, read] = await Promise.all([getAutofillAnswers(), bank]);
  if (answers.error != null) {
    return (
      <LoadFailed
        title="Your Answers Aren't Loading Right Now"
        detail={process.env.NODE_ENV === "development" ? answers.error : undefined}
      >
        We couldn&apos;t reach your application answers. Try again in a few minutes.
      </LoadFailed>
    );
  }
  return <AnswerCards initial={answers.answers} education={read.data?.entries ?? []} />;
}

/** The three answer cards as bars while they are read: each card's head,
 *  then its fields, a label over a field's box. */
export function ProfileAnswersSkeleton() {
  return (
    <>
      {[4, 8, 0].map((fields, i) => (
        <Card key={i} role="status" padding="none" className={INFO_CARD}>
          <div aria-hidden="true" className="flex items-start gap-3">
            <Skeleton className="rounded-control size-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <SectionHeadingSkeleton />
              <Skeleton className="mt-1.5 h-3.5 w-80 max-w-full" />
              <Skeleton className="mt-2.5 h-3 w-24" />
            </div>
          </div>
          {fields > 0 && (
            <div aria-hidden="true" className={FIELD_GRID}>
              {Array.from({ length: fields }, (_, j) => (
                <div key={j} className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          )}
          <span className="sr-only">Loading your application answers</span>
        </Card>
      ))}
    </>
  );
}
