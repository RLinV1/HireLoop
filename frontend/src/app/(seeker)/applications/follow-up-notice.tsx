"use client";

import { ChatCircleTextIcon } from "@phosphor-icons/react/ssr";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";

import { dismissFollowUp } from "./actions";
import { CreateEventDialog } from "./create-event";
import { followUpNote, type QuietApplication } from "./follow-up";

export function FollowUpNotice({
  quiet,
  name,
  className,
}: {
  quiet: QuietApplication[];
  name: string;
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [settled, setSettled] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const waiting = quiet.filter(({ id }) => !settled.includes(id));
  const app = waiting[0];
  if (!app) return null;

  function settle(message: string) {
    start(async () => {
      const { error } = await dismissFollowUp(app.id);
      if (error) {
        toast.show({ message: `Couldn't dismiss the suggestion. ${error}` });
        return;
      }
      setNote(null);
      setSettled((ids) => [...ids, app.id]);
      toast.show({ message });
      router.refresh();
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(note ?? "");
    } catch {
      toast.show({ message: "Couldn't copy the note." });
      return;
    }
    settle("Note copied. Send it yourself when you're ready.");
  }

  return (
    <>
      <Notice
        Icon={ChatCircleTextIcon}
        className={className}
        actions={
          <>
            <CreateEventDialog
              key={app.id}
              jobId={app.id}
              defaultKind="other"
              label="Add Follow-Up"
              variant="section"
            />
            <Button
              variant="section"
              onClick={() =>
                setNote(followUpNote(app, format(new Date(app.appliedOn), "MMMM d"), name))
              }
            >
              Write Note
            </Button>
            <Button
              variant="section"
              disabled={pending}
              aria-label={`Dismiss the follow-up for ${app.role} at ${app.company}`}
              onClick={() => settle("Dismissed. We won't suggest it again.")}
            >
              Dismiss
            </Button>
          </>
        }
      >
        No news from {app.company} on {app.role} in {app.days} days. Time to follow up?
        {waiting.length > 1 && ` (${waiting.length - 1} more after this)`}
      </Notice>
      <Dialog open={note !== null} onOpenChange={(open) => !open && setNote(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Follow Up with {app.company}</DialogTitle>
            <DialogDescription>
              Change anything you like, then copy it. HireLoop sends nothing for you.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <TextAreaField
              id="follow-up-note"
              label="Note"
              rows={9}
              value={note ?? ""}
              onChange={(event) => setNote(event.target.value)}
            />
          </DialogBody>
          <DialogFooter>
            <Button disabled={pending || !note?.trim()} onClick={() => void copy()}>
              Copy Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
