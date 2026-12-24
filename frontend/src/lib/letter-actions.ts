"use server";

import { getApplications } from "@/app/(seeker)/auto-apply/applications";
import { apiDelete, apiGet, apiUpload } from "@/lib/api";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import {
  dispositionName,
  safeFileName,
  type DownloadFormat,
  type GenerateInput,
  type Letter,
} from "@/lib/letters";
import { getApplicantSession } from "@/lib/session";

/**
 * The cover letter library's calls (`/applicants/{id}/letters`,
 * `docs/cover_letters.md`). Every one answers `{ ..., error }` and never
 * stand-in data: a failed call says so. The letter's id is encoded in the
 * path so a crafted one cannot walk onto another route.
 */

const UNREACHABLE = "Could not reach the server.";

type Result<T> = { data: T; error: null } | { data: null; error: string };

function letterPath(applicantId: string, letterId?: string) {
  const base = `/applicants/${applicantId}/letters`;
  return letterId ? `${base}/${encodeURIComponent(letterId)}` : base;
}

async function call<T>(
  run: (applicantId: string, token: string) => Promise<Response>,
  fallback?: string,
): Promise<Result<T>> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await run(id, token);
    if (!res.ok) return { data: null, error: await extractErrorMessage(res) };
    if (res.status === 204) return { data: null as T, error: null };
    return { data: (await res.json()) as T, error: null };
  } catch {
    return { data: null, error: fallback ?? UNREACHABLE };
  }
}

export async function listLetters(): Promise<Result<Letter[]>> {
  return call<Letter[]>((id, token) => apiGet(letterPath(id), token));
}

export async function getLetter(letterId: string): Promise<Result<Letter>> {
  return call<Letter>((id, token) => apiGet(letterPath(id, letterId), token));
}

/** An uploaded .pdf, .docx or .txt (field `file`, optional `name`). The API
 *  refuses a repeat (409) and a 21st file. */
export async function uploadLetter(formData: FormData): Promise<Result<Letter>> {
  return call<Letter>((id, token) => apiUpload(letterPath(id) + "/upload", formData, token));
}

/** A letter the user typed or pasted. */
export async function createLetter(input: {
  name: string;
  text: string;
  job_id?: string;
  company?: string;
  title?: string;
}): Promise<Result<Letter>> {
  const body = {
    name: input.name,
    text: input.text,
    ...(input.job_id ? { job_id: input.job_id } : {}),
    ...(input.company ? { company: input.company } : {}),
    ...(input.title ? { title: input.title } : {}),
  };
  return call<Letter>((id, token) =>
    apiFetch(letterPath(id), { method: "POST", body: JSON.stringify(body) }, token),
  );
}

/** Writes a letter now (local model) or asks the user's Claude (a pending
 *  letter). Names its fields, never spreads what it is handed. */
export async function generateLetter(input: GenerateInput): Promise<Result<Letter>> {
  const body: GenerateInput = {
    ...(input.job_id ? { job_id: input.job_id } : {}),
    ...(input.company ? { company: input.company } : {}),
    ...(input.title ? { title: input.title } : {}),
    ...(input.posting ? { posting: input.posting } : {}),
    ...(input.base_letter_id ? { base_letter_id: input.base_letter_id } : {}),
    ...(input.writer ? { writer: input.writer } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    ...(input.max_words ? { max_words: input.max_words } : {}),
  };
  // A local model can take a while. A POST has no read limit (lib/api-timeout.ts).
  return call<Letter>((id, token) =>
    apiFetch(letterPath(id) + "/generate", { method: "POST", body: JSON.stringify(body) }, token),
  );
}

export async function updateLetter(
  letterId: string,
  patch: { name?: string; text?: string; is_default?: boolean },
): Promise<Result<Letter>> {
  const body = {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.text !== undefined ? { text: patch.text } : {}),
    ...(patch.is_default !== undefined ? { is_default: patch.is_default } : {}),
  };
  return call<Letter>((id, token) =>
    apiFetch(letterPath(id, letterId), { method: "PATCH", body: JSON.stringify(body) }, token),
  );
}

export async function deleteLetter(letterId: string): Promise<{ error: string | null }> {
  const { error } = await call<null>((id, token) => apiDelete(letterPath(id, letterId), token));
  return { error };
}

/** The file for a download, in base64 for `saveFile`. */
export async function downloadLetter(
  letterId: string,
  format: DownloadFormat,
  fallbackName: string,
): Promise<Result<{ data: string; contentType: string; fileName: string }>> {
  if (!["pdf", "docx", "txt", "original"].includes(format)) {
    return { data: null, error: "Pick a file type." };
  }
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(`${letterPath(id, letterId)}/download?format=${format}`, token);
    if (!res.ok) return { data: null, error: await extractErrorMessage(res) };
    const bytes = Buffer.from(await res.arrayBuffer());
    const ext = format === "original" ? "" : `.${format}`;
    return {
      data: {
        data: bytes.toString("base64"),
        contentType: res.headers.get("content-type") ?? "application/octet-stream",
        fileName:
          dispositionName(res.headers.get("content-disposition")) ??
          `${safeFileName(fallbackName)}${ext}`,
      },
      error: null,
    };
  } catch {
    return { data: null, error: UNREACHABLE };
  }
}

export type LetterJob = { id: string; title: string; company: string; open: boolean };

/** The jobs the user saved, queued for auto apply, started or applied to, for "Write for a Job": open
 *  postings first, then closed ones. A closed posting stays a pick, since
 *  its text is still stored and the API writes from a tracked posting
 *  (services/postings.py `reachable`). Dropping closed ones left the list
 *  empty with no hint when every saved posting had closed. */
export async function listLetterJobs(): Promise<Result<LetterJob[]>> {
  const { applications, error } = await getApplications([
    "saved",
    "queued",
    "needs_you",
    "in_progress",
    "applied",
    "interviewing",
    "offer",
    "rejected",
  ]);
  if (!applications) return { data: null, error };
  return {
    data: applications
      .map((a) => ({
        id: a.job.id,
        title: a.job.title,
        company: a.job.company,
        open: a.open,
      }))
      .sort((a, b) => Number(b.open) - Number(a.open)),
    error: null,
  };
}
