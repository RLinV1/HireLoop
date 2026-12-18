import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const FILES = ["ci.yml", "openspec.yml", "versions.yml"];
const POLL_MS = 20_000;
const LIMIT_MS = 45 * 60_000;

export async function runChecks({ api, sleep, now, files, branch, sha }) {
  const mainSha = () => api("git/ref/heads/main").object.sha;
  const runsOf = (file) =>
    api(
      `actions/workflows/${file}/runs?event=workflow_dispatch&head_sha=${sha}&per_page=100`,
    ).workflow_runs;

  const poll = (file) => {
    try {
      return runsOf(file);
    } catch (error) {
      console.log(`${file}: no answer, asking again: ${error.message}`);
      return [];
    }
  };

  const main = mainSha();
  const earlier = new Map();
  for (const file of files) {
    earlier.set(file, new Set(runsOf(file).map((run) => run.id)));
    api(`actions/workflows/${file}/dispatches`, { ref: branch });
  }

  const end = now() + LIMIT_MS;
  const waiting = new Set(files);
  while (waiting.size) {
    if (now() > end)
      throw new Error(`${[...waiting].join(", ")} did not finish in time`);
    await sleep(POLL_MS);
    for (const file of waiting) {
      const run = poll(file).find((r) => !earlier.get(file).has(r.id));
      if (run?.status !== "completed") continue;
      if (run.conclusion !== "success")
        throw new Error(`${file}: ${run.conclusion} ${run.html_url}`);
      waiting.delete(file);
    }
  }

  if (mainSha() !== main)
    throw new Error(
      "main changed while the checks ran: run the Release workflow again",
    );
}

async function main() {
  const [branch, sha] = process.argv.slice(2);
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
    branch,
    sha,
  });
  console.log(`Every check passed on ${sha}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
