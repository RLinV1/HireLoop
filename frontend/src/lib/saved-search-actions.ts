"use server";

import { applicantCall, encodeId } from "@/lib/applicant-call";

export type SavedSearch = { id: string; name: string; query: string };

export async function getSavedSearches() {
  const { data, error } = await applicantCall<SavedSearch[]>("/saved-searches");
  return { data, error };
}

export async function saveSearch(name: string, query: string) {
  const { data, error } = await applicantCall<SavedSearch>("/saved-searches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, query }),
  });
  return { data, error };
}

export async function deleteSearch(id: string) {
  const { error } = await applicantCall(`/saved-searches/${encodeId(id)}`, { method: "DELETE" });
  return { error };
}
