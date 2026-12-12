# 2026-12-12: phone number read from inside an email

A live Ashby take filled the phone with "1797067080756", the digits of the
test applicant's email. `read_contact` now strips emails and links before
`_PHONE_RE` searches the header. Test in `test_autofill_helper_unit.py`.
