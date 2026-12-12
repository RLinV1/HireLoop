"use client";

import {
  CopySimpleIcon,
  EyeIcon,
  EyeSlashIcon,
  KeyIcon,
  LockKeyIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import { CompanyLogo } from "@/components/company-logo";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { NoMatches } from "@/components/ui/no-matches";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { OWN_ICON } from "@/lib/job-logo";
import {
  addSiteAccount,
  deleteSiteAccount,
  editSiteAccount,
  getSiteAccounts,
  revealSitePassword,
  type SiteAccount,
} from "@/lib/site-accounts-actions";

import { LocalDate } from "../local-time";
import { accountName, filterAccounts, siteDomain } from "./filter";

/** What the page shows in a password's place until Show is pressed. */
const HIDDEN = "••••••••••••";

/**
 * The Password Manager (/passwords): the sign-ins the HireLoop extension
 * made on hiring systems' own sites (a Workday tenant, an iCIMS or Taleo
 * career site), plus the ones the student saved by hand. The extension fills
 * them on each site's Sign In form.
 *
 * POLISHED 2026-12-12 (the user: "the password manager seems lackluster why
 * is not adding new password a modal and also add a search feature", and
 * "the separation between passwords is not noticeable"): each sign-in is its
 * own card with the site's icon, Add and Edit open one dialog
 * (`AccountDialog`), and a search filters by name, site or email
 * (./filter.ts).
 *
 * The list holds no passwords. Show and Copy read one on request
 * (`revealSitePassword`, rate-limited and audited by the API), so a
 * password is in the page only after the student asks. Passwords are sealed
 * on the student's own server (SITE_ACCOUNTS_KEY) and never logged here.
 */
export function PasswordManager() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<SiteAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  /** The open dialog: "new" for Add, an account for Edit, null for closed. */
  const [dialog, setDialog] = useState<SiteAccount | "new" | null>(null);
  /** A password the server made on Add, shown once in its new card. */
  const [made, setMade] = useState<{ id: string; password: string } | null>(null);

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

  const shown = useMemo(() => filterAccounts(accounts ?? [], query), [accounts, query]);
  const count = accounts?.length ?? 0;

  function saved(account: SiteAccount, password: string | null) {
    setAccounts((list) => {
      const rest = (list ?? []).filter((a) => a.id !== account.id);
      return dialog === "new"
        ? [account, ...rest]
        : (list ?? []).map((a) => (a.id === account.id ? account : a));
    });
    if (password) setMade({ id: account.id, password });
    toast.show({
      message:
        dialog === "new"
          ? password
            ? "Saved, with a new strong password."
            : "Password saved."
          : "Changes saved.",
    });
    setDialog(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <Card as="header" padding="lg" className="flex flex-wrap items-center gap-4">
        <span className="bg-brand-tint text-brand rounded-control flex size-11 shrink-0 items-center justify-center">
          <LockKeyIcon aria-hidden className="size-6" />
        </span>
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-subtitle text-ink font-semibold">
            {count > 0 ? `${count} Saved ${count === 1 ? "Sign-In" : "Sign-Ins"}` : "Your Sign-Ins"}
          </h2>
          <p className="text-note text-ink-meta mt-0.5">
            Sign-ins for job sites such as Workday, iCIMS and Taleo. The extension fills them on
            each site&apos;s sign-in page. Passwords are encrypted on your own server.
          </p>
        </div>
        <Button onClick={() => setDialog("new")}>
          <PlusIcon aria-hidden />
          Add Password
        </Button>
      </Card>

      {count > 0 && (
        <SearchField
          id="passwords-search"
          label="Search your passwords"
          placeholder="Search by site, name or email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={PAGE_SEARCH}
        />
      )}

      {error ? (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      ) : accounts == null ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="rounded-card h-24 w-full" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <EmptyState
            Icon={KeyIcon}
            title="No Passwords Yet"
            action={
              <Button onClick={() => setDialog("new")}>
                <PlusIcon aria-hidden />
                Add Password
              </Button>
            }
          >
            When a site asks you to create an account, press Fill in the extension. It fills your
            email and a new strong password and saves them here. Or add one you already have.
          </EmptyState>
        </Card>
      ) : shown.length === 0 ? (
        <NoMatches>No saved password matches “{query.trim()}”.</NoMatches>
      ) : (
        <ul aria-label="Saved passwords" className="flex flex-col gap-3">
          {shown.map((account) => (
            <AccountCard
              // A new key after an edit, so a password shown before is hidden again.
              key={`${account.id}:${account.updated_at}`}
              account={account}
              made={made?.id === account.id ? made.password : null}
              onEdit={() => setDialog(account)}
              onRemoved={() =>
                setAccounts((list) => (list ?? []).filter((a) => a.id !== account.id))
              }
            />
          ))}
        </ul>
      )}

      <AccountDialog
        key={dialog === "new" ? "new" : (dialog?.id ?? "closed")}
        open={dialog != null}
        account={dialog === "new" ? null : dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        onSaved={saved}
      />
    </div>
  );
}

/** One saved sign-in, its own card: the site's icon, its name and address,
 *  the email and the password with Show and Copy, then Edit and Remove. */
function AccountCard({
  account,
  made,
  onEdit,
  onRemoved,
}: {
  account: SiteAccount;
  made: string | null;
  onEdit: () => void;
  onRemoved: () => void;
}) {
  const toast = useToast();
  const [password, setPassword] = useState<string | null>(made);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = accountName(account);
  const domain = siteDomain(account.site);

  async function reveal(): Promise<string | null> {
    if (password) return password;
    setError(null);
    const res = await revealSitePassword(account.id);
    if (res.error) setError(res.error);
    return res.password;
  }

  async function show() {
    if (password) return setPassword(null);
    setPassword(await reveal());
  }

  async function copy(what: "password" | "email") {
    const value = what === "email" ? account.login : await reveal();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.show({ message: what === "email" ? "Email copied." : "Password copied." });
    } catch {
      if (what === "password") setPassword(value);
      setError(
        `Couldn't copy here.${what === "password" ? " The password is shown instead." : ""}`,
      );
    }
  }

  async function remove() {
    setBusy(true);
    const res = await deleteSiteAccount(account.id);
    setBusy(false);
    if (res.error) return setError(res.error);
    onRemoved();
    toast.show({ message: `Removed ${name}.` });
  }

  return (
    <Card as="li" padding="none" className="flex flex-col">
      <div className="flex items-start gap-4 p-4 @xl/main:p-5">
        <CompanyLogo
          name={name}
          src={domain ? `${OWN_ICON}${encodeURIComponent(domain)}` : null}
          className="rounded-control size-11"
        />
        <div className="min-w-0 flex-1">
          <p className="text-body text-ink truncate font-semibold">
            {account.sign_in_url ? (
              <a
                href={account.sign_in_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-brand hover:underline"
              >
                {name}
              </a>
            ) : (
              name
            )}
          </p>
          {name !== account.site && (
            <p className="text-note text-ink-meta truncate">{account.site}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton place="row" label={`Edit ${name}`} tooltip="Edit" onClick={onEdit}>
            <PencilSimpleIcon />
          </IconButton>
          <IconButton
            place="row"
            label={`Remove ${name}`}
            tooltip="Remove"
            onClick={() => setRemoving(true)}
          >
            <TrashIcon />
          </IconButton>
        </div>
      </div>

      <dl className="border-border-subtle bg-well/60 grid gap-x-6 gap-y-3 border-t px-4 py-3 @xl/main:grid-cols-2 @xl/main:px-5">
        <div className="min-w-0">
          <dt className="text-note text-ink-meta">Email or User Name</dt>
          <dd className="flex items-center gap-1">
            <span className="text-body text-ink min-w-0 truncate">{account.login}</span>
            <IconButton
              place="row"
              label={`Copy email for ${name}`}
              tooltip="Copy"
              onClick={() => copy("email")}
            >
              <CopySimpleIcon />
            </IconButton>
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-note text-ink-meta">Password</dt>
          <dd className="flex items-center gap-1">
            <span
              className="text-body text-ink min-w-0 font-mono break-all"
              aria-label={password ? "Password" : "Password hidden"}
            >
              {password ?? HIDDEN}
            </span>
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
              onClick={() => copy("password")}
            >
              <CopySimpleIcon />
            </IconButton>
          </dd>
        </div>
      </dl>

      <div className="border-border-subtle text-note text-ink-meta flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-2.5 @xl/main:px-5">
        {removing ? (
          <>
            <span>Forget this password here? Your account on the site stays.</span>
            <ConfirmButtons
              size="sm"
              act="Remove"
              busy={busy}
              onKeep={() => setRemoving(false)}
              onAct={remove}
            />
          </>
        ) : (
          <>
            <span>
              {account.last_filled_at ? (
                <>
                  Last filled <LocalDate at={account.last_filled_at} />
                </>
              ) : (
                <>
                  Saved <LocalDate at={account.created_at} />
                </>
              )}
            </span>
            <span>
              {account.last_revealed_at ? (
                <>
                  Last shown <LocalDate at={account.last_revealed_at} />
                </>
              ) : (
                "Never shown"
              )}
            </span>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-note text-danger px-4 pb-3 @xl/main:px-5">
          {error}
        </p>
      )}
    </Card>
  );
}

/**
 * Add Password and Edit, one dialog. Add asks for the site, a name, the
 * email and a password; a blank password asks the server for a strong one.
 * Edit keeps the site (a sign-in for another site is a new one) and keeps
 * the saved password when the box is left blank.
 */
function AccountDialog({
  open,
  account,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  account: SiteAccount | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (account: SiteAccount, made: string | null) => void;
}) {
  const editing = account != null;
  const [site, setSite] = useState(account?.site ?? "");
  const [label, setLabel] = useState(account?.label ?? "");
  const [login, setLogin] = useState(account?.login ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    if (editing) {
      const res = await editSiteAccount(account.id, { label, login, password });
      setBusy(false);
      if (res.error || !res.account) return setError(res.error ?? "Couldn't save it.");
      onSaved(res.account, password || null);
    } else {
      const res = await addSiteAccount({ site, label, login, password });
      setBusy(false);
      if (res.error || !res.account) return setError(res.error ?? "Couldn't save it.");
      onSaved(res.account, res.made ?? (password || null));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="contents">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${accountName(account)}` : "Add Password"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Change what you changed on the site itself. The extension fills the new details."
                : "Save a sign-in for a job site. The extension fills it on that site's sign-in page."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <TextField
              id="password-site"
              label="Site Address"
              placeholder="acme.wd5.myworkdayjobs.com"
              required={!editing}
              disabled={editing}
              autoFocus={!editing}
              value={site}
              onChange={(e) => setSite(e.target.value)}
            />
            <TextField
              id="password-label"
              label="Name"
              placeholder="Acme (optional)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <TextField
              id="password-login"
              label="Email or User Name"
              required
              autoComplete="off"
              autoFocus={editing}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
            <div className="flex flex-col gap-1">
              <TextField
                id="password-password"
                label={editing ? "New Password" : "Password"}
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                placeholder={
                  editing ? "Leave blank to keep the saved one" : "Leave blank for a strong one"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                labelAction={
                  <button
                    type="button"
                    className="text-note text-brand hover:text-brand-hover font-medium"
                    onClick={() => setVisible((v) => !v)}
                    aria-pressed={visible}
                  >
                    {visible ? "Hide" : "Show"}
                  </button>
                }
              />
              <p className="text-note text-ink-meta">
                {editing
                  ? "Only fill this in if you changed the password on the site."
                  : "Left blank, HireLoop makes a strong password and saves it."}
              </p>
            </div>
            {error && (
              <p role="alert" className="text-note text-danger">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !login.trim() || (!editing && !site.trim())}>
              {busy ? "Saving…" : editing ? "Save Changes" : "Save Password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
