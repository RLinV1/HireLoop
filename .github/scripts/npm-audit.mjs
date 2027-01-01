import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function judge(report, skipUntil, today) {
  if (!report.vulnerabilities) throw new Error(`npm audit gave no result: ${JSON.stringify(report)}`);
  const skips = skipUntil.split(/\s+/).filter(Boolean).map((entry) => {
    const [, id, last] = /^(GHSA-[\w-]+)=(\d{4}-\d{2}-\d{2})$/.exec(entry) ?? [];
    if (!id) throw new Error(`"${entry}" needs an id and a last day: GHSA-xxxx-xxxx-xxxx=2027-01-31`);
    return { entry, id, last };
  });
  const held = new Set(skips.filter(({ last }) => today <= last).map(({ id }) => id));
  const found = new Map();
  for (const [name, { via }] of Object.entries(report.vulnerabilities)) {
    for (const advisory of via) {
      if (!["high", "critical"].includes(advisory.severity)) continue;
      const id = advisory.url.split("/").pop();
      found.set(id, { id, name, severity: advisory.severity, title: advisory.title, url: advisory.url });
    }
  }
  const all = [...found.values()];
  return {
    failing: all.filter(({ id }) => !held.has(id)),
    skipped: all.filter(({ id }) => held.has(id)),
    ended: skips.filter(({ last }) => today > last).map(({ entry }) => entry),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const omit = process.argv.includes("--omit=dev") ? " --omit=dev" : "";
  const { stdout, stderr } = spawnSync(`npm audit --json${omit}`, {
    shell: true,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (!stdout) throw new Error(`npm audit printed nothing: ${stderr}`);
  const today = new Date().toISOString().slice(0, 10);
  const { failing, skipped, ended } = judge(JSON.parse(stdout), process.env.SKIP_UNTIL ?? "", today);
  for (const entry of ended) console.log(`::warning::The skip ${entry} ended, so the audit reports it again.`);
  for (const { id, name } of skipped) console.log(`Skipping ${id} in ${name} (SKIP_UNTIL in ci.yml).`);
  for (const { id, name, severity, title, url } of failing) console.log(`${severity}: ${name}: ${title} (${id}) ${url}`);
  console.log(`${failing.length} high or critical advisories.`);
  process.exitCode = failing.length ? 1 : 0;
}
