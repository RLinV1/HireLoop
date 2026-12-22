export type KnownPerson = {
  name: string;
  profile_url: string | null;
  position: string;
  connected_on: string | null;
};

export type MyConnections = {
  count: number;
  imported_at: string | null;
  people: KnownPerson[];
  total: number;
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

export function connectionsFileError(file: { name: string; size: number }): string | null {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return "Unzip LinkedIn's download and choose Connections.csv.";
  }
  return file.size > MAX_BYTES ? "The file must be 5 MB or less." : null;
}
