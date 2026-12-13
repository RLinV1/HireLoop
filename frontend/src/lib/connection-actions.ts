"use server";

import { apiFetch, extractErrorMessage } from "@/lib/auth";
import type { ConnectionKind } from "@/lib/connections";
import { getApplicantSession } from "@/lib/session";

/**
 * A short first note to one possible connection (`POST /connections/note`,
 * docs/connections.md), written by the model set in Settings > AI Models.
 * The user edits and sends it themselves: HireLoop sends nothing.
 */
export async function draftConnectionNote(input: {
  kind: ConnectionKind;
  jobId: string;
  name?: string | null;
  school?: string | null;
}): Promise<{ note: string; error: null } | { note: null; error: string }> {
  try {
    const { token } = await getApplicantSession();
    const res = await apiFetch(
      "/connections/note",
      {
        method: "POST",
        body: JSON.stringify({
          kind: input.kind,
          job_posting_id: input.jobId,
          name: input.name ?? null,
          school: input.school ?? null,
        }),
      },
      token,
    );
    if (!res.ok) return { note: null, error: await extractErrorMessage(res) };
    const body = (await res.json()) as { note: string };
    return { note: body.note, error: null };
  } catch {
    return { note: null, error: "Sign in as a job seeker to draft a note." };
  }
}
