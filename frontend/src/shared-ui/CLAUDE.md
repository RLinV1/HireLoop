# CLAUDE.md — shared UI

Loaded on top of `frontend/CLAUDE.md` when you work in this folder.

## What this folder is

The shared layer of HireLoop's UI: design tokens, small helpers and the
primitives many screens draw. The website imports from here, usually through a
one-line re-export at the part's old path (`@/lib/cn`, `@/components/ui/notice`
and the rest), so a move changed no import.

It holds:

- **CSS:** `tokens.css` (the design kit's `@theme static` block),
  `shadcn-roles.css` (shadcn's role names on the tokens) and `base.css` (the
  base layer, the hit area, the vendored checkbox, dialog and slider, no
  scroll bounce). `src/app/globals.css` imports them in that order after
  `tailwindcss`, `tw-animate-css` and `shadcn/tailwind.css`.
- **Helpers:** `cn.ts`, `match.ts`, `text-roles.ts`, `fill-page.ts`,
  `search-words.ts`.
- **Primitives:** `Button`, `Checkbox`, `Tooltip` and `Tip`, the dropdown
  menu, dialog, sheet, popover, tabs, segmented control, table cells, chips,
  filter controls, selection bar, `Notice`, `EmptyState`, `Card`, `MatchBadge`.
- **Icons:** `icons.tsx`, `custom-icons.tsx`, `sparkle-icon.tsx`.
- **The seeker shell:** the rail (`app-sidebar.tsx` on `sidebar.tsx`),
  `shell.tsx`, the notifications bell and menu, the account menu and the
  greeting.

## Rules

- **Nothing here imports Next** (`next/*`, `server-only`, `"use server"`,
  `@/lib/api`) or anything only the website has. What belongs to Next comes in
  as a prop. `Card` takes `linkAs`; the shell takes `pathname` and a
  `PendingMark`. The website's wrappers pass `next/link`'s `Link`.
- **A part with a Next link is split.** The part and its look live here. Its
  link version stays in the website, built from what this file exports
  (`ButtonLink`, `SegmentedLinks`, `TabLinks`, `ChipLink`). A part that reads
  the website's data stays there too.
- **Imports here are relative, with the file's extension** (`./cn.ts`), never
  `@/`. Node's test runner resolves no extension and no alias
  (`frontend/CLAUDE.md`, Commands).
- **Each moved part keeps a one-line re-export at its old path.** A part you
  move here leaves the same. `components/shadcn/table.tsx` is one: never
  `npx shadcn add table`.
- **shadcn's moved files are still vendored** (`sidebar.tsx`, `sheet.tsx`,
  `popover.tsx`, `separator.tsx`, `use-mobile.ts`). The lint's vendored rules
  cover them (`eslint.config.mjs`). Never `npx shadcn add` one: it would write
  shadcn's copy over the re-export.
- **Icons come from `@phosphor-icons/react/ssr`.** The main entry reads a
  React context a server component cannot.
- **A new package a file here imports** must already be a dependency of
  `frontend/`. Keep it pinned in `frontend/package.json`.
- **A keyframe added to `tokens.css` needs a name no other CSS file uses.** The
  build keeps only one of two same-named keyframes.

## tokens.css

Two values come from the app: `--font-inter` and `--font-geist-mono` (set by
`next/font`). A token only the landing pages use stays in `globals.css`.
`globals.css` imports `tokens.css` right after the three package imports
(`tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`), before any rule of
its own. Add a design
token here, and add it to `cn.ts`'s merge lists as well.

**A brand retone moves every tint with it.** The brand went violet to indigo
on 2026-12-12: each brand-hued colour kept its OKLCH lightness and chroma and
took the new hue, so the contrast notes stayed true within a few hundredths.
Re-measure any note that quotes a number. Check the stage and status hues
after a retone: the old `--color-advanced` blue sat 13 degrees from indigo
and its tint matched the brand tint, so it moved to sky. The landing pages,
the extension (`popup.css`, `panel.js`), the logo SVGs and the job alert
email (`backend/app/services/job_alerts.py`) hold their own copies of the
brand hex; rebuild the icons with `npm run favicon`.
