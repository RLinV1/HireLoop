import type { StageKey } from "../stage-colors";

export type Move = "move" | "same";

export function moveOf(from: StageKey, to: StageKey): Move {
  return from === to ? "same" : "move";
}
