// The one contract between the app's window and its main process. The
// window (renderer) never sees a token and makes no network call: it asks
// the main process through these channels, and every answer is a Result, so
// a failure keeps its status and sentence across the bridge.

import type { DeckFilters, FilterOptions } from "../core/deck-filters.ts";
import type { Application, ApplicationStage, JobCard } from "../core/models.ts";

export type Result<T> = { ok: true; value: T } | { ok: false; status: number; message: string; network?: boolean };

export type Tab = "website" | "swipe" | "stats";

export interface AppState {
  signedIn: boolean;
  email: string | null;
  /** The API address last signed in to, to fill the sign-in form. */
  apiAddress: string | null;
  /** The website the HireLoop tab shows, when known. */
  webAddress: string | null;
  datePosted: number | null;
  filters: DeckFilters;
  /** False when this computer can't encrypt the session (some Linux desktops): it lasts until quit. */
  sessionKept: boolean;
  platform: string;
  version: string;
  /** Whether the Swipe tab shows: an experimental feature the applicant ticks on in the website's
   *  Settings > Experimental Features. A server older than the setting shows it, as before. */
  swipe: boolean;
}

export interface WebStatus {
  /** loading, shown, or failed (the window shows the address form). */
  phase: "loading" | "shown" | "failed" | "hidden";
  address: string | null;
  message?: string;
}

/** Height of the window's top bar, in CSS pixels: the website view sits under it. */
export const TOP_BAR_HEIGHT = 52;

export interface HireLoopBridge {
  state(): Promise<AppState>;
  signIn(address: string, email: string, password: string): Promise<Result<AppState>>;
  signOut(): Promise<AppState>;
  matches(postedWithin: number | null, filters: DeckFilters): Promise<Result<JobCard[]>>;
  queue(jobId: string): Promise<Result<ApplicationStage>>;
  dequeue(jobId: string): Promise<Result<null>>;
  pass(jobId: string): Promise<Result<ApplicationStage>>;
  unpass(jobId: string): Promise<Result<null>>;
  applications(): Promise<Result<Application[]>>;
  /** A company's logo from the user's own server, as a data: URL, or null for the letter. */
  logo(domain: string): Promise<string | null>;
  setDatePosted(days: number | null): Promise<void>;
  setFilters(filters: DeckFilters): Promise<DeckFilters>;
  /** The places, roles and Start Date seasons the server lists, for the Filters panel. */
  filterOptions(): Promise<Result<FilterOptions>>;
  /** Shows the HireLoop tab's website under the top bar, or hides it. */
  showWebsite(show: boolean): Promise<WebStatus>;
  /** The website's address the user typed, when the guess didn't open. */
  setWebAddress(address: string): Promise<Result<WebStatus>>;
  /** Opens a job posting, or the web app's Auto Apply page, in the default browser. */
  openPosting(url: string): Promise<void>;
  openAutoApply(): Promise<Result<null>>;
  onSignedOut(fn: () => void): void;
  onWebStatus(fn: (s: WebStatus) => void): void;
  onGoTo(fn: (tab: Tab) => void): void;
  /** The Swipe tab was turned on or off on the website. */
  onSwipe(fn: (on: boolean) => void): void;
  ready(): void;
}

export const Channels = {
  state: "hireloop:state",
  signIn: "hireloop:sign-in",
  signOut: "hireloop:sign-out",
  matches: "hireloop:matches",
  queue: "hireloop:queue",
  dequeue: "hireloop:dequeue",
  pass: "hireloop:pass",
  unpass: "hireloop:unpass",
  applications: "hireloop:applications",
  logo: "hireloop:logo",
  setDatePosted: "hireloop:set-date-posted",
  setFilters: "hireloop:set-filters",
  filterOptions: "hireloop:filter-options",
  showWebsite: "hireloop:show-website",
  setWebAddress: "hireloop:set-web-address",
  openPosting: "hireloop:open-posting",
  openAutoApply: "hireloop:open-auto-apply",
  ready: "hireloop:ready",
  // main -> window
  signedOut: "hireloop:signed-out",
  webStatus: "hireloop:web-status",
  goTo: "hireloop:go-to",
  swipe: "hireloop:swipe",
} as const;
