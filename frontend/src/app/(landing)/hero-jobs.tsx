import type { CSSProperties } from "react";

import { FaviconLogo } from "./favicon-logo";
import { Stage3D } from "./stage-3d";

const JOBS = [
  ["Software Engineer Intern", "Datadog", "datadoghq.com", 94, -0.38, 17, 40, 15],
  ["New Grad Engineer", "Ramp", "ramp.com", 86, -0.14, 47, 200, 20],
  ["Backend Engineer Intern", "Spotify", "spotify.com", 83, -0.98, 35, -420, 14],
  ["Data Analyst Intern", "Duolingo", "duolingo.com", 72, -0.66, 68, 0, 16],
  ["Product Engineer Intern", "Notion", "notion.so", 81, -0.3, 90, -300, 14],
  ["Platform Engineer Intern", "DoorDash", "doordash.com", 90, 0.42, 15, -260, 14],
  ["Security Engineer Intern", "Cloudflare", "cloudflare.com", 88, 0.2, 39, 170, 20],
  ["Data Engineer Intern", "Snowflake", "snowflake.com", 79, 0.94, 33, -460, 14],
  ["Frontend Engineer Intern", "Airtable", "airtable.com", 85, 0.6, 71, 40, 16],
  ["Mobile Engineer Intern", "Lyft", "lyft.com", 76, 0.22, 91, -240, 14],
] as const;

export function HeroJobs() {
  return (
    <Stage3D name="jobs" className="hero-jobs">
      {JOBS.map(([title, company, domain, score, across, down, depth, turn]) => (
        <div
          key={domain}
          className="hero-job"
          data-beside-headline={down < 20 || undefined}
          data-far={depth < -200 || undefined}
          style={
            {
              "--across": across,
              "--down": down,
              "--depth": depth,
              "--turn": across < 0 ? turn : -turn,
            } as CSSProperties
          }
        >
          <FaviconLogo domain={domain} />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate text-sm font-semibold">{company}</p>
            <p className="text-ink-meta truncate text-[13px]">{title}</p>
          </div>
          <span className="text-ink text-sm font-semibold tabular-nums">{score}%</span>
        </div>
      ))}
    </Stage3D>
  );
}
