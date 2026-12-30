import { profileHref, type KnownPerson } from "@/lib/known-people";
import type { LogoSrc } from "@/lib/job-logo";

import { PEOPLE_GRID, PersonCard } from "./person-card";

export function PeopleYouKnow({
  company,
  logo,
  people = [],
  total = 0,
  heading: Heading = "h4",
}: {
  company: string;
  logo: LogoSrc;
  people?: KnownPerson[];
  total?: number;
  heading?: "h3" | "h4";
}) {
  if (people.length === 0) return null;
  const more = total - people.length;
  return (
    <div className="mt-4">
      <Heading className="text-label text-ink">People You Know at {company}</Heading>
      <p className="text-body text-ink-meta mt-1">From the LinkedIn connections you imported.</p>
      <ul className={PEOPLE_GRID}>
        {people.map((person, index) => (
          <PersonCard
            key={index}
            name={person.name}
            title={person.position}
            kind={person.kind && person.kind !== "company" ? person.kind : "known"}
            why={person.why}
            href={profileHref(person.profile_url)}
            company={company}
            logo={logo}
          />
        ))}
      </ul>
      {more > 0 && <p className="text-body text-ink-meta mt-2">And {more} more.</p>}
    </div>
  );
}
