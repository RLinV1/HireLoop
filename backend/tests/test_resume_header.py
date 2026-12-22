"""The resume header read by rules and the profile it fills (KAN-436):
pure, no database. Every name, address and number here is made up."""

from app.models.profiles import Applicant_Profile
from app.services.header_fill import plan, profile_changes
from app.utils.resume_parser import HeaderReading, read_header

EMPTY = {}


def test_primary_resume_preview_does_not_write_to_the_profile():
    profile = Applicant_Profile(full_name="Current Name", email="login@example.com", location="Albany, NY")
    changes = profile_changes(
        profile,
        "Jane Example\nBoston, MA | jane@example.com | (617) 555-0100\nExperience\n",
    )
    assert {change.field: (change.current, change.value) for change in changes} == {
        "full_name": ("Current Name", "Jane Example"),
        "contact_email": ("login@example.com", "jane@example.com"),
        "location": ("Albany, NY", "Boston, MA"),
        "phone_number": (None, "(617) 555-0100"),
    }
    assert (profile.full_name, profile.location, profile.contact_email) == ("Current Name", "Albany, NY", None)


def test_a_contact_line_with_a_location_and_a_second_line_of_text():
    header = read_header(
        "Jane Q. Doe\n"
        "Stony Brook, NY | (631) 555-0100 | jane.doe@example.com | linkedin.com/in/janedoe | github.com/janedoe\n"
        "Secret Clearance | Open to relocation\n"
        "Education\nStony Brook University  May 2027\n"
    )
    assert header == HeaderReading(
        email="jane.doe@example.com", phone="(631) 555-0100", location="Stony Brook, NY",
        linkedin="https://linkedin.com/in/janedoe", github="https://github.com/janedoe",
        text=("Secret Clearance", "Open to relocation"),
    )


def test_extra_links_a_street_and_us_citizen():
    # The street is never kept, only its city; "U.S. Citizen" is Application
    # Questions' answer, which the header prints itself
    header = read_header(
        "JOHN SMITH\n"
        "123 Main St, Albany, NY 12203 • john@example.org • +1 518-555-0123\n"
        "https://johnsmith.dev  www.behance.net/jsmith  U.S. Citizen\n"
        "Experience\n"
    )
    assert header.location == "Albany, NY"
    assert header.phone == "+1 518-555-0123"
    assert header.links == ("https://johnsmith.dev", "https://www.behance.net/jsmith")
    assert header.text == ()


def test_an_objective_sentence_above_the_first_heading_is_not_taken():
    header = read_header(
        "Alex Kim\n"
        "alex@example.com 6315550100 github.com/alexk\n"
        "Motivated computer science student seeking a summer internship to apply my skills in backend systems.\n"
        "Seeking a role.\n"
        "Experience\n"
    )
    assert header.text == ()
    assert (header.email, header.phone, header.github) == (
        "alex@example.com", "6315550100", "https://github.com/alexk")


def test_labels_come_off_and_an_abbreviation_is_no_sentence_end():
    header = read_header(
        "Priya Patel\n"
        "Email: priya@example.com   Phone: 212.555.0199   LinkedIn: linkedin.com/in/priya\n"
        "New York, NY · Authorized to work in the U.S. · Eligible for security clearance\n"
        "Skills\n"
    )
    assert header.location == "New York, NY"
    assert header.linkedin == "https://linkedin.com/in/priya"
    assert header.text == ("Authorized to work in the U.S.", "Eligible for security clearance")


def test_no_heading_near_the_top_means_no_header():
    assert read_header("Jane Doe\njane@example.com\n" + "words\n" * 20 + "Experience\n") == HeaderReading()
    assert read_header("") == HeaderReading()


# --- The profile it fills -------------------------------------------------

READ = HeaderReading(
    email="jane.doe@example.com", phone="(631) 555-0100", location="Stony Brook, NY",
    linkedin="https://linkedin.com/in/janedoe", github="https://github.com/janedoe",
    links=("https://janedoe.dev",), text=("Secret Clearance", "Open to relocation"),
)


def test_an_empty_profile_takes_every_field():
    fill = plan(EMPTY, READ, sign_in_email="jane@school.edu")
    assert fill.added == {
        "contact_email": "jane.doe@example.com", "phone_number": "(631) 555-0100",
        "location": "Stony Brook, NY", "linkedin_url": "https://linkedin.com/in/janedoe",
        "github_url": "https://github.com/janedoe", "portfolio_url": "https://janedoe.dev",
        "resume_header_extra": "Secret Clearance | Open to relocation",
    }
    assert fill.offers == [] and not fill.overflow


def test_a_value_is_never_overwritten_and_a_different_one_is_offered():
    profile = {
        "phone_number": "631-555-0100",  # the same number, written another way
        "location": "Albany, NY",
        "linkedin_url": "https://www.linkedin.com/in/janedoe/",  # the same link
        "resume_header_extra": "Open to relocation",
    }
    fill = plan(profile, READ, sign_in_email="jane.doe@example.com")
    assert "phone_number" not in fill.added and "linkedin_url" not in fill.added
    assert "contact_email" not in fill.added  # the sign-in email already says it
    assert "location" not in fill.added and "resume_header_extra" not in fill.added
    assert [(o.field, o.value) for o in fill.offers] == [
        ("location", "Stony Brook, NY"), ("resume_header_extra", "Secret Clearance | Open to relocation")]
    assert fill.added["github_url"] == "https://github.com/janedoe"


def test_a_link_with_no_free_field_joins_the_additional_line():
    profile = {"portfolio_url": "https://old.example.com", "other_url": "https://scholar.example.edu/x"}
    fill = plan(profile, HeaderReading(links=("https://janedoe.dev",), text=("Open to relocation",)))
    assert fill.added == {"resume_header_extra": "Open to relocation | janedoe.dev"}


def test_more_text_than_the_line_holds_is_left_for_the_header_panel():
    long = HeaderReading(text=("Active TS/SCI clearance with polygraph", "Open to relocation anywhere in the US",
                               "Available from June 2027"))
    fill = plan(EMPTY, long)
    assert fill.added == {} and fill.overflow


def test_a_value_my_profile_would_refuse_is_left_out():
    fill = plan(EMPTY, HeaderReading(phone="1" * 40, links=("https://bad host.com",)))
    assert fill.added == {} and fill.offers == []


def test_international_phones_are_read_whole():
    for line, phone in (
        ("London, UK | a@example.com | +44 7700 900555", "+44 7700 900555"),
        ("a@example.com | +49 555 0198 3321 | Berlin, Germany", "+49 555 0198 3321"),
        ("a@example.com | +351 555 010 442", "+351 555 010 442"),
        ("a@example.com | +61 555 010 128", "+61 555 010 128"),
        ("a@example.com | +1 (604) 555-0173", "+1 (604) 555-0173"),
        ("a@example.com | (604) 555-0173", "(604) 555-0173"),
        # A PDF icon font draws the "+" as a private-use glyph glued to the number
        ("a@example.com | 91 555 010 2234", "+91 555 010 2234"),
    ):
        assert read_header(f"Name Here\n{line}\nExperience\n").phone == phone, line


def test_a_us_phone_after_an_icon_glyph_is_not_given_a_country_code():
    assert read_header("Name Here\n555 123 4567  a@example.com\nExperience\n").phone == "555 123 4567"


def test_places_outside_the_us():
    for place in ("Manchester, UK", "Berlin, Germany", "Bengaluru, Karnataka", "Lisbon, Portugal",
                  "Toronto, ON", "Vancouver, BC", "Sydney NSW", "Melbourne VIC", "Edinburgh, UK",
                  "Mumbai, India", "Zürich, Switzerland"):
        assert read_header(f"Name Here\n{place} | a@example.com\nExperience\n").location == place, place
        assert read_header(f"Name Here\n{place}\na@example.com\nExperience\n").location == place, place


def test_a_phrase_with_a_comma_is_no_place():
    header = read_header("Name Here\nOpen to relocation, remote or hybrid | a@example.com\nExperience\n")
    assert header.location is None
    header = read_header("Name Here\nSenior Engineer, Platform | a@example.com\nExperience\n")
    assert header.location is None


def test_a_link_cut_at_a_hyphen_by_a_line_wrap_is_joined():
    header = read_header(
        "ARJUN MEHTA\nin linkedin.com/in/arjunmehta-\ndev\ngithub.com/arjunm\nExperience\n")
    assert header.linkedin == "https://linkedin.com/in/arjunmehta-dev"
    assert header.text == ()


def test_a_portfolio_domain_with_no_scheme_on_a_country_ending():
    header = read_header("Name Here\nsophietremblay.example.ca\nsophie@example.com\nExperience\n")
    assert header.links == ("https://sophietremblay.example.ca",)


def test_my_profile_takes_an_international_phone_and_place():
    fill = plan(EMPTY, HeaderReading(phone="+44 7700 900555", location="Sydney NSW"))
    assert fill.added == {"phone_number": "+44 7700 900555", "location": "Sydney NSW"}
