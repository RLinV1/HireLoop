import { test } from "node:test";
import assert from "node:assert/strict";
import { runChecks } from "./run-release-checks.mjs";

const SHA = "a".repeat(40);
const FILES = ["ci.yml", "openspec.yml"];

function github({
  results = {},
  old = {},
  mains = ["m1"],
  appearsAfter = 0,
} = {}) {
  const started = {};
  const polls = {};
  let mainReads = 0;
  let clock = 0;
  return {
    started,
    branch: "release-please--branches--main",
    sha: SHA,
    files: FILES,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    api: (path, body) => {
      if (path === "git/ref/heads/main") {
        const sha = mains[Math.min(mainReads++, mains.length - 1)];
        return { object: { sha } };
      }
      const file = /^actions\/workflows\/([^/]+)\//.exec(path)[1];
      if (body) {
        assert.equal(path, `actions/workflows/${file}/dispatches`);
        started[file] = body;
        return null;
      }
      assert.ok(path.includes(`head_sha=${SHA}`));
      assert.ok(path.includes("event=workflow_dispatch"));
      const runs = [...(old[file] ?? [])];
      if (started[file]) {
        polls[file] = (polls[file] ?? 0) + 1;
        if (polls[file] > appearsAfter) {
          const done = polls[file] > appearsAfter + 1;
          const result = results[file] ?? "success";
          runs.unshift({
            id: 100,
            status: done && result !== "never" ? "completed" : "in_progress",
            conclusion: done && result !== "never" ? result : null,
            html_url: `https://github.test/${file}`,
          });
        }
      }
      return { workflow_runs: runs };
    },
  };
}

test("starts every workflow on the release branch and returns when all pass", async () => {
  const gh = github({ appearsAfter: 2 });
  await runChecks(gh);
  assert.deepEqual(gh.started, {
    "ci.yml": { ref: gh.branch },
    "openspec.yml": { ref: gh.branch },
  });
});

for (const result of ["failure", "cancelled", "timed_out"])
  test(`refuses when a workflow ends as ${result}`, async () => {
    await assert.rejects(
      runChecks(github({ results: { "openspec.yml": result } })),
      new RegExp(`openspec.yml: ${result} https://github.test/openspec.yml`),
    );
  });

test("does not take an earlier run of the same commit for the new one", async () => {
  const failed = {
    id: 1,
    status: "completed",
    conclusion: "failure",
    html_url: "old",
  };
  const passed = {
    id: 2,
    status: "completed",
    conclusion: "success",
    html_url: "old",
  };
  await runChecks(github({ old: { "ci.yml": [failed] }, appearsAfter: 1 }));
  await assert.rejects(
    runChecks(
      github({
        old: { "ci.yml": [passed] },
        results: { "ci.yml": "failure" },
        appearsAfter: 1,
      }),
    ),
    /ci.yml: failure/,
  );
});

test("gives up on a workflow that never ends", async () => {
  await assert.rejects(
    runChecks(github({ results: { "ci.yml": "never" } })),
    /ci.yml did not finish/,
  );
});

test("refuses when main moved while the checks ran", async () => {
  await assert.rejects(
    runChecks(github({ mains: ["m1", "m2"] })),
    /main changed while the checks ran/,
  );
});

test("keeps waiting when GitHub fails to answer one poll", async () => {
  const gh = github({ appearsAfter: 1 });
  const answer = gh.api;
  let failed = false;
  gh.api = (path, body) => {
    if (!failed && !body && gh.started["openspec.yml"]) {
      failed = true;
      throw new Error("HTTP 502");
    }
    return answer(path, body);
  };
  await runChecks(gh);
  assert.ok(failed);
});
