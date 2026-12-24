// The menu bar (Mac) or notification area (Windows) icon, and the
// background check behind it. While signed in, the app looks at the
// applications list when it starts, every ten minutes and when its window
// comes forward. The icon's menu shows how many jobs are queued and how
// many need the applicant, the Mac's Dock icon shows the second as a
// badge, and a notification says so when that number goes up (it can be
// turned off in the menu). When a look fails, the menu says the server
// couldn't be reached and when the counts are from, until a look works.
// It reads only the user's own server.

import path from "node:path";
import { app, Menu, Notification, Tray, nativeImage } from "electron";
import { alertFor, countsOf, statusLines, type CheckFailure, type Counts } from "../core/alerts.ts";
import { NetworkError } from "../core/api.ts";
import { oneAtATime } from "../core/one-at-a-time.ts";

const EVERY_MS = 10 * 60 * 1000;

export interface TrayHooks {
  /** The applications list, or null when signed out. Throws when the server can't be reached or fails. */
  applications(): Promise<Parameters<typeof countsOf>[0] | null>;
  open(tab?: "website" | "swipe" | "stats"): void;
  openAutoApply(): void;
  notify(): boolean;
  /** Whether the experimental Swipe tab is on. */
  swipe(): boolean;
  setNotify(on: boolean): void;
  /** Null where the system has no login items the app can set (Linux). */
  openAtLogin(): boolean | null;
  setOpenAtLogin(on: boolean): void;
}

export class StatusIcon {
  private tray: Tray | null = null;
  private counts: Counts | null = null;
  /** Why the last look failed, or null when it worked (or none ran yet). */
  private failure: CheckFailure | null = null;
  /** When a look last worked, since sign-in. */
  private lastGood: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  /**
   * The last notification, kept so its click still opens Auto Apply (one
   * nobody holds can be collected and lose its click) and so a newer one
   * replaces it instead of piling up beside it.
   */
  private shown: Notification | null = null;
  /** Raised by stop(): a check that started before it keeps nothing it read. */
  private generation = 0;
  private readonly hooks: TrayHooks;

  constructor(hooks: TrayHooks) {
    this.hooks = hooks;
  }

  start() {
    if (!this.tray) {
      this.tray = new Tray(icon());
      this.tray.setToolTip("HireLoop");
      // On Windows a click opens the app; the menu is on the right click.
      if (process.platform === "win32") this.tray.on("click", () => this.hooks.open());
    }
    this.draw();
    if (!this.timer) this.timer = setInterval(() => void this.check(), EVERY_MS);
    void this.check();
  }

  /** Draws the menu again, as when the Swipe tab was turned on or off. */
  redraw() {
    this.draw();
  }

  /** Signed out: no more checks, no counts, no badge, and the last notification goes. */
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.generation++;
    this.counts = null;
    this.failure = null;
    this.lastGood = null;
    this.shown?.close();
    this.shown = null;
    if (process.platform === "darwin") app.setBadgeCount(0);
    this.draw();
  }

  /**
   * Looks now, as when the window comes forward or after a swipe. A call
   * while a look runs makes one more look after it, so a swipe or a
   * sign-in during a slow look is never left showing the old counts.
   */
  readonly check = oneAtATime(async () => {
    const generation = this.generation;
    let list: Parameters<typeof countsOf>[0] | null;
    try {
      list = await this.hooks.applications();
    } catch (e) {
      // Signed out meanwhile (a refused session stops the tray): nothing to show.
      if (generation !== this.generation) return;
      this.failure = e instanceof NetworkError ? "unreachable" : "error";
      this.draw();
      return;
    }
    if (!list || generation !== this.generation) return;
    const now = countsOf(list);
    const alert = alertFor(this.counts, now);
    this.counts = now;
    this.failure = null;
    this.lastGood = Date.now();
    if (process.platform === "darwin") app.setBadgeCount(now.needsYou);
    this.draw();
    if (alert && this.hooks.notify() && Notification.isSupported()) {
      this.shown?.close();
      const n = new Notification({ title: alert.title, body: alert.body, silent: false });
      n.on("click", () => this.hooks.openAutoApply());
      n.on("close", () => {
        if (this.shown === n) this.shown = null;
      });
      this.shown = n;
      n.show();
    }
  });

  get current(): Counts | null {
    return this.counts;
  }

  /**
   * Whether the last look couldn't reach the server, so the next chance to
   * look shouldn't wait (nothing reached the server). An error answer waits
   * as usual, so a failing server isn't called on every focus.
   */
  get unreachable(): boolean {
    return this.failure === "unreachable";
  }

  private draw() {
    if (!this.tray) return;
    const signedIn = this.timer !== null;
    const lines = statusLines(this.counts, this.failure, this.lastGood, clock);
    const items: Electron.MenuItemConstructorOptions[] = [
      { label: "Open HireLoop", click: () => this.hooks.open() },
      { type: "separator" },
    ];
    if (signedIn) {
      items.push(
        ...lines.map((label) => ({ label, enabled: false })),
        ...(this.hooks.swipe() ? [{ label: "Swipe on Matches", click: () => this.hooks.open("swipe") }] : []),
        { label: "Statistics", click: () => this.hooks.open("stats") },
        { label: "Open Auto Apply in Browser", click: () => this.hooks.openAutoApply() },
        { type: "separator" },
        {
          label: "Notify Me When Jobs Need Me",
          type: "checkbox",
          checked: this.hooks.notify(),
          click: (item) => this.hooks.setNotify(item.checked),
        },
        { type: "separator" },
      );
    } else {
      items.push({ label: "Signed out", enabled: false }, { type: "separator" });
    }
    const atLogin = this.hooks.openAtLogin();
    if (atLogin !== null) {
      items.push(
        {
          label: "Open at Login",
          type: "checkbox",
          checked: atLogin,
          click: (item) => {
            this.hooks.setOpenAtLogin(item.checked);
            this.draw();
          },
        },
        { type: "separator" },
      );
    }
    items.push({ label: "Quit HireLoop", role: "quit" });
    this.tray.setContextMenu(Menu.buildFromTemplate(items));
    this.tray.setToolTip(signedIn ? `HireLoop: ${lines.join(" · ")}` : "HireLoop");
  }
}

/** A look's time for the menu: the time of day, with the date when it wasn't today. */
function clock(ms: number): string {
  const at = new Date(ms);
  const time = at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (at.toDateString() === new Date().toDateString()) return time;
  return `${at.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

function icon() {
  const dir = path.join(__dirname, "tray");
  if (process.platform === "darwin") {
    const image = nativeImage.createFromPath(path.join(dir, "trayTemplate.png"));
    image.setTemplateImage(true);
    return image;
  }
  return nativeImage.createFromPath(path.join(dir, "tray.png"));
}
