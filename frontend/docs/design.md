# Design system

How the two shells look, how a page sizes itself, what each colour means, and how the shared components are used. Read it before you change a shell, a page layout, a colour token or a `ui/` component. Screen behaviour is in `screens.md`. Motion is in `motion.md`.

The tokens live in `src/shared-ui/tokens.css` and `src/app/globals.css`. The live specimens are at `/design-kit` (dev only). **A new pattern gets its design kit page in the same change.** Where the app breaks a rule below, fix the screen, not the rule.

## Principles

### Legibility

- **Each kind of text has one size.** Write the token, never a stock size (`text-sm`) or a px value. Each token carries its own line height and, where it has one, weight and tracking.

  | Token | Size | Use it for |
  | --- | --- | --- |
  | `text-caption` | 11px, 600, capitals | A rule label ("OR CONTINUE WITH"). Never a sentence. |
  | `text-meta` | 11px | A date, a count, a file size, a caption. |
  | `text-note` | 12px | One secondary line: an employer, a pill, a status badge, a hint or an error under a field. |
  | `text-label` | 13px, 450 | Field labels, buttons, links. |
  | `text-body` | 14px | Body copy, typed values, table cells, menu rows. |
  | `text-subtitle` | 16px, 600 | A block's name: a card heading, a job's title, an empty state's title. |
  | `text-title` | 20px, 600 | A dialog's title, a job card's title, a job description's section. |
  | `text-heading` | 26px, 700 | A page's name: the top bar title from md, a sub-page's h1. |

  `text-display`, `text-figure` and `text-hero` are for numbers and onboarding's question only, never a heading.
- **Reading text is 12px or larger, and body copy is 14px.** Any sentence, value, hint, error or status is `text-note` or larger. 11px holds a date, a count or a caption only.
- **A marketing heading takes its spacing from `TYPE`** (`(landing)/layout-parts.tsx`): never tighter than -0.02em, with 0.05em of word spacing. At -0.03em Jakarta's word gaps closed up and the home page looked cramped (Raymond, 2026-12-30).
- **Four weights, one job each:** 400 body, 450 labels, 600 block names, 700 page names. A section heading is never bold.
- **Contrast.** Reading text holds 4.5:1. Large text (24px, or 18.66px at 700), borders that mark a control and informative icons hold 3:1. Pick the ink by its measured ratio:

  | Token | On white | Allowed for |
  | --- | --- | --- |
  | `ink` #0e1320 | 18.5:1 | Any text: headings, values. |
  | `ink-muted` #3b3e46 | 10.7:1 | Any text: body copy, labels. |
  | `ink-meta` #465266 | 7.9:1 | Secondary lines, placeholders, icons that inform. |
  | `ink-faint` #8893a4 | 3.1:1 | No text. Marks on white only (a dash, a dot). |
  | `ink-subtle` #94969d | 2.95:1 | No text. A glyph that cannot be used now. |

  `brand` (6.39:1) and `brand-ink` (6.9:1 on `brand-tint`) may carry text. White goes on `positive-ink`, never on `positive` (2.80:1). Words and glyphs on the Scout amber are `ink`, never white.
- **Field edges, rings and chart marks hold 3:1.** A field's edge and any edge that alone marks a state use `border-control` (#929292). A field keeps its white fill and never sits on a `bg-well` fill. A card's outer edge is `border-surface` and a rule inside a card is `border` or `border-subtle`. Those are decoration and never mark a control.
- **A prose block stops at about 68 characters a line** (`max-w-[68ch]`). A single-column form stops at 48rem. Two call sites use `max-w-(--measure-prose)`, but `tokens.css` does not define `--measure-prose` or `--measure-form` yet, so those caps do nothing until it does. Put the `ch` cap on the element whose font size is the text's. Tables and lists of short rows have no measure.
- **Line height comes from the token.** A call site sets no `leading-*` on token text. A block of three or more lines may use `leading-5` on `text-note` or `leading-6` on `text-body`.

### Hierarchy

- **One h1 per view**, and heading levels go in order. On a section's page the h1 is the top bar title (`(seeker)/bar-title.tsx`). A job or resume drawn beside its list is an h2. A modal never changes the bar title: the dialog's title is its h2 and its cards' titles are h3. An h1 never truncates to nothing: a phone takes a shorter form with the full text as its title.
- **A section heading is `SectionHeading`** (`ui/section-heading.tsx`), at 600, with a grey glyph (`ink-meta`, never `brand`). Never copy its classes. `as` changes the level, never the size.
- **One primary action per view.** A page header, a card or a dialog has at most one `default` Button. The rest are `secondary` or text-only. `lg` is for the page's one main action.
- **Rank with size and weight before colour.** Make the important text larger or heavier, then step it down through `ink`, `ink-muted`, `ink-meta`. Brand indigo means "acts" or "is on", never "is important".

### Components

- **Reuse before drawing.** Before a screen draws a banner, a toolbar control, a group heading or a panel, find the one the app has. Move a one-page component to `components/` when a second page needs it. Check a change to a shared part on every page that uses it.
- **Pick a component by its role, never by its look.** Controls (field, radio, checkbox, pill, select) come from `ui/`. A shadcn piece with a HireLoop wrapper goes through the wrapper (`shadcn.md`).
- **Every control has all its states:** rest, hover, focus, active, disabled, loading, error.
- **A skeleton shows no real text.** One finished line among the bars reads as a bug.
- **An error shows where the user acted.** A picker's "no matches" line is `NoMatches`.
- **Every write asks first or offers Undo.** A one-click write acts at once and offers Undo in a toast. A write that Undo cannot reverse asks first, with `ConfirmButtons` or a dialog.
- **No inert or orphan UI.** A control that does nothing reads as broken. Show it disabled with a Coming Soon badge or remove it.
- **Every page table picks the same way:** `PickBox` in the first cell, Select All in the heading, `SelectionBar` over the filter row. Rows fill with `rowFill`, frozen cells with `frozenFill` (`components/fill-page.ts`). A frozen column's edge is a 1px `after:` line inside the sticky cell, never an outside `box-shadow`.
- **One name and one glyph per view** (`components/views.tsx`): List, Grid, Cards, Split, Board mean the same thing everywhere.
- **A tour points; it never blocks.** The coach mark dims all but the lit control and every control still works (`editor-walkthrough.md`).

### Tokens

- **No raw value where a token exists.** A hand-typed hex, px or shadow cannot move with the system. A kind of text that several screens draw gets a role (`shared-ui/text-roles.ts`).
- **Layout values are tokens too.** A page is `max-w-dashboard` with the shared gutter. `max-w-feed` is the Jobs page's column. `--container-auth` is the auth card.
- **Class strings use `cn()`.** A new token goes into its tailwind-merge config too, or merges do nothing.

### Layout and spacing

- **Space is on a 4px grid.** Cards in a group are 16px apart (`gap-4`). More space between groups than within them.
- **Near-white ground, white cards, soft edges, dark controls.** The page is `--color-app` (#fcfcfc). Cards and the bar are `panel` (white). A grey fill inside a white surface is `well` (#f5f5f5).
- **Every seeker page has one frame** and starts at a shared left edge. A page's header row has a fixed order: view switcher and search on the left, the primary action on the right.
- **Check each screen at 375, 768, 1024 and 1440px with no sideways scroll.** Narrow widths keep what the user needs: a fact the card can drop goes first, and on a card the part that can shrink is the least useful one.
- Seeker pages break on the width they get, not the window's: the shell renders them in `@container/main`. Use `@3xl/main:` and friends. A card that rearranges itself is its own `@container`.

### Accessibility

- **Focus is always visible.** Every control has an accessible name. A bare glyph button takes `place` and a tooltip only where the glyph could mean two things.
- **Targets are 24px or more, and 44px on touch.** Keyboard order follows reading order.
- **Colour is never the only signal.** A stage carries a glyph, a match carries a number and a ring.
- **Marketing pages have a skip link and a pause control** for anything that moves. (Inherited pages only.)
- Reduced motion is handled in one rule (`motion.md`).

### Dialogs

- **Never a dialog over a dialog.** A second layer reads as a page laid over a page. The one exception is Settings' "Save Your Changes?" (Raymond, 2026-12-31), a small card inside the modal that dims it.
- A dialog has 24px of padding, 20px on a phone (`--dialog-pad` in `shared-ui/dialog.tsx`), 20px between its parts and 12px between its buttons. At 16px and 8px a question read as cramped (Raymond, 2026-12-31). Its buttons are always buttons: a way out is `secondary`, never bare text beside two boxes.
- A dialog keeps a 16px margin at every width. Its header and its buttons stay in view: only the middle scrolls.
- No backdrop blurs. A dialog's and a panel's backdrop dims the page.
- A dialog of steps makes the next step its primary. Its buttons sit right with the primary last.

### Copy

- **Title Case for names, sentence case for sentences** (`../CLAUDE.md`, Conventions). Plain words: users scan.
- **One meaning per label.** Two fields in one flow never share a title.
- **Say only what stays true.** Never list by hand what a count or a computed value can say.
- Job terms: hiring system, company job board, job posting, the Jobs page.

## The two shells

The seeker shell is flat: a section panel (the rail) flush with the window's left edge at full height with the logo in its header, the top bar along the top beside it, and the page under the bar, ruled apart by `border-subtle` hairlines. The panel and bar are white and the page is `app`. The panel's header and the bar are both 64px with their bottom rule, so the two rules run as one line. **Keep it flat: no gaps, no rounded or shadowed shell panels.** Scout's panel docks at the right the same way, with a left rule. `app-sidebar.tsx` draws both shells, as `variant="rail"` or the default `docked`.

- **The seeker bar has no search. It holds the page's title** (`(seeker)/bar-title.tsx`). Job search lives on the Jobs page and `/search`. Pages add no heading or description of their own under the bar.
- **The company shell is docked:** a full-width bar with a light indigo corner cell over a full-bleed panel that pins and opens on hover. It follows the seeker's width, title and grey-ground decisions (`company/frame.ts`, `COMPANY_PAGE`). Its bar keeps an applicant search.
- **The Scout panel never changes the page's width.** It is a fixed rail. Below xl the resume editor's panel floats over the page instead.
- A container is a containing block, so a `fixed` layer inside a page is fixed to the page area. A layer that must cover the window renders in a portal to `<body>`.
- **Page width.** Every seeker page stops at `max-w-dashboard`. The Jobs page and a posting's page take `max-w-feed` (944px of content). A block of prose keeps a readable measure.

## Brand and icons

- The logo is `shared-ui/logo.tsx` (re-exported as `components/logo.tsx`): the Signature mark since 2026-12-26, a handwritten white h whose top is a small loop, on a `brand` tile, beside "hireloop" in Figtree Bold outlines. It replaced the Orbit ring and mint dot. The app icon is `public/hireloop-icon.svg`; `npm run favicon` rasterises it into `src/app/favicon.ico`, `../extension/icons/*.png`, the desktop app's icon and tray images, and the iOS app icon. Change the mark in `logo.tsx`, `hireloop-icon.svg`, `hireloop-logo.svg`, `desktop/src/renderer/icon.svg`, `extension/src/content/page-panel.js` and Android's `ic_launcher_foreground.xml` together, then rerun `npm run favicon`.
- **The app's own line icons** are in `shared-ui/glyphs.tsx` (2026-12-13): one family on a 24px grid with a 1.75 stroke in `currentColor` and one accent stroke in `--glyph-accent` (default `brand`). The rail's sections use them. The hero's loop draws its own four solid tiles (`(landing)/loop-icons.tsx`), because line icons were too faint on its colour band. Add a glyph there, in the same grid and stroke, before reaching for a Phosphor icon for a section or product.
- **Other icons are Phosphor's**, from `@phosphor-icons/react/ssr`. Never import the main entry and never add `lucide-react`. The weights the app draws are listed in `components/icon-weights.ts`. A new weight goes in that list first.
- **One mark for Scout and AI:** `SparkleIcon`. Custom glyphs live in `custom-icons.tsx`.
- **The icon colour rule:** a glyph beside a heading or label only informs, so it is `ink-meta`. It is `brand` only when it acts or is on. Experiences' group marks follow the same rule.

## Colour

Colour carries meaning, so each hue has one job.

- **Brand indigo** (`brand` #4b3df5, hover #3a2de0, active #2f23bf since the Orbit revamp, 2026-12-13; #4f46e5 until then, violet #6d3fd8 until 2026-12-12): primary fill, links, "is on", focus ring. Small brand text is `text-brand-ink` (#3a2de0). `brand-tint` (#efedff) fills chips, skill pills, avatars and a picked option. The rail uses `rail*` tints. **Mint** (`mint` #7ef0c4) is a "done for you" mark on ink or brand; never under a word.
- **Stages** have one colour and one icon each (`(seeker)/stage-colors.ts`): In Progress blue (a pencil glyph), Applied indigo, Interviewing amber, Offer green, Rejected red. Home, the Tracker, the Calendar and every status filter read the same map. A stage in a dropdown, an All Filters chip or a group heading leads with its glyph in the stage colour. **The glyph carries the colour and the label stays ink**: amber or green words at 13px fail 4.5:1. A dated event wears the stage of its kind (`KIND_STAGE`). A closed posting is ink, never red: red is Rejected and failed fills.
- **A kind is not a status, so it takes no colour.** A resume's type (Uploaded, Generated, Tailored) is a grey glyph and a word. Coloured, it would borrow a stage's hue and say something that did not happen.
- **A match score is red, orange, yellow or green** in four bands: Weak (under 40) red, Fair (40 to 64) orange, Good (65 to 79) yellow, Excellent (80 and up) green. The yellow is dark (`#b98600`) so it holds 3:1 on white. The `--color-match-*` tokens are read only through `matchColor()` in `lib/match.ts`. They paint strokes and bars, never text. Every band keeps its colour, Weak included. Where a filter or a heading names a band, its glyph is the badge's ring filled to the band's middle (`MATCH_BAND_GLYPH`). A new score display takes `matchColor()`, and a new stage display takes the stage map, never the other's.
- **One score display per context:** a posting's tile (ring over tier and reasons, headed "Why it fits"), the compact card's 48px ring, and a ring pill in a table row. A page shows a job's score once.
- **Positive** (`positive` #14c08a for strokes and fills, `positive-ink` #107a52 for text and filled-button fills): offers, done, ready. **Warning** (`warning` #8a5a00 for text, `warning-fill` #f2a516): still needed, caution. **Danger** (`danger` #c02a3d): rejected, destructive, errors. **Advanced** (`advanced` #0369a1, a sky blue kept clear of the indigo brand): advanced options.
- **Scout amber** marks the assistant. **`updates` pink** is for inherited marketing pages only and shares nothing with the match ramp.
- **Step chips** (onboarding intake) say what became of each section with a corner badge: a check on `--color-step-done` green, a dash on `ink-faint` for a skip, on a white chip with a `--color-step-outline` edge (dashed when skipped). Brand marks where the walk is and never stands for a state. Their colours are measured on the stage card's light indigo.

## Light and dark

The site has a dark theme (2026-12-23). The student picks System, Light or Dark under Appearance in the account menu (`components/theme-menu.tsx`), or presses the sun or moon right of the top bar's bell (`components/theme-button.tsx`, Raymond, 2026-12-31; below `sm` only the menu has it), kept in this browser's localStorage; System follows the computer. With no pick a browser draws Light (Raymond, 2026-12-26: onboarding turned dark on a dark computer right after a white sign-up page). Inside HireLoop's apps no pick means System, because their own screens and the desktop app's View > Appearance follow the device (`defaultTheme` in `lib/theme.ts` knows them by user agent). `lib/theme.ts` puts `.dark` on `<html>` before the first paint, and `src/app/theme-dark.css` gives every colour token a dark value with the same role, so a page drawn with the tokens needs nothing more.

- **Draw with tokens, never `bg-white`, `text-black` or a slate step.** A raw colour stays light in the dark theme. White stays only where white is the point: the resume paper and its PDF pages, a company's logo tile, the white label on a brand fill.
- **The Chrome extension follows the pick too** (2026-12-27). Its script on the website (`extension/src/web/bridge.js`) reads `THEME_KEY` and `extension/src/popup/theme.js` sets `.dark` on the panel. Rename the key in both places.
- **Every page follows the pick,** the marketing pages, sign-in, sign-up and onboarding included (Raymond, 2026-12-26; they stayed light until then). Those pages have no account menu, so `components/theme-button.tsx` in their top bar switches between Light and Dark. The landing page's few colours of its own (`--mk-*` and the slate steps) turn dark in `landing.css`; draw its surfaces with `bg-panel`, never `bg-white` (`lib/dark-labels.test.ts`).
- **Contrast holds in both.** In the dark palette a text role holds 4.5:1 on `--color-panel`, and a fill that carries white words (brand, danger, the Positive button's green) holds 4.5:1. A role used both as words and as a fill takes a lighter `--text-color-*` for its words (brand, positive, danger, advanced).
- **Light edges can be seen.** Until 2026-12-31 a rule was #e8e8e8 (1.2:1 on white), a card's edge #d9d9d9 (1.4:1) and Home's tiles had no edge at all, so Raymond could not tell the sections apart. Later that day 1.67:1 and 2.5:1 read as far too strong. A rule now holds 1.45 to 1.6:1 and a card's edge 1.8 to 2:1 on white (`theme-contrast.test.ts` holds both ends), `--shadow-tile` draws that edge too, and each job row on Home has it around its grey fill. Keep them under `border-control`: near-black edges were too strong (2026-11-09).
- **Dark surfaces step apart, and dark words stand well clear.** Until 2026-12-27 a card was 1.08:1 on the page and a row 1.08:1 on its card, so every page read as one flat sheet although its words passed 4.5:1 (Raymond could not see it well). Now page, card, row, hover and selected are each at least 1.15:1 from the one behind, a hairline holds 1.6:1 and a card's edge 2:1 on the card. On a card, `ink` holds 15:1, `ink-muted` 12:1, `ink-meta` 9:1 and coloured words 7:1. `lib/theme-contrast.test.ts` holds these floors. The apps, the extension and `landing.css` keep their own copies of this palette: change them together.
- **A canvas reads its colours from the tokens,** so it repaints when the class changes (Home's streak skyline watches `<html>`).
- **Home's activity grid fits its weeks to the card** (`weeksThatFit`), at least 12px each. A whole year in a narrow column made each day 5px wide.

## Type sizes and weights

See the table under Legibility. In code: `text-<token>` only. `Inter` is the sans face and Geist Mono the mono face. A page's name is the only 700 text. A card or section title is 600. Labels are 450.

## Components

- **One Button** (`shared-ui/button.tsx`, re-exported with a link form by `components/ui/button.tsx`) answers to shadcn's variant and size names and paints HireLoop's design. Variants: `default` (brand fill), `secondary` (white with edge; the landing pages' `SecondaryButton` draws the same, since a borderless grey fill was barely visible on white), `outline`, `positive`, `decline`, `ghost`, `section`, `inverse`, `destructive`, `link`. A filled positive button uses `positive-ink`. Presses scale (`motion.md`).
- **`ui/card.tsx`** is every white block. A whole-card link is `<Card href>`. A card is `rounded-card` with `border-surface` and `shadow-panel`. The rounder `rounded-shell` is Home's and the company Dashboard's hero tiles.
- **Fields:** `TextField`, `SearchField`, selects, comboboxes, `DateField`, `MonthField`, `GrowTextarea` (a text box that grows with its text; never a bare `field-sizing-content` textarea, because older Safari keeps one row). A field edge is `border-control`. `TextField` with `type="password"` draws its own show/hide eye.
- **Filters:** `FieldFacet` (a dropdown filter), `AllFiltersDialog`, `SortMenu`, `SegmentedControl` (a view switch), `Tabs`, `TabLinks` (route tabs). The filter row order is search, filters, Clear, All Filters, Sort.
- **Badges and chips:** `Badge` (status, count), `Chip` (a pick), `MatchBadge` (ring pill). A badge is `text-note`.
- **Menus and dialogs:** `DropdownMenu`, `Popover`, `Dialog`, `Sheet`, `Tooltip` (via `Tip`). Base UI under shadcn; the vendored files are read-only (`shadcn.md`).
- **Toasts** rise from below the window. Every write says how it went and offers Undo or Retry.
- **A form's footer:** a page form keeps its buttons left with the step's primary first. A dialog keeps them right with the primary last. A wizard footer is a third kind: a progress bar with Skip and Continue.
- **Empty states** use `ui/empty-state.tsx`: a title (`text-subtitle`), one line of body copy, one action. A filtered empty state offers Clear Filters.
- **Tables** use `shared-ui/table.tsx` and `table-group.tsx` for the quiet group heading row, with `table-settings.tsx` for Group By.
- **Avatars and logos:** `Avatar` for people, `CompanyLogo` for employers (Brandfetch if configured, then the logo uploaded to the job board, then the website's icon from the stack's `/company-logos/<domain>`, then initials; `src/lib/job-logo.ts`).

## Design kit

`/design-kit` (dev only, not linked from the app) shows tokens, buttons, forms, colour, type, shape, icons, motion, display parts and the shell. Add or update the page there when you add a token, a component or a pattern. The vendored page lists the shadcn files.
