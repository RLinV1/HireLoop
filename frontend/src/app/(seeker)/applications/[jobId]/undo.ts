import type { ApplicationEvent } from "../../tracker";
import type { ApplicationStage } from "../../auto-apply/actions";
import type { NewEvent, NewEventKind, PickableStage } from "../actions";

/**
 * What the tracker's Undo toasts put back (KAN-577), apart from the
 * components so the rules can be tested.
 *
 * A stage pick's Undo is the same PUT with the old stage: the API takes any
 * stage, any way, so a stage move never asks first. It goes back to the
 * stored stage, not the board's column: a saved, queued, skipped or
 * needs_you job cannot be put back through the API (`undoStage`), so its
 * move has no Undo.
 */
export function undoStage(stored: ApplicationStage): PickableStage | null {
  return stored === "in_progress" ||
    stored === "applied" ||
    stored === "interviewing" ||
    stored === "offer" ||
    stored === "rejected"
    ? stored
    : null;
}

const BARE_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A deleted event as Create Event sends it, for its Undo: the API's own kind
 * (a confirmation only comes from an email, so it never reaches here; it
 * would go back as Other), and a bare date back to `onDay`, an instant to
 * `at` (`toEvent` in ../tracked.ts folds the two into `at`). The event comes
 * back with a new id.
 */
export function readdEvent(event: ApplicationEvent): NewEvent {
  const kind: NewEventKind =
    !event.emailKind || event.emailKind === "confirmation" ? "other" : event.emailKind;
  const day = BARE_DAY.test(event.at);
  return {
    kind,
    title: event.title,
    at: day ? null : event.at,
    onDay: day ? event.at : null,
    endsAt: day ? null : (event.endsAt ?? null),
    note: event.note ?? "",
    meetingUrl: event.meetingUrl ?? "",
  };
}
