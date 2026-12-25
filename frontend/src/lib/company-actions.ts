"use server";

import { revalidatePath } from "next/cache";

import { applicantCall } from "@/lib/applicant-call";
import { companyKey } from "@/lib/companies";

export async function getFollowedCompanies(): Promise<string[]> {
  const { data } = await applicantCall<{ keys: string[] }>("/followed-companies");
  return data?.keys ?? [];
}

export async function setFollowing(
  value: string,
  follow: boolean,
): Promise<{ error: string | null }> {
  const key = companyKey(value);
  if (!key) return { error: "That company has no open jobs listed." };
  const { error } = await applicantCall(`/followed-companies/${key}`, {
    method: follow ? "PUT" : "DELETE",
  });
  if (!error) revalidatePath("/companies", "layout");
  return { error };
}
