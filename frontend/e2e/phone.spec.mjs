import { explore } from "./explore.mjs";
import { expect, signIn, test } from "./fixtures.mjs";
import { OF_THE_ACCOUNT } from "./pages.mjs";

const PAGES = [
  "/home",
  "/jobs",
  "/applications",
  "/resumes",
  "/experiences",
  "/auto-apply",
  "/profile",
];

for (const [name, address] of [
  ...PAGES.map((one) => [one, one]),
  ...Object.entries(OF_THE_ACCOUNT),
])
  test(`on a phone: ${name}`, async ({ page, problems, account }) => {
    const where = typeof address === "string" ? address : address(account);
    await signIn(page, account);
    const answer = await page.goto(where, { waitUntil: "load" });
    expect(answer.status()).toBeLessThan(400);
    await explore(page, where, { budget: 25_000 });
    expect(problems).toEqual([]);
  });
