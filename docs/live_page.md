# The editor's live page

How the resume editor shows an edit while the user types. Read this before
changing how the editor reacts to an edit, or before choosing a new renderer.
ADR 0002 explains why the PDF comes from LaTeX.

## The problem

Each save in the editor costs one full LaTeX compile (`resume_render`). TeX
lays out the whole document in one pass, so one changed bullet can move every
line below it and the page break. No LaTeX setup compiles one line alone.
Overleaf compiles the whole document on each change too.

The round trip is the save, the network, the database read, Tectonic (about 0.3
to 0.5 s warm on a laptop, more on a cold or small container) and the pdf.js
draw. A compile is nearly all CPU, so a small container makes every edit that
renders wait for it. The editor measures the round trip as the "resume edit
round trip" performance measure, readable in the browser's developer tools.

The typed line shows at once, because the field over it is HTML set in Latin
Modern. The rest of the page (the lines below, the page break, the page count)
waits for the compile.

## What is built: the typed line over the PDF

- **The PDF stays the only output.** Download, sent resumes, Fit to One Page,
  the page count and the missing-character warning all read the compiled PDF.
  The editor's HTML is only what the user watches while typing.
- **One view, one wording.** The HTML field draws what the API sends
  (`build_view`, `resume_view.py`, with each box's printed text in `Box.text`).
  It never builds its own order or wording. `model.ts` mirrors the order rule
  only to number siblings for a move.
- **Its measures are Jake's**, set by the page's settings: the field reads its
  size, wrapped line and right edge from the render's `page_settings` and
  `wrapped_line`, and copies `jakes.tex`'s margins, sizes and spacing, checked
  against the PDF's own boxes. Each new template would need its own HTML layout.
- **A line goes when the user leaves it**: a click away, Enter, Escape or
  another line, and only if its text changed. Rules for typed text (a GPA is a
  number, a label typed back is dropped) are the API's
  (`services/resume_lines.py`). The browser has none.
- **The page below the typed line moves as the user types.** The canvas clears
  the line and moves the rest of its page by the lines gained or lost, click
  targets too. The page break and page count still wait for the PDF. Leaving a
  line keeps its typed text on the page until the PDF that prints it paints.
- **Each edit is a render and a save, side by side.** `POST .../render`
  compiles from the editor's copy of the bank, choices, header, template and file
  name. It reads no database (its token is checked by signature alone).
  `PUT .../lines` or `PATCH .../choices` saves it. Neither waits for the other.
  Renders go one at a time, so each copy holds the edits before it.
- **A save is one write, no read**, with the ownership check in its `WHERE`. An
  item put back from the tray that never had a row still reads first.
- **A failed save puts the saved resume back.** The editor reads the bank and
  choices again and says the change was not saved. A 422 needs no reload, since
  the render refuses it too. A 404 reloads, since the editor's copy may hold an
  item deleted in another tab. A render that fails for any reason but a refusal
  is sent once more.
- **Moves and hides show at once.** Two neighbours' strips trade places. A
  hidden entry's or bullet's band closes up and the lines below rise (`gapsOn` in
  `editor.tsx`, `Gap` in `pdf-pages.tsx`). A hidden skill leaves its line (`skillCut`). A new
  bullet opens in place. Show and wording switches show nothing until the PDF
  lands. Motion takes 200 ms and is skipped with reduced motion.
- **Fit to One Page is an edit like the others.** The editor sends its copy and
  the measure of the PDF it shows to `POST .../fit/plan`, which compiles
  nothing and answers the cuts that fit by prediction. The editor renders and
  saves them as a hide, and asks for another cycle if the new PDF is still over
  a page, without painting the in-between PDF. The whole fit is one Undo step.
  See `cut_to_one_page.md`.
- **Compiles are skipped when a newer one is queued.** A page setting's compile
  is skipped when a newer one is next, since each is a full replacement. A
  choice change's compile is skipped when another choice change is next, and
  that render carries both (`unanswered`, `joined`). Every change still saves on
  its own. A refusal of changes carried together reloads the saved resume. A
  Fit's cycles never join, and typed lines are never skipped, because the next
  edit needs the typed text in the copy.
- **Undo and Redo** keep the state and PDF on both sides, so going back shows at
  once and only the save goes. The newest 7 steps keep their PDFs, and 25 steps
  are kept in the tab's memory (first guesses, tuned in `history.ts`). An older
  step renders like a new edit.
- **Another tab's edit reaches this one.** Each save is announced to other
  editor tabs, which read the resume again once shown and idle. A tab back after
  5 minutes asks when the resume last changed.
- **The dark flash after a render** was a canvas resized before pdf.js drew. It
  is fixed by drawing on a hidden canvas first (`PageCanvas` in `pdf-pages.tsx`).

## Not built

- **The whole page as HTML** in Jake's measures, built from the boxes' text. It
  is worth it only if jumps between the HTML and the PDF prove common. A line
  that fit one line in HTML can wrap to two in the PDF and push everything down.
- A way to measure those jumps (the field's line count against the box's).
- A line split across a page break moves only its first page.
- A line the user is still on when the tab closes is not saved.

## Under consideration: Typst and editing in place

The jumps go away only when one engine draws both the screen and the PDF. Typst
can: its compiler runs in the browser through WebAssembly, compiles in
milliseconds, and the server uses the same compiler.

- **Stays:** the bank, the choices, `build_view`, the boxes and every feature
  that reads the view.
- **Changes:** the template layer. `jakes.py`, `jakes.tex` and the `\wimark`
  markers become a Typst template.
- **Gains:** the resume goes in as data with no escaping, so `escape()` and the
  risk it guards go away. Errors are clearer. PDFs are tagged.
- **Loses:** the exact Overleaf look, Download LaTeX, Overleaf's tested
  templates, and LaTeX's stability.

Choosing it reverses ADR 0002 and needs a new ADR. Prototype Jake's Resume in
Typst in the browser first.

## Options ruled out

- **Editing the PDF itself** (PyMuPDF and similar). A PDF holds characters at
  fixed points with no paragraphs. Nothing wraps a longer line, pushes lines
  down, breaks the page, or draws a letter the font subset lacks.
- **react-pdf.** It has ligature text-extraction bugs ("fi" read back wrong),
  and a hiring system reads text out of the PDF.
- **HTML printed by a server browser.** Screen and PDF match, but print-CSS page
  breaks are hard to control and the Overleaf look is lost. The second choice if
  Typst falls short.
- **Storing PDFs for speed.** It helps a repeat view skip a compile. A new edit
  always needs a new PDF.
