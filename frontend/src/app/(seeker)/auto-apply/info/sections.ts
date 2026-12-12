import {
  ChatCenteredTextIcon,
  FolderSimpleIcon,
  KeyIcon,
  NotebookIcon,
  PenNibIcon,
  PuzzlePieceIcon,
  ScrollIcon,
  SealQuestionIcon,
  StampIcon,
  UserFocusIcon,
} from "@phosphor-icons/react/ssr";

/**
 * Application Info's cards, with each one's glyph (./card-head.tsx)
 * and the id of its card (`hash`).
 *
 * EACH GLYPH IS ITS OWN (2026-11-11): no other screen draws it, so it means
 * this card only. The first set borrowed the Tracker's checklist (the
 * sidebar's), the Documents table's Tailored pencil and the job facts'
 * Student backpack, which said those things here too.
 */
export const INFO_SECTIONS = [
  {
    key: "work-authorization",
    label: "Work Authorization",
    Icon: StampIcon,
    hash: "#section-work-authorization",
  },
  {
    key: "self-identification",
    label: "Self-Identification",
    Icon: UserFocusIcon,
    hash: "#section-self-identification",
  },
  {
    key: "application-answers",
    label: "Application Answers",
    Icon: ChatCenteredTextIcon,
    hash: "#section-application-answers",
  },
  // W11's Answer bank: the one-off answers every later form takes. New, so its hash is no old address.
  { key: "answer-bank", label: "Answer Bank", Icon: NotebookIcon, hash: "#section-answer-bank" },
  // W11: what HireLoop Auto Apply's Needs You kept, a card under the Answer Bank in its part.
  {
    key: "app-answers",
    label: "Answers From HireLoop Auto Apply",
    Icon: SealQuestionIcon,
    hash: "#section-app-answers",
  },
  // The door to Written Answers, the Chrome extension's essays: its glyph is the extension's, as the page's line is.
  {
    key: "written-answers",
    label: "Written Answers",
    Icon: PuzzlePieceIcon,
    hash: "#section-written-answers",
  },
  { key: "transcript", label: "Transcript", Icon: ScrollIcon, hash: "#section-transcript" },
  {
    key: "writing-samples",
    label: "Writing Samples",
    Icon: PenNibIcon,
    hash: "#writing-samples",
  },
  // The sign-ins the extension made on hiring systems' sites ((seeker)/passwords/password-manager.tsx).
  {
    key: "site-accounts",
    label: "Password Manager",
    Icon: KeyIcon,
    hash: "#section-site-accounts",
  },
] as const;

export type InfoSectionKey = (typeof INFO_SECTIONS)[number]["key"];

export const INFO_ROOT = "/auto-apply/info";

/**
 * Application Info's parts, in its menu's order (./info-nav.tsx): each a
 * page of its own at `/auto-apply/info/<key>`, as Settings' sections are.
 *
 * A PART IS A PAGE BECAUSE ITS CARD IS AN OPEN FORM (2026-11-24). The two
 * go together: cards that show answers first are short, so they fit one
 * page (2026-11-23, for a day); cards that are open forms are tall, and
 * six of them down one page is the long form the user rejected on
 * 2026-11-11. Application Info sets HireLoop up, so its cards are forms, as
 * Settings' are; My Profile is what an employer sees, so its cards read
 * first. Keep the pair: a part goes back to the one page only if its card
 * goes back to reading first.
 *
 * FILES HOLDS TWO CARDS: Transcript and Writing Samples (Workday Sign-Up
 * gave way to the Password Manager, a part of its own) are each about 150px tall, and a page each was a card
 * over an empty screen, which Settings hides in a modal and a full page
 * does not. Their old addresses (`TRANSCRIPT`...) forward here
 * (`MOVED_PARTS`).
 *
 * WORK AUTHORIZATION, SELF-IDENTIFICATION AND APPLICATION ANSWERS LEFT FOR MY
 * PROFILE (2026-12-12): the user edits those facts about themselves there
 * ((seeker)/profile/answer-cards.tsx). Their addresses forward to each
 * card on /profile (`MOVED_PARTS`). Their entries stay in `INFO_SECTIONS`,
 * since the cards keep their glyphs (./card-head.tsx).
 */
export const INFO_PARTS = [
  // W11: the one-off answers every later form takes, a list the student edits one answer at a time.
  { key: "answer-bank", label: "Answer Bank", Icon: NotebookIcon },
  { key: "files", label: "Files", Icon: FolderSimpleIcon },
] as const;

export type InfoPartKey = (typeof INFO_PARTS)[number]["key"];

export const partHref = (key: InfoPartKey) => `${INFO_ROOT}/${key}`;

export function infoPart(key: string) {
  return INFO_PARTS.find((part) => part.key === key) ?? null;
}

/** The part an address shows, or null (the bare root, an unknown part). */
export function partOf(pathname: string): InfoPartKey | null {
  if (!pathname.startsWith(`${INFO_ROOT}/`)) return null;
  return infoPart(pathname.slice(INFO_ROOT.length + 1).split("/")[0])?.key ?? null;
}

/** Where a card that was a page of its own here is now. */
export const MOVED_PARTS: Record<string, string> = {
  // Facts about the user, edited on My Profile since 2026-12-12.
  "work-authorization": "/profile#section-work-authorization",
  "self-identification": "/profile#section-self-identification",
  "application-answers": "/profile#section-application-answers",
  transcript: `${partHref("files")}#section-transcript`,
  "writing-samples": `${partHref("files")}#writing-samples`,
  // Workday Sign-Up's old address: the Password Manager took its place.
  // The Password Manager is its own page since 2026-12-11 ((seeker)/passwords).
  workday: "/passwords",
  "site-accounts": "/passwords",
  passwords: "/passwords",
};

/** Where an old hash on the bare root leads (./page.tsx): the HireLoop
 *  Autofiller opens `/auto-apply/info#writing-samples`. */
export function hashHref(hash: string): string {
  const card = INFO_SECTIONS.find((section) => section.hash === hash);
  if (!card) return partHref(INFO_PARTS[0].key);
  return MOVED_PARTS[card.key] ?? partHref(card.key as InfoPartKey);
}
