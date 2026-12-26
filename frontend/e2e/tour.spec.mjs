import { explore } from "./explore.mjs";
import { expect, signIn, test } from "./fixtures.mjs";
import { LONG, OF_THE_ACCOUNT, PUBLIC, SIGNED_IN } from "./pages.mjs";

const BUDGET = 75_000;
const LONG_BUDGET = 150_000;

async function visit(page, address, problems) {
  const answer = await page.goto(address, { waitUntil: "load" }).catch((error) => {
    if (!/interrupted by another navigation|ERR_ABORTED/.test(error.message)) throw error;
    return page.reload({ waitUntil: "load" });
  });
  expect(answer.status(), address).toBeLessThan(400);
  await page.waitForTimeout(800);
  await expect(page.getByText("Something Went Wrong")).toHaveCount(0);
  await expect(page.locator("body")).toBeVisible();
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 60));
    }
    window.scrollTo(0, 0);
  });
  await explore(page, address, {
    budget: LONG.test(address) ? LONG_BUDGET : BUDGET,
    shell: address === "/home",
  });
  expect(problems).toEqual([]);
}

for (const address of PUBLIC)
  test(`signed out: ${address}`, async ({ page, problems }) => {
    await visit(page, address, problems);
  });

for (const address of SIGNED_IN)
  test(`signed in: ${address}`, async ({ page, problems, account }) => {
    await signIn(page, account);
    await visit(page, address, problems);
  });

for (const [name, address] of Object.entries(OF_THE_ACCOUNT))
  test(`signed in: ${name}`, async ({ page, problems, account }) => {
    await signIn(page, account);
    await visit(page, address(account), problems);
  });
