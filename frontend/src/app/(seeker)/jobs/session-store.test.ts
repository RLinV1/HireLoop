import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { JOB_SESSION_KEYS, clearJobSession, sessionStore } from "./session-store.ts";

/** A sessionStorage in memory, as the browser's own behaves. */
class FakeStorage {
  items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value));
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

let storage: FakeStorage;
beforeEach(() => {
  storage = new FakeStorage();
  (globalThis as { sessionStorage?: unknown }).sessionStorage = storage;
});

test("a store reads what storage kept, and mirrors its writes there", () => {
  storage.setItem("workit:feed-pages", JSON.stringify({ n: 1 }));
  const store = sessionStore<{ n: number }>("workit:feed-pages");
  assert.deepEqual(store.read(), { n: 1 });
  store.write({ n: 2 });
  assert.equal(storage.getItem("workit:feed-pages"), JSON.stringify({ n: 2 }));
});

test("clearJobSession drops every store's value in memory and in storage", () => {
  const shown = sessionStore<{ score: number }>("workit:shown-list");
  const stages = sessionStore<Record<string, string>>("workit:stage-changes");
  shown.write({ score: 91 });
  stages.write({ job1: "applied" });
  let told = 0;
  const stop = shown.subscribe(() => told++);

  clearJobSession();

  // The next account in this tab reads nothing of the last one's.
  assert.equal(shown.read(), null);
  assert.equal(stages.read(), null);
  assert.equal(storage.getItem("workit:shown-list"), null);
  assert.equal(storage.getItem("workit:stage-changes"), null);
  assert.equal(told, 1, "a mounted reader is told, so it draws again");
  stop();
});

test("clearJobSession clears a key no store in this page has read yet", () => {
  // A reload, then Sign Out before the Jobs page loads its stores.
  for (const key of JOB_SESSION_KEYS) storage.setItem(key, '{"old":true}');
  clearJobSession();
  for (const key of JOB_SESSION_KEYS) assert.equal(storage.getItem(key), null, key);
});

test("clearJobSession leaves other session keys alone", () => {
  storage.setItem("workit:scroll", "{}");
  storage.setItem("workit.draft.intake", "{}");
  clearJobSession();
  assert.equal(storage.getItem("workit:scroll"), "{}");
  assert.equal(storage.getItem("workit.draft.intake"), "{}");
});

test("clearJobSession works with storage off", () => {
  const store = sessionStore<number>("workit:feed-snapshot");
  (globalThis as { sessionStorage?: unknown }).sessionStorage = {
    getItem() {
      throw new Error("off");
    },
    setItem() {
      throw new Error("off");
    },
    removeItem() {
      throw new Error("off");
    },
  };
  store.write(5);
  assert.equal(store.read(), 5);
  clearJobSession();
  assert.equal(store.read(), null);
});

test("the stores are the Jobs page's five and onboarding's answers", () => {
  assert.deepEqual([...JOB_SESSION_KEYS].sort(), [
    "workit:feed-pages",
    "workit:feed-snapshot",
    "workit:hidden-companies",
    "workit:onboarding",
    "workit:shown-list",
    "workit:stage-changes",
  ]);
});
