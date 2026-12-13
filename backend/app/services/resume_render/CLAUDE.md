# Resume rendering

How a built resume becomes a PDF: Jake's Resume LaTeX (jakegut/resume, MIT),
compiled by Tectonic inside the API (ADR 0002), plus one plain Word file.
Loaded on top of `../../../CLAUDE.md`. Read it before changing anything in this
folder or the page settings it prints.

## The interface

- **`render(view, identity, template, page)` is the one way to a PDF.** It
  takes a built resume view (`../resume_view.py`), the profile's
  `HeaderIdentity` (`built_resumes.load_header_identity`), a template id and
  the resume's `PageSettings`. It returns `Rendered(pdf, page_count,
  missing_characters, boxes, wrapped_line, ...)`. An unknown template id is a
  `ValueError`. Add fields to `Rendered`; never add a second render function.
- **`latex(...)` is the same document's source**, for the editor's Download
  LaTeX. It shares `_document()` with `render()`, so the two never print
  different text. It needs no Tectonic. It leaves out the position markers and
  the PDF title special, so the `.tex` is Jake's own and works on Overleaf.
- **A template is a function from the view and identity to a LaTeX body**
  (`jakes.py`), registered by a stable id in `_document()`. The id is stored on
  `built_resumes.template`. Never rename one.
- **`fields.py` is how a field reads as text** (dates, GPA, headings, skill
  groups). The PDF and the Word file both use it, so they never disagree.
  Change wording there, not in a layout. Every heading layout choice is read in
  `fields.page_heading`.
- **`word.py` is one plain Word layout**, Letter only, with no template id. It
  is not a copy of Jake's look and ignores page settings.
- **The editor's live page runs TeX once; files the user keeps run it twice.**
  The second pass only adds hyperref's PDF outline. `POST .../render` and
  `POST .../fit` pass `bookmarks=False`. `GET .../render`, downloads and sent
  resumes keep the default. A template that reads the `.aux` for its page
  (`\pageref`) needs the second pass back; a test catches it.
- **A source compiled before is answered from memory.** `render` keeps the
  newest `COMPILED_SIZE` compiles, keyed by the sha256 of the whole TeX source
  and `bookmarks`. A `Rendered` is frozen, so a kept one is shared. A field
  that changes the page must change the source, or an old compile is served.
  Tests that stand in for the compile call `forget_compiles`.

## Page settings

`PageSettings` is how a resume's page is set. Each value comes from a fixed
list or scale at the top of `__init__.py` and is stored on
`built_resumes.page_settings`: font family, font size and a size per kind of
text, line spacing, margins, alignment, section and entry spacing, accent,
bullet, header alignment, date format, Education order, Experience order,
project tools placement, hidden header fields and section order.

- **A value off the lists raises `ValueError`.** Nothing the user sends reaches
  the LaTeX unchecked, and the warm cache can hold every font a page can reach.
  The schema's `Literal` and `Field` limits repeat these lists, and a test holds
  them equal.
- **Settings never edit `jakes.tex`.** `jakes_document()` changes the class's
  size option and adds lines after the preamble and before `\begin{document}`.
  At the default page it writes Jake's template byte for byte. Margins and
  `\linespread` must sit before `\begin{document}`, or lists have already read
  the width.
- **Fonts are written straight to bundle files** (`_font_lines`), never through
  fontspec, so each compile stays offline and fast. The lines sit behind
  `\ifdefined\XeTeXversion` so the `.tex` still compiles on pdfLaTeX. Sizes are
  typed, so each has a scale in half points (`NAME_SIZES` and the rest).
- **Templates are looks over Jake's page** (`STYLES`, `page.style`, the
  builder's Template menu, 2026-12-11): `jakes`, `modern` (bold capital
  headings, no small-caps name), `classic` (centered headings) and `compact`
  (normal-size headings, `\LARGE` name, tighter bullets). Each is one column of
  plain text, so hiring systems read every field. A style only changes
  `_section_format`, the name in `jakes._header` and a few preamble lines in
  `_page_lines`; the body, markers and boxes are Jake's, so Fit to One Page and
  the editor work unchanged. `built_resumes.template` stays `jakes`. Never
  tighten a list's top or end space for a style: `\vspace{-7pt}` after a
  bullet list ran the last bullet into the next heading. A new style needs
  its own row in `STYLES`, the schema's `Literal`, `TEMPLATES` in the
  editor's `page-format.tsx`, and a page in `sample.warm_documents`.
- **Only two styles per heading choice** (role or company first; tools below or
  after the name). Each choice doubles the layouts the PDF, the Word file and
  Fit to One Page must print.
- **Section order** holds every fixed section once, then any custom section as
  its `custom_key` (`valid_order`). `printed_order` puts a custom section the
  order does not name first when its name reads as a summary, else last.
- **A resume can hide any header field but the name and "U.S. Citizen".**
  `shown_header(identity, page)` removes hidden ones, and both `_document()`
  and `word.render_docx` call it, so no caller can print a hidden field. The
  render still answers the whole identity, so the editor keeps hidden values.
  A sent resume hashes and keeps only the shown header.
- **The header's contact line** order is: U.S. Citizen, phone, email, location,
  LinkedIn, GitHub, portfolio, other. The email printed is the profile's
  `email_for_employers`, else the sign-in email. The Additional line
  (`HeaderIdentity.extra`) prints on its own line under it.

## Boxes and markers

- **Boxes place the editor's click targets.** One `Box(item_id, kind, page, x0,
  y0, x1, y1)` per bullet, skill and shown entry field, in PDF points from the
  page's top left. `item_id` is the bank id (the entry's for its fields). The
  header's boxes use `item_id` `HEADER` and the profile column as `kind`.
  `fields.heading_fields()` says which field each heading slot shows. Each box
  carries the words it prints (`Box.text`), noted by `jakes.body(...,
  printed=)` from the same string it escapes. A new template does the same.
- **Position markers never move the page.** `MARKS` goes at the start of the
  body, after `\begin{document}`; `mark(id, kind, latex)` wraps each line.
  `\pdfsavepos` writes points to `resume.pos` and `_boxes()` turns them into
  boxes. Learned the hard way: put `\leavevmode` first, or a marker records the
  margin; put `\/` before each end marker, or an italic field loses its
  correction; and **never place a marker between two characters**, which drops
  their kerning. `body(..., marks=False)` exists for the test that compares the
  content stream with and without markers. Every new template must pass it.
- **The markers also measure the page for Fit to One Page**
  (`../../../../docs/cut_to_one_page.md`): the text area (`Rendered.area`),
  each entry's page total and shrink (`Rendered.shrinks`), and where each skill
  line starts (`Rendered.points`). None adds a node.
- **`Rendered.lines_over`** counts distinct baselines past page 1 from the
  boxes. Section headings and entry spacing have no box, so it can run a few
  lines short. Fit to One Page does not use it.
- **Page count and missing characters come from Tectonic itself**: the page
  count from XeTeX's "Output written on ... (N pages" log line, the missing
  characters from "Missing character" warnings on stderr, by code point. No PDF
  library is needed on the render path.

## Rules for the LaTeX

- **Jake's preamble stays byte for byte.** `tests/test_resume_render.py` pins
  the SHA-256 of `jakes.tex`. Its only change from the published original
  skips the two pdfTeX-only `\pdfgentounicode` lines. Never edit it to fix a
  layout; write the body differently.
- **All user text goes through `escape()`.** It also turns newlines into
  spaces. The tests feed it `\input{/etc/passwd}`. A `\href` target is the one
  exception and goes through `escape_url()` (`~` and `^` become `\string~` and
  `\string^`). Both drop ASCII control characters (a form feed is `\par` in
  TeX, DEL an invalid character). A link is printed as a link only when
  `linkable()` passes it: http, https, mailto or no scheme. Any other
  scheme (`javascript:`, `file:`) prints as plain text. The PDF Title goes through `pdf_title()`, which writes UTF-16 hex
  in an xdvipdfmx `\special`. **`--untrusted` is not the guard**: it turns off
  shell escape, but Tectonic still reads any file the process can. Escaping is
  the guard.
- **TeX ligatures stay off typed text, except quotes.** `--` prints as typed, a
  backtick as a backtick, and a straight `"` becomes a curly quote by position.
- **Bold and italic are `**` and `*` in a resume's own wording.** No column,
  no migration. `resume_view.runs` reads them only from a choice's wording.
  `ViewBullet.text` is always plain, so Tailor, keywords and Word never see a
  star. An empty `marked` stays out of `content_hash`.
- **Every `\resumeItem` argument ends in `\ignorespaces`.** Jake's macro adds a
  space that, after a full last line, printed an empty line. A new template
  whose macros leave a space before a `\vspace` needs the same.
- **An empty `itemize` is a LaTeX error**, so a bullet list opens only around
  bullets.
- **Wrapping headings.** Jake's `l` column never breaks. `\wifit` measures each
  left side against the room the right side leaves; a heading that fits keeps
  Jake's table. Two traps: `\wiw` is a `\newdimen` (a `\newlength` glue
  assignment looks ahead for "plus"), and the `\wifit` line ends in `%`.
- **A two-row heading with nothing at the left of its second row prints as one
  row** (`fields.one_row`). `jakes._entry` writes the tabular itself.
- **A project's tools print on their own line** under the heading, in italic
  `\small`. A project with no tools still uses Jake's macro.
- **Custom sections print their own name.** A Lines section prints bullets as
  plain lines with no heading (`jakes._lines`). See
  `../../../../docs/custom_sections.md`.
- **Numbers and dates print once and whole.** A GPA under ten prints two
  decimals ("3.80/4.00"); one of ten or more prints none. A year-only date
  prints as the year. A phone prints as "+1 646-555-0142" when it is a U.S.
  number, else as typed. One month names itself once ("June 2024").
- **Group names that differ only in case or "&" print as one skill line**
  (`resume_view.grouped_skills`). Tailor's prompt, Fit to One Page and the
  editor's outline group the same way; change them together.
- **Read the PDF in plain mode** in tests (pdfminer `extract_text`). The PDF is
  untagged, and pdfminer reads the right-hand column as its own block, so check
  each field alone.

## Tectonic: build and runtime

- **Pinned.** `backend/scripts/fetch_tectonic.py` holds the version (0.17.0)
  and, in `BUILDS`, each system's release asset and SHA-256 (Linux x86_64 and
  ARM, macOS Intel and Apple Silicon, Windows x86_64). It refuses a download
  that does not match. Raising the version means new assets and digests from
  the release. The script stays stdlib only, and so do this package's
  `__init__`, `fields.py`, `jakes.py`, `sample.py` and `../resume_view.py`,
  because the script imports them before any dependency exists. Only `word.py`
  may use a dependency.
- **What it builds.** `backend/vendor/tectonic/` (gitignored): the binary, and a
  package cache (about 44 MB) warmed by compiling `sample.py` once online. A
  system with no pinned build falls back to a `tectonic` on PATH. Run
  `python3 scripts/fetch_tectonic.py` from `backend/` once per checkout;
  `--check` compiles offline from the cache. Run it again after pulling a new
  font family, size scale or template change, or that page answers 503 offline.
- **Warming covers only what `sample.py` draws.** A package fetches no font
  until a glyph is drawn. `sample.warm_documents()` compiles the sample and a
  font word in every size and shape of Jake's preamble, in each of
  `FONT_SIZES`, plus every half point of every size scale. A new size, shape or
  font must show up there, or an uncached font fails offline. Warming gets 10
  minutes (`WARM_TIMEOUT_SECONDS`); a render gets 60 s.
- **Tectonic runs `--untrusted --only-cached`**, so a render never reaches the
  network. `offline=False` exists only for the warm-up.
- **A compile never sees the API's environment.** `_env()` passes only `PATH`,
  `HOME`, the cache location and, on Windows, system folders. Never the
  database URL or any key.
- **Runtime.** `compile_pdf` uses `vendor/tectonic/tectonic`, else `tectonic`
  on PATH. A read-only cache is copied to `/tmp` once per process under a
  staging name and renamed when finished (`_copy_once`). No binary or cache
  raises `TectonicUnavailable`, and the endpoint answers 503. There is no
  fallback renderer.

### In the compose image

`selfhost/api.Dockerfile` runs `scripts/fetch_tectonic.py` after `uv sync` and
then `chown`s `vendor/` to the user the API runs as, so the binary keeps its
execute bit and the cache is written in place with no copy. Keep that `chown`.
The build arg `TECTONIC` (`TECTONIC_BUILD` in `selfhost/.env`, default `warm`)
set to `skip` builds without Tectonic, for a network that cannot reach
github.com or relay.fullyjustified.net. The API then runs, but every resume PDF
answers 503 ("This Resume Isn't Loading Right Now"). The build needs internet
once; the running container does not.

## Tests

**No Tectonic bundle (a cloud sandbox blocks relay.fullyjustified.net)?**
Install `texlive-xetex texlive-latex-extra lmodern` and put a stand-in at
`vendor/tectonic/tectonic` (gitignored) that runs `xelatex -output-directory
<outdir>` once (`--reruns 0`) or twice. Every render test then runs, except
the bundle fonts (Tinos, Arimo and the rest), which only the real cache has.
Put the real binary back before you build the image.

`tests/test_resume_render.py` checks text, page count, missing characters, the
unchanged content stream with and without markers, and boxes against where
pdfminer finds each line. The render route's tests in
`tests/test_built_resumes.py` skip their Tectonic tests when the cache is
missing, unless `CI` is set.

## Known limits

- Each PDF download renders again (sent resumes store the file and reuse it).
- No Cyrillic or CJK: the template's font covers accented Latin only.
- A new editor design (HTML live page, maybe Typst) is in
  `../../../../docs/live_page.md`.
