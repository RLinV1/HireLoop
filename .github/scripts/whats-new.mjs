import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import {
  commitReleaseFile,
  findReleasePull,
  gh,
  newestEntry,
  readReleaseFile,
} from "./dedupe-release-notes.mjs";

export const WHATS_NEW = "frontend/src/lib/whats-new.json";
const LONGEST = 240;
const MOST = 5;
const QUIET = "Fixes and small improvements.";
const LINE = /^\**What['’]s New:\**[ \t]*(\S.*?)\s*$/im;
const isNone = (line) => /^none\.?$/i.test(line);

export const noteLine = (body) => LINE.exec(body ?? "")?.[1] ?? null;

export function noteProblem(title, body) {
  const line = noteLine(body);
  if (!line)
    return /^(feat|fix)(\([^)]*\))?!?:/.test(title)
      ? `A feature or bug fix needs a line in its description that tells users about it in plain English: a short title, then what it does for them, such as "What's New: Swipe to apply. Swipe right on a job and Auto Apply puts it in your queue." Write "What's New: none" when users won't notice it.`
      : null;
  return line.length > LONGEST
    ? `The "What's New:" line has ${line.length} characters. Keep it to ${LONGEST}.`
    : null;
}

const fromTitle = (text) => {
  const plain = text.replace(/^\*\*[^*]+:\*\* /, "").replaceAll("`", "");
  return `${plain[0].toUpperCase()}${plain.slice(1)}.`;
};

export function releaseEntry(section, bodyOf) {
  const [, version, date] =
    /^## \[(\d+\.\d+\.\d+)\].*\((\d{4}-\d{2}-\d{2})\)/m.exec(section) ?? [];
  if (!version) throw new Error("The newest changelog entry has no version");

  const features = [];
  const others = [];
  const fixes = [];
  let part = "";
  for (const row of section.split("\n")) {
    if (row.startsWith("### ")) part = row.slice(4).trim();
    const bullet = /^\* (.+?) \(\[/.exec(row);
    if (!bullet) continue;
    const number = /\(\[#(\d+)\]\([^)]*\)\) \(\[[0-9a-f]{7}/.exec(row)?.[1];
    const line = number ? noteLine(bodyOf(Number(number))) : null;
    if (line) {
      if (!isNone(line))
        ({ Features: features, Fixes: fixes })[part]?.push(line) ??
          others.push(line);
    } else if (part === "Features") features.push(fromTitle(bullet[1]));
  }
  const top = (lines) => [...new Set(lines)].slice(0, MOST);
  const changes = top([...features, ...others]);
  return {
    version,
    date,
    changes: changes.length ? changes : [QUIET],
    ...(fixes.length && { fixes: top(fixes) }),
  };
}

export const addRelease = (releases, entry) => [
  entry,
  ...releases.filter((release) => release.version !== entry.version),
];

function write() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) throw new Error("GITHUB_REPOSITORY is not set");
  const pull = findReleasePull(repo);
  if (!pull) {
    console.log("No release pull request is open: nothing to write.");
    return;
  }
  const changelog = readReleaseFile(repo, pull, "CHANGELOG.md").text;
  const entry = releaseEntry(
    newestEntry(changelog),
    (number) => JSON.parse(gh([`repos/${repo}/issues/${number}`])).body,
  );
  const file = readReleaseFile(repo, pull, WHATS_NEW);
  const text = `${JSON.stringify(addRelease(JSON.parse(file.text), entry), null, 2)}\n`;
  if (text === file.text) {
    console.log(`What's New already covers ${entry.version}.`);
    return;
  }
  commitReleaseFile(repo, pull, {
    path: WHATS_NEW,
    text,
    sha: file.sha,
    message: `chore: write What's New for ${entry.version}`,
  });
  console.log(`Wrote What's New for ${entry.version}:`, entry.changes);
}

function check() {
  const { pull_request: pull } = JSON.parse(
    readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  const problem = noteProblem(pull.title, pull.body);
  if (!problem) return;
  console.error(problem);
  process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  process.argv[2] === "check" ? check() : write();
