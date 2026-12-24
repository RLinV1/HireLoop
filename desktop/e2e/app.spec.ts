// The desktop app end to end, against the stand-in server: sign-in, the
// Swipe screen (right, left, Undo, keys, Date Posted), Statistics, the
// HireLoop tab's website and its guards, a relaunch and Sign out.
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { _electron as electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";
// @ts-expect-error: a plain .mjs helper with no types.
import { APPLICANT, EMAIL, PASSWORD, startStandIn } from "./stand-in.mjs";

const main = path.join(__dirname, "..", "dist", "main.js");

interface StandIn {
  apiUrl: string;
  webUrl: string;
  state: {
    stages: Map<string, string>;
    log: string[];
    redirectConfig: boolean;
    tokens: Map<string, string>;
    lastMatchesQuery: string;
    logoAuth: string[];
    autoApply: { submit_for_me: boolean; tick_terms: boolean; swipe_deck: boolean };
    applicationsDown: boolean;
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

async function signIn(page: Page, address = server.apiUrl, password = PASSWORD) {
  await page.fill("#address", address);
  await page.fill("#email", EMAIL);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
}

const job = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("wrong password, then sign in and swipe", async () => {
  const { app, page } = await launch();
  await signIn(page, server.apiUrl, "nope");
  await expect(page.locator("#signin-error")).toHaveText("Wrong email or password.");
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");

  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await expect(page.locator("#card")).toContainText("$120k to $150k a year");
  // The posting's site, as the web app's job card names it.
  await expect(page.locator("#card")).toContainText("Company Site");
  // A screen reader hears each new top card.
  await expect(page.locator("#announce")).toHaveText("Software Engineer at Acmeworks");
  await expect(page.locator(".who")).toHaveText(EMAIL);

  await page.click("#queue");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  await expect(page.locator("#queued")).toContainText("1 added to your queue");

  await page.click("#undo");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await expect.poll(() => server.state.stages.has(job(1))).toBe(false);

  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("skipped");
  await page.keyboard.press("u");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await expect.poll(() => server.state.stages.has(job(1))).toBe(false);

  await page.keyboard.press("ArrowRight");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  await page.click("#open-auto-apply");
  await expect.poll(() => opened(app)).toContain(`${server.webUrl}/auto-apply`);

  await page.click("#card .posting");
  await expect.poll(() => opened(app)).toContain("https://jobs.example.com/brightwave");
  await app.close();
});

test("a held key or a double click swipes one card, never the ones behind it", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  // A held arrow: the first press swipes, its repeats don't.
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  // A double click: the second click lands while the first card flies off.
  await page.dblclick("#skip");
  await expect.poll(() => server.state.stages.get(job(2))).toBe("skipped");
  await page.waitForTimeout(500);
  // Two swipes reached the server, and the third card is still on top.
  expect([...server.state.stages.keys()].sort()).toEqual([job(1), job(2)]);
  await expect(page.locator("#card .company")).toHaveText("Cobaltix");
  await app.close();
});

test("the tray looks at the queue again after a swipe right and its Undo", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  const looks = () => server.state.log.filter((l) => l === `GET /applicants/${APPLICANT}/applications`).length;
  await expect.poll(looks).toBeGreaterThan(0);
  const before = looks();
  await page.click("#queue");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  await expect.poll(looks).toBeGreaterThan(before);
  const afterQueue = looks();
  await page.click("#undo");
  await expect.poll(() => server.state.stages.has(job(1))).toBe(false);
  await expect.poll(looks).toBeGreaterThan(afterQueue);
  await app.close();
});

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

test("the tray says when the server can't be reached, and clears it when a look works", async () => {
  const { app, page } = await launch();
  const tray = await watchTray(app);
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await expect.poll(tray.menu).toContain("0 jobs in your queue · 1 need you");

  // The server stops answering: a swipe right's look fails, and the old counts say so.
  server.state.applicationsDown = true;
  await page.click("#queue");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  await expect
    .poll(async () => (await tray.menu()).find((l) => l.startsWith("Couldn't reach your server · last checked ")))
    .toBeTruthy();
  expect(await tray.menu()).toContain("0 jobs in your queue · 1 need you");
  expect(await tray.tip()).toContain("Couldn't reach your server");

  // Back: the window coming forward looks again at once (a failed look isn't held back), and the line goes.
  server.state.applicationsDown = false;
  await focusWindow(app);
  await expect.poll(tray.menu).toContain("1 job in your queue · 1 need you");
  expect((await tray.menu()).some((l) => l.startsWith("Couldn't"))).toBe(false);
  expect(await tray.tip()).toBe("HireLoop: 1 job in your queue · 1 need you");
  await app.close();
});

test("the window coming forward looks at most once per 30 seconds, unless a swipe came since", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  const count = (line: string) => server.state.log.filter((l) => l === line).length;
  const looks = () => count(`GET /applicants/${APPLICANT}/applications`);
  const switches = () => count(`GET /applicants/${APPLICANT}/auto-apply/settings`);
  await expect.poll(looks).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const before = { looks: looks(), switches: switches() };

  // Just signed in: switching back to the window again and again calls nothing.
  for (let i = 0; i < 3; i++) await focusWindow(app);
  await page.waitForTimeout(500);
  expect({ looks: looks(), switches: switches() }).toEqual(before);

  // A swipe left (which doesn't look itself): the next focus looks at both, once.
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("skipped");
  await page.waitForTimeout(300);
  const afterSwipe = { looks: looks(), switches: switches() };
  await focusWindow(app);
  await expect.poll(looks).toBe(afterSwipe.looks + 1);
  await expect.poll(switches).toBe(afterSwipe.switches + 1);
  await focusWindow(app);
  await page.waitForTimeout(500);
  expect({ looks: looks(), switches: switches() }).toEqual({
    looks: afterSwipe.looks + 1,
    switches: afterSwipe.switches + 1,
  });
  await app.close();
});

test("Swipe is an experimental tab, shown only once the website's setting turns it on", async () => {
  server.state.autoApply.swipe_deck = false;
  const { app, page } = await launch();
  await signIn(page);
  // Off: the HireLoop tab opens, and there is no Swipe tab or menu item.
  await expect(page.locator("#tab-website")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#tab-swipe")).toHaveCount(0);
  const goMenu = () =>
    app.evaluate(({ Menu }) => {
      const go = Menu.getApplicationMenu()?.items.find((i) => i.label === "Go");
      return go?.submenu?.items.map((i) => i.label) ?? [];
    });
  expect(await goMenu()).not.toContain("Swipe");

  // Turned on on the website: leaving its tab shows Swipe.
  server.state.autoApply.swipe_deck = true;
  await page.click("#tab-stats");
  await expect(page.locator("#tab-swipe")).toHaveCount(1);
  await expect.poll(goMenu).toContain("Swipe");
  await page.click("#tab-swipe");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");

  // And off again: Swipe goes, and the window leaves it.
  server.state.autoApply.swipe_deck = false;
  await page.click("#tab-stats");
  await page.click("#tab-website");
  await page.click("#tab-stats");
  await expect(page.locator("#tab-swipe")).toHaveCount(0);
  await app.close();
});

test("Date Posted narrows the deck and is remembered", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click("text=Past 3 Days");
  await expect(page.locator(".chip[aria-pressed=true]")).toHaveText("Past 3 Days");
  for (const company of ["Acmeworks", "Brightwave", "Cobaltix"]) {
    await expect(page.locator("#card .company")).toHaveText(company);
    await page.click("#queue");
  }
  await expect(page.locator("#deck-empty")).toContainText("No more matches with these filters.");
  await app.close();

  const again = await launch();
  // Where the system can't keep the session (Linux with no keyring), sign in again.
  if (await again.page.locator("#address").isVisible()) await signIn(again.page);
  await expect(again.page.locator(".chip[aria-pressed=true]")).toHaveText("Past 3 Days");
  await again.app.close();
});

test("Filters narrow the deck as the Jobs page's do", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click("#filters-button");
  await page.click('[data-filter="workStyles:remote"]');
  await expect(page.locator("#filters-button")).toHaveText("Filters (1)");
  await expect(page.locator("#card .company")).toHaveText("Cobaltix");
  expect(server.state.lastMatchesQuery).toContain("work_style=remote");
  await page.click('[data-filter="jobTypes:internship"]');
  await expect(page.locator("#deck-empty")).toContainText("No more matches with these filters.");
  await page.click("#clear-filters");
  await expect(page.locator("#filters-button")).toHaveText("Filters");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click('[data-filter="visa"]');
  await expect(page.locator("#card .company")).toHaveText("Cobaltix");
  expect(server.state.lastMatchesQuery).toContain("visa=sponsors");
  await app.close();
});

test("Location, Role, Salary and Start Date come from the server's lists", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click("#filters-button");

  // Location: the busiest twelve, then Show all; a state names its country.
  const places = page.locator('[aria-label="Location"] [data-filter^="places:"]');
  await expect(places).toHaveCount(12);
  await page.click('[data-show-all="places"]');
  await expect(places).toHaveCount(15);
  await page.click('[data-filter="places:US-CA"]');
  await expect(page.locator('[data-filter="places:US-CA"]')).toHaveText("California, US");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  expect(server.state.lastMatchesQuery).toContain("location=US-CA");
  await page.click('[data-filter="places:US-CA"]');

  await page.click('[data-filter="roles:data_scientist"]');
  await expect(page.locator("#card .company")).toHaveText("Cobaltix");
  expect(server.state.lastMatchesQuery).toContain("role=data_scientist");
  await page.click("#clear-filters");

  // Salary: Yearly $120k+ keeps Acmeworks only.
  await page.click('[data-filter="payUnit:year"]');
  await page.click('[data-filter="pay:year:120000"]');
  await expect(page.locator("#filters-button")).toHaveText("Filters (1)");
  expect(server.state.lastMatchesQuery).toContain("min_pay=120000&pay_per=year");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click("#queue");
  await expect(page.locator("#deck-empty")).toContainText("No more matches with these filters.");
  await page.click("#undo");
  // An internship is paid by the hour: picking it drops the yearly minimum and offers Hourly only.
  await page.click('[data-filter="jobTypes:internship"]');
  await expect(page.locator("#filters-button")).toHaveText("Filters (1)");
  await expect(page.locator('[data-filter="payUnit:year"]')).toHaveCount(0);
  await page.click('[data-filter="pay:hour:35"]');
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await page.click("#clear-filters");

  await page.click('[data-filter="startTerms:summer-2027"]');
  await expect(page.locator('[data-filter="startTerms:summer-2027"]')).toHaveText("Summer 2027");
  expect(server.state.lastMatchesQuery).toContain("start_term=summer-2027");
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await page.click("#queue");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await page.click("#queue");
  await expect(page.locator("#deck-empty")).toContainText("No more matches with these filters.");
  await app.close();

  // The filters are kept for the next launch.
  const again = await launch();
  // Where the system can't keep the session (Linux with no keyring), sign in again.
  if (await again.page.locator("#address").isVisible()) await signIn(again.page);
  await again.page.click("#filters-button");
  await expect(again.page.locator('[data-filter="startTerms:summer-2027"]')).toHaveAttribute("aria-pressed", "true");
  await again.app.close();
});

test("a card shows its company's logo from the user's server, or its letter", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  const logo = page.locator("#card .logo img");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect(page.getByRole("img", { name: "Acmeworks logo" })).toBeVisible();
  expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(16);

  // Brightwave's server has no logo: its letter stays.
  await page.click("#queue");
  await expect(page.locator("#card .company")).toHaveText("Brightwave");
  await expect(page.locator("#card .logo")).toHaveText("B");
  await expect(page.locator("#card .logo img")).toHaveCount(0);

  // Undo brings Acmeworks back from the cache, not a second request.
  await page.click("#undo");
  await expect(page.locator("#card .logo img")).toBeVisible();
  const asked = server.state.log.filter((l) => l === "GET /company-logos/acmeworks.example");
  expect(asked).toHaveLength(1);
  // The route is public: no token goes with a logo.
  expect(server.state.logoAuth.every((a) => a === "")).toBe(true);
  await app.close();
});

test("Statistics count every stage", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await page.click("#queue");
  await expect.poll(() => server.state.stages.get(job(1))).toBe("queued");
  await page.click("#tab-stats");
  await expect(page.locator("#tile-applied .value")).toHaveText("3");
  await expect(page.locator("#tile-queued .value")).toHaveText("1");
  await expect(page.locator("#tile-response .value")).toHaveText("67%");
  await expect(page.locator("#tile-interview .value")).toHaveText("33%");
  await expect(page.locator("#stage-interviewing")).toHaveText("1");
  await expect(page.locator("#tile-needs-you .value")).toHaveText("1");
  // Saved counts as In progress, as in the web app's Tracker; there is no Saved row.
  await expect(page.locator("#stage-in_progress")).toHaveText("2");
  await expect(page.locator("#stage-saved")).toHaveCount(0);
  await app.close();
});

test("the Dock badge shows the jobs that need the applicant (Mac)", async () => {
  test.skip(process.platform !== "darwin", "Only the Mac has a Dock badge");
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card")).toBeVisible();
  await expect.poll(() => app.evaluate(({ app }) => app.getBadgeCount())).toBe(1);
  await page.click("#sign-out");
  await expect.poll(() => app.evaluate(({ app }) => app.getBadgeCount())).toBe(0);
  await app.close();
});

test("the HireLoop tab shows the website and keeps to it", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await page.click("#tab-website");
  const website = async () => {
    const pages = app.windows();
    for (const p of pages) if (p.url().startsWith(server.webUrl)) return p;
    return null;
  };
  await expect.poll(async () => (await website())?.url()).toBe(`${server.webUrl}/`);
  const site = (await website())!;
  await expect(site.locator("#home")).toBeVisible();

  await site.click("#same");
  await expect(site.locator("#jobs")).toBeVisible();

  // Other tabs take the view away; it comes back where it was.
  await page.click("#tab-swipe");
  await expect(page.locator("#card")).toBeVisible();
  await page.click("#tab-website");
  await expect.poll(() => site.url()).toBe(`${server.webUrl}/jobs`);

  // Clicked from the page: the app stops these navigations, which Playwright would wait for.
  await site.evaluate(() => document.getElementById("away")!.click());
  await expect.poll(() => opened(app)).toContain("https://elsewhere.example.com/post");
  await site.evaluate(() => document.getElementById("popup")!.click());
  await expect.poll(() => opened(app)).toContain("https://popup.example.com/");
  const urls = await app.evaluate(({ webContents }) => webContents.getAllWebContents().map((w) => w.getURL()));
  expect(urls).toContain(`${server.webUrl}/jobs`);
  expect(urls.some((u) => u.includes("example.com"))).toBe(false);
  await app.close();
});

test("View > Appearance turns the app and the website dark and is remembered", async () => {
  let { app, page } = await launch();
  const dark = (p: Page) => p.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  const canvas = (p: Page) => p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const light = await canvas(page);
  await app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()!.items.find((i) => i.label === "View")!;
    const look = view.submenu!.items.find((i) => i.label === "Appearance")!;
    look.submenu!.items.find((i) => i.label === "Dark")!.click();
  });
  await expect.poll(() => dark(page)).toBe(true);
  expect(await canvas(page)).not.toBe(light);

  // The website inside follows: its own default is the computer's setting.
  await signIn(page);
  await page.click("#tab-website");
  const site = async () => app.windows().find((p) => p.url().startsWith(server.webUrl)) ?? null;
  await expect.poll(async () => (await site()) !== null).toBe(true);
  await expect.poll(async () => dark((await site())!)).toBe(true);
  await app.close();

  ({ app, page } = await launch());
  await expect.poll(() => dark(page)).toBe(true);
  const checked = await app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()!.items.find((i) => i.label === "View")!;
    const look = view.submenu!.items.find((i) => i.label === "Appearance")!;
    return look.submenu!.items.find((i) => i.checked)!.label;
  });
  expect(checked).toBe("Dark");
  await app.close();
});

test("a website page that crashes says so, and Open loads it again", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await page.click("#tab-website");
  await expect
    .poll(() =>
      app.evaluate(({ webContents }) => webContents.getAllWebContents().some((w) => w.getURL().startsWith("http"))),
    )
    .toBe(true);
  await app.evaluate(({ webContents }) => {
    webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http"))!
      .forcefullyCrashRenderer();
  });
  await expect(page.locator("#web-message")).toContainText("stopped working");
  await page.click("form.web-failed button[type=submit]");
  await expect(page.locator("#web-message")).toHaveCount(0);
  await expect
    .poll(() =>
      app.evaluate(({ webContents }) =>
        webContents.getAllWebContents().some((w) => w.getURL().startsWith("http") && !w.isCrashed()),
      ),
    )
    .toBe(true);
  await app.close();
});

test("the window's page loads again, still signed in, after it crashes", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card .company")).toHaveText("Acmeworks");
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer());
  // The reloaded page signs in by itself (the main process kept the session) and deals the deck again.
  const front = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!
        .webContents.executeJavaScript(
          "document.querySelector('#card .company')?.textContent + ':' + document.querySelector('.who')?.textContent",
        )
        .catch(() => null),
    );
  await expect.poll(front, { timeout: 15_000 }).toBe(`Acmeworks:${EMAIL}`);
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

test("a website that doesn't open asks for its address", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card")).toBeVisible();
  await server.close();
  await page.click("#tab-website");
  await expect(page.locator("#web-message")).toContainText("Couldn't open your HireLoop website");
  await page.fill("#web-address", "http://example.com");
  await page.click("form.web-failed button[type=submit]");
  await expect(page.locator(".web-failed .error")).toContainText("Use https://");
  await app.close();
  server = await startStandIn();
});

test("a server that redirects never gets the password", async () => {
  server.state.redirectConfig = true;
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#signin-error")).toContainText("didn't answer as a HireLoop API");
  expect(server.state.log).not.toContain("POST /autofill/session");
  await app.close();
});

test("plain http to a public address is refused before anything is sent", async () => {
  const { app, page } = await launch();
  await signIn(page, "http://hireloop.example.com");
  await expect(page.locator("#signin-error")).toHaveText("Use https:// for a server outside your home network.");
  await app.close();
});

test("sign out ends the session at the server and here", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card")).toBeVisible();
  await page.click("#sign-out");
  await expect(page.locator("#address")).toHaveValue(server.apiUrl);
  expect(server.state.log).toContain("POST /autofill/session/logout");
  expect(server.state.tokens.size).toBe(0);
  await app.close();
});

test("a session the server refuses goes back to sign-in", async () => {
  const { app, page } = await launch();
  await signIn(page);
  await expect(page.locator("#card")).toBeVisible();
  server.state.tokens.clear();
  await page.click("#tab-stats");
  await expect(page.locator("#address")).toBeVisible();
  await app.close();
});

test("the session survives a relaunch where the system can keep it", async () => {
  const first = await launch();
  await signIn(first.page);
  await expect(first.page.locator("#card")).toBeVisible();
  const kept = await first.page.evaluate(async () => (await window.hireloop.state()).sessionKept);
  await first.app.close();

  const second = await launch();
  if (kept) {
    await expect(second.page.locator("#card .company")).toHaveText("Acmeworks");
  } else {
    await expect(second.page.locator(".signin .note")).toContainText("sign in again each time");
  }
  await second.app.close();
  void APPLICANT;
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
  await signIn(page);
  await expect(page.locator("#card")).toBeVisible();
  await page.click("#tab-website");
  await expect.poll(() => app.evaluate(({ webContents }) => webContents.getAllWebContents().length)).toBe(2);
  await page.click("#tab-stats");
  await expect(page.locator("#tile-applied")).toBeVisible();
  // Chromium's own downloads (spell-check dictionaries) start about half a minute in.
  await page.waitForTimeout(45_000);
  await app.close();
  proxy.close();
  expect([...seen]).toEqual([]);
});
