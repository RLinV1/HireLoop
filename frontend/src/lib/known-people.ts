export type KnownPerson = {
  name: string;
  profile_url: string | null;
  position: string;
  connected_on: string | null;
  kind?: "recruiter" | "hiring_team" | "peers" | "company";
  why?: string;
};

export type MyConnections = {
  count: number;
  imported_at: string | null;
};

const MAX_BYTES = 5 * 1024 * 1024;

export function profileHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" &&
      parsed.host === "www.linkedin.com" &&
      !parsed.username &&
      !parsed.password
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

export function connectionsFilesError(files: { name: string; size: number }[]): string | null {
  if (files.length !== 1) return "Drop one file at a time.";
  const name = files[0].name.toLowerCase();
  if (name.endsWith(".zip")) {
    return "That is LinkedIn's .zip. Unzip it and choose the Connections.csv inside.";
  }
  if (!name.endsWith(".csv")) return "Only Connections.csv, a .csv file, is accepted.";
  return files[0].size > MAX_BYTES ? "The file must be 5 MB or less." : null;
}

/** "1 connection", "2,048 connections". */
export function connectionCount(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "connection" : "connections"}`;
}
