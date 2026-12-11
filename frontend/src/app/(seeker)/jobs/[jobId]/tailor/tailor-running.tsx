"use client";

import { SparkleIcon } from "@/components/icons";
import { StepsDialog } from "@/components/steps-dialog";
import { Button } from "@/components/ui/button";

/** The run's phases, in order, by the streamed run's lines
 *  (`TailorStreamEvent`): the first until the API sends `asking`, and the
 *  last once `done` has come and the editor loads. */
const PHASE = {
  retrieving: "Reading your resume and the job",
  asking: "Rewriting your bullets",
  generating: "Building your tailored resume",
  compiling: "Opening your resume",
} as const;
/** The same run written by the student's own Claude (Settings > AI
 *  Models, My Claude): the screen waits until Claude saves it over MCP. */
const CLAUDE_PHASE = {
  retrieving: "Reading your resume and the job",
  claude: "Waiting for your Claude to rewrite your bullets",
  compiling: "Opening your resume",
} as const;
export type Phase = keyof typeof PHASE | keyof typeof CLAUDE_PHASE;

/** The little page's rows, top to bottom: a section's heading, or a bullet
 *  at a share of the column. Only bullets are rewritten, as in a real run. */
const ROWS = [
  { heading: 30 },
  { bullet: 96 },
  { bullet: 84 },
  { bullet: 91 },
  { heading: 24 },
  { bullet: 88 },
  { bullet: 97 },
  { bullet: 70 },
  { heading: 34 },
  { bullet: 92 },
  { bullet: 80 },
];

/** A resume, drawn small, whose bullets turn brand one after another: the
 *  run shown as what it does. It stands in the tint, cut off by the panel's
 *  foot, so it reads as a page on a desk and not an icon. */
function RewritingPage() {
  return (
    <div
      aria-hidden
      className="bg-brand-tint relative flex h-44 justify-center overflow-hidden pt-6"
    >
      <div className="relative">
        <div className="bg-panel shadow-lift h-56 w-40 rounded-t-md px-4 pt-4">
          <span className="bg-ink/70 mx-auto block h-1.5 w-1/2 rounded-full" />
          <span className="bg-ink/15 mx-auto mt-1 block h-1 w-3/4 rounded-full" />
          {ROWS.map((row, i) =>
            "heading" in row ? (
              <span
                key={`heading-${row.heading}`}
                className="bg-ink/40 mt-3 block h-1 rounded-full"
                style={{ width: `${row.heading}%` }}
              />
            ) : (
              <span
                key={`bullet-${row.bullet}`}
                className="bg-ink/10 mt-1.5 block h-1 overflow-hidden rounded-full"
                style={{ width: `${row.bullet}%` }}
              >
                <span
                  className="bg-brand animate-rewrite block h-full origin-left rounded-full"
                  style={{ animationDelay: `${i * 200}ms` }}
                />
              </span>
            ),
          )}
        </div>
        <span className="bg-brand text-on-brand shadow-lift absolute -top-2.5 -right-3 flex size-7 items-center justify-center rounded-full">
          <SparkleIcon className="size-3.5" />
        </span>
      </div>
    </div>
  );
}

/**
 * The run, over Choose Keywords: the shared steps dialog (`StepsDialog`)
 * with the page being rewritten, the resume's name, and the run's phases as
 * the stream reports them. A failed run closes it and shows its error on
 * the card under it, and a finished one opens the tailored resume (Review
 * Changes). Tailor was a step of its own until 2026-10-26, a view that only
 * waited.
 */
export function TailorRunning({
  open,
  phase,
  resume,
  claude = false,
  onStop,
}: {
  open: boolean;
  phase: Phase;
  resume: string | undefined;
  /** The run waits on the student's own Claude: its steps, a note on what
   *  to ask Claude, and Stop Waiting. */
  claude?: boolean;
  onStop?: () => void;
}) {
  const title = `Tailoring ${resume ?? "Your Resume"}`;
  if (claude) {
    return (
      <StepsDialog
        open={open}
        title={title}
        art={<RewritingPage />}
        steps={CLAUDE_PHASE}
        at={phase in CLAUDE_PHASE ? (phase as keyof typeof CLAUDE_PHASE) : "claude"}
        footer={
          <div className="mt-5 flex flex-col items-center gap-3 text-center">
            <p className="text-label text-ink-muted">
              In Claude, run the prompt <strong>Tailor my HireLoop resume</strong>, or ask it to
              tailor your HireLoop resume. This opens on its own once Claude saves it.
            </p>
            {onStop && (
              <Button variant="ghost" size="sm" onClick={onStop}>
                Stop Waiting
              </Button>
            )}
          </div>
        }
      />
    );
  }
  return (
    <StepsDialog
      open={open}
      title={title}
      art={<RewritingPage />}
      steps={PHASE}
      at={phase in PHASE ? (phase as keyof typeof PHASE) : "retrieving"}
    />
  );
}
