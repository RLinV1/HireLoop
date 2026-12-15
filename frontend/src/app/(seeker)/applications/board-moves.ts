import type { StageKey } from "../stage-colors";
import { undoStage } from "./[jobId]/undo.ts";

export type Move = "move" | "same" | "refused";

export function moveOf(from: StageKey, to: StageKey): Move {
  if (from === to) return "same";
  return undoStage(to) == null ? "refused" : "move";
}

export function dropRefusal(to: StageKey) {
  return to === "in_progress"
    ? "Only the Chrome extension sets In Progress."
    : "A job can't move back to Saved.";
}
