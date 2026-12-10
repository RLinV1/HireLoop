"use client";

import { useCallback, useEffect, useState } from "react";

import { Skeleton } from "@/components/shadcn/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { TextInput } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import {
  deleteSiteAccount,
  getSiteAccounts,
  revealSitePassword,
  saveSitePassword,
  type SiteAccount,
} from "@/lib/site-accounts-actions";

import { INFO_CARD, InfoCardHead } from "./card-head";

/**
 * Job Site Accounts: the sign-ins the HireLoop extension made on hiring
 * systems' own sites (a Workday tenant, an iCIMS or Taleo career site),
 * which make a student create an account before they apply. On a site's
 * Create Account form the extension fills the student's email and a strong
 * password the server makes and saves first (backend
 * routers/site_accounts.py), and on its Sign In form what it saved.
 *
 * One row a site: its name, its address and the email. Show reads the
 * password on request (never with the list), Copy puts it on the
 * clipboard, Change saves the one the student set on the site itself, and
 * Remove forgets it here (the account on the site stays). Passwords are
 * sealed on the student's own server (SITE_ACCOUNTS_KEY).
 */
export function SiteAccounts() {
  const [accounts, setAccounts] = useState<SiteAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const read = useCallback(
    () =>
      getSiteAccounts()
        .then(({ accounts: list, error: err }) => {
          setError(err);
          if (!err) setAccounts(list ?? []);
        })
        .catch(() => setError("Could not reach the server.")),
    [],
  );
  useEffect(() => {
    void read();
  }, [read]);

  return (
    <Card
      as="section"
      padding="none"
      id="section-site-accounts"
      aria-labelledby="site-accounts-heading"
      className={INFO_CARD}
    >
      <InfoCardHead
        part="site-accounts"
        id="site-accounts-heading"
        title="Job Site Accounts"
        description="The email and password the extension made for each hiring system's site, so you can always sign back in. Passwords are encrypted on your own server."
      />
      <div className="mt-4">
        {error ? (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        ) : accounts == null ? (
          <div aria-busy="true" className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        ) : accounts.length === 0 ? (
          <p className="text-body text-ink-meta">
            None yet. When a site asks you to create an account, press Fill in the extension: it
            fills your email and a new strong password, and saves them here.
          </p>
        ) : (
          <ul className="divide-border-subtle flex flex-col divide-y">
            {accounts.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                onRemoved={() =>
                  setAccounts((list) => (list ?? []).filter((a) => a.id !== account.id))
                }
              />
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function AccountRow({ account, onRemoved }: { account: SiteAccount; onRemoved: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "change" | "remove">("view");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reveal(): Promise<string | null> {
    if (password) return password;
    setError(null);
    const res = await revealSitePassword(account.id);
    if (res.error) setError(res.error);
    return res.password;
  }

  async function show() {
    if (password) {
      setPassword(null);
      return;
    }
    setPassword(await reveal());
  }

  async function copy() {
    const value = await reveal();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.show({ message: "Password copied." });
    } catch {
      setPassword(value);
      setError("Couldn't copy here. The password is shown instead.");
    }
  }

  async function save() {
    setBusy(true);
    const res = await saveSitePassword(account.id, draft);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setPassword(null);
    setDraft("");
    setMode("view");
    toast.show({ message: "New password saved." });
  }

  async function remove() {
    setBusy(true);
    const res = await deleteSiteAccount(account.id);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    onRemoved();
    toast.show({ message: `Removed ${account.label || account.site}.` });
  }

  const name = account.label && account.label !== account.site ? account.label : account.site;

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body text-ink font-medium">
            {account.sign_in_url ? (
              <a
                href={account.sign_in_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {name}
              </a>
            ) : (
              name
            )}
          </p>
          <p className="text-note text-ink-meta break-all">
            {name !== account.site && (
              <>
                {account.site}
                {" · "}
              </>
            )}
            {account.login}
          </p>
          {password && (
            <p className="text-body mt-1 font-mono break-all" aria-label="Password">
              {password}
            </p>
          )}
        </div>
        {mode === "view" && (
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="sm" onClick={show}>
              {password ? "Hide" : "Show"}
            </Button>
            <Button variant="secondary" size="sm" onClick={copy}>
              Copy
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setMode("change")}>
              Change
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setMode("remove")}>
              Remove
            </Button>
          </div>
        )}
      </div>
      {mode === "change" && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-48 flex-1">
            <TextInput
              type="password"
              autoComplete="off"
              aria-label={`New password for ${account.site}`}
              placeholder="The password you set on the site"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </div>
          <Button size="sm" disabled={busy || !draft} onClick={save}>
            {busy ? "Saving…" : "Save"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setMode("view")}>
            Cancel
          </Button>
        </div>
      )}
      {mode === "remove" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-note text-ink-meta">
            Forget this password here? Your account on the site stays.
          </p>
          <ConfirmButtons
            size="sm"
            act="Remove"
            busy={busy}
            onKeep={() => setMode("view")}
            onAct={remove}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
