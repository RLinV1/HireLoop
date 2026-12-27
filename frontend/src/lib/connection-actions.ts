"use server";

import { apiFetch, extractErrorMessage } from "@/lib/auth";
import type { Claim } from "@/lib/claims";
import type { ConnectionKind, ConnectionsTarget, FoundPerson } from "@/lib/connections";
import { getApplicantSession } from "@/lib/session";

function targetBody(target: ConnectionsTarget) {
  return "jobId" in target ? { job_posting_id: target.jobId } : { company: target.company };
}

/**
 * A short first note to one possible connection (`POST /connections/note`,
 * docs/connections.md), written by the model set in Settings > AI Models.
 * The user edits and sends it themselves: HireLoop sends nothing.
 */
export async function draftConnectionNote(input: {
  kind: ConnectionKind;
  target: ConnectionsTarget;
  name?: string | null;
  school?: string | null;
}): Promise<{ note: string; claims: Claim[]; error: null } | { note: null; error: string }> {
  try {
    const { token } = await getApplicantSession();
    const res = await apiFetch(
      "/connections/note",
      {
        method: "POST",
        body: JSON.stringify({
          kind: input.kind,
          ...targetBody(input.target),
          name: input.name ?? null,
          school: input.school ?? null,
        }),
      },
      token,
    );
    if (!res.ok) return { note: null, error: await extractErrorMessage(res) };
    const body = (await res.json()) as { note: string; claims?: Claim[] };
    return { note: body.note, claims: body.claims ?? [], error: null };
  } catch {
    return { note: null, error: "Sign in as a job seeker to draft a note." };
  }
}

/**
 * People for one job, found by a model that searches the web live
 * (`POST /connections/search`, docs/connections.md). Only offered when the
 * API says the user can. The people found are kept for them; no one is
 * contacted.
 */
export async function searchConnectionPeople(
  target: ConnectionsTarget,
): Promise<{ people: FoundPerson[]; error: null } | { people: null; error: string }> {
  try {
    const { token } = await getApplicantSession();
    const res = await apiFetch(
      "/connections/search",
      { method: "POST", body: JSON.stringify(targetBody(target)) },
      token,
    );
    if (!res.ok) return { people: null, error: await extractErrorMessage(res) };
    const body = (await res.json()) as { people: FoundPerson[] };
    return { people: body.people, error: null };
  } catch {
    return { people: null, error: "Sign in as a job seeker to search the web." };
  }
}
