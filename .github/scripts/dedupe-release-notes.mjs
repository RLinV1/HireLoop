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

const newestSpan = (changelog) => {
  const starts = [...changelog.matchAll(/^## \[?\d/gm)].map((m) => m.index);
  return [starts[0] ?? changelog.length, starts[1] ?? changelog.length];
};

export const newestEntry = (changelog) =>
  changelog.slice(...newestSpan(changelog));

/** Dedupes only the newest release entry of a CHANGELOG.md. */
export function dedupeChangelog(changelog, git) {
  const [from, to] = newestSpan(changelog);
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

export const gh = (args, input) =>
  execFileSync("gh", ["api", ...args], {
    encoding: "utf8",
    input,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "inherit"],
    maxBuffer: 64 * 1024 * 1024,
  });

export function findReleasePull(repo) {
  const pulls = JSON.parse(
    gh([`repos/${repo}/pulls?state=open&base=main&per_page=100`]),
  );
  // The same release pull request the workflow's merge step trusts.
  return pulls.find(
    (p) =>
      p.labels.some((l) => l.name === "autorelease: pending") &&
      (p.head.repo?.full_name ?? "").toLowerCase() === repo.toLowerCase() &&
      p.head.ref.startsWith("release-please--branches--main") &&
      p.user.login === "github-actions[bot]",
  );
}

export function readReleaseFile(repo, pr, path) {
  const file = JSON.parse(
    gh([
      `repos/${repo}/contents/${path}?ref=${encodeURIComponent(pr.head.ref)}`,
    ]),
  );
  return {
    text: Buffer.from(file.content, "base64").toString("utf8"),
    sha: file.sha,
  };
}

export function commitReleaseFile(repo, pr, { path, text, sha, message }) {
  const put = JSON.parse(
    gh(
      [`repos/${repo}/contents/${path}`, "-X", "PUT", "--input", "-"],
      JSON.stringify({
        message,
        content: Buffer.from(text, "utf8").toString("base64"),
        sha,
        branch: pr.head.ref,
      }),
    ),
  );
  // The merge step reads the pull request's head next; wait until GitHub
  // shows the new commit there, or that merge would be refused.
  for (let i = 0; i < 10; i++) {
    const head = JSON.parse(gh([`repos/${repo}/pulls/${pr.number}`])).head;
    if (head.sha === put.commit.sha) return;
    execFileSync("sleep", ["3"]);
  }
  console.log("The pull request's head has not caught up yet.");
}

function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) throw new Error("GITHUB_REPOSITORY is not set");
  const pr = findReleasePull(repo);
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

  const file = readReleaseFile(repo, pr, "CHANGELOG.md");
  const newChangelog = dedupeChangelog(file.text, localGit);
  if (newChangelog !== file.text) {
    commitReleaseFile(repo, pr, {
      path: "CHANGELOG.md",
      text: newChangelog,
      sha: file.sha,
      message: "chore: list each change once in the changelog",
    });
    console.log(`Removed repeated lines from CHANGELOG.md on ${pr.head.ref}.`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
