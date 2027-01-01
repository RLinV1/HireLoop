"use client";

import { useState, useTransition } from "react";

import Link from "@/components/intent-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { OPTION_ROW, Radio } from "@/components/ui/radio-row";
import { useToast } from "@/components/ui/toast";
import { adminHref } from "@/lib/admin-accounts";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { closeJobs, dismissReport, mergeJobs, restoreJob } from "@/lib/duplicate-actions";
import {
  DUPLICATES_SHOWN,
  firstToKeep,
  keptMessage,
  REPORT_REASONS,
  siteOf,
  type DuplicateJob,
  type DuplicatesPage,
  type DuplicatesShown,
  type MergeEntry,
  type ReportEntry,
} from "@/lib/duplicates";

import { LocalDate } from "../local-time";
import { LongText } from "./long-text";

const LABEL = { open: "To Review", deleted: "Deleted" } as const;
const LIST = "border-border-surface bg-panel divide-border-subtle rounded-card divide-y border";

function useAct() {
  const [busy, start] = useTransition();
  const toast = useToast();
  const act = (call: () => Promise<{ error: string | null }>, done: string) =>
    start(async () => {
      const { error } = await call().catch(() => ({ error: API_UNREACHABLE }));
      toast.show({ message: error ?? done });
    });
  return { busy, act };
}

export function Duplicates({
  reports,
  merges,
  counts,
  shown,
}: Omit<DuplicatesPage, "page_size"> & { shown: DuplicatesShown }) {
  const empty = shown === "open" ? reports.length === 0 : merges.length === 0;
  return (
    <>
      <nav aria-label="Job Reports" className="mb-3 flex flex-wrap gap-2">
        {DUPLICATES_SHOWN.map((option) => (
          <Link
            key={option}
            href={adminHref({ tab: "duplicates", dupes: option })}
            aria-current={option === shown ? "page" : undefined}
            className={buttonClasses({
              variant: option === shown ? "default" : "secondary",
              size: "sm",
            })}
          >
            {LABEL[option]} {counts[option]}
          </Link>
        ))}
      </nav>
      {shown === "deleted" && !empty && (
        <p className="text-note text-ink-meta mb-3">
          Restore puts the job back and gives people their own applications again. You can do it for
          90 days.
        </p>
      )}
      {empty ? (
        <p className="text-body text-ink-meta py-10 text-center">
          {shown === "open" ? "No reports to review." : "No duplicates were deleted."}
        </p>
      ) : (
        <ul className={LIST}>
          {shown === "open"
            ? reports.map((report) => <Report key={report.id} report={report} />)
            : merges.map((merge) => <Merge key={merge.id} merge={merge} />)}
        </ul>
      )}
    </>
  );
}

function Report({ report }: { report: ReportEntry }) {
  const { busy, act } = useAct();
  const [keep, setKeep] = useState(() => firstToKeep(report));
  const [asking, setAsking] = useState(false);
  const drop = report.jobs.filter((job) => !job.merged && job.id !== keep).map((job) => job.id);
  const duplicate = report.reason === "duplicate";
  const reason = REPORT_REASONS.find((option) => option.value === report.reason)?.label;

  return (
    <li className="px-4 py-3">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-label text-ink font-medium">{report.full_name}</span>
        <span className="text-note text-ink-meta break-all">{report.email}</span>
        <span className="text-note text-ink-meta">
          <LocalDate at={report.created_at} />
        </span>
        <Badge variant="tag" tone="inert">
          {reason}
        </Badge>
      </p>
      {report.note && <LongText text={report.note} className="text-body mt-1" />}
      <fieldset className="mt-3 flex flex-col gap-2">
        <legend className="text-label text-ink mb-2 font-medium">
          {duplicate ? "Select the Job to Keep" : "Reported Job"}
        </legend>
        {report.jobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2">
            {duplicate ? (
              <label className={`${OPTION_ROW} flex-1`}>
                <Radio
                  name={`keep-${report.id}`}
                  checked={job.id === keep}
                  disabled={job.merged || asking}
                  onChange={() => setKeep(job.id)}
                />
                <JobFacts job={job} pick={job.id === report.keep_id} />
              </label>
            ) : (
              <div className="min-w-0 flex-1">
                <JobFacts job={job} />
              </div>
            )}
            <OpenPosting job={job} />
          </div>
        ))}
      </fieldset>
      {asking && keep ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <p className="text-body text-ink mr-auto">
            Are you sure? Everyone&apos;s applications move to the job you keep, and the other{" "}
            {drop.length === 1 ? "copy leaves" : `${drop.length} copies leave`} HireLoop.
          </p>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setAsking(false)}>
            Cancel
          </Button>
          <Button
            key="sure"
            size="sm"
            disabled={busy}
            onClick={() => act(() => mergeJobs(keep, drop, report.id), keptMessage(drop.length))}
          >
            {busy ? "Keeping…" : "Yes, Keep This Job"}
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() =>
              act(
                () => dismissReport(report.id),
                duplicate ? "Report closed. The jobs stay." : "Report closed.",
              )
            }
          >
            {duplicate ? "Not Duplicates" : "Mark as Reviewed"}
          </Button>
          {!duplicate && report.jobs[0]?.open && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => act(() => closeJobs([report.jobs[0].id]), "Job closed for everyone.")}
            >
              Close Job
            </Button>
          )}
          {duplicate && (
            <Button
              key="keep"
              size="sm"
              disabled={busy || !keep || drop.length === 0}
              onClick={() => setAsking(true)}
            >
              Keep This Job
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Merge({ merge }: { merge: MergeEntry }) {
  const { busy, act } = useAct();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <JobFacts job={merge.dropped} label="Deleted" />
      </div>
      <div className="min-w-0 flex-1 basis-60">
        <JobFacts job={merge.kept} label="Kept" />
      </div>
      <p className="text-note text-ink-meta">
        <LocalDate at={merge.created_at} />
        {merge.admin_email && <span className="block break-all">{merge.admin_email}</span>}
      </p>
      <Button
        variant="secondary"
        size="sm"
        disabled={busy}
        onClick={() => act(() => restoreJob(merge.id), "Restored.")}
      >
        {busy ? "Restoring…" : "Restore"}
      </Button>
    </li>
  );
}

function JobFacts({
  job,
  label,
  pick = false,
}: {
  job: DuplicateJob;
  label?: "Kept" | "Deleted";
  pick?: boolean;
}) {
  const facts = [
    job.company,
    job.location,
    siteOf(job.apply_url),
    `${job.people} ${job.people === 1 ? "person tracks" : "people track"} it`,
  ];
  return (
    <span className="block min-w-0 break-words">
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="text-body text-ink">{job.title}</span>
        {label && (
          <Badge variant="tag" tone={label === "Kept" ? "positive" : "inert"}>
            {label}
          </Badge>
        )}
        {pick && (
          <Badge variant="tag" tone="inert">
            Reporter&apos;s Pick
          </Badge>
        )}
        {!label && job.merged && (
          <Badge variant="tag" tone="inert">
            Already Deleted
          </Badge>
        )}
        {!job.open && !job.merged && (
          <Badge variant="tag" tone="inert">
            Closed
          </Badge>
        )}
        {job.added_by_hand && (
          <Badge variant="tag" tone="inert">
            Added by Hand
          </Badge>
        )}
      </span>
      <span className="text-note text-ink-meta block">{facts.filter(Boolean).join(" · ")}</span>
    </span>
  );
}

function OpenPosting({ job }: { job: DuplicateJob }) {
  if (!/^https?:\/\//i.test(job.apply_url)) return null;
  return (
    <a
      href={job.apply_url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${job.title} on ${siteOf(job.apply_url)}`}
      className={buttonClasses({ variant: "secondary", size: "sm" })}
    >
      Open
    </a>
  );
}
