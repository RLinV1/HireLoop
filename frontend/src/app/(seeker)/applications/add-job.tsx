"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { PlusIcon } from "@/components/icons";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";

import { addJobByLink } from "./actions";

export function AddJobDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" className="shrink-0" aria-label="Add Job">
            <PlusIcon />
            <span className="max-sm:sr-only">Add Job</span>
          </Button>
        }
      />
      <DialogContent className="sm:max-w-xl">
        {open && <AddJobForm onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AddJobForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    setError(null);
    start(async () => {
      const added = await addJobByLink({
        url: value("url"),
        company: value("company"),
        title: value("title"),
        description: value("description"),
      });
      if (added.error) {
        setError(added.error);
        return;
      }
      onDone();
      toast.show({
        message:
          added.stage === "saved" ? "Added to your Tracker" : "This job is already on your Tracker",
      });
      router.refresh();
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add Job</DialogTitle>
        <DialogDescription>
          Track a job you found anywhere. Only you see what you add.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-4">
        <DialogBody className="grid sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextField
              id="add-job-url"
              name="url"
              type="url"
              label="Job Link"
              placeholder="https://"
              maxLength={2048}
              required
            />
          </div>
          <TextField id="add-job-title" name="title" label="Job Title" maxLength={300} required />
          <TextField id="add-job-company" name="company" label="Company" maxLength={200} required />
          <div className="sm:col-span-2">
            <TextAreaField
              id="add-job-description"
              name="description"
              label="Job Description"
              hint="Optional. Paste it so cover letters and interview prep can use it."
              rows={6}
              maxLength={60000}
            />
          </div>
          {error && (
            <p role="alert" className="text-note text-danger sm:col-span-2">
              {error}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary">Cancel</Button>} />
          <Button type="submit" disabled={pending}>
            {pending ? "Adding…" : "Add Job"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
