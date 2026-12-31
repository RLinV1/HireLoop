// The one contract between the app's window and its main process. The
// window (renderer) makes no network call: it asks the main process through
// these channels.

export interface AppState {
  /** The website the app opened last, to fill the form. */
  address: string | null;
  status: WebStatus;
  /** False when this computer can't encrypt the website's sign-in (some Linux desktops): it lasts until quit. */
  sessionKept: boolean;
}

export interface WebStatus {
  /** none (no server yet), loading, shown (the website covers the window), or failed. */
  phase: "none" | "loading" | "shown" | "failed";
  address: string | null;
  message?: string;
}

export interface HireLoopBridge {
  state(): Promise<AppState>;
  /** Checks the address is a HireLoop website and opens it. Answers what went wrong, or null. */
  connect(address: string): Promise<string | null>;
  onStatus(fn: (s: WebStatus) => void): void;
  ready(): void;
  /** Opens (true) or closes (false) the find bar over the website. */
  onFindBar(fn: (open: boolean) => void): void;
  /** Looks for text on the website's page; `next` goes on from the last match. */
  find(query: FindQuery): Promise<void>;
  onFound(fn: (found: Found) => void): void;
  closeFind(): Promise<void>;
}

export interface FindQuery {
  text: string;
  next: boolean;
  forward: boolean;
}

export interface Found {
  /** Which match is marked, from 1; 0 with none. */
  at: number;
  of: number;
}

export const Channels = {
  state: "hireloop:state",
  connect: "hireloop:connect",
  ready: "hireloop:ready",
  find: "hireloop:find",
  closeFind: "hireloop:close-find",
  // main -> window
  status: "hireloop:status",
  findBar: "hireloop:find-bar",
  found: "hireloop:found",
} as const;
