"use server";

import { applicantCall, encodeId } from "@/lib/applicant-call";

export type HiddenCompany = { company_key: string; name: string };

export async function getHiddenCompanies(): Promise<HiddenCompany[] | null> {
  const { data } = await applicantCall<HiddenCompany[]>("/hidden-companies");
  return data;
}

export async function hideCompany(company: string) {
  const { data, error } = await applicantCall<HiddenCompany & { spellings: string[] }>(
    "/hidden-companies",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company }),
    },
  );
  return { data, error };
}

export async function showCompany(key: string) {
  const { error } = await applicantCall(`/hidden-companies/${encodeId(key)}`, {
    method: "DELETE",
  });
  return { error };
}
