import type { ExtensionState } from "./autofill-extension";

export function askIfApplied(extension: ExtensionState): boolean {
  return !(extension.installed && extension.signedIn);
}
