// HireLoop for Mac, Windows and Linux: the main process. It owns the window, the
// website view that fills it, the tray icon and the menu. desktop/CLAUDE.md has the rules.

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
import { parseCounts, type Counts } from "../core/alerts.ts";
import { Freshness } from "../core/freshness.ts";
import { lastPageOf, startPageAt } from "../core/last-page.ts";
import { InvalidAddress, addressCandidates, parseServerAddress } from "../core/server-address.ts";
import { pathOnSite } from "../core/web-address.ts";
import { LINK_SCHEME, WebSignIn } from "../core/web-sign-in.ts";
import { reachable } from "../core/window-bounds.ts";
import { Channels, type AppState, type FindQuery, type WebStatus } from "../shared/ipc.ts";
import { APP_ORIGIN, APP_SCHEME, installGuards, isAppPage, lockToAppPages } from "./security.ts";
import { canKeep, checkKeeping } from "./keeps-secrets.ts";
import { SettingsFile, writeAtomic } from "./settings.ts";
import { StatusIcon, Unreachable } from "./tray.ts";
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
let website: Website | null = null;
let statusIcon: StatusIcon;
/** The looks the window coming to the front asks for: at most one per 30 s unless a failed look came since. */
const focusLooks = new Freshness();
let shownOnce = false;
const webSignIn = new WebSignIn();

if (!smoke && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_e, argv) => {
    finishSignIn(argv);
    if (app.isReady() && settings) openApp();
  });
  app.on("open-url", (e, url) => {
    e.preventDefault();
    if (app.isReady()) openApp();
    finishSignIn([url]);
  });
  if (app.isPackaged && !smoke) app.setAsDefaultProtocolClient(LINK_SCHEME);
  installGuards();
  app.whenReady().then(start, (e) => {
    console.error(e);
    app.exit(1);
  });
}

app.on("window-all-closed", () => {
  if (smoke || (process.platform !== "darwin" && !statusIcon?.inTray)) app.quit();
});

app.on("activate", () => {
  if (app.isReady() && BrowserWindow.getAllWindows().length === 0) createWindow();
});

function finishSignIn(args: string[]) {
  const page = webSignIn.finish(args, settings?.get().webAddress ?? null);
  if (page) website?.go(page);
}

async function start() {
  settings = new SettingsFile(app.getPath("userData"));
  // View > Appearance, before any window: every page then reports this theme
  // (prefers-color-scheme), the app's screens and the website alike.
  nativeTheme.themeSource = settings.get().appearance;
  nativeTheme.on("updated", () => win?.setBackgroundColor(backgroundFor(nativeTheme.shouldUseDarkColors)));
  await checkKeeping();
  rmSync(path.join(app.getPath("userData"), "session.bin"), { force: true });
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  Website.configure();
  // Electron's own spell checker downloads dictionaries from Google (redirector.gvt1.com)
  // about half a minute after start, even when turned off, until its languages are empty.
  // The Mac's checker is the system's own.
  if (process.platform !== "darwin") {
    for (const ses of [session.defaultSession, Website.session()]) {
      ses.setSpellCheckerLanguages([]);
      ses.setSpellCheckerEnabled(false);
    }
  }

  protocol.handle(APP_SCHEME, serveAppFile);

  registerIpc();
  buildMenu();
  // Windows shows notifications only for an app with this id (the installer's shortcut carries it).
  if (process.platform === "win32") app.setAppUserModelId("io.github.rlinv1.hireloop");
  statusIcon = new StatusIcon({
    counts: readCounts,
    open: openApp,
    openAutoApply: () => void openAutoApply(),
    back: () => {
      const { phase, address } = website?.current ?? {};
      if (phase === "failed" && address) website?.open(address);
    },
    notify: () => settings.get().notify,
    setNotify: (on) => settings.update({ notify: on }),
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
  const address = settings.get().webAddress;
  if (address && !smoke) statusIcon.start();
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
    const entry = autostartEntry(image && path.isAbsolute(image) ? image : process.execPath, [HIDDEN_ARG]);
    if (!entry) return;
    mkdirSync(path.dirname(file), { recursive: true });
    writeAtomic(file, entry);
  } catch (e) {
    console.error("Couldn't change Open at Login", e instanceof Error ? e.name : "error");
  }
}

/** On Windows and Linux the login start passes --hidden, so the app waits in the notification area; a Mac says so itself (startedAtLogin). */
function loginOptions(): { args?: string[] } {
  return process.platform === "win32" ? { args: [HIDDEN_ARG] } : {};
}
const HIDDEN_ARG = "--hidden";

function startedAtLogin(): boolean {
  if (process.argv.includes(HIDDEN_ARG)) return true;
  return process.platform === "darwin" && loginItems() && app.getLoginItemSettings().wasOpenedAtLogin;
}

/** Brings the window forward (making it again on a Mac where it was closed). */
function openApp() {
  if (!win) createWindow();
  const w = win!;
  if (w.isMinimized()) w.restore();
  maximizeIfPending();
  w.show();
  w.focus();
}

/** Opens the website's Auto Apply page in the default browser, where the extension fills the queue. */
async function openAutoApply() {
  const web = settings.get().webAddress;
  if (web) await shell.openExternal(`${web}/auto-apply`);
  else openApp();
}

const TIMEOUT_MS = 15_000;

async function ask(address: string, route: string): Promise<Response> {
  try {
    return await Website.session().fetch(`${address}${route}`, {
      credentials: "include",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new Unreachable(`Couldn't reach ${address}. Check the address and that HireLoop is running.`);
  }
}

async function readCounts(): Promise<Counts | null> {
  const address = settings.get().webAddress;
  if (!address) return null;
  const res = await ask(address, "/api/auto-apply-counts");
  if (res.status === 401) return null;
  const counts = res.ok ? parseCounts(await res.json()) : null;
  if (!counts) throw new Error(`The website answered ${res.status}`);
  return counts;
}

async function isHireLoop(address: string): Promise<boolean> {
  const res = await ask(address, "/api/session");
  const body: unknown = res.ok ? await res.json().catch(() => null) : null;
  return typeof (body as { signed_in?: unknown } | null)?.signed_in === "boolean";
}

function look() {
  if (smoke) return;
  focusLooks.looked(Date.now());
  void statusIcon.check();
}

/** The website moved to another page: a sign-in or sign-out there shows on the tray at once. */
function onMoved(url: string) {
  const web = settings.get().webAddress;
  if (!web) return;
  // The page as the website names it, under the site's own path when it has one.
  const page = pathOnSite(url, web);
  const lastPage = lastPageOf(url, web);
  if (lastPage !== settings.get().lastPage) settings.update({ lastPage });
  if (!statusIcon.isSignedIn || page === "/login" || page === "/") look();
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
  website = new Website(
    win,
    (s: WebStatus) => {
      win?.webContents.send(Channels.status, s);
      if (s.phase === "failed") look();
    },
    onMoved,
    (address) => void shell.openExternal(webSignIn.start(address)),
    (found) => win?.webContents.send(Channels.found, found),
  );
  // Started at login: the window waits until the tray icon opens it.
  // With no server saved there is no tray icon (createTray waits for one), so
  // a hidden start would leave the app running with nothing on screen.
  const startHidden = startedAtLogin() && !shownOnce && !!settings.get().webAddress;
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
    if (smoke || !settings.get().webAddress) return;
    // A look that couldn't reach the server tries again at the next chance; otherwise one look per 30 s is enough.
    if (statusIcon.unreachable) focusLooks.markStale();
    if (!focusLooks.due(Date.now())) return;
    void statusIcon.check();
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
    website?.dispose();
    website = null;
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
        `HireLoop desktop ready (${app.getVersion()}, ${process.platform} ${process.arch}, session ${canKeep() ? "kept" : "in memory"})`,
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
 * The window's page crashed or was killed: it loads again, and the website
 * with it, signed in as before. A page that crashes again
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

function registerIpc() {
  handle<FindQuery, void>(Channels.find, (q) => {
    if (typeof q.text !== "string" || q.text.length > 1000) throw new Error("Refused");
    website?.find({ text: q.text, next: q.next === true, forward: q.forward !== false });
  });
  handle(Channels.closeFind, () => website?.closeFind());

  handle(Channels.state, (): AppState => {
    const { webAddress: address, lastPage } = settings.get();
    if (address && website?.current.phase === "none") website.open(address, startPageAt(address, lastPage));
    return { address, status: website!.current, sessionKept: canKeep() };
  });

  handle<{ address: unknown }, string | null>(Channels.connect, async (a) => {
    try {
      if (typeof a.address !== "string" || a.address.length > 2048) throw new InvalidAddress("Enter your address.");
      let address = "";
      const typed = parseServerAddress(a.address);
      // A page's address pasted from the browser (https://host/jobs) is the
      // site at its origin: try the address as typed, then its origin.
      for (const candidate of addressCandidates(typed)) {
        if (await isHireLoop(candidate).catch((e) => (candidate === typed ? Promise.reject(e) : false))) {
          address = candidate;
          break;
        }
      }
      if (!address) {
        return `${typed} isn't a HireLoop website. Enter the address you open in your browser.`;
      }
      const before = settings.get().webAddress;
      if (before && before !== address) {
        await signOutAt(before);
        await Website.clear();
      }
      settings.update({ webAddress: address });
      statusIcon.stop();
      statusIcon.start();
      website?.open(address);
      return null;
    } catch (e) {
      if (e instanceof InvalidAddress || e instanceof Unreachable) return e.message;
      console.error(e);
      return "Something went wrong. Try again.";
    }
  });
}

/**
 * Ends the website's session in this app at the server too (POST
 * /api/sign-out, with the view's cookies), so a session left behind is over,
 * not only forgotten. An older website without the route, or one that
 * doesn't answer within a few seconds, still has its cookies cleared after.
 */
async function signOutAt(address: string) {
  try {
    await Website.session().fetch(`${address}/api/sign-out`, {
      method: "POST",
      credentials: "include",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(SIGN_OUT_TIMEOUT_MS),
    });
  } catch {
    // Cleared below all the same.
  }
}
const SIGN_OUT_TIMEOUT_MS = 5_000;

/** File > Change Server: signs the website out (at the server and here) and asks for an address. */
async function changeServer() {
  const address = settings.get().webAddress;
  statusIcon.stop();
  webSignIn.forget();
  focusLooks.reset();
  website?.close();
  try {
    if (address) await signOutAt(address);
    await Website.clear();
  } finally {
    // Even if clearing failed, the old address is never opened again by itself.
    settings.update({ webAddress: null, lastPage: null });
    openApp();
  }
}

// --- menu ---

/** View > Appearance: sets the theme every page in the app reports, and keeps it. */
function setAppearance(appearance: Appearance) {
  nativeTheme.themeSource = appearance;
  settings.update({ appearance });
  buildMenu();
}

/** Edit > Find: the bar in the app's own page, above the website. */
function openFind() {
  if (!win || !website?.openFind()) return;
  win.webContents.focus();
  win.webContents.send(Channels.findBar, true);
}

function buildMenu() {
  const mac = process.platform === "darwin";
  const appearance = settings.get().appearance;
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(mac ? [{ role: "appMenu" as const }] : []),
    {
      label: "File",
      submenu: [
        { label: "Change Server…", click: () => void changeServer() },
        { type: "separator" },
        mac ? { role: "close" } : { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "pasteAndMatchStyle" },
        { role: "delete" },
        { role: "selectAll" },
        { type: "separator" },
        { label: "Find…", accelerator: "CmdOrCtrl+F", click: openFind },
      ],
    },
    {
      label: "Go",
      submenu: [
        { label: "Back", accelerator: mac ? "Cmd+[" : "Alt+Left", click: () => website?.back() },
        { label: "Forward", accelerator: mac ? "Cmd+]" : "Alt+Right", click: () => website?.forward() },
        { type: "separator" },
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => website?.reload() },
      ],
    },
    {
      label: "View",
      submenu: [
        { label: "Actual Size", accelerator: "CmdOrCtrl+0", click: () => website?.zoom(0) },
        { label: "Zoom In", accelerator: "CmdOrCtrl+=", click: () => website?.zoom(1) },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => website?.zoom(-1) },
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
