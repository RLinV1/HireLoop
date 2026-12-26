"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

export function LongText({ text, className }: { text: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const body = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const box = body.current;
    if (!box || open) return;
    const sized = new ResizeObserver(() => setCut(box.scrollHeight > box.clientHeight + 1));
    sized.observe(box);
    return () => sized.disconnect();
  }, [open, text]);

  return (
    <div className={cn("text-ink-muted", className)}>
      <p
        ref={body}
        className={cn("break-words", open ? "whitespace-pre-line" : "line-clamp-1 break-all")}
      >
        {text}
      </p>
      {(cut || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-note text-brand focus-visible:ring-brand-ring relative cursor-pointer rounded-xs font-medium after:absolute after:-inset-x-2 after:-inset-y-1.5 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          {open ? "Show Less" : "Show Full Message"}
        </button>
      )}
    </div>
  );
}
