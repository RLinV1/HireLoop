import assert from "node:assert/strict";
import { test } from "node:test";

import type { RecommendedModel } from "@/lib/ai-actions";

import { formatBytes, needsLine, pickerState, suggestModel } from "./suggest.ts";

function model(name: string, min_ram_gb: number, extra: Partial<RecommendedModel> = {}) {
  return {
    name,
    label: name,
    tier: "light",
    download_gb: 1,
    min_ram_gb,
    min_vram_gb: 0,
    good_for: [],
    note: "",
    default: false,
    installed: false,
    ...extra,
  } satisfies RecommendedModel;
}

const LIST = [
  model("qwen3.5:2b", 4),
  model("qwen3.5:4b", 8, { default: true }),
  model("gemma4:e4b", 16),
  model("qwen3.5:9b", 16),
  model("qwen3.8:27b", 32),
];

test("unknown memory suggests the default", () => {
  assert.equal(suggestModel(LIST, null)?.name, "qwen3.5:4b");
});

test("the strongest model that fits, Qwen first at a tie", () => {
  assert.equal(suggestModel(LIST, 15.5)?.name, "qwen3.5:4b");
  assert.equal(suggestModel(LIST, 16)?.name, "qwen3.5:9b");
  assert.equal(suggestModel(LIST, 64)?.name, "qwen3.8:27b");
});

test("a machine too small for all of them gets the lightest", () => {
  assert.equal(suggestModel(LIST, 2)?.name, "qwen3.5:2b");
});

test("an empty list suggests nothing", () => {
  assert.equal(suggestModel([], 16), null);
});

test("sizes and needs read plainly", () => {
  assert.equal(formatBytes(3.4 * 1024 ** 3), "3.4 GB");
  assert.equal(formatBytes(500 * 1024 ** 2), "500 MB");
  assert.equal(needsLine({ min_ram_gb: 8, min_vram_gb: 0 }), "8 GB RAM, no graphics card needed");
  assert.match(needsLine({ min_ram_gb: 16, min_vram_gb: 8 }), /graphics card with 8 GB/);
});

test("pickerState: the bundled Ollama is not running", () => {
  assert.deepEqual(
    pickerState({
      enabled: true,
      reachable: false,
      ollama_url: "http://ollama:11434",
      installed: [],
    }),
    { kind: "no-ollama", bundled: true },
  );
});

test("pickerState: an Ollama on the host is not running", () => {
  assert.deepEqual(
    pickerState({
      enabled: true,
      reachable: false,
      ollama_url: "http://host.docker.internal:11434",
      installed: [],
    }),
    { kind: "no-ollama", bundled: false },
  );
});

test("pickerState: Ollama runs with nothing installed", () => {
  assert.deepEqual(
    pickerState({
      enabled: true,
      reachable: true,
      ollama_url: "http://ollama:11434",
      installed: [],
    }),
    { kind: "no-models" },
  );
});

test("pickerState: a model is installed", () => {
  assert.deepEqual(
    pickerState({
      enabled: true,
      reachable: true,
      ollama_url: "http://ollama:11434",
      installed: [{}],
    }),
    { kind: "ready" },
  );
});

test("pickerState: Local AI is off, whatever Ollama says", () => {
  assert.deepEqual(
    pickerState({
      enabled: false,
      reachable: true,
      ollama_url: "http://ollama:11434",
      installed: [{}],
    }),
    { kind: "off" },
  );
});
