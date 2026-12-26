import { signInNext } from "../../lib/sign-in-next.ts";

export type SignInTarget = "app" | "extension";

export const TARGET_NAMES: Record<SignInTarget, string> = {
  app: "HireLoop App",
  extension: "HireLoop Extension",
};

const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export function readTarget(app: unknown): SignInTarget {
  return app === "extension" ? "extension" : "app";
}

export function readChallenge(challenge: unknown): string | null {
  return typeof challenge === "string" && CHALLENGE.test(challenge) ? challenge : null;
}

export function loginPath(challenge: string, target: SignInTarget): string {
  const back = signInNext(`/app-sign-in?challenge=${challenge}&app=${target}`);
  return back ? `/login?next=${encodeURIComponent(back)}` : "/login";
}

export function targetOfNext(next: unknown): SignInTarget | null {
  if (typeof next !== "string" || !next.startsWith("/app-sign-in?")) return null;
  return readTarget(new URLSearchParams(next.slice(next.indexOf("?"))).get("app"));
}

export function appLink(code: string): string {
  return `hireloop://signed-in?code=${encodeURIComponent(code)}`;
}
