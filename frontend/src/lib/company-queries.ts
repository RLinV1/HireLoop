import "server-only";

import { connection } from "next/server";

import { viewerToken } from "@/app/(seeker)/jobs/listings";
import { apiGet } from "@/lib/api";
import type { CompaniesQuery, Company, CompanyPage } from "@/lib/companies";
import type { Connections } from "@/lib/connections";

export const COMPANIES_PER_PAGE = 48;

export async function getCompanies({
  q,
  sort,
  page,
  followed,
}: CompaniesQuery): Promise<CompanyPage | null> {
  await connection();
  const params = new URLSearchParams({
    sort,
    page: String(page),
    page_size: String(COMPANIES_PER_PAGE),
  });
  if (q) params.set("q", q);
  if (followed) params.set("followed", "true");
  try {
    const token = followed ? await viewerToken() : null;
    const res = await apiGet(`/companies?${params}`, token ?? undefined);
    return res.ok ? ((await res.json()) as CompanyPage) : null;
  } catch {
    return null;
  }
}

/** "gone" for a company with no listed job; null when the API can't say. */
export async function getDirectoryCompany(key: string): Promise<Company | "gone" | null> {
  await connection();
  try {
    const res = await apiGet(`/companies/${key}`);
    if (res.status === 404) return "gone";
    return res.ok ? ((await res.json()) as Company) : null;
  } catch {
    return null;
  }
}

export async function getCompanyConnections(key: string): Promise<Connections | null> {
  try {
    const token = await viewerToken();
    const res = await apiGet(`/companies/${key}/connections`, token ?? undefined);
    return res.ok ? ((await res.json()) as Connections) : null;
  } catch {
    return null;
  }
}
