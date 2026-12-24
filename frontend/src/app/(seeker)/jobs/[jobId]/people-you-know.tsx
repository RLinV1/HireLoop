import { ExternalLinkIcon, LinkedInIcon, UserIcon } from "@/components/icons";
import { profileHref, type KnownPerson } from "@/lib/known-people";

export function PeopleYouKnow({
  company,
  people = [],
  total = 0,
  heading: Heading = "h4",
}: {
  company: string;
  people?: KnownPerson[];
  total?: number;
  heading?: "h3" | "h4";
}) {
  if (people.length === 0) return null;
  const more = total - people.length;
  return (
    <div className="mt-3">
      <Heading className="text-label text-ink">People You Know at {company}</Heading>
      <p className="text-body text-ink-meta mt-1">From the LinkedIn connections you imported.</p>
      <ul className="mt-2 flex flex-col gap-2">
        {people.map((person, index) => {
          const href = profileHref(person.profile_url);
          return (
            <li key={index} className="text-body flex flex-wrap items-center gap-2">
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand hover:text-brand-hover inline-flex items-center gap-1 font-medium break-words"
                >
                  <LinkedInIcon className="size-4" />
                  {person.name}
                  <ExternalLinkIcon className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <span className="text-ink inline-flex items-center gap-1 font-medium break-words">
                  <UserIcon className="text-ink-meta size-4" />
                  {person.name}
                </span>
              )}
              {person.position && (
                <span className="text-ink-meta min-w-0 break-words">{person.position}</span>
              )}
            </li>
          );
        })}
      </ul>
      {more > 0 && <p className="text-body text-ink-meta mt-2">And {more} more.</p>}
    </div>
  );
}
