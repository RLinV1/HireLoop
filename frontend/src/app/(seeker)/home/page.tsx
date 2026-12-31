import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";

import { getAutofillAnswers } from "@/lib/autofill-answers-actions";
import { getBank } from "@/lib/bank-actions";
import { getProfilePage } from "@/lib/profile-page-actions";

import { getNow, getTrackerUnscored } from "../applications/data";
import { FollowUps } from "../applications/follow-ups";
import { nextAnswer } from "../applications/offers";
import { OffersNotice } from "../applications/offers-notice";
import { getAppliedApplications, getHeadline } from "./data";
import { HomeFrame } from "./frame";
import { Headline, HeadlineSkeleton } from "./headline";
import { ProfileCard, ProfileCardSkeleton } from "./profile-card";
import { ProfileReminder } from "./profile-reminder";
import { Streak, StreakFailed, StreakSkeleton } from "./streak";
import { loadTopMatches, TopMatches, TopMatchesSkeleton } from "./top-matches";
import { missingFromProfile, PROFILE_REMINDER_COOKIE } from "./unfinished";

export const metadata: Metadata = {
  title: "Home",
  description: "Where your job search stands.",
};

/*
 * NEXT UP, UP NEXT AND WAITING ARE ARCHIVED FOR NOW (KAN-261), their code
 * kept. Next Up and Up Next went with the Calendar: the tracker stores no
 * dated events yet, so both only ever said "nothing scheduled". Waiting's
 * buckets are a fixture with no tracker data behind them. They stood in a
 * third column (Next Up over Up Next, Waiting under them), with a list of
 * the newest jobs spanning the first two columns and two rows, Activity
 * across two beside Waiting. To bring them back, render <NextUpHero> and
 * <UpNext> from getUpNext(), and <Waiting>, again, and restore that grid
 * from git.
 *
 * TOP MATCHES UNDER THE NUMBERS (KAN-342, ./top-matches.tsx): the
 * seeker's five best-scoring jobs as flat rows in one
 * tile, with no score floor. New Matches, the
 * newest postings in posting order, sat there until Excellent Matches replaced
 * New Roles; the user asked for a list back, ordered by fit, since a new
 * seeker can have only weak matches and still needs their best ones. It
 * streams in its own <Suspense>, so the numbers never wait on its scoring,
 * and its reads start with the page (loadTopMatches), so it never waits on
 * the numbers' reads either.
 *
 * ONLY THE GREETING WAITS (KAN-368). The page awaits the account alone, one
 * plain read the bar makes too (cached per render), and draws the header;
 * the numbers, Top Matches and Activity each stream in a <Suspense> of their
 * own over a skeleton of their own shape (HeadlineSkeleton, TopMatches-
 * Skeleton, StreakSkeleton). Every read is started before that one await,
 * so none waits on another. The page awaited the numbers too, and the
 * Excellent Matches count is a full scoring pass, so sign-in's landing page,
 * and every visit to it, showed nothing until that pass was done; on a hard
 * load not even the shell's first byte left before it. ./loading.tsx draws
 * the same frame with those skeletons, for the moment before the account
 * arrives, so the page that replaces it moves nothing.
 */

/**
 * /home — the seeker's home, first in the panel and where sign-in lands.
 * At a glance it answers two questions: is my search working (the numbers),
 * and what do I do next (Next Up, then Up Next). Below that, it shows
 * why, and what is new.
 *
 * A BENTO OF TILES (KAN-173), modelled on a reference the user picked: white
 * tiles with no outline, set apart from the white page by a soft shadow
 * (ui/card.tsx's `tile` tone, KAN-558), figures at medium weight and
 * headings at the 600 every card title wears, actions as pills. An outline on every tile read as a grid of grey boxes, a lavender
 * ground under them read as muted beside the shell's white panels, and open
 * sections separated only by whitespace read as cluttered and fit little.
 *
 * From @4xl/main the numbers run four across the top in their own grid,
 * Top Matches sits beside the profile under them, and Activity runs along the foot:
 *
 *   Excellent Matches   In Progress   Applied   Interviewing
 *   Top Matches         Profile
 *   Activity
 *
 * Next Up, Up Next and Waiting are archived for now (the note above says
 * why and how to bring them back); the notes below still describe them, for
 * that day.
 *
 * Each number tile is tinted with its own colour (./headline.tsx). Next Up is a reminder: its
 * commitment in violet over one filled button. Below @4xl/main the numbers
 * pair up two by two.
 *
 * THREE COLUMNS UNDER THE NUMBERS, NOT FOUR. Four put Next Up, Up Next and
 * Waiting in columns 184px wide on a 13-inch laptop: Up Next cut off every
 * row, and the jobs list then beside them, held to the height of its row,
 * showed three jobs. A third of the width gave the narrow tiles about 264px.
 *
 * FOUR COLUMNS OF NUMBERS FROM @4xl/main (896px), not 1024px. A 13-inch
 * laptop at 100% zoom gives the page about 1010px, just under 1024, and fell
 * back to two columns of oversized tiles; it only looked right at 90% zoom.
 *
 * DENSE ON PURPOSE. The page is capped at --container-dashboard (1440px)
 * rather than the 1024px reading pages use, which on a laptop left a fifth of
 * the page empty. The greeting sits open above the grid with the range switch
 * at its right.
 *
 * There is no pipeline section. A funnel of Applied, Heard Back,
 * Interviewing and Offer counts sat between the lists and the jobs list, and
 * it restated the headline numbers at the top in a second shape; the board
 * at /applications is where stages are worked.
 *
 * The range scopes the numbers only. Activity is a daily streak over the past
 * year, since a streak is about every day rather than a window of them; it
 * used to be a weekly pace chart, which said less about the habit than a
 * year of days does. The range is read in the browser (./range-switch.tsx):
 * this page hands the headline every range's figures, and a switch redraws
 * them in place without asking the server for the page again. Next Up, Up
 * Next and Waiting are about now.
 *
 * Nothing shown is a fixture (KAN-342): Excellent Matches is the seeker's Best
 * Match scores, and In Progress, Applied and Activity the live tracker.
 * Interviewing is a dash, "Not tracked yet", until the tracker stores stages
 * past applied (./data.ts).
 *
 * The grid breaks on @container/main, the page's own width, since the panel
 * takes 256px of the window when open. Up Next moves its dates at
 * @md/upnext, keyed to its own tile.
 */
export default function HomePage() {
  // Every read starts here, before anything renders, so none waits on
  // another. None of these promises rejects (each answers null or "empty"
  // on a failure; ./top-matches.tsx, loadTopMatches, says why that
  // matters). getMatches caches the one scoring call Top Matches and the
  // Excellent Matches number share, getTrackerUnscored the one tracker read
  // the numbers and Activity share (./data.ts).
  const topMatches = loadTopMatches();
  const stats = getHeadline();
  const applied = getAppliedApplications();
  const profile = getProfilePage();
  const answers = getAutofillAnswers();
  const bank = getBank();

  return (
    <HomeFrame
      notice={
        <Suspense fallback={null}>
          <HomeNotice profile={profile} answers={answers} />
        </Suspense>
      }
      tiles={
        <Suspense fallback={<HeadlineSkeleton />}>
          <HeadlineTiles stats={stats} />
        </Suspense>
      }
      topMatches={
        <Suspense fallback={<TopMatchesSkeleton />}>
          <TopMatches data={topMatches} />
        </Suspense>
      }
      profile={
        <Suspense fallback={<ProfileCardSkeleton />}>
          <ProfileCard data={profile} answers={answers} bank={bank} />
        </Suspense>
      }
      activity={
        <Suspense fallback={<StreakSkeleton />}>
          <Activity applied={applied} />
        </Suspense>
      }
    />
  );
}

async function HomeNotice({
  profile,
  answers,
}: {
  profile: ReturnType<typeof getProfilePage>;
  answers: ReturnType<typeof getAutofillAnswers>;
}) {
  const className = "min-w-0 flex-1 basis-80";
  const { applications } = await getTrackerUnscored();
  if (applications && nextAnswer(applications, getNow()))
    return <OffersNotice applications={applications} onlyDated className={className} />;
  const [{ profile: read }, saved, kept] = await Promise.all([profile, answers, cookies()]);
  if (read.profile && kept.get(PROFILE_REMINDER_COOKIE)?.value !== read.profile.id) {
    const missing = missingFromProfile(read.profile, saved.error ? null : saved.answers);
    if (missing.length > 0) return <ProfileReminder href={missing[0].href} className={className} />;
  }
  return <FollowUps applications={applications} className={className} />;
}

/** The four numbers once the scores and the tracker are in. The range
 *  switch still moves them in place: Headline is handed every range's
 *  figures and reads ?range= itself (./range-switch.tsx). */
async function HeadlineTiles({ stats }: { stats: ReturnType<typeof getHeadline> }) {
  return <Headline stats={await stats} />;
}

/** Activity once the tracker is in, which it alone waits on: never on the
 *  scores the numbers need. A failed read is its own card (KAN-819). */
async function Activity({
  applied,
  className,
}: {
  applied: ReturnType<typeof getAppliedApplications>;
  className?: string;
}) {
  const read = await applied;
  if (read === null) return <StreakFailed className={className} />;
  return <Streak applied={read} className={className} />;
}
