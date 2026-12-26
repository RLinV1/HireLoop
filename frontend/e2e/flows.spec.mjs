import { explore } from "./explore.mjs";
import { expect, signIn, test } from "./fixtures.mjs";

test("a card dragged on the board moves the application's stage", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto("/applications?view=board");
  const board = page.getByRole("region", { name: "Applications Board" });
  const column = (name) =>
    board.locator("section").filter({ has: page.locator("h2", { hasText: name }) });
  await column("Applied").locator("li").first().dragTo(column("Interviewing"));
  await expect(column("Interviewing").locator("li")).toHaveCount(2);
  await expect
    .poll(async () => {
      const all = await account.mine("GET", "/applications");
      return all.filter((one) => one.stage === "interviewing").length;
    })
    .toBe(2);
  expect(problems).toEqual([]);
});

test("the swipe page queues, skips and takes back", async ({ page, problems, account }) => {
  await signIn(page, account);
  const queued = async () => {
    const all = await account.mine("GET", "/applications");
    return all.filter((one) => one.stage === "queued").length;
  };
  const before = await queued();
  await page.goto("/auto-apply/swipe");
  const deck = page.getByRole("region", { name: "Swipe" });
  const top = () => deck.locator("article,[aria-label*=' at ']").first();
  const first = await top().getAttribute("aria-label");
  await deck.getByRole("button", { name: "Queue" }).click();
  await expect.poll(() => top().getAttribute("aria-label")).not.toBe(first);
  await deck.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => top().getAttribute("aria-label")).toBe(first);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => top().getAttribute("aria-label")).not.toBe(first);
  const box = await top().boundingBox();
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, box.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(queued).toBe(before + 1);
  expect(problems).toEqual([]);
});

test("a skill is added in a group, and the groups can be arranged", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto("/experiences");
  await page.locator("#bank-skills-add").click();
  const dialog = page.getByRole("dialog").first();
  await dialog.getByLabel("Skill", { exact: true }).fill("Terraform");
  await dialog.getByLabel("Group", { exact: true }).fill("Tools");
  await dialog.getByRole("button", { name: "Add Skill" }).click();
  await expect(dialog.getByText("Terraform").first()).toBeVisible();
  const skills = await account.mine("GET", "/bank");
  expect(JSON.stringify(skills)).toContain("Terraform");
  await explore(page, "/experiences", { budget: 60_000 });
  expect(problems).toEqual([]);
});

test("a line typed on the resume's page is saved, undone and redone", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto(`/resumes/${account.resume}`);
  const lines = page.locator("[data-box]");
  await expect(lines.first()).toBeVisible({ timeout: 60_000 });
  const names = await lines.evaluateAll((all) => all.map((one) => one.dataset.box));
  const field = page.locator(
    "[role=textbox][contenteditable], [data-page-frame] textarea, [data-page-frame] input",
  );
  let typed = 0;
  for (const name of names) {
    const line = page.locator(`[data-box="${name}"]`).first();
    if (!(await line.isVisible())) continue;
    await line.click({ timeout: 2000 }).catch(() => {});
    if (await field.first().isVisible()) {
      await page.keyboard.type(" more");
      await page.keyboard.press("Control+b");
      await page.keyboard.press("Enter");
      typed += 1;
    }
    for (const tool of ["Move Down", "Move Up"]) {
      const button = page.getByRole("button", { name: tool, exact: true }).first();
      if ((await button.count()) && (await button.isEnabled()))
        await button.click({ timeout: 1000 }).catch(() => {});
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  }
  expect(typed).toBeGreaterThan(0);
  for (const key of ["Undo", "Redo"]) {
    const button = page.getByRole("button", { name: key, exact: true });
    await expect(button).toBeEnabled({ timeout: 20_000 });
    await button.click();
  }
  await page.waitForTimeout(3000);
  expect(problems).toEqual([]);
});

test("a resume is tailored to a job and its changes reviewed", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto(`/jobs/${account.jobs[5]}/tailor`);
  await page.getByRole("button", { name: "Next" }).click();
  const run = page.getByRole("button", { name: "Tailor Resume" });
  await expect(run).toBeEnabled({ timeout: 60_000 });
  await run.click();
  await page.waitForURL(/resumeId=/, { timeout: 120_000 });
  await expect(page.locator("[data-box]").first()).toBeVisible({ timeout: 60_000 });
  await explore(page, page.url(), { budget: 90_000 });
  expect(problems).toEqual([]);
});
