import type { ComponentType } from "react";

import {
  JobTypeIcon,
  CalendarIcon,
  CoinIcon,
  LevelIcon,
  PinIcon,
  workStyleIcon,
} from "@/components/icons";
import { FACT_NAME } from "@/components/job-posting-card";
import { PlacesValue } from "@/components/places-value";
import { Fact } from "@/components/ui/fact";

import type { JobPosting } from "./data";

/**
 * The icon-and-label facts under the header's title, in the feed card's grid
 * (`JobPostingCard`, "THE FACTS ARE A GRID"): one the posting doesn't state
 * says so in grey. Plain, no rule or fill of its own: `JobDetailHeader`
 * supplies both.
 *
 * Location, job type, salary, work style and level draw the same glyphs as
 * `JobPostingCard` (see the job facts note in components/icons.tsx), because
 * this is the expanded view of the same posting that card is a row for.
 *
 * At the card's size too (`Fact`'s `md`: 14px values beside 16px glyphs,
 * 2026-11-10): at 12px under the page's 16px description they read as fine
 * print, which the user found too small beside the body text. A long value
 * wraps (`wrap`) rather than losing its tail, as a phone's two columns cut
 * one at this size.
 */
export function JobFacts({ posting }: { posting: JobPosting }) {
  return (
    <div className="text-body grid grid-cols-2 gap-x-4 gap-y-2.5 @md:grid-cols-3">
      {(posting.places?.length ?? 0) > 1 ? (
        // The first place, then "+N more", which opens every place: the
        // hover title only said "Novi, MI +1 more" again (2026-11-10).
        <Fact Icon={PinIcon} size="md" wrap>
          <PlacesValue places={posting.places ?? []} wrap />
        </Fact>
      ) : (
        (posting.locationCity || posting.workStyle !== "Remote") && (
          <JobFact name="location" Icon={PinIcon} value={posting.locationCity} />
        )
      )}
      <JobFact name="jobType" Icon={JobTypeIcon} value={posting.jobType} />
      <JobFact name="salary" Icon={CoinIcon} value={posting.salary} />
      <JobFact name="workStyle" Icon={workStyleIcon(posting.workStyle)} value={posting.workStyle} />
      <JobFact name="experienceLevel" Icon={LevelIcon} value={posting.level} />
      <JobFact
        name={posting.jobType === "Internship" ? "startTerm" : "minYearsExperience"}
        Icon={CalendarIcon}
        value={posting.starts}
      />
    </div>
  );
}

/** One fact: its glyph and value, or in grey that it isn't listed. */
function JobFact({
  name,
  Icon,
  value,
}: {
  name: keyof typeof FACT_NAME;
  Icon: ComponentType<{ className?: string }>;
  value: string;
}) {
  return (
    <Fact Icon={Icon} size="md" wrap className={value ? undefined : "text-ink-meta"}>
      <span title={value || undefined}>{value || `${FACT_NAME[name]} not listed`}</span>
    </Fact>
  );
}
