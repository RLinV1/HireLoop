// The HireLoop API, as the desktop app uses it: the same sign-in the
// extension uses (/autofill/session), the Auto Apply routes and the
// applications list. It talks only to the one server the user typed, and
// follows no redirect, since one would carry the bearer token to another
// host. Plain TypeScript: the fetch it uses is passed in (Electron's
// network stack in the app, a stand-in in tests).

import {
  filterQuery,
  placeChoices,
  roleChoices,
  seasonChoices,
  type DeckFilters,
  type FilterOptions,
} from "./deck-filters.ts";
import type { Account, Application, ApplicationStage, JobCard, ServerConfig, Session } from "./models.ts";
import { parseServerAddress } from "./server-address.ts";

/** The API answered with an error. `message` is the API's own `detail` when it gave one. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The server couldn't be reached (no connection, DNS, timeout, a refused certificate). */
export class NetworkError extends Error {}

export const UNREACHABLE = "Couldn't reach your HireLoop server. Check your connection and try again.";
export const SIGNED_OUT = "Signed out. Sign in again.";

/** Where the signed-in session lives between launches (the app keeps it encrypted). */
export interface SessionStore {
  load(): Session | null;
  save(session: Session | null): void;
}

export class MemorySessionStore implements SessionStore {
  private session: Session | null;
  constructor(session: Session | null = null) {
    this.session = session;
  }
  load() {
    return this.session;
  }
  save(session: Session | null) {
    this.session = session;
  }
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface ApiOptions {
  fetch: Fetch;
  sessions: SessionStore;
  /** Unix seconds. */
  now?: () => number;
  /** Called once when the server refuses the session for good, so the app can show sign-in. */
  onSignedOut?: () => void;
  timeoutMs?: number;
}

export class HireLoopApi {
  readonly base: string;
  private readonly opts: Required<Omit<ApiOptions, "onSignedOut">> & Pick<ApiOptions, "onSignedOut">;
  private refreshing: Promise<string> | null = null;

  constructor(baseUrl: string, opts: ApiOptions) {
    this.base = parseServerAddress(baseUrl);
    this.opts = { now: () => Math.floor(Date.now() / 1000), timeoutMs: 30_000, ...opts };
  }

  get signedIn(): boolean {
    return this.opts.sessions.load() !== null;
  }

  async config(): Promise<ServerConfig> {
    const c = await this.json<ServerConfig>("GET", "/autofill/config", { auth: false });
    if (!isObject(c) || typeof c.service !== "string") throw notHireLoop();
    return c;
  }

  /** Checks the address is a HireLoop API, then signs in with email and password. */
  async signIn(email: string, password: string): Promise<Session> {
    let config: ServerConfig;
    try {
      config = await this.config();
    } catch (e) {
      if (e instanceof ApiError) {
        throw new ApiError(
          e.status,
          "That address didn't answer as a HireLoop API. Enter the API's address, such as http://192.168.1.20:8000.",
        );
      }
      throw e;
    }
    if (config.service !== "workit-autofill") throw new ApiError(0, "That address isn't a HireLoop API.");
    const session = await this.json<Session>("POST", "/autofill/session", {
      auth: false,
      body: { email: email.trim(), password },
    });
    if (!isSession(session)) throw notHireLoop();
    this.opts.sessions.save(session);
    return session;
  }

  /** Ends the session at the server too, so its refresh token stops working. Signed out here either way. */
  async signOut(): Promise<void> {
    try {
      if (this.signedIn) await this.send("POST", "/autofill/session/logout", { retry: false });
    } catch {
      // Signed out here either way.
    } finally {
      this.opts.sessions.save(null);
    }
  }

  async me(): Promise<Account> {
    const a = await this.json<Account>("GET", "/auth/me");
    if (!isObject(a) || typeof a.id !== "string") throw notHireLoop();
    return a;
  }

  /**
   * The applicant's best matches not yet queued, skipped or applied, best
   * first (only jobs auto apply fills). The server keeps to the Jobs page's
   * two-week window; `postedWithin` (days) narrows it as Date Posted does,
   * and `filters` as the Jobs page's filter row does.
   */
  async matches(
    applicantId: string,
    size = 20,
    postedWithin: number | null = null,
    filters: DeckFilters | null = null,
  ): Promise<JobCard[]> {
    const query: Array<[string, string]> = [["size", String(size)]];
    if (postedWithin !== null) query.push(["posted_within", String(postedWithin)]);
    if (filters) query.push(...filterQuery(filters));
    const list = await this.json<JobCard[]>("GET", `/applicants/${seg(applicantId)}/auto-apply/matches`, { query });
    if (!Array.isArray(list) || !list.every(isJobCard)) throw notHireLoop();
    return list;
  }

  /** Right swipe: puts the job in the auto-apply queue the extension fills. */
  async queue(applicantId: string, jobId: string): Promise<ApplicationStage> {
    return stage(await this.json("POST", `/applicants/${seg(applicantId)}/applications`, { body: { job_id: jobId } }));
  }

  /** Undo on a right swipe: takes a still-queued job out of the queue. */
  async dequeue(applicantId: string, jobId: string): Promise<void> {
    await this.send("DELETE", `/applicants/${seg(applicantId)}/applications/${seg(jobId)}`);
  }

  /** Left swipe: the job is skipped, so the matches never show it again. */
  async pass(applicantId: string, jobId: string): Promise<ApplicationStage> {
    return stage(await this.json("POST", `/applicants/${seg(applicantId)}/applications/${seg(jobId)}/pass`));
  }

  /** Undo on a left swipe. */
  async unpass(applicantId: string, jobId: string): Promise<void> {
    await this.send("DELETE", `/applicants/${seg(applicantId)}/applications/${seg(jobId)}/pass`);
  }

  /**
   * Whether the applicant turned on the experimental Swipe tab (the
   * website's Settings > Experimental Features, `swipe_deck`). Null from a
   * server older than the setting (404), which has no way to turn it off.
   */
  async swipeDeck(applicantId: string): Promise<boolean | null> {
    try {
      const s = await this.json<{ swipe_deck?: unknown }>("GET", `/applicants/${seg(applicantId)}/auto-apply/settings`);
      return isObject(s) && typeof s.swipe_deck === "boolean" ? s.swipe_deck : null;
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) return null;
      throw e;
    }
  }

  /** Every application, any stage: what the statistics count. */
  async applications(applicantId: string): Promise<Application[]> {
    const list = await this.json<Application[]>("GET", `/applicants/${seg(applicantId)}/applications`);
    if (!Array.isArray(list) || !list.every((a) => isObject(a) && typeof a.stage === "string" && isJobCard(a.job))) {
      throw notHireLoop();
    }
    return list;
  }

  /**
   * What the Filters panel offers from the server: the places the Jobs
   * page's Location filter lists (GET /jobs/locations), and the roles and
   * Start Date seasons GET /jobs/facets counts. Values that don't match the
   * API's own patterns are dropped, so none reaches a query unchecked.
   */
  async filterOptions(): Promise<FilterOptions> {
    const [places, facets] = await Promise.all([
      this.json<unknown>("GET", "/jobs/locations"),
      this.json<unknown>("GET", "/jobs/facets"),
    ]);
    if (!Array.isArray(places) || !isObject(facets)) throw notHireLoop();
    const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : []);
    return {
      places: placeChoices(list(places) as Array<{ code: string; label: string; jobs?: number }>),
      roles: roleChoices(list(facets.role) as Array<{ value: string; label: string; jobs?: number }>),
      seasons: seasonChoices(list(facets.start_term) as Array<{ value: string; jobs?: number }>),
    };
  }

  /**
   * The company's logo as the user's own server keeps it: its website's
   * icon, read by the server (`GET /company-logos/{domain}`), the one the
   * Jobs page shows. Sent with no token, as the route is public, and never
   * to the employer's own logo address, which is another site. Null with no
   * logo, a domain the server wouldn't take, a redirect, an answer that
   * isn't one of the image types the server sends, or one over
   * `MAX_LOGO_BYTES`: the card shows the company's letter then.
   */
  async logo(domain: string | null | undefined): Promise<Logo | null> {
    const name = typeof domain === "string" ? domain.toLowerCase() : "";
    if (!name || name.length > 253 || !DOMAIN.test(name)) return null;
    let res: Response;
    try {
      res = await this.opts.fetch(this.url(`/company-logos/${name}`), {
        method: "GET",
        headers: { Accept: "image/*" },
        redirect: "manual",
        credentials: "omit",
        cache: "no-store",
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch {
      return null;
    }
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const length = Number(res.headers.get("content-length") ?? "-1");
    if (res.status !== 200 || !LOGO_TYPES.has(type) || length > MAX_LOGO_BYTES || !res.body) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    try {
      const bytes = await readAtMost(res.body, MAX_LOGO_BYTES);
      return bytes && bytes.length > 0 ? { type, bytes } : null;
    } catch {
      return null;
    }
  }

  // --- plumbing ---

  url(path: string, query: Array<[string, string]> = []): string {
    const u = new URL(this.base + path);
    for (const [k, v] of query) u.searchParams.append(k, v);
    return u.toString();
  }

  private async json<T>(method: string, path: string, o: SendOptions = {}): Promise<T> {
    const text = await this.send(method, path, o);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw notHireLoop();
    }
  }

  private async send(method: string, path: string, o: SendOptions = {}): Promise<string> {
    const auth = o.auth ?? true;
    const used = auth ? await this.token() : null;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (used) headers.Authorization = `Bearer ${used}`;
    if (o.body !== undefined) headers["Content-Type"] = "application/json";
    let res: Response;
    let text: string;
    try {
      res = await this.opts.fetch(this.url(path, o.query), {
        method,
        headers,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
        redirect: "manual",
        credentials: "omit",
        cache: "no-store",
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
      text = await res.text();
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // Electron's fetch throws on a redirect it was told not to follow.
      if (e instanceof Error && /redirect/i.test(e.message)) throw redirected();
      throw new NetworkError(UNREACHABLE);
    }
    if (res.status === 401 && auth && (o.retry ?? true) && used) {
      await this.refresh(used);
      return this.send(method, path, { ...o, retry: false });
    }
    if (res.status === 401 && auth && used) {
      // A fresh token refused too: the session is gone.
      this.signedOutForGood();
    }
    if (res.status >= 300 && res.status < 400) throw redirected();
    if (res.status < 200 || res.status >= 300) {
      throw new ApiError(res.status, detail(text) ?? defaultMessage(res.status));
    }
    return text;
  }

  private async token(): Promise<string> {
    const session = this.opts.sessions.load();
    if (!session) throw new ApiError(401, SIGNED_OUT);
    // A minute early, so a request never leaves with a token about to expire.
    if (session.expires_at && session.expires_at - 60 <= this.opts.now()) return this.refresh(session.access_token);
    return session.access_token;
  }

  /** One refresh at a time; a caller whose token another call already replaced gets the new one. */
  private refresh(stale: string): Promise<string> {
    const current = this.opts.sessions.load();
    if (!current) return Promise.reject(new ApiError(401, SIGNED_OUT));
    if (current.access_token !== stale) return Promise.resolve(current.access_token);
    if (!this.refreshing) {
      this.refreshing = (async () => {
        try {
          const fresh = await this.json<Session>("POST", "/autofill/session/refresh", {
            auth: false,
            body: { refresh_token: current.refresh_token },
          });
          if (!isSession(fresh)) throw notHireLoop();
          this.opts.sessions.save({ ...fresh, email: fresh.email ?? current.email });
          return fresh.access_token;
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) this.signedOutForGood();
          throw e;
        } finally {
          this.refreshing = null;
        }
      })();
    }
    return this.refreshing;
  }

  private signedOutForGood() {
    const had = this.opts.sessions.load() !== null;
    this.opts.sessions.save(null);
    if (had) this.opts.onSignedOut?.();
  }
}

/** A logo's bytes and its type, one of `LOGO_TYPES`. */
export interface Logo {
  type: string;
  bytes: Uint8Array;
}

/** The server's own cap on a logo (backend services/company_logos.py MAX_BYTES). */
export const MAX_LOGO_BYTES = 512 * 1024;

/** The types the server sends a logo as (services/company_logos.py). */
export const LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/x-icon",
  "image/svg+xml",
]);

/** A registered domain, as the server's company_logos.DOMAIN takes it. */
const DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/** Reads a body up to `max` bytes; null if it is longer (the rest is never read). */
async function readAtMost(body: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array | null> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

interface SendOptions {
  auth?: boolean;
  retry?: boolean;
  body?: unknown;
  query?: Array<[string, string]>;
}

/** FastAPI's `detail`: a sentence, or a list of validation errors. */
export function detail(text: string): string | null {
  try {
    const d = (JSON.parse(text) as { detail?: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d) && isObject(d[0]) && typeof d[0].msg === "string") return d[0].msg;
  } catch {
    // Not JSON.
  }
  return null;
}

function defaultMessage(status: number): string {
  if (status === 401) return SIGNED_OUT;
  if (status === 403) return "Only applicant accounts can use this.";
  if (status === 404) return "Not found.";
  if (status === 429) return "Too many tries. Wait a minute and try again.";
  if (status >= 500) return "Your HireLoop server had a problem. Try again.";
  return `The server answered ${status}.`;
}

function redirected() {
  return new ApiError(0, "Your HireLoop server tried to send the app to another address. Check the address.");
}

function notHireLoop() {
  return new ApiError(0, "Your HireLoop server sent an answer the app couldn't read. Check the address.");
}

/** One path segment: ids are the API's UUIDs and posting ids, never a path of their own. */
function seg(id: string): string {
  // "." and ".." pass encodeURIComponent unchanged and new URL() would then
  // climb a path step (DELETE .../applications/.. reaches the applicant).
  if (typeof id !== "string" || !id || id === "." || id === ".." || id.length > 2048) {
    throw new ApiError(0, "That job isn't valid.");
  }
  return encodeURIComponent(id);
}

function stage(v: unknown): ApplicationStage {
  if (!isObject(v) || typeof v.stage !== "string") throw notHireLoop();
  return { job_id: String(v.job_id ?? ""), stage: v.stage };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isSession(v: unknown): v is Session {
  return isObject(v) && typeof v.access_token === "string" && typeof v.refresh_token === "string";
}

export function isJobCard(v: unknown): v is JobCard {
  return isObject(v) && typeof v.id === "string" && typeof v.title === "string" && typeof v.company === "string";
}
