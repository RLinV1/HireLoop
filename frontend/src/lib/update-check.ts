import "server-only";

import packageJson from "../../package.json";
import { extensionZip } from "./extension-setup.ts";
import { isNewer } from "./version-compare.ts";

/** This build's HireLoop version. Release Please writes it into package.json (docs/releases.md). */
export const APP_VERSION: string = packageJson.version;

/** Where releases are published. A fork that makes its own releases sets UPDATE_CHECK_REPO. */
const REPO = process.env.UPDATE_CHECK_REPO || "RLinV1/HireLoop";

/** The repository's list of releases, or one release's page. */
export function releaseUrl(tag?: string): string {
  return `https://github.com/${REPO}/releases${tag ? `/tag/${tag}` : ""}`;
}

export type Update = { tag: string; url: string };

/**
 * The newest GitHub Release, when it is newer than this build; null when
 * there is none, the check is off or GitHub does not answer.
 *
 * The web server asks GitHub's public API at most every 12 hours (Next's
 * fetch cache) and sends nothing but the request. UPDATE_CHECK=off turns it
 * off (selfhost/NO-PHONE-HOME.md).
 */
export async function availableUpdate(): Promise<Update | null> {
  if ((process.env.UPDATE_CHECK ?? "on").toLowerCase() === "off") return null;
  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 12 * 60 * 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const release = (await response.json()) as { tag_name?: unknown; html_url?: unknown };
    if (typeof release.tag_name !== "string" || !isNewer(release.tag_name, APP_VERSION)) {
      return null;
    }
    return { tag: release.tag_name, url: releaseUrl(release.tag_name) };
  } catch {
    return null;
  }
}

export async function latestExtension(): Promise<{ version: string; href: string }> {
  const tag = (await availableUpdate())?.tag ?? `v${APP_VERSION}`;
  return { version: tag.replace(/^v/, ""), href: extensionZip(releaseUrl(), tag) };
}
