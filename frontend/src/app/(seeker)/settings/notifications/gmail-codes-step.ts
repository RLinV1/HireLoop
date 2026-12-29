import type { GmailStatus } from "@/lib/gmail-actions";

type Reading = Pick<GmailStatus, "oauth_available" | "read_codes" | "read_replies">;

export function showCodes(status: Reading): boolean {
  return status.oauth_available || status.read_codes;
}

export function codesStep(status: Reading, on: boolean): "patch" | "google" {
  return !on || status.read_replies ? "patch" : "google";
}

export function waitsForGoogle(
  status: Pick<GmailStatus, "oauth_available" | "read_available" | "method">,
): boolean {
  return status.oauth_available && !status.read_available && status.method !== "oauth";
}
