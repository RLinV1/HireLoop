"use client";

import { ClockIcon, FileArrowUpIcon, PlusIcon, SignatureIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SearchIcon } from "@/components/icons";
import { matches, searchWords } from "@/components/resume-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedToggle } from "@/components/ui/segmented-control";
import { SectionHeading } from "@/components/ui/section-heading";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { listLetters, uploadLetter } from "@/lib/letter-actions";
import { DocumentDrop } from "@/components/document-drop";
import {
  filterLetters,
  hasPending,
  jobLabel,
  LETTER_FILTERS,
  PENDING_NOTE,
  type Letter,
  type LetterFilter,
} from "@/lib/letters";

import { LocalDate } from "../local-time";
import { RESUMES_SEARCH, ResumesHeader } from "../resumes/header";
import { LetterBadges } from "./letter-badges";
import { LetterDialog } from "./letter-dialog";
import { NewLetterDialog } from "./new-letter-dialog";
import { WriteLetterDialog } from "./write-letter-dialog";

/** How often a pending letter is looked for, while any letter is pending. */
const POLL_MS = 4000;

/**
 * Documents' Cover Letters tab, the library (`docs/cover_letters.md`): the
 * letters in `GET /applicants/{id}/letters`, newest first, with Upload, New
 * Letter and Write for a Job in the header, a type filter (Uploaded,
 * Written by HireLoop, Your Own) and a search. A row opens `LetterDialog`.
 * `children` is the tab's older list, the letters HireLoop wrote as written
 * answers, drawn under the library.
 *
 * While any letter is pending (waiting for the user's own Claude) the list
 * reads again every few seconds, so the letter fills in as Claude saves it.
 * A failed read while polling keeps what is shown and says so once.
 * `openId` opens a letter on arrival (a job page's Write Cover Letter links
 * to `?letter=<id>`).
 */
export function LetterLibrary({
  initial,
  openId,
  children,
}: {
  initial: Letter[];
  openId?: string;
  children?: ReactNode;
}) {
  const toast = useToast();
  const [letters, setLetters] = useState(initial);
  const [filter, setFilter] = useState<LetterFilter>("all");
  const [query, setQuery] = useState("");
  const [openLetterId, setOpenLetterId] = useState<string | null>(openId ?? null);
  const [writing, setWriting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const uploadInFlight = useRef(false);

  const pending = hasPending(letters);
  useEffect(() => {
    if (!pending) return;
    let live = true;
    let inFlight = false;
    const timer = setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      const { data, error } = await listLetters();
      inFlight = false;
      if (!live) return;
      if (data) {
        setLetters(data);
        setPollError(null);
      } else {
        setPollError(error);
      }
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [pending]);

  const words = searchWords(query);
  const shown = filterLetters(letters, filter).filter((l) =>
    matches(`${l.name} ${jobLabel(l) ?? ""} ${l.text}`, words),
  );
  const open = letters.find((l) => l.id === openLetterId) ?? null;

  function added(letter: Letter) {
    setLetters((all) => [letter, ...all.filter((l) => l.id !== letter.id)]);
    setOpenLetterId(letter.id);
  }

  async function upload(file: File) {
    if (uploadInFlight.current) return;
    uploadInFlight.current = true;
    setUploading(true);
    setUploadError(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const { data, error } = await uploadLetter(formData);
      if (!data) return setUploadError(error);
      added(data);
      toast.show({ message: "Cover letter uploaded." });
    } catch {
      setUploadError("Could not upload the cover letter. Try again.");
    } finally {
      uploadInFlight.current = false;
      setUploading(false);
    }
  }

  return (
    <>
      <ResumesHeader
        view="cover-letters"
        search={
          letters.length > 0 && (
            <SearchField
              id="letters-search"
              label="Search your cover letters"
              placeholder="Search by name, job or text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={RESUMES_SEARCH}
            />
          )
        }
        action={
          <>
            <input
              ref={picker}
              type="file"
              hidden
              accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={uploading}
              onClick={() => picker.current?.click()}
            >
              <FileArrowUpIcon aria-hidden />
              {uploading ? "Uploading…" : "Upload"}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
              <PlusIcon aria-hidden />
              New Letter
            </Button>
            <Button size="sm" onClick={() => setWriting(true)}>
              <SignatureIcon aria-hidden />
              Write for a Job
            </Button>
          </>
        }
      />
      <DocumentDrop
        label="Drop a cover letter to upload"
        disabled={uploading || writing || creating || open !== null}
        onFile={(file) => void upload(file)}
        onError={setUploadError}
      />

      <div className="mt-4 flex flex-col gap-3">
        {uploadError && (
          <p role="alert" className="text-note text-danger">
            {uploadError}
          </p>
        )}
        {pending && (
          <Notice Icon={ClockIcon}>
            {PENDING_NOTE}
            {pollError && <span className="text-danger"> The list could not refresh.</span>}
          </Notice>
        )}
        <SectionHeading>Your Letters</SectionHeading>
        {letters.length > 0 && (
          <SegmentedToggle
            label="Letter Type"
            value={filter}
            onValueChange={(value) => setFilter(value as LetterFilter)}
            options={LETTER_FILTERS}
            className="self-start"
          />
        )}
        {letters.length === 0 ? (
          <EmptyState Icon={SignatureIcon} title="No Letters Yet">
            Upload a cover letter, type one, or have HireLoop write one for a job. The Chrome
            extension attaches them to applications.
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState
            Icon={SearchIcon}
            title="No Matching Letters"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Clear Filters
              </Button>
            }
          >
            None of your letters match.
          </EmptyState>
        ) : (
          <Card padding="none" className="overflow-hidden">
            <ul aria-label="Your Letters" className="divide-border-subtle divide-y">
              {shown.map((letter) => (
                <LetterRow
                  key={letter.id}
                  letter={letter}
                  onOpen={() => setOpenLetterId(letter.id)}
                />
              ))}
            </ul>
          </Card>
        )}
      </div>

      {children}

      <LetterDialog
        letter={open}
        onClose={() => setOpenLetterId(null)}
        onChanged={(next) => {
          // Setting a default clears it on the others, so read them again.
          setLetters((all) =>
            all.map((l) =>
              l.id === next.id ? next : next.is_default ? { ...l, is_default: false } : l,
            ),
          );
        }}
        onDeleted={(id) => setLetters((all) => all.filter((l) => l.id !== id))}
      />
      <NewLetterDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(letter) => {
          setCreating(false);
          added(letter);
        }}
      />
      <WriteLetterDialog
        open={writing}
        letters={letters}
        onClose={() => setWriting(false)}
        onCreated={(letter) => {
          setWriting(false);
          added(letter);
        }}
      />
    </>
  );
}

function LetterRow({ letter, onOpen }: { letter: Letter; onOpen: () => void }) {
  const label = jobLabel(letter);
  return (
    <li className="hover:bg-hover flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <button
          type="button"
          onClick={onOpen}
          className="text-label text-ink hover:text-brand focus-visible:ring-brand-ring max-w-full cursor-pointer truncate rounded-xs text-left font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          {letter.name}
        </button>
        {label && <p className="text-note text-ink-meta truncate">{label}</p>}
        {letter.status === "pending" && <p className="text-note text-ink-meta">{PENDING_NOTE}</p>}
        {letter.status === "failed" && (
          <p className="text-note text-danger">
            {letter.error ?? "HireLoop could not write this letter."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LetterBadges letter={letter} />
      </div>
      <span className="text-note text-ink-meta w-24 text-right">
        <LocalDate at={letter.updated_at} />
      </span>
    </li>
  );
}
