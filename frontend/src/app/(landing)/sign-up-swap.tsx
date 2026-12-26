"use client";

import { useEffect, useState, type ReactNode } from "react";

let asked: Promise<boolean> | null = null;

function ask() {
  asked ??= fetch("/api/sign-up-mode")
    .then((response) => (response.ok ? response.json() : null))
    .then((body: { invite_only?: boolean } | null) => body?.invite_only === true)
    .catch(() => false);
  return asked;
}

export function SignUpSwap({ open, inviteOnly }: { open: ReactNode; inviteOnly: ReactNode }) {
  const [mode, setMode] = useState<"unknown" | "open" | "invite">("unknown");
  useEffect(() => {
    let live = true;
    ask().then((invite) => {
      if (live) setMode(invite ? "invite" : "open");
    });
    return () => {
      live = false;
    };
  }, []);
  if (mode === "invite") return inviteOnly;
  if (mode === "open") return open;
  return (
    <div className="invisible contents" inert>
      {open}
    </div>
  );
}
