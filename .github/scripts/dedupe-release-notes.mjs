// Lists each change once in the pending release's notes.
//
// A pull request merged with "Create a merge commit" reaches main twice: as
// its own commits and as the merge commit, whose message carries the pull
// request title. Release Please reads both, so a change can show up twice in
// the release notes (2026-12-13: "pick the resume a job gets before the fill"
// as 616916c and 364b3f2). This script removes those extra lines from the open
// release pull request's body (the GitHub Release notes come from it) and from
// the newest CHANGELOG.md entry on its branch. docs/releases.md.
//
// Two rules, in this order:
// 1. A merge commit's line goes when a commit from that pull request's own
//    branch is also listed: the branch's lines already say what it changed.
// 2. Lines with the same text are listed once, keeping a non-merge commit.
//
// Run from a full-history checkout of main, in the Release workflow:
//   node .github/scripts/dedupe-release-notes.mjs
// It needs GH_TOKEN and GITHUB_REPOSITORY. Node standard library and gh only.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const LINE =
  /^\* (?<text>.+?) \(\[[0-9a-f]{7,40}\]\(https:\/\/github\.com\/[^)\s]+\/commit\/(?<sha>[0-9a-f]{40})\)\)\s*$/;
// "([#94](https://github.com/o/r/issues/94))" before the commit link.
const ISSUE_REF = / \(\[#\d+\]\([^)\s]+\)\)$/;

const parseLines = (markdown) =>
  markdown.split("\n").map((raw, index) => {
    const m = LINE.exec(raw);
    if (!m) return { raw, index };
    const text = m.groups.text.replace(ISSUE_REF, "").trim();
    return { raw, index, text, sha: m.groups.sha };
  });

/**
 * Returns the notes with the extra lines removed.
 * git.parents(sha) gives a commit's parent SHAs (empty when unknown).
 * git.branchCommits(sha) gives the SHAs a merge commit brought in.
 */
export function dedupeNotes(markdown, git) {
  const lines = parseLines(markdown);
  const entries = lines.filter((l) => l.sha);
  const isMerge = new Map(
    entries.map((e) => [e.sha, git.parents(e.sha).length > 1]),
  );
  const drop = new Set();

  for (const e of entries) {
    if (!isMerge.get(e.sha)) continue;
    const brought = git.branchCommits(e.sha);
    if (entries.some((o) => o.sha !== e.sha && brought.has(o.sha)))
      drop.add(e.index);
  }

  const byText = new Map();
  for (const e of entries) {
    if (drop.has(e.index)) continue;
    if (!byText.has(e.text)) byText.set(e.text, []);
    byText.get(e.text).push(e);
  }
  for (const group of byText.values()) {
    if (group.length < 2) continue;
    const keep = group.find((e) => !isMerge.get(e.sha)) ?? group[0];
    for (const e of group) if (e !== keep) drop.add(e.index);
  }

  return lines
    .filter((l) => !drop.has(l.index))
    .map((l) => l.raw)
    .join("\n");
}

/** Dedupes only the newest release entry of a CHANGELOG.md. */
export function dedupeChangelog(changelog, git) {
  const starts = [...changelog.matchAll(/^## \[?\d/gm)].map((m) => m.index);
  if (starts.length === 0) return changelog;
  const from = starts[0];
  const to = starts[1] ?? changelog.length;
  return (
    changelog.slice(0, from) +
    dedupeNotes(changelog.slice(from, to), git) +
    changelog.slice(to)
  );
}

const SHA = /^[0-9a-f]{40}$/;

export const localGit = {
  parents(sha) {
    if (!SHA.test(sha)) return [];
    try {
      const out = execFileSync(
        "git",
        ["rev-list", "--parents", "-n", "1", sha],
        {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        },
      );
      return out.trim().split(/\s+/).slice(1);
    } catch {
      return [];
    }
  },
  branchCommits(sha) {
    const parents = this.parents(sha);
    if (parents.length < 2) return new Set();
    const out = execFileSync(
      "git",
      ["rev-list", ...parents.slice(1), "--not", parents[0]],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return new Set(out.split("\n").filter(Boolean));
  },
};

const gh = (args, input) =>
  execFileSync("gh", ["api", ...args], {
    encoding: "utf8",
    input,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "inherit"],
    maxBuffer: 64 * 1024 * 1024,
  });

function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) throw new Error("GITHUB_REPOSITORY is not set");
  const pulls = JSON.parse(
    gh([`repos/${repo}/pulls?state=open&base=main&per_page=100`]),
  );
  // The same release pull request the workflow's merge step trusts.
  const pr = pulls.find(
    (p) =>
      p.labels.some((l) => l.name === "autorelease: pending") &&
      (p.head.repo?.full_name ?? "").toLowerCase() === repo.toLowerCase() &&
      p.head.ref.startsWith("release-please--branches--main") &&
      p.user.login === "github-actions[bot]",
  );
  if (!pr) {
    console.log("No release pull request is open: nothing to tidy.");
    return;
  }

  const body = pr.body ?? "";
  const newBody = dedupeNotes(body, localGit);
  if (newBody !== body) {
    gh(
      [`repos/${repo}/pulls/${pr.number}`, "-X", "PATCH", "--input", "-"],
      JSON.stringify({ body: newBody }),
    );
    console.log(`Removed repeated lines from #${pr.number}'s notes.`);
  } else {
    console.log(`#${pr.number}'s notes list each change once already.`);
  }

  const branch = pr.head.ref;
  const file = JSON.parse(
    gh([
      `repos/${repo}/contents/CHANGELOG.md?ref=${encodeURIComponent(branch)}`,
    ]),
  );
  const changelog = Buffer.from(file.content, "base64").toString("utf8");
  const newChangelog = dedupeChangelog(changelog, localGit);
  if (newChangelog !== changelog) {
    const put = JSON.parse(
      gh(
        [`repos/${repo}/contents/CHANGELOG.md`, "-X", "PUT", "--input", "-"],
        JSON.stringify({
          message: "chore: list each change once in the changelog",
          content: Buffer.from(newChangelog, "utf8").toString("base64"),
          sha: file.sha,
          branch,
        }),
      ),
    );
    console.log(`Removed repeated lines from CHANGELOG.md on ${branch}.`);
    // The merge step reads the pull request's head next; wait until GitHub
    // shows the new commit there, or that merge would be refused.
    for (let i = 0; i < 10; i++) {
      const head = JSON.parse(gh([`repos/${repo}/pulls/${pr.number}`])).head;
      if (head.sha === put.commit.sha) return;
      execFileSync("sleep", ["3"]);
    }
    console.log("The pull request's head has not caught up yet.");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
