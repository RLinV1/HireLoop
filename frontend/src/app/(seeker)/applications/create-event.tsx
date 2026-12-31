"use client";

import { ListChecksIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { DateField } from "@/components/date-field";
import type { FacetOption } from "@/components/field-facet";
import { ArrowLeftIcon, PlusIcon } from "@/components/icons";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SelectField } from "@/components/ui/select-field";
import { FIELD_LABEL, RequiredMark, TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/cn";

import { CALENDAR_LIVE } from "../calendar/live";
import { KIND_ICON, KIND_STAGE, STAGE_COLOR } from "../stage-colors";
import type { EventKind } from "../tracker";

import { addApplicationEvent, type NewEventKind } from "./actions";
import { ApplicationTile } from "./application-tile";
import {
  DEFAULT_START,
  QUARTERS,
  clock,
  endFor,
  endOptions,
  endsAtTime,
  minutesOf,
} from "./event-times";
import { ApplicationTable, type PickableApplication } from "./pick-application";
import { Tip } from "@/components/ui/tip";

/**
 * CREATE EVENT (KAN-413, KAN-429): the one way a student puts an interview,
 * an assessment, an offer, a rejection or a follow-up on the tracker, with
 * a title, a day, a time or All Day, a meeting link and a note. Every event
 * on the Calendar that is not one of the tracker's own dates (Applied,
 * Apply By, Closes) came from here, or later from an email.
 *
 * Two places open it, drawn alike: an application's page (Interviews &
 * Dates, given its `jobId`) and the Calendar's toolbar, which has no
 * application in hand, so the form asks which one (`applications`).
 *
 * EVERY CONTROL IS ONE OF WORKIT'S OWN, never the browser's: the date is
 * <DateField> (HireLoop's calendar), the times are <SelectField>s of
 * quarter hours, as Google Calendar's are, the End list naming each
 * choice's length, Type wears each kind's glyph and colour (`OptionLabel`),
 * and the application is picked in Choose Application, the Tracker's rows
 * as a step of this dialog, never a dropdown and never a second dialog over
 * this one (./pick-application.tsx). The first version
 * used native date and time inputs, which open the OS's own picker in none
 * of HireLoop's type or colours, a plain text list for Type, and a dropdown
 * of "Company · Role" lines for the application.
 *
 * WIDE, NOT TALL, as Google Calendar's editor: the title first, then the
 * fields that pair up side by side, so the form fits a laptop screen.
 */

/** The kinds, each named as the title a blank one gets. The API's "other"
 *  is a follow-up on the tracker (./tracked.ts), and draws as one. */
const KINDS: { value: NewEventKind; label: string; kind: EventKind }[] = [
  { value: "interview", label: "Interview", kind: "interview" },
  { value: "assessment", label: "Assessment", kind: "assessment" },
  { value: "offer", label: "Offer", kind: "offer" },
  { value: "rejection", label: "Rejection", kind: "rejection" },
  { value: "other", label: "Follow-Up", kind: "follow-up" },
];

/** Type's options in each kind's glyph and colour, as the Calendar's Type
 *  filter and the timeline draw them. */
const KIND_OPTIONS: FacetOption[] = KINDS.map(({ value, label, kind }) => ({
  value,
  label,
  Icon: KIND_ICON[kind],
  iconClassName: STAGE_COLOR[KIND_STAGE[kind]].onTint,
}));

/** What adding each kind does to the stage, said in the dialog so the move
 *  is no surprise. */
const MOVES: Partial<Record<NewEventKind, string>> = {
  interview: "Creating it moves the application to Interviewing, unless it is further along.",
  offer: "Creating it moves the application to Offer, unless it was rejected.",
  rejection: "Creating it moves the application to Rejected.",
};

/** An application the Calendar's form can put an event on. */
export type EventTarget = PickableApplication;

export function CreateEventDialog({
  jobId,
  applications,
  defaultDay,
  defaultKind,
  label = "Create Event",
  variant = "secondary",
  iconOnly = false,
}: {
  /** The application, on its own page. */
  jobId?: string;
  /** Where there is none in hand (the Calendar): the student picks one. */
  applications?: EventTarget[];
  /** The date field's first value, "YYYY-MM-DD". */
  defaultDay?: string;
  defaultKind?: NewEventKind;
  label?: string;
  variant?: "default" | "secondary" | "section";
  /** The narrow Calendar's toolbar (KAN-578): the plus alone, named for a
   *  screen reader and in its tooltip. */
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* "Create Event" on hover while it is the plus alone
          (components/ui/tip.tsx). */}
      <Tip label="Create Event" disabled={!iconOnly}>
        <DialogTrigger
          render={
            iconOnly ? (
              <Button variant={variant} size="icon-lg" aria-label="Create Event">
                <PlusIcon />
              </Button>
            ) : (
              <Button variant={variant} size={variant === "section" ? undefined : "sm"}>
                {variant !== "section" && <PlusIcon />}
                {label}
              </Button>
            )
          }
        />
      </Tip>
      <DialogContent className="sm:max-w-2xl">
        {/* Mounted per open, so each opens blank. */}
        {open && (
          <CreateEventForm
            jobId={jobId}
            applications={applications}
            defaultDay={defaultDay}
            defaultKind={defaultKind}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateEventForm({
  jobId,
  applications,
  defaultDay,
  defaultKind = "interview",
  onDone,
}: {
  jobId?: string;
  applications?: EventTarget[];
  defaultDay?: string;
  defaultKind?: NewEventKind;
  onDone: () => void;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<NewEventKind>(defaultKind);
  const [target, setTarget] = useState(jobId ?? "");
  const [day, setDay] = useState(defaultDay ?? "");
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState(DEFAULT_START);
  const [endTime, setEndTime] = useState(endFor(DEFAULT_START));
  // A field's error sits under it and takes the focus there; `error` is
  // the API's answer, about the whole event, at the foot.
  const [fieldErrors, setFieldErrors] = useState<{ application?: string; day?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const label = KINDS.find((k) => k.value === kind)!.label;
  const empty = !jobId && (applications ?? []).length === 0;

  // CHOOSE APPLICATION IS A STEP OF THIS DIALOG, never a dialog over it
  // (./pick-application.tsx): from the Calendar the dialog opens on it,
  // since every event is on an application, and Change comes back to it.
  // The form stays mounted under it, hidden, so what was typed survives.
  const [choosing, setChoosing] = useState(!jobId && !empty);
  const picked = applications?.find((app) => app.id === target);
  const ends = endOptions(startTime);

  function pickStart(next: string) {
    setStartTime(next);
    // An end at or before the new start moves on with it, keeping the
    // hour, as Google Calendar's does. A start with no later quarter
    // (23:45) gets no end (./event-times.ts). An empty end, left by such a
    // start, gets one again once the start has room.
    if (!endTime || minutesOf(endTime) <= minutesOf(next)) setEndTime(endFor(next));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const missing = {
      application: target ? undefined : "Pick the application this event is for.",
      day: day ? undefined : "Pick the day it happens.",
    };
    setFieldErrors(missing);
    setError(null);
    // The first field in the form's order that needs a fix takes the focus.
    const first = missing.application ? "event-application" : missing.day ? "event-day" : null;
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    const form = new FormData(e.currentTarget);
    // A time is read in the viewer's own zone and sent as an instant; All
    // Day is the bare date (../tracker.ts).
    const at = allDay ? null : new Date(`${day}T${startTime}`).toISOString();
    const endAt = allDay ? null : endsAtTime(startTime, endTime);
    const endsAt = endAt ? new Date(`${day}T${endAt}`).toISOString() : null;
    start(async () => {
      // A dropped connection rejects the action; caught, the form and what
      // was typed stay, in place of the error page.
      const result = await addApplicationEvent(target, {
        kind,
        title: String(form.get("title") ?? "").trim() || label,
        at,
        endsAt,
        onDay: at ? null : day,
        note: String(form.get("note") ?? ""),
        meetingUrl: String(form.get("link") ?? "").trim(),
      }).catch(() => ({ error: "Could not reach the server." }));
      if (result.error) {
        setError(result.error);
        return;
      }
      onDone();
      router.refresh();
    });
  }

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-1">
          {/* Back to the form, once it has an application to go back to. */}
          {choosing && picked && (
            <IconButton
              place="row"
              tooltip={false}
              label="Back to the event"
              className="-ml-1.5"
              onClick={() => setChoosing(false)}
            >
              <ArrowLeftIcon />
            </IconButton>
          )}
          <DialogTitle>{choosing ? "Choose Application" : "Create Event"}</DialogTitle>
        </div>
        <DialogDescription>
          {choosing
            ? "Pick the application this event is for."
            : empty
              ? "Save a job first: every event belongs to one of your applications."
              : (MOVES[kind] ??
                `It shows on the application's timeline${CALENDAR_LIVE ? " and your Calendar" : ""}.`)}
        </DialogDescription>
      </DialogHeader>
      {choosing && (
        // The table scrolls inside the dialog's height, its search above it.
        <div className="animate-fade flex max-h-[60vh] min-h-0 flex-col gap-4">
          <ApplicationTable
            jobs={applications ?? []}
            picked={target}
            onPick={(id) => {
              setTarget(id);
              setFieldErrors((errors) => ({ ...errors, application: undefined }));
              setChoosing(false);
            }}
          />
        </div>
      )}
      {/* A column inside the dialog's: the fields scroll, the buttons stay. */}
      <form
        onSubmit={submit}
        className={cn("animate-fade flex min-h-0 flex-1 flex-col gap-4", choosing && "hidden")}
      >
        <DialogBody className="grid sm:grid-cols-6">
          <div className="sm:col-span-6">
            <TextField
              id="event-title"
              name="title"
              label="Title"
              placeholder={label}
              maxLength={120}
            />
          </div>
          {/* THE APPLICATION IS PICKED IN CHOOSE APPLICATION, the step above
              (./pick-application.tsx), never a dropdown, and shown as the
              Inbox shows its pick: the logo, the role, the company and
              Change. */}
          {!jobId && (
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-4">
              <p id="event-application-label" className={FIELD_LABEL}>
                Application
                <RequiredMark />
              </p>
              {picked ? (
                <div
                  aria-labelledby="event-application-label"
                  className="flex min-h-[2.625rem] min-w-0 items-center gap-3"
                >
                  <ApplicationTile application={picked} size="sm" />
                  <div className="min-w-0">
                    <p className="text-label text-ink truncate font-semibold">{picked.role}</p>
                    <p className="text-note text-ink-meta truncate">
                      {picked.company}
                      {" · "}
                      <button
                        type="button"
                        onClick={() => setChoosing(true)}
                        className="text-brand hover:text-brand-hover focus-visible:ring-brand-ring rounded-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
                      >
                        Change
                      </button>
                    </p>
                  </div>
                </div>
              ) : (
                <Button
                  id="event-application"
                  variant="secondary"
                  className="self-start"
                  aria-describedby={
                    fieldErrors.application
                      ? "event-application-label event-application-error"
                      : "event-application-label"
                  }
                  disabled={empty}
                  onClick={() => setChoosing(true)}
                >
                  <ListChecksIcon aria-hidden className="size-4" />
                  Choose Application
                </Button>
              )}
              {fieldErrors.application && (
                <p id="event-application-error" className="text-note text-danger">
                  {fieldErrors.application}
                </p>
              )}
            </div>
          )}
          <SelectField
            id="event-kind"
            label="Type"
            value={kind}
            options={KIND_OPTIONS}
            onValueChange={(next) => setKind(next as NewEventKind)}
            className={jobId ? "sm:col-span-6" : "sm:col-span-2"}
          />
          <div className="sm:col-span-2">
            <DateField
              id="event-day"
              label="Date"
              value={day}
              onValueChange={(next) => {
                setDay(next);
                setFieldErrors((errors) => ({ ...errors, day: undefined }));
              }}
              required
              error={fieldErrors.day}
            />
          </div>
          <SelectField
            id="event-start"
            label="Start"
            value={startTime}
            options={QUARTERS.map((time) => ({ value: time, label: clock(time) }))}
            onValueChange={pickStart}
            disabled={allDay}
            className="sm:col-span-2"
          />
          {/* A start with no later quarter (23:45) has no End to pick: the
              field reads "No end time" and takes no pick. */}
          <SelectField
            id="event-end"
            label="End"
            value={endTime}
            options={ends}
            placeholder="No end time"
            onValueChange={setEndTime}
            disabled={allDay || ends.length === 0}
            className="sm:col-span-2"
          />
          {/* ALL DAY, as Google Calendar's: for something due by the end of a
              day, an assessment's deadline or an offer's answer-by. */}
          <label className="text-label text-ink -mt-1 flex w-fit cursor-pointer items-center gap-2 sm:col-span-6">
            <Checkbox
              className="border-ink-meta"
              checked={allDay}
              onCheckedChange={(next) => setAllDay(next === true)}
            />
            All Day
          </label>
          <div className="sm:col-span-6">
            <TextField
              id="event-link"
              name="link"
              type="url"
              label="Meeting Link"
              placeholder="https://"
              maxLength={500}
            />
          </div>
          <div className="sm:col-span-6">
            <TextAreaField id="event-note" name="note" label="Note" rows={2} maxLength={1000} />
          </div>
          {error && (
            <p role="alert" className="text-note text-danger sm:col-span-6">
              {error}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary">Cancel</Button>} />
          <Button type="submit" disabled={pending || empty}>
            {pending ? "Creating…" : "Create Event"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
