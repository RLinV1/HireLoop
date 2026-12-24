"use server";

import { apiDelete, apiGet, apiUpload } from "@/lib/api";
import { OFFLINE } from "@/lib/applicant-call";
import { extractErrorMessage } from "@/lib/auth";
import type { MyConnections } from "@/lib/known-people";
import { getApplicantSession } from "@/lib/session";

type Answer = { mine: MyConnections | null; error: string | null };

async function answer(send: (token: string) => Promise<Response>): Promise<Answer> {
  try {
    const { token } = await getApplicantSession();
    const res = await send(token);
    if (!res.ok) return { mine: null, error: await extractErrorMessage(res) };
    return { mine: res.status === 204 ? null : await res.json(), error: null };
  } catch {
    return { mine: null, error: OFFLINE };
  }
}

export async function getMyConnections(): Promise<Answer> {
  return answer((token) => apiGet("/connections/mine", token));
}

export async function uploadMyConnections(formData: FormData): Promise<Answer> {
  return answer((token) => apiUpload("/connections/mine", formData, token, "PUT"));
}

export async function removeMyConnections(): Promise<{ error: string | null }> {
  const { error } = await answer((token) => apiDelete("/connections/mine", token));
  return { error };
}
