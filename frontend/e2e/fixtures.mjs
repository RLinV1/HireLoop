import { mergeProcessCovs } from "@bcoe/v8-coverage";
import { test as base, expect } from "@playwright/test";
import MCR from "monocart-coverage-reports";

import { Account } from "./account.mjs";
import { REPORT } from "./report-options.mjs";

const RESUME = `<h1>Riley Tester</h1><p>riley@example.com | 631-555-0100 | New York, NY</p>
<h2>Education</h2><p><b>Stony Brook University</b> B.S. in Computer Science, Sep 2021 - May 2025</p>
<h2>Experience</h2><p><b>Software Engineer</b>, Northwind Labs, Jun 2025 - Present</p>
<ul><li>Built Python services on PostgreSQL</li><li>Cut deploy time by 80% with Docker</li></ul>
<h2>Skills</h2><p>Python, Kotlin, PostgreSQL, Docker</p>`;

async function keepCoverage(page) {
  const sources = new Map();
  let kept = [];
  const start = () => page.coverage.startJSCoverage({ resetOnNavigation: false });
  const save = async () => {
    const result = await page.coverage.stopJSCoverage();
    for (const one of result) sources.set(one.url, one.source);
    kept = mergeProcessCovs([{ result: kept }, { result }]).result;
  };
  for (const name of ["goto", "reload"]) {
    const load = page[name].bind(page);
    page[name] = async (...args) => {
      await save();
      await start();
      return load(...args);
    };
  }
  await start();
  return async () => {
    await save();
    return kept.map((one) => ({ ...one, source: sources.get(one.url) }));
  };
}

export const test = base.extend({
  resumeFile: [
    async ({ browser }, provide) => {
      const page = await browser.newPage();
      await page.setContent(RESUME);
      const file = await page.pdf();
      await page.close();
      await provide(file);
    },
    { scope: "worker" },
  ],

  problems: async ({ page, context, baseURL, resumeFile }, provide) => {
    const problems = [];
    await context.route(
      (url) => /^https?:$/.test(url.protocol) && !["localhost", "127.0.0.1"].includes(url.hostname),
      (route) => route.abort(),
    );
    context.on("page", (other) => {
      if (other !== page) other.close().catch(() => {});
    });
    page.on("dialog", (dialog) => dialog.accept().catch(() => {}));
    page.on("filechooser", (chooser) =>
      chooser
        .setFiles({ name: "Riley Tester.pdf", mimeType: "application/pdf", buffer: resumeFile })
        .catch(() => {}),
    );
    page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
    page.on("response", (response) => {
      if (response.status() >= 500 && response.url().startsWith(baseURL))
        problems.push(`${response.request().method()} ${response.url()}: ${response.status()}`);
    });
    const covered = await keepCoverage(page);
    await provide(problems);
    const all = await covered();
    if (all.length > 0) await new MCR(REPORT).add(all);
  },

  account: async ({ resumeFile }, provide) => {
    const account = await new Account().create();
    await provide(await account.fill(resumeFile));
  },
});

export async function signIn(page, account) {
  await page.goto("/login");
  await page.fill("#email", account.email);
  await page.fill("#password", account.password);
  await page.press("#password", "Enter");
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 20_000 }).not.toBe("/login");
  await page.waitForLoadState("load");
}

export { expect };
