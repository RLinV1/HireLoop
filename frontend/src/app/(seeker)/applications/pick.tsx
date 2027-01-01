"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { CopyIcon, FlagIcon, ProhibitIcon } from "@phosphor-icons/react/ssr";

import { TrashIcon } from "@/components/icons";
import { SelectionAction, SelectionBar, SelectionMenu } from "@/components/selection-bar";
import { DropdownMenuItem } from "@/components/shadcn/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { useToast } from "@/components/ui/toast";
import { DUPLICATES_MAX } from "@/lib/duplicates";

import { CloseJobDialog } from "../jobs/close-job";
import { ReportJob } from "../jobs/report-job";
import { STAGE_COLOR, STAGE_ICON, STAGE_LABEL } from "../stage-colors";
import type { Application } from "../tracker";
import { undoStage } from "./[jobId]/undo";
import { deleteApplications, setApplicationStages, type PickableStage } from "./actions";
import { StatusIcon } from "./icons";
import { MergeDialog, type Mergeable } from "./merge-dialog";

/** The stages a pick can move to: the stage menu's (`StageMenu`). */
const PICKABLE: PickableStage[] = ["in_progress", "applied", "interviewing", "offer", "rejected"];

type Picked = Mergeable & Pick<Application, "stage" | "storedStage">;

type TrackerPick = {
  admin: boolean;
  /** The picked rows, by application id. */
  picked: ReadonlySet<string>;
  setPicked: (ids: Iterable<string>) => void;
  /** The rows the table shows, which a pick is kept within. */
  shown: Picked[];
  setShown: (rows: Picked[]) => void;
};

const Context = createContext<TrackerPick | null>(null);

/**
 * The Tracker's picked rows (2026-11-11, as Documents' resumes and Up
 * Next): shared by the table and the board, whose rows and cards hold the
 * select boxes (./list.tsx, ./board.tsx), and the filter row, which the bar lies over
 * (./filter-bar.tsx). They are siblings on the page, so the pick lives
 * here, around both.
 */
export function TrackerPickProvider({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: ReactNode;
}) {
  const [picked, set] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<Picked[]>([]);
  const setPicked = useCallback((ids: Iterable<string>) => set(new Set(ids)), []);
  const value = useMemo(
    () => ({ admin, picked, setPicked, shown, setShown }),
    [admin, picked, setPicked, shown],
  );
  return <Context value={value}>{children}</Context>;
}

export function useTrackerPick() {
  const pick = useContext(Context);
  if (!pick) throw new Error("useTrackerPick needs TrackerPickProvider");
  return pick;
}

/**
 * The bar over the Tracker's filter row while any shown row is picked
 * (components/selection-bar.tsx): the count, **Status** (a menu of Applied,
 * Interviewing, Offer and Rejected, as each row's stage menu; an in
 * progress job among the picks asks first, since it cannot go back; the
 * toast's Undo moves each back to its own stage), then **Delete** as a trash
 * glyph, at any stage (Raymond, 2026-12-30). It asks first, since an
 * application's events and answers go with it. Escape or Select All
 * clears the pick. With several rows picked an admin also gets **Merge
 * Duplicates** (./merge-dialog.tsx), which keeps one job for everyone, and
 * anyone else **Report Duplicates**, the same choice sent to the admins.
 */
export function TrackerSelectionBar() {
  const { admin, picked, setPicked, shown } = useTrackerPick();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [merging, setMerging] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [closing, setClosing] = useState(false);
  const rows = shown.filter((row) => picked.has(row.id));
  if (rows.length === 0) return null;
  const clear = () => setPicked([]);
  const sent = rows.some((row) => row.stage !== "in_progress");
  const jobs = rows.length === 1 ? "job" : "jobs";

  function move(next: PickableStage) {
    const moving = rows.filter((row) => row.stage !== next);
    start(async () => {
      const { failed: stayed } = await setApplicationStages(
        moving.map((row) => ({ id: row.id, stage: next })),
      ).catch(() => ({ failed: moving.map((row) => row.id) }));
      const failed = stayed.length;
      clear();
      router.refresh();
      const back = moving.flatMap((row) => {
        const stage = undoStage(row.storedStage);
        return stage && !stayed.includes(row.id) ? [{ id: row.id, stage }] : [];
      });
      toast.show({
        message:
          failed === 0
            ? `Moved ${moving.length} to ${STAGE_LABEL[next]}.`
            : `Moved ${moving.length - failed}. ${failed} couldn't be moved.`,
        action:
          back.length > 0
            ? {
                label: "Undo",
                onClick: async () => {
                  const undone = await setApplicationStages(back).catch(() => ({ failed: back }));
                  router.refresh();
                  const stuck = undone.failed.length;
                  if (stuck > 0) toast.show({ message: `${stuck} couldn't be put back.` });
                },
              }
            : undefined,
      });
    });
  }

  function remove() {
    setDeleting(false);
    start(async () => {
      const ids = rows.map((row) => row.id);
      const failed = (await deleteApplications(ids).catch(() => ({ failed: ids }))).failed.length;
      clear();
      router.refresh();
      toast.show({
        message:
          failed === 0
            ? `Deleted ${rows.length} ${jobs}.`
            : `Deleted ${rows.length - failed}. ${failed} couldn't be deleted.`,
      });
    });
  }

  return (
    <>
      <SelectionBar
        count={rows.length}
        onClear={clear}
        className="absolute top-1/2 left-0 -translate-y-1/2"
      >
        <SelectionMenu label="Status" icon={<StatusIcon />} disabled={pending}>
          {PICKABLE.map((stage) => {
            const Icon = STAGE_ICON[stage];
            return (
              <DropdownMenuItem key={stage} onClick={() => move(stage)}>
                <Icon className={`size-4 ${STAGE_COLOR[stage].onTint}`} />
                {STAGE_LABEL[stage]}
              </DropdownMenuItem>
            );
          })}
        </SelectionMenu>
        {rows.length > 1 && rows.length <= DUPLICATES_MAX + 1 && (
          <SelectionAction
            label={admin ? "Merge Duplicates" : "Report Duplicates"}
            icon={<CopyIcon aria-hidden />}
            disabled={pending}
            onClick={() => setMerging(true)}
          />
        )}
        {rows.length === 1 && (
          <SelectionAction
            label="Report Job"
            icon={<FlagIcon aria-hidden />}
            disabled={pending}
            onClick={() => setReporting(true)}
          />
        )}
        {admin && (
          <SelectionAction
            label={rows.length === 1 ? "Close Job" : "Close Jobs"}
            icon={<ProhibitIcon aria-hidden />}
            disabled={pending}
            onClick={() => setClosing(true)}
          />
        )}
        <SelectionAction
          danger
          iconOnly
          label="Delete"
          icon={<TrashIcon />}
          disabled={pending}
          onClick={() => setDeleting(true)}
        />
      </SelectionBar>

      {merging && rows.length > 1 && (
        <MergeDialog
          admin={admin}
          rows={rows}
          onClose={() => setMerging(false)}
          onMerged={() => {
            setMerging(false);
            clear();
          }}
        />
      )}

      {rows.length === 1 && (
        <ReportJob
          jobId={rows[0].id}
          title={rows[0].role}
          company={rows[0].company}
          open={reporting}
          onOpenChange={setReporting}
        />
      )}
      {admin && (
        <CloseJobDialog
          jobs={rows.map((row) => ({ id: row.id, title: row.role, company: row.company }))}
          open={closing}
          onOpenChange={setClosing}
          onClosed={clear}
        />
      )}

      {/* As a closed posting's Remove All asks (./closed-saved.tsx). */}
      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Delete {rows.length} {jobs}?
            </DialogTitle>
            <DialogDescription>
              {rows.length === 1 ? "It leaves" : "They leave"} the Tracker
              {sent && ", with the dates, events and answers saved for each application"}. You
              can&apos;t undo this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <ConfirmButtons
              act={`Delete ${rows.length}`}
              onKeep={() => setDeleting(false)}
              onAct={remove}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
