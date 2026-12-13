// What the web app may hold and what it tells browsers (docs/security-audit.md,
// "Secrets" and "Security headers"). Reads the app's own files as text: no
// module under test, no build. The service-role key and every connection
// string stay in backend/ (root CLAUDE.md, Auth; frontend/CLAUDE.md,
// Environment variables).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const FRONTEND = join(import.meta.dirname, "..", "..");
const SRC = join(FRONTEND, "src");

// Values only the API, Auth or the database may hold.
const SERVER_SECRETS = [
  "SUPABASE_SERVICE_KEY",
  "SERVICE_ROLE_KEY",
  "SITE_ACCOUNTS_KEY",
  "GMAIL_ENCRYPTION_KEY",
  "GOOGLE_OAUTH_CLIENT_SECRET",
  "DATABASE_URL",
  "DIRECT_URL",
  "POSTGRES_PASSWORD",
  "JWT_SECRET",
  "JWT_KEYS",
  "SCOUT_API_KEY",
];

// Every NEXT_PUBLIC_ value is written into the browser's JavaScript; each one
// here is public by design (frontend/CLAUDE.md's table).
const PUBLIC_VARIABLES = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_BRANDFETCH_CLIENT_ID",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "NEXT_PUBLIC_EXTENSION_INSTALL_URL",
  "NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL",
]);

function sources(): { file: string; code: string }[] {
  return (readdirSync(SRC, { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx|js|mjs)$/.test(f) && !/\.test\.ts$/.test(f))
    .map((f) => ({ file: f, code: readFileSync(join(SRC, f), "utf8") }));
}

test("the web app never reads a server-only secret", () => {
  const reads: string[] = [];
  for (const { file, code } of sources()) {
    for (const name of SERVER_SECRETS) {
      if (new RegExp(`process\\.env(\\.${name}\\b|\\[\\s*["'\`]${name}["'\`]\\s*\\])`).test(code)) {
        reads.push(`${file}: ${name}`);
      }
    }
  }
  assert.deepEqual(reads, []);
});

test("every browser-visible variable is a public one", () => {
  const seen = new Set<string>();
  for (const { code } of sources()) {
    for (const [name] of code.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) seen.add(name);
  }
  const unknown = [...seen].filter((name) => !PUBLIC_VARIABLES.has(name));
  assert.deepEqual(
    unknown,
    [],
    "a new NEXT_PUBLIC_ variable: check it holds nothing secret, then list it here",
  );
  for (const name of seen)
    assert.doesNotMatch(name, /SECRET|SERVICE|PASSWORD|PRIVATE|DATABASE/, name);
});

function nextConfig(): string {
  return readFileSync(join(FRONTEND, "next.config.ts"), "utf8");
}

test(
  "every page refuses to be framed by another site",
  {
    todo:
      "security gap (medium): next.config.ts sends no X-Frame-Options or CSP frame-ancestors, so another " +
      "site can frame the consent page (/connect/claude), the Password Manager or account deletion " +
      "(clickjacking). Only /app-session sets them. Add headers() for every route, then drop this todo.",
  },
  () => {
    const config = nextConfig();
    assert.match(config, /async headers\s*\(/);
    assert.match(config, /X-Frame-Options|frame-ancestors/);
  },
);

test(
  "every page sends the baseline browser protections",
  {
    todo:
      "security gap (low): no X-Content-Type-Options: nosniff, Referrer-Policy or HSTS on the web app's " +
      "pages; the Next server also announces itself (poweredByHeader).",
  },
  () => {
    const config = nextConfig();
    assert.match(config, /X-Content-Type-Options/);
    assert.match(config, /Referrer-Policy/);
    assert.match(config, /poweredByHeader:\s*false/);
  },
);
