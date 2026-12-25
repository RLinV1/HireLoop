export function statesYears(summary: string, years: number) {
  const stated = /^(\d+)(?:\s*[-–]\s*\d+)?\+? years? of experience$/.exec(summary);
  return stated !== null && Number(stated[1]) === years;
}
