import type { NextConfig } from "next";

import { PRICING_LIVE } from "./src/app/(landing)/pricing/live";
import { ICON_WEIGHTS } from "./src/components/icon-weights";

// Browser protections on every page (docs/security-audit.md, findings 2 and
// 3). `SAMEORIGIN`, not `DENY`: the app frames its own pages (the resume
// preview's blob frame, /dev/app-host). /app-session sets its own, stricter
// headers (src/app/app-session/hand-over.ts), so it is left out here rather
// than sent two different X-Frame-Options. HSTS belongs on the TLS proxy
// (infra/*/host/Caddyfile), not here: a plain-http self-host would be pinned.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const MEASURED = process.env.HIRELOOP_COVERAGE === "1";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: MEASURED,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/((?!app-session(?:/|$)).*)", headers: SECURITY_HEADERS }];
  },
  // Phosphor's glyphs keep only the weights the app draws (KAN-801): each
  // shipped all six, in the browser's bundle and copied into every route's
  // server chunk that draws it, and the Worker's size is its cold start
  // (CLAUDE.md, Deployment). src/components/icon-weights.ts lists them.
  turbopack: {
    rules: {
      "*.es.js": {
        condition: { path: /@phosphor-icons\/react\/dist\/defs\// },
        loaders: [
          {
            loader: "./scripts/phosphor-weights-loader.cjs",
            options: { keep: ICON_WEIGHTS },
          },
        ],
      },
    },
  },
  // Resumes and profile photos are both capped at 5 MB (resumes.py,
  // services/avatar.py, src/lib/avatar-rules.ts); this must stay above that
  // plus multipart overhead, or Next rejects the upload before the action runs.
  experimental: {
    ...(MEASURED && { serverSourceMaps: true, turbopackMinify: false }),
    serverActions: { bodySizeLimit: "6mb" },
    // No `staleTimes`: a signed-in page is never drawn again from the
    // browser's copy (Next's `dynamic` 0). A 30 s copy was tried on
    // 2026-12-03 and taken out the same day: most saves (Experiences, the
    // profile, the queue) clear no page cache, so a return within 30 s drew
    // the page from before the save, and the next save there sent its old
    // fields back over the edit (frontend/CLAUDE.md, "No copy of a page").
  },
  // The Experiences page was /bank until KAN-440: old links and bookmarks land.
  async redirects() {
    return [
      { source: "/bank", destination: "/experiences", permanent: true },
      // The desktop app's page was a rail row (KAN-835), then an Auto Apply
      // tab, then /desktop, until /download was enough (2026-12-28).
      { source: "/desktop", destination: "/download", permanent: true },
      { source: "/auto-apply-desktop", destination: "/download", permanent: true },
      { source: "/auto-apply/desktop", destination: "/download", permanent: true },
      // The redesigned home page was at /new beside the old one until it
      // became the home page (KAN-933, 2026-12-02); links to it were shared.
      { source: "/new", destination: "/", permanent: true },
      { source: "/new/download", destination: "/download", permanent: true },
      { source: "/feedback", destination: "/help?feedback=1", permanent: true },
      // The Pricing page is hidden for now (KAN-1044, src/app/(landing)/
      // pricing/live.ts). Not permanent: a browser keeps a permanent
      // redirect, and would still skip the page once it is back.
      ...(PRICING_LIVE ? [] : [{ source: "/pricing", destination: "/", permanent: false }]),
    ];
  },
  // Company logos on the Jobs feed, as the scraper found them on each job board's
  // page. A website's own icon comes from the stack (`/company-logos/<domain>`,
  // same origin, src/lib/job-logo.ts), never from Google's favicon service. The hosts below must match scraper/workit_scraper/logos.py's PATTERN
  // hosts exactly. Object form, because a `*` in `new URL(...)` is not a
  // hostname wildcard.
  images: {
    // No optimizer: the browser loads each logo from its own host. While this
    // is true, next/image skips its loader, so it neither checks remotePatterns
    // nor applies the SVG settings below; both stay so turning the optimizer
    // back on is one line.
    unoptimized: true,
    // Some Ashby boards serve their logo as SVG behind a `.png` URL (Snowflake,
    // Cerebras), which the optimizer otherwise refuses -- the card falls back
    // to initials. Next's documented safeguards: scripts in an SVG cannot run,
    // and opening one directly downloads it rather than rendering a page.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.cdn.greenhouse.io",
        pathname: "/external_greenhouse_job_boards/logos/**",
      },
      { protocol: "https", hostname: "app.ashbyhq.com", pathname: "/api/images/**" },
      { protocol: "https", hostname: "lever-client-logos.s3.amazonaws.com" },
      { protocol: "https", hostname: "lever-client-logos.s3.us-west-2.amazonaws.com" },
      { protocol: "https", hostname: "lever-client-logos.s3-us-west-2.amazonaws.com" },
      {
        protocol: "https",
        hostname: "workablehr.s3.amazonaws.com",
        pathname: "/uploads/account/logo/**",
      },
      // BambooHR serves logos from images7 and friends, pandabox and the company's
      // own subdomain, as application/octet-stream; the optimizer sniffs the bytes.
      { protocol: "https", hostname: "*.bamboohr.com" },
    ],
  },
};

export default nextConfig;
