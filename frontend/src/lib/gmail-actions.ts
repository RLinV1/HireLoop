"use server";

import { apiGet } from "@/lib/api";
import { applicantCall } from "@/lib/applicant-call";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { getApplicantSession } from "@/lib/session";

/** The student's Gmail connection, as the API reports it. The app password
 *  and the OAuth tokens never come back. */
export type GmailStatus = {
  connected: boolean;
  oauth_available: boolean;
  method: "smtp" | "oauth" | null;
  address: string | null;
  notify_submitted: boolean;
  notify_needs_input: boolean;
  notify_errors: boolean;
  last_sent_at: string | null;
  last_error: string | null;
  read_available: boolean;
  setup_needed?: boolean;
  read_replies: boolean;
  read_error: string | null;
  read_codes: boolean;
  can_send?: boolean;
  can_read: boolean;
  notices_from?: string | null;
};

export type GmailNotifyFlags = Partial<
  Pick<GmailStatus, "notify_submitted" | "notify_needs_input" | "notify_errors">
>;

type StatusResult = { status: GmailStatus | null; error: string | null };

const UNREACHABLE = "Could not reach the server.";

export async function getGmailStatus(): Promise<StatusResult> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(`/applicants/${id}/gmail`, token);
    if (!res.ok) return { status: null, error: await extractErrorMessage(res) };
    return { status: await res.json(), error: null };
  } catch {
    return { status: null, error: UNREACHABLE };
  }
}

/** Connects with an app password. The password goes in the request body to
 *  the API only: it is never logged, put in a URL or kept in the browser. */
export async function connectGmailWithPassword(
  address: string,
  appPassword: string,
): Promise<StatusResult> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiFetch(
      `/applicants/${id}/gmail/app-password`,
      { method: "PUT", body: JSON.stringify({ address, app_password: appPassword }) },
      token,
    );
    if (!res.ok) return { status: null, error: await extractErrorMessage(res) };
    return { status: await res.json(), error: null };
  } catch {
    return { status: null, error: UNREACHABLE };
  }
}

/** The Google sign-in address to send the browser to. */
export async function startGmailOAuth(
  read?: "replies" | "codes",
): Promise<{ url: string | null; error: string | null }> {
  try {
    const { id, token } = await getApplicantSession();
    const query = read ? `?${read === "codes" ? "codes" : "read"}=true` : "";
    const res = await apiGet(`/applicants/${id}/gmail/oauth/start${query}`, token);
    if (!res.ok) return { url: null, error: await extractErrorMessage(res) };
    const body: { url?: string } = await res.json();
    if (!body.url) return { url: null, error: "Something went wrong. Please try again." };
    return { url: body.url, error: null };
  } catch {
    return { url: null, error: UNREACHABLE };
  }
}

export async function updateGmailNotify(flags: GmailNotifyFlags): Promise<StatusResult> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiFetch(
      `/applicants/${id}/gmail`,
      { method: "PATCH", body: JSON.stringify(flags) },
      token,
    );
    if (!res.ok) return { status: null, error: await extractErrorMessage(res) };
    return { status: await res.json(), error: null };
  } catch {
    return { status: null, error: UNREACHABLE };
  }
}

export async function stopGmailReading(): Promise<StatusResult> {
  const { data, error } = await applicantCall<GmailStatus>("/gmail", {
    method: "PATCH",
    body: JSON.stringify({ read_replies: false }),
  });
  return { status: data, error };
}

export async function setGmailCodes(on: boolean): Promise<StatusResult> {
  const { data, error } = await applicantCall<GmailStatus>("/gmail", {
    method: "PATCH",
    body: JSON.stringify({ read_codes: on }),
  });
  return { status: data, error };
}

export async function checkGmail(): Promise<{ found: number; error: string | null }> {
  const { data, error } = await applicantCall<{ found: number; error: string | null }>(
    "/gmail/check",
    { method: "POST" },
  );
  return { found: data?.found ?? 0, error: error ?? data?.error ?? null };
}

export async function sendGmailTest(): Promise<{ sent: boolean; error: string | null }> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiFetch(`/applicants/${id}/gmail/test`, { method: "POST" }, token);
    if (!res.ok) return { sent: false, error: await extractErrorMessage(res) };
    const body: { sent: boolean; error: string | null } = await res.json();
    return { sent: body.sent, error: body.error ?? null };
  } catch {
    return { sent: false, error: UNREACHABLE };
  }
}

export async function disconnectGmail(): Promise<{ error: string | null }> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiFetch(`/applicants/${id}/gmail`, { method: "DELETE" }, token);
    if (!res.ok) return { error: await extractErrorMessage(res) };
    return { error: null };
  } catch {
    return { error: UNREACHABLE };
  }
}
