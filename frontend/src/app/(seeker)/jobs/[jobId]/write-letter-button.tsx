"use client";

import { SignatureIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { generateLetter } from "@/lib/letter-actions";

/**
 * Write Cover Letter, in a job page's action row: asks the API to write a
 * letter for this job with the writer set in Settings > AI Models
 * (`POST /letters/generate` with the job's id and no writer). A local model
 * answers with the letter, which the toast offers to open; "My Claude"
 * answers with a pending letter, which waits in the library for the user's
 * own Claude. A failure shows its message and keeps the button.
 */
export function WriteLetterButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function write() {
    setBusy(true);
    const { data, error } = await generateLetter({ job_id: jobId });
    setBusy(false);
    if (!data) return toast.show({ message: error });
    const href = `/cover-letters?letter=${encodeURIComponent(data.id)}`;
    toast.show({
      message:
        data.status === "pending"
          ? "Waiting for your Claude or ChatGPT. Open it and say 'Answer my HireLoop questions'. Not connected yet? Go to Settings, then AI Models."
          : "Your cover letter is ready.",
      action: { label: "View", onClick: () => router.push(href) },
    });
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      className="shrink-0"
      disabled={busy}
      onClick={() => void write()}
    >
      <SignatureIcon aria-hidden className="size-4" />
      {busy ? "Writing…" : "Write Cover Letter"}
    </Button>
  );
}
