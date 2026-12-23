import { test } from "node:test";
import assert from "node:assert/strict";
import { SwipeDeck, UNREACHABLE_DECK, EMPTY_BANK, type DeckSource, type Failure } from "../src/core/swipe-deck.ts";
import type { JobCard } from "../src/core/models.ts";

const job = (id: string): JobCard => ({ id, title: "Engineer", company: `Co ${id}` });

class Fake implements DeckSource {
  pages: JobCard[][] = [];
  stages = new Map<string, string>();
  fail: Failure | null = null;
  calls: string[] = [];
  async matches() {
    this.calls.push("matches");
    if (this.fail) throw this.fail;
    return this.pages.shift() ?? [];
  }
  async queue(id: string) {
    this.calls.push(`queue ${id}`);
    if (this.fail) throw this.fail;
    const stage = this.stages.get(id) ?? "queued";
    this.stages.set(id, stage);
    return { job_id: id, stage };
  }
  async dequeue(id: string) {
    this.calls.push(`dequeue ${id}`);
    if (this.fail) throw this.fail;
    this.stages.delete(id);
  }
  async pass(id: string) {
    this.calls.push(`pass ${id}`);
    if (this.fail) throw this.fail;
    const stage = this.stages.get(id) ?? "skipped";
    this.stages.set(id, stage);
    return { job_id: id, stage };
  }
  async unpass(id: string) {
    this.calls.push(`unpass ${id}`);
    if (this.fail) throw this.fail;
    this.stages.delete(id);
  }
}

const ids = (d: SwipeDeck) => d.state.cards.map((c) => c.id);

test("right queues, left skips, undo takes back", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2"), job("3"), job("4")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  assert.deepEqual(ids(deck), ["1", "2", "3", "4"]);
  await deck.swipe("right");
  assert.equal(src.stages.get("1"), "queued");
  assert.equal(deck.state.queuedCount, 1);
  await deck.undo();
  assert.deepEqual(ids(deck), ["1", "2", "3", "4"]);
  assert.equal(deck.state.queuedCount, 0);
  assert.ok(!src.stages.has("1"));
  await deck.swipe("left");
  assert.equal(src.stages.get("1"), "skipped");
  await deck.undo();
  assert.deepEqual(src.calls.slice(-1), ["unpass 1"]);
});

test("a job already queued keeps its stage and can't be undone", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2")]];
  src.stages.set("1", "queued");
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  await deck.swipe("left");
  assert.equal(src.stages.get("1"), "queued");
  assert.equal(deck.state.undo, null);
  assert.match(deck.state.message ?? "", /already in your queue/);
});

test("no connection: the card comes back on top", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  src.fail = { status: 0, message: "x", network: true };
  await deck.swipe("right");
  assert.deepEqual(ids(deck), ["1", "2"]);
  assert.equal(deck.state.message, UNREACHABLE_DECK);
});

test("a 404 drops the card with the server's sentence", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  src.fail = { status: 404, message: "This job closed." };
  await deck.swipe("right");
  assert.deepEqual(ids(deck), ["2"]);
  assert.equal(deck.state.message, "This job closed.");
});

test("undo offline keeps the undo", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  await deck.swipe("right");
  src.fail = { status: 0, message: "x", network: true };
  await deck.undo();
  assert.ok(deck.state.undo);
  src.fail = null;
  await deck.undo();
  assert.deepEqual(ids(deck), ["1", "2"]);
});

test("refills below the mark and never deals a job twice", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2"), job("3")], [job("2"), job("4")], []];
  const deck = new SwipeDeck(src, 3);
  await deck.load();
  await deck.swipe("right");
  assert.deepEqual(ids(deck), ["2", "3", "4"]);
  await deck.swipe("right");
  await deck.swipe("right");
  assert.ok(deck.state.exhausted);
});

test("swipes made quickly reach the server in order", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2"), job("3")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  deck.swipe("right");
  deck.swipe("left");
  await deck.swipe("right");
  assert.deepEqual(src.calls.slice(1), ["queue 1", "pass 2", "queue 3"]);
});

test("an empty experience bank says what to do", async () => {
  const src = new Fake();
  src.fail = { status: 404, message: "No experience." };
  const deck = new SwipeDeck(src);
  await deck.load();
  assert.equal(deck.state.message, EMPTY_BANK);
  assert.ok(deck.state.failed);
});

test("restart deals again from the server", async () => {
  const src = new Fake();
  src.pages = [[job("1"), job("2")], [job("1")]];
  const deck = new SwipeDeck(src, 0);
  await deck.load();
  await deck.restart();
  assert.deepEqual(ids(deck), ["1"]);
});
