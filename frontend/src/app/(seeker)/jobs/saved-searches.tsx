"use client";

import { BookmarksSimpleIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useState, useTransition, type FormEvent } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import {
  deleteSearch,
  getSavedSearches,
  saveSearch,
  type SavedSearch,
} from "@/lib/saved-search-actions";

const OFFLINE = { data: null, error: "Could not reach the server." };

const byName = (a: SavedSearch, b: SavedSearch) => a.name.localeCompare(b.name);

export function SavedSearches({
  current,
  onPick,
}: {
  current: string;
  onPick: (query: string) => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [searches, setSearches] = useState<SavedSearch[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function openTo(next: boolean) {
    setOpen(next);
    if (!next) return;
    setError(null);
    start(async () => {
      const { data, error } = await getSavedSearches().catch(() => OFFLINE);
      if (data) setSearches(data);
      else setError(`Couldn't load your saved searches. ${error}`);
    });
  }

  async function keep(name: string, query: string) {
    const { data, error } = await saveSearch(name, query).catch(() => OFFLINE);
    if (data) {
      setSearches((now) => [...(now ?? []).filter((s) => s.id !== data.id), data].sort(byName));
    }
    return error;
  }

  function save(event: FormEvent) {
    event.preventDefault();
    start(async () => {
      const error = await keep(name.trim(), current);
      setError(error && `Couldn't save this search. ${error}`);
      if (!error) setName("");
    });
  }

  function remove(search: SavedSearch) {
    start(async () => {
      const { error } = await deleteSearch(search.id).catch(() => OFFLINE);
      if (error) return setError(`Couldn't delete ${search.name}. ${error}`);
      setSearches((now) => now?.filter((s) => s.id !== search.id) ?? null);
      toast.show({
        message: `${search.name} is deleted.`,
        action: {
          label: "Undo",
          onClick: async () => {
            const error = await keep(search.name, search.query);
            if (error) toast.show({ message: `Couldn't bring ${search.name} back. ${error}` });
          },
        },
      });
    });
  }

  const taken = searches?.some((s) => s.name === name.trim());

  return (
    <Popover open={open} onOpenChange={openTo}>
      <PopoverTrigger
        render={
          <IconButton label="Saved Searches" variant="soft" className="size-9 shrink-0">
            <BookmarksSimpleIcon aria-hidden className="size-4" />
          </IconButton>
        }
      />
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-4">
        <h2 className="text-subtitle text-ink">Saved Searches</h2>
        {searches && searches.length > 0 && (
          <ul className="-mx-2 flex max-h-64 flex-col overflow-y-auto">
            {searches.map((search) => (
              <li key={search.id} className="hover:bg-hover rounded-control flex items-center pr-2">
                <button
                  type="button"
                  aria-current={search.query === current || undefined}
                  onClick={() => {
                    setOpen(false);
                    onPick(search.query);
                  }}
                  className="text-body text-ink focus-visible:ring-brand-ring rounded-control aria-current:text-brand min-w-0 flex-1 truncate px-2 py-2 text-left focus-visible:ring-2 focus-visible:outline-none aria-current:font-medium"
                >
                  {search.name}
                </button>
                <IconButton
                  label={`Delete ${search.name}`}
                  tooltip="Delete"
                  variant="quiet"
                  disabled={pending}
                  onClick={() => remove(search)}
                >
                  <XIcon aria-hidden className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        {searches?.length === 0 && (
          <p className="text-body text-ink-meta">Save your filters to come back to them later.</p>
        )}
        {!searches && !error && (
          <p role="status" className="text-body text-ink-meta">
            Loading…
          </p>
        )}
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
        {current ? (
          <form onSubmit={save} className="flex flex-col gap-2">
            <TextField
              id="saved-search-name"
              label="Save These Filters As"
              placeholder="NYC SWE new grad"
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" size="sm" disabled={pending || !name.trim()}>
              {taken ? "Replace" : "Save"}
            </Button>
          </form>
        ) : (
          <p className="text-note text-ink-meta">Pick some filters to save them.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
