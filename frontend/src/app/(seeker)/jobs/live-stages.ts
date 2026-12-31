import type { ApplicationStage } from "../auto-apply/actions";
import type { StageChange } from "./feed-stages";

export type Stages = Record<string, ApplicationStage | null>;

export function changedStages(
  before: Stages,
  after: Stages,
  changes: Record<string, StageChange> | null,
  askedAt: number,
): Stages {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  const moved: Stages = {};
  for (const id of ids) {
    const stage = after[id] ?? null;
    const change = changes?.[id];
    if ((before[id] ?? null) === stage) continue;
    if (change && (change.at >= askedAt || change.stage === stage)) continue;
    moved[id] = stage;
  }
  return moved;
}

const DRAWN_ON_THE_SERVER = /^\/(applications|auto-apply|home)(\/|$)/;

export function needsRedraw(pathname: string): boolean {
  return DRAWN_ON_THE_SERVER.test(pathname);
}
