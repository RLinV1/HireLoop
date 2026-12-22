"use client";

import { useEffect, useEffectEvent, useState } from "react";

export function DocumentDrop({
  label,
  disabled,
  onFile,
  onError,
}: {
  label: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  onError: (error: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const receive = useEffectEvent((files: FileList) => {
    if (disabled) return;
    if (files.length === 1) onFile(files[0]);
    else if (files.length > 1) onError("Drop one file at a time.");
  });

  useEffect(() => {
    let depth = 0;
    const files = (event: DragEvent) => event.dataTransfer?.types.includes("Files");
    function enter(event: DragEvent) {
      if (files(event) && ++depth === 1) setDragging(true);
    }
    function leave() {
      if (depth > 0 && --depth === 0) setDragging(false);
    }
    function over(event: DragEvent) {
      if (!files(event)) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = disabled ? "none" : "copy";
    }
    function drop(event: DragEvent) {
      if (!files(event) || !event.dataTransfer) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      receive(event.dataTransfer.files);
    }

    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [disabled]);

  if (!dragging || disabled) return null;
  return (
    <div
      aria-hidden
      className="bg-background/70 pointer-events-none fixed inset-0 z-50 grid place-items-center p-6"
    >
      <div className="bg-panel text-ink border-brand rounded-xl border-2 border-dashed px-8 py-6 text-center">
        {label}
      </div>
    </div>
  );
}
