"use client";

import { useRouter } from "next/navigation";
import { useState, type DragEvent } from "react";

import Link from "@/components/intent-link";
import { MatchBadge } from "@/components/match-badge";
import { Reflow } from "@/components/reflow";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

import { LocalDate } from "../local-time";
import { STAGE_COLOR, STAGE_ICON, STAGE_LABEL, STAGE_ORDER, type StageKey } from "../stage-colors";
import { isClosedSaved, sinceOf, type Application } from "../tracker";
import { StageMenu } from "./[jobId]/tracker-controls";
import { asksFirst, undoStage } from "./[jobId]/undo";
import { setApplicationStage, type PickableStage } from "./actions";
import { ApplicationTile } from "./application-tile";
import { dropRefusal, moveOf } from "./board-moves";
import { ClosedSavedControl } from "./closed-saved";
import { applicationHref, sortApplications } from "./query";
import { useApplicationsQuery } from "./view-switcher";

const saveStage = (id: string, stage: PickableStage) =>
  setApplicationStage(id, stage).catch(() => ({
    error: "Check your connection and try again.",
  }));

/**
 * The applications grouped into pipeline columns, in the shadcn kanban layout:
 * every column is its own panel tinted in its stage's colour
 * (../stage-colors.ts), its header leads with the stage's glyph and count,
 * and the cards inside stay plain white. The columns follow STAGE_ORDER, so
 * In Progress sits between Saved and Applied. The stage filter picks which
 * columns show, the search and the other filters narrow the cards, and the
 * Sort moves them within a column; an empty column says so rather than
 * collapsing, so the board keeps its shape. A saved job whose posting closed
 * stays in Saved with Posting Closed and Remove in place of the stage menu,
 * as in the list and the cards, and cannot be dragged.
 *
 * A CARD OPENS ITS APPLICATION: the role is a link to its own page
 * (./[jobId]), stretched over the whole card. The stage menu sits above it
 * (relative, z-10), the one every other view carries, so a keyboard or a
 * finger moves a card without dragging.
 *
 * DRAG AND DROP IS NATIVE (no library), and a mouse's alone: touch has the
 * menu. The rules are the stage menu's, from ./[jobId]/undo.ts through
 * ./board-moves.ts: Applied, Interviewing, Offer and Rejected take a drop; Saved
 * and In Progress never do (the extension alone sets In Progress, and a
 * record never goes back to a bookmark), so while a card is dragged those
 * columns dim and say why. A drop shows the move at once, writes it with
 * `setApplicationStage`, and on a failure puts the card back and toasts the
 * API's message, as the menu does. Dragging a saved or in progress card asks
 * first, since the move has no Undo; every other move toasts "Moved to ..."
 * with Undo.
 *
 * `moved` holds the cards shown in their new column until the server's read
 * arrives (a new `applications` prop), so a card never flashes back to its
 * old column between the write and the refresh.
 *
 * `relative` on the scroller keeps the sideways scrolling off the page: the
 * match badges carry sr-only labels, which an overflow ancestor clips only
 * when it is also their containing block.
 */
function ApplicationCard({
  item,
  href,
  delay,
  dragging,
  onDragStart,
  onDragEnd,
}: {
  item: Application;
  href: string;
  delay: number;
  dragging: boolean;
  onDragStart: ((event: DragEvent) => void) | null;
  onDragEnd: () => void;
}) {
  const since = sinceOf(item);
  const closed = isClosedSaved(item);

  return (
    <Card
      as="li"
      padding="sm"
      draggable={onDragStart != null}
      onDragStart={onDragStart ?? undefined}
      onDragEnd={onDragEnd}
      className={cn(
        "hover:border-ink-meta hover:shadow-lift ease-glide animate-rise relative flex flex-col gap-2.5 transition-[transform,box-shadow,border-color,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99]",
        onDragStart && "cursor-grab",
        dragging && "opacity-40",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-2.5">
        <ApplicationTile application={item} size="sm" muted={closed} />
        <div className="min-h-15 min-w-0 flex-1">
          <h3 className="text-subtitle text-ink line-clamp-2 leading-5">
            <Link
              href={href}
              draggable={false}
              className="after:rounded-card focus-visible:after:ring-brand-ring after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
            >
              {item.role}
            </Link>
          </h3>
          <p className="text-note text-ink-meta mt-1 truncate">{item.company}</p>
        </div>
      </div>

      <div className="border-border-subtle flex items-center justify-between gap-2 border-t pt-2.5">
        <p className="text-note text-ink-meta min-w-0 truncate">
          {since.verb} <LocalDate at={since.at} />
        </p>
        {item.match != null && <MatchBadge score={item.match} />}
      </div>

      <div className="relative z-10">
        {closed ? (
          <ClosedSavedControl app={item} />
        ) : (
          <StageMenu jobId={item.id} stage={item.stage} placeholder="Saved" compact />
        )}
      </div>
    </Card>
  );
}

export function ApplicationsBoard({ applications }: { applications: Application[] }) {
  const { stages: picked, q, sort } = useApplicationsQuery();
  const router = useRouter();
  const toast = useToast();
  const [moved, setMoved] = useState<{ source: Application[]; to: Record<string, StageKey> }>({
    source: applications,
    to: {},
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<StageKey | null>(null);
  const [asking, setAsking] = useState<{ app: Application; to: PickableStage } | null>(null);

  if (moved.source !== applications) setMoved({ source: applications, to: {} });

  const stages = picked.length > 0 ? picked : STAGE_ORDER;
  const shown = sortApplications(
    applications.map((app) => (moved.to[app.id] ? { ...app, stage: moved.to[app.id] } : app)),
    sort,
  );
  const dragged = shown.find((app) => app.id === dragId) ?? null;

  function release(id: string) {
    setMoved((now) => ({
      ...now,
      to: Object.fromEntries(Object.entries(now.to).filter(([key]) => key !== id)),
    }));
  }

  async function move(app: Application, to: PickableStage) {
    const back = undoStage(app.stage);
    setMoved((now) => ({ ...now, to: { ...now.to, [app.id]: to } }));
    const { error } = await saveStage(app.id, to);
    if (error) {
      release(app.id);
      toast.show({ message: `Couldn't change the stage. ${error}` });
      return;
    }
    router.refresh();
    toast.show({
      message: `Moved to ${STAGE_LABEL[to]}.`,
      action: back
        ? {
            label: "Undo",
            onClick: async () => {
              const undone = await saveStage(app.id, back);
              if (undone.error) {
                toast.show({ message: `Couldn't move it back. ${undone.error}` });
                return;
              }
              router.refresh();
            },
          }
        : undefined,
    });
  }

  function drop(stage: StageKey) {
    const app = dragged;
    setDragId(null);
    setOver(null);
    if (!app || moveOf(app.stage, stage) !== "move") return;
    if (asksFirst(app.stage)) setAsking({ app, to: stage as PickableStage });
    else void move(app, stage as PickableStage);
  }

  return (
    <div
      role="region"
      aria-label="Applications Board"
      tabIndex={0}
      className="focus-visible:ring-brand-ring rounded-card relative mt-4 overflow-x-auto focus-visible:ring-2 focus-visible:outline-none"
    >
      <div
        className="grid items-start gap-3"
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(13.5rem, 1fr))` }}
      >
        {stages.map((stage, column) => {
          const StageIcon = STAGE_ICON[stage];
          const title = STAGE_LABEL[stage];
          const items = shown.filter((item) => item.stage === stage);
          const verdict = dragged ? moveOf(dragged.stage, stage) : null;
          const refused = verdict === "refused";

          return (
            <section
              key={stage}
              aria-labelledby={`col-${stage}`}
              onDragOver={(event) => {
                if (verdict == null || refused) {
                  if (refused) event.dataTransfer.dropEffect = "none";
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                if (verdict === "move") setOver(stage);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setOver((now) => (now === stage ? null : now));
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                drop(stage);
              }}
              className={cn(
                "rounded-card border p-2 transition-[opacity,box-shadow] duration-150",
                STAGE_COLOR[stage].panel,
                refused && "border-dashed opacity-60",
                over === stage && "ring-brand-ring ring-2",
              )}
            >
              <header className="flex items-center gap-2 px-1 pb-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-white",
                    STAGE_COLOR[stage].fill,
                  )}
                >
                  <StageIcon className="size-3.5" />
                </span>
                <h2 id={`col-${stage}`} className="text-subtitle text-ink">
                  {title}
                </h2>
                <span
                  className={cn(
                    "bg-panel text-meta rounded-full px-1.5 py-0.5 font-semibold",
                    STAGE_COLOR[stage].onTint,
                  )}
                >
                  {items.length}
                </span>
              </header>

              {refused && (
                <p className="text-note text-ink-muted px-1 pb-2 font-medium">
                  Can&apos;t drop here. {dropRefusal(stage)}
                </p>
              )}

              {items.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {items.map((item, row) => {
                    const movable = !isClosedSaved(item) && moved.to[item.id] == null;
                    return (
                      <Reflow key={item.id}>
                        <ApplicationCard
                          item={item}
                          href={applicationHref(item.id)}
                          delay={column * 30 + Math.min(row, 5) * 40}
                          dragging={dragId === item.id}
                          onDragStart={
                            movable
                              ? (event) => {
                                  event.dataTransfer.effectAllowed = "move";
                                  event.dataTransfer.setData("text/plain", item.id);
                                  setDragId(item.id);
                                }
                              : null
                          }
                          onDragEnd={() => {
                            setDragId(null);
                            setOver(null);
                          }}
                        />
                      </Reflow>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-note text-ink-meta px-1 pb-2">
                  {q ? `No matches in ${title}.` : `Nothing in ${title} yet.`}
                </p>
              )}
            </section>
          );
        })}
      </div>

      <Dialog open={asking != null} onOpenChange={(open) => !open && setAsking(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move to {asking && STAGE_LABEL[asking.to]}?</DialogTitle>
            <DialogDescription>
              Once it moves, it can&apos;t go back to {asking && STAGE_LABEL[asking.app.stage]}. It
              takes today as its applied date if it has none.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary">Cancel</Button>} />
            <Button
              onClick={() => {
                if (asking) void move(asking.app, asking.to);
                setAsking(null);
              }}
            >
              Move to {asking && STAGE_LABEL[asking.to]}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
