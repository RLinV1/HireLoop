"use client";

import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import { useId, useState, type FormEvent, type ReactNode } from "react";

import {
  ListField,
  RankedListField,
  ScreenerCard,
  TermChips,
  YesNoChips,
} from "@/components/answer-fields";
import { DateField } from "@/components/date-field";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { SelectField } from "@/components/ui/select-field";
import { SuggestField } from "@/components/ui/suggest-field";
import { TextField } from "@/components/ui/text-field";
import { suggestPlaces } from "@/lib/place-actions";
import { useToast } from "@/components/ui/toast";
import {
  AVAILABILITY,
  changedAnswers,
  COMMUNITY_OPTIONS,
  parsePay,
  ROLE_INTEREST_OPTIONS,
  toggleCommunity,
  SCREENERS,
  screenerChoice,
  SITE_QUESTIONS,
  SOFTWARE_QUESTIONS,
  SUGGESTED_LANGUAGES,
  type AutofillAnswers,
} from "@/lib/autofill-answers";
import { saveAutofillAnswers } from "@/lib/autofill-answers-actions";
import { cn } from "@/lib/cn";

import { AddressFields } from "./address-fields";
import { UNANSWERED } from "./application-questions";
import { GROUP_HEADING } from "./field-styles";
import { useUnsavedChanges } from "../settings/unsaved-changes";
import { AnsweredCount } from "../auto-apply/info/answered-count";
import { INFO_CARD, InfoCardHead } from "../auto-apply/info/card-head";
import { SaveRow } from "../auto-apply/info/save-row";

/** The bank as the form shows it: English stands in Languages until the
 *  student says otherwise. */
const shownAs = (answers: AutofillAnswers): AutofillAnswers => ({
  ...answers,
  languages: answers.languages ?? SUGGESTED_LANGUAGES,
});

const payOf = (answers: AutofillAnswers) =>
  answers.expected_hourly_pay == null ? "" : String(answers.expected_hourly_pay);

/**
 * Application Answers (KAN-369): the facts screening questions ask, each
 * group a row that opens closed (Group, below), then an open form as Application Questions is (2026-11-24, ./application-
 * questions.tsx says why), with Settings' Save row pinned to the foot of
 * the screen, since the form runs past one. Groups: Availability, Start
 * Window, Relocation, Address, Languages, Age and Pay, More About You (role
 * interests, X profile, citizenship), Communities, Screener Facts and Text Messages. Software Jobs
 * is a section of its own under them, for people who picked software jobs. Pay is
 * only ever the student's own figure.
 *
 * Languages lists English until the student says otherwise: a suggestion,
 * which counts as no change on its own and is saved with the first Save.
 * The screener facts are never answered for them; None of These Apply
 * (components/answer-fields) answers the unanswered ones when pressed. Save
 * sends only what changed (changedAnswers), lists by value.
 */
export function ApplicationAnswers({
  answers,
  onSaved,
  software,
}: {
  answers: AutofillAnswers;
  onSaved: (answers: AutofillAnswers) => void;
  software: boolean;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState(() => shownAs(answers));
  // What the form was last in step with, as Application Questions keeps it.
  const [base, setBase] = useState(answers);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Pay as typed, read as a figure on Save.
  const [payText, setPayText] = useState(() => payOf(answers));

  const set = (change: Partial<AutofillAnswers>) => setDraft((d) => ({ ...d, ...change }));
  const answeredSoftware = SOFTWARE_QUESTIONS.some((q) => answers[q.key] != null);
  const showSoftware = software || answeredSoftware || !!draft.role_interests?.length;
  // Which groups hold an answer, for the card's count (./answered-count.tsx).
  // Languages counts once the student sets them, not while suggested.
  const groups = [
    AVAILABILITY.some((q) => answers[q.key] != null),
    !!(answers.earliest_start || answers.latest_end || answers.available_terms?.length),
    answers.willing_to_relocate != null ||
      !!answers.location_preferences?.length ||
      !!answers.internship_location,
    !!(answers.address_line1 || answers.address_city || answers.postal_code || answers.county),
    answers.languages != null,
    answers.age_18_or_over != null ||
      answers.expected_hourly_pay != null ||
      answers.accept_posted_pay != null,
    !!answers.role_interests?.length ||
      !!answers.x_url ||
      !!answers.how_heard ||
      !!answers.citizenship_countries?.length,
    answers.communities != null,
    SCREENERS.some((sc) => {
      const value = answers[sc.key];
      return (Array.isArray(value) && value.length > 0) || screenerChoice(answers, sc.key) != null;
    }),
    answers.text_messages != null,
    ...(showSoftware ? [answeredSoftware] : []),
  ];

  // The draft as Save would send it. Typed text is trimmed here, not as it
  // is typed, so a space can be typed. A pay that reads as no figure is
  // `undefined`, which Save refuses.
  const typed = { ...draft };
  for (const key of [
    "internship_location",
    "address_line1",
    "address_city",
    "postal_code",
    "county",
    "x_url",
    "how_heard",
  ] as const) {
    typed[key] = typed[key]?.trim() || null;
  }
  const pay = parsePay(payText);
  if (pay !== undefined) typed.expected_hourly_pay = pay;
  // Against the bank as shown, so the suggested language alone is no change.
  const isChanged =
    pay === undefined || Object.keys(changedAnswers(typed, shownAs(base))).length > 0;
  useUnsavedChanges(isChanged);

  function reset(to: AutofillAnswers) {
    setDraft(shownAs(to));
    setPayText(payOf(to));
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isChanged || saving) return;
    setError(null);
    if (pay === undefined) return setError("Type your pay as dollars an hour, such as 30.");
    // Against the bank itself: the suggested language is saved with it.
    const changed = changedAnswers(typed, base);
    setSaving(true);
    try {
      const { answers: saved, error: err } = await saveAutofillAnswers(changed);
      if (err) return setError(err);
      if (saved) {
        onSaved(saved);
        setBase(saved);
        reset(saved);
      }
      toast.show({ message: "Your answers are saved." });
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card
      as="section"
      padding="none"
      id="section-application-answers"
      aria-labelledby="application-answers"
      // Read by the leave guard (../auto-apply/info/unsaved.tsx).
      data-unsaved={isChanged || undefined}
      className={INFO_CARD}
    >
      <InfoCardHead
        part="application-answers"
        id="application-answers"
        title="Application Answers"
        description="The facts screening questions ask. HireLoop fills them in for you."
        under={<AnsweredCount answered={groups.filter(Boolean).length} total={groups.length} />}
      />

      <form onSubmit={handleSubmit}>
        <div className={GROUP_LIST}>
          <Group title="Availability" answered={groups[0]}>
            {AVAILABILITY.map((q) => (
              <Question key={q.key} id={`answers-${q.key}-label`} label={q.question}>
                <YesNoChips
                  labelledBy={`answers-${q.key}-label`}
                  value={draft[q.key]}
                  onChange={(next) => set({ [q.key]: next })}
                />
              </Question>
            ))}
          </Group>

          <Group title="Start Window" answered={groups[1]}>
            <div className="grid gap-3">
              {/* HireLoop's own date picker, never the browser's
                    (docs/design.md, Components). */}
              <DateField
                id="answers-earliest_start"
                label="Earliest Start"
                value={draft.earliest_start ?? ""}
                onValueChange={(value) => set({ earliest_start: value || null })}
                clearable
              />
              <DateField
                id="answers-latest_end"
                label="Latest End"
                value={draft.latest_end ?? ""}
                onValueChange={(value) => set({ latest_end: value || null })}
                clearable
              />
            </div>
            <Question id="answers-terms-label" label="Terms you can work">
              <TermChips
                labelledBy="answers-terms-label"
                value={draft.available_terms}
                onChange={(available_terms) => set({ available_terms })}
              />
            </Question>
          </Group>

          <Group title="Relocation" answered={groups[2]}>
            <Question id="answers-relocate-label" label="Are you willing to relocate?">
              <YesNoChips
                labelledBy="answers-relocate-label"
                value={draft.willing_to_relocate}
                onChange={(willing_to_relocate) => set({ willing_to_relocate })}
              />
            </Question>
            <RankedListField
              id="answers-location_preferences"
              label="Where You'd Like to Work, Best First"
              placeholder="City, State"
              value={draft.location_preferences}
              onChange={(location_preferences) => set({ location_preferences })}
              suggest={suggestPlaces}
            />
            <SuggestField
              id="answers-internship_location"
              label="Where You'll Live During the Internship"
              placeholder="City, State"
              value={draft.internship_location ?? ""}
              onValueChange={(place) => set({ internship_location: place || null })}
              suggest={suggestPlaces}
              keepTyped
            />
          </Group>

          <Group title="Address" answered={groups[3]}>
            <AddressFields draft={draft} setDraft={setDraft} />
            <Note>
              Your state comes from your location in Contact & Links, on your Profile. So does your
              city if you leave it empty here. To suggest streets, HireLoop sends the street and ZIP
              or city you type to the US Census Bureau.
            </Note>
          </Group>

          <Group title="Languages" answered={groups[4]}>
            <ListField
              id="answers-languages"
              label="Languages You Speak and Write Fluently"
              value={draft.languages}
              onChange={(names) => set({ languages: names.length ? names : null })}
            />
          </Group>

          <Group title="Age and Pay" answered={groups[5]}>
            <Question id="answers-age-label" label="Are you 18 or older?">
              <YesNoChips
                labelledBy="answers-age-label"
                value={draft.age_18_or_over}
                onChange={(age_18_or_over) => set({ age_18_or_over })}
              />
            </Question>
            <TextField
              id="answers-expected_hourly_pay"
              label="Expected Pay, Dollars an Hour"
              inputMode="decimal"
              placeholder="30"
              value={payText}
              onChange={(e) => setPayText(e.target.value)}
            />
            <Question
              id="answers-posted-pay-label"
              label="Is a posting's stated pay range fine with you?"
            >
              <YesNoChips
                labelledBy="answers-posted-pay-label"
                value={draft.accept_posted_pay}
                onChange={(accept_posted_pay) => set({ accept_posted_pay })}
              />
            </Question>
            <Note>HireLoop types pay only from your answers here, never a guess.</Note>
          </Group>

          <Group title="More About You" answered={groups[6]}>
            <Question id="answers-interests-label" label="Kinds of work you want">
              <div
                role="group"
                aria-labelledby="answers-interests-label"
                className="flex flex-wrap gap-2"
              >
                {ROLE_INTEREST_OPTIONS.map((o) => {
                  const picked = draft.role_interests ?? [];
                  const on = picked.includes(o.value);
                  return (
                    <Chip
                      key={o.value}
                      pressed={on}
                      onClick={() => {
                        const next = on
                          ? picked.filter((k) => k !== o.value)
                          : [...picked, o.value];
                        set({ role_interests: next.length ? next : null });
                      }}
                    >
                      {o.label}
                    </Chip>
                  );
                })}
              </div>
            </Question>
            <ListField
              id="answers-citizenship_countries"
              label="Countries You Are a Citizen Of"
              value={draft.citizenship_countries}
              onChange={(names) => set({ citizenship_countries: names.length ? names : null })}
            />
            <TextField
              id="answers-x_url"
              label="X (Twitter) Profile"
              placeholder="https://x.com/yourname"
              value={draft.x_url ?? ""}
              onChange={(e) => set({ x_url: e.target.value || null })}
            />
            <TextField
              id="answers-how_heard"
              label="How You Heard About Jobs"
              placeholder="LinkedIn"
              value={draft.how_heard ?? ""}
              onChange={(e) => set({ how_heard: e.target.value || null })}
            />
            <Note>
              Used for &ldquo;How did you hear about us?&rdquo; on applications. HireLoop answers
              LinkedIn until you set another.
            </Note>
          </Group>

          <Group title="Communities" answered={groups[7]}>
            <Question id="answers-communities-label" label="Communities you belong to (voluntary)">
              <div
                role="group"
                aria-labelledby="answers-communities-label"
                className="flex flex-wrap gap-2"
              >
                {COMMUNITY_OPTIONS.map((o) => (
                  <Chip
                    key={o.value}
                    pressed={draft.communities?.includes(o.value) ?? false}
                    onClick={() =>
                      set({ communities: toggleCommunity(draft.communities, o.value) })
                    }
                  >
                    {o.label}
                  </Chip>
                ))}
                <Chip
                  pressed={draft.communities?.length === 0}
                  onClick={() => set({ communities: draft.communities?.length === 0 ? null : [] })}
                >
                  None of These
                </Chip>
                <Chip
                  pressed={draft.communities?.includes("declined") ?? false}
                  onClick={() =>
                    set({ communities: toggleCommunity(draft.communities, "declined") })
                  }
                >
                  I Don&apos;t Wish to Answer
                </Chip>
              </div>
            </Question>
          </Group>

          <Group title="Screener Facts" answered={groups[8]}>
            <ScreenerCard answers={draft} set={set} />
          </Group>

          <Group title="Text Messages" answered={groups[9]}>
            <Question
              id="answers-text-messages-label"
              label="Do you agree to get text messages about your applications?"
            >
              <YesNoChips
                labelledBy="answers-text-messages-label"
                value={draft.text_messages}
                onChange={(text_messages) => set({ text_messages })}
              />
            </Question>
            <Note>HireLoop never agrees to marketing or job alert texts for you.</Note>
          </Group>
        </div>

        {showSoftware && (
          <section aria-labelledby="section-answers-software-work">
            <h3
              id="section-answers-software-work"
              className={cn(GROUP_HEADING, "mt-6 scroll-mt-6")}
            >
              Software Jobs
            </h3>
            <Note>Only software job applications ask these. HireLoop uses them nowhere else.</Note>
            <div className="mt-3 grid gap-4 @xl/main:max-w-2xl">
              {SOFTWARE_QUESTIONS.map((q) => (
                <Question key={q.key} id={`answers-${q.key}-label`} label={q.question}>
                  <SelectField
                    id={`answers-${q.key}`}
                    label={q.question}
                    hideLabel
                    value={draft[q.key] ?? UNANSWERED}
                    onValueChange={(next) =>
                      set({ [q.key]: next === "yes" || next === "no" ? next : null })
                    }
                    options={[
                      { value: UNANSWERED, label: "Not Answered" },
                      { value: "yes", label: "Yes" },
                      { value: "no", label: "No" },
                    ]}
                  />
                  {q.note && (
                    <div className="mt-2">
                      <Note>{q.note}</Note>
                    </div>
                  )}
                </Question>
              ))}
            </div>
          </section>
        )}

        <h3 id="section-answers-by-site" className={cn(GROUP_HEADING, "mt-6 scroll-mt-6")}>
          By Site
        </h3>
        <Note>An answer under a site&apos;s name applies only there.</Note>
        <div className={cn(GROUP_LIST, "mt-3")}>
          {SITE_QUESTIONS.map(({ site, questions }) => (
            <Group key={site} title={site}>
              {questions.map((q) => (
                <Question key={q.key} id={`answers-${q.key}-label`} label={q.question}>
                  <YesNoChips
                    labelledBy={`answers-${q.key}-label`}
                    value={draft[q.key] ?? q.unset}
                    onChange={(next) => set({ [q.key]: next ?? q.unset })}
                    labels={q.labels}
                  />
                  <div className="mt-2">
                    <Note>{q.note}</Note>
                  </div>
                </Question>
              ))}
            </Group>
          ))}
        </div>

        <SaveRow
          className="mt-0"
          changed={isChanged}
          saving={saving}
          error={error}
          onDiscard={() => reset(base)}
        />
      </form>
    </Card>
  );
}

/** The groups as one list of rows, each a heading that opens its fields. */
const GROUP_LIST = "divide-border-subtle border-border-subtle mt-5 flex flex-col divide-y border-t";

/**
 * A group of facts under its name (../../profile/field-styles.ts,
 * GROUP_HEADING), with no glyph since 2026-11-11: ten glyphs named what
 * the names already said.
 *
 * EACH GROUP OPENS CLOSED (2026-12-12, the user's call): a row with its
 * name, whether it is answered and a chevron; a click opens its fields to
 * change them. The fields stay mounted while closed (`hidden`), so what was
 * picked and not yet saved is kept, and Save still sends it.
 */
function Group({
  title,
  answered,
  children,
}: {
  title: string;
  /** Whether the saved answers fill this group; none for a worked-out one. */
  answered?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div
      id={`section-answers-${title.toLowerCase().replaceAll(" ", "-")}`}
      className="min-w-0 scroll-mt-6"
    >
      <h3 className={GROUP_HEADING}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="group/row hover:text-brand-ink flex w-full items-center gap-3 py-3.5 text-left"
        >
          <span className="flex-1">{title}</span>
          {answered !== undefined && (
            <span
              className={cn(
                "text-note font-normal",
                answered ? "text-positive-ink" : "text-ink-meta",
              )}
            >
              {answered ? "Answered" : "Not answered"}
            </span>
          )}
          <CaretDownIcon
            aria-hidden
            className={cn(
              "text-ink-meta size-4 shrink-0 transition-transform duration-150",
              open && "rotate-180",
            )}
          />
        </button>
      </h3>
      <div id={id} hidden={!open} className="grid gap-3 pb-5 @xl/main:max-w-2xl">
        {children}
      </div>
    </div>
  );
}

function Question({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <p id={id} className="text-label text-ink-muted mb-1.5">
        {label}
      </p>
      {children}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-note text-ink-meta">{children}</p>;
}
