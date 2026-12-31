"use client";

import { XIcon } from "@phosphor-icons/react/ssr";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";

import { resetEntries, saveEntries, type UnsavedEntry } from "./unsaved-entries";

type Registry = {
  register: (id: string, entry: UnsavedEntry | null) => void;
  /** Whether any form holds unsaved changes now. */
  hasUnsaved: () => boolean;
  /** Runs `leave` at once when nothing is unsaved, else asks first. */
  guard: (leave: () => void) => void;
};

type Question = {
  staged: boolean;
  busy: boolean;
  error: string | null;
  pending: (() => void) | null;
  save: () => Promise<void>;
  discard: () => void;
  keep: () => void;
};

const Unsaved = createContext<Registry | null>(null);
const Asked = createContext<Question | null>(null);

/**
 * Settings' guard against losing edits (KAN-364): a form with unsaved
 * changes reports them (`useUnsavedChanges`), and closing the modal asks
 * first (`useLeaveGuard`, `SaveQuestion`; `DiscardBar` on a page). Closing the tab or reloading gets the
 * browser's own warning. Before this, an edit to the name or the job
 * preferences vanished without a word when the student switched sections.
 * A history Back is not caught: the browser gives a page no way to hold it.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const entries = useRef(new Map<string, UnsavedEntry>());
  const [staged, setStaged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);

  const registry = useMemo<Registry>(
    () => ({
      register(id, entry) {
        if (entry) entries.current.set(id, entry);
        else entries.current.delete(id);
        setStaged([...entries.current.values()].some((one) => one.staged));
      },
      hasUnsaved: () => entries.current.size > 0,
      guard(leave) {
        setError(null);
        if (entries.current.size === 0) leave();
        // A function, so React stores it rather than calling it.
        else setPending(() => leave);
      },
    }),
    [],
  );

  const question = useMemo<Question>(() => {
    function go() {
      setError(null);
      setPending(null);
      if (!pending) return;
      entries.current.clear();
      pending();
    }
    return {
      staged,
      busy,
      error,
      pending,
      async save() {
        const all = [...entries.current.values()];
        setBusy(true);
        const failed = await saveEntries(pending ? all : all.filter((one) => one.staged));
        setBusy(false);
        if (failed) setError(failed);
        else go();
      },
      discard() {
        const all = [...entries.current.values()];
        resetEntries(pending ? all : all.filter((one) => one.staged));
        go();
      },
      keep() {
        setError(null);
        setPending(null);
      },
    };
  }, [staged, busy, error, pending]);

  return (
    <Unsaved value={registry}>
      <Asked value={question}>{children}</Asked>
    </Unsaved>
  );
}

/** Reports a form's unsaved changes while `dirty` holds. Outside the
 *  provider it still warns before the tab closes. */
export function useUnsavedChanges(dirty: boolean, actions?: Partial<UnsavedEntry>) {
  const api = useContext(Unsaved);
  const id = useId();
  const latest = useRef(actions);
  const staged = actions?.staged ?? false;

  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    if (!dirty) return;
    api?.register(id, {
      staged,
      save: async () => (await latest.current?.save?.()) ?? null,
      reset: () => latest.current?.reset?.(),
    });
    return () => api?.register(id, null);
  }, [api, id, dirty, staged]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

export function useStagedSetting<T>(
  initial: T,
  save: (value: T) => Promise<{ error: string | null }>,
): [T, (value: T) => void] {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  useUnsavedChanges(value !== saved, {
    staged: true,
    async save() {
      const { error } = await save(value);
      if (!error) setSaved(value);
      return error;
    },
    reset: () => setValue(saved),
  });
  return [value, setValue];
}

/** The guard for a way out of the section: runs `leave` at once, or after
 *  the student agrees to discard. */
export function useLeaveGuard(): (leave: () => void) => void {
  const api = useContext(Unsaved);
  return api ? api.guard : (leave) => leave();
}

/** Whether anything is unsaved, asked at the moment of a way out a page
 *  cannot route through `guard` first: Application Info's link clicks
 *  (auto-apply/info/unsaved.tsx). */
export function useHasUnsaved(): () => boolean {
  const api = useContext(Unsaved);
  return api ? api.hasUnsaved : () => false;
}

/** The question while it is asked, for the modal's own ways out: Escape
 *  or a click outside answers Keep Editing. */
export function usePendingLeave(): { asking: boolean; keep: () => void } {
  const asked = useContext(Asked);
  return {
    asking: asked?.pending != null,
    keep: () => {
      if (!asked?.busy) asked?.keep();
    },
  };
}

function useFocusWhile(asking: boolean) {
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!asking) return;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    target.current?.focus();
    return () => {
      if (back?.isConnected) back.focus();
    };
  }, [asking]);
  return target;
}

export function SaveBar() {
  const asked = useContext(Asked);
  if (!asked?.staged || asked.pending) return null;
  return (
    <div
      role="region"
      aria-label="Unsaved Changes"
      className="border-border-subtle bg-panel animate-fade flex shrink-0 flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:px-6"
    >
      <p
        role={asked.error ? "alert" : "status"}
        className={cn("text-body min-w-0 flex-1", asked.error ? "text-danger" : "text-ink-meta")}
      >
        {asked.error ?? "You have unsaved changes."}
      </p>
      <div className="flex shrink-0 justify-end gap-3">
        <Button variant="secondary" onClick={asked.discard} disabled={asked.busy}>
          Discard
        </Button>
        <Button onClick={asked.save} disabled={asked.busy}>
          {asked.busy ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

export function SaveQuestion() {
  const asked = useContext(Asked);
  const asking = asked?.pending != null;
  const first = useFocusWhile(asking);
  const title = useId();
  const line = useId();
  if (!asked || !asking) return null;
  return (
    <div className="animate-fade absolute inset-0 z-20 flex items-center justify-center bg-black/30 p-4 dark:bg-black/60">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={title}
        aria-describedby={line}
        className="bg-panel border-border-surface shadow-lift relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl border"
      >
        <IconButton
          place="row"
          label="Keep Editing"
          onClick={asked.keep}
          disabled={asked.busy}
          className="absolute top-3 right-3"
        >
          <XIcon aria-hidden />
        </IconButton>
        <div className="flex flex-col gap-2 p-5 pr-14 sm:p-6 sm:pr-14">
          <h3 id={title} className="text-title text-ink leading-tight">
            Save Your Changes?
          </h3>
          <p id={line} className="text-body text-ink-meta">
            You changed your settings and haven&apos;t saved them.
          </p>
          {asked.error && (
            <p role="alert" className="text-body text-danger">
              {asked.error}
            </p>
          )}
        </div>
        <div className="border-border-subtle bg-muted/50 flex justify-end gap-3 border-t px-5 py-4 sm:px-6">
          <Button variant="secondary" onClick={asked.discard} disabled={asked.busy}>
            Discard
          </Button>
          <Button ref={first} onClick={asked.save} disabled={asked.busy}>
            {asked.busy ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * The question on a page (Application Info, My Profile): a bar, not a
 * dialog. Settings asks with `SaveQuestion`, a card over its own modal
 * (Raymond, 2026-12-31). As a bar the edits it asks about stay in view above
 * it. Keep Editing comes first and Discard Changes last, as every delete's
 * question has them (`ConfirmButtons`, KAN-817). It takes the focus on Keep
 * Editing, the answer that loses nothing, and gives it back to where it was
 * when Keep Editing ends it.
 */
export function DiscardBar() {
  const asked = useContext(Asked);
  const asking = asked?.pending != null;
  const keep = useFocusWhile(asking);
  const title = useId();

  if (!asked || !asking) return null;

  return (
    <div
      role="alertdialog"
      aria-labelledby={title}
      className="border-border-subtle bg-panel animate-fade flex shrink-0 flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:px-6"
    >
      <p className="text-body text-ink-meta min-w-0 flex-1">
        <span id={title} className="text-ink font-semibold">
          Discard Your Changes?
        </span>{" "}
        You have changes you haven&apos;t saved. If you leave now, they&apos;re lost.
      </p>
      <ConfirmButtons
        keep="Keep Editing"
        act="Discard Changes"
        keepRef={keep}
        onKeep={asked.keep}
        onAct={asked.discard}
      />
    </div>
  );
}
