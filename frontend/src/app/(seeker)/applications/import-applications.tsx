"use client";

import { UploadSimpleIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";

import { STAGE_LABEL } from "../stage-colors";
import { localDay } from "../tracker";
import { importApplication } from "./import-actions";
import {
  guessColumns,
  MOST_ROWS,
  parseCsv,
  previewRows,
  type Columns,
  type Field,
  type PreviewRow,
} from "./import-csv";

type Tracked = { company: string; role: string };

const FIELDS: { key: Field; label: string }[] = [
  { key: "company", label: "Company" },
  { key: "title", label: "Job Title" },
  { key: "url", label: "Job Link" },
  { key: "stage", label: "Stage" },
  { key: "appliedOn", label: "Date Applied" },
];
const NONE = "none";
const MOST_BYTES = 2_000_000;
const jobs = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

export function ImportButton({ apps }: { apps: Tracked[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger
        render={
          <Button variant="secondary" size="sm" className="shrink-0" aria-label="Import CSV">
            <UploadSimpleIcon aria-hidden />
            <span className="max-lg:sr-only">Import CSV</span>
          </Button>
        }
      />
      <DialogContent className="sm:max-w-3xl" showCloseButton={!busy}>
        {open && <ImportForm apps={apps} onBusy={setBusy} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ImportForm({
  apps,
  onBusy,
  onDone,
}: {
  apps: Tracked[];
  onBusy: (busy: boolean) => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [tracked] = useState(apps);
  const [table, setTable] = useState<string[][] | null>(null);
  const [columns, setColumns] = useState<Columns | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [result, setResult] = useState<{ added: number; there: number; failed: string[] } | null>(
    null,
  );

  const rows =
    table && columns
      ? previewRows(table, columns, tracked, localDay(new Date().toISOString()))
      : [];
  const ready = rows.filter((row) => !row.skip);
  const running = done !== null && !result;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    setError(null);
    if (picked.size > MOST_BYTES) return setError("That file is over 2 MB. Split it in two.");
    const read = parseCsv(await picked.text());
    if (read.length < 2 || read[0].length < 2)
      return setError(
        "HireLoop couldn't read rows in that file. Export it as a CSV and try again.",
      );
    if (read.length - 1 > MOST_ROWS)
      return setError(`That file has over ${MOST_ROWS} rows. Split it into smaller files.`);
    setTable(read);
    setColumns(guessColumns(read[0]));
  }

  async function run() {
    onBusy(true);
    setDone(0);
    let added = 0;
    let there = 0;
    const failed: string[] = [];
    for (const [i, row] of ready.entries()) {
      const answer = await importApplication(row).catch(() => ({
        added: false,
        error: "Could not reach the server.",
        stop: true,
      }));
      if (answer.error) failed.push(`Row ${row.line}, ${row.title}: ${answer.error}`);
      else if (answer.added) added++;
      else there++;
      setDone(i + 1);
      if (answer.stop) {
        const left = ready.length - i - 1;
        if (left > 0) failed.push(`${jobs(left)} not tried. Import the same file again to go on.`);
        break;
      }
    }
    setResult({ added, there, failed });
    onBusy(false);
    router.refresh();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Import CSV</DialogTitle>
        <DialogDescription>
          Bring your applications from Simplify, Huntr, Teal or a Google Sheet. Export them there as
          a CSV first.
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        <input
          ref={file}
          type="file"
          accept=".csv,.tsv,text/csv"
          onChange={(event) => void choose(event)}
          className="sr-only"
          tabIndex={-1}
          aria-label="CSV file"
        />
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
        {result ? (
          <div role="status" className="text-body text-ink flex flex-col gap-2">
            <p>
              {jobs(result.added)} added to your Tracker.
              {result.there > 0 && ` ${jobs(result.there)} already there, left as they were.`}
            </p>
            {result.failed.length > 0 && (
              <ul className="text-note text-danger flex flex-col gap-1">
                {result.failed.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        ) : table && columns ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {FIELDS.map(({ key, label }) => (
                <SelectField
                  key={key}
                  id={`import-${key}`}
                  label={label}
                  value={columns[key] === null ? NONE : String(columns[key])}
                  disabled={running}
                  onValueChange={(value) =>
                    setColumns({ ...columns, [key]: value === NONE ? null : Number(value) })
                  }
                  options={[
                    { value: NONE, label: "Not in this file" },
                    ...table[0].map((header, i) => ({
                      value: String(i),
                      label: header || `Column ${i + 1}`,
                    })),
                  ]}
                />
              ))}
            </div>
            <p role="status" className="text-label text-ink">
              {running
                ? `Adding ${Math.min(done + 1, ready.length)} of ${ready.length}. Keep this open.`
                : `${jobs(ready.length)} to add, ${rows.length - ready.length} left out.`}
            </p>
            <Preview rows={rows} />
          </>
        ) : (
          <p className="text-body text-ink-meta">
            Each row needs a company, a job title and the job&apos;s web link. You see every row
            before anything is added.
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        {result ? (
          <Button onClick={onDone}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" disabled={running} onClick={() => file.current?.click()}>
              {table ? "Choose Another File" : "Choose File"}
            </Button>
            {table && (
              <Button disabled={running || ready.length === 0} onClick={() => void run()}>
                {running ? "Adding…" : `Add ${jobs(ready.length)}`}
              </Button>
            )}
          </>
        )}
      </DialogFooter>
    </>
  );
}

function Preview({ rows }: { rows: PreviewRow[] }) {
  return (
    <div
      className="border-border-surface rounded-control max-h-72 overflow-auto border"
      tabIndex={0}
      role="region"
      aria-label="Rows in this file"
    >
      <table className="text-note w-full text-left">
        <thead className="text-ink-meta bg-panel sticky top-0">
          <tr>
            {["Company", "Job Title", "Stage", "Applied", ""].map((head) => (
              <th key={head} scope="col" className="px-3 py-2 font-medium">
                {head || <span className="sr-only">Left Out Because</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.line} className="border-border-subtle border-t">
              <td className="text-ink px-3 py-2">{row.company}</td>
              <td className="text-ink px-3 py-2">{row.title}</td>
              <td className="text-ink-meta px-3 py-2">
                {row.stage === "saved" ? "Saved" : STAGE_LABEL[row.stage]}
              </td>
              <td className="text-ink-meta px-3 py-2 whitespace-nowrap">{row.appliedOn}</td>
              <td className="text-ink-meta px-3 py-2">{row.skip && `Left out: ${row.skip}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
