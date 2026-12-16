import type { ApplicationStage } from "../auto-apply/actions";
import type { StageKey } from "../stage-colors";

export function trackerStage(stored: Exclude<ApplicationStage, "skipped">): StageKey {
  return stored === "saved" || stored === "queued" || stored === "needs_you"
    ? "in_progress"
    : stored;
}

export function canRemove(stored: ApplicationStage): boolean {
  return stored === "saved" || stored === "in_progress";
}
