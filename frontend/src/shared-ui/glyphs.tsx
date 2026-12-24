import type { ReactNode } from "react";

import { cn } from "./cn.ts";

/**
 * HireLoop's own line icons, drawn for the Orbit revamp (2026-12-13,
 * openspec/changes/archive/*-brand-revamp). They draw the app's main places
 * (the seeker rail) and the marketing pages, where Phosphor's generic glyphs
 * read as a template; every small control glyph stays Phosphor.
 *
 * One family: a 24-unit grid, a 1.75 stroke with round caps and joins in
 * currentColor, and one small accent per glyph (a dot, a check, a fill) in
 * the brand, or in `--glyph-accent` where a caller sets it. The accent is
 * what makes them HireLoop's: the same dot as the Orbit mark's.
 *
 * Each takes only `className`, so it fits wherever a Phosphor icon is passed
 * as `ComponentType<{ className?: string }>` (the rail's rows).
 */

const ACCENT = "var(--glyph-accent, var(--color-brand))";

function glyph(name: string, art: ReactNode) {
  function Glyph({ className }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className={cn("size-6 shrink-0", className)}
      >
        {art}
      </svg>
    );
  }
  Glyph.displayName = `${name}Glyph`;
  return Glyph;
}

export const HomeGlyph = glyph(
  "Home",
  <>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />
    <circle cx={18.5} cy={5.5} r={1.8} fill={ACCENT} stroke="none" />
  </>,
);

export const JobsGlyph = glyph(
  "Jobs",
  <>
    <path d="M4.5 8h15a1.5 1.5 0 0 1 1.5 1.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
    <circle cx={12} cy={13} r={2.1} fill={ACCENT} stroke="none" />
  </>,
);

export const CompaniesGlyph = glyph(
  "Companies",
  <>
    <path d="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M14 10h5a1 1 0 0 1 1 1v9M3 20h18M8 8h2M8 12h2M8 16h2" />
    <circle cx={17} cy={14} r={1.8} fill={ACCENT} stroke="none" />
  </>,
);

export const AutoApplyGlyph = glyph(
  "AutoApply",
  <>
    <path d="M5 4h11a3 3 0 0 1 3 3v2M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M7 9h6M7 13h3" />
    <path d="M14 17.5l2.2 2.2L21 15" stroke={ACCENT} />
  </>,
);

export const TrackerGlyph = glyph(
  "Tracker",
  <>
    <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16M15 4v16" />
    <path
      d="M16.6 8h2a.6.6 0 0 1 .6.6v2a.6.6 0 0 1-.6.6h-2a.6.6 0 0 1-.6-.6v-2a.6.6 0 0 1 .6-.6z"
      fill={ACCENT}
      stroke="none"
    />
  </>,
);

export const ExperiencesGlyph = glyph(
  "Experiences",
  <>
    <path d="M7 4h10a2 2 0 0 1 2 2v1H5V6a2 2 0 0 1 2-2zM4 9.5h16v8.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 13.5h5" />
    <circle cx={16.5} cy={13.5} r={1.7} fill={ACCENT} stroke="none" />
  </>,
);

export const DocumentsGlyph = glyph(
  "Documents",
  <>
    <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5zM14 3.5v5h5M8.5 12.5h7M8.5 16h4" />
    <circle cx={16} cy={16} r={1.6} fill={ACCENT} stroke="none" />
  </>,
);

export const PasswordsGlyph = glyph(
  "Passwords",
  <>
    <path d="M14.5 9.5a5 5 0 1 0-4.1 4.9L12 16h2v2h2v2h4v-3.6l-5.6-5.5" />
    <circle cx={8.5} cy={8.5} r={1.8} fill={ACCENT} stroke="none" />
  </>,
);

export const ProfileGlyph = glyph(
  "Profile",
  <>
    <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6.5 18.2c1.2-2.2 3.2-3.4 5.5-3.4s4.3 1.2 5.5 3.4M12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
  </>,
);

export const ScoutGlyph = glyph(
  "Scout",
  <>
    <path
      d="M12 2.8c.5 3.8 2.6 6 6.4 6.6.4.1.4.6 0 .7-3.8.6-5.9 2.8-6.4 6.6-.1.4-.6.4-.7 0-.5-3.8-2.6-6-6.4-6.6-.4-.1-.4-.6 0-.7 3.8-.6 5.9-2.8 6.4-6.6.1-.4.6-.4.7 0z"
      fill={ACCENT}
      stroke="none"
    />
    <path d="M18.5 16v4M16.5 18h4" />
  </>,
);

export const MatchGlyph = glyph(
  "Match",
  <>
    <path d="M12 21a9 9 0 1 1 9-9" />
    <path d="M21 12a9 9 0 0 1-9 9" stroke={ACCENT} />
    <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
  </>,
);

export const CalendarGlyph = glyph(
  "Calendar",
  <>
    <path d="M5 5.5h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4" />
    <circle cx={15.5} cy={15.5} r={1.8} fill={ACCENT} stroke="none" />
  </>,
);

export const SettingsGlyph = glyph(
  "Settings",
  <>
    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </>,
);

export const BellGlyph = glyph(
  "Bell",
  <>
    <path d="M18 9a6 6 0 1 0-12 0c0 6.5-2.5 8-2.5 8h17S18 15.5 18 9zM10 20.5a2.2 2.2 0 0 0 4 0" />
    <circle cx={18.5} cy={4.5} r={2} fill={ACCENT} stroke="none" />
  </>,
);

export const PinGlyph = glyph(
  "Pin",
  <>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx={12} cy={9.5} r={2.2} fill={ACCENT} stroke="none" />
  </>,
);

export const ArrowGlyph = glyph(
  "Arrow",
  <>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </>,
);

export const CheckGlyph = glyph(
  "Check",
  <>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </>,
);

export const BoltGlyph = glyph(
  "Bolt",
  <>
    <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />
  </>,
);

export const SparkleGlyph = glyph(
  "Sparkle",
  <>
    <path
      d="M12 2.8c.5 3.8 2.6 6 6.4 6.6.4.1.4.6 0 .7-3.8.6-5.9 2.8-6.4 6.6-.1.4-.6.4-.7 0-.5-3.8-2.6-6-6.4-6.6-.4-.1-.4-.6 0-.7 3.8-.6 5.9-2.8 6.4-6.6.1-.4.6-.4.7 0z"
      fill={ACCENT}
      stroke="none"
    />
  </>,
);

export const ServerGlyph = glyph(
  "Server",
  <>
    <path d="M5 4h14a1 1 0 0 1 1 1v5H4V5a1 1 0 0 1 1-1zM4 14h16v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM7.5 7h.01M7.5 17h.01" />
    <circle cx={16} cy={7} r={1.6} fill={ACCENT} stroke="none" />
    <circle cx={16} cy={17} r={1.6} fill={ACCENT} stroke="none" />
  </>,
);

export const LockGlyph = glyph(
  "Lock",
  <>
    <path d="M6 10.5h12a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8.5a1 1 0 0 1 1-1zM8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx={12} cy={15.5} r={1.8} fill={ACCENT} stroke="none" />
  </>,
);
