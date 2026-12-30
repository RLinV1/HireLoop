import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

// The workflows whose jobs `main`'s "Main checks" ruleset requires.
const FILES = ["ci.yml", "openspec.yml", "versions.yml"];
// Workflows that also start on the release pull request, because it changes
// desktop/ and extension/ version numbers, but skip every job there
// (`if: !startsWith(github.head_ref, 'release-please--')`). Unapproved, their
// held runs end as failures with no jobs once the pull request merges, and
// the release commit shows red. Approved, they end as skipped in seconds.
// Nothing waits for them: none is a required check.
const SKIPPED = ["desktop.yml", "desktop-stack.yml", "extension-browser.yml"];
const POLL_MS = 20_000;
const LIMIT_MS = 45 * 60_000;

/**
 * The release pull request's own checks, on the commit about to be merged.
 * GitHub holds the pull_request runs of a pull request opened with the
 * workflow's token for approval, and the ruleset counts only those runs
 * (2026-12-21: runs started with workflow_dispatch on the same commit all
 * passed, and the merge was still refused, "14 of 14 required status checks
 * are expected"). So each held run is approved, once, and waited for.
 */
export async function runChecks({ api, sleep, now, files, skipped = [], sha }) {
  const mainSha = () => api("git/ref/heads/main").object.sha;
  const latest = (file) => {
    try {
      const { workflow_runs: runs } = api(
        `actions/workflows/${file}/runs?event=pull_request&head_sha=${sha}&per_page=100`,
      );
      return runs[0] ?? null;
    } catch (error) {
      console.log(`${file}: no answer, asking again: ${error.message}`);
      return null;
    }
  };

  const main = mainSha();
  const approved = new Set();
  const end = now() + LIMIT_MS;
  const waiting = new Set(files);
  const toRelease = new Set(skipped);
  for (;;) {
    for (const file of [...toRelease]) {
      const run = latest(file);
      if (!run) continue;
      toRelease.delete(file);
      if (run.conclusion !== "action_required") continue;
      try {
        api(`actions/runs/${run.id}/approve`, {});
        console.log(`${file}: approved ${run.html_url} (its jobs skip)`);
      } catch (error) {
        console.log(
          `${file}: could not approve ${run.html_url}: ${error.message}`,
        );
      }
    }
    for (const file of [...waiting]) {
      const run = latest(file);
      if (!run) continue;
      if (run.conclusion === "action_required") {
        if (!approved.has(run.id)) {
          try {
            api(`actions/runs/${run.id}/approve`, {});
          } catch (error) {
            throw new Error(
              `${file}: could not approve ${run.html_url} (${error.message}). Approve the release pull request's waiting runs on GitHub, then run the Release workflow again`,
            );
          }
          approved.add(run.id);
          console.log(`${file}: approved ${run.html_url}`);
        }
        continue;
      }
      if (run.status !== "completed") continue;
      if (run.conclusion !== "success")
        throw new Error(`${file}: ${run.conclusion} ${run.html_url}`);
      waiting.delete(file);
    }
    if (!waiting.size) break;
    if (now() > end)
      throw new Error(`${[...waiting].join(", ")} did not finish in time`);
    await sleep(POLL_MS);
  }

  if (mainSha() !== main)
    throw new Error(
      "main changed while the checks ran: run the Release workflow again",
    );
}

async function main() {
  const [, sha] = process.argv.slice(2);
  const repo = process.env.GITHUB_REPOSITORY;
  const api = (path, body) => {
    const out = execFileSync(
      "gh",
      [
        "api",
        `repos/${repo}/${path}`,
        ...(body ? ["-X", "POST", "--input", "-"] : []),
      ],
      { encoding: "utf8", input: body ? JSON.stringify(body) : undefined },
    );
    return out ? JSON.parse(out) : null;
  };
  await runChecks({
    api,
    sleep: delay,
    now: Date.now,
    files: FILES,
    skipped: SKIPPED,
    sha,
  });
  console.log(`Every check passed on ${sha}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
