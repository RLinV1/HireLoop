// What the app remembers that isn't secret: the website's address, the
// window's size and whether it was maximized, Notify Me and the Appearance
// pick. A JSON file in the app's data folder; anything in it that doesn't
// check out is dropped, never trusted.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseAppearance, type Appearance } from "../core/appearance.ts";
import { parseLastPage } from "../core/last-page.ts";
import { parseServerAddress } from "../core/server-address.ts";

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Settings {
  webAddress: string | null;
  lastPage: string | null;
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
  webAddress: null,
  lastPage: null,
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
  let webAddress: string | null = null;
  try {
    if (typeof v.webAddress === "string") webAddress = parseServerAddress(v.webAddress);
  } catch {
    webAddress = null;
  }
  const b = v.bounds as Record<string, unknown> | undefined;
  const bounds =
    b && ["x", "y", "width", "height"].every((k) => Number.isInteger(b[k]))
      ? { x: b.x as number, y: b.y as number, width: b.width as number, height: b.height as number }
      : null;
  return {
    webAddress,
    lastPage: webAddress ? parseLastPage(v.lastPage) : null,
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
