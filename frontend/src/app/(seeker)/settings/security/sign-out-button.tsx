"use client";

import { signOut } from "@/app/actions";
import { SignOutIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { clearLocalDrafts } from "@/lib/local-drafts";

import { clearJobSession } from "../../jobs/session-store";

/** Settings' Sign Out, the same steps as the account menu's row: this
 *  student's drafts and the Jobs page's session stores leave the browser
 *  (lib/local-drafts.ts, ../../jobs/session-store.ts), then the session
 *  ends. */
export function SignOutButton() {
  return (
    <Button
      variant="secondary"
      size="sm"
      className="self-start"
      onClick={() => {
        clearLocalDrafts();
        clearJobSession();
        void signOut();
      }}
    >
      <SignOutIcon />
      Sign Out
    </Button>
  );
}
