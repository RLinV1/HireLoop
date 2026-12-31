// The HireLoop website, filling the app's window, so the app looks as the
// website does with no copy here. The view:
// - stays on the website's origin (scheme, host and port); any other link,
//   new window or redirect opens in the default browser instead;
// - has its own cookie jar (the website's own sign-in), apart from the
//   user's browser; changing the server clears it;
// - runs sandboxed with no preload, no Node and no permissions but writing
//   to the clipboard (the website's Copy buttons);
// - refuses any certificate error (Electron's default; nothing here
//   overrides it);
// - spell-checks with the Mac's own checker only: on Windows and Linux,
//   Electron's checker downloads its dictionaries from Google, so it is off.

import {
  BrowserWindow,
  Menu,
  WebContentsView,
  dialog,
  session,
  shell,
  type Session as ElectronSession,
} from "electron";
import { isMailLink, isWebAddress, sameSite } from "../core/web-address.ts";
import { isProviderSignIn } from "../core/web-sign-in.ts";
import type { FindQuery, Found, WebStatus } from "../shared/ipc.ts";
import { canKeep } from "./keeps-secrets.ts";

const START_PAGE = "/go-home";
export const FIND_BAR_HEIGHT = 48;

export class Website {
  private finding = false;
  private view: WebContentsView | null = null;
  private status: WebStatus = { phase: "none", address: null };
  private readonly win: BrowserWindow;
  private readonly report: (s: WebStatus) => void;
  private readonly moved: (url: string) => void;
  private readonly signInOutside: (address: string) => void;
  private readonly found: (f: Found) => void;

  constructor(
    win: BrowserWindow,
    report: (s: WebStatus) => void,
    moved: (url: string) => void,
    signInOutside: (address: string) => void,
    found: (f: Found) => void,
  ) {
    this.win = win;
    this.report = report;
    this.moved = moved;
    this.signInOutside = signInOutside;
    this.found = found;
    win.on("resize", () => this.layout());
  }

  static partition(): string {
    return canKeep() ? "persist:hireloop-website" : "hireloop-website";
  }

  static session(): ElectronSession {
    return session.fromPartition(Website.partition());
  }

  /** Sets up the website's session once: permissions. */
  static configure() {
    const ses = Website.session();
    ses.setPermissionRequestHandler((_wc, permission, callback) =>
      callback(permission === "clipboard-sanitized-write"),
    );
    ses.setPermissionCheckHandler((_wc, permission) => permission === "clipboard-sanitized-write");
  }

  static async clear() {
    const ses = Website.session();
    await ses.clearStorageData();
    await ses.clearCache();
    await ses.clearAuthCache();
  }

  get current(): WebStatus {
    return this.status;
  }

  open(address: string, page = START_PAGE) {
    this.destroyView();
    this.createView(address, page);
  }

  close() {
    this.destroyView();
    this.set({ phase: "none", address: null });
  }

  go(page: string) {
    if (this.view && this.status.address)
      void this.view.webContents.loadURL(`${this.status.address}${page}`).catch(() => {});
  }

  reload() {
    if (this.view) this.view.webContents.reload();
    else if (this.status.address) this.open(this.status.address);
  }

  back() {
    this.view?.webContents.navigationHistory.goBack();
  }

  forward() {
    this.view?.webContents.navigationHistory.goForward();
  }

  zoom(step: -1 | 0 | 1) {
    const wc = this.view?.webContents;
    if (wc) wc.setZoomLevel(step === 0 ? 0 : wc.getZoomLevel() + step * 0.5);
  }

  /** Makes room for the find bar above the website. False with no website on screen. */
  openFind(): boolean {
    if (!this.view || this.status.phase !== "shown") return false;
    this.finding = true;
    this.layout();
    return true;
  }

  find({ text, next, forward }: FindQuery) {
    const wc = this.view?.webContents;
    if (!wc || !this.finding) return;
    if (text) wc.findInPage(text, { forward, findNext: !next });
    else {
      wc.stopFindInPage("clearSelection");
      this.found({ at: 0, of: 0 });
    }
  }

  closeFind() {
    if (!this.finding) return;
    this.finding = false;
    this.layout();
    this.view?.webContents.stopFindInPage("keepSelection");
    this.view?.webContents.focus();
  }

  private createView(address: string, page: string) {
    const view = new WebContentsView({
      webPreferences: {
        partition: Website.partition(),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webviewTag: false,
        navigateOnDragDrop: false,
        safeDialogs: true,
        spellcheck: process.platform === "darwin",
      },
    });
    this.view = view;
    const wc = view.webContents;
    const leave = (url: string) => {
      if (isProviderSignIn(url)) this.signInOutside(address);
      else if (isWebAddress(url) || isMailLink(url)) void shell.openExternal(url);
    };
    wc.setWindowOpenHandler(({ url }) => {
      if (sameSite(url, address)) void wc.loadURL(url);
      else leave(url);
      return { action: "deny" };
    });
    const guard = (e: { preventDefault(): void; url: string; isMainFrame: boolean }) => {
      if (!e.isMainFrame || sameSite(e.url, address)) return;
      e.preventDefault();
      leave(e.url);
    };
    wc.on("will-navigate", guard);
    wc.on("will-redirect", guard);
    wc.on("did-fail-load", (_e, code, description, url, isMainFrame) => {
      // -3 is a navigation the guard above stopped; not a failure.
      if (!isMainFrame || code === -3) return;
      this.destroyView();
      this.set({
        phase: "failed",
        address,
        message: `Couldn't open your HireLoop website at ${address} (${description || code}). Check it's running, or enter its address.`,
      });
      void url;
    });
    // The website's page crashed or was killed (out of memory, say): the
    // window says so and Open HireLoop loads it fresh, instead of a blank view.
    wc.on("render-process-gone", (_e, details) => {
      if (this.view !== view || details.reason === "clean-exit") return;
      this.destroyView();
      this.set({
        phase: "failed",
        address,
        message: `Your HireLoop website stopped working (${details.reason}). Press Open HireLoop to load it again.`,
      });
    });
    wc.on("will-prevent-unload", (e) => {
      const answer = dialog.showMessageBoxSync(this.win, {
        type: "question",
        message: "Leave without saving?",
        detail: "You have unsaved changes on this page.",
        buttons: ["Leave", "Stay"],
        defaultId: 1,
        cancelId: 1,
      });
      if (answer === 0) e.preventDefault();
    });
    wc.on("did-finish-load", () => {
      if (this.view !== view) return;
      this.attach();
      if (this.status.phase !== "shown") this.set({ phase: "shown", address });
    });
    wc.on("found-in-page", (_e, r) => {
      if (this.finding && r.finalUpdate) this.found({ at: r.activeMatchOrdinal, of: r.matches });
    });
    wc.on("did-navigate", (_e, url) => this.moved(url));
    wc.once("did-navigate", (_e, _url, code) => {
      if (page !== START_PAGE && code >= 400) void wc.loadURL(`${address}${START_PAGE}`).catch(() => {});
    });
    wc.on("did-navigate-in-page", (_e, url, isMainFrame) => {
      if (isMainFrame) this.moved(url);
    });
    wc.on("context-menu", (_e, params) => {
      const items: Electron.MenuItemConstructorOptions[] = [];
      if (params.linkURL && isWebAddress(params.linkURL)) {
        items.push({ label: "Open Link in Browser", click: () => void shell.openExternal(params.linkURL) });
        items.push({ type: "separator" });
      }
      if (params.isEditable) {
        items.push({ role: "cut" }, { role: "copy" }, { role: "paste" }, { type: "separator" }, { role: "selectAll" });
      } else if (params.selectionText) {
        items.push({ role: "copy" });
      }
      items.push(
        { type: "separator" },
        { label: "Back", enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      );
      items.push({ label: "Reload", click: () => wc.reload() });
      Menu.buildFromTemplate(items).popup({ window: this.win });
    });
    this.set({ phase: "loading", address });
    void wc.loadURL(`${address}${page}`).catch(() => {
      // did-fail-load reports it.
    });
  }

  private attach() {
    if (!this.view || this.win.isDestroyed()) return;
    if (!this.win.contentView.children.includes(this.view)) this.win.contentView.addChildView(this.view);
    this.layout();
    this.view.webContents.focus();
  }

  /** The window closed: its page goes too, so nothing later touches the destroyed window. */
  dispose() {
    this.destroyView();
  }

  private detach() {
    if (!this.view || this.win.isDestroyed()) return;
    if (this.win.contentView.children.includes(this.view)) this.win.contentView.removeChildView(this.view);
  }

  private destroyView() {
    this.finding = false;
    if (!this.view) return;
    this.detach();
    const wc = this.view.webContents;
    this.view = null;
    if (!wc.isDestroyed()) wc.close();
  }

  private layout() {
    if (!this.view) return;
    const [width, height] = this.win.getContentSize();
    const top = this.finding ? FIND_BAR_HEIGHT : 0;
    this.view.setBounds({ x: 0, y: top, width, height: Math.max(0, height - top) });
  }

  private set(s: WebStatus) {
    this.status = s;
    this.report(s);
  }
}
