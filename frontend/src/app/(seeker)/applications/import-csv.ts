export type ImportStage = "saved" | "applied" | "interviewing" | "offer" | "rejected";
export type Field = "company" | "title" | "url" | "stage" | "appliedOn";
export type Columns = Record<Field, number | null>;

export type ImportRow = {
  company: string;
  title: string;
  url: string;
  stage: ImportStage;
  appliedOn: string | null;
};

export type PreviewRow = ImportRow & { line: number; skip: string | null };

export const MOST_ROWS = 500;

const HEADERS: Record<Field, RegExp[]> = {
  company: [/^(company|employer|organi[sz]ation)( name)?$/, /company|employer/],
  title: [/^(job |role |position )?(title|role|position)$/, /title|role|position/],
  url: [/^(job |posting |application )?(url|link)$/, /\burl\b|\blink\b/],
  stage: [/^(stage|status|list|column)$/, /stage|status/],
  appliedOn: [/^(date applied|applied( (on|at|date))?|application date)$/, /applied/],
};

const FIELDS = Object.keys(HEADERS) as Field[];

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const mark = delimiterOf(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && !cell.trim()) {
      cell = "";
      quoted = true;
    } else if (char === mark) endCell();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      endRow();
    } else cell += char;
  }
  endRow();
  return rows;
}

function delimiterOf(source: string): string {
  const head = source
    .slice(0, 5000)
    .replace(/"[^"]*"/g, "")
    .split(/[\r\n]/, 1)[0];
  const count = (mark: string) => head.split(mark).length;
  return [",", ";", "\t"].reduce((best, mark) => (count(mark) > count(best) ? mark : best));
}

export function guessColumns(headers: string[]): Columns {
  const names = headers.map((h) => h.toLowerCase().replace(/[_-]+/g, " ").trim());
  const columns = {
    company: null,
    title: null,
    url: null,
    stage: null,
    appliedOn: null,
  } as Columns;
  const taken = new Set<number>();
  for (const rank of [0, 1]) {
    for (const field of FIELDS) {
      if (columns[field] !== null) continue;
      const at = names.findIndex((name, i) => !taken.has(i) && HEADERS[field][rank].test(name));
      if (at < 0) continue;
      columns[field] = at;
      taken.add(at);
    }
  }
  return columns;
}

export function readStage(text: string, applied: boolean): ImportStage {
  const said = text.toLowerCase();
  if (/reject|not selected|not accepted|declin|withdr/.test(said)) return "rejected";
  if (/offer|accepted|negotiat|hired/.test(said)) return "offer";
  if (/interview|screen|assessment|onsite|on-site/.test(said)) return "interviewing";
  if (/not applied|to apply|applying|wish|bookmark|saved|in progress/.test(said)) return "saved";
  if (/applied|submitted|ghost|no response|sent/.test(said)) return "applied";
  return applied ? "applied" : "saved";
}

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\D|$)/;

export function isDayFirst(values: string[]): boolean {
  return values.some((value) => Number(SLASHED.exec(value)?.[1]) > 12);
}

export function readDay(text: string, dayFirst: boolean): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) return dayOf(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slashed = SLASHED.exec(text);
  if (slashed) {
    const [a, b, y] = slashed.slice(1).map(Number);
    return dayOf(y < 100 ? 2000 + y : y, dayFirst ? b : a, dayFirst ? a : b);
  }
  if (!/[a-z]{3}/i.test(text) || !/\d{4}/.test(text)) return null;
  const read = new Date(text.replace(/(\d)(st|nd|rd|th)\b/gi, "$1"));
  return Number.isNaN(read.getTime())
    ? null
    : dayOf(read.getFullYear(), read.getMonth() + 1, read.getDate());
}

function dayOf(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real && year >= 2000 && year < 2100 ? date.toISOString().slice(0, 10) : null;
}

const jobKey = (company: string, title: string) =>
  `${company}\n${title}`.toLowerCase().replace(/[^\p{L}\p{N}\n+#]+/gu, " ");

function webLink(text: string): string | null {
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function previewRows(
  table: string[][],
  columns: Columns,
  tracked: { company: string; role: string }[],
  today: string,
): PreviewRow[] {
  const have = new Set(tracked.map((app) => jobKey(app.company, app.role)));
  const links = new Set<string>();
  const rows = table.slice(1);
  const read = (row: string[], field: Field) => {
    const at = columns[field];
    return at === null ? "" : (row[at] ?? "").replace(/^'(?=\s*[=+\-@＝＋－＠])/, "");
  };
  const dayFirst = isDayFirst(rows.map((row) => read(row, "appliedOn")));
  return rows.map((row, i) => {
    const company = read(row, "company").slice(0, 200);
    const title = read(row, "title").slice(0, 300);
    const url = webLink(read(row, "url"));
    const day = readDay(read(row, "appliedOn"), dayFirst);
    const appliedOn = day && day <= today ? day : null;
    const stage = readStage(read(row, "stage"), appliedOn !== null);
    let skip: string | null = null;
    if (!company || !title) skip = "No company or title";
    else if (!url || url.length > 2048) skip = "No web link";
    else if (have.has(jobKey(company, title))) skip = "Already on your Tracker";
    else if (links.has(url)) skip = "Twice in this file";
    if (url && !skip) links.add(url);
    return {
      line: i + 2,
      company,
      title,
      url: url ?? "",
      stage,
      appliedOn: stage === "saved" ? null : appliedOn,
      skip,
    };
  });
}
