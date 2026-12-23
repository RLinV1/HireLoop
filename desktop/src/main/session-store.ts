// Where the signed-in session lives between launches: encrypted with the
// operating system's own store (the macOS Keychain, Windows DPAPI) through
// Electron's safeStorage, in a file only this user can read. On Linux (not
// a shipped target; CI builds it only to keep it building) and wherever the
// system's store isn't available, the session is kept in memory only and
// lasts until the app quits: a Linux desktop with no keyring would get
// Electron's fixed fallback key, which protects nothing.

import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { safeStorage } from "electron";
import type { SessionStore } from "../core/api.ts";
import type { Session } from "../core/models.ts";
import { writeAtomic } from "./settings.ts";

/** The session plus what goes with it: the account it belongs to and the API it was made on. */
export interface Saved {
  session: Session;
  apiAddress: string;
  applicantId: string | null;
  email: string | null;
}

export class EncryptedSessionFile {
  private readonly file: string;
  private saved: Saved | null = null;
  /** Writes in the order they were asked for, so an older one never lands last. */
  private writing: Promise<void> = Promise.resolve();
  readonly kept: boolean;

  private constructor(file: string, kept: boolean) {
    this.file = file;
    this.kept = kept;
  }

  static async open(dir: string): Promise<EncryptedSessionFile> {
    const store = new EncryptedSessionFile(path.join(dir, "session.bin"), await canKeep());
    if (store.kept) store.saved = await store.read();
    else await rm(store.file, { force: true });
    return store;
  }

  get(): Saved | null {
    return this.saved;
  }

  set(saved: Saved | null) {
    this.saved = saved;
    if (!this.kept) return;
    this.writing = this.writing
      .then(async () => {
        if (!saved) await rm(this.file, { force: true });
        else writeAtomic(this.file, await safeStorage.encryptStringAsync(JSON.stringify(saved)));
      })
      .catch((e) => console.error("Couldn't keep the session", e instanceof Error ? e.name : "error"));
  }

  /** Waits for the last write, before the app quits. */
  flush(): Promise<void> {
    return this.writing;
  }

  /** The tokens alone, for the API client; the rest of `Saved` stays as it was. */
  tokens(apiAddress: string): SessionStore {
    return {
      load: () => (this.saved && this.saved.apiAddress === apiAddress ? this.saved.session : null),
      save: (session) => {
        if (!session) this.set(null);
        else if (this.saved && this.saved.apiAddress === apiAddress) this.set({ ...this.saved, session });
        else this.set({ session, apiAddress, applicantId: null, email: session.email ?? null });
      },
    };
  }

  private async read(): Promise<Saved | null> {
    try {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(await readFile(this.file));
      const raw = JSON.parse(result) as Saved;
      if (typeof raw?.session?.access_token !== "string" || typeof raw.apiAddress !== "string") return null;
      if (shouldReEncrypt) {
        this.saved = raw;
        this.set(raw);
      }
      return raw;
    } catch {
      return null;
    }
  }
}

async function canKeep(): Promise<boolean> {
  if (process.platform !== "darwin" && process.platform !== "win32") return false;
  return safeStorage.isAsyncEncryptionAvailable();
}
