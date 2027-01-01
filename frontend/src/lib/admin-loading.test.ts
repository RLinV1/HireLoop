import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const APP = join(import.meta.dirname, "..", "app");
const read = (...path: string[]) => readFileSync(join(APP, ...path), "utf8");

test("both admin areas draw a skeleton while a page loads", () => {
  for (const area of [["(seeker)", "admin"], ["admin"]])
    assert.ok(existsSync(join(APP, ...area, "loading.tsx")), area.join("/"));
});

test("a tab's skeleton shows on every change of the address, and waits on no read", () => {
  const code = read("(seeker)", "admin", "page.tsx");
  const page = /export default async function AdminPage[\s\S]*?\n}\n/.exec(code)?.[0] ?? "";
  assert.match(page, /<Suspense key=\{adminHref\(query\)\} fallback=\{<AdminSkeleton \/>\}>/);
  assert.deepEqual(page.match(/await [\w.]+/g), ["await searchParams"]);
});

test("someone who is not an admin is turned away before a skeleton is sent", () => {
  assert.match(read("(seeker)", "admin", "layout.tsx"), /!account\.is_admin\) notFound\(\)/);
  assert.match(read("admin", "layout.tsx"), /!account\.is_owner\) notFound\(\)/);
});
