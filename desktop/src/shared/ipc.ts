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
}

export const Channels = {
  state: "hireloop:state",
  connect: "hireloop:connect",
  ready: "hireloop:ready",
  // main -> window
  status: "hireloop:status",
} as const;
