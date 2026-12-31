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

test("a column on the board is selected and deleted", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/applications");
  await expect(page.getByRole("link", { name: "List View" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.goto("/applications?view=board");
  const board = page.getByRole("region", { name: "Applications Board" });
  const column = board
    .locator("section")
    .filter({ has: page.locator("h2", { hasText: "Applied" }) });
  const stages = async () => {
    const all = await account.mine("GET", "/applications");
    return Object.groupBy(all, (one) =>
      one.stage === "applied" || one.stage === "skipped" ? one.stage : "kept",
    );
  };
  const before = await stages();
  await expect(column.locator("li").first()).toBeVisible();
  await column.getByRole("checkbox", { name: "Select All in Applied" }).click();
  await page.getByRole("toolbar").getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Delete/ })
    .click();
  await expect(column.locator("li")).toHaveCount(0);
  const after = await stages();
  expect(after.applied ?? []).toEqual([]);
  expect(after.kept.length).toBe(before.kept.length);
  expect(after.skipped.map((one) => one.job.id)).toEqual(before.applied.map((one) => one.job.id));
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
  const top = () => deck.getByRole("article");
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
  await expect(page.getByText(/Carefully/).first()).toBeVisible();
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
  const role = (name) => page.getByRole("button", { name, exact: true });
  for (const name of ["Accountant", "Nurse", "Teacher"]) await expect(role(name)).toBeVisible();
  const usual = page.viewportSize();
  await page.setViewportSize({ width: 1366, height: 680 });
  const column = page.locator("[data-panel-scroll]");
  expect(await column.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.setViewportSize(usual);
  await expect(role("Consultant")).toHaveCount(0);
  await press("Show More Roles");
  await expect(role("Consultant")).toBeVisible();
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
  await expect(title).toHaveText(/Can you work in the U\.S\.|Will you need visa sponsorship/);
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
  await expect(card.getByRole("button", { name: "Upload Transcript" })).toBeEnabled();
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

test("a forgotten password is replaced from the email", async ({ page, problems }) => {
  const account = await new Account().create();
  await page.goto("/login/reset-password");
  await page.locator("input[name=email]").fill(account.email);
  await page.locator("input[name=email]").press("Enter");
  const mail = "http://localhost:8025/api/v1";
  let letter;
  await expect
    .poll(
      async () => {
        const found = await (
          await fetch(`${mail}/search?query=${encodeURIComponent(`to:${account.email}`)}`)
        ).json();
        letter = found.messages?.find((one) => /reset/i.test(one.Subject));
        return Boolean(letter);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  const { HTML } = await (await fetch(`${mail}/message/${letter.ID}`)).json();
  const link = /href="([^"]+)"/.exec(HTML)[1].replaceAll("&amp;", "&");
  await page.goto(link);
  await page.waitForURL(/new-password/);
  const fresh = `${account.password}-new`;
  await page.fill("#password", fresh);
  await page.fill("#confirm-password", `${fresh}x`);
  await page.press("#confirm-password", "Enter");
  await page.fill("#confirm-password", fresh);
  await page.press("#confirm-password", "Enter");
  await expect
    .poll(() => new Account(account.email, fresh).signIn().then(Boolean, () => false), {
      timeout: 20_000,
      intervals: [2000],
    })
    .toBe(true);
  expect(problems).toEqual([]);
});

for (const choice of ["Deny", "Allow"])
  test(`Claude asks to connect, and the user answers ${choice}`, async ({
    page,
    problems,
    account,
  }) => {
    const back = "https://claude.ai/api/mcp/auth_callback";
    const api = process.env.CONNECTOR_API_URL ?? "http://localhost:8000";
    const app = await account.call("POST", "/register", {
      client_name: "Claude",
      redirect_uris: [back],
      token_endpoint_auth_method: "client_secret_post",
    });
    const asked = new URL(`${api}/authorize`);
    asked.search = new URLSearchParams({
      response_type: "code",
      client_id: app.client_id,
      redirect_uri: back,
      state: "tour",
      code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      code_challenge_method: "S256",
    });
    const started = await fetch(asked, { redirect: "manual" });
    await signIn(page, account);
    await page.goto(started.headers.get("location"));
    const answered = page.waitForRequest((one) => one.url().startsWith(back));
    await page.getByRole("button", { name: choice, exact: true }).click();
    const sent = new URL((await answered).url()).searchParams;
    expect(sent.has("code")).toBe(choice === "Allow");
    expect(sent.has("error")).toBe(choice === "Deny");
    expect(problems).toEqual([]);
  });

test("LinkedIn connections are imported and removed", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/settings/integrations");
  const card = page.locator("section[aria-labelledby=linkedin-connections]");
  await expect(card.getByText("Loading your connections")).toHaveCount(0);
  const rows = [
    "First Name,Last Name,URL,Email Address,Company,Position,Connected On",
    "Sam,Rivera,https://www.linkedin.com/in/sam-rivera,,Acmeworks,Engineer,01 Mar 2025",
  ];
  await card.locator("input[type=file]").setInputFiles({
    name: "Connections.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(rows.join("\n")),
  });
  await expect(card.getByRole("status").last()).toContainText("Imported 1");
  await card.getByRole("button", { name: "Remove All" }).click();
  await card
    .getByRole("button", { name: /^Remove/ })
    .last()
    .click();
  await expect(card.getByText("Your imported connections are removed.")).toBeVisible();
  expect(problems).toEqual([]);
});

test("a skill group is edited from the resume's page", async ({ page, problems, account }) => {
  for (const name of ["Terraform", "Ansible"])
    await account.mine("POST", "/bank/skills", { name, group: "Tools" });
  const { id } = await account.mine("POST", "/built-resumes", { name: "Grouped Resume" });
  await signIn(page, account);
  await page.goto(`/resumes/${id}`);
  const lines = page.getByRole("button", { name: "Skill, page 1" });
  await expect(lines.first()).toBeVisible({ timeout: 60_000 });
  const handle = page.getByRole("button", { name: "Tools: move, or open its menu" });
  for (const line of await lines.all()) {
    await line.hover({ force: true });
    if (await handle.isVisible()) break;
  }
  await handle.click();
  await page.getByRole("menuitem", { name: "Edit Skill Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit Skill Group" });
  const remove = (name) => dialog.getByRole("button", { name: `Remove ${name} from this resume` });
  await dialog.getByLabel("Add a Skill").fill("Pulumi");
  await dialog.getByLabel("Add a Skill").press("Enter");
  await expect(remove("Pulumi")).toBeVisible();
  await remove("Ansible").click();
  await expect(remove("Ansible")).toHaveCount(0);
  await dialog.getByLabel("Group Name").fill("Platform");
  await dialog.getByLabel("Group Name").press("Enter");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(async () => {
    await page.mouse.move(0, 0);
    await lines.first().hover({ force: true });
    await expect(
      page.getByRole("button", { name: "Platform: move, or open its menu" }),
    ).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  expect(problems).toEqual([]);
});

test("a long resume is fitted to one page", async ({ page, problems, account }) => {
  for (let at = 1; at <= 7; at += 1)
    await account.mine("POST", "/bank/entries", {
      section: "experience",
      title: `Engineer ${at}`,
      organization: `Company ${at}`,
      start_month: `20${10 + at}-01`,
      end_month: `20${10 + at}-12`,
      end_kind: "month",
      bullets: Array.from(
        { length: 5 },
        (_, line) =>
          `Built service ${at}.${line} in Python and cut its response time by ${line + 10}%`,
      ),
    });
  const { id } = await account.mine("POST", "/built-resumes", { name: "Long Resume" });
  await signIn(page, account);
  await page.goto(`/resumes/${id}`);
  const fit = page.getByRole("button", { name: "Fit to One Page" }).first();
  await fit.click({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: /Fit to One Page|Fitting/ })).toHaveCount(0, {
    timeout: 120_000,
  });
  await page.getByRole("button", { name: "Cut From Resume" }).click();
  const back = page.getByRole("checkbox", { name: /on this resume/ }).first();
  await back.click();
  await expect(back).toBeChecked();
  expect(problems).toEqual([]);
});

test("a section of the user's own is added, renamed and deleted", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto("/experiences");
  await page.locator("#bank-add-section").click();
  const card = page.locator("#bank-add-section-card");
  await card.getByLabel("Section Name").fill("Volunteering");
  await card.getByRole("radio").last().check({ force: true });
  await card.getByRole("button", { name: "Add Section", exact: true }).click();
  await expect(card).toHaveCount(0);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const more = page.locator("[id^=bank-][id$=-more]").last();
  await more.click();
  await page.getByRole("menuitem", { name: "Rename Section" }).click();
  await page.getByLabel("Section Name").fill("Community Work");
  await page.getByRole("button", { name: "Save Name" }).click();
  await expect(page.getByRole("heading", { name: "Community Work" })).toBeVisible();
  await more.click();
  await page.getByRole("menuitem", { name: "Delete Section" }).click();
  await page.getByRole("button", { name: "Delete Section" }).last().click();
  await expect(page.getByRole("heading", { name: "Community Work" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a photo is added, removed, brought back and removed for good", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  const buffer = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 300 } });
  await page.goto("/settings/personal");
  const add = page.getByRole("button", { name: "Add Photo" });
  await expect(add).toBeEnabled();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "me.png", mimeType: "image/png", buffer });
  const remove = page.getByRole("button", { name: "Remove Photo" });
  await expect(remove).toBeEnabled({ timeout: 20_000 });
  await remove.click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(page.getByText("Your photo is removed.")).toHaveCount(0, { timeout: 30_000 });
  await page.reload();
  await expect(add).toBeVisible();
  expect(problems).toEqual([]);
});

test("the Claude prompt is copied without showing and can be revoked", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto("/settings/ai");
  await page.getByRole("button", { name: "Copy Prompt for Claude" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  const token = prompt.match(/Bearer (hl_[\w-]+)/)[1];
  await expect(page.locator("body")).not.toContainText(token);
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByRole("button", { name: "Revoke" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("the landing page's loop, panels and reviews move when they are used", async ({
  page,
  problems,
}) => {
  await page.goto("/");
  const loop = page.getByRole("figure", { name: "How one application goes round HireLoop" });
  const step = (name) => loop.getByRole("button", { name, exact: true });
  await expect(step("Tailor")).toHaveAttribute("aria-current", "step", { timeout: 15_000 });
  for (const [name, line] of [
    ["Fill", "Skip the retyping"],
    ["Track", "Know where you stand"],
    ["Answer", "Start from a draft"],
    ["Find", "Find jobs that fit you"],
  ]) {
    await step(name).click();
    await expect(step(name)).toHaveAttribute("aria-current", "step");
    await expect(loop.getByText(line)).toBeVisible();
  }

  const panels = page.getByRole("region", { name: "Find it. Tailor it. Send it." });
  for (const name of ["Resume Builder", "Application Tracker", "Job Matching"]) {
    const panel = panels.getByRole("button", { name, exact: true });
    await panel.click();
    await expect(panel).toHaveAttribute("aria-expanded", "true");
    await expect(panels.locator('button[aria-expanded="true"]')).toHaveCount(1);
  }
  await expect(panels.getByRole("button", { name: "Resume Builder" })).toHaveAttribute(
    "aria-expanded",
    "true",
    { timeout: 10_000 },
  );

  const reviews = page.getByRole("region", { name: "What people say" });
  const left = async () => (await reviews.locator("ul").first().boundingBox()).x;
  await reviews.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const start = await left();
  await expect.poll(left).toBeLessThan(start - 20);
  await expect(reviews.getByRole("button")).toHaveCount(0);
  await reviews.hover();
  const held = await left();
  await page.waitForTimeout(1000);
  expect(await left()).toBeCloseTo(held, 0);
  expect(problems).toEqual([]);
});

test("feedback is sent from a popup over the page", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/jobs");
  const menu = page.getByRole("button", { name: /account menu/ });
  const dialog = page.getByRole("dialog", { name: "Send Feedback" });
  const open = async () => {
    await menu.click();
    await page.getByRole("menuitem", { name: "Send Feedback" }).click();
    await expect(dialog).toBeVisible();
  };
  await open();
  expect(new URL(page.url()).pathname).toBe("/jobs");
  await dialog.getByLabel("Your Feedback").fill("Sort by pay");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(menu).toBeFocused();

  await page.setViewportSize({ width: 375, height: 667 });
  await open();
  const box = await dialog.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  await expect(dialog.getByLabel("Your Feedback")).toHaveValue("Sort by pay");
  await dialog.getByRole("button", { name: "Send Feedback" }).click();
  const thanks = page.getByRole("dialog", { name: "Thank You" });
  await expect(thanks).toBeVisible();
  await thanks.getByRole("button", { name: "Close" }).last().click();
  await expect(thanks).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/jobs");
  expect(problems).toEqual([]);
});

test("the old feedback address opens the popup on Help", async ({ page, problems, account }) => {
  await signIn(page, account);
  await page.goto("/feedback");
  const dialog = page.getByRole("dialog", { name: "Send Feedback" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/help$/);
  await page.getByRole("button", { name: "Send Feedback" }).click();
  await expect(dialog).toBeVisible();
  expect(problems).toEqual([]);
});

test("What's New and Help open from the bar, and from the phone's menu", async ({
  page,
  problems,
  account,
}) => {
  await signIn(page, account);
  await page.goto("/jobs");
  const dialog = page.getByRole("dialog", { name: "What's New" });

  await page.getByRole("button", { name: /account menu/ }).click();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "What's New" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Help" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "What's New" }).click();
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox()).height).toBeGreaterThan(600);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByRole("button", { name: "Open Menu" }).click();
  await page.getByRole("button", { name: "What's New" }).click();
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(667);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "Open Menu" }).click();
  await page.getByRole("link", { name: "Help" }).click();
  await expect(page).toHaveURL(/\/help$/);
  expect(problems).toEqual([]);
});

test("a newer resume says what it changed", async ({ page, problems, account, browser }) => {
  const maker = await browser.newPage();
  await maker.setContent(`<h1>Riley Tester</h1><p>riley@example.com | 631-555-0100</p>
<h2>Education</h2><p><b>Stony Brook University</b> B.S. in Computer Science, Sep 2021 - May 2025</p>
<h2>Experience</h2><p><b>Software Engineer</b>, Northwind Labs, Jun 2025 - Present</p>
<ul><li>Built Python services on PostgreSQL</li><li>Cut deploy time by 95% with Docker</li></ul>
<p><b>Teaching Assistant</b>, Stony Brook University, Sep 2024 - May 2025</p>
<ul><li>Taught 40 students to write tests</li></ul>
<h2>Skills</h2><p>Python, Kotlin, PostgreSQL, Docker, Terraform</p>`);
  const newer = await maker.pdf();
  await maker.close();
  await signIn(page, account);
  await page.goto("/resumes");
  await page.locator("input[type=file]").first().setInputFiles(pdf("Riley Tester 2027.pdf", newer));
  const dialog = page.getByRole("dialog", { name: "What Changed in Your Experiences" });
  await expect(dialog).toBeVisible({ timeout: 60_000 });
  await expect(dialog).toContainText("Cut deploy time by 80% with Docker");
  await expect(dialog).toContainText("Cut deploy time by 95% with Docker");
  await expect(dialog).toContainText("Terraform");
  await expect(dialog.getByRole("heading", { name: /^Removed/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);
  expect(problems).toEqual([]);
});
