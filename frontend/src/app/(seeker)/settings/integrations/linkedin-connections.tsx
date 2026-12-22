"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";

import { TrashIcon, UploadIcon } from "@/components/icons";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatDate } from "@/lib/format-date";
import { connectionsFileError, type MyConnections } from "@/lib/known-people";
import { getMyConnections, removeMyConnections, uploadMyConnections } from "@/lib/linkedin-actions";

export function LinkedInConnections() {
  const [mine, setMine] = useState<MyConnections | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"uploading" | "removing" | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const upload = useRef<HTMLButtonElement>(null);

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

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setDone("");
    const refused = connectionsFileError(file);
    setError(refused);
    if (refused) return;
    setBusy("uploading");
    const body = new FormData();
    body.append("file", file);
    const result = await uploadMyConnections(body).catch(() => null);
    setBusy(null);
    if (!result?.mine) {
      setError(result?.error ?? "Could not reach the server.");
      return;
    }
    setMine(result.mine);
    setAsking(false);
    setDone(`Imported ${result.mine.count.toLocaleString("en-US")} connections.`);
  }

  async function remove() {
    setBusy("removing");
    setError(null);
    const result = await removeMyConnections().catch(() => null);
    setBusy(null);
    if (!result || result.error) {
      setError(result?.error ?? "Could not reach the server.");
      return;
    }
    setAsking(false);
    setMine({ count: 0, imported_at: null, people: [], total: 0 });
    setDone("Your imported connections are removed.");
    requestAnimationFrame(() => upload.current?.focus());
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
        <li>Pick Connections and request the file. LinkedIn emails you a link.</li>
        <li>Unzip the download and upload Connections.csv here.</li>
      </ol>
      <p className="text-note text-ink-meta">
        HireLoop saves each person&apos;s name, profile link, company, position and the date you
        connected. It does not save their email addresses. Only you can see them.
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
            {mine.count > 0 && mine.imported_at
              ? `${mine.count.toLocaleString("en-US")} connections, imported ${formatDate(mine.imported_at)}.`
              : "No connections imported yet."}
          </p>
          {asking ? (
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
            <div className="flex flex-wrap gap-2">
              <Button
                ref={upload}
                variant="secondary"
                size="sm"
                disabled={busy != null}
                onClick={() => picker.current?.click()}
              >
                <UploadIcon className="size-4" />
                {busy === "uploading" ? "Uploading…" : mine.count > 0 ? "Replace" : "Upload File"}
              </Button>
              {mine.count > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy != null}
                  onClick={() => {
                    setDone("");
                    setAsking(true);
                  }}
                >
                  <TrashIcon className="size-4" />
                  Remove All
                </Button>
              )}
            </div>
          )}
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
      <input ref={picker} type="file" accept=".csv,text/csv" onChange={choose} hidden />
    </Card>
  );
}
