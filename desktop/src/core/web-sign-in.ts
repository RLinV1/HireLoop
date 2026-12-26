import { createHash, randomBytes } from "node:crypto";

export const LINK_SCHEME = "hireloop";
const LINK = /^hireloop:\/\/signed-in\/?\?code=([A-Za-z0-9_-]{43})$/;

export function isProviderSignIn(url: string): boolean {
  try {
    return new URL(url).pathname.endsWith("/auth/v1/authorize");
  } catch {
    return false;
  }
}

export function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export class WebSignIn {
  private pending: { address: string; verifier: string } | null = null;

  start(address: string): string {
    const verifier = randomBytes(32).toString("base64url");
    this.pending = { address, verifier };
    return `${address}/app-sign-in?challenge=${challengeOf(verifier)}&app=app`;
  }

  finish(args: string[], address: string | null): string | null {
    const code = args.map((arg) => LINK.exec(arg)?.[1]).find(Boolean);
    const pending = this.pending;
    if (!code || !pending || pending.address !== address) return null;
    this.pending = null;
    return `/app-session#code=${code}&verifier=${pending.verifier}&next=%2Fhome`;
  }

  forget() {
    this.pending = null;
  }
}
