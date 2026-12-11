# 2026-12-11: resume templates

## What changed

- **Four templates in the builder.** The Format panel has a Template menu:
  Jake's (as before), Modern (bold capital headings), Classic (centered
  headings) and Compact (smaller headings and name, tighter bullets, fits more
  on one page). Every template is one column of plain text, so hiring systems
  read each field.
- A template is a new page setting, `style` (`resume_render.STYLES`, the
  schema's `PageSettings.style`, `TEMPLATES` in `page-format.tsx`). It is stored
  in `built_resumes.page_settings` (JSON), so no migration. A resume saved
  before reads as Jake's. `built_resumes.template` stays `jakes`.
- The style changes only the section heading format, the name in the header
  and, for Compact, the bullet spacing. Markers, boxes, Fit to One Page, the
  `.tex` download and every other page setting work the same in each.
- `sample.warm_documents` compiles the sample in each template, so the image's
  warm cache holds what they print.
- Formatting's Reset keeps the template, as it keeps the section order.
- The landing page's template sketch comment no longer says the other looks
  are "to come".

## Tests

- `tests/test_resume_render.py`: each template compiles with its boxes read as
  lines, keeps its markers off the page, prints every field as text on one
  page, Compact fits more, Jake's page unchanged, and the API's `Literal`
  equals `STYLES`. `tests/test_resume_editor.py`: a template saves, renders and
  reaches the `.tex`; an unknown one is refused.
- Run in the sandbox with a local xelatex stand-in for Tectonic
  (`backend/app/services/resume_render/CLAUDE.md`, Tests): 3,519 passed. The 15
  that fail need Tectonic's bundle fonts (Tinos, Arimo and the rest) and fail
  the same way on `main` with the stand-in.

## Left

- Not yet compiled by the real Tectonic in the Compose image. Rebuild the
  `api` image (`docker compose ... up -d --build`) so the warm cache includes
  the templates.
- The Word download stays one plain layout for every template.
- No template preview thumbnails in the menu yet; the PDF updates on pick.
