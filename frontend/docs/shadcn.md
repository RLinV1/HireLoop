# shadcn/ui in HireLoop

How shadcn is wired into this app and how to pull a component into a screen.

## What shadcn is here

shadcn is not a library you import from. One command copies a component's
source into this repo, and from then on it is our file. There is no
`import ... from "shadcn"`; there is
`import { Dialog } from "@/components/shadcn/dialog"`. Re-running `add` for a
component overwrites our copy, so **diff the file after every `add`**.

Use shadcn for the hard, invisible parts of interactive widgets: focus
trapping, Escape to close, scroll lock, `aria-*`, roving tabindex. That means
Dialog, Select, Dropdown, Popover, Combobox, Tabs, Tooltip, Sheet and Command.
Do not use it for buttons, badges and cards we already have.

The engine underneath is Base UI (`@base-ui/react`), not Radix. Older
tutorials assume Radix. The current <https://ui.shadcn.com> docs are the
source of truth.

## How it is connected

- `components.json` is shadcn's config. `aliases.ui` is `@/components/shadcn`,
  `aliases.hooks` is `@/components/shadcn/hooks`, `aliases.utils` is
  `@/lib/cn`, and `iconLibrary` is `phosphor`.
- **Two folders, one rule.** `src/components/ui/` is ours: hand-written,
  edited freely, preferred. `src/components/shadcn/` is vendored: regenerated
  by `add`, read-only unless you mean to fork a file for good. An ESLint rule
  (`eslint.config.mjs`) keeps app code off the vendored `button`, `badge`,
  `card` and `select`.
- **`cn` comes from `@/lib/cn`,** never a plain `utils.ts`. Our `cn` teaches
  tailwind-merge the app's custom scales. Without it `text-title text-ink`
  reads as two colours and drops the font size. After every `add`, check
  `package.json`: `add switch` once read the `@/lib/cn` alias as an npm
  package named `cn` and installed it. Fix the import to `@/lib/cn`.
- **Vendored hooks** live under `src/components/shadcn/hooks/`, so one lint
  exemption covers exactly the code we do not own.
- **Colours are aliased.** `src/shared-ui/shadcn-roles.css` (imported by
  `src/app/globals.css`) maps shadcn's roles (`--primary`,
  `--muted-foreground`, `--border`, `--ring`, `--destructive`...) onto
  HireLoop's tokens, so a stock component renders in our palette with no
  editing. Do not restyle generated components by hand. Values are not listed
  here, because they go stale. Run the app and open `/design-kit/colour`.
  `--chart-1` to `--chart-5` are the badge tones in a fixed order.
- **Type sizes are bound too.** `text-xs` is `--text-note` (12px), `text-sm`
  is `--text-body` (14px), and `text-base` stays 16px so iOS does not zoom on
  inputs.
- **Icons are Phosphor.** A generated file imports `@phosphor-icons/react`:
  change it to `@phosphor-icons/react/ssr`, and drop `strokeWidth` (it does
  nothing; use `weight="bold"`). A snippet from the docs that imports
  `lucide-react` needs each icon mapped to its Phosphor `*Icon` name. Never
  install `lucide-react`.
- **Dark mode is the `.dark` class on `<html>`.** `@custom-variant dark` (in
  `src/shared-ui/base.css`) is bound to it, and `src/lib/theme.ts` sets it
  from the student's pick or the computer's setting. Prefer a token over a
  `dark:` utility: the dark palette (`src/app/theme-dark.css`) already
  changes every role. On a page marked `data-light-only` neither applies.

## There is one Button

`src/shared-ui/button.tsx` is the only Button; `src/components/ui/button.tsx`
re-exports it and adds `ButtonLink`. It uses shadcn's variant and size names
and paints HireLoop's design: `default` is the brand fill, `secondary` a
bordered neutral, `outline` a brand outline, `positive` green, `ghost` brand
text with no chrome, plus `decline`, `section`, `inverse`, `destructive` and
`link`. Sizes are `inline`, `section`, `xs`, `sm`, `default`, `lg` and the
`icon-*` set. `src/components/shadcn/button.tsx` is a
two-line re-export; if `add` overwrites it, restore the re-export. The Button
sits on Base UI's `ButtonPrimitive`, so `render={<Button />}` works for
triggers. `ButtonLink` and `buttonClasses` stay exported.

## Local forks

`add` undoes each of these. Diff after any `add`.

- **Sheet:** the overlay dims but does not blur. A right panel floats 12px
  from the window edge with `rounded-shell` corners and `shadow-lift`.
  `SheetTitle` is `text-subtitle`.
- **Dialog:** Close is our `IconButton`. `DialogTitle` is `text-subtitle`.
  `DialogContent` is a flex column no taller than the window less 16px a side.
  `DialogBody` (our export) is the middle that scrolls, so buttons stay in
  view. Rules in `globals.css` keyed on `data-slot` also change it: the
  overlay does not blur, and a `dialog-scroller` keeps its scrollbar's room.
- **Sidebar:** the phone sheet is named "Menu".
- **Popover:** `PopoverContent` passes `anchor` to its Positioner, so a popover
  can hang from another element.
- **Slider:** not forked, but `globals.css` restyles its thumb, track and
  focus ring by `data-slot`. Pass it an array `value`; a number draws two
  thumbs.
- **Select is wrapped.** `ui/select.tsx` re-exports the vendored Select and
  sets `alignItemWithTrigger` to false, so the popup opens below the trigger
  and `side` and `align` work. `Select.Value` shows the raw value, so a select
  whose values are not display text needs an `items` prop.

## Getting a component

```bash
npx shadcn@latest add select --dry-run   # which files would change
npx shadcn@latest add select --diff      # what would change
npx shadcn@latest add select             # writes src/components/shadcn/select.tsx
```

Also `view`, `docs` and `search` (`npx shadcn@latest search "date picker"`).
Then fix the icon import, check `package.json`, and diff the forks above.
Components moved into `src/shared-ui/` keep a short re-export at their old
path under `src/components/shadcn/`: checkbox, combobox, dialog,
dropdown-menu, input-group, input, popover, separator, sheet, sidebar,
skeleton, table, textarea and tooltip. Never `add` them: the write would
replace the re-export (see `src/shared-ui/CLAUDE.md`).
