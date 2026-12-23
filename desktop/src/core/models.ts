// The API's shapes as the app uses them (backend app/schemas). Unknown
// fields are ignored; a field the app needs and the answer lacks is an error
// (api.ts checks each answer before it is used).

/** Tokens from POST /autofill/session, as the extension keeps them. `expires_at` is Unix seconds. */
export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  email?: string | null;
}

/** GET /auth/me. An applicant's id is also their id in every /applicants/{id} route. */
export interface Account {
  id: string;
  email: string;
  full_name?: string;
  account_type?: string;
}

/** GET /autofill/config: the public check that an address is a HireLoop API. */
export interface ServerConfig {
  service: string;
  version?: number;
  web_url?: string;
}

/** One reason a job matches, or doesn't (the Jobs page's match rail). */
export interface Highlight {
  text: string;
  met?: boolean;
}

/** A job posting as the Jobs page's card has it (the API's JobListing and ScoredJob). */
export interface JobCard {
  id: string;
  title: string;
  company: string;
  apply_url?: string;
  location?: string | null;
  location_label?: string | null;
  work_style?: string | null;
  experience_level?: string | null;
  job_type?: string | null;
  posted_at?: string | null;
  logo_url?: string | null;
  /** The employer's website ("acme.com"), whose icon the server keeps (GET /company-logos/{domain}). */
  company_domain?: string | null;
  start_term?: string | null;
  salary?: number | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  match?: number | null;
  highlights?: Highlight[];
}

/** One row of GET /applicants/{id}/applications. */
export interface Application {
  job: JobCard;
  stage: string;
  added_at: string;
  applied_at?: string | null;
  open?: boolean;
}

/** Where one job's application stands after a write. */
export interface ApplicationStage {
  job_id: string;
  stage: string;
}

/** The API's stages (backend app/models/dto.py, application_stage). */
export const Stages = {
  SAVED: "saved",
  IN_PROGRESS: "in_progress",
  QUEUED: "queued",
  NEEDS_YOU: "needs_you",
  SKIPPED: "skipped",
  APPLIED: "applied",
  INTERVIEWING: "interviewing",
  OFFER: "offer",
  REJECTED: "rejected",
} as const;

/** The stages that mean the applicant applied (the API's APPLIED_STAGES). */
export const APPLIED_STAGES: ReadonlySet<string> = new Set([
  Stages.APPLIED,
  Stages.INTERVIEWING,
  Stages.OFFER,
  Stages.REJECTED,
]);

/** The place a card shows: "San Francisco, CA", else the raw location. */
export function place(card: JobCard): string | null {
  return card.location_label || card.location || null;
}
