import "server-only";

import { headers } from "next/headers";

export async function browserAddressHeader(): Promise<Record<string, string>> {
  const address = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  return address ? { "x-workit-client-ip": address } : {};
}
