import type { HeaderFill, HeaderFillField, ImportChanges, ImportResult } from "@/lib/bank-actions";

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Why the rules read a resume, by the API's reason (PARSER_REASONS in
 *  backend/app/models/resume_readings.py). */
const RULES_BECAUSE: Record<string, string> = {
  no_text: "the file has no text to read",
  no_uses_left: "today's AI readings are used up",
  model_unavailable: "no AI model answered. Check Settings > AI Models",
  timeout: "the AI model took too long",
  wrong_shape: "the AI model's answer could not be used",
  nothing_backed: "the AI model's reading did not match the resume's text",
};

type ReadBy = {
  read_by: "parser" | "model";
  read_model?: string | null;
  read_reason?: string | null;
};

/** Who read a resume, as a sentence: "Read with AI (qwen3.5:4b)." or "Read
 *  by rules only, because no AI model answered. ...". */
export function readingNote(reading: ReadBy): string {
  if (reading.read_by === "model") {
    return reading.read_model ? `Read with AI (${reading.read_model}).` : "Read with AI.";
  }
  const why = reading.read_reason ? RULES_BECAUSE[reading.read_reason] : undefined;
  return why ? `Read by rules only, because ${why}.` : "Read by rules only.";
}

export function hasChanges(changes: ImportChanges | undefined): changes is ImportChanges {
  return Boolean(
    changes &&
    (changes.entries.length || changes.skills_added.length || changes.skills_removed.length),
  );
}

export function changesExisting(changes: ImportChanges | undefined): changes is ImportChanges {
  return Boolean(
    changes &&
    (changes.skills_removed.length || changes.entries.some((entry) => entry.kind !== "added")),
  );
}

/** What an import wrote into the experience bank, and who read it, for My
 *  Profile's upload note and intake's import card alike. */
export function importSummary(result: ImportResult, filename: string | null): string {
  const from = filename ?? "your resume";
  const how = readingNote(result);
  if (result.found === 0) return `HireLoop couldn't find any entries in ${from}. ${how}`;
  if (result.changes && !hasChanges(result.changes))
    return `Everything in ${from} is already in your Experiences. ${how}`;
  if (result.changes) return `Here is what ${from} changed in your Experiences. ${how}`;
  const added = [
    result.entries_added ? count(result.entries_added, "entry", "entries") : "",
    result.skills_added ? count(result.skills_added, "skill", "skills") : "",
  ].filter(Boolean);
  if (!added.length) return `Everything in ${from} is already in your bank. ${how}`;
  return `Added ${added.join(" and ")} from ${from}. ${how}`;
}

/** How the upload note names each profile field the header fills. */
export const HEADER_FIELD_NAMES: Record<HeaderFillField, string> = {
  contact_email: "email",
  phone_number: "phone",
  location: "location",
  linkedin_url: "LinkedIn",
  github_url: "GitHub",
  portfolio_url: "portfolio link",
  other_url: "other link",
  resume_header_extra: "additional header line",
};

function list(words: string[]) {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** What the resume's header added to the profile (KAN-436), as sentences
 *  for the upload note: "Added your location and phone to your profile.",
 *  and, when its free text was more than the Additional line takes, where
 *  to put it. Empty when the header changed nothing. Offers are not here:
 *  each has its own Use This (`HeaderOffers`). */
export function headerSummary(header: HeaderFill | undefined): string {
  if (!header) return "";
  const added = (Object.keys(HEADER_FIELD_NAMES) as HeaderFillField[])
    .filter((field) => header.added[field])
    .map((field) => HEADER_FIELD_NAMES[field]);
  return [
    added.length ? `Added your ${list(added)} to your profile.` : "",
    header.overflow ? "We found more header text than fits. Add it in the Header panel." : "",
  ]
    .filter(Boolean)
    .join(" ");
}
