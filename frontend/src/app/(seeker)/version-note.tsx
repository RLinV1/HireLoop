import { Suspense } from "react";

import { APP_VERSION, availableUpdate, releaseUrl } from "@/lib/update-check";

/**
 * The account menu's last line: this HireLoop's version, linked to the
 * list of releases, and "vX.Y.Z is out" once a newer release exists
 * (docs/releases.md). The check streams in its own boundary, so the menu
 * never waits on GitHub.
 */
export function VersionNote() {
  return (
    <span className="flex flex-col gap-0.5">
      <a
        href={releaseUrl()}
        target="_blank"
        rel="noreferrer"
        className="hover:text-ink hover:underline"
      >
        HireLoop v{APP_VERSION}
      </a>
      <Suspense fallback={null}>
        <UpdateLine />
      </Suspense>
    </span>
  );
}

async function UpdateLine() {
  const update = await availableUpdate();
  if (!update) return null;
  return (
    <a href={update.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
      {update.tag} is out: see what&apos;s new
    </a>
  );
}
