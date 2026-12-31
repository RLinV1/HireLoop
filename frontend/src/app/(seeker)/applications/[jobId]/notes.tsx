"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { saveNotes } from "../actions";

const PAUSE = 800;
const LONGEST = 5000;

const SAID = {
  idle: "Only you see these. They are in Export CSV too.",
  saving: "Saving…",
  saved: "Saved.",
};

export function Notes({ jobId, notes }: { jobId: string; notes: string }) {
  const router = useRouter();
  const [value, setValue] = useState(notes);
  const [state, setState] = useState<keyof typeof SAID>("idle");
  const [error, setError] = useState<string | null>(null);
  const typed = useRef(notes);
  const kept = useRef(notes);
  const busy = useRef(false);

  async function save() {
    if (busy.current) return;
    busy.current = true;
    while (typed.current !== kept.current) {
      const sending = typed.current;
      setState("saving");
      const { error } = await saveNotes(jobId, sending).catch(() => ({
        error: "Could not reach the server.",
      }));
      if (error) {
        setState("idle");
        setError(`Couldn't save your notes. ${error}`);
        break;
      }
      kept.current = sending;
      setError(null);
      setState("saved");
    }
    busy.current = false;
  }

  const saveNow = useEffectEvent(() => void save());

  useEffect(() => {
    if (value === kept.current) return;
    const timer = setTimeout(() => saveNow(), PAUSE);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => {
      if (typed.current !== kept.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", leaving);
    return () => window.removeEventListener("beforeunload", leaving);
  }, []);

  async function left() {
    if (typed.current === notes && kept.current === notes) return;
    await save();
    router.refresh();
  }

  return (
    <Card as="section" aria-label="Notes" padding="lg" className="mt-6">
      <TextAreaField
        id="application-notes"
        label="Notes"
        value={value}
        onChange={(event) => {
          typed.current = event.target.value;
          setValue(event.target.value);
        }}
        onBlur={() => void left()}
        maxLength={LONGEST}
        rows={4}
        grow
        placeholder="The recruiter's name, who referred you, interview feedback, the pay you discussed"
      />
      {error ? (
        <div role="alert" className="text-note text-danger mt-1 flex items-center gap-2">
          {error}
          <Button variant="secondary" size="sm" onClick={() => void save()}>
            Try Again
          </Button>
        </div>
      ) : (
        <p role="status" className="text-note text-ink-meta mt-1">
          {SAID[state]}
        </p>
      )}
    </Card>
  );
}
