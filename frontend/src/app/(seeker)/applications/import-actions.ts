"use server";

import { addedJobCall, applicantCall, encodeId } from "@/lib/applicant-call";

import type { ApplicationStage } from "../auto-apply/actions";
import type { ImportRow } from "./import-csv";

export type Imported = { added: boolean; error: string | null; stop: boolean };

export async function importApplication(row: ImportRow): Promise<Imported> {
  const { data, error, status } = await addedJobCall<{ job_id: string; stage: ApplicationStage }>({
    url: row.url,
    company: row.company,
    title: row.title,
    track_only: true,
    imported: true,
  });
  if (!data)
    return { added: false, error, stop: status === null || status === 401 || status === 429 };
  if (row.stage === "saved" || data.stage !== "saved")
    return { added: data.stage === "saved", error: null, stop: false };
  const moved = await applicantCall(`/applications/${encodeId(data.job_id)}/stage`, {
    method: "PUT",
    body: JSON.stringify({ stage: row.stage, applied_on: row.appliedOn }),
  });
  return { added: moved.error === null, error: moved.error, stop: moved.status === null };
}
