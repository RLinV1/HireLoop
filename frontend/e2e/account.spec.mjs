import { Account } from "./account.mjs";
import { explore } from "./explore.mjs";
import { expect, signIn, test } from "./fixtures.mjs";

const at = (page) => new URL(page.url()).pathname;

test("a wrong password is refused and the right one signs in", async ({
  page,
  problems,
  account,
}) => {
  await page.goto("/login");
  await page.fill("#email", account.email);
  await page.fill("#password", "not the password");
  await page.press("#password", "Enter");
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(at(page)).toBe("/login");
  await signIn(page, account);
  await page.goto("/login");
  expect(at(page)).not.toBe("/login");
  expect(problems).toEqual([]);
});

test("a signed-out visitor is sent to the sign-in page", async ({ page, problems }) => {
  await page.goto("/resumes");
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  expect(at(page)).toBe("/login");
  expect(problems).toEqual([]);
});

test("a new account sets itself up", async ({ page, problems }) => {
  const account = await new Account().create();
  await signIn(page, account);
  await page.goto("/onboarding/applicant");
  await explore(page, "/onboarding/applicant", { budget: 240_000 });
  expect(problems).toEqual([]);
});

for (const step of ["resume", "contact", "extension", "practice"])
  test(`setup opened at ${step}`, async ({ page, problems, account }) => {
    await signIn(page, account);
    const address = `/onboarding/applicant?step=${step}`;
    await page.goto(address);
    await explore(page, address, { budget: 90_000 });
    expect(problems).toEqual([]);
  });

test("an account can be deleted, and then can't sign in", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/settings/security");
  await page.getByRole("button", { name: "Delete Account" }).first().click();
  await page.fill("#confirm-email", account.email);
  await page.getByRole("button", { name: "Delete Account" }).last().click();
  await expect.poll(() => at(page), { timeout: 20_000 }).not.toContain("/settings");
  await expect(account.call("POST", "/autofill/session", account)).rejects.toThrow("401");
  expect(problems).toEqual([]);
});

test("the admin pages are not there for anyone else", async ({ page, problems, account }) => {
  await signIn(page, account);
  const answer = await page.goto("/admin/scrape-health");
  await expect(page.getByRole("table")).toHaveCount(0);
  expect(answer.status()).toBeLessThan(500);
  expect(problems).toEqual([]);
});

test("the admin pages open for an admin", async ({ page, problems }, info) => {
  const admin = await new Account(
    process.env.TOUR_ADMINS.split(",")[info.retry],
    process.env.TOUR_ADMIN_PASSWORD,
  ).signIn();
  await signIn(page, admin);
  const other = await new Account().create();
  await page.goto(`/admin?q=${encodeURIComponent(other.email)}`);
  const row = page.getByRole("row").filter({ hasText: other.email });
  await row.getByRole("button", { name: /^Details for/ }).click();
  await page.getByRole("button", { name: "Make Admin" }).click();
  await page.getByRole("button", { name: "Revoke Admin" }).click();
  await expect(page.getByRole("button", { name: "Make Admin" })).toBeEnabled();
  await page.getByRole("button", { name: "Delete Account" }).click();
  const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
  await expect(dialog).toContainText(other.email);
  await dialog.getByRole("button", { name: "Delete Account" }).click();
  await expect(row).toHaveCount(0);
  await expect(other.call("POST", "/autofill/session", other)).rejects.toThrow("401");
  for (const tab of ["admins", "waitlist", "stats", "feedback", "health"]) {
    await page.goto(`/admin?tab=${tab}`);
    await expect(page.getByRole("navigation", { name: "Admin", exact: true }), tab).toBeVisible();
  }
  for (const address of [
    "/admin/scrape-health",
    "/admin/resume-reading",
    "/admin/fill-health",
    "/admin/fill-reports",
  ]) {
    await page.goto(address);
    await expect(page.getByRole("heading").first(), address).toBeVisible();
    await explore(page, address, { budget: 15_000 });
  }
  expect(problems).toEqual([]);
});
