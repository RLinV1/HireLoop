"use client";

import { CopyIcon, ExportIcon, EyeSlashIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { EllipsisIcon } from "@/components/icons";
import { IconButton } from "@/components/ui/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { useToast } from "@/components/ui/toast";

import { STAGE_ICON } from "../stage-colors";
import { ApplyDialog } from "./apply-button";
import { ReportDuplicate } from "./report-duplicate";
import { useHideCompany } from "./use-hide-company";

/**
 * A job's "⋯" (2026-11-09, after Simplify's): the actions a student needs
 * now and then, kept out of the action row.
 *
 *   I Already Applied  "Did You Apply?" (./apply-button.tsx), for a job the
 *                      student applied to elsewhere: it marks the job applied
 *                      with the resume they sent. Only for a signed-in
 *                      applicant who has not marked it already. Up Next's ⋯
 *                      (../auto-apply/row-menu.tsx) has the same row, by the
 *                      same name and glyph, opening the same dialog (KAN-818).
 *   Hide This Company  its jobs leave every list and match, with Undo (#364,
 *                      ./use-hide-company.ts). Settings > Job Preferences
 *                      shows it again. Only for a signed-in applicant.
 *   Share              the device's share sheet where there is one, else the
 *                      job's link copied, with a toast.
 *
 * Its rows are the menu's own, as Up Next's ⋯ and a resume row's ⋯ draw
 * theirs: no padding or type of their own, ink glyphs, 192px wide. Until
 * KAN-818 this one drew larger rows with grey glyphs.
 *
 *   Report as Duplicate  names the other copies of this job
 *                      (./report-duplicate.tsx); an admin picks which one
 *                      stays (../admin/duplicates.tsx). Only for a signed-in
 *                      applicant.
 *
 * The trigger is a bare glyph (IconButton's `glyph` look, with its "More
 * actions" tooltip): it sits on a white card or header, and a circle with
 * an edge is only for the grey ground. Its hover disc stays while the menu
 * is open.
 */
export function JobMoreMenu({
  jobId,
  title,
  company,
  canMarkApplied = false,
  applied = false,
  onApplied,
}: {
  jobId: string;
  title: string;
  company: string;
  canMarkApplied?: boolean;
  applied?: boolean;
  onApplied?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { hide } = useHideCompany();
  const [asking, setAsking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const askable = canMarkApplied && !applied;
  const Applied = STAGE_ICON.applied;

  function marked() {
    setAsking(false);
    if (onApplied) return onApplied();
    router.refresh();
  }

  async function share() {
    const url = `${window.location.origin}/jobs/${encodeURIComponent(jobId)}`;
    const text = `${title} at ${company}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: text, url });
        return;
      } catch (error) {
        // Closing the sheet is the student's choice, not a failure.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show({ message: "Link copied." });
    } catch {
      toast.show({ message: "Couldn't copy the link." });
    }
  }

  return (
    <>
      <DropdownMenu>
        {/* An IconButton with no tooltip: "⋯" reads as more on sight
            (components/ui/tip.tsx, 2026-11-12). z-2: over a card's click
            layer (components/job-posting-card.tsx). */}
        <DropdownMenuTrigger
          render={
            <IconButton
              variant="glyph"
              label={`More for ${title}`}
              tooltip={false}
              className="z-2 shrink-0"
            >
              <EllipsisIcon className="size-4" />
            </IconButton>
          }
        />
        <DropdownMenuContent align="end" className="w-48">
          {askable && (
            <DropdownMenuItem onClick={() => setAsking(true)}>
              <Applied className="text-ink size-4" />I Already Applied
            </DropdownMenuItem>
          )}
          {canMarkApplied && (
            <DropdownMenuItem onClick={() => hide(company)}>
              <EyeSlashIcon aria-hidden className="text-ink size-4" />
              Hide This Company
            </DropdownMenuItem>
          )}
          {canMarkApplied && (
            <DropdownMenuItem onClick={() => setReporting(true)}>
              <CopyIcon aria-hidden className="text-ink size-4" />
              Report as Duplicate
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => void share()}>
            <ExportIcon aria-hidden className="text-ink size-4" />
            Share
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {canMarkApplied && (
        <ReportDuplicate
          jobId={jobId}
          title={title}
          company={company}
          open={reporting}
          onOpenChange={setReporting}
        />
      )}
      {askable && (
        <ApplyDialog
          jobId={jobId}
          title={title}
          open={asking}
          onOpenChange={setAsking}
          onApplied={marked}
        />
      )}
    </>
  );
}
