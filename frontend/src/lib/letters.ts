/**
 * The cover letter library's pure rules (`GET /applicants/{id}/letters`,
 * `docs/cover_letters.md`): the shape the API sends, the type filter, which
 * downloads a letter offers and how a saved file is named. No imports, so
 * `node --test` runs it (`letters.test.ts`).
 */

import type { Claim } from "./claims.ts";

export type LetterSource = "upload" | "ollama" | "claude" | "own";
export type LetterStatus = "ready" | "pending" | "failed";
export type Writer = "local" | "claude";
export type DownloadFormat = "pdf" | "docx" | "txt" | "original";

export type Letter = {
  claims?: Claim[];
  id: string;
  name: string;
  source: LetterSource;
  status: LetterStatus;
  error: string | null;
  text: string;
  job_id: string | null;
  company: string | null;
  title: string | null;
  page_url: string | null;
  filename: string | null;
  has_file: boolean;
  is_default: boolean;
  edited: boolean;
  created_at: string;
  updated_at: string;
  job: {
    id: string;
    company: string;
    title: string;
    url: string | null;
    logo_url: string | null;
  } | null;
};

/** What `POST /letters/generate` takes. A key left out is not sent. */
export type GenerateInput = {
  job_id?: string;
  company?: string;
  title?: string;
  posting?: string;
  base_letter_id?: string;
  writer?: Writer;
  notes?: string;
  /** The most words the local model's letter may run to (100 to 800). */
  max_words?: number;
};

/** The word limit a user may set on a written letter, as the API takes it. */
export const WORD_LIMIT = { min: 100, max: 800 } as const;

export type LetterFilter = "all" | "upload" | "written" | "own";

export const LETTER_FILTERS: { value: LetterFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "upload", label: "Uploaded" },
  { value: "written", label: "Written by HireLoop" },
  { value: "own", label: "Your Own" },
];

/** Where a letter came from, as its badge says it. */
export const SOURCE_LABEL: Record<LetterSource, string> = {
  upload: "Uploaded",
  ollama: "Local Model",
  claude: "Your AI",
  own: "Your Own",
};

/** The text a pending letter shows while the user's own Claude has not answered. */
export const PENDING_NOTE =
  "Waiting for your Claude or ChatGPT. Open it and say 'Answer my HireLoop questions'.";

export function filterLetters(letters: Letter[], filter: LetterFilter): Letter[] {
  switch (filter) {
    case "all":
      return letters;
    case "upload":
      return letters.filter((l) => l.source === "upload");
    case "own":
      return letters.filter((l) => l.source === "own");
    case "written":
      return letters.filter((l) => l.source === "ollama" || l.source === "claude");
  }
}

export function hasPending(letters: Letter[]): boolean {
  return letters.some((l) => l.status === "pending");
}

/** The downloads a letter offers: its original file only when it has one,
 *  and nothing for a letter with no text yet. */
export function downloadOptions(letter: Letter): { format: DownloadFormat; label: string }[] {
  if (letter.status !== "ready") return [];
  const options: { format: DownloadFormat; label: string }[] = [
    { format: "pdf", label: "PDF" },
    { format: "docx", label: "Word" },
    { format: "txt", label: "Text" },
  ];
  if (letter.has_file) options.push({ format: "original", label: "Original File" });
  return options;
}

/** The file name in a Content-Disposition header, or null. */
export function dispositionName(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* fall through to the plain name */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/.exec(header);
  return plain ? plain[1].trim() : null;
}

/** Cleans a name that will be a file name: no path or reserved characters. */
export function safeFileName(name: string, fallback = "cover-letter"): string {
  const clean = name
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean || fallback;
}

/** The label a letter shows for its job: "Role at Company", or what it has. */
export function jobLabel(letter: Letter): string | null {
  const title = letter.job?.title ?? letter.title;
  const company = letter.job?.company ?? letter.company;
  if (title && company) return `${title} at ${company}`;
  return title ?? company ?? null;
}
