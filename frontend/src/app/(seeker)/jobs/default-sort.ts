import { isFiltered, readFilters, sortHref } from "./filter-query.ts";
import type { FeedFilters, Sort } from "./filter-query.ts";

export const DEFAULT_SORT_COOKIE = "hireloop-jobs-sort";
const KEPT_FOR = 60 * 60 * 24 * 365;

export function readDefaultSort(value: string | undefined | null): Sort {
  return value === "newest" ? "newest" : "match";
}

export function savedDefaultSort(cookies: string): Sort {
  const pair = cookies.split("; ").find((c) => c.startsWith(`${DEFAULT_SORT_COOKIE}=`));
  return readDefaultSort(pair?.slice(DEFAULT_SORT_COOKIE.length + 1));
}

export function defaultSortCookie(sort: Sort): string {
  return `${DEFAULT_SORT_COOKIE}=${sort}; path=/; max-age=${KEPT_FOR}; samesite=lax`;
}

type Params = Record<string, string | string[] | undefined>;

export function freshAddress(
  params: Params,
  saved: FeedFilters | null,
  order: Sort,
): string | null {
  if (params.sort != null || params.view != null) return null;
  const fresh = Object.keys(params).length === 0;
  const filters = fresh ? saved : readFilters(params);
  if (order === "match" && !(fresh && filters && isFiltered(filters))) return null;
  return sortHref(order, filters ?? readFilters({}));
}
