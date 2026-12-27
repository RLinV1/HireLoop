"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import { FeedbackDialog } from "../feedback-dialog";

export function FeedbackButton({ defaultOpen }: { defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  function change(next: boolean) {
    setOpen(next);
    if (!next && defaultOpen) window.history.replaceState(null, "", "/help");
  }

  return (
    <>
      <Button variant="secondary" className="mt-4" onClick={() => setOpen(true)}>
        Send Feedback
      </Button>
      <FeedbackDialog open={open} onOpenChange={change} />
    </>
  );
}
