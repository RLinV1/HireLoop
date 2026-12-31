import { DUPLICATES_SHOWN, type DuplicatesShown } from "./duplicates.ts";

export type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  role: "owner" | "admin" | "user";
  joined_at: string;
  last_sign_in_at: string | null;
  signs_in_with: string[];
  onboarding_completed: boolean;
  saved: number;
  in_progress: number;
  applied: number;
  resumes: number;
};
export type AdminUsers = { users: AdminUser[]; total: number; page_size: number };
export type AdminCounts = {
  users: number;
  admins: number;
  waiting: number;
  feedback: number;
  duplicates: number;
};

export const WAITLIST_STATUSES = ["waiting", "approved", "declined", "unconfirmed"] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];
export type WaitlistEntry = {
  id: string;
  email: string;
  reason: string;
  status: WaitlistStatus;
  created_at: string;
  emailed_at: string | null;
};
export type WaitlistPage = {
  entries: WaitlistEntry[];
  counts: Record<WaitlistStatus, number>;
  page_size: number;
};

type FillTotals = {
  applications_filled: number;
  pages_with_failures: number;
  fields_filled: number;
  fields_failed: number;
  fields_need_you: number;
};
export type AdminDay = FillTotals & {
  day: string;
  active_users: number;
  new_users: number;
  applications_sent: number;
};
export type AdminSystem = FillTotals & { job_system: string };
export type AdminStats = {
  online: number;
  in_progress: number;
  days: AdminDay[];
  systems: AdminSystem[];
};
export type StatsRange = 7 | 30;

export const FEEDBACK_KINDS = ["problem", "idea", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_SHOWN = ["new", "done"] as const;
export type FeedbackShown = (typeof FEEDBACK_SHOWN)[number];
export type FeedbackEntry = {
  id: string;
  kind: FeedbackKind;
  message: string;
  full_name: string;
  email: string;
  created_at: string;
  done: boolean;
};
export type FeedbackPage = {
  entries: FeedbackEntry[];
  counts: Record<FeedbackShown, number>;
  page_size: number;
};

export const FEEDBACK_MAX = 2000;

export function feedbackSent(kind: string, message: string): string | null {
  if (!FEEDBACK_KINDS.some((known) => known === kind)) return "Pick what your feedback is about.";
  const length = message.trim().length;
  if (!length) return "Write your feedback first.";
  return length > FEEDBACK_MAX ? "Keep it under 2,000 characters." : null;
}

export function overDays(values: number[], as: "total" | "average"): number {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (as === "total" || !values.length) return total;
  return Math.round((total / values.length) * 10) / 10;
}

export function dayName(day: string): string {
  return new Date(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export type AdminAction = {
  id: string;
  admin_email: string;
  action:
    "made_admin" | "revoked_admin" | "deleted_account" | "approved_request" | "declined_request";
  account_email: string;
  created_at: string;
};
export type AdminActions = { actions: AdminAction[]; total: number; page_size: number };

export const ADMIN_TABS = [
  "users",
  "waitlist",
  "stats",
  "feedback",
  "duplicates",
  "admins",
  "activity",
  "health",
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];
export type AdminQuery = {
  tab: AdminTab;
  q: string;
  page: number;
  status: WaitlistStatus;
  show: FeedbackShown;
  dupes: DuplicatesShown;
};

type Params = Record<string, string | string[] | undefined>;

export function readAdminQuery(params: Params): AdminQuery {
  const one = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const page = Number(one("page"));
  return {
    tab: ADMIN_TABS.find((tab) => tab === one("tab")) ?? "users",
    q: one("q").trim().slice(0, 100),
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
    status: WAITLIST_STATUSES.find((status) => status === one("status")) ?? "waiting",
    show: FEEDBACK_SHOWN.find((show) => show === one("show")) ?? "new",
    dupes: DUPLICATES_SHOWN.find((shown) => shown === one("dupes")) ?? "open",
  };
}

export function adminHref(query: Partial<AdminQuery>): string {
  const params = new URLSearchParams();
  if (query.tab && query.tab !== "users") params.set("tab", query.tab);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.status && query.status !== "waiting") params.set("status", query.status);
  if (query.show && query.show !== "new") params.set("show", query.show);
  if (query.dupes && query.dupes !== "open") params.set("dupes", query.dupes);
  const text = params.toString();
  return text ? `/admin?${text}` : "/admin";
}

export type AdminRights = { admin: boolean; remove: boolean; note: string | null };

export function rightsOver(
  target: Pick<AdminUser, "id" | "role">,
  me: { id: string; is_owner: boolean },
): AdminRights {
  if (target.role === "owner")
    return { admin: false, remove: false, note: "No one can revoke or delete the main admin." };
  if (target.id === me.id)
    return { admin: false, remove: false, note: "Delete your own account in Settings." };
  if (target.role === "admin" && !me.is_owner)
    return { admin: false, remove: false, note: "Only the main admin can change another admin." };
  return { admin: me.is_owner, remove: true, note: null };
}

const PROVIDERS: Record<string, string> = {
  email: "email",
  google: "Google",
  linkedin_oidc: "LinkedIn",
  github: "GitHub",
};

export function signInNames(providers: string[]): string {
  return providers.map((name) => PROVIDERS[name] ?? name).join(" and ") || "unknown";
}
