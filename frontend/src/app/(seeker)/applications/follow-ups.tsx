import { getProfile } from "@/lib/profile-actions";

import type { Application } from "../tracker";
import { getNow } from "./data";
import { quietApplications } from "./follow-up";
import { FollowUpNotice } from "./follow-up-notice";

export async function FollowUps({
  applications,
  className,
}: {
  applications: Application[] | null;
  className?: string;
}) {
  const { profile } = await getProfile();
  if (!profile || !applications) return null;
  const quiet = quietApplications(applications, profile.follow_up_days ?? 0, getNow());
  if (quiet.length === 0) return null;
  return <FollowUpNotice quiet={quiet} name={profile.full_name} className={className} />;
}
