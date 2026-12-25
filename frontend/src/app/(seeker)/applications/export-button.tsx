"use client";

import { DownloadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { saveBlob } from "@/lib/save-file";

import { STAGE_LABEL, STAGE_ORDER } from "../stage-colors";
import type { Application } from "../tracker";
import { useColumnLayout } from "./column-layout";
import { exportFileName, toCsv } from "./export-csv";
import { groupRows } from "./list";
import { sortApplications } from "./query";
import { useApplicationsQuery } from "./view-switcher";

export function ExportButton({ applications }: { applications: Application[] }) {
  const { view, sort, stages } = useApplicationsQuery();
  const { group } = useColumnLayout();
  const empty = applications.length === 0;

  function download() {
    const sorted = sortApplications(applications, sort);
    const columns = stages.length > 0 ? stages : STAGE_ORDER;
    let shown = sorted;
    if (view === "board") {
      shown = columns.flatMap((stage) => sorted.filter((app) => app.stage === stage));
    } else if (view === "list" && group !== "none") {
      const rows = sorted.map((original) => ({ original }));
      shown = groupRows(rows, group).flatMap((part) => part.rows.map((row) => row.original));
    }
    saveBlob(
      new Blob([toCsv(shown, STAGE_LABEL)], { type: "text/csv;charset=utf-8" }),
      exportFileName(new Date()),
    );
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      className="shrink-0"
      disabled={empty}
      onClick={download}
      aria-label={empty ? "Export CSV, no applications shown" : "Export CSV"}
    >
      <DownloadIcon />
      <span className="max-sm:sr-only">Export CSV</span>
    </Button>
  );
}
