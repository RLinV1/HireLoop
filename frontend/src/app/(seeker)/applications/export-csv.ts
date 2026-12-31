import type { StageKey } from "../stage-colors";
import { localDay, type Application } from "../tracker.ts";

const COLUMNS = [
  "Company",
  "Title",
  "Location",
  "Stage",
  "Saved",
  "Applied",
  "Link",
  "Resume Sent",
  "Notes",
];

function cell(value: string) {
  const safe = /^\s*[=+\-@＝＋－＠]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(apps: Application[], stageLabel: Record<StageKey, string>) {
  const rows = apps.map((app) => [
    app.company,
    app.role,
    app.places?.join("; ") || app.location || "",
    stageLabel[app.stage],
    localDay(app.savedOn),
    app.appliedOn ? localDay(app.appliedOn) : "",
    app.postingHref ?? "",
    app.sentResume?.name ?? app.resume ?? "",
    app.notes ?? "",
  ]);
  return "\uFEFF" + [COLUMNS, ...rows].map((row) => `${row.map(cell).join(",")}\r\n`).join("");
}

export function exportFileName(now: Date) {
  return `hireloop-applications-${localDay(now.toISOString())}.csv`;
}
