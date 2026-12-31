import type { GmailStatus } from "@/lib/gmail-actions";

type Reading = Pick<GmailStatus, "oauth_available" | "read_codes" | "can_read">;

export function showCodes(status: Reading): boolean {
  return status.oauth_available || status.read_codes;
}

export function needsConnect(status: Reading): boolean {
  return status.oauth_available && !status.can_read;
}

export function asksForCodes(turnOn: string | null, status: Reading): boolean {
  return turnOn === "codes" && !status.read_codes && needsConnect(status);
}

export function waitsForGoogle(
  status: Pick<GmailStatus, "oauth_available" | "read_available" | "method">,
): boolean {
  return status.oauth_available && !status.read_available && status.method !== "oauth";
}
