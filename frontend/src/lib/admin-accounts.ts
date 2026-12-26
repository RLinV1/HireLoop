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
export type AdminCounts = { users: number; admins: number; waiting: number };
export type AdminActivity = {
  online: number;
  active_today: number;
  new_users: number;
  forms_filled: number;
  applications_sent: number;
  in_progress: number;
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

export const ADMIN_TABS = ["users", "waitlist", "admins", "health"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];
export type AdminQuery = { tab: AdminTab; q: string; page: number; status: WaitlistStatus };

type Params = Record<string, string | string[] | undefined>;

export function readAdminQuery(params: Params): AdminQuery {
  const one = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const page = Number(one("page"));
  return {
    tab: ADMIN_TABS.find((tab) => tab === one("tab")) ?? "users",
    q: one("q").trim().slice(0, 100),
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
    status: WAITLIST_STATUSES.find((status) => status === one("status")) ?? "waiting",
  };
}

export function adminHref(query: Partial<AdminQuery>): string {
  const params = new URLSearchParams();
  if (query.tab && query.tab !== "users") params.set("tab", query.tab);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.status && query.status !== "waiting") params.set("status", query.status);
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
