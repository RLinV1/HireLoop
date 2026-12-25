/**
 * The company directory (`GET /companies`, /companies). Pure, so
 * `companies.test.ts` can run it under Node.
 */

export type Company = {
  key: string;
  name: string;
  logo_url: string | null;
  company_domain: string | null;
  open_jobs: number;
  newest_posted_at: string | null;
};

export type CompanyPage = {
  companies: Company[];
  total: number;
  page: number;
  page_size: number;
};

export type CompanySort = "jobs" | "name" | "newest";

export const COMPANY_SORTS: { value: CompanySort; label: string }[] = [
  { value: "jobs", label: "Most Openings" },
  { value: "name", label: "Name" },
  { value: "newest", label: "Newest" },
];

export type CompaniesQuery = { q: string; sort: CompanySort; page: number; followed: boolean };

export function readCompaniesQuery(
  params: Record<string, string | string[] | undefined>,
): CompaniesQuery {
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  const sort = COMPANY_SORTS.find((option) => option.value === first(params.sort))?.value;
  const page = first(params.page);
  return {
    q: first(params.q).trim().slice(0, 100),
    sort: sort ?? "jobs",
    page: /^[1-9]\d{0,3}$/.test(page) ? Number(page) : 1,
    followed: first(params.followed) === "1",
  };
}

export function companiesHref({ q, sort, page, followed }: CompaniesQuery): string {
  const params = new URLSearchParams();
  if (followed) params.set("followed", "1");
  if (q) params.set("q", q);
  if (sort !== "jobs") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/companies?${params}` : "/companies";
}

export function pageNumbers(page: number, pages: number): (number | null)[] {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const shown = [...new Set([1, ...Array.from({ length: 5 }, (_, i) => start + i), pages])].filter(
    (n) => n <= pages,
  );
  return shown.flatMap((n, i) => {
    const gap = n - (shown[i - 1] ?? 0);
    if (gap === 2) return [n - 1, n];
    return gap > 2 ? [null, n] : [n];
  });
}

export function companyKey(value: string | null | undefined): string | null {
  return value && /^[a-z0-9]{1,200}$/.test(value) ? value : null;
}

export function companyHref(key: string): string {
  return `/companies/${key}`;
}

/** A job list's query (`?a=b` or empty) narrowed to one company. */
export function companyQuery(query: string, value: string | null | undefined): string {
  const key = companyKey(value);
  if (!key) return query;
  return `${query ? `${query}&` : "?"}company=${key}`;
}

/** The company page a job list came from, and its query without the
 *  company: what the filter row beside a job narrows. */
export function companyList(query: string): { path: string; query: string } | null {
  const params = new URLSearchParams(query);
  const key = companyKey(params.get("company"));
  if (!key) return null;
  params.delete("company");
  return { path: companyHref(key), query: params.size ? `?${params}` : "" };
}

export function openJobs(count: number): string {
  return `${count.toLocaleString("en-US")} open ${count === 1 ? "job" : "jobs"}`;
}

export function websiteOf(domain: string | null): string | null {
  return domain && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? `https://${domain}/` : null;
}
