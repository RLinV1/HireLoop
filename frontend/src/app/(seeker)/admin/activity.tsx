import type { AdminAction } from "@/lib/admin-accounts";

import { LocalDateTime } from "../local-time";

const DID: Record<AdminAction["action"], string> = {
  made_admin: "Made admin",
  revoked_admin: "Revoked admin",
  deleted_account: "Deleted account",
  approved_request: "Approved waitlist request",
  declined_request: "Declined waitlist request",
};

export function Activity({ actions }: { actions: AdminAction[] }) {
  if (actions.length === 0)
    return (
      <p className="text-body text-ink-meta py-10 text-center">
        No admin has changed anything yet.
      </p>
    );
  return (
    <ul className="border-border-surface bg-panel divide-border-subtle rounded-card divide-y border">
      {actions.map((entry) => (
        <li key={entry.id} className="px-4 py-3">
          <p className="text-body text-ink break-words">
            <span className="font-medium">{DID[entry.action]}:</span> {entry.account_email}
          </p>
          <p className="text-note text-ink-meta break-words">
            By {entry.admin_email}, <LocalDateTime at={entry.created_at} />
          </p>
        </li>
      ))}
    </ul>
  );
}
