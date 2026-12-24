// What the app remembers that isn't secret: the API address last signed in
// to, a website address the user typed, the Date Posted choice, the
// window's size and whether it was maximized, and the Appearance pick. A JSON file in the app's data folder; anything in it that
// doesn't check out is dropped, never trusted.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseAppearance, type Appearance } from "../core/appearance.ts";
import { validDatePosted } from "../core/date-posted.ts";
import { cleanFilters, type DeckFilters } from "../core/deck-filters.ts";
import { parseServerAddress } from "../core/server-address.ts";
import { parseWebAddress } from "../core/web-address.ts";

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Settings {
  apiAddress: string | null;
  webAddress: string | null;
  datePosted: number | null;
  /** The Swipe deck's filters (core/deck-filters.ts), cleaned on every read. */
  filters: DeckFilters;
  /** The window's size when not maximized, and where it was. */
  bounds: Bounds | null;
  /** Whether the window was maximized when it closed. */
  maximized: boolean;
  /** Notifications when jobs need the applicant; on unless turned off. */
  notify: boolean;
  /** View > Appearance: System, Light or Dark. */
  appearance: Appearance;
}

const EMPTY: Settings = {
  apiAddress: null,
  webAddress: null,
  datePosted: null,
  filters: cleanFilters(null),
  bounds: null,
  maximized: false,
  notify: true,
  appearance: "system",
};

export class SettingsFile {
  private readonly file: string;
  private value: Settings;

  constructor(dir: string) {
    this.file = path.join(dir, "settings.json");
    this.value = read(this.file);
  }

  get(): Settings {
    return { ...this.value };
  }

  update(patch: Partial<Settings>) {
    this.value = clean({ ...this.value, ...patch });
    writeAtomic(this.file, JSON.stringify(this.value, null, 2));
  }
}

function read(file: string): Settings {
  try {
    return clean(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return { ...EMPTY };
  }
}

function clean(raw: unknown): Settings {
  const v = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const address = (s: unknown, parse: (x: string) => string) => {
    if (typeof s !== "string") return null;
    try {
      return parse(s);
    } catch {
      return null;
    }
  };
  const b = v.bounds as Record<string, unknown> | undefined;
  const bounds =
    b && ["x", "y", "width", "height"].every((k) => Number.isInteger(b[k]))
      ? { x: b.x as number, y: b.y as number, width: b.width as number, height: b.height as number }
      : null;
  return {
    apiAddress: address(v.apiAddress, parseServerAddress),
    webAddress: address(v.webAddress, parseWebAddress),
    datePosted: validDatePosted(v.datePosted),
    filters: cleanFilters(v.filters),
    bounds: bounds && bounds.width >= 400 && bounds.height >= 300 ? bounds : null,
    maximized: v.maximized === true,
    notify: v.notify !== false,
    appearance: parseAppearance(v.appearance),
  };
}

/** Writes beside the file, then renames over it, so a crash never leaves half a file. */
export function writeAtomic(file: string, data: string | Buffer) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, data, { mode: 0o600 });
  renameSync(tmp, file);
}
