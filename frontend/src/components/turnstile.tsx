"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

import { useDark } from "@/components/theme-menu";
import { cn } from "@/lib/cn";
import { type TurnstileAction } from "@/lib/turnstile-answer";
import { usePublicSetting } from "@/lib/use-public-setting";

/**
 * Cloudflare Turnstile widget. Renders a managed challenge and calls back
 * with the token. When the site key is unset (local dev), renders nothing
 * and the hidden input stays empty — the backend skips verification when
 * its own secret is unset.
 *
 * A token is good for one check only, and the form's own reset after an
 * action empties the hidden input too. So a form passes its action state as
 * `resetKey`: each new state (a wrong password, a refused signup) resets the
 * widget for a fresh token, or every retry would fail the check.
 *
 * Its theme follows the page, never Cloudflare's default ("auto"), which
 * follows the computer: on a dark computer that drew a black box on the
 * light sign-in pages. It is as wide as the form. `quiet` shows it only when
 * the visitor has something to press.
 */
export function Turnstile({
  action,
  form,
  resetKey,
  quiet = false,
}: {
  action: TurnstileAction;
  form?: string;
  resetKey?: unknown;
  quiet?: boolean;
}) {
  const siteKey = usePublicSetting("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  const dark = useDark();
  const [shown, setShown] = useState(!quiet);
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const render = useCallback(() => {
    if (!siteKey || !containerRef.current || widgetIdRef.current != null) return;
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action,
      theme: dark ? "dark" : "light",
      size: "flexible",
      appearance: quiet ? "interaction-only" : "always",
      "before-interactive-callback": () => setShown(true),
      callback: (token: string) => {
        const input = containerRef.current?.querySelector<HTMLInputElement>(
          "input[name='cf-turnstile-response']",
        );
        if (input && form) input.setAttribute("form", form);
        // Turnstile sets the hidden input's value itself; we just need to
        // associate it with the right <form> via the `form` attribute.
        void token;
      },
    });
  }, [action, dark, form, quiet, siteKey]);

  useEffect(() => {
    // If the script loaded before this component mounted.
    if (window.turnstile) render();
    return () => {
      if (widgetIdRef.current != null) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [render]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widgetIdRef.current != null) window.turnstile.reset(widgetIdRef.current);
  }, [resetKey]);

  if (!siteKey) return null;

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={render}
      />
      <div ref={containerRef} className={cn(shown ? !quiet && "mt-2.5" : "-mt-4")} />
    </>
  );
}

declare global {
  interface Window {
    turnstile: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action: string;
          theme: "light" | "dark";
          size: "flexible";
          appearance: "always" | "interaction-only";
          "before-interactive-callback": () => void;
          callback: (token: string) => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}
