"use client";

import { CheckIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useId, useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { FIELD_CONTROL, FIELD_LABEL } from "@/components/ui/text-field";
import {
  orderedSuggestions,
  resumeFields,
  resumeKey,
  scoreBand,
  type AtsScore,
  type AtsScoreRequest,
  type ScorableResume,
} from "@/lib/ats-score";
import { listScorableResumes, scoreResume } from "@/lib/ats-score-actions";
import { cn } from "@/lib/cn";

/**
 * The ATS score (docs/ats_score.md): how a hiring system's resume screen
 * reads one resume for one job, 0-100, with each check, the posting's
 * keywords and what to fix. The number comes from rules on the user's own
 * server; Get AI Suggestions asks the configured model (Ollama by default)
 * for more, and never changes the rules' checks.
 *
 * Three ways in: the job page names the posting and picks the resume (the
 * default first); a resume page names the resume and either a tailored
 * resume's own posting or a posting the user pastes.
 */
export function AtsScorePanel({
  jobPostingId,
  resume,
  className,
}: {
  /** The posting to score against. Without one the panel asks for a pasted
   *  title and description. */
  jobPostingId?: string | null;
  /** The resume to score. Without one the panel offers a picker. */
  resume?: { kind: "built" | "uploaded"; id: string };
  className?: string;
}) {
  const id = useId();
  const [resumes, setResumes] = useState<ScorableResume[] | null>(null);
  const [picked, setPicked] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<AtsScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [refining, startRefine] = useTransition();

  useEffect(() => {
    if (resume) return;
    let live = true;
    listScorableResumes().then(({ data }) => {
      if (live) setResumes(data ?? []);
    });
    return () => {
      live = false;
    };
  }, [resume]);

  const pasted = !jobPostingId;
  const ready = !pasted || title.trim().length > 0;

  function request(refine: boolean): AtsScoreRequest {
    return {
      ...(resume ? resumeFields(resumeKey(resume)) : resumeFields(picked)),
      ...(pasted ? { title, description } : { job_posting_id: jobPostingId }),
      refine,
    };
  }

  function run(refine: boolean) {
    setError(null);
    const go = async () => {
      const { data, error: failed } = await scoreResume(request(refine));
      if (failed || !data) return setError(failed ?? "The score didn't load. Try again.");
      setResult(data);
    };
    if (refine) startRefine(go);
    else start(go);
  }

  return (
    <section aria-labelledby={`${id}-title`} className={cn("flex flex-col gap-4", className)}>
      <div>
        <SectionHeading id={`${id}-title`}>ATS Score</SectionHeading>
        <p className="text-body text-ink-muted mt-1">
          How a hiring system&apos;s resume screen reads your resume for this job. Scored on your
          own server; nothing leaves it.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {!resume && (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-resume`} className={FIELD_LABEL}>
              Resume
            </label>
            <select
              id={`${id}-resume`}
              className={cn(FIELD_CONTROL, "h-9 px-3")}
              value={picked}
              onChange={(event) => setPicked(event.target.value)}
            >
              <option value="">Your Primary Resume</option>
              {(resumes ?? []).map((r) => (
                <option key={resumeKey(r)} value={resumeKey(r)}>
                  {r.name}
                  {r.kind === "uploaded" ? " (Uploaded)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        {pasted && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-job-title`} className={FIELD_LABEL}>
                Job Title
              </label>
              <input
                id={`${id}-job-title`}
                className={cn(FIELD_CONTROL, "h-9 px-3")}
                value={title}
                maxLength={300}
                placeholder="Data Analyst"
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-job-text`} className={FIELD_LABEL}>
                Job Description
              </label>
              <textarea
                id={`${id}-job-text`}
                className={cn(FIELD_CONTROL, "min-h-32 px-3 py-2")}
                value={description}
                placeholder="Paste the job posting here"
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </>
        )}
        <div className="flex flex-wrap gap-3">
          <Button size="sm" disabled={!ready || pending || refining} onClick={() => run(false)}>
            {pending ? "Checking…" : result ? "Check Again" : "Check ATS Score"}
          </Button>
          {result && (
            <Button
              size="sm"
              variant="secondary"
              disabled={pending || refining}
              onClick={() => run(true)}
            >
              {refining ? "Asking the AI…" : "Get AI Suggestions"}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
      </div>

      {result && <AtsResult result={result} />}
    </section>
  );
}

function AtsResult({ result }: { result: AtsScore }) {
  const band = scoreBand(result.score);
  const found = result.keywords.filter((k) => k.found).length;
  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      <div className="flex items-center gap-4">
        <p className="text-ink text-4xl font-semibold tabular-nums">
          {result.score}
          <span className="text-ink-meta text-base font-normal">/100</span>
        </p>
        <div className="flex flex-col gap-1">
          <Badge tone={band.tone}>{band.label}</Badge>
          <p className="text-note text-ink-meta">
            {result.resume_name} for {result.job_title}
          </p>
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {result.checks.map((check) => (
          <li key={check.id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body text-ink font-medium">{check.label}</span>
              <span className="text-note text-ink-meta tabular-nums">
                {Math.round(check.points)} of {check.max}
              </span>
            </div>
            <div className="bg-inert-tint h-1.5 overflow-hidden rounded-full">
              <div
                className={cn(
                  "h-full rounded-full",
                  check.points >= check.max * 0.8
                    ? "bg-positive"
                    : check.points >= check.max * 0.5
                      ? "bg-warning"
                      : "bg-danger",
                )}
                style={{ width: `${Math.max(2, (100 * check.points) / check.max)}%` }}
              />
            </div>
            <span className="text-note text-ink-muted">{check.detail}</span>
          </li>
        ))}
      </ul>

      {result.keywords.length > 0 && (
        <div>
          <h3 className="text-body text-ink font-medium">
            Keywords ({found} of {result.keywords.length})
          </h3>
          <p className="text-note text-ink-meta">
            {result.keywords_from === "model"
              ? "Read from the posting by your AI model."
              : "Skills found in the posting by HireLoop's skills list."}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {result.keywords.map((k) => (
              <li key={k.keyword}>
                <Badge variant="tag" tone={k.found ? "positive" : "danger"}>
                  {k.found ? (
                    <CheckIcon aria-label="Found" className="mr-1 size-3" />
                  ) : (
                    <XIcon aria-label="Missing" className="mr-1 size-3" />
                  )}
                  {k.keyword}
                  {k.kind === "preferred" ? " (Preferred)" : ""}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.suggestions.length > 0 && (
        <div>
          <h3 className="text-body text-ink font-medium">What to Fix</h3>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
            {orderedSuggestions(result.suggestions).map((s, index) => (
              <li key={index} className="text-body text-ink">
                {s.text}
                {s.by === "model" && <span className="text-note text-ink-meta"> (AI)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.refine_note && <p className="text-note text-ink-muted">{result.refine_note}</p>}
    </div>
  );
}
