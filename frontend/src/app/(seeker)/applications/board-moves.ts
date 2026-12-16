import type { StageKey } from "../stage-colors";
import { undoStage } from "./[jobId]/undo.ts";

export type Move = "move" | "same" | "refused";

export function moveOf(from: StageKey, to: StageKey): Move {
  if (from === to) return "same";
  return undoStage(to) == null ? "refused" : "move";
}

export const DROP_REFUSAL = "A job can't move back to In Progress.";
