// The deck's company logos, kept for the session: each domain is asked of
// the user's own server once (a miss is kept too, so a company with no
// logo isn't asked again), and the whole cache goes at sign-out. A logo
// reaches the window as a data: URL, which the window's CSP allows for
// images only. Plain TypeScript, tested in test/logos.test.ts.

import { LOGO_TYPES, type Logo } from "./api.ts";

export class LogoCache {
  private readonly max: number;
  private readonly load: (domain: string) => Promise<Logo | null>;
  private readonly kept = new Map<string, Promise<string | null>>();

  constructor(load: (domain: string) => Promise<Logo | null>, max = 200) {
    this.load = load;
    this.max = max;
  }

  /** The logo for `domain` as a data: URL, or null to show the company's letter. */
  get(domain: string): Promise<string | null> {
    const key = domain.toLowerCase();
    const hit = this.kept.get(key);
    if (hit) {
      // Most recently used last, so the oldest goes first when full.
      this.kept.delete(key);
      this.kept.set(key, hit);
      return hit;
    }
    const next: Promise<string | null> = this.load(key).then(
      (logo) => (logo ? dataUrl(logo) : null),
      () => {
        // A failed request isn't kept: the next card asks again.
        if (this.kept.get(key) === next) this.kept.delete(key);
        return null;
      },
    );
    this.kept.set(key, next);
    while (this.kept.size > this.max) this.kept.delete(this.kept.keys().next().value as string);
    return next;
  }

  clear() {
    this.kept.clear();
  }

  get size() {
    return this.kept.size;
  }
}

/** A data: URL for a logo of one of the server's own types; null for any other. */
export function dataUrl(logo: Logo): string | null {
  if (!LOGO_TYPES.has(logo.type)) return null;
  return `data:${logo.type};base64,${Buffer.from(logo.bytes).toString("base64")}`;
}
