"use server";

import { apiGet } from "@/lib/api";
import { apiFetch } from "@/lib/auth";
import type { AutofillAnswers } from "@/lib/autofill-answers";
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

export type AddressField = "address_line1" | "address_city" | "postal_code" | "county";

export type AddressSuggestion = {
  name: string;
  place: string;
  fill: Pick<AutofillAnswers, "address_city" | "postal_code" | "county">;
};

export async function suggestAddress(
  field: AddressField,
  address: Pick<AutofillAnswers, AddressField>,
): Promise<AddressSuggestion[]> {
  try {
    const token = await getAccessToken();
    if (!token) return [];
    const res = await apiFetch(
      "/places/address",
      { method: "POST", body: JSON.stringify({ field, ...address }) },
      token,
    );
    return res.ok ? ((await res.json()) as AddressSuggestion[]) : [];
  } catch {
    return [];
  }
}
