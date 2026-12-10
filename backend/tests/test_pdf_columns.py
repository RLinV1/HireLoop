"""A two-column page is read one column at a time (app/services/pdf_columns.py)."""

from io import BytesIO

from app.services.pdf_columns import by_columns
from app.services.text_extraction import extract_pdf_text


def _pdf(rows: list[tuple[int, str, int]]) -> bytes:
    """A one-page Helvetica PDF drawing each (x, text, y) row in order."""
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    page = writer.add_blank_page(612, 792)
    font = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)}),
    })
    stream = DecodedStreamObject()
    stream.set_data("\n".join(f"BT /F1 10 Tf {x} {y} Td ({t}) Tj ET" for x, t, y in rows).encode())
    page[NameObject("/Contents")] = writer._add_object(stream)
    out = BytesIO()
    writer.write(out)
    return out.getvalue()


MAIN = ["EXPERIENCE", "Data Engineer", "Spree Mobility GmbH", "Moved 40 batch jobs to Airflow",
        "Cut the warehouse bill by 22%", "Working Student", "Zalando SE", "Built a returns dashboard"]
SIDE = ["EDUCATION", "University of Leeds", "BSc Computer Science", "SKILLS", "Python", "SQL",
        "Airflow", "dbt"]


def _two_columns() -> bytes:
    # row by row, so the content stream interleaves the columns too
    rows = []
    for i, (left, right) in enumerate(zip(MAIN, SIDE)):
        rows += [(50, left, 700 - 16 * i), (400, right, 700 - 16 * i)]
    return _pdf(rows)


def test_a_two_column_page_reads_one_column_after_the_other():
    lines = (extract_pdf_text(_two_columns()) or "").split("\n")
    assert lines == [*MAIN, *SIDE]


def test_a_single_column_page_with_right_aligned_dates_is_untouched():
    rows = []
    for i, (left, right) in enumerate([("EXPERIENCE", ""), ("Data Engineer", "Jan 2020 - Present"),
                                        ("Spree Mobility GmbH", "Berlin"), ("Moved 40 batch jobs to Airflow", ""),
                                        ("EDUCATION", ""), ("University of Leeds", "2016 - 2019"),
                                        ("BSc Computer Science", ""), ("Cut the warehouse bill by 22%", "")]):
        rows += [(50, left, 700 - 16 * i)] + ([(400, right, 700 - 16 * i)] if right else [])
    text = extract_pdf_text(_pdf(rows)) or ""
    assert "Data Engineer  Jan 2020 - Present" in text
    assert "University of Leeds  2016 - 2019" in text


def test_two_blocks_with_no_headings_on_one_side_are_not_columns():
    # a date column, not a sidebar
    layout = "\n".join(f"Jan 202{i}           Built the thing number {i}" for i in range(8))
    assert by_columns(layout) == layout


def test_a_full_width_header_stays_above_the_columns():
    text = (extract_pdf_text(_pdf([(150, "Jane Doe  jane@example.com", 760), *[
        r for i, (a, b) in enumerate(zip(MAIN, SIDE)) for r in ((50, a, 700 - 16 * i), (400, b, 700 - 16 * i))]]))
        or "")
    assert text.split("\n")[0] == "Jane Doe  jane@example.com"
    assert text.split("\n")[1:] == [*MAIN, *SIDE]


def test_a_date_range_the_date_column_wrapped_is_joined_again():
    layout = (
        "EDUCATION                                       SKILLS\n"
        "University of Leeds                             Python\n"
        "PhD in Chemistry     Sep 2021 – Expected        SQL\n"
        "and Physics          Jun 2027                   Airflow\n"
        "Notes                                           dbt\n"
        "EXPERIENCE                                      Git\n"
        "Data Engineer                                   Docker\n"
        "Moved jobs                                      Linux"
    )
    out = by_columns(layout)
    assert "PhD in Chemistry     Sep 2021 – Expected Jun 2027" in out
    assert "and Physics" in out.split("\n")
    assert "Jun 2027" not in out.split("and Physics")[1].split("\n")[0]


def test_a_school_name_a_narrow_column_wrapped_is_joined_again():
    layout = (
        "EDUCATION                                       SKILLS\n"
        "University of New South                         Python\n"
        "Wales                                           SQL\n"
        "Bachelor of Commerce                            Airflow\n"
        "Harvard University                              dbt\n"
        "Cambridge                                       Git\n"
        "EXPERIENCE                                      Docker\n"
        "Analyst                                         Linux"
    )
    lines = by_columns(layout).split("\n")
    assert "University of New South Wales" in lines
    assert "Harvard University" in lines and "Cambridge" in lines
