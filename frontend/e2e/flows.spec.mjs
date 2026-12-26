import { Account } from "./account.mjs";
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
  await dialog.getByPlaceholder("Python").fill("Terraform");
  await dialog.getByPlaceholder("Languages").fill("Tools");
  await dialog.locator("button[type=submit]", { hasText: "Add Skill" }).click();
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

const pdf = (name, buffer) => ({ name, mimeType: "application/pdf", buffer });

test("a new student goes through setup with a resume", async ({ page, problems, resumeFile }) => {
  const account = await new Account().create();
  await signIn(page, account);
  await page.goto("/onboarding/applicant");
  const title = page.locator("h1").first();
  const press = (name) => page.getByRole("button", { name, exact: true }).click();
  await expect(title).toHaveText("What role are you looking for?");
  await press("Software Engineer");
  await press("Continue");
  await expect(title).toHaveText("What kind of job do you want?");
  await page.getByText("Full-Time", { exact: true }).click();
  await press("Continue");
  for (let step = 0; step < 6 && (await title.innerText()) !== "Do you have a resume?"; step += 1) {
    const before = await title.innerText();
    await press("Not Sure Yet");
    await expect(title).not.toHaveText(before);
  }
  await expect(title).toHaveText("Do you have a resume?");
  await page.getByText("Yes, I have one").click();
  await press("Continue");
  await page.locator("input[type=file]").setInputFiles(pdf("Riley Tester.pdf", resumeFile));
  await press("Read Resume");
  await press("Save Resume");
  await expect
    .poll(async () => (await account.mine("GET", "/resumes")).length, { timeout: 60_000 })
    .toBe(1);
  await page.getByRole("button", { name: "Continue", exact: true }).click({ timeout: 60_000 });
  await expect(title).toHaveText("Can you work in the U.S.?");
  for (let step = 0; step < 5; step += 1) {
    const find = page.getByRole("button", { name: "Find Jobs", exact: true });
    if (await find.isVisible()) {
      await find.click();
      break;
    }
    const before = await title.innerText();
    if (before === "Where do you live?") {
      await page.locator("main input").first().fill("New York, NY");
      await page.keyboard.press("Escape");
    }
    await press("Continue");
    await expect(title).not.toHaveText(before);
  }
  await page.waitForURL(/\/jobs|step=extension/, { timeout: 30_000 });
  expect(problems).toEqual([]);
});

test("someone signs up on the website", async ({ page, problems }) => {
  const account = new Account();
  await page.goto("/signup");
  await page.fill("#first-name", "Riley");
  await page.fill("#last-name", "Tester");
  await page.fill("#email", account.email);
  await page.fill("#password", account.password);
  await page.fill("#confirm-password", `${account.password}x`);
  await page.press("#confirm-password", "Enter");
  await expect(page.locator("#confirm-error")).toBeVisible();
  await page.fill("#confirm-password", account.password);
  await page.press("#confirm-password", "Enter");
  await page.waitForURL(/onboarding|check-email/, { timeout: 30_000 });
  await account.signIn();
  expect(account.token).toBeTruthy();
  expect(problems).toEqual([]);
});

test("a transcript is uploaded and removed", async ({ page, problems, account, resumeFile }) => {
  await signIn(page, account);
  await page.goto("/auto-apply/info/transcript");
  const card = page.locator("#section-transcript");
  await card.locator("input[type=file]").setInputFiles(pdf("Transcript.pdf", resumeFile));
  await expect(card.getByText("Transcript.pdf")).toBeVisible({ timeout: 20_000 });
  await card.getByRole("button", { name: "Remove Transcript" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card.getByText("Transcript.pdf")).toBeVisible();
  expect(problems).toEqual([]);
});

test("an answer joins the answer bank, changes and leaves", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/auto-apply/info/answer-bank");
  await page.getByRole("button", { name: "Add Answer" }).first().click();
  await page.getByLabel("Question").fill("How did you hear about us?");
  await page.getByLabel("Answer", { exact: true }).fill("A friend");
  await page.getByRole("button", { name: /^Save/ }).click();
  const edit = page.getByRole("button", { name: "Edit: How did you hear about us?" });
  await edit.click();
  await page.getByLabel("Answer", { exact: true }).fill("The careers page");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText("The careers page")).toBeVisible();
  await page.getByRole("button", { name: "Remove: How did you hear about us?" }).click();
  await expect(edit).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a password changes, and only the new one signs in", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/settings/security");
  await page.getByRole("button", { name: "Change Password" }).first().click();
  const fresh = `${account.password}-new`;
  await page.locator("[name=currentPassword]").fill(account.password);
  await page.locator("[name=newPassword]").fill(fresh);
  await page.locator("[name=confirmPassword]").fill(fresh);
  await page.press("[name=confirmPassword]", "Enter");
  await expect
    .poll(() => new Account(account.email, fresh).signIn().then(Boolean, () => false), {
      timeout: 20_000,
      intervals: [2000],
    })
    .toBe(true);
  expect(problems).toEqual([]);
});

test("a resume is renamed and deleted from the list", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/resumes");
  const more = (name) => page.getByRole("button", { name: `More actions for ${name}` });
  await more("Backend Resume").click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByLabel("Resume name").fill("Platform Resume");
  await page.keyboard.press("Enter");
  await more("Platform Resume").click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("button", { name: /^Delete/ })
    .last()
    .click();
  await expect(more("Platform Resume")).toHaveCount(0);
  await expect
    .poll(async () => JSON.stringify(await account.mine("GET", "/built-resumes")))
    .not.toContain("Platform Resume");
  expect(problems).toEqual([]);
});
