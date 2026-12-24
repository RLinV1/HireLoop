// The HireLoop tab: the HireLoop website itself, in a view under the
// window's top bar, so every page the web app has is in the app with no
// copy here. The view:
// - stays on the website's origin (scheme, host and port); any other link,
//   new window or redirect opens in the default browser instead;
// - has its own cookie jar (the website's own sign-in), apart from the app's
//   API session and from the user's browser; Sign out clears it;
// - runs sandboxed with no preload, no Node and no permissions but writing
//   to the clipboard (the website's Copy buttons);
// - refuses any certificate error (Electron's default; nothing here
//   overrides it);
// - spell-checks with the Mac's own checker only: on Windows and Linux,
//   Electron's checker downloads its dictionaries from Google, so it is off.

import { BrowserWindow, Menu, WebContentsView, session, shell, type Session as ElectronSession } from "electron";
import { isWebAddress, sameSite } from "../core/web-address.ts";
import { TOP_BAR_HEIGHT, type WebStatus } from "../shared/ipc.ts";

export const WEBSITE_PARTITION = "persist:hireloop-website";

export class Website {
  private view: WebContentsView | null = null;
  private address: string | null = null;
  private shown = false;
  private status: WebStatus = { phase: "hidden", address: null };
  private readonly win: BrowserWindow;
  private readonly report: (s: WebStatus) => void;

  constructor(win: BrowserWindow, report: (s: WebStatus) => void) {
    this.win = win;
    this.report = report;
    win.on("resize", () => this.layout());
  }

  static session(): ElectronSession {
    return session.fromPartition(WEBSITE_PARTITION);
  }

  /** Sets up the website's session once: permissions and the context menu. */
  static configure() {
    const ses = Website.session();
    ses.setPermissionRequestHandler((_wc, permission, callback) =>
      callback(permission === "clipboard-sanitized-write"),
    );
    ses.setPermissionCheckHandler((_wc, permission) => permission === "clipboard-sanitized-write");
  }

  get current(): WebStatus {
    return this.status;
  }

  /** Points the tab at a website; the next show() loads it. */
  setAddress(address: string | null) {
    if (address === this.address) return;
    this.address = address;
    this.destroyView();
    this.status = { phase: this.shown ? "loading" : "hidden", address };
    if (this.shown) this.show();
  }

  show(): WebStatus {
    this.shown = true;
    if (!this.address) {
      this.set({
        phase: "failed",
        address: null,
        message: "Your HireLoop server didn't name its website. Enter its address.",
      });
      return this.status;
    }
    if (this.status.phase === "failed") return this.status;
    if (!this.view) this.createView(this.address);
    else if (this.status.phase === "shown") this.attach();
    return this.status;
  }

  hide(): WebStatus {
    this.shown = false;
    this.detach();
    if (this.status.phase === "shown") this.status = { ...this.status, phase: "hidden" };
    return this.status;
  }

  /** Tries the address again, as after Try again. */
  retry() {
    this.destroyView();
    this.status = { phase: "loading", address: this.address };
    if (this.shown) this.show();
  }

  reload() {
    this.view?.webContents.reload();
  }

  /** Signs the website out: its cookies, storage and cache go, and the view with them. */
  async clear() {
    this.destroyView();
    this.status = { phase: "hidden", address: this.address };
    const ses = Website.session();
    await ses.clearStorageData();
    await ses.clearCache();
  }

  private createView(address: string) {
    const view = new WebContentsView({
      webPreferences: {
        partition: WEBSITE_PARTITION,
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
      if (isWebAddress(url)) void shell.openExternal(url);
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
    // tab says so and Try again loads it fresh, instead of a blank view.
    wc.on("render-process-gone", (_e, details) => {
      if (this.view !== view || details.reason === "clean-exit") return;
      this.destroyView();
      this.set({
        phase: "failed",
        address,
        message: `Your HireLoop website stopped working (${details.reason}). Press Open to load it again.`,
      });
    });
    wc.on("did-finish-load", () => {
      if (this.view !== view) return;
      if (this.status.phase !== "shown") this.set({ phase: "shown", address });
      if (this.shown) this.attach();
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
    void wc.loadURL(address).catch(() => {
      // did-fail-load reports it.
    });
  }

  private attach() {
    if (!this.view || !this.shown) return;
    if (!this.win.contentView.children.includes(this.view)) this.win.contentView.addChildView(this.view);
    this.layout();
  }

  /** The window closed: its page goes too, so clear() later never touches the destroyed window. */
  dispose() {
    this.destroyView();
  }

  private detach() {
    if (!this.view || this.win.isDestroyed()) return;
    if (this.win.contentView.children.includes(this.view)) this.win.contentView.removeChildView(this.view);
  }

  private destroyView() {
    if (!this.view) return;
    this.detach();
    const wc = this.view.webContents;
    this.view = null;
    if (!wc.isDestroyed()) wc.close();
  }

  private layout() {
    if (!this.view) return;
    const [width, height] = this.win.getContentSize();
    this.view.setBounds({ x: 0, y: TOP_BAR_HEIGHT, width, height: Math.max(0, height - TOP_BAR_HEIGHT) });
  }

  private set(s: WebStatus) {
    this.status = s;
    this.report(s);
  }
}
