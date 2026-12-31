"use client";

import { useSyncExternalStore } from "react";

/** Where a student adds the extension: `NEXT_PUBLIC_EXTENSION_INSTALL_URL`
 *  where it is set, else this site's own setup page. Self-host: the Chrome
 *  Web Store's listing (`https://chromewebstore.google.com/detail/<id>`,
 *  upstream's default) installs HireLoop's published extension, which talks
 *  to HireLoop's own servers, so it is offered only when the env names it. */
export const EXTENSION_INSTALL_URL =
  process.env.NEXT_PUBLIC_EXTENSION_INSTALL_URL || "/extension-setup";

/** How long a message waits for the extension before it counts as "no extension". */
const ANSWER_MS = 1500;
/** A message that starts work (opening tabs, reading the queue) gets longer. */
const SLOW_ANSWER_MS = 30000;
let lastId = 0;

/**
 * Sends one message to HireLoop's extension and resolves to its answer, or
 * to undefined when there is no extension. The extension's bridge
 * (extension/src/web/bridge.js) runs on this site once the extension is
 * connected to this server, and answers on this window; no answer in time
 * is just "no extension here", not an error a caller handles. Never throws.
 */
function sendToExtension(message: {
  type: string;
  jobId?: string;
  jobIds?: string[];
  urls?: string[];
  code?: string;
}): Promise<unknown> {
  if (typeof window === "undefined") return Promise.resolve(undefined);
  const id = `hl-${Date.now()}-${++lastId}`;
  const wait =
    message.type === "run/open" || message.type === "signedIn" ? SLOW_ANSWER_MS : ANSWER_MS;
  return new Promise((resolve) => {
    let done = false;
    // A bridge that is there answers ping-like messages at once; one that
    // isn't never answers. Opening tabs can take longer, but only once the
    // bridge has said anything at all.
    let timer = setTimeout(finish, Math.min(wait, ANSWER_MS));
    function finish(answer?: unknown) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(answer);
    }
    function onMessage(event: MessageEvent) {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as { hireloop?: string; id?: string; answer?: unknown } | null;
      if (!data || data.hireloop !== "reply" || data.id !== id) return;
      finish(data.answer);
    }
    window.addEventListener("message", onMessage);
    // Bridges answer through the worker, which may need waking: a slow
    // message gets its full time once the bridge is known to be here.
    if (wait > ANSWER_MS) {
      void sendToExtension({ type: "ping" }).then((pong) => {
        if (pong !== undefined && !done) {
          clearTimeout(timer);
          timer = setTimeout(finish, wait);
        }
      });
    }
    window.postMessage({ hireloop: "request", id, message }, window.location.origin);
  });
}

/* The extension talks to this page through its bridge on this site, the
 * one, deliberately narrow channel a web page gets: Auto Apply's four
 * messages below (start or top up the queue's tabs, which jobs its tabs
 * show, switch to one, close one; extension/src/queue.js) and `ping`.
 * Never the profile itself. Onboarding's practice batch and Settings'
 * Workday sign-up are not in HireLoop's extension yet: it answers them with
 * an error, which their callers show. */

/** Whether `run/open` opened new tabs (started) or found the batch's
 *  window already full (kept: no new tab; an open one is filled again only
 *  when it was picked or the Submit for Me settings changed). */
export type FillStart = { fill: "started" | "kept" };

/** What the extension's batch did with `run/open`: `jobIds` are the jobs
 *  its tabs show, `jobId` the first. */
export type OpenApplicationResult =
  | ({ opened: true; jobId: string; jobIds: string[]; url: string } & FillStart)
  | { opened: false; reason: "not_installed" | "queue_empty" | "signed_out" | "not_allowed" }
  | { opened: false; reason: "error"; error: string };

/**
 * Starts batch apply (KAN-370), or tops up the batch running: the extension
 * opens the queued applications in background tabs in this window, at most
 * five at once, fills each and marks it Ready or Needs you
 * (extension/src/queue.js). The message carries no URL: the extension
 * reads the queue from the API itself. Tabs already
 * open are left as they are, unless picked or the Submit for Me settings changed. Resolves once the tabs have opened, or with
 * why nothing opened; never throws. No answer means no extension, or one
 * turned off. Updates `useBrowserJobs`.
 *
 * `picked`: the jobs the student picked in Up Next. They open first, and a
 * batch started from them opens nothing else. Without them the whole queue
 * opens.
 */
export async function openNextApplication(picked?: string[]): Promise<OpenApplicationResult> {
  const r = (await sendToExtension({
    type: "run/open",
    ...(picked?.length ? { jobIds: picked } : {}),
  })) as
    | ({ ok: true } & Exclude<OpenApplicationResult, { reason: "not_installed" | "error" }>)
    | { ok: false; error: string }
    | undefined;
  if (r === undefined) return { opened: false, reason: "not_installed" };
  if (!r.ok) return { opened: false, reason: "error", error: r.error };
  // The ids at once, then each tab's state: the new tabs read Filling until the extension says more.
  setBrowserJobs(r.opened ? r.jobIds.map((jobId) => ({ jobId, state: "filling" as const })) : []);
  if (r.opened) void refreshBrowserJobs();
  if (!r.opened) return { opened: false, reason: r.reason };
  const { jobId, jobIds, url, fill } = r;
  return { opened: true, jobId, jobIds, url, fill };
}

/** Closes the batch's tab showing `jobId` (Up Next's Remove on a row open
 *  in a tab). The application keeps its stage. False when there was
 *  no such tab or the extension failed to answer. */
export async function closeRunTab(jobId: string): Promise<boolean> {
  const r = (await sendToExtension({ type: "run/close", jobId })) as
    { ok: true; closed: boolean } | { ok: false } | undefined;
  void refreshBrowserJobs();
  return Boolean(r?.ok && r.closed);
}

/** Switches to the batch's tab showing `jobId`. False when it was closed
 *  (and `useBrowserJobs` asks again) or the extension failed to answer. */
export async function showRunTab(jobId: string): Promise<boolean> {
  const r = (await sendToExtension({ type: "run/show", jobId })) as
    { ok: true; shown: boolean } | { ok: false } | undefined;
  if (!r?.ok) return false;
  if (!r.shown) void refreshBrowserJobs();
  return r.shown;
}

/** Where one batch tab's form is (extension/src/queue.js): still filling, every field answered, fields
 *  waiting on the student, a fill that went wrong, or sent. */
export type BatchTabState = "filling" | "ready" | "needs_you" | "failed" | "applied";

/**
 * WHICH JOB POSTINGS THE BATCH'S TABS SHOW, AND HOW EACH TAB'S FORM STANDS,
 * shared by every caller on the page: each job card's Auto Apply and Up
 * Next read one value, so the extension is asked once, not once per card.
 * Asked on the first subscriber and again whenever this tab gets focus,
 * since the student closes batch tabs and comes back here. While Up Next
 * shows (`useBrowserTabs`), also every few seconds while this tab is
 * visible, so a row turns from Filling to Ready to Submit on its own. Empty
 * with no extension, no batch, or before the first answer (and on the
 * server). It changes only on the extension's answer (run/open,
 * run/status), never on a failed one.
 *
 * Beside it, the jobs whose batch tab was closed before HireLoop saw their
 * submit (run/status `closed`, KAN-512): not applied, and shown in Up Next
 * as Tab Closed, Not Submitted (`useClosedTabs`).
 */
const NO_TABS: ReadonlyMap<string, BatchTabState> = new Map();
const NONE: ReadonlySet<string> = new Set();
const NO_REASONS: ReadonlyMap<string, string> = new Map();
let browserReasons: ReadonlyMap<string, string> = NO_REASONS;
let browserTabs: ReadonlyMap<string, BatchTabState> = NO_TABS;
let browserJobs: ReadonlySet<string> = NONE;
let closedTabs: ReadonlySet<string> = NONE;
let watching = false;
const listeners = new Set<() => void>();
/** How often Up Next asks while it shows. */
const LIVE_EVERY_MS = 4000;
let live = 0;
let liveTimer: ReturnType<typeof setInterval> | null = null;

type BatchJob = { jobId: string; state: BatchTabState; reason?: string };

function setBrowserJobs(jobs: BatchJob[], closed?: string[]) {
  const closedSame =
    closed === undefined ||
    (closed.length === closedTabs.size && closed.every((id) => closedTabs.has(id)));
  if (
    closedSame &&
    jobs.length === browserTabs.size &&
    jobs.every(
      (job) =>
        browserTabs.get(job.jobId) === job.state && browserReasons.get(job.jobId) === job.reason,
    )
  )
    return;
  browserTabs = new Map(jobs.map((job) => [job.jobId, job.state]));
  browserJobs = new Set(browserTabs.keys());
  browserReasons = new Map(jobs.flatMap((job) => (job.reason ? [[job.jobId, job.reason]] : [])));
  if (!closedSame) closedTabs = new Set(closed);
  for (const listener of listeners) listener();
}

async function refreshBrowserJobs() {
  const r = (await sendToExtension({ type: "run/status" })) as
    | {
        ok: true;
        jobIds?: string[];
        jobs?: BatchJob[];
        closed?: string[];
      }
    | { ok: false }
    | undefined;
  // Only a real answer changes it. A failed one (an extension that predates
  // run/status, a worker that errored) once turned Working in Browser back
  // to Queued each time the student came back from the run's tab. An
  // extension that answers ids alone counts each tab as filling.
  if (r?.ok) {
    setBrowserJobs(
      r.jobs ?? (r.jobIds ?? []).map((jobId) => ({ jobId, state: "filling" as const })),
      // An extension older than KAN-512 sends no `closed`: none are.
      r.closed ?? [],
    );
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!watching) {
    watching = true;
    void refreshBrowserJobs();
    window.addEventListener("focus", refreshBrowserJobs);
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Like `subscribe`, and asks again every few seconds while this tab shows. */
function subscribeLive(listener: () => void) {
  const stop = subscribe(listener);
  live += 1;
  liveTimer ??= setInterval(() => {
    if (document.visibilityState === "visible") void refreshBrowserJobs();
  }, LIVE_EVERY_MS);
  return () => {
    stop();
    live -= 1;
    if (live === 0 && liveTimer) {
      clearInterval(liveTimer);
      liveTimer = null;
    }
  };
}

/** The job posting ids open in the batch's tabs. */
export function useBrowserJobs(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => browserJobs,
    () => NONE,
  );
}

/** Each batch tab's state by job posting id, kept current while it is used (Up Next). */
export function useBrowserTabs(): ReadonlyMap<string, BatchTabState> {
  return useSyncExternalStore(
    subscribeLive,
    () => browserTabs,
    () => NO_TABS,
  );
}

/** Why each batch tab waits, by job posting id, where the extension says (kept current
 *  while it is used). An older extension says nothing. */
export function useTabReasons(): ReadonlyMap<string, string> {
  return useSyncExternalStore(
    subscribeLive,
    () => browserReasons,
    () => NO_REASONS,
  );
}

/** The job posting ids whose batch tab was closed before their submit was
 *  seen (KAN-512), kept current while it is used (Up Next). */
export function useClosedTabs(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribeLive,
    () => closedTabs,
    () => NONE,
  );
}

/** What onboarding's install step reads (KAN-378): whether the extension is
 *  here, whether it sees the student's session, and whether it is pinned to
 *  the toolbar (null where Chrome can't say). */
export type ExtensionState =
  { installed: false } | { installed: true; signedIn: boolean; pinned: boolean | null };

/** Asks the extension whether it is installed, signed in and pinned. Never throws. */
export async function extensionState(): Promise<ExtensionState> {
  const r = (await sendToExtension({ type: "ping" })) as
    { ok: true; installed: true; signedIn: boolean; pinned?: boolean | null } | undefined;
  if (!r?.ok) return { installed: false };
  return { installed: true, signedIn: r.signedIn, pinned: r.pinned ?? null };
}

/** Where one practice job is (not in HireLoop's extension yet). */
export type PracticeState = "waiting" | "filling" | "ready" | "needs_you" | "submitted" | "closed";

export type PracticeStart =
  | { opened: true; jobIds: string[] }
  | { opened: false; reason: "not_installed" | "signed_out" | "batch_running" }
  | { opened: false; reason: "error"; error: string };

/**
 * Starts onboarding's practice batch (KAN-378): the extension opens `urls`,
 * HireLoop's own practice forms (lib/practice-form), as a batch's background
 * tabs and sorts them into Ready and Needs you. It takes only practice forms
 * on this page's own site. Never throws.
 */
export async function startPractice(urls: string[]): Promise<PracticeStart> {
  const r = (await sendToExtension({ type: "practice/open", urls })) as
    | ({ ok: true } & (
        | { opened: true; jobIds: string[] }
        | { opened: false; reason: "signed_out" | "batch_running" }
      ))
    | { ok: false; error: string }
    | undefined;
  if (r === undefined) return { opened: false, reason: "not_installed" };
  if (!r.ok) return { opened: false, reason: "error", error: r.error };
  return r.opened ? { opened: true, jobIds: r.jobIds } : { opened: false, reason: r.reason };
}

/** Each practice job's state, by job id; empty with no practice batch or no extension. */
export async function practiceStatus(): Promise<Record<string, PracticeState>> {
  const r = (await sendToExtension({ type: "practice/status" })) as
    { ok: true; jobs: { jobId: string; state: PracticeState }[] } | { ok: false } | undefined;
  if (!r?.ok) return {};
  return Object.fromEntries(r.jobs.map((j) => [j.jobId, j.state]));
}

export async function signExtensionIn(code: string): Promise<string | null> {
  const answer = (await sendToExtension({ type: "signedIn", code })) as
    { ok?: boolean; error?: string } | undefined;
  if (answer?.ok) return null;
  return answer?.error ?? "The HireLoop extension didn't answer. Start again from its panel.";
}
