"use client";

import {
  CopySimpleIcon,
  EyeIcon,
  EyeSlashIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { useCallback, useEffect, useState } from "react";

import { Skeleton } from "@/components/shadcn/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { IconButton } from "@/components/ui/icon-button";
import { TextInput } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import {
  addSiteAccount,
  deleteSiteAccount,
  getSiteAccounts,
  revealSitePassword,
  saveSitePassword,
  type SiteAccount,
} from "@/lib/site-accounts-actions";

import { INFO_CARD, InfoCardHead } from "./card-head";

/**
 * Password Manager: the sign-ins the HireLoop extension made on hiring
 * systems' own sites (a Workday tenant, an iCIMS or Taleo career site),
 * which make a student create an account before they apply. On a site's
 * Create Account form the extension fills the student's email and a strong
 * password the server makes and saves first (backend
 * routers/site_accounts.py), and on its Sign In form what it saved.
 *
 * Add Account saves one the student made themselves (a blank password
 * asks the server for a strong one); the extension fills it on that site's
 * Sign In form all the same.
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
  const [adding, setAdding] = useState(false);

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
        title="Password Manager"
        description="Your sign-ins for job sites such as Workday, iCIMS and Taleo. The extension saves the ones it makes and fills them on each site's sign-in page. Passwords are encrypted on your own server."
        actions={
          !adding && (
            <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
              Add Account
            </Button>
          )
        }
      />
      {adding && (
        <AddAccount
          onCancel={() => setAdding(false)}
          onAdded={(account) => {
            setAccounts((list) => [...(list ?? []), account]);
            setAdding(false);
          }}
        />
      )}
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
            fills your email and a new strong password, and saves them here. Or press Add Account to
            save one you already have.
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

/** Add Account: a sign-in the student saves by hand. A blank password asks
 *  the server for a strong one, shown once here for the student to copy. */
function AddAccount({
  onCancel,
  onAdded,
}: {
  onCancel: () => void;
  onAdded: (account: SiteAccount) => void;
}) {
  const toast = useToast();
  const [site, setSite] = useState("");
  const [label, setLabel] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await addSiteAccount({ site, label, login, password });
    setBusy(false);
    if (res.error || !res.account) {
      setError(res.error ?? "Couldn't save it.");
      return;
    }
    onAdded(res.account);
    toast.show({
      message: res.made ? "Saved, with a new strong password. Press Show to see it." : "Saved.",
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput
          aria-label="Site address"
          placeholder="Site address, like acme.wd5.myworkdayjobs.com"
          value={site}
          onChange={(e) => setSite(e.target.value)}
        />
        <TextInput
          aria-label="Name (optional)"
          placeholder="Name, like Acme (optional)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <TextInput
          aria-label="Email or user name"
          placeholder="Email or user name"
          autoComplete="off"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
        />
        <TextInput
          type="password"
          aria-label="Password"
          placeholder="Password (blank: make a strong one)"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy || !site.trim() || !login.trim()} onClick={save}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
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
          <p className="text-note text-ink-meta">
            {account.last_revealed_at
              ? `Password last shown ${new Date(account.last_revealed_at).toLocaleString()}`
              : "Password never shown"}
          </p>
          {password && (
            <p className="text-body mt-1 font-mono break-all" aria-label="Password">
              {password}
            </p>
          )}
        </div>
        {mode === "view" && (
          // Icons, as a password manager's row reads (the user, 2026-12-11);
          // each keeps its words as its label and tooltip.
          <div className="flex shrink-0 items-center gap-3">
            <IconButton
              place="row"
              label={password ? `Hide password for ${name}` : `Show password for ${name}`}
              tooltip={password ? "Hide" : "Show"}
              onClick={show}
            >
              {password ? <EyeSlashIcon /> : <EyeIcon />}
            </IconButton>
            <IconButton
              place="row"
              label={`Copy password for ${name}`}
              tooltip="Copy"
              onClick={copy}
            >
              <CopySimpleIcon />
            </IconButton>
            <IconButton
              place="row"
              label={`Change password for ${name}`}
              tooltip="Change"
              onClick={() => setMode("change")}
            >
              <PencilSimpleIcon />
            </IconButton>
            <IconButton
              place="row"
              label={`Remove ${name}`}
              tooltip="Remove"
              onClick={() => setMode("remove")}
            >
              <TrashIcon />
            </IconButton>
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
