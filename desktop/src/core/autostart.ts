// Open at Login on Linux: the freedesktop.org autostart entry
// (~/.config/autostart/hireloop.desktop), since Electron's login items are
// for macOS and Windows only. Plain TypeScript, tested in
// test/autostart.test.ts; the main process writes and removes the file.

/** The entry's file name, the same as the installed launcher's. */
export const AUTOSTART_FILE = "hireloop.desktop";

/**
 * One argument of an Exec line, quoted as the Desktop Entry spec asks: in
 * double quotes, with `"`, `` ` ``, `$` and `\` escaped, and `%` doubled
 * (a bare `%` starts a field code). Null for a path with a newline, which
 * no Exec line can hold.
 */
export function quoteExec(arg: string): string | null {
  if (/[\n\r]/.test(arg)) return null;
  // Escaped once for the quoting rule, then backslashes doubled again for
  // the string value the key holds (Desktop Entry spec, "The Exec key").
  const quoted = arg.replace(/["`$\\]/g, (c) => `\\${c}`).replace(/%/g, "%%");
  return `"${quoted.replace(/\\/g, "\\\\")}"`;
}

/** The autostart entry that starts `executable` with `args` at login; null if it can't be written safely. */
export function autostartEntry(executable: string, args: string[] = []): string | null {
  const words = [executable, ...args].map(quoteExec);
  if (words.includes(null)) return null;
  const exec = words.join(" ");
  return [
    "[Desktop Entry]",
    "Type=Application",
    "Name=HireLoop",
    "Comment=Start HireLoop when you log in",
    `Exec=${exec}`,
    "Icon=hireloop",
    "Terminal=false",
    "X-GNOME-Autostart-enabled=true",
    "",
  ].join("\n");
}

/** Whether a saved entry starts the app: present and not switched off in the desktop's own settings. */
export function autostartOn(text: string | null): boolean {
  if (text === null) return false;
  if (!/^\[Desktop Entry\]/m.test(text)) return false;
  if (/^Hidden=true$/m.test(text)) return false;
  return !/^X-GNOME-Autostart-enabled=false$/m.test(text);
}
