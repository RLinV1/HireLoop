"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { SignInProviders } from "@/lib/sign-in-providers";

let asked: Promise<SignInProviders | null> | null = null;

function ask() {
  asked ??= fetch("/api/sign-in-providers")
    .then((response) => (response.ok ? (response.json() as Promise<SignInProviders>) : null))
    .catch(() => null);
  return asked;
}

/**
 * Draws its button until the server says that provider cannot sign anyone in.
 * The marketing pages are prerendered and cannot ask on the server, so they
 * ask once after loading. A failed or slow answer leaves the button.
 */
export function ProviderGate({
  provider,
  children,
}: {
  provider: keyof SignInProviders;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    let live = true;
    ask().then((flags) => {
      if (live && flags && flags[provider] === false) setShown(false);
    });
    return () => {
      live = false;
    };
  }, [provider]);
  return shown ? children : null;
}

/** The "Or" before the email link, dropped once the server says no social button can show. */
export function OrWhenProviders() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    let live = true;
    ask().then((flags) => {
      if (live && flags && !flags.google && !flags.linkedin_oidc) setShown(false);
    });
    return () => {
      live = false;
    };
  }, []);
  return shown ? "Or " : null;
}
