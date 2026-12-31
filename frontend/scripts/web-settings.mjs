import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PLACEHOLDERS = {
  NEXT_PUBLIC_SITE_URL: "http://site-url.invalid",
  NEXT_PUBLIC_BRANDFETCH_CLIENT_ID: "http://brandfetch-client-id.invalid",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "http://turnstile-site-key.invalid",
  NEXT_PUBLIC_EXTENSION_INSTALL_URL: "http://extension-install-url.invalid",
};
const DEFAULTS = { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" };
const SAFE = /^[\w.:/?=%~#+,@-]*$/;

export function fillSettings(folder, env) {
  const pairs = Object.entries(PLACEHOLDERS).map(([name, placeholder]) => {
    let value = env[name] || DEFAULTS[name] || "";
    if (name === "NEXT_PUBLIC_SITE_URL") value = value.replace(/\/+$/, "");
    if (!SAFE.test(value)) throw new Error(`${name} holds a character a web address cannot have`);
    return [placeholder, value];
  });
  let changed = 0;
  for (const name of readdirSync(folder, { recursive: true })) {
    if (!/\.(html|rsc|meta)$/.test(name)) continue;
    const file = path.join(folder, name);
    const before = readFileSync(file, "utf8");
    const after = pairs.reduce((text, [from, to]) => text.replaceAll(from, to), before);
    if (after === before) continue;
    writeFileSync(file, after);
    changed++;
  }
  return changed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(
    `Settings written into ${fillSettings(".next/server/app", process.env)} built pages.`,
  );
