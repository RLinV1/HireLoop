// The Swipe screen's state: a deck of the applicant's best matches. A right
// swipe queues the job for auto apply (the extension fills it later, and the
// applicant submits); a left swipe skips it. The card leaves the deck at
// once; when the server refuses or can't be reached, it comes back on top
// with the reason. The last swipe that changed the job's stage can be
// undone. The same rules as the Android app's SwipeDeck.

import { Stages, type ApplicationStage, type JobCard } from "./models.ts";

export type Swipe = "right" | "left";

/** A failure as it crosses from the app's main process: an HTTP status, or 0 with `network` for no connection. */
export interface Failure {
  status: number;
  message: string;
  network?: boolean;
}

/** What the deck needs from the server; the API behind it in the app, a stand-in in tests. Each call throws a Failure. */
export interface DeckSource {
  matches(): Promise<JobCard[]>;
  queue(jobId: string): Promise<ApplicationStage>;
  dequeue(jobId: string): Promise<void>;
  pass(jobId: string): Promise<ApplicationStage>;
  unpass(jobId: string): Promise<void>;
}

export interface DeckState {
  /** Top card first. */
  cards: JobCard[];
  loading: boolean;
  /** The server has no more matches (until the next restart). */
  exhausted: boolean;
  /** A sentence for the user, cleared by clearMessage(). */
  message: string | null;
  /** The last swipe the server took, if it can be taken back. */
  undo: { card: JobCard; direction: Swipe } | null;
  /** Right swipes the server queued this session. */
  queuedCount: number;
  /** True when the last refill failed, so the screen offers Try again. */
  failed: boolean;
}

export const UNREACHABLE_DECK = "Couldn't reach your HireLoop server. Check your connection and try again.";
export const EMPTY_BANK = "Add your experience in HireLoop first. Your matches are scored against it.";

export class SwipeDeck {
  private s: DeckState = {
    cards: [],
    loading: false,
    exhausted: false,
    message: null,
    undo: null,
    queuedCount: 0,
    failed: false,
  };
  private readonly listeners = new Set<(s: DeckState) => void>();
  /** Every job shown this deal: a refill never deals one twice. */
  private seen = new Set<string>();
  private refilling: Promise<void> | null = null;
  /** One swipe or undo at a time, in the order they were asked for. */
  private chain: Promise<void> = Promise.resolve();
  private readonly source: DeckSource;
  private readonly refillBelow: number;

  constructor(source: DeckSource, refillBelow = 3) {
    this.source = source;
    this.refillBelow = refillBelow;
  }

  get state(): DeckState {
    return this.s;
  }

  subscribe(fn: (s: DeckState) => void): () => void {
    this.listeners.add(fn);
    fn(this.s);
    return () => this.listeners.delete(fn);
  }

  load(): Promise<void> {
    return this.refill(true);
  }

  /** Deals a new deck, as after a new Date Posted choice: cards shown and not swiped go, and may come back. */
  async restart(): Promise<void> {
    await this.refilling;
    this.seen = new Set();
    this.set({ cards: [], exhausted: false, undo: null });
    await this.refill(true);
  }

  swipe(direction: Swipe): Promise<void> {
    const card = this.s.cards[0];
    if (!card) return this.chain;
    // The card leaves at once; the server call waits its turn.
    this.set({ cards: this.s.cards.slice(1), undo: null, message: null });
    this.chain = this.chain.then(() => this.send(card, direction));
    return this.chain;
  }

  /** Takes back the last swipe: the job leaves the queue (or stops being skipped) and returns on top. */
  undo(): Promise<void> {
    this.chain = this.chain.then(async () => {
      const last = this.s.undo;
      if (!last) return;
      this.set({ undo: null });
      try {
        if (last.direction === "right") await this.source.dequeue(last.card.id);
        else await this.source.unpass(last.card.id);
        this.set({
          cards: [last.card, ...this.s.cards],
          queuedCount: this.s.queuedCount - (last.direction === "right" ? 1 : 0),
        });
      } catch (e) {
        const f = asFailure(e);
        // No connection: the undo is still possible, so keep it.
        if (f.network) this.set({ undo: last, message: UNREACHABLE_DECK });
        // A 409: the extension already started this job, so it stays.
        else this.set({ message: f.message });
      }
    });
    return this.chain;
  }

  clearMessage() {
    this.set({ message: null });
  }

  private async send(card: JobCard, direction: Swipe) {
    try {
      const { stage } = direction === "right" ? await this.source.queue(card.id) : await this.source.pass(card.id);
      const changed =
        (direction === "right" && stage === Stages.QUEUED) || (direction === "left" && stage === Stages.SKIPPED);
      this.set({
        undo: changed ? { card, direction } : null,
        queuedCount: this.s.queuedCount + (direction === "right" && changed ? 1 : 0),
        message: changed ? null : alreadyMessage(card, stage),
      });
    } catch (e) {
      const f = asFailure(e);
      if (f.status === 404) {
        // The job closed, or auto apply can't fill it: nothing to retry.
        this.set({ message: f.message });
      } else {
        this.set({ cards: [card, ...this.s.cards], message: f.network ? UNREACHABLE_DECK : f.message });
      }
    }
    if (this.s.cards.length < this.refillBelow) await this.refill(false);
  }

  private refill(force: boolean): Promise<void> {
    if (this.refilling) return this.refilling;
    if (!force && (this.s.exhausted || this.s.failed)) return Promise.resolve();
    this.refilling = (async () => {
      this.set({ loading: true, exhausted: false, failed: false });
      try {
        const fresh = (await this.source.matches()).filter((c) => {
          if (this.seen.has(c.id)) return false;
          this.seen.add(c.id);
          return true;
        });
        this.set({ cards: [...this.s.cards, ...fresh], loading: false, exhausted: fresh.length === 0 });
      } catch (e) {
        const f = asFailure(e);
        const why = f.network ? UNREACHABLE_DECK : f.status === 404 ? EMPTY_BANK : f.message;
        this.set({ loading: false, failed: true, message: why });
      } finally {
        this.refilling = null;
      }
    })();
    return this.refilling;
  }

  private set(patch: Partial<DeckState>) {
    this.s = { ...this.s, ...patch };
    for (const fn of this.listeners) fn(this.s);
  }
}

function alreadyMessage(card: JobCard, stage: string): string {
  const job = `${card.title} at ${card.company}`;
  if (stage === Stages.QUEUED || stage === Stages.NEEDS_YOU) return `${job} is already in your queue.`;
  if (stage === Stages.IN_PROGRESS) return `You started applying to ${job}.`;
  if (stage === Stages.SKIPPED) return `You skipped ${job} before.`;
  return `You already applied to ${job}.`;
}

export function asFailure(e: unknown): Failure {
  if (typeof e === "object" && e !== null && "status" in e && "message" in e) {
    const f = e as Failure;
    return { status: Number(f.status) || 0, message: String(f.message), network: !!f.network };
  }
  return { status: 0, message: e instanceof Error ? e.message : "Something went wrong. Try again.", network: false };
}
