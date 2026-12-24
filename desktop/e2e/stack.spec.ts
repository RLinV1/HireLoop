// The desktop app against a real HireLoop stack (the Compose stack, seeded
// by android/e2e/seed.py), run by .github/workflows/desktop-stack.yml. It
// skips unless HIRELOOP_E2E_API, HIRELOOP_E2E_EMAIL and
// HIRELOOP_E2E_PASSWORD are set. What the app shows is checked against what
// the API itself answers, so the test doesn't depend on the seed's names.
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";

const API = process.env.HIRELOOP_E2E_API ?? "";
const WEB = process.env.HIRELOOP_E2E_WEB ?? "";
const EMAIL = process.env.HIRELOOP_E2E_EMAIL ?? "";
const PASSWORD = process.env.HIRELOOP_E2E_PASSWORD ?? "";

test.skip(!API || !EMAIL || !PASSWORD, "Needs a running HireLoop stack (HIRELOOP_E2E_API and the seeded account)");

/** The real API, read directly, to check what the app did. */
class Direct {
  token = "";
  id = "";
  async signIn() {
    const s = await this.call("POST", "/autofill/session", { email: EMAIL, password: PASSWORD });
    this.token = s.access_token;
    this.id = (await this.call("GET", "/auth/me")).id;
  }
  async call(method: string, p: string, body?: unknown) {
    const res = await fetch(API + p, {
      method,
      headers: {
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${p}: ${res.status} ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : null;
  }
  matches(postedWithin?: number) {
    const q = postedWithin ? `&posted_within=${postedWithin}` : "";
    return this.call("GET", `/applicants/${this.id}/auto-apply/matches?size=50${q}`) as Promise<
      Array<{ id: string; company: string }>
    >;
  }
  applications() {
    return this.call("GET", `/applicants/${this.id}/applications`) as Promise<
      Array<{ job: { id: string; company: string }; stage: string }>
    >;
  }
}

const direct = new Direct();
let dataDir: string;
let app: ElectronApplication;
let page: Page;

test.beforeAll(async () => {
  await direct.signIn();
  // The Swipe tab is an experimental feature on the desktop app: on for these
  // tests. A stack older than the setting answers 404 and shows it anyway.
  await direct
    .call("PUT", `/applicants/${direct.id}/auto-apply/settings`, {
      submit_for_me: true,
      tick_terms: true,
      swipe_deck: true,
    })
    .catch(() => null);
});

test.beforeEach(async () => {
  dataDir = mkdtempSync(path.join(os.tmpdir(), "hireloop-desktop-stack-"));
  const args = [path.join(__dirname, "..", "dist", "main.js")];
  if (process.getuid?.() === 0) args.unshift("--no-sandbox");
  app = await electron.launch({
    args,
    env: { ...process.env, HIRELOOP_DESKTOP_USER_DATA: dataDir } as Record<string, string>,
    // The app's own theme, not Playwright's stand-in light one.
    colorScheme: null,
  });
  await app.evaluate(({ shell }) => {
    shell.openExternal = async () => {};
  });
  page = await app.firstWindow();
  await page.fill("#address", API);
  await page.fill("#email", EMAIL);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
});

test.afterEach(async () => {
  await app.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const topJob = () => page.locator("#card").getAttribute("data-job");

test("the deck is the API's matches, and a swipe right queues the job", async () => {
  const matches = new Set((await direct.matches()).map((m) => m.id));
  expect(matches.size).toBeGreaterThan(1);
  await expect(page.locator("#card")).toBeVisible();
  const job = (await topJob())!;
  expect(matches.has(job)).toBe(true);

  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await direct.applications()).find((a) => a.job.id === job)?.stage).toBe("queued");
  await expect.poll(topJob).not.toBe(job);

  await page.keyboard.press("u");
  await expect.poll(async () => (await direct.applications()).some((a) => a.job.id === job)).toBe(false);
  await expect.poll(topJob).toBe(job);
});

test("the Filters panel lists the stack's places and roles", async () => {
  await expect(page.locator("#card")).toBeVisible();
  await page.click("#filters-button");
  await expect(page.locator('[data-filter^="places:"]').first()).toBeVisible();
  await expect(page.locator('[data-filter^="roles:"]').first()).toBeVisible();
  await page.click("#filters-button");
});

test("the top card shows its company's logo from the stack", async () => {
  // android/e2e/seed.py keeps a logo for every seeded company's domain.
  await expect(page.locator("#card")).toBeVisible();
  const logo = page.locator("#card .logo img");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("src", /^data:image\/png;base64,/);
});

test("a swipe left skips the job for good, and Undo brings it back", async () => {
  await expect(page.locator("#card")).toBeVisible();
  const job = (await topJob())!;
  await page.click("#skip");
  await expect.poll(async () => (await direct.matches()).some((m) => m.id === job)).toBe(false);
  await page.click("#undo");
  await expect.poll(async () => (await direct.matches()).some((m) => m.id === job)).toBe(true);
  await expect.poll(topJob).toBe(job);
});

test("Past 3 Days deals only the API's three-day matches", async () => {
  const recent = new Set((await direct.matches(3)).map((m) => m.id));
  const all = (await direct.matches()).map((m) => m.id);
  await expect(page.locator("#card")).toBeVisible();
  await page.click("text=Past 3 Days");
  await expect(page.locator(".chip[aria-pressed=true]")).toHaveText("Past 3 Days");
  if (recent.size === 0) {
    await expect(page.locator("#deck-empty")).toBeVisible();
  } else {
    await expect.poll(async () => recent.has((await topJob()) ?? "")).toBe(true);
  }
  // The seed has older postings, so the filter has something to leave out.
  expect(all.some((id) => !recent.has(id))).toBe(true);
  await page.click("text=Past 3 Days");
});

test("Statistics match the applications list", async () => {
  const apps = await direct.applications();
  const applied = apps.filter((a) => ["applied", "interviewing", "offer", "rejected"].includes(a.stage)).length;
  const queued = apps.filter((a) => a.stage === "queued").length;
  await page.click("#tab-stats");
  await expect(page.locator("#tile-applied .value")).toHaveText(String(applied));
  await expect(page.locator("#tile-queued .value")).toHaveText(String(queued));
  for (const stage of ["applied", "interviewing", "rejected"]) {
    await expect(page.locator(`#stage-${stage}`)).toHaveText(String(apps.filter((a) => a.stage === stage).length));
  }
  // A saved job counts as In progress, as in the web app's Tracker.
  const started = apps.filter((a) => a.stage === "in_progress" || a.stage === "saved").length;
  await expect(page.locator("#stage-in_progress")).toHaveText(String(started));
});

test("the HireLoop tab opens the stack's website", async () => {
  test.skip(!WEB, "HIRELOOP_E2E_WEB not set");
  await expect(page.locator("#card")).toBeVisible();
  await page.click("#tab-website");
  await expect
    .poll(async () => app.evaluate(({ webContents }) => webContents.getAllWebContents().map((w) => w.getURL())))
    .toContainEqual(expect.stringContaining(WEB));
  const site = app.windows().find((w) => w.url().startsWith(WEB));
  expect(site).toBeTruthy();
  await expect(site!.locator("body")).toContainText(/HireLoop/i);
});

test("View > Appearance turns the signed-in website dark", async () => {
  test.skip(!WEB, "HIRELOOP_E2E_WEB not set");
  await expect(page.locator("#card")).toBeVisible();
  await app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()!.items.find((i) => i.label === "View")!;
    const look = view.submenu!.items.find((i) => i.label === "Appearance")!;
    look.submenu!.items.find((i) => i.label === "Dark")!.click();
  });
  await page.click("#tab-website");
  await expect.poll(() => app.windows().some((w) => w.url().startsWith(WEB))).toBe(true);
  const site = app.windows().find((w) => w.url().startsWith(WEB))!;
  await expect.poll(() => site.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(true);

  // The website's own sign-in, then its main screens, pictured for review
  // (uploaded by the workflow as desktop-stack-screens).
  await site.goto(`${WEB}/login`);
  await site.fill("#email", EMAIL);
  await site.fill("#password", PASSWORD);
  await site.press("#password", "Enter");
  await expect.poll(() => new URL(site.url()).pathname, { timeout: 30_000 }).not.toBe("/login");
  const shots = path.join(__dirname, "..", "test-results", "screens");
  for (const where of ["/home", "/jobs", "/applications", "/auto-apply", "/resumes"]) {
    await site.goto(`${WEB}${where}`);
    await site.waitForLoadState("networkidle").catch(() => {});
    await site.screenshot({ path: path.join(shots, `dark${where.replace(/\//g, "-")}.png`) });
  }
});
