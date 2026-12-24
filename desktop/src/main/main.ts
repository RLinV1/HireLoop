// HireLoop for Mac and Windows: the main process. It owns the window, the
// API session (tokens never reach a web page), the HireLoop tab's website
// view and the menu. desktop/CLAUDE.md has the rules.

import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeTheme,
  protocol,
  screen,
  session,
  shell,
  type IpcMainInvokeEvent,
} from "electron";
import { APPEARANCE_LABELS, APPEARANCES, backgroundFor, type Appearance } from "../core/appearance.ts";
import { AUTOSTART_FILE, autostartEntry, autostartOn } from "../core/autostart.ts";
import { ApiError, HireLoopApi, NetworkError, type Fetch } from "../core/api.ts";
import { validDatePosted } from "../core/date-posted.ts";
import { cleanFilters } from "../core/deck-filters.ts";
import { Freshness } from "../core/freshness.ts";
import { LogoCache } from "../core/logos.ts";
import { InvalidAddress, parseServerAddress } from "../core/server-address.ts";
import { guessWebAddress, isWebAddress, parseWebAddress } from "../core/web-address.ts";
import { reachable } from "../core/window-bounds.ts";
import { Channels, type AppState, type Result, type Tab, type WebStatus } from "../shared/ipc.ts";
import { APP_ORIGIN, APP_SCHEME, installGuards, isAppPage, lockToAppPages } from "./security.ts";
import { EncryptedSessionFile } from "./session-store.ts";
import { SettingsFile, writeAtomic } from "./settings.ts";
import { StatusIcon } from "./tray.ts";
import { Website } from "./website.ts";

// Tests and the packaged-build check run with their own data folder.
const dataDir = process.env.HIRELOOP_DESKTOP_USER_DATA;
if (dataDir) app.setPath("userData", path.resolve(dataDir));
const smoke = process.env.HIRELOOP_DESKTOP_SMOKE === "1";

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: false } },
]);

let win: BrowserWindow | null = null;
let settings: SettingsFile;
let store: EncryptedSessionFile;
let website: Website;
let api: HireLoopApi | null = null;
/** The deck's logos for this session (src/core/logos.ts), from the signed-in server only. */
const logos = new LogoCache((domain) => (api ? api.logo(domain) : Promise.resolve(null)));
let statusIcon: StatusIcon;
/** The looks the window coming to the front asks for: at most one per 30 s unless a swipe or a failed look came since. */
const focusLooks = new Freshness();
let shownOnce = false;

if (!smoke && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  installGuards();
  app.whenReady().then(start, (e) => {
    console.error(e);
    app.exit(1);
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" || smoke) app.quit();
});

let quitting = false;
app.on("before-quit", (e) => {
  // The last session write finishes first, so a sign-in just before quit is kept.
  if (quitting || !store) return;
  e.preventDefault();
  quitting = true;
  void store.flush().finally(() => app.quit());
});

app.on("activate", () => {
  if (app.isReady() && BrowserWindow.getAllWindows().length === 0) createWindow();
});

async function start() {
  settings = new SettingsFile(app.getPath("userData"));
  // View > Appearance, before any window: every page then reports this theme
  // (prefers-color-scheme), the app's screens and the website alike.
  nativeTheme.themeSource = settings.get().appearance;
  nativeTheme.on("updated", () => win?.setBackgroundColor(backgroundFor(nativeTheme.shouldUseDarkColors)));
  store = await EncryptedSessionFile.open(app.getPath("userData"));
  // The app's own network calls carry no cookies and keep no cache on disk.
  const apiSession = session.fromPartition("hireloop-api", { cache: false });
  apiSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  Website.configure();
  // Electron's own spell checker downloads dictionaries from Google (redirector.gvt1.com)
  // about half a minute after start, even when turned off, until its languages are empty.
  // The Mac's checker is the system's own.
  if (process.platform !== "darwin") {
    for (const ses of [session.defaultSession, apiSession, Website.session()]) {
      ses.setSpellCheckerLanguages([]);
      ses.setSpellCheckerEnabled(false);
    }
  }

  protocol.handle(APP_SCHEME, serveAppFile);

  apiFetch = apiSession.fetch.bind(apiSession) as unknown as Fetch;
  const saved = store.get();
  if (saved) api = makeApi(saved.apiAddress, apiFetch);

  registerIpc();
  buildMenu();
  // Windows shows notifications only for an app with this id (the installer's shortcut carries it).
  if (process.platform === "win32") app.setAppUserModelId("io.github.rlinv1.hireloop");
  statusIcon = new StatusIcon({
    // Signed out is null; an unreachable server or an error throws, so the tray says so.
    applications: async () => {
      if (!api || !store.get()) return null;
      return api.applications(await applicantId());
    },
    open: openApp,
    // With no website known yet, the HireLoop tab is where to find it.
    openAutoApply: () => void openAutoApply().catch(() => openApp("website")),
    notify: () => settings.get().notify,
    setNotify: (on) => settings.update({ notify: on }),
    swipe: () => swipeOn,
    openAtLogin: () => {
      if (!loginItems()) return null;
      if (process.platform === "linux") return linuxOpenAtLogin();
      return app.getLoginItemSettings(loginOptions()).openAtLogin;
    },
    setOpenAtLogin: (on) => {
      if (!loginItems()) return;
      if (process.platform === "linux") setLinuxOpenAtLogin(on);
      else app.setLoginItemSettings({ ...loginOptions(), openAtLogin: on });
    },
  });
  createWindow();
  if (!smoke) {
    statusIcon.start();
    if (!api?.signedIn) statusIcon.stop();
  }
  // Starting signed in looks at both (the tray now, the Swipe switch when the window asks for its state).
  if (api?.signedIn) focusLooks.looked(Date.now());
}

// Open at Login (the tray menu): only for the installed app. A copy run from a
// dev Electron or a test would register that Electron instead.
function loginItems(): boolean {
  return app.isPackaged && ["darwin", "win32", "linux"].includes(process.platform);
}

// On Linux, the desktop's own autostart folder (src/core/autostart.ts),
// read back each time like the other systems' login items. An AppImage is
// started from its own file (APPIMAGE), not the temporary folder it runs from.
function linuxAutostartPath(): string {
  return path.join(app.getPath("appData"), "autostart", AUTOSTART_FILE);
}

function linuxOpenAtLogin(): boolean {
  try {
    return autostartOn(readFileSync(linuxAutostartPath(), "utf8"));
  } catch {
    return false;
  }
}

function setLinuxOpenAtLogin(on: boolean) {
  const file = linuxAutostartPath();
  try {
    if (!on) {
      rmSync(file, { force: true });
      return;
    }
    const image = process.env.APPIMAGE;
    const entry = autostartEntry(image && path.isAbsolute(image) ? image : process.execPath);
    if (!entry) return;
    mkdirSync(path.dirname(file), { recursive: true });
    writeAtomic(file, entry);
  } catch (e) {
    console.error("Couldn't change Open at Login", e instanceof Error ? e.name : "error");
  }
}

/** On Windows the login start passes --hidden, so the app waits in the notification area. */
function loginOptions(): { args?: string[] } {
  return process.platform === "win32" ? { args: [HIDDEN_ARG] } : {};
}
const HIDDEN_ARG = "--hidden";

/** Brings the window forward (making it again on a Mac where it was closed), on a tab if given. */
function openApp(tab?: Tab) {
  if (!win) createWindow();
  const w = win!;
  if (w.isMinimized()) w.restore();
  maximizeIfPending();
  w.show();
  w.focus();
  if (!tab) return;
  if (w.webContents.isLoading()) w.webContents.once("did-finish-load", () => goTo(tab));
  else goTo(tab);
}

/** Opens the web app's Auto Apply page in the default browser, where the extension fills the queue. */
async function openAutoApply() {
  const web = webAddress();
  if (!web) throw new ApiError(0, "Open the HireLoop tab first, so the app knows your website's address.");
  await shell.openExternal(`${web}/auto-apply`);
}

let apiFetch: Fetch;

function makeApi(address: string, fetch: Fetch): HireLoopApi {
  return new HireLoopApi(address, {
    fetch,
    sessions: store.tokens(parseServerAddress(address)),
    onSignedOut: () => {
      logos.clear();
      void website.clear();
      statusIcon?.stop();
      win?.webContents.send(Channels.signedOut);
    },
  });
}

function createWindow() {
  const bounds = settings.get().bounds;
  // Where it was last, unless that is off every screen now (a monitor unplugged since).
  const place =
    bounds &&
    reachable(
      bounds,
      screen.getAllDisplays().map((d) => d.workArea),
    )
      ? bounds
      : null;
  win = new BrowserWindow({
    width: bounds?.width ?? 1200,
    height: bounds?.height ?? 820,
    x: place?.x,
    y: place?.y,
    minWidth: 760,
    minHeight: 560,
    title: "HireLoop",
    show: false,
    backgroundColor: backgroundFor(nativeTheme.shouldUseDarkColors),
    autoHideMenuBar: process.platform !== "darwin",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: process.platform === "darwin",
    },
  });
  lockToAppPages(win.webContents);
  website = new Website(win, (s: WebStatus) => win?.webContents.send(Channels.webStatus, s));
  website.setAddress(webAddress());
  // Started at login on Windows: the window waits until the tray icon opens it.
  const startHidden = process.argv.includes(HIDDEN_ARG) && !shownOnce;
  // Maximized when it was closed: maximized again (before showing, since that shows it on Windows).
  pendingMaximize = !!bounds && settings.get().maximized;
  win.once("ready-to-show", () => {
    if (!startHidden) {
      maximizeIfPending();
      win?.show();
    }
    shownOnce = true;
  });
  win.on("focus", () => {
    if (!api?.signedIn) return;
    // A look that couldn't reach the server tries again at the next chance; otherwise one look per 30 s is enough.
    if (statusIcon.unreachable) focusLooks.markStale();
    if (!focusLooks.due(Date.now())) return;
    if (!smoke) void statusIcon.check();
    void refreshSwipe();
  });
  win.on("close", () => {
    // The size it has when not maximized, and whether it was: a maximized
    // window comes back maximized, and its Restore goes back to that size.
    if (win && !win.isMinimized() && !win.isFullScreen()) {
      settings.update({ bounds: win.getNormalBounds(), maximized: win.isMaximized() });
    }
  });
  win.webContents.on("render-process-gone", (_e, details) => recoverWindow(details.reason));
  win.on("closed", () => {
    // On a Mac the app keeps running with no window: a later forced sign-out
    // must still be able to clear the website's session.
    website.dispose();
    win = null;
  });
  win.webContents.on("context-menu", (_e, params) => {
    if (!params.isEditable && !params.selectionText) return;
    const items: Electron.MenuItemConstructorOptions[] = params.isEditable
      ? [{ role: "cut" }, { role: "copy" }, { role: "paste" }, { type: "separator" }, { role: "selectAll" }]
      : [{ role: "copy" }];
    Menu.buildFromTemplate(items).popup({ window: win ?? undefined });
  });
  void win.loadURL(`${APP_ORIGIN}/index.html`);
  if (smoke) {
    const timer = setTimeout(() => {
      console.error("HireLoop desktop smoke check: the window never said it was ready");
      app.exit(1);
    }, 60_000);
    ipcMain.once(Channels.ready, () => {
      clearTimeout(timer);
      console.log(
        `HireLoop desktop ready (${app.getVersion()}, ${process.platform} ${process.arch}, session ${store.kept ? "kept" : "in memory"})`,
      );
      app.exit(0);
    });
  }
}

let pendingMaximize = false;
function maximizeIfPending() {
  if (pendingMaximize) win?.maximize();
  pendingMaximize = false;
}

/** When the window's page last crashed and was loaded again. */
let lastRecovery = 0;

/**
 * The window's page crashed or was killed: it loads again, signed in as
 * before (the session is the main process's). A page that crashes again
 * within a minute is left as it is, so a crash at start can't loop.
 */
function recoverWindow(reason: string) {
  if (!win || reason === "clean-exit") return;
  const now = Date.now();
  if (now - lastRecovery < 60_000) {
    console.error(`HireLoop's window stopped again (${reason}); not reloading`);
    return;
  }
  lastRecovery = now;
  console.error(`HireLoop's window stopped (${reason}); loading it again`);
  // The website view sits over the page until the reloaded page asks for it.
  website.hide();
  void win.loadURL(`${APP_ORIGIN}/index.html`);
}

/** Serves the window's own files from the app's renderer folder, and nothing outside it. */
async function serveAppFile(request: Request): Promise<Response> {
  const root = path.join(__dirname, "renderer");
  const notFound = () => new Response("Not found", { status: 404 });
  try {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    const file = path.resolve(root, rel);
    if (url.host !== "app" || !file.startsWith(root + path.sep)) return notFound();
    const body = await readFile(file);
    return new Response(body, {
      headers: {
        "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream",
        "Content-Security-Policy": CSP,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}

const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function webAddress(): string | null {
  const s = settings.get();
  if (s.webAddress) return s.webAddress;
  return guessedWeb;
}
let guessedWeb: string | null = null;

function appState(): AppState {
  const saved = store.get();
  const s = settings.get();
  return {
    signedIn: !!saved && !!api && api.signedIn,
    email: saved?.email ?? null,
    apiAddress: saved?.apiAddress ?? s.apiAddress,
    webAddress: webAddress(),
    datePosted: s.datePosted,
    filters: s.filters,
    sessionKept: store.kept,
    platform: process.platform,
    version: app.getVersion(),
    swipe: swipeOn,
  };
}

/** The experimental Swipe tab's switch as last read; shown until the server says otherwise. */
let swipeOn = true;

/**
 * Reads the website's Settings > Experimental Features > Swipe and, when it
 * changed, redraws the Go menu and the tray and tells the window. Read after
 * sign-in, at start, when the window comes back to the front and when the
 * HireLoop tab's website is left, where the applicant turns it on or off.
 */
async function refreshSwipe() {
  if (!api || !store.get()) return;
  let on: boolean | null;
  try {
    on = await api.swipeDeck(await applicantId());
  } catch {
    return; // Offline or signed out: keep what was shown.
  }
  const next = on ?? true;
  if (next === swipeOn) return;
  swipeOn = next;
  buildMenu();
  statusIcon.redraw();
  win?.webContents.send(Channels.swipe, swipeOn);
}

// --- IPC ---

/** Only the app's own page may call; every argument is checked for shape. */
function handle<A, T>(channel: string, fn: (args: A) => Promise<T> | T) {
  ipcMain.handle(channel, async (event: IpcMainInvokeEvent, args: A) => {
    if (!event.senderFrame || !isAppPage(event.senderFrame.url) || event.sender !== win?.webContents) {
      throw new Error("Refused");
    }
    return fn((args ?? {}) as A);
  });
}

async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    if (e instanceof NetworkError) return { ok: false, status: 0, message: e.message, network: true };
    if (e instanceof ApiError) return { ok: false, status: e.status, message: e.message };
    if (e instanceof InvalidAddress) return { ok: false, status: 0, message: e.message };
    console.error(e);
    return { ok: false, status: 0, message: "Something went wrong. Try again." };
  }
}

const text = (v: unknown, max = 2048) => (typeof v === "string" && v.length <= max ? v : null);

async function applicantId(): Promise<string> {
  const saved = store.get();
  if (!api || !saved) throw new ApiError(401, "Signed out. Sign in again.");
  if (saved.applicantId) return saved.applicantId;
  const me = await api.me();
  const now = store.get();
  if (now) store.set({ ...now, applicantId: me.id, email: me.email ?? now.email });
  return me.id;
}

async function refreshWebsiteGuess() {
  if (!api) return;
  try {
    const config = await api.config();
    guessedWeb = guessWebAddress(config.web_url, api.base);
    website.setAddress(webAddress());
  } catch {
    // Offline: the tab says so when it is opened.
  }
}

function registerIpc() {
  handle(Channels.state, () => {
    if (api && !guessedWeb) void refreshWebsiteGuess();
    if (api) void refreshSwipe();
    return appState();
  });

  handle<{ address: unknown; email: unknown; password: unknown }, Result<AppState>>(Channels.signIn, (a) =>
    attempt(async () => {
      const address = text(a.address);
      const email = text(a.email, 320);
      const password = text(a.password, 1024);
      if (!address || !email || !password) throw new ApiError(0, "Enter the address, your email and your password.");
      const parsed = parseServerAddress(address);
      // A new sign-in replaces any old session, and the website's with it.
      // The tray stops first so it never compares the new account's counts
      // with the old one's and notifies for the wrong account.
      statusIcon.stop();
      if (api) await api.signOut();
      store.set(null);
      logos.clear();
      await website.clear();
      const next = makeApi(parsed, apiFetch);
      const config = await next.config().catch(() => null);
      await next.signIn(email, password);
      api = next;
      const me = await next.me();
      if (me.account_type === "company") {
        await next.signOut();
        api = null;
        throw new ApiError(403, "Only applicant accounts can use the HireLoop app.");
      }
      const saved = store.get();
      if (saved) store.set({ ...saved, applicantId: me.id, email: me.email ?? email });
      settings.update({ apiAddress: parsed });
      guessedWeb = guessWebAddress(config?.web_url, parsed);
      website.setAddress(webAddress());
      swipeOn = (await next.swipeDeck(me.id).catch(() => null)) ?? true;
      buildMenu();
      statusIcon.start();
      focusLooks.looked(Date.now());
      return appState();
    }),
  );

  handle(Channels.signOut, async () => {
    await api?.signOut();
    store.set(null);
    api = null;
    statusIcon.stop();
    focusLooks.reset();
    logos.clear();
    await website.clear();
    return appState();
  });

  handle<{ postedWithin: unknown; filters: unknown }, unknown>(Channels.matches, (a) =>
    attempt(async () =>
      api!.matches(await applicantId(), 20, validDatePosted(a.postedWithin), cleanFilters(a.filters)),
    ),
  );
  // A swipe right and its Undo change the queue the tray counts, so it looks again.
  const jobCall =
    (fn: (id: string, job: string) => Promise<unknown>, queueChanged = false) =>
    (a: { jobId: unknown }) =>
      attempt(async () => {
        const job = text(a.jobId, 200);
        if (!job) throw new ApiError(0, "That job isn't valid.");
        const value = await fn(await applicantId(), job);
        // Any swipe or Undo: the next time the window comes forward looks again.
        focusLooks.markStale();
        if (queueChanged && !smoke) void statusIcon.check();
        return value ?? null;
      });
  handle(
    Channels.queue,
    jobCall((id, job) => api!.queue(id, job), true),
  );
  handle(
    Channels.dequeue,
    jobCall((id, job) => api!.dequeue(id, job), true),
  );
  handle(
    Channels.pass,
    jobCall((id, job) => api!.pass(id, job)),
  );
  handle(
    Channels.unpass,
    jobCall((id, job) => api!.unpass(id, job)),
  );
  handle(Channels.applications, () => attempt(async () => api!.applications(await applicantId())));
  handle<{ domain: unknown }, string | null>(Channels.logo, async (a) => {
    const domain = text(a.domain, 253);
    if (!domain || !api) return null;
    return logos.get(domain);
  });

  handle<{ days: unknown }, void>(Channels.setDatePosted, (a) => {
    settings.update({ datePosted: validDatePosted(a.days) });
  });

  handle(Channels.filterOptions, () =>
    attempt(async () => {
      if (!api) throw new ApiError(401, "Signed out. Sign in again.");
      return api.filterOptions();
    }),
  );

  handle<{ filters: unknown }, unknown>(Channels.setFilters, (a) => {
    settings.update({ filters: cleanFilters(a.filters) });
    return settings.get().filters;
  });

  handle<{ show: unknown }, WebStatus>(Channels.showWebsite, (a) => {
    if (a.show !== true) {
      // Leaving the website, where Settings > Experimental Features turns Swipe on or off.
      void refreshSwipe();
      return website.hide();
    }
    if (website.current.phase === "failed") website.retry();
    return website.show();
  });

  handle<{ address: unknown }, Result<WebStatus>>(Channels.setWebAddress, (a) =>
    attempt(async () => {
      const typed = text(a.address);
      if (!typed) throw new InvalidAddress("Enter your HireLoop website's address, such as http://192.168.1.20:3000.");
      const parsed = parseWebAddress(typed);
      settings.update({ webAddress: parsed });
      website.setAddress(parsed);
      website.retry();
      return website.show();
    }),
  );

  handle<{ url: unknown }, void>(Channels.openPosting, (a) => {
    const url = text(a.url);
    if (url && isWebAddress(url)) void shell.openExternal(url);
  });

  handle(Channels.openAutoApply, () =>
    attempt(async () => {
      await openAutoApply();
      return null;
    }),
  );
}

// --- menu ---

function goTo(tab: Tab) {
  win?.webContents.send(Channels.goTo, tab);
}

/** View > Appearance: sets the theme every page in the app reports, and keeps it. */
function setAppearance(appearance: Appearance) {
  nativeTheme.themeSource = appearance;
  settings.update({ appearance });
  buildMenu();
}

function buildMenu() {
  const mac = process.platform === "darwin";
  const appearance = settings.get().appearance;
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(mac ? [{ role: "appMenu" as const }] : []),
    { role: "fileMenu" },
    { role: "editMenu" },
    {
      label: "Go",
      submenu: [
        { label: "HireLoop", accelerator: "CmdOrCtrl+1", click: () => goTo("website") },
        ...(swipeOn ? [{ label: "Swipe", accelerator: "CmdOrCtrl+2", click: () => goTo("swipe") }] : []),
        { label: "Statistics", accelerator: "CmdOrCtrl+3", click: () => goTo("stats") },
        { type: "separator" },
        { label: "Reload Website", accelerator: "CmdOrCtrl+R", click: () => website.reload() },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        {
          label: "Appearance",
          submenu: APPEARANCES.map((value) => ({
            label: APPEARANCE_LABELS[value],
            type: "radio" as const,
            checked: appearance === value,
            click: () => setAppearance(value),
          })),
        },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        {
          label: "HireLoop on GitHub",
          click: () => void shell.openExternal("https://github.com/RLinV1/HireLoop"),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
