"""Read a two-column page one column at a time.

pypdf's layout mode reads straight across the page, so a resume with a sidebar
(or a narrow date column) comes out with each row's two halves on one line:
"Mercia Digital   Leeds, UK        SKILLS", and the headings, schools and jobs of
the two columns interleave. The page text is already laid out on a character
grid, so a gutter shows up in it as a run of columns that no line crosses.
`by_columns` finds that run and emits the left column's lines, then the right
column's, keeping each line's own spacing (the parser reads the wide gap inside
a line, "Title        Dates").

A page is split only when it shows two columns, never merely a right-aligned
date: each side must hold a section heading and the right column must start at
one edge. Anything else comes back unchanged.
"""
import re

from app.utils.resume_parser import MONTH, count_sections

# A column of the grid belongs to the gutter when at most this share of the
# page's lines hold text in it. The page's header (name, contact line) spans
# both columns and is the most that crosses.
CROSSING_SHARE = 0.25
MIN_GUTTER = 3  # characters wide
MIN_SPLIT_LINES = 4  # lines with text on both sides of the gutter
MIN_SIDE_LINES = 4  # lines each column holds
# Where the right column's text starts, from the gutter's edge. A bullet is
# indented a little more than a heading.
EDGE_SLACK = 10
EDGE_SHARE = 0.75


def by_columns(text: str) -> str:
    """The page's layout-mode `text` with its two columns read one after the
    other, or `text` unchanged when the page shows no two columns."""
    lines = [ln.rstrip() for ln in text.split("\n")]
    body = [ln for ln in lines if ln.strip()]
    if len(body) < 2 * MIN_SIDE_LINES:
        return text
    gutter = _gutter(body)
    if gutter is None:
        return text
    start, end = gutter
    out: list[str] = []
    left: list[str] = []
    right: list[str] = []

    def flush() -> None:
        out.extend(left + right)
        left.clear()
        right.clear()

    for ln in lines:
        if not ln.strip():
            if left or right:
                continue
            out.append(ln)
        elif ln[start:end].strip():  # crosses the gutter: a full-width line
            flush()
            out.append(ln)
        else:
            if ln[:start].strip():
                left.append(ln[:start].rstrip())
            if ln[end:].strip():
                right.append(ln[end:].rstrip())
    flush()
    result = _join_wrapped_names(_join_wrapped_dates(out))
    left_text = "\n".join(ln[:start].rstrip() for ln in body if not ln[start:end].strip())
    right_text = "\n".join(ln[end:] for ln in body if not ln[start:end].strip())
    if not count_sections(left_text) or not count_sections(right_text):
        return text
    return result


def _gutter(body: list[str]) -> tuple[int, int] | None:
    """The widest run of grid columns the page's lines (almost) never cross,
    as (start, end) with end exclusive, when it splits the page in two."""
    width = max(len(ln) for ln in body)
    crossing = [sum(1 for ln in body if c < len(ln) and ln[c] != " ") for c in range(width)]
    limit = CROSSING_SHARE * len(body)
    best: tuple[int, int] | None = None
    c = 0
    while c < width:
        if crossing[c] > limit:
            c += 1
            continue
        d = c
        while d < width and crossing[d] <= limit:
            d += 1
        # Within the run only the columns the fewest lines cross are the
        # gutter: a right-aligned date reaches into the rest of it.
        low = min(crossing[c:d])
        for e in range(c, d):
            if crossing[e] != low:
                continue
            f = e
            while f < d and crossing[f] == low:
                f += 1
            # a run at the page's edge is a margin, not a gutter
            if e > 0 and f < width and (best is None or f - e > best[1] - best[0]):
                best = (e, f)
        c = d
    if best is None or best[1] - best[0] < MIN_GUTTER:
        return None
    start, end = best
    # trim the run to the columns that are empty on every line it splits
    split = [ln for ln in body if not ln[start:end].strip()]
    both = [ln for ln in split if ln[:start].strip() and ln[end:].strip()]
    right = [ln for ln in split if ln[end:].strip()]
    left = [ln for ln in split if ln[:start].strip()]
    if len(both) < MIN_SPLIT_LINES or len(left) < MIN_SIDE_LINES or len(right) < MIN_SIDE_LINES:
        return None
    # Close the run up to the text nearest each side. The right column must
    # start at one edge, give or take a bullet's indent.
    starts = [len(ln) - len(ln[end:].lstrip()) for ln in right]
    end = min(starts)
    start = max(len(ln[:start].rstrip()) for ln in left)
    if end - start < MIN_GUTTER:
        return None
    if sum(1 for s in starts if s <= end + EDGE_SLACK) < EDGE_SHARE * len(starts):
        return None
    return start, end


# A date column too narrow for "Sep 2021 – Expected Jun 2027" wraps its end to
# the next line, in the same column: "...  Sep 2021 – Expected" over
# "and Computer Science  Jun 2027". Reading by column keeps the two apart, so
# the end goes back where the range began.
_RANGE_OPEN = re.compile(
    rf"(\S)([ ]{{2,}})({MONTH}[ ]\d{{4}}[ ]*[–\-—][ ]*(?:Expected|Anticipated|{MONTH}))$", re.IGNORECASE)
_RANGE_TAIL = re.compile(rf"(\S)([ ]{{2,}})((?:{MONTH}[ ])?\d{{4}})$", re.IGNORECASE)
DATE_COLUMN_SLACK = 4


def _join_wrapped_dates(lines: list[str]) -> str:
    lines = list(lines)
    for i in range(len(lines) - 1):
        top, below = _RANGE_OPEN.search(lines[i]), _RANGE_TAIL.search(lines[i + 1])
        if top and below and abs(top.start(3) - below.start(3)) <= DATE_COLUMN_SLACK:
            lines[i] = f"{lines[i]} {below.group(3)}"
            lines[i + 1] = lines[i + 1][:below.start(2)]
    return "\n".join(lines)


# A sidebar too narrow for "University of New South Wales" breaks the name and
# leaves its last word alone: "University of New South" over "Wales". Only a
# name that is plainly unfinished is joined: it opens "University of ..." or
# ends on a connector, and no school noun closes it, so "Harvard University"
# over "Cambridge" stays a school and its place.
_NAME_OPEN = re.compile(r"^(?:University|College|Institute|School|Academy|Universität|Université) (?:of|de|für)\b")
_NAME_CLOSED = re.compile(
    r"(?:University|College|Institute|School|Academy|Universität|Université|Universidad|Hochschule)$")
_NAME_CONNECTOR = re.compile(r"^\S*(?:Universität|Université|Hochschule|Institut)\S* (?:zu|de|der|für|of|the|la|du)$")
_LONE_WORD = re.compile(r"[A-Z][a-zà-ÿ]{2,}")


def _join_wrapped_names(text: str) -> str:
    lines = text.split("\n")
    for i in range(len(lines) - 1):
        top, below = lines[i].strip(), lines[i + 1].strip()
        if (
            len(lines[i]) - len(lines[i].lstrip()) == len(lines[i + 1]) - len(lines[i + 1].lstrip())
            and _LONE_WORD.fullmatch(below)
            and not re.search(r"[,\d|]|\s{2}", top)
            and below not in top
            and not _NAME_CLOSED.search(top)
            and (_NAME_OPEN.match(top) or _NAME_CONNECTOR.match(top))
        ):
            lines[i], lines[i + 1] = f"{top} {below}", ""
    return "\n".join(lines)
