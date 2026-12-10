import type { Metadata } from "next";
import { connection } from "next/server";

import { LoadFailed } from "@/components/ui/load-failed";
import { cn } from "@/lib/cn";
import { listCoverLetters } from "@/lib/cover-letter-actions";
import { listLetters } from "@/lib/letter-actions";

import { SEEKER_GUTTER } from "../gutter";
import { ResumesHeader } from "../resumes/header";
import { CoverLetters } from "./cover-letters";
import { LetterLibrary } from "./letter-library";

export const metadata: Metadata = {
  title: "Cover Letters",
  description: "Your cover letters, uploaded, typed or written by HireLoop.",
};

/**
 * /cover-letters, Documents' second tab (KAN-766), beside Resumes: the
 * library (`GET /applicants/{id}/letters`, ./letter-library.tsx: upload,
 * type, write for a job, edit, download) over the older list of letters
 * HireLoop wrote as written answers (`GET .../cover-letters`,
 * ./cover-letters.tsx). The two read in parallel and fail apart: when one
 * fails, that part says so with Try Again and the other still draws.
 * `?letter=<id>` opens a letter on arrival (a job page's Write Cover Letter).
 */
export default async function CoverLettersPage({
  searchParams,
}: {
  searchParams: Promise<{ letter?: string | string[] }>;
}) {
  await connection();
  const [{ letter }, library, answers] = await Promise.all([
    searchParams,
    listLetters(),
    listCoverLetters(),
  ]);
  const openId = typeof letter === "string" ? letter : undefined;
  const dev = process.env.NODE_ENV === "development";

  const written = answers.letters ? (
    <CoverLetters letters={answers.letters} />
  ) : (
    <LoadFailed
      title="Your Written Answers Aren't Loading Right Now"
      detail={dev ? answers.error : undefined}
      compact
      className="mt-8"
    >
      We couldn&apos;t reach the cover letters HireLoop wrote with your answers.
    </LoadFailed>
  );

  return (
    <div className={cn("max-w-dashboard mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      {library.data ? (
        <LetterLibrary initial={library.data} openId={openId}>
          {written}
        </LetterLibrary>
      ) : (
        <>
          <ResumesHeader view="cover-letters" />
          <LoadFailed
            title="Your Cover Letters Aren't Loading Right Now"
            detail={dev ? library.error : undefined}
            className="mt-4"
          >
            We couldn&apos;t reach your cover letters.
          </LoadFailed>
          {written}
        </>
      )}
    </div>
  );
}
