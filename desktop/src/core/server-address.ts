// The HireLoop website address the user types, checked the way the extension
// and the Android app check it: https anywhere, plain http only for this
// computer and private networks (a home server at 192.168.x.x), never a
// user name, password, query or fragment.

export class InvalidAddress extends Error {}

/** The address with no trailing slash, or throws InvalidAddress with a sentence for the user. */
export function parseServerAddress(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new InvalidAddress("Enter your HireLoop address, such as http://localhost:3000.");
  const raw = trimmed.includes("://") ? trimmed : `${bareScheme(trimmed)}://${trimmed}`;
  // Checked on the text too: URL() quietly drops an empty "?" or "#".
  if (/[?#]/.test(raw) || /^[a-z]+:\/\/[^/]*@/i.test(raw)) {
    throw new InvalidAddress("Enter the address alone, with no user name, ? or #.");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new InvalidAddress("That isn't a web address.");
  }
  const scheme = url.protocol.replace(/:$/, "").toLowerCase();
  const host = url.hostname.toLowerCase();
  if (!host || (scheme !== "https" && scheme !== "http")) {
    throw new InvalidAddress("Enter your HireLoop address, such as http://localhost:3000.");
  }
  if (url.username || url.password) {
    throw new InvalidAddress("Enter the address alone, with no user name, ? or #.");
  }
  if (scheme === "http" && !isPrivateHost(host)) {
    throw new InvalidAddress("Use https:// for a server outside your home network.");
  }
  const path = url.pathname.replace(/\/+$/, "");
  return `${scheme}://${url.host.toLowerCase()}${path}`;
}

/**
 * The addresses to check for a HireLoop website, in order: the one typed, then
 * its origin when it has a path. A page's address pasted from the browser
 * (https://host/jobs) is then still found, while a site served under a path
 * (https://host/hireloop) keeps its path.
 */
export function addressCandidates(address: string): string[] {
  let origin: string;
  try {
    origin = new URL(address).origin;
  } catch {
    return [address];
  }
  return origin === address ? [address] : [address, origin];
}

function bareScheme(address: string): "http" | "https" {
  try {
    return isPrivateHost(new URL(`http://${address}`).hostname) ? "http" : "https";
  } catch {
    return "https";
  }
}

/** This computer or a private network: loopback, RFC 1918, link-local, .local, .lan and single-word names. */
export function isPrivateHost(input: string): boolean {
  const h = input.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".lan")) return true;
  if (/^(?!0x)[a-z0-9_-]*[a-z][a-z0-9_-]*$/.test(h)) return true;
  if (h.includes(":")) {
    return h === "::1" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd");
  }
  const parts = h.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p))) return false;
  const n = parts.map(Number);
  if (n.some((x) => x > 255)) return false;
  return (
    n[0] === 127 ||
    n[0] === 10 ||
    (n[0] === 172 && n[1] >= 16 && n[1] <= 31) ||
    (n[0] === 192 && n[1] === 168) ||
    (n[0] === 169 && n[1] === 254)
  );
}
