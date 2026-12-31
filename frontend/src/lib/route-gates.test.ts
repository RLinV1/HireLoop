// Which paths src/proxy.ts runs on, and the dev-only design kit
// (frontend/CLAUDE.md, "Auth and the API"). proxy.ts imports Next, so this
// reads its matcher as text: Next takes `config.matcher` only as a literal in
// that file. The regex below mirrors how Next compiles a matcher
// (path-to-regexp, case-insensitive, an optional trailing "/").
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const SRC = join(import.meta.dirname, "..");

function matcher(): RegExp {
  const code = readFileSync(join(SRC, "proxy.ts"), "utf8");
  const literal = /matcher:\s*\[\s*("(?:[^"\\]|\\.)*")\s*,?\s*\]/.exec(code);
  assert.ok(literal, "proxy.ts has one string in config.matcher");
  const source = JSON.parse(literal[1]) as string;
  return new RegExp(`^${source}[/#?]?$`, "i");
}

const runs = (path: string) => matcher().test(path);

test("the business gate runs on every /company path, image-like ones too", () => {
  for (const path of [
    "/company",
    "/company/jobs",
    "/company/logo.png",
    "/company/a/b.svg",
    "/company/x.ICO",
    "/onboarding/company",
    "/onboarding/company/step.webp",
  ]) {
    assert.ok(runs(path), path);
  }
});

test("only public/'s own images skip the proxy", () => {
  for (const path of [
    "/hireloop-logo.svg",
    "/og-image.jpg",
    "/notifications-handle.png",
    "/demo/poster.jpg",
    "/hiring-systems/greenhouse.svg",
  ]) {
    assert.ok(!runs(path), path);
  }
  for (const path of ["/jobs/abc.png", "/resumes/1/photo.jpg", "/demo/a/b.png"]) {
    assert.ok(runs(path), path);
  }
});

test("public route handlers that read no session skip the proxy", () => {
  for (const path of [
    "/company-logos/stripe.com",
    "/practice/acme/eng-1/apply",
    "/practice/acme/eng-1/thanks",
  ]) {
    assert.ok(!runs(path), path);
  }
});

test("every session-reading path stays matched", () => {
  for (const path of [
    "/login",
    "/signup",
    "/auth/callback",
    "/auth/confirm",
    "/onboarding/applicant",
    "/go-home",
    "/api/session",
    "/api/auto-apply-counts",
    "/api/application-stages",
    "/api/sign-out",
    "/dashboard",
    "/home",
    "/jobs",
    "/companies/acme",
    "/practice-history",
    "/docs-editor",
    "/design-kit",
  ]) {
    assert.ok(runs(path), path);
  }
});

test("the static marketing pages skip the proxy", () => {
  for (const path of ["/", "/pricing", "/terms", "/privacy", "/docs/mcp", "/coming-soon"]) {
    assert.ok(!runs(path), path);
  }
});

test("the design kit is dev only", () => {
  const layout = readFileSync(join(SRC, "app", "design-kit", "layout.tsx"), "utf8");
  assert.match(layout, /if \(process\.env\.NODE_ENV === "production"\) notFound\(\);/);
});

test("the old feedback address opens the popup on Help", () => {
  const config = readFileSync(join(SRC, "..", "next.config.ts"), "utf8");
  assert.match(config, /source: "\/feedback", destination: "\/help\?feedback=1"/);
  assert.ok(!existsSync(join(SRC, "app", "(seeker)", "feedback", "page.tsx")));
});
