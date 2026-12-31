export const PAGE = 50;
export const MOST = 100;

export async function readPages<Row extends { id: string }>(
  read: (limit: number, before: string | null) => Promise<Row[]>,
  enough: (rows: Row[]) => boolean = () => false,
  limit = MOST,
): Promise<Row[]> {
  const rows: Row[] = [];
  let before: string | null = null;
  for (;;) {
    const page: Row[] = await read(limit, before);
    rows.push(...page);
    if (page.length < limit || enough(rows)) return rows;
    before = page[page.length - 1].id;
  }
}

export function shownOf(raw: string | string[] | null | undefined): number {
  const asked = typeof raw === "string" ? Number(raw) : NaN;
  return Number.isInteger(asked) && asked > PAGE ? Math.min(asked, 5000) : PAGE;
}
