"use client";

import { useEffect, useState } from "react";

import type { GmailStatus } from "@/lib/gmail-actions";

const CHANGED = "hireloop:gmail-status";

export function publishGmailStatus(status: GmailStatus) {
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: status }));
}

export function useGmailStatus(initial: GmailStatus | null): GmailStatus | null {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    const update = (event: Event) => setStatus((event as CustomEvent<GmailStatus>).detail);
    window.addEventListener(CHANGED, update);
    return () => window.removeEventListener(CHANGED, update);
  }, []);
  return status;
}

export function openIntegrations() {
  window.history.replaceState(null, "", "/settings/integrations");
}
