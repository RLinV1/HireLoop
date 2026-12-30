import { test } from "node:test";
import assert from "node:assert/strict";
import { runChecks } from "./run-release-checks.mjs";

const SHA = "a".repeat(40);
const FILES = ["ci.yml", "openspec.yml"];

/**
 * A fake GitHub: each workflow's pull_request run on SHA starts held for
 * approval (or as `start` says), runs for `polls` polls once approved, then
 * ends as `results` says ("never" keeps it running).
 */
function github({
  results = {},
  start = {},
  mains = ["m1"],
  polls = 2,
  appearsAfter = 0,
  refuseApproval = false,
  skipped = [],
} = {}) {
  const approved = [];
  const seen = {};
  let mainReads = 0;
  let clock = 0;
  const state = {};
  return {
    approved,
    sha: SHA,
    files: FILES,
    skipped,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    api: (path, body) => {
      if (path === "git/ref/heads/main") {
        const sha = mains[Math.min(mainReads++, mains.length - 1)];
        return { object: { sha } };
      }
      const approve = /^actions\/runs\/(\d+)\/approve$/.exec(path);
      if (approve) {
        assert.ok(body);
        const file = Object.keys(state).find(
          (f) => state[f].id === Number(approve[1]),
        );
        if (refuseApproval === true || refuseApproval === file)
          throw new Error("HTTP 403");
        approved.push(file);
        state[file].status = "queued";
        state[file].conclusion = null;
        state[file].left = polls;
        return null;
      }
      assert.ok(!body, `unexpected write ${path}`);
      const file = /^actions\/workflows\/([^/]+)\/runs/.exec(path)[1];
      assert.ok(path.includes(`head_sha=${SHA}`));
      assert.ok(path.includes("event=pull_request"));
      seen[file] = (seen[file] ?? 0) + 1;
      if (seen[file] <= appearsAfter) return { workflow_runs: [] };
      state[file] ??= {
        id: 100 + Object.keys(state).length,
        html_url: `https://github.test/${file}`,
        ...(start[file] ?? {
          status: "completed",
          conclusion: "action_required",
        }),
        left: polls,
      };
      const run = state[file];
      if (run.conclusion !== "action_required" && run.status !== "completed") {
        if (run.left-- <= 0 && (results[file] ?? "success") !== "never") {
          run.status = "completed";
          run.conclusion = results[file] ?? "success";
        } else run.status = "in_progress";
      }
      return { workflow_runs: [{ ...run }] };
    },
  };
}

test("approves each held run once and returns when all pass", async () => {
  const gh = github({ appearsAfter: 1 });
  await runChecks(gh);
  assert.deepEqual(gh.approved.sort(), ["ci.yml", "openspec.yml"]);
});

test("takes a run that already passed on the commit without approving it", async () => {
  const gh = github({
    start: { "ci.yml": { status: "completed", conclusion: "success" } },
  });
  await runChecks(gh);
  assert.deepEqual(gh.approved, ["openspec.yml"]);
});

for (const result of ["failure", "cancelled", "timed_out"])
  test(`refuses when a workflow ends as ${result}`, async () => {
    await assert.rejects(
      runChecks(github({ results: { "openspec.yml": result } })),
      new RegExp(`openspec.yml: ${result} https://github.test/openspec.yml`),
    );
  });

test("says what to do when GitHub refuses the approval", async () => {
  await assert.rejects(
    runChecks(github({ refuseApproval: true })),
    /could not approve .*Approve the release pull request's waiting runs/,
  );
});

test("gives up on a workflow that never ends", async () => {
  await assert.rejects(
    runChecks(github({ results: { "ci.yml": "never" } })),
    /ci.yml did not finish/,
  );
});

test("gives up when a workflow never starts on the commit", async () => {
  await assert.rejects(
    runChecks(github({ appearsAfter: 1e6 })),
    /ci.yml, openspec.yml did not finish/,
  );
});

test("refuses when main moved while the checks ran", async () => {
  await assert.rejects(
    runChecks(github({ mains: ["m1", "m2"] })),
    /main changed while the checks ran/,
  );
});

test("keeps waiting when GitHub fails to answer one poll", async () => {
  const gh = github();
  const answer = gh.api;
  let failed = false;
  gh.api = (path, body) => {
    if (!failed && !body && path.includes("openspec.yml")) {
      failed = true;
      throw new Error("HTTP 502");
    }
    return answer(path, body);
  };
  await runChecks(gh);
  assert.ok(failed);
});

test("approves the skipped workflows' held runs once and does not wait for them", async () => {
  const gh = github({
    skipped: ["desktop.yml", "extension-browser.yml"],
    results: { "desktop.yml": "never", "extension-browser.yml": "never" },
  });
  await runChecks(gh);
  assert.deepEqual(gh.approved.sort(), [
    "ci.yml",
    "desktop.yml",
    "extension-browser.yml",
    "openspec.yml",
  ]);
});

test("leaves a skipped workflow alone when its run is not held", async () => {
  const gh = github({
    skipped: ["desktop.yml"],
    start: { "desktop.yml": { status: "completed", conclusion: "skipped" } },
  });
  await runChecks(gh);
  assert.deepEqual(gh.approved.sort(), ["ci.yml", "openspec.yml"]);
});

test("a skipped workflow that fails or is refused does not hold back the release", async () => {
  const gh = github({
    skipped: ["desktop.yml", "desktop-stack.yml"],
    refuseApproval: "desktop.yml",
    results: { "desktop-stack.yml": "failure" },
  });
  await runChecks(gh);
  assert.deepEqual(gh.approved.sort(), [
    "ci.yml",
    "desktop-stack.yml",
    "openspec.yml",
  ]);
});

test("asks again for a skipped workflow whose run has not started yet", async () => {
  const gh = github({ skipped: ["desktop.yml"], appearsAfter: 1 });
  await runChecks(gh);
  assert.ok(gh.approved.includes("desktop.yml"));
});
