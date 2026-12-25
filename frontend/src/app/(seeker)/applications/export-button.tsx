"use client";

import { DownloadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { saveBlob } from "@/lib/save-file";

import { STAGE_LABEL } from "../stage-colors";
import type { Application } from "../tracker";
import { useColumnLayout } from "./column-layout";
import { exportFileName, toCsv } from "./export-csv";
import { groupRows } from "./list";
import { sortApplications } from "./query";
import { useApplicationsQuery } from "./view-switcher";

export function ExportButton({ applications }: { applications: Application[] }) {
  const { view, sort } = useApplicationsQuery();
  const { group } = useColumnLayout();
  const empty = applications.length === 0;

  function download() {
    const sorted = sortApplications(applications, sort);
    const by = view === "board" ? "status" : view === "list" ? group : "none";
    const shown =
      by === "none"
        ? sorted
        : groupRows(
            sorted.map((original) => ({ original })),
            by,
          ).flatMap(({ rows }) => rows.map(({ original }) => original));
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
