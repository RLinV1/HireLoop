import { explore } from "./explore.mjs";
import { expect, signIn, test } from "./fixtures.mjs";
import { OF_THE_ACCOUNT, SIGNED_IN } from "./pages.mjs";

const crashes = (problems) => problems.filter((one) => !/^[A-Z]+ http/.test(one));
const EVERY = [
  ...SIGNED_IN.map((address) => [address, () => address]),
  ...Object.entries(OF_THE_ACCOUNT),
];

test.describe("the API refuses every save", () => {
  test.use({ baseURL: "http://localhost:3001" });
  for (const [name, address] of EVERY)
    test(`no page breaks: ${name}`, async ({ page, problems, account }) => {
      await signIn(page, account);
      await page.goto(address(account), { waitUntil: "load" }).catch(() => {});
      await explore(page, address(account), { budget: 30_000 });
      await expect(page.locator("body")).not.toBeEmpty();
      expect(crashes(problems)).toEqual([]);
    });
});

test.describe("the API refuses every read", () => {
  test.use({ baseURL: "http://localhost:3002" });
  for (const [name, address] of EVERY)
    test(`something is shown: ${name}`, async ({ page, problems, account }) => {
      await signIn(page, account);
      await page.goto(address(account), { waitUntil: "load" }).catch(() => {});
      await expect
        .poll(async () => (await page.innerText("body")).trim().length)
        .toBeGreaterThan(20);
      expect(crashes(problems)).toEqual([]);
    });
});
