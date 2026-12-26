import { getProfile } from "@/lib/profile-actions";

import type { Application } from "../tracker";
import { getNow, getUpdatesOnce } from "./data";
import { emailUpdates } from "./email-update";
import { quietApplications } from "./follow-up";
import { FollowUpNotice } from "./follow-up-notice";

export async function FollowUps({
  applications,
  className,
}: {
  applications: Application[] | null;
  className?: string;
}) {
  const [{ profile }, updates] = await Promise.all([getProfile(), getUpdatesOnce()]);
  if (!profile || !applications) return null;
  const waiting = new Set(emailUpdates(updates ?? [], applications).map(({ jobId }) => jobId));
  const quiet = quietApplications(
    applications.filter(({ id }) => !waiting.has(id)),
    profile.follow_up_days ?? 0,
    getNow(),
  );
  if (quiet.length === 0) return null;
  return <FollowUpNotice quiet={quiet} name={profile.full_name} className={className} />;
}
