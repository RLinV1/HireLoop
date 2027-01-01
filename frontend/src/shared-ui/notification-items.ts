import type { NotificationItem } from "./notifications-menu.tsx";

/**
 * The bell's rows from the API's answer (GET /applicants/{id}/notifications),
 * one copy for the website (lib/notification-actions.ts, on the server) and
 * HireLoop Auto Apply's window (its bridge's `notifications`), so the two bells
 * show the same rows and link them to the same pages (KAN-944, D36).
 */

type DigestJob = {
  job_id: string;
  title: string;
  company: string;
  match?: number | null;
  company_key?: string | null;
};

export type NotificationResponse = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: DigestJob[];
  read_at: string | null;
  created_at: string;
};

export type NotificationList = { notifications: NotificationResponse[]; unread_count: number };

/** One row's link. A job_alert digest is several jobs, not one, so the row
 *  points at the Jobs page's own Best Match sort rather than guessing which
 *  job the student meant to click — the same sort the digest itself scored
 *  by. Any other future notification type falls back to the Jobs page too,
 *  until it has a real destination of its own. */
function hrefFor(notification: NotificationResponse): string {
  if (notification.type === "job_alert") return "/jobs?sort=match";
  if (notification.type === "auto_apply") return "/auto-apply";
  if (notification.type === "duplicate_report") return "/admin?tab=duplicates";
  const [job, ...rest] = notification.data;
  if (notification.type === "company_follow" && job?.company_key) {
    return rest.length ? `/companies/${job.company_key}` : `/jobs/${job.job_id}`;
  }
  return "/jobs";
}

export function notificationItems(data: NotificationList | null | undefined): {
  items: NotificationItem[];
  unreadCount: number;
} {
  // No answer, or one that isn't the list (the window's bridge answers a call it can't make with {}).
  if (!data || !Array.isArray(data.notifications)) return { items: [], unreadCount: 0 };
  return {
    items: data.notifications.map((n) => ({
      id: n.id,
      kind: n.type === "company_follow" ? `${n.type}:${n.data[0]?.company_key}` : n.type,
      title: n.title,
      body: n.body,
      href: hrefFor(n),
      unread: n.read_at === null,
      createdAt: n.created_at,
    })),
    unreadCount: data.unread_count,
  };
}
