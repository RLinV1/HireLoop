"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type DragEvent } from "react";

import Link from "@/components/intent-link";
import { MatchBadge } from "@/components/match-badge";
import { Reflow } from "@/components/reflow";
import { PickBox } from "@/components/selection-bar";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Tip } from "@/components/ui/tip";
import { cn } from "@/lib/cn";

import { LocalDate } from "../local-time";
import { STAGE_COLOR, STAGE_ICON, STAGE_LABEL, STAGE_ORDER, type StageKey } from "../stage-colors";
import { isClosedSaved, sinceOf, type Application } from "../tracker";
import { StageMenu } from "./[jobId]/tracker-controls";
import { undoStage } from "./[jobId]/undo";
import { setApplicationStage, type PickableStage } from "./actions";
import { ApplicationTile } from "./application-tile";
import { moveOf } from "./board-moves";
import { splitTitle } from "./card-title";
import { ClosedSavedControl } from "./closed-saved";
import { useTrackerPick } from "./pick";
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
 * and the cards inside stay plain white. The columns follow STAGE_ORDER, and
 * In Progress comes first: every job not sent yet, saved or in Auto Apply too. The stage filter picks which
 * columns show, the search and the other filters narrow the cards, and the
 * Sort moves them within a column; an empty column says so rather than
 * collapsing, so the board keeps its shape. A saved job whose posting closed
 * stays in In Progress with Posting Closed and Remove in place of the stage menu,
 * as in the list and the cards, and cannot be dragged.
 *
 * A CARD OPENS ITS APPLICATION: the role is a link to its own page
 * (./[jobId]), stretched over the whole card. On a touch screen the stage
 * menu sits above it (relative, z-10), because a finger can't drag; with a
 * mouse the card is dragged and has no menu (the user's call, 2026-12-23),
 * and a keyboard changes the stage on the application's page.
 *
 * DRAG AND DROP IS NATIVE (no library), and a mouse's alone: touch has the
 * menu. Every column takes a drop from any other (./board-moves.ts), In
 * Progress too: the API moves a job to any stage and keeps its data. A drop
 * shows the move at once, writes it with `setApplicationStage`, and on a
 * failure puts the card back and toasts the API's message, as the menu does.
 * Every move toasts "Moved to ..." with Undo and never asks first.
 *
 * CARDS ARE PICKED with a box in their corner, or a whole column with the box
 * in its header (Raymond, 2026-12-30), for the list's selection bar: Status
 * and Delete (./pick.tsx). A card's box shows under the pointer or the
 * keyboard, always on a touch screen, and on every card while any is picked.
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
  picked,
  picking,
  onPick,
  onDragStart,
  onDragEnd,
}: {
  item: Application;
  href: string;
  delay: number;
  dragging: boolean;
  picked: boolean;
  picking: boolean;
  onPick: (on: boolean) => void;
  onDragStart: ((event: DragEvent) => void) | null;
  onDragEnd: () => void;
}) {
  const since = sinceOf(item);
  const closed = isClosedSaved(item);
  const title = splitTitle(item.role);

  return (
    <Card
      as="li"
      padding="sm"
      data-shortcut-row
      draggable={onDragStart != null}
      onDragStart={onDragStart ?? undefined}
      onDragEnd={onDragEnd}
      className={cn(
        "hover:border-ink-meta hover:shadow-lift ease-glide animate-rise group/card relative flex flex-col gap-1.5 p-2.5 transition-[transform,box-shadow,border-color,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99]",
        onDragStart && "cursor-grab",
        dragging && "opacity-40",
        picked && "border-brand hover:border-brand",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-2.5">
        <ApplicationTile application={item} size="sm" muted={closed} />
        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              "text-label text-ink leading-4.5 wrap-break-word",
              !title && "line-clamp-2",
            )}
          >
            <Link
              href={href}
              title={item.role}
              draggable={false}
              className="after:rounded-card focus-visible:after:ring-brand-ring after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
            >
              {title ? (
                <>
                  <span className="block truncate">{title[0]}</span>{" "}
                  <span className="block truncate">{title[1]}</span>
                </>
              ) : (
                item.role
              )}
            </Link>
          </h3>
          <p className="text-note text-ink-meta truncate">{item.company}</p>
          {item.apart && (
            <p className="text-note text-ink-meta truncate" title={item.apart}>
              {item.apart}
            </p>
          )}
        </div>
        <div
          className={cn(
            "relative z-10 transition-opacity duration-150",
            !picking &&
              "opacity-0 group-hover/card:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100",
          )}
        >
          <PickBox>
            <Checkbox
              className="border-ink-meta"
              checked={picked}
              onCheckedChange={(on) => onPick(on === true)}
              aria-label={`Select ${item.role} at ${item.company}`}
            />
          </PickBox>
        </div>
      </div>

      <div className="flex min-h-6 items-center justify-between gap-2">
        <p className="text-note text-ink-meta min-w-0 truncate">
          {since.verb} <LocalDate at={since.at} />
        </p>
        {item.match != null && <MatchBadge score={item.match} />}
      </div>

      <div className={cn("relative z-10", !closed && "hidden pointer-coarse:block")}>
        {closed ? (
          <ClosedSavedControl app={item} />
        ) : (
          <StageMenu jobId={item.id} stage={item.stage} stored={item.storedStage} compact />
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
  const { picked: chosen, setPicked, setShown } = useTrackerPick();
  useEffect(() => {
    setShown(applications);
  }, [applications, setShown]);
  const picking = applications.some((app) => chosen.has(app.id));
  function pick(ids: string[], on: boolean) {
    setPicked(on ? [...chosen, ...ids] : [...chosen].filter((id) => !ids.includes(id)));
  }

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
    const back = undoStage(app.storedStage);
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
    void move(app, stage);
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
          const pickedHere = items.filter((item) => chosen.has(item.id)).length;
          const selectLabel = `${pickedHere > 0 ? "Unselect" : "Select"} All in ${title}`;
          const verdict = dragged ? moveOf(dragged.stage, stage) : null;

          return (
            <section
              key={stage}
              aria-labelledby={`col-${stage}`}
              onDragOver={(event) => {
                if (verdict == null) return;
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
                {items.length > 0 && (
                  <Tip label={selectLabel}>
                    <span className="ml-auto flex">
                      <Checkbox
                        className="border-ink-meta bg-panel"
                        checked={pickedHere === items.length}
                        indeterminate={pickedHere > 0 && pickedHere < items.length}
                        onCheckedChange={() =>
                          pick(
                            items.map((item) => item.id),
                            pickedHere === 0,
                          )
                        }
                        aria-label={selectLabel}
                      />
                    </span>
                  </Tip>
                )}
              </header>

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
                          picked={chosen.has(item.id)}
                          picking={picking}
                          onPick={(on) => pick([item.id], on)}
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
    </div>
  );
}
