"use client";

import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import { Fragment, useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import { TrashIcon } from "@/components/icons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { deleteUser, setAdmin } from "@/lib/admin-account-actions";
import { rightsOver, signInNames, type AdminUser } from "@/lib/admin-accounts";
import { cn } from "@/lib/cn";

import { LocalDate } from "../local-time";
import { DeleteDialog } from "../resumes/delete-confirm";

type Me = { id: string; is_owner: boolean };

const ROLE = {
  owner: { label: "Main Admin", tone: "brand" },
  admin: { label: "Admin", tone: "brand" },
  user: { label: "User", tone: "inert" },
} as const;

const WIDE = "hidden md:table-cell";

export function UsersTable({ users, me }: { users: AdminUser[]; me: Me }) {
  const [open, setOpen] = useState<string | null>(null);
  const [asked, setAsked] = useState<AdminUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const toast = useToast();

  if (users.length === 0)
    return <p className="text-body text-ink-meta py-10 text-center">No one matches.</p>;

  function change(user: AdminUser, isAdmin: boolean) {
    start(async () => {
      const answer = await setAdmin(user.id, isAdmin);
      toast.show({
        message:
          answer.error ??
          (isAdmin
            ? `${user.full_name} is now an admin.`
            : `${user.full_name} is no longer an admin.`),
      });
    });
  }

  function remove(user: AdminUser) {
    setError(null);
    start(async () => {
      const answer = await deleteUser(user.id);
      if (answer.error) {
        setError(answer.error);
        return;
      }
      setAsked(null);
      toast.show({ message: `${user.full_name}'s account was deleted.` });
    });
  }

  return (
    <>
      <div className="border-border-surface bg-panel rounded-card overflow-hidden border">
        <Table className="text-label">
          <TableHeader className="bg-well/50">
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-9 pl-4">Person</TableHead>
              <TableHead className={cn(WIDE, "h-9")}>Joined</TableHead>
              <TableHead className={cn(WIDE, "h-9")}>Last Sign-In</TableHead>
              <TableHead className={cn(WIDE, "h-9")}>Applied</TableHead>
              <TableHead className={cn(WIDE, "h-9")}>Resumes</TableHead>
              <TableHead className="h-9">Role</TableHead>
              <TableHead className="h-9 w-10 pr-4">
                <span className="sr-only">Details</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const shown = open === user.id;
              const details = `user-${user.id}`;
              return (
                <Fragment key={user.id}>
                  <TableRow
                    onClick={() => setOpen(shown ? null : user.id)}
                    className={cn("cursor-pointer", shown && "bg-well/50 border-b-0")}
                  >
                    <TableCell className="max-w-52 pl-4 sm:max-w-72">
                      <span className="flex items-center gap-2.5">
                        <Avatar name={user.full_name} className="text-meta size-7" />
                        <span className="min-w-0">
                          <span className="text-ink block truncate font-medium">
                            {user.full_name}
                          </span>
                          <span className="text-note text-ink-meta block truncate">
                            {user.email}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className={cn(WIDE, "text-ink-meta")}>
                      <LocalDate at={user.joined_at} />
                    </TableCell>
                    <TableCell className={cn(WIDE, "text-ink-meta")}>
                      <LastSignIn at={user.last_sign_in_at} />
                    </TableCell>
                    <TableCell className={cn(WIDE, "tabular-nums")}>{user.applied}</TableCell>
                    <TableCell className={cn(WIDE, "tabular-nums")}>{user.resumes}</TableCell>
                    <TableCell>
                      <Badge variant="status" tone={ROLE[user.role].tone}>
                        {ROLE[user.role].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <button
                        type="button"
                        aria-expanded={shown}
                        aria-controls={shown ? details : undefined}
                        aria-label={`Details for ${user.full_name}`}
                        className="hit-area text-ink-meta hover:text-ink focus-visible:ring-brand-ring relative flex size-6 items-center justify-center rounded-xs focus-visible:ring-2 focus-visible:outline-none"
                      >
                        <CaretDownIcon
                          aria-hidden
                          className={cn("size-4 transition-transform", shown && "rotate-180")}
                        />
                      </button>
                    </TableCell>
                  </TableRow>
                  {shown && (
                    <TableRow id={details} className="bg-well/50 hover:bg-well/50">
                      <TableCell
                        colSpan={7}
                        className="pt-0 pr-4 pb-3 pl-4 whitespace-normal md:pl-14"
                      >
                        <UserDetails
                          user={user}
                          me={me}
                          busy={busy}
                          onAdmin={(isAdmin) => change(user, isAdmin)}
                          onDelete={() => {
                            setError(null);
                            setAsked(user);
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {asked && (
        <DeleteDialog
          title={`Delete ${asked.full_name}'s Account?`}
          label="Delete Account"
          busy={busy}
          error={error}
          onKeep={() => setAsked(null)}
          onDelete={() => remove(asked)}
        >
          This deletes the profile, resumes and applications of{" "}
          <span className="text-ink font-medium break-all">{asked.email}</span> for good. It
          can&apos;t be undone.
        </DeleteDialog>
      )}
    </>
  );
}

function LastSignIn({ at }: { at: string | null }) {
  return at ? <LocalDate at={at} /> : "None";
}

function UserDetails({
  user,
  me,
  busy,
  onAdmin,
  onDelete,
}: {
  user: AdminUser;
  me: Me;
  busy: boolean;
  onAdmin: (isAdmin: boolean) => void;
  onDelete: () => void;
}) {
  const rights = rightsOver(user, me);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-note text-ink-meta">
        <span className="md:hidden">
          Joined <LocalDate at={user.joined_at} /> · Last sign-in{" "}
          <LastSignIn at={user.last_sign_in_at} /> · {user.applied} applied · {user.resumes} resumes
          ·{" "}
        </span>
        {user.onboarding_completed ? "Setup finished" : "Setup not finished"} · Signs in with{" "}
        {signInNames(user.signs_in_with)} · {user.saved} saved, {user.in_progress} in progress
      </p>
      {rights.note ? (
        <p className="text-note text-ink-meta ml-auto">{rights.note}</p>
      ) : (
        <div className="ml-auto flex gap-2">
          {rights.admin && (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => onAdmin(user.role !== "admin")}
            >
              {user.role === "admin" ? "Revoke Admin" : "Make Admin"}
            </Button>
          )}
          {rights.remove && (
            <Button variant="destructive" size="sm" disabled={busy} onClick={onDelete}>
              <TrashIcon />
              Delete Account
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
