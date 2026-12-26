type Row = { href: string; also?: string[]; exact?: boolean } | { action: unknown };

export function currentRow(rows: Row[], pathname: string): number {
  let current = -1;
  let longest = 0;
  rows.forEach((row, index) => {
    if ("action" in row) return;
    for (const path of [row.href, ...(row.also ?? [])]) {
      const owns = pathname === path || (!row.exact && pathname.startsWith(`${path}/`));
      if (owns && path.length > longest) {
        current = index;
        longest = path.length;
      }
    }
  });
  return current;
}
