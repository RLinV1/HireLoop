import type { Application } from "../tracker";
import type { EmailUpdate } from "./email-updates";
import type { Update } from "./tracked";

const APPLIED = ["applied", "interviewing", "offer", "rejected"];

const STAGE = { confirmation: "Applied", rejection: "Rejected" } as const;

export function emailUpdates(
  updates: Update[],
  applications: Pick<Application, "id" | "role" | "company" | "storedStage">[],
): EmailUpdate[] {
  return updates.flatMap((update) => {
    const app = applications.find(({ id }) => id === update.jobId);
    const kind = update.emailKind;
    if (!app || (kind !== "confirmation" && kind !== "rejection")) return [];
    const past =
      kind === "rejection" ? app.storedStage === "rejected" : APPLIED.includes(app.storedStage);
    if (past) return [];
    return [
      {
        id: update.id,
        jobId: app.id,
        role: app.role,
        company: app.company,
        stage: STAGE[kind],
        subject: update.title,
        sender: update.sender,
        sentence: update.note ?? null,
        at: update.at,
        messageId: update.messageId,
      },
    ];
  });
}
