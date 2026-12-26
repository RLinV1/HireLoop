"""Resume text extraction: PDF and DOCX to plain text.

Pure business logic with no HTTP or database. Moved from routers/resumes.py
so the router stays the HTTP layer.
"""

import asyncio
import logging
import re
import statistics
import zipfile
from collections.abc import Iterator
from io import BytesIO

from app.services.header_links import HeaderLink, with_header_links
from app.services.pdf_columns import by_columns
from app.services.pdf_spaces import gapped_words, join_split_words, restore_spaces
from app.utils.resume_parser import count_sections, section_of

logger = logging.getLogger(__name__)

# Fragmented extraction sits at ~1 word per line; real resume text at 5+
MIN_MEDIAN_WORDS_PER_LINE = 3

PDF_MAGIC = b"%PDF"
DOCX_MAGIC = b"PK\x03\x04"
MAX_SIZE = 5 * 1024 * 1024
# A DOCX is a ZIP, so a 5 MB upload can unpack to gigabytes (a zip bomb,
# docs/security-audit.md, finding 6). Real resumes unpack to a few MB, photos
# included. zipfile never inflates an entry past its declared size (it fails
# the CRC instead), so checking the declared sizes bounds the memory used.
MAX_UNPACKED = 100 * 1024 * 1024
MAX_ENTRIES = 2000
MAX_LINE = 2000
MAX_TEXT = 100_000


def extract_pdf_text(data: bytes) -> str | None:
    """Extract text from PDF, picking between pypdf's two extraction modes.

    Layout mode rebuilds lines from glyph positions, so PDFs that place each
    word as its own text object (e.g. Google Docs exports) don't come out one
    word per line. But it reads straight across the page, so a two-column
    resume gets both columns merged into each line and its section headers
    buried mid-line. Plain mode follows content-stream order, which for those
    is column by column. Take plain when it exposes more section headers and
    isn't fragmented — one word per line puts body words like "experience"
    on lines of their own, where they count as headers.
    """
    from pypdf import PdfReader, PdfWriter
    try:
        pages = PdfReader(BytesIO(data)).pages
        links = _pdf_links(pages[0]) if len(pages) else []
        if any(_hidden_text(p) for p in pages):
            # pypdf changes a page's content only on a writer's copy
            pages = PdfWriter(clone_from=BytesIO(data)).pages
            for page in pages:
                _drop_hidden_text(page)
        # the same gaps fix both modes' text (KAN-303, pdf_spaces.py)
        gaps = [gapped_words(p) for p in pages]
        layout = _join_pages(pages, "layout", gaps)
        plain = _join_pages(pages, "plain", gaps)
        # layout mode puts spaces inside kerned words, which plain reads whole
        layout = join_split_words(layout, plain)
        # and the reverse: plain mode splits a word at a kerning pair ("T utor",
        # "F alls") that layout mode holds whole (made-up set, 2026-12-10)
        plain = join_split_words(plain, layout)
    except Exception:
        logger.warning("PDF text extraction failed", exc_info=True)
        return None
    # A sidebar of one-word lines (skills, contact details) pulls plain's
    # median down to 2 although plain is the only mode whose headings stand
    # on lines of their own: two more headings than layout win there too.
    # Real fragmented text sits at 1 word a line (persona set, 2026-12-10).
    median, gained = _median_words_per_line(plain), count_sections(plain) - count_sections(layout)
    use_plain = gained > 0 and (median >= MIN_MEDIAN_WORDS_PER_LINE or (median >= 2 and gained >= 2))
    return with_header_links(repair_codes(plain if use_plain else layout), links) or None


# Contact links stand at the top of the page; a project's or an employer's lower down
_HEADER_SHARE = 0.3


def _pdf_links(page) -> list[HeaderLink]:
    """The web links in the top of `page`. A broken link never costs
    the resume its text."""
    links = []
    try:
        lowest = float(page.mediabox.top) - _HEADER_SHARE * float(page.mediabox.height)
        for ref in page.get("/Annots") or []:
            link = ref.get_object()
            action = link.get("/A")
            uri = action and action.get_object().get("/URI")
            if uri and "/Rect" in link and (line := float(link["/Rect"][1])) >= lowest:
                links.append(HeaderLink(str(uri), line))
    except Exception:
        logger.warning("PDF links could not be read", exc_info=True)
    return links


# --- Characters a Word PDF stores under the wrong code (2026-12-01) ----------
#
# Some Word PDFs map a font's glyph numbers to the wrong characters, so the
# text reads "SƵƌgeƌǇ ;Ϯ ŵŽŶƚhƐͿ" for "Surgery (2 months)" and "761-ϵϯϱϱ"
# for "761-9355" (Calibri, through Word's own PDF export). Each code here
# stood for one character on the real resumes (KAN-954's set: 56, 64, 66),
# and none belongs in a US resume's text, but a real Greek letter might:
# the table is used only on a page with three of its codes or more.
_GLYPH_CODES = {
    **{chr(0x03EC + n): str(n) for n in range(10)},  # Ϭ to ϵ: the digits
    "Ǉ": "y", "Ƶ": "u", "ǁ": "w", "ǀ": "v", "ǆ": "x", "ǌ": "z", "ƌ": "r",
    "Ž": "o", "Ŷ": "n", "Ɛ": "s", "ƚ": "t", "ŵ": "m", "Ɖ": "p",
    "\u0355": ",", "\u0358": ".", "\u035b": "’", "\u035e": "“", "\u035f": "”",
    "\u037e": "(", "Ϳ": ")", "\u0374": "–", "\u02b9": "–", "Λ": "@", "ͻ": "•",
}
_GLYPH_CODE_RE = re.compile("[" + "".join(_GLYPH_CODES) + "]")
# Another Word export (Seton Hall's samples: 51, 52, 55, 58-62, 67-69) shifts
# its punctuation: "Children¶s", "³Top 100´", "20xx ± Present",
# "Association²Division". A letter, a pilcrow and a letter is no English
# text, so it marks the fault; only then do the others change.
_SHIFTED_MARK = re.compile(r"(?<=[A-Za-z])¶(?=[A-Za-z])")
# C1 control characters, which some PDFs leave where a bullet was drawn
_C1_RE = re.compile("[\x80-\x9f]")
# Word's Wingdings bullet read as a letter: "x  Taught full-day..." (16 Seton
# Hall samples), a line at a time; three or more on a page mark the fault
_GLYPH_BULLET_RE = re.compile(r"(?m)^[xo](?=\s{2,}\S)")


def repair_codes(text: str) -> str:
    """`text` with the characters a Word PDF stored under the wrong codes put
    back, where the text shows the fault."""
    text = _C1_RE.sub("•", text)
    if len(_GLYPH_BULLET_RE.findall(text)) >= 3:
        text = _GLYPH_BULLET_RE.sub("•", text)
    if len(set(_GLYPH_CODE_RE.findall(text))) >= 3:
        text = _GLYPH_CODE_RE.sub(lambda m: _GLYPH_CODES[m.group()], text)
    if _SHIFTED_MARK.search(text):
        text = _SHIFTED_MARK.sub("’", text)
        text = re.sub(r"³([^´\n]{1,80})´", r"“\1”", text)
        text = text.replace(" ± ", " – ")
        text = re.sub(r"(?<=[A-Za-z])²(?=[A-Z])", "—", text)
    return text


# --- Text drawn invisible beside the visible text (2026-12-01) ---------------
#
# An accessibility tool ("Recite Me PDF Remediator", three of Xavier's
# samples) wrote the page's text a second time in render mode 3, invisible,
# in another order. Both modes read it, so a one-page resume came out at
# 15,000 to 19,000 characters with every line twice and garbled, near the
# model's 20,000-character cap. A scanned page's OCR text is invisible too,
# over the picture, and is all the text it has: invisible text goes only
# from a page that also shows this much text.
_HIDDEN_RE = re.compile(rb"\b3\s+Tr\b")
_VISIBLE_ENOUGH = 200
_SHOWS = {b"Tj", b"TJ", b"'", b'"'}


def _shown_chars(operands) -> int:
    """About how many characters one text-showing operator draws."""
    total = 0
    for operand in operands:
        items = operand if isinstance(operand, list) else [operand]
        total += sum(len(i) for i in items if isinstance(i, (bytes, str)))
    return total


def _hidden_text(page) -> bool:
    """Whether a page sets text to be drawn invisible anywhere."""
    contents = page.get_contents()
    return contents is not None and bool(_HIDDEN_RE.search(contents.get_data()))


def _drop_hidden_text(page) -> None:
    """Take the text a writer's page draws invisible out of its content, in
    memory, when the page also draws enough visible text. Text in a Form
    XObject is left as it is."""
    from pypdf.generic import ContentStream

    if not _hidden_text(page):
        return
    contents = page.get_contents()
    stream = ContentStream(contents, page.pdf)
    mode, saved, kept, visible = 0, [], [], 0
    for operands, op in stream.operations:
        if op == b"q":
            saved.append(mode)
        elif op == b"Q":
            mode = saved.pop() if saved else 0
        elif op == b"Tr" and operands:
            mode = int(operands[0])
        elif op in _SHOWS:
            if mode == 3:
                # ' and " also move to the next line: keep the move
                if op in (b"'", b'"'):
                    kept.append(([], b"T*"))
                continue
            visible += _shown_chars(operands)
        kept.append((operands, op))
    if visible >= _VISIBLE_ENOUGH:
        stream.operations = kept
        page.replace_contents(stream)


def _median_words_per_line(text: str) -> float:
    counts = [len(line.split()) for line in text.splitlines() if line.strip()]
    return statistics.median(counts) if counts else 0


def _join_pages(pages, mode: str, gaps: list) -> str:
    def page_text(page) -> str:
        text = page.extract_text(extraction_mode=mode) or ""
        # layout mode reads across a two-column page: read each column in turn
        return by_columns(text) if mode == "layout" else text

    return _tidy_lines("\n".join(restore_spaces(page_text(p), glued) for p, glued in zip(pages, gaps)))


def _tidy_lines(text: str) -> str:
    text = text.replace("\x00", "")  # Postgres text/jsonb rejects NUL bytes
    # PDF layout mode pads columns with runs of spaces, and Word separates
    # them with tabs. Turn each gap into two spaces rather than one, because
    # the parser uses that gap to tell a right-aligned location apart from
    # the title before it.
    lines = (re.sub(r"\s{2,}|\t", "  ", line[:MAX_TEXT]).strip() for line in text.splitlines())
    pieces = (piece for line in lines for piece in _short_lines(line))
    return "\n".join(pieces).strip()[:MAX_TEXT].rstrip()


def _short_lines(line: str) -> Iterator[str]:
    while len(line) > MAX_LINE:
        end = line.rfind(" ", 1, MAX_LINE + 1)
        end = end if end > 0 else MAX_LINE
        yield line[:end].rstrip()
        line = line[end:].lstrip()
    yield line


def unpacks_too_big(z: zipfile.ZipFile) -> bool:
    """Whether a ZIP would unpack past MAX_UNPACKED, or holds more entries
    than any Word file does."""
    infos = z.infolist()
    return len(infos) > MAX_ENTRIES or sum(i.file_size for i in infos) > MAX_UNPACKED


def extract_docx_text(data: bytes) -> str | None:
    from docx import Document
    try:
        with zipfile.ZipFile(BytesIO(data)) as z:
            if unpacks_too_big(z):
                logger.warning("DOCX text extraction skipped: unpacks past the limit")
                return None
    except zipfile.BadZipFile:
        return None
    try:
        doc = Document(BytesIO(data))
        lines = list(_docx_lines(doc))
        lines = [ln for ln in _docx_header_lines(doc) if ln.strip() and ln not in lines] + lines
        links = _docx_links(doc)
    except Exception:
        logger.warning("DOCX text extraction failed", exc_info=True)
        return None
    return with_header_links(_tidy_lines("\n".join(lines)), links) or None


def _docx_links(doc) -> list[HeaderLink]:
    """The web links in the page header and above the body's first heading."""
    from itertools import chain

    links = []
    paragraphs = chain(_docx_paragraphs(doc.sections[0].header) if doc.sections else (), _docx_paragraphs(doc))
    for at, paragraph in enumerate(paragraphs):
        if section_of(paragraph.text.strip()):
            break
        links += [HeaderLink(link.address, 10 * at) for link in paragraph.hyperlinks if link.address]
    return links


def _docx_paragraphs(container):
    from docx.table import Table
    for block in container.iter_inner_content():
        if not isinstance(block, Table):
            yield block
            continue
        for row in block.rows:
            for cell in {id(c._tc): c for c in row.cells}.values():
                yield from _docx_paragraphs(cell)


def _docx_header_lines(doc) -> list[str]:
    """The first page's header part. Many Word templates put the name, email
    and phone there, and python-docx's body holds none of it: an upload then
    filled no contact details (persona set, 2026-12-10). The first page's
    own header wins where the document has one."""
    if not doc.sections:
        return []
    section = doc.sections[0]
    header = section.first_page_header if section.different_first_page_header_footer else section.header
    if header.is_linked_to_previous and not section.different_first_page_header_footer:
        return []
    return list(_docx_lines(header))


def _docx_lines(container):
    """Paragraph and table text in document order. Resume templates often lay
    out headers with tables, which `Document.paragraphs` skips entirely."""
    from docx.table import Table
    for block in container.iter_inner_content():
        if not isinstance(block, Table):
            yield _docx_paragraph_text(block)
            continue
        for row in block.rows:
            # Merged cells appear once per grid column they span
            cells = list({id(c._tc): c for c in row.cells}.values())
            texts = [c.text.strip() for c in cells]
            if all("\n" not in t for t in texts):
                # Single-line cells read as one row: "Company | Dates"
                yield "  ".join(t for t in texts if t)
            else:
                for cell in cells:
                    yield from _docx_lines(cell)


def _docx_paragraph_text(paragraph) -> str:
    # Word stores list bullets as numbering properties, not characters, so
    # `text` has none — restore one so the parser can tell bullets apart from
    # entry headers. Numbering comes from the paragraph or its style.
    ppr = paragraph._p.pPr
    is_list = (ppr is not None and ppr.numPr is not None) or (
        paragraph.style is not None and paragraph.style.name.startswith("List"))
    return f"• {paragraph.text}" if is_list and paragraph.text.strip() else paragraph.text


def is_docx(data: bytes) -> bool:
    """DOCX is a ZIP containing [Content_Types].xml with a Word content type.
    Tightens the check around file type"""
    try:
        with zipfile.ZipFile(BytesIO(data)) as z:
            if "[Content_Types].xml" not in z.namelist() or unpacks_too_big(z):
                return False
            ct = z.read("[Content_Types].xml").decode("utf-8", errors="ignore")
            return "wordprocessingml" in ct
    except zipfile.BadZipFile:
        return False


class UploadRejected(Exception):
    """The upload failed size or type validation."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


async def read_upload(file) -> tuple[bytes, str, str]:
    """Size and type checks for an upload. Returns the bytes,
    extension and MIME type. Raises UploadRejected on failure."""
    # check size metadata
    if file.size is not None and file.size > MAX_SIZE:
        raise UploadRejected("File must be under 5 MB", 413)

    contents = await file.read(MAX_SIZE + 1)

    if len(contents) > MAX_SIZE:
        raise UploadRejected("File must be under 5 MB", 413)

    # validate magic bytes — content_type is client-supplied and untrustworthy
    if contents.startswith(PDF_MAGIC):
        return contents, ".pdf", "application/pdf"
    if contents.startswith(DOCX_MAGIC) and is_docx(contents):
        return contents, ".docx", (
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    raise UploadRejected("Only PDF and DOCX files are accepted")


async def extract(contents: bytes, ext: str) -> str | None:
    """Dispatch to the right extractor in a thread."""
    fn = extract_pdf_text if ext == ".pdf" else extract_docx_text
    return await asyncio.to_thread(fn, contents)
