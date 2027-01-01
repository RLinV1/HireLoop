"use client";

import { FlagIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";

import { IconButton } from "@/components/ui/icon-button";

import { ReportJob } from "./report-job";

export function ReportJobButton(job: { jobId: string; title: string; company: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        label={`Report ${job.title}`}
        tooltip="Report Job"
        variant="glyph"
        onClick={() => setOpen(true)}
      >
        <FlagIcon aria-hidden className="size-4" />
      </IconButton>
      <ReportJob {...job} open={open} onOpenChange={setOpen} />
    </>
  );
}
