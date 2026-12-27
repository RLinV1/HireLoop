"use client";

import { GoogleChromeLogoIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { inHireLoopApp } from "@/lib/theme";

import { useExtensionInstalled } from "../auto-apply/extension-notice";

const DISMISSED_KEY = "hireloop-extension-tip-dismissed";
const STORE_URL = process.env.NEXT_PUBLIC_EXTENSION_INSTALL_URL;

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function ExtensionTip({ className }: { className?: string }) {
  const installed = useExtensionInstalled();
  const [closed, setClosed] = useState(false);
  if (installed !== false || closed) return null;
  if (wasDismissed() || inHireLoopApp(navigator.userAgent)) return null;

  function dismiss() {
    setClosed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, "true");
    } catch {}
  }

  return (
    <Notice
      Icon={GoogleChromeLogoIcon}
      className={className}
      actions={
        <>
          {STORE_URL ? (
            <ButtonLink
              href={STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="sm"
            >
              Add to Chrome
            </ButtonLink>
          ) : (
            <ButtonLink href="/help#extension" variant="secondary" size="sm">
              How to Add It
            </ButtonLink>
          )}
          <Button variant="section" onClick={dismiss}>
            Dismiss
          </Button>
        </>
      }
    >
      Fill job applications in one click with the HireLoop extension.
    </Notice>
  );
}
