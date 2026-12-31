"use client";

import { useEffect, useState } from "react";

import { Checkbox } from "@/components/shadcn/checkbox";
import { OPTION_ROW } from "@/components/ui/radio-row";
import { SearchField } from "@/components/ui/search-field";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { DUPLICATES_MAX, siteOf, type DuplicateOption } from "@/lib/duplicates";

import { formatPosted } from "./format";

type Found = { q: string; jobs: DuplicateOption[]; error: string | null };

export function DuplicateSearch({
  jobId,
  picked,
  onPicked,
}: {
  jobId: string;
  picked: DuplicateOption[];
  onPicked: (jobs: DuplicateOption[]) => void;
}) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const q = text.trim();

  useEffect(() => {
    const stop = new AbortController();
    const wait = setTimeout(
      async () => {
        try {
          const response = await fetch(
            `/api/duplicate-options?${new URLSearchParams({ job: jobId, q })}`,
            { signal: stop.signal },
          );
          const answer = await response.json();
          setFound({ q, jobs: answer.jobs ?? [], error: answer.error ?? null });
        } catch {
          if (!stop.signal.aborted) setFound({ q, jobs: [], error: API_UNREACHABLE });
        }
      },
      q ? 200 : 0,
    );
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [jobId, q]);

  const searching = found?.q !== q;
  const isPicked = (job: DuplicateOption) => picked.some((other) => other.id === job.id);
  const rows = [...picked, ...(found?.jobs ?? []).filter((job) => !isPicked(job))];

  function heading() {
    if (searching) return "Searching…";
    if (found?.error) return "";
    if (rows.length === 0) return q ? "No jobs match. Try fewer words." : "No likely copies found.";
    return q ? "Best matches first" : "Likely copies";
  }

  return (
    <div className="flex flex-col gap-2">
      <SearchField
        id="duplicate-search"
        label="Find the Other Job"
        placeholder="Title, company, place or a pasted link"
        maxLength={200}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <p role="status" className="text-note text-ink-meta empty:hidden">
        {heading()}
      </p>
      <p role="alert" className="text-body text-danger empty:hidden">
        {searching ? null : found?.error}
      </p>
      <div
        role="group"
        aria-label="Jobs"
        aria-busy={searching}
        className="flex max-h-72 flex-col gap-2 overflow-y-auto empty:hidden"
      >
        {rows.map((job) => {
          const on = isPicked(job);
          return (
            <label key={job.id} className={OPTION_ROW}>
              <Checkbox
                checked={on}
                disabled={!on && picked.length >= DUPLICATES_MAX}
                onCheckedChange={(checked) =>
                  onPicked(
                    checked === true
                      ? [...picked, job]
                      : picked.filter((other) => other.id !== job.id),
                  )
                }
              />
              <span className="min-w-0 break-words">
                {job.title}
                <span className="text-note text-ink-meta block">
                  {[
                    job.company,
                    job.location,
                    siteOf(job.apply_url),
                    job.posted_at && formatPosted(job.posted_at),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
