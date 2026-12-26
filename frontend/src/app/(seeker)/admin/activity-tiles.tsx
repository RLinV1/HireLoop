import { StatTile } from "@/components/stat-tile";
import type { AdminActivity } from "@/lib/admin-accounts";

const TILES = [
  ["online", "Online Now", "Last 5 Minutes"],
  ["active_today", "Active Today", "Last 24 Hours"],
  ["new_users", "New Users", "Last 7 Days"],
  ["forms_filled", "Forms Filled", "Last 30 Days"],
  ["applications_sent", "Applications Sent", "Last 30 Days"],
  ["in_progress", "Jobs in Progress", "Right Now"],
] as const;

export function ActivityTiles({ activity }: { activity: AdminActivity | null }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {TILES.map(([key, label, note]) => (
        <StatTile key={key} compact label={label} value={activity?.[key] ?? null} note={note} />
      ))}
    </div>
  );
}
