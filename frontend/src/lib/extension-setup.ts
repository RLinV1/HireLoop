import type { ExtensionState } from "./autofill-extension";

export function extensionZip(releases: string, tag: string): string {
  return `${releases}/download/${tag}/hireloop-extension-${tag.replace(/^v/, "")}.zip`;
}

export function homeNote(state: ExtensionState): { message: string; setup: boolean } {
  if (!state.installed) {
    return {
      message:
        "HireLoop can't see the extension in this browser. Add it, then press Connect in its panel.",
      setup: true,
    };
  }
  if (!state.signedIn) {
    return {
      message: "The extension is added. Open its panel and press Connect to sign in.",
      setup: false,
    };
  }
  return {
    message: "The extension is connected. You're ready to autofill applications.",
    setup: false,
  };
}
