import base64
import datetime
import uuid

import pytest

from app.models.dto import application_stage
from app.services import gmail_codes, gmail_reading

PAGE = "acme.wd5.myworkdayjobs.com"
SINCE = datetime.datetime(2026, 12, 28, 12, tzinfo=datetime.UTC)
WORKDAY = "Acme <acme@myworkday.com>"


def _email(subject: str, body: str, sender: str = WORKDAY, minutes: int = 1) -> gmail_reading.Email:
    return gmail_reading.Email(
        id=str(minutes), sender=sender, subject=subject, body=body, at=SINCE + datetime.timedelta(minutes=minutes))


def _coded(code: str, sender: str = WORKDAY, minutes: int = 1) -> gmail_reading.Email:
    return _email("Verify", f"Your verification code is {code}.", sender, minutes)


@pytest.mark.parametrize(("subject", "body", "code"), [
    ("Verify your email", "Your verification code is 482913.", "482913"),
    ("482913 is your verification code", "", "482913"),
    ("Your code", "Enter this security code:\n\nK7P2QX\n\nIt expires soon.", "K7P2QX"),
    ("Verify", "Job 20261187: your verification code is 4821.", "4821"),
    ("Verify", "Reference 998877 - verification code is 4821.", "4821"),
    ("Verify", "Your one-time passcode: 4821 and it expires 2026-12-28.", "4821"),
    ("Verify", "Copyright 2026. Please verify your account with the link.", None),
    ("Verify", "Your verification code is on its way.\n\n\u00a9 2026 Acme", None),
    ("Verify", "Your VERIFICATION CODE is on its way.", None),
    ("Verify", "Your verification code is on its way. Founded in 1998.", None),
    ("Verify", "Your verification code is 1998.", "1998"),
    ("Verify", "Enter this code:\n\n2024", "2024"),
    ("Verify", "Your verification code is 111111 or 222222.", None),
    ("Verify", "Your verification code is 111111. Your security code is 222222.", None),
    ("Your application", "Requisition 482913 was received.", None),
    ("Your address", "ZIP code: 02110", None),
    ("Verify", "Your security code expires soon. Read on. Order 482913 shipped.", None),
    ("Verify", "Enter this verification code to finish applying to job 104322:\n\n482913", "482913"),
    ("Verify", "Here is your verification code for requisition 104322.\n\n482913", "482913"),
    ("Verify", "Your verification code for Acme (Job 104322) is 482913.", "482913"),
    ("Verify", "Please enter the verification code on the page for requisition JR104322.", None),
    ("Verify", "Do not share your security code. Job ID: 104322", None),
    ("Verify", "Enter the verification code we sent in a separate email. Acme, Boston, MA 02110", None),
    ("Verify", "Job code: 104322", None),
    ("Verify", "Your verification code expires in 1440 minutes.", None),
    ("Verify", "Your verification code is below. It expires soon.\n\n482913", "482913"),
    ("Verify", "Verification code page for posting #104322 and No. 104323.", None),
    ("Verify", "Use the verification code below to finish applying for this job.\n\n482913", "482913"),
    ("Verify", "Enter this verification code to apply for the job:\n\n482913", "482913"),
    ("Verify", "Your verification code is 482913\n\nHours of support: 9-5", "482913"),
    ("Verify", "Your verification code will follow. Candidate ID is 482913", None),
    ("Verify", "Your verification code will follow. Job ID - 482913", None),
    ("Verify", "Do not share your security code. Posting ID - 104322", None),
    ("Verify", "Your verification code will follow. Order number 482913", None),
    ("Verify", "Your verification code will follow. Application number: 482913", None),
    ("Verify", "Your verification code will follow. Write to PO Box 12345, Austin, Texas 78701.", None),
    ("Verify", "Your verification code expires in 1440 mins.", None),
    ("Verify", "Your reference code is 482913.", None),
    ("Verify", "Your application reference code: 482913", None),
    ("Verify", "Requisition code: 482913", None),
    ("Verify", "Req code: 482913", None),
    ("Verify", "Your referral code is 482913.", None),
    ("Verify", "Error code: 500123", None),
    ("Verify", "Area code: 94103", None),
    ("Verify", "Your code is 482913.", "482913"),
    ("Verify", "Code: 482913", "482913"),
    ("Verify", "Your passcode is 482913.", "482913"),
    ("Verify", "Enter the code below to verify your email.\n\n482913", "482913"),
])
def test_the_code_in_an_email(subject, body, code):
    assert gmail_codes.code_in(_email(subject, body)) == code


@pytest.mark.parametrize(("host", "sender", "yes"), [
    ("acme.wd5.myworkdayjobs.com", "Acme <acme@myworkday.com>", True),
    ("careers-acme.icims.com", "x@talent.icims.com", True),
    ("careers.acme.com", "Acme <no-reply@acme.com>", True),
    ("acme.wd5.myworkdayjobs.com", "Google <no-reply@accounts.google.com>", False),
    ("careers.acme.com", "x@notacme.com", False),
    ("careers.acme.com", "myworkday.com <x@evil.com>", False),
    ("careers.acme.com", "x@com", False),
    ("careers.acme.com", "Acme", False),
])
def test_only_the_sites_own_mail(host, sender, yes):
    assert gmail_codes.site_sends(host, sender) is yes


def test_a_resent_code_wins():
    messages = [_coded("222222", minutes=5), _coded("111111", minutes=1), _email("Welcome", "Hello.", minutes=9)]
    assert gmail_codes.pick(messages, PAGE, SINCE) == gmail_codes.Found(
        "222222", WORKDAY, SINCE + datetime.timedelta(minutes=5), True)


def test_a_newer_unclear_code_hides_the_older_one():
    unclear = _email("Verify", "Your verification code is 222222 or 333333.", minutes=5)
    assert gmail_codes.pick([_coded("111111"), unclear], PAGE, SINCE) == "none"


def test_two_senders_give_none():
    messages = [_coded("111111"), _coded("222222", "other@myworkday.com", 2)]
    assert gmail_codes.pick(messages, PAGE, SINCE) == "several"


def test_an_older_email_is_ignored():
    assert gmail_codes.pick([_coded("111111", minutes=-1)], PAGE, SINCE) == "none"


def test_a_tracked_company_counts_only_when_wide():
    message = _coded("111111", "hr@acme.com")
    acme = gmail_reading.Tracked(uuid.uuid4(), "Acme", "Engineer", "acme.com", application_stage.in_progress, SINCE)
    assert gmail_codes.pick([message], PAGE, SINCE) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, []) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, [acme]) == gmail_codes.Found("111111", "hr@acme.com", message.at, False)


def test_a_hiring_system_counts_only_when_wide():
    message = _coded("111111", "x@talent.icims.com")
    assert gmail_codes.pick([message], PAGE, SINCE) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, []) == gmail_codes.Found(
        "111111", "x@talent.icims.com", message.at, False)


def test_a_code_in_an_html_table():
    markup = "<p>Your verification code is</p><table><tr><td>482913</td></tr></table>"
    message = gmail_reading.parse({"id": "m1", "internalDate": "1766600000000", "payload": {
        "mimeType": "text/html", "headers": [], "body": {"data": base64.urlsafe_b64encode(markup.encode()).decode()}}})
    assert gmail_codes.code_in(message) == "482913"
