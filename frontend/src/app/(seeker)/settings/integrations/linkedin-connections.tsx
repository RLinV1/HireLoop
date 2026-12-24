"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { TrashIcon } from "@/components/icons";
import { ResumeUpload } from "@/components/resume-upload";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { connectionsFilesError, type MyConnections } from "@/lib/known-people";
import { getMyConnections, removeMyConnections, uploadMyConnections } from "@/lib/linkedin-actions";

import { LocalDate } from "../../local-time";

export function LinkedInConnections() {
  const [mine, setMine] = useState<MyConnections | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"uploading" | "removing" | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [removals, setRemovals] = useState(0);
  const keep = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);

  const read = useCallback(
    () =>
      getMyConnections()
        .then((result) => {
          setFailed(result.mine == null);
          setMine(result.mine);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    void read();
  }, [read]);
  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);
  useEffect(() => {
    function guard(event: DragEvent) {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    }
    window.addEventListener("dragover", guard);
    window.addEventListener("drop", guard);
    return () => {
      window.removeEventListener("dragover", guard);
      window.removeEventListener("drop", guard);
    };
  }, []);

  function focusArea() {
    requestAnimationFrame(() => area.current?.querySelector("button")?.focus());
  }

  function refuse(files: File[]) {
    setDone("");
    setError(null);
    const refused = connectionsFilesError(files);
    if (refused) focusArea();
    return refused;
  }

  async function send(file: File) {
    setBusy("uploading");
    const body = new FormData();
    body.append("file", file);
    const result = await uploadMyConnections(body).catch(() => null);
    setBusy(null);
    if (!result?.mine) {
      setError(result?.error ?? "Could not reach the server.");
      focusArea();
      return;
    }
    setMine(result.mine);
    setAsking(false);
    setDone(`Imported ${result.mine.count.toLocaleString("en-US")} connections.`);
    focusArea();
  }

  async function remove() {
    setBusy("removing");
    setError(null);
    const result = await removeMyConnections().catch(() => null);
    setBusy(null);
    if (!result || result.error) {
      setError(result?.error ?? "Could not reach the server.");
      focusArea();
      return;
    }
    setRemovals((count) => count + 1);
    setAsking(false);
    setMine({ count: 0, imported_at: null });
    setDone("Your imported connections are removed.");
    focusArea();
  }

  return (
    <Card as="section" aria-labelledby="linkedin-connections" className="flex flex-col gap-4">
      <div>
        <SectionHeading as="h3" id="linkedin-connections">
          Your LinkedIn Connections
        </SectionHeading>
        <p className="text-note text-ink-meta mt-1">
          HireLoop names the people you know at a company beside its jobs. It never opens or reads
          LinkedIn.
        </p>
      </div>
      <ol className="text-body text-ink flex list-decimal flex-col gap-1 pl-5">
        <li>On LinkedIn, open Settings, Data Privacy, then Get a Copy of Your Data.</li>
        <li>Pick Connections and request the file. LinkedIn emails you a link to a .zip.</li>
        <li>Unzip it. Connections.csv is inside: add that file here.</li>
      </ol>
      <p className="text-note text-ink-meta">
        HireLoop saves each person&apos;s name, profile link, company, position and the date you
        connected. It does not save their email addresses. Other users of this server cannot see
        them.
      </p>

      {mine == null && !failed && (
        <div role="status" className="flex h-9 items-center">
          <span className="sr-only">Loading your connections</span>
          <Skeleton aria-hidden="true" className="h-3.5 w-48" />
        </div>
      )}
      {failed && (
        <LoadFailed
          compact
          title="Your Connections Aren't Loading Right Now"
          onRetry={() => {
            setFailed(false);
            return read();
          }}
        >
          We couldn&apos;t reach your import. Try again in a few minutes.
        </LoadFailed>
      )}
      {mine && !failed && (
        <>
          <p className="text-body text-ink">
            {mine.count > 0 && mine.imported_at ? (
              <>
                {mine.count.toLocaleString("en-US")} connections, imported{" "}
                <LocalDate at={mine.imported_at} />. A new file replaces this import.
              </>
            ) : (
              "No connections imported yet."
            )}
          </p>
          <div ref={area}>
            <ResumeUpload
              key={removals}
              zone={{
                accept: ".csv,text/csv",
                prompt:
                  mine.count > 0
                    ? "Drag and drop a new Connections.csv here to replace your import, or "
                    : "Drag and drop Connections.csv here or ",
                over: "Drop it here",
                busy: busy === "removing" ? "Removing…" : "Uploading your connections…",
                formats: "Connections.csv, from inside LinkedIn's .zip",
                refuse,
              }}
              file={null}
              onFileChange={(file) => void send(file)}
              onRemove={() => {}}
              busy={busy != null}
            />
          </div>
          {mine.count > 0 &&
            (asking ? (
              <div className="flex flex-col gap-2">
                <p className="text-body text-ink">Remove all your imported connections?</p>
                <ConfirmButtons
                  act="Remove All"
                  size="sm"
                  keepRef={keep}
                  busy={busy === "removing"}
                  onKeep={() => setAsking(false)}
                  onAct={() => void remove()}
                  className="justify-start"
                />
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy != null}
                onClick={() => {
                  setDone("");
                  setAsking(true);
                }}
                className="self-start"
              >
                <TrashIcon className="size-4" />
                Remove All
              </Button>
            ))}
        </>
      )}
      <p role="status" className="text-note text-ink-meta empty:hidden">
        {done}
      </p>
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
