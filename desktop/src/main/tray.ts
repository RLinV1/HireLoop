// The menu bar (Mac) or notification area (Windows) icon, and the
// background check behind it. While signed in to the website, the app looks
// at the queue's counts when it starts, every ten minutes (sooner after a
// look that failed, ../core/retry.ts) and when its window
// comes forward. The icon's menu shows how many jobs are queued and how
// many need the applicant, the Mac's Dock icon shows the second as a
// badge, and a notification says so when that number goes up (it can be
// turned off in the menu). When a look fails, the menu says the server
// couldn't be reached and when the counts are from, until a look works.
// It reads only the user's own server.

import path from "node:path";
import { app, Menu, Notification, Tray, nativeImage } from "electron";
import { alertFor, statusLines, type CheckFailure, type Counts } from "../core/alerts.ts";
import { oneAtATime } from "../core/one-at-a-time.ts";
import { nextLook } from "../core/retry.ts";

export class Unreachable extends Error {}

export interface TrayHooks {
  /** The queue's counts, or null when signed out. Throws when the server can't be reached or fails. */
  counts(): Promise<Counts | null>;
  open(): void;
  openAutoApply(): void;
  notify(): boolean;
  setNotify(on: boolean): void;
  /** Null where the system has no login items the app can set (Linux). */
  openAtLogin(): boolean | null;
  setOpenAtLogin(on: boolean): void;
}

export class StatusIcon {
  private tray: Tray | null = null;
  private signedIn = false;
  private counts: Counts | null = null;
  /** Why the last look failed, or null when it worked (or none ran yet). */
  private failure: CheckFailure | null = null;
  /** When a look last worked, since sign-in. */
  private lastGood: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private failures = 0;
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
    this.running = true;
    void this.check();
  }

  /** No website: no more checks, no counts, no badge, and the last notification goes. */
  stop() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.generation++;
    this.forget();
  }

  private forget() {
    this.signedIn = false;
    this.counts = null;
    this.failure = null;
    this.failures = 0;
    this.lastGood = null;
    this.shown?.close();
    this.shown = null;
    if (process.platform === "darwin") app.setBadgeCount(0);
    this.draw();
  }

  /**
   * Looks now, as when the window comes forward or after a sign-in. A call
   * while a look runs makes one more look after it, so a
   * sign-in during a slow look is never left showing the old counts.
   */
  readonly check = oneAtATime(async () => {
    await this.look();
    this.schedule();
  });

  private schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = this.running ? setTimeout(() => void this.check(), nextLook(this.failures)) : null;
  }

  private async look() {
    const generation = this.generation;
    let now: Counts | null;
    try {
      now = await this.hooks.counts();
    } catch (e) {
      if (generation !== this.generation) return;
      this.failure = e instanceof Unreachable ? "unreachable" : "error";
      this.failures++;
      this.draw();
      return;
    }
    if (generation !== this.generation) return;
    if (!now) return this.forget();
    this.signedIn = true;
    const alert = alertFor(this.counts, now);
    this.counts = now;
    this.failure = null;
    this.failures = 0;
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
  }

  get isSignedIn(): boolean {
    return this.signedIn;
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
    const signedIn = this.signedIn || this.failure !== null;
    const lines = statusLines(this.counts, this.failure, this.lastGood, clock);
    const items: Electron.MenuItemConstructorOptions[] = [
      { label: "Open HireLoop", click: () => this.hooks.open() },
      { type: "separator" },
    ];
    if (signedIn) {
      items.push(
        ...lines.map((label) => ({ label, enabled: false })),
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
