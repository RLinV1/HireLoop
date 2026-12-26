// The desktop app against a real HireLoop stack (the Compose stack, seeded
// by android/e2e/seed.py), run by .github/workflows/desktop-stack.yml. It
// skips unless HIRELOOP_E2E_API, HIRELOOP_E2E_WEB, HIRELOOP_E2E_EMAIL and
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

test.skip(
  !API || !WEB || !EMAIL || !PASSWORD,
  "Needs a running HireLoop stack (HIRELOOP_E2E_API, HIRELOOP_E2E_WEB and the seeded account)",
);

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
let site: Page;

test.beforeAll(async () => {
  await direct.signIn();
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
  await page.fill("#address", WEB);
  await page.click("button[type=submit]");
  await expect.poll(() => app.windows().some((w) => w.url().startsWith(WEB)), { timeout: 30_000 }).toBe(true);
  site = app.windows().find((w) => w.url().startsWith(WEB))!;
  await expect.poll(() => new URL(site.url()).pathname, { timeout: 30_000 }).toBe("/login");
  await site.fill("#email", EMAIL);
  await site.fill("#password", PASSWORD);
  await site.press("#password", "Enter");
  await expect.poll(() => new URL(site.url()).pathname, { timeout: 30_000 }).not.toBe("/login");
});

test.afterEach(async () => {
  await app.close();
  rmSync(dataDir, { recursive: true, force: true });
});

test("the counts the tray reads are the API's", async () => {
  const stages = (await direct.applications()).map((a) => a.stage);
  const counts = await site.evaluate(async () => (await fetch("/api/auto-apply-counts")).json());
  expect(counts).toEqual({
    queued: stages.filter((s) => s === "queued").length,
    needs_you: stages.filter((s) => s === "needs_you").length,
  });
});

test("the window shows the website's own pages, light and dark", async () => {
  test.setTimeout(180_000);
  const shots = path.join(__dirname, "..", "test-results", "screens");
  for (const look of ["Light", "Dark"]) {
    await app.evaluate(({ Menu }, label) => {
      const view = Menu.getApplicationMenu()!.items.find((i) => i.label === "View")!;
      const appearance = view.submenu!.items.find((i) => i.label === "Appearance")!;
      appearance.submenu!.items.find((i) => i.label === label)!.click();
    }, look);
    await expect
      .poll(() => site.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches))
      .toBe(look === "Dark");
    for (const where of ["/home", "/jobs", "/applications", "/auto-apply", "/resumes"]) {
      await site.goto(`${WEB}${where}`);
      expect(new URL(site.url()).pathname).toBe(where);
      await site.waitForLoadState("networkidle").catch(() => {});
      await site.screenshot({ path: path.join(shots, `${look.toLowerCase()}${where.replace(/\//g, "-")}.png`) });
    }
  }
});

test("Change Server ends the session at the server, and only that one", async () => {
  const refresh = (token: string) =>
    fetch(`${API}/autofill/session/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: token }),
    });
  const other = await direct.call("POST", "/autofill/session", { email: EMAIL, password: PASSWORD });
  const mine = await refreshToken();
  expect(mine).not.toBe(other.refresh_token);

  await app.evaluate(({ Menu }) => {
    const file = Menu.getApplicationMenu()!.items.find((i) => i.label === "File")!;
    file.submenu!.items.find((i) => i.label === "Change Server…")!.click();
  });
  await expect(page.locator("#address")).toBeVisible({ timeout: 15_000 });

  expect((await refresh(mine)).status).toBe(401);
  expect((await refresh(other.refresh_token)).status).toBe(200);
});

async function refreshToken(): Promise<string> {
  const all = await app.evaluate(({ webContents }, web) => {
    const view = webContents.getAllWebContents().find((contents) => contents.getURL().startsWith(web))!;
    return view.session.cookies.get({});
  }, WEB);
  const cookies = all
    .filter(({ name }) => /^sb-.+-auth-token(\.\d+)?$/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const value = cookies.map((cookie) => decodeURIComponent(cookie.value)).join("");
  expect(value.startsWith("base64-")).toBe(true);
  const session = JSON.parse(Buffer.from(value.slice("base64-".length), "base64url").toString("utf8"));
  expect(session.refresh_token).toBeTruthy();
  return session.refresh_token;
}
