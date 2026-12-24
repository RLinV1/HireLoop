"use server";

import { apiGet } from "@/lib/api";
import { getAccessToken } from "@/lib/session";

/** Cities for what is typed in a location box (GET /places). A failed read
 *  is no suggestions: the box still takes what the student types. */
export async function suggestPlaces(typed: string): Promise<{ name: string }[]> {
  const q = typed.trim();
  if (q.length < 2) return [];
  try {
    const token = await getAccessToken();
    if (!token) return [];
    const res = await apiGet(`/places?q=${encodeURIComponent(q.slice(0, 120))}`, token);
    return res.ok ? ((await res.json()) as string[]).map((name) => ({ name })) : [];
  } catch {
    return [];
  }
}
