import { EXTENSION_STEP_PATH } from "../app/onboarding/applicant/steps.ts";

/** Google's Gmail consent comes back here (settings/notifications/gmail-finish).
 *  A phone or desktop user's consent opens in the system browser, which may
 *  not be signed in, so the route sends it through Sign In and back with
 *  Google's code and state. The API still refuses a state started from
 *  another account. */
export const GMAIL_FINISH_PATH = "/settings/notifications/gmail-finish";
export const CALENDAR_FINISH_PATH = "/settings/integrations/calendar-finish";

/**
 * Where a sign-in started from another page goes back to: `/login?next=`, and
 * the Google and LinkedIn sign-ins started there, through their callbacks.
 * Only the connector's consent page (KAN-377), the desktop app's sign-in page
 * (KAN-723) and onboarding's extension step, reached today through
 * `/extension-setup`'s former "I Already Have One" button (KAN-495), so the parameter
 * can't make the sign-in page an open redirect. Null for anything else.
 */
export function signInNext(next: unknown): string | null {
  if (typeof next !== "string" || next.includes("//") || next.includes("\\")) return null;
  return next.startsWith("/connect/claude?") ||
    next.startsWith("/app-sign-in?") ||
    next.startsWith(GMAIL_FINISH_PATH + "?") ||
    next.startsWith(CALENDAR_FINISH_PATH + "?") ||
    next === EXTENSION_STEP_PATH
    ? next
    : null;
}

/**
 * The link between /login and /signup that keeps where the visitor is going
 * back to (KAN-934): the desktop app's Create a HireLoop Account opens /signup
 * with its sign-in page as `next`, and a visitor who switches to the other
 * card keeps it. Only a `next` that `signInNext` allows rides along.
 */
export function withNext(path: "/login" | "/signup", next: unknown): string {
  const back = signInNext(next);
  return back ? `${path}?next=${encodeURIComponent(back)}` : path;
}
