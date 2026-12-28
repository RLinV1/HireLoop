"use client";

import { useExtensionInstalled } from "@/app/(seeker)/auto-apply/extension-notice";

export function ExtensionStatus() {
  const installed = useExtensionInstalled();
  return (
    <p role="status" className="text-body text-positive-ink mt-3 text-center">
      {installed ? "The extension is already connected in this browser." : ""}
    </p>
  );
}
