import type { GmailStatus } from "@/lib/gmail-actions";

type Reading = Pick<GmailStatus, "read_available" | "read_codes" | "read_replies">;

export function showCodes(status: Reading): boolean {
  return status.read_available || status.read_codes;
}

export function codesStep(status: Reading, on: boolean): "patch" | "google" {
  return !on || status.read_replies ? "patch" : "google";
}
