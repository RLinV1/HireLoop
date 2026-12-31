const BUILT = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_BRANDFETCH_CLIENT_ID: process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  NEXT_PUBLIC_EXTENSION_INSTALL_URL: process.env.NEXT_PUBLIC_EXTENSION_INSTALL_URL,
};

export type PublicSetting = keyof typeof BUILT;

const BROWSER = [
  "NEXT_PUBLIC_BRANDFETCH_CLIENT_ID",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "NEXT_PUBLIC_EXTENSION_INSTALL_URL",
] as const satisfies readonly PublicSetting[];

const PLACEHOLDER = /^http:\/\/[a-z-]+\.invalid$/;

declare global {
  interface Window {
    hireloopSettings?: Partial<Record<PublicSetting, string>>;
  }
}

export function publicSetting(name: PublicSetting): string | undefined {
  if (typeof window !== "undefined") return window.hireloopSettings?.[name] || undefined;
  const value = process.env[name] || BUILT[name];
  if (!value) return undefined;
  const building = process.env.NEXT_PHASE === "phase-production-build";
  return PLACEHOLDER.test(value) && !building ? undefined : value;
}

export function publicSettingsScript(): string {
  const values = Object.fromEntries(BROWSER.map((name) => [name, publicSetting(name) ?? ""]));
  return `window.hireloopSettings=${JSON.stringify(values).replaceAll("<", "\\u003c")}`;
}
