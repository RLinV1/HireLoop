const TWO_LINES = 24;

const ENDING = /^(.+?)\s*(\((?:[^()]|\([^()]*\))*\))$/;

export function splitTitle(role: string): [start: string, ending: string] | null {
  const title = role.trim();
  if (title.length <= TWO_LINES) return null;
  const parts = ENDING.exec(title);
  return parts && [parts[1], parts[2]];
}
