import type { Metadata } from "next";

import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { PasswordManager } from "./password-manager";

export const metadata: Metadata = {
  title: "Password Manager",
  description: "The hiring-system sign-ins HireLoop's extension made or you saved.",
};

/**
 * /passwords, the Password Manager: its own sidebar row since 2026-12-11
 * (the user: "the password manager should be a core feature on the
 * sidebar"). It was a part of Application Info (/auto-apply/info/passwords),
 * which now forwards here (../auto-apply/info/sections.ts, MOVED_PARTS).
 * The top bar names it (../bar-title.tsx).
 */
export default function PasswordsPage() {
  return (
    <div className={cn("max-w-app mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <PasswordManager />
    </div>
  );
}
