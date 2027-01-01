// The desktop app end to end, against the stand-in website: connecting, the
// website filling the window and its guards, the tray, a relaunch and
// changing the server.
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { _electron as electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";
import type { HireLoopBridge } from "../src/shared/ipc.ts";
// @ts-expect-error: a plain .mjs helper with no types.
import { startStandIn } from "./stand-in.mjs";

const main = path.join(__dirname, "..", "dist", "main.js");

declare global {
  interface Window {
    hireloop: HireLoopBridge;
  }
}

interface StandIn {
  url: string;
  site: string;
  state: {
    counts: { queued: number; needs_you: number };
    countsDown: boolean;
    redirectSession: boolean;
    log: string[];
    signOuts: { signedIn: boolean; site: string | null }[];
  };
  close(): Promise<void>;
}

let server: StandIn;
let dataDir: string;

test.beforeEach(async () => {
  server = await startStandIn();
  dataDir = mkdtempSync(path.join(os.tmpdir(), "hireloop-desktop-"));
});

test.afterEach(async () => {
  await server.close();
  rmSync(dataDir, { recursive: true, force: true });
});

async function launch(extra: string[] = []): Promise<{ app: ElectronApplication; page: Page }> {
  const args = [...extra, main];
  // Root in a container can't use Chromium's sandbox; CI runners aren't root.
  if (process.getuid?.() === 0) args.unshift("--no-sandbox");
  const app = await electron.launch({
    args,
    env: { ...process.env, HIRELOOP_DESKTOP_USER_DATA: dataDir } as Record<string, string>,
    // No stand-in light theme: the Appearance test reads the app's own.
    colorScheme: null,
  });
  // Links that leave the app are recorded, not opened.
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    (globalThis as unknown as { opened: string[] }).opened = opened;
    shell.openExternal = async (url: string) => {
      opened.push(url);
    };
  });
  const page = await app.firstWindow();
  // The window's own errors, in the test's output when something fails.
  page.on("pageerror", (e) => console.log(`[window error] ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`[window console] ${m.text()}`);
  });
  return { app, page };
}

const opened = (app: ElectronApplication) => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);

/** Records the tray's menu labels and tooltip each time it's drawn (the Tray API can't read them back). */
async function watchTray(app: ElectronApplication) {
  await app.evaluate(({ Tray }) => {
    const seen = { menu: [] as string[], tip: "" };
    (globalThis as unknown as { tray: typeof seen }).tray = seen;
    const setMenu = Tray.prototype.setContextMenu;
    Tray.prototype.setContextMenu = function (menu) {
      seen.menu = menu ? menu.items.map((i) => i.label) : [];
      return setMenu.call(this, menu);
    };
    const setTip = Tray.prototype.setToolTip;
    Tray.prototype.setToolTip = function (tip) {
      seen.tip = tip;
      return setTip.call(this, tip);
    };
  });
  return {
    menu: () => app.evaluate(() => (globalThis as unknown as { tray: { menu: string[] } }).tray.menu),
    tip: () => app.evaluate(() => (globalThis as unknown as { tray: { tip: string } }).tray.tip),
  };
}

const focusWindow = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.emit("focus");
  });

async function website(app: ElectronApplication): Promise<Page> {
  const find = () => app.windows().find((p) => p.url().startsWith(server.url)) ?? null;
  await expect.poll(() => find() !== null).toBe(true);
  return find()!;
}

async function connect(app: ElectronApplication, page: Page, address = server.url): Promise<Page> {
  await page.fill("#address", address);
  await page.click("button[type=submit]");
  return website(app);
}

async function signIn(site: Page) {
  await expect(site.locator("#page")).toHaveText("/login");
  await site.click("#sign-in");
  await expect(site.locator("#page")).toHaveText("/home");
}

const pressMenu = (app: ElectronApplication, menu: string, item: string) =>
  app.evaluate(
    ({ Menu }, [m, i]) => {
      const found = Menu.getApplicationMenu()!.items.find((x) => x.label === m)!;
      found.submenu!.items.find((x) => x.label === i)!.click();
    },
    [menu, item] as const,
  );

test("the website fills the window, with nothing of the app's own around it", async () => {
  const { app, page } = await launch();
  await signIn(await connect(app, page));
  const sizes = () =>
    app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0]!;
      const [width, height] = win.getContentSize();
      const views = win.contentView.children.map((v) => v.getBounds());
      return { window: { x: 0, y: 0, width, height }, top: views[views.length - 1] };
    });
  await expect.poll(async () => (await sizes()).top).toEqual((await sizes()).window);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(900, 640));
  await expect
    .poll(async () => {
      const s = await sizes();
      return s.window.width === s.top!.width && s.window.height === s.top!.height;
    })
    .toBe(true);
  await app.close();
});

test("links to other sites open in the browser, never in the app", async () => {
  const { app, page } = await launch();
  const site = await connect(app, page);
  await signIn(site);
  await site.click("#same");
  await expect(site.locator("#page")).toHaveText("/jobs");
  // Clicked from the page: the app stops these navigations, which Playwright would wait for.
  await site.evaluate(() => document.getElementById("away")!.click());
  await expect.poll(() => opened(app)).toContain("https://elsewhere.example.com/post");
  await site.evaluate(() => document.getElementById("popup")!.click());
  await expect.poll(() => opened(app)).toContain("https://popup.example.com/");
  await site.evaluate(() => document.getElementById("call")!.click());
  await site.evaluate(() => document.getElementById("mail")!.click());
  await expect.poll(() => opened(app)).toContain("mailto:jobs@example.com?subject=Hello");
  expect((await opened(app)).some((u) => u.startsWith("tel:"))).toBe(false);
  const urls = await app.evaluate(({ webContents }) => webContents.getAllWebContents().map((w) => w.getURL()));
  expect(urls).toContain(`${server.url}/jobs`);
  expect(urls.some((u) => u.includes("example.com"))).toBe(false);
  await app.close();
});

test("Google sign-in goes through the browser and comes back to the app", async () => {
  const { app, page } = await launch();
  const site = await connect(app, page);
  await site.evaluate(() => document.getElementById("google")!.click());
  await expect.poll(async () => (await opened(app)).length).toBe(1);
  const asked = new URL((await opened(app))[0]!);
  expect(asked.origin + asked.pathname).toBe(`${server.url}/app-sign-in`);
  expect(asked.searchParams.get("app")).toBe("app");
  const code = "a".repeat(43);
  await app.evaluate(
    ({ app: main }, link) => void main.emit("second-instance", {}, ["HireLoop", link]),
    `hireloop://signed-in?code=${code}`,
  );
  await expect.poll(() => new URL(site.url()).pathname).toBe("/app-session");
  const given = new URLSearchParams(new URL(site.url()).hash.slice(1));
  expect(given.get("code")).toBe(code);
  expect(createHash("sha256").update(given.get("verifier")!).digest("base64url")).toBe(
    asked.searchParams.get("challenge"),
  );
  await app.close();
});

test("an address that isn't HireLoop, redirects or is unsafe is refused", async () => {
  const other = http.createServer((_req, res) => res.end("hello"));
  await new Promise<void>((r) => other.listen(0, "127.0.0.1", r));
  const { app, page } = await launch();
  const error = page.locator("#connect-error");
  const attempt = async (address: string) => {
    await page.fill("#address", address);
    await page.click("button[type=submit]");
  };
  await attempt(`http://127.0.0.1:${(other.address() as AddressInfo).port}`);
  await expect(error).toContainText("isn't a HireLoop website");
  server.state.redirectSession = true;
  await attempt(server.url);
  await expect(error).toContainText("Couldn't reach");
  await attempt("http://hireloop.example.com");
  await expect(error).toHaveText("Use https:// for a server outside your home network.");
  expect(app.windows().length).toBe(1);
  await app.close();
  other.close();
});

test("the tray follows the website's sign-in and sign-out", async () => {
  const { app, page } = await launch();
  const tray = await watchTray(app);
  const site = await connect(app, page);
  await expect.poll(tray.menu).toContain("Signed out");
  await signIn(site);
  await expect.poll(tray.menu).toContain("2 jobs in your queue · 1 need you");
  if (process.platform === "darwin") {
    await expect.poll(() => app.evaluate(({ app }) => app.getBadgeCount())).toBe(1);
  }
  await site.click("#sign-out");
  await expect.poll(tray.menu).toContain("Signed out");
  if (process.platform === "darwin") {
    await expect.poll(() => app.evaluate(({ app }) => app.getBadgeCount())).toBe(0);
  }
  await app.close();
});

test("the tray says when the server can't be reached, and clears it when a look works", async () => {
  const { app, page } = await launch();
  const tray = await watchTray(app);
  await signIn(await connect(app, page));
  await expect.poll(tray.menu).toContain("2 jobs in your queue · 1 need you");
  server.state.countsDown = true;
  await app.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 60_000;
  });
  await focusWindow(app);
  await expect
    .poll(async () => (await tray.menu()).some((l) => l.startsWith("Couldn't reach your server · last checked ")))
    .toBe(true);
  server.state.countsDown = false;
  server.state.counts = { queued: 1, needs_you: 0 };
  await focusWindow(app);
  await expect.poll(tray.menu).toContain("1 job in your queue");
  expect((await tray.menu()).some((l) => l.startsWith("Couldn't"))).toBe(false);
  await app.close();
});

test("after a look can't reach the server, the next come after 1, 2, then 5 minutes, and ten once one works", async () => {
  const { app, page } = await launch();
  const tray = await watchTray(app);
  // The tray's next-look timers are recorded, and fired here instead of waited for.
  await app.evaluate(() => {
    const timers: { ms: number; fire: () => void }[] = [];
    (globalThis as unknown as { looks: typeof timers }).looks = timers;
    const real = globalThis.setTimeout;
    globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
      const handle = real(fn, ms, ...rest);
      if (ms === 60_000 || ms === 120_000 || ms === 300_000 || ms === 600_000) {
        timers.push({
          ms,
          fire: () => {
            clearTimeout(handle);
            fn();
          },
        });
      }
      return handle;
    }) as typeof setTimeout;
  });
  type Looks = { looks: { ms: number; fire: () => void }[] };
  const next = () => app.evaluate(() => (globalThis as unknown as Looks).looks.at(-1)?.ms ?? null);
  const count = () => app.evaluate(() => (globalThis as unknown as Looks).looks.length);
  /** Runs the next look now, and answers the wait it sets for the one after. */
  const fire = async () => {
    const before = await count();
    await app.evaluate(() => (globalThis as unknown as Looks).looks.at(-1)!.fire());
    await expect.poll(count).toBeGreaterThan(before);
    return next();
  };
  await signIn(await connect(app, page));
  await expect.poll(tray.menu).toContain("2 jobs in your queue · 1 need you");
  await expect.poll(next).toBe(600_000);
  server.state.countsDown = true;
  for (const wait of [60_000, 120_000, 300_000, 300_000]) expect(await fire()).toBe(wait);
  expect((await tray.menu()).some((l) => l.startsWith("Couldn't reach your server"))).toBe(true);
  server.state.countsDown = false;
  server.state.counts = { queued: 1, needs_you: 0 };
  expect(await fire()).toBe(600_000);
  await expect.poll(tray.menu).toContain("1 job in your queue");
  await app.close();
});

test("the window coming forward looks at most once per 30 seconds", async () => {
  const { app, page } = await launch();
  const tray = await watchTray(app);
  await signIn(await connect(app, page));
  await expect.poll(tray.menu).toContain("2 jobs in your queue · 1 need you");
  const looks = () => server.state.log.filter((l) => l === "GET /api/auto-apply-counts").length;
  await page.waitForTimeout(500);
  const before = looks();
  for (let i = 0; i < 3; i++) await focusWindow(app);
  await page.waitForTimeout(500);
  expect(looks()).toBe(before);
  await app.close();
});

test("a relaunch opens the website again, signed in where the system can keep it", async () => {
  const first = await launch();
  await signIn(await connect(first.app, first.page));
  const kept = await first.page.evaluate(async () => (await window.hireloop.state()).sessionKept);
  await first.app.evaluate(({ session }) => session.fromPartition("persist:hireloop-website").cookies.flushStore());
  await first.app.close();
  const second = await launch();
  await expect((await website(second.app)).locator("#page")).toHaveText(kept ? "/home" : "/login");
  await second.app.close();
});

test("a relaunch opens the last page, a page that is gone opens Home, and a sign-out forgets it", async () => {
  const lastPage = () =>
    JSON.parse(readFileSync(path.join(dataDir, "settings.json"), "utf8")).lastPage as string | null;
  const first = await launch();
  const site = await connect(first.app, first.page);
  await signIn(site);
  const kept = await first.page.evaluate(async () => (await window.hireloop.state()).sessionKept);
  await site.goto(`${server.url}/applications?note=private`);
  await expect.poll(lastPage).toBe("/applications");
  await first.app.evaluate(({ session }) => session.fromPartition("persist:hireloop-website").cookies.flushStore());
  await first.app.close();

  const second = await launch();
  const again = await website(second.app);
  await expect(again.locator("#page")).toHaveText(kept ? "/applications" : "/login");
  if (!kept) await signIn(again);
  await again.goto(`${server.url}/applications/gone`);
  await expect.poll(lastPage).toBe("/applications/gone");
  await second.app.close();

  const third = await launch();
  const home = await website(third.app);
  await expect(home.locator("#page")).toHaveText(kept ? "/home" : "/login");
  if (!kept) await signIn(home);
  await home.click("#sign-out");
  await expect.poll(lastPage).toBe(null);
  await third.app.close();
});

test("under a base path, a relaunch opens the last page there and the tray notices a sign-out at once", async () => {
  await server.close();
  server = await startStandIn(0, "/hireloop");
  const lastPage = () =>
    JSON.parse(readFileSync(path.join(dataDir, "settings.json"), "utf8")).lastPage as string | null;
  const first = await launch();
  const site = await connect(first.app, first.page, server.site);
  await signIn(site);
  const kept = await first.page.evaluate(async () => (await window.hireloop.state()).sessionKept);
  await site.goto(`${server.site}/applications?note=private`);
  await expect.poll(lastPage).toBe("/applications");
  await first.app.evaluate(({ session }) => session.fromPartition("persist:hireloop-website").cookies.flushStore());
  await first.app.close();

  const second = await launch();
  const tray = await watchTray(second.app);
  const again = await website(second.app);
  await expect(again.locator("#page")).toHaveText(kept ? "/applications" : "/login");
  expect(again.url()).toBe(`${server.site}${kept ? "/applications" : "/login"}`);
  if (!kept) await signIn(again);
  await expect.poll(tray.menu).toContain("2 jobs in your queue · 1 need you");
  await again.click("#sign-out");
  await expect(again.locator("#page")).toHaveText("/login");
  await expect.poll(tray.menu).toContain("Signed out");
  await expect.poll(lastPage).toBe(null);
  // Nothing was asked of the host outside the site's own path.
  expect(server.state.log.filter((l) => !l.split(" ")[1]!.startsWith("/hireloop/"))).toEqual([]);
  await second.app.close();
});

test("Change Server signs the website out here and asks for an address", async () => {
  const { app, page } = await launch();
  await signIn(await connect(app, page));
  await pressMenu(app, "File", "Change Server…");
  await expect(page.locator("#address")).toBeVisible();
  // The website was asked to end the session, with its sign-in, as its own request (never another site's).
  expect(server.state.signOuts).toHaveLength(1);
  expect(server.state.signOuts[0]!.signedIn).toBe(true);
  expect([null, "none", "same-origin"]).toContain(server.state.signOuts[0]!.site);
  const site = await connect(app, page);
  await expect(site.locator("#page")).toHaveText("/login");
  await app.close();
});

test("View > Appearance turns the app and the website dark and is remembered", async () => {
  let { app, page } = await launch();
  const dark = (p: Page) => p.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  await app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()!.items.find((i) => i.label === "View")!;
    const look = view.submenu!.items.find((i) => i.label === "Appearance")!;
    look.submenu!.items.find((i) => i.label === "Dark")!.click();
  });
  await expect.poll(() => dark(page)).toBe(true);
  const site = await connect(app, page);
  await expect.poll(() => dark(site)).toBe(true);
  await app.close();
  ({ app, page } = await launch());
  await expect.poll(() => dark(page)).toBe(true);
  await app.close();
});

test("Edit > Find looks for text on the page, and Escape gives the window back to the website", async () => {
  const { app, page } = await launch();
  await signIn(await connect(app, page));
  const top = () =>
    app.evaluate(({ BrowserWindow }) => {
      const views = BrowserWindow.getAllWindows()[0]!.contentView.children;
      return views[views.length - 1]!.getBounds().y;
    });
  await expect.poll(top).toBe(0);
  await pressMenu(app, "Edit", "Find…");
  await expect(page.locator("#find-text")).toBeFocused();
  await expect.poll(top).toBe(48);
  await page.fill("#find-text", "sign");
  await expect(page.locator("#find-count")).toHaveText("1 of 2");
  await page.click("text=Next");
  await expect(page.locator("#find-count")).toHaveText("2 of 2");
  await page.click("text=Previous");
  await expect(page.locator("#find-count")).toHaveText("1 of 2");
  await page.fill("#find-text", "not on this page");
  await expect(page.locator("#find-count")).toHaveText("No matches");
  await page.press("#find-text", "Escape");
  await expect(page.locator(".find")).toHaveCount(0);
  await expect.poll(top).toBe(0);
  await app.close();
});

test("a website page that crashes says so, and Open HireLoop loads it again", async () => {
  const { app, page } = await launch();
  await connect(app, page);
  await app.evaluate(({ webContents }) => {
    webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http"))!
      .forcefullyCrashRenderer();
  });
  await expect(page.locator("#connect-error")).toContainText("stopped working");
  await page.click("button[type=submit]");
  await expect(page.locator(".connect")).toHaveCount(0);
  await expect
    .poll(() =>
      app.evaluate(({ webContents }) =>
        webContents.getAllWebContents().some((w) => w.getURL().startsWith("http") && !w.isCrashed()),
      ),
    )
    .toBe(true);
  await app.close();
});

test("a website that is down says so and keeps its address", async () => {
  const first = await launch();
  await connect(first.app, first.page);
  await first.app.close();
  await server.close();
  const { app, page } = await launch();
  await expect(page.locator("#connect-error")).toContainText("Couldn't open your HireLoop website");
  await expect(page.locator("#address")).toHaveValue(server.url);
  await app.close();
  server = await startStandIn();
});

test("the website opens again by itself once the server is back", async () => {
  const first = await launch();
  await connect(first.app, first.page);
  await first.app.close();
  const port = Number(new URL(server.url).port);
  await server.close();
  const { app, page } = await launch();
  await expect(page.locator("#try-again")).toBeVisible();
  const tray = await watchTray(app);
  await focusWindow(app);
  await expect.poll(async () => (await tray.menu()).join()).toContain("Couldn't reach your server");
  server = await startStandIn(port);
  await focusWindow(app);
  await website(app);
  await expect(page.locator(".connect")).toHaveCount(0);
  await app.close();
});

test("closing the window keeps the app in the tray, and opening it again brings the website back", async () => {
  const { app, page } = await launch();
  await signIn(await connect(app, page));
  const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
  await expect.poll(windows).toBe(0);
  await expect.poll(() => app.windows().length).toBe(0);
  await app.evaluate(({ app }) => {
    app.emit("second-instance", {}, [], "", null);
  });
  await expect.poll(windows).toBe(1);
  await expect((await website(app)).locator("#page")).toHaveText("/home");
  await app.close();
});

test("a window closed maximized opens maximized", async () => {
  let { app } = await launch();
  const maximized = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMaximized());
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.maximize());
  const managed = await expect
    .poll(maximized, { timeout: 3_000 })
    .toBe(true)
    .then(
      () => true,
      () => false,
    );
  await app.close();
  test.skip(!managed, "This display has no window manager to maximize windows");
  ({ app } = await launch());
  await expect.poll(maximized).toBe(true);
  await app.close();
});

test("the app contacts nothing but the server it was given", async () => {
  // Every connection that isn't to this computer goes through a proxy that records it and refuses it.
  test.setTimeout(120_000);
  const seen = new Set<string>();
  const proxy = http.createServer((req, res) => {
    seen.add(`${req.method} ${req.url}`);
    res.writeHead(502).end();
  });
  proxy.on("connect", (req, socket) => {
    seen.add(`CONNECT ${req.url}`);
    socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
  });
  await new Promise<void>((r) => proxy.listen(0, "127.0.0.1", r));
  const port = (proxy.address() as AddressInfo).port;
  const { app, page } = await launch([`--proxy-server=http://127.0.0.1:${port}`]);
  await signIn(await connect(app, page));
  // Chromium's own downloads (spell-check dictionaries) start about half a minute in.
  await page.waitForTimeout(45_000);
  await app.close();
  proxy.close();
  expect([...seen]).toEqual([]);
});
