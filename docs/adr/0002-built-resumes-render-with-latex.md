# 0002. Built resumes render as LaTeX through Tectonic

Status: accepted. `../live_page.md` adds an HTML live page for editing. The
PDF stays the only output. Typst for editing in place would supersede this
ADR.

## Context

Users know Jake's Resume from Overleaf and want the same page. A renderer
that only comes close would drift from templates already tuned there.

## Decision

A built resume's PDF is compiled from the template's own LaTeX by Tectonic,
run by the API. Jake's Resume is copied byte for byte from its MIT-licensed
source. The rendered PDF is the only look: the preview shows it, and there is
no fallback renderer. Word files share one plain layout for every template.

## Consequences

- Typst was rejected: each template would be re-implemented and only close to
  the original. WeasyPrint needs system libraries (Pango) that a slim image
  lacks. react-pdf has ligature text-extraction bugs and moves rendering out
  of the API.
- The API image downloads a pinned Tectonic binary and warms its package
  cache. Without the cache, no resume PDF renders offline.
- All user text goes through one tested escape function, and Tectonic runs
  with `--untrusted --only-cached`.
- The PDFs are not tagged. The text test reads them in plain mode.
- The fonts cover accented Latin only. The user is warned before download
  when their text uses a character the font lacks.
