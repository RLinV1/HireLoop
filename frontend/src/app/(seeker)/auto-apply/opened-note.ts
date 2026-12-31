import type { OpenApplicationResult } from "@/lib/autofill-extension";

/**
 * What the extension's runner did with run/open, as one sentence for the
 * seeker: Up Next's Auto Apply toast (./up-next.tsx), and a job card's
 * error line (./auto-apply-button.tsx shows only the failures).
 */
export function openedNote(result: OpenApplicationResult): string {
  if (result.opened) return "Your queued jobs are filling in background tabs, five at a time.";
  switch (result.reason) {
    case "not_installed":
      return "Install the HireLoop extension to open the applications.";
    case "queue_empty":
      return "Nothing is queued to open.";
    case "signed_out":
      return "The extension can't see your sign-in. Refresh this page, then try again.";
    case "not_allowed":
      return "Auto Apply is off. Turn it on in Settings to start your queue.";
    case "error":
      return `The extension couldn't open the application: ${result.error}`;
  }
}
