import type { Application } from "../tracker";

const DAY_MS = 86_400_000;
const LATEST_DAYS = 90;

export type QuietApplication = Pick<Application, "id" | "role" | "company"> & {
  appliedOn: string;
  days: number;
};

type Tracked = Pick<
  Application,
  "id" | "role" | "company" | "storedStage" | "appliedOn" | "followUpDismissed" | "events"
>;

export function quietApplications(
  applications: Tracked[],
  afterDays: number,
  now: Date,
): QuietApplication[] {
  if (afterDays === 0) return [];
  return applications
    .flatMap(({ id, role, company, storedStage, appliedOn, followUpDismissed, events }) => {
      if (storedStage !== "applied" || !appliedOn || followUpDismissed) return [];
      const applied = Date.parse(appliedOn);
      const days = Math.floor((now.getTime() - applied) / DAY_MS);
      if (days < afterDays || days > LATEST_DAYS) return [];
      const news = events.some(
        (event) =>
          event.emailKind !== "confirmation" &&
          (Date.parse(event.receivedAt ?? event.at) >= applied || Date.parse(event.at) >= applied),
      );
      return news ? [] : [{ id, role, company, appliedOn, days }];
    })
    .sort((a, b) => b.days - a.days);
}

export function followUpNote(
  { role, company }: Pick<QuietApplication, "role" | "company">,
  day: string,
  name: string,
): string {
  return [
    "Hello,",
    `I applied for the ${role} role at ${company} on ${day}, and I am still very interested in it. Is there any news about my application, or anything else I can send you?`,
    `Thank you for your time,\n${name}`,
  ].join("\n\n");
}
