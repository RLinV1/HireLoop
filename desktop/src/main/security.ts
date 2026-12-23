// App-wide guards, on every web page the app makes, whoever made it: no
// <webview> tags, no new windows, and the app's own window never leaves its
// own pages. The website view adds its own rules on top (website.ts).

import { app, shell, type WebContents } from "electron";
import { isWebAddress } from "../core/web-address.ts";

export const APP_SCHEME = "hireloop-app";
export const APP_ORIGIN = `${APP_SCHEME}://app`;

export function isAppPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === `${APP_SCHEME}:` && u.host === "app";
  } catch {
    return false;
  }
}

export function installGuards() {
  app.on("web-contents-created", (_e, wc: WebContents) => {
    wc.on("will-attach-webview", (event) => event.preventDefault());
    wc.setWindowOpenHandler(({ url }) => {
      if (isWebAddress(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
  });
}

/** The app's own window: it shows only the app's pages. */
export function lockToAppPages(wc: WebContents) {
  const stay = (e: { preventDefault(): void; url: string }) => {
    if (!isAppPage(e.url)) e.preventDefault();
  };
  wc.on("will-navigate", stay);
  wc.on("will-redirect", stay);
}
