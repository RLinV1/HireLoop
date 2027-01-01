const FAILED = "Gmail sign-in failed. Try Connect again.";

const SENTENCES: Record<string, string> = {
  other_account: "This Google sign-in was started from another account. Try Connect again.",
  cancelled: "Google sign-in was cancelled.",
  expired: "The Google sign-in link expired. Try Connect again.",
  bad_link: "The Google sign-in link is not valid. Try Connect again.",
  no_lasting_sign_in:
    "Google sent no lasting sign-in. Remove HireLoop at myaccount.google.com/permissions and connect again.",
  allow_send: "Allow HireLoop to send email when Google asks, then try again.",
  allow_read: "Allow HireLoop to read email when Google asks, then try again.",
  allow_calendar: "Allow HireLoop to make its own calendar when Google asks, then try again.",
  no_address: "Google did not confirm the account's email address.",
};

export function gmailErrorCode(message: string): string {
  return Object.keys(SENTENCES).find((code) => SENTENCES[code] === message) ?? "failed";
}

export function gmailErrorSentence(code: string | null, failed = FAILED): string {
  return code && Object.hasOwn(SENTENCES, code) ? SENTENCES[code] : failed;
}

export const GMAIL_ERROR_SENTENCES: readonly string[] = Object.values(SENTENCES);
