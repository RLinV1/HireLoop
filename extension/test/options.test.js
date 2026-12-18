"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { closest, workdayMajors, choose, chooseMany, textFor, formatDate, isPlaceholder } = require("../src/content/options.js");

const opts = (...labels) => labels.map((label) => ({ label }));
const pick = (key, value, labels) => {
  const i = choose(key, value, opts(...labels));
  return i < 0 ? null : labels[i];
};

test("yes/no answers find their option, whatever the wording after", () => {
  assert.equal(pick("needs_sponsorship", "no", ["--", "Yes", "No"]), "No");
  assert.equal(pick("needs_sponsorship", "no", ["Yes, I will require sponsorship", "No, I will not require sponsorship"]), "No, I will not require sponsorship");
  assert.equal(pick("work_authorized_us", "yes", ["Select...", "Yes", "No"]), "Yes");
  assert.equal(pick("age_18_or_over", "yes", ["Maybe", "Unsure"]), null);
});

test("EEO answers: exact option or nothing", () => {
  assert.equal(pick("gender", "male", ["Male", "Female", "Decline To Self Identify"]), "Male");
  assert.equal(pick("gender", "female", ["Male", "Female", "Decline To Self Identify"]), "Female");
  assert.equal(pick("gender", "declined", ["Male", "Female", "I don't wish to answer"]), "I don't wish to answer");
  assert.equal(pick("gender", "non_binary", ["Male", "Female", "Decline"]), null, "no option for it: left alone, never a guess");
  assert.equal(pick("race", "asian", ["American Indian or Alaskan Native", "Asian", "Black or African American", "Two or More Races"]), "Asian");
  assert.equal(choose("race", "asian", opts("Asian (Not Hispanic or Latino)", "White (Not Hispanic or Latino)", "Hispanic or Latino"), { hispanic_latino: "no" }), 0);
  assert.equal(pick("race", "two_or_more", ["Asian", "Two or More Races"]), "Two or More Races");
  assert.equal(pick("hispanic_latino", "no", ["Yes", "No", "Decline To Self Identify"]), "No");
  assert.equal(pick("disability_status", "no", [
    "Yes, I have a disability (or previously had a disability)", "No, I do not have a disability", "I do not want to answer",
  ]), "No, I do not have a disability");
  assert.equal(pick("disability_status", "declined", [
    "Yes, I have a disability (or previously had a disability)", "No, I don't have a disability", "I don't wish to answer",
  ]), "I don't wish to answer");
  assert.equal(pick("pronouns", "they_them", ["He/Him", "She/Her", "They/Them"]), "They/Them");
});

test("veteran status: never served also answers 'not a protected veteran'", () => {
  const vevraa = ["I am not a protected veteran", "I identify as one or more of the classifications of protected veteran", "I don't wish to answer"];
  assert.equal(pick("veteran_status", "not_veteran", vevraa), "I am not a protected veteran");
  assert.equal(pick("veteran_status", "protected_veteran", vevraa), "I identify as one or more of the classifications of protected veteran");
  assert.equal(pick("veteran_status", "not_veteran", ["I am a veteran", "I am not a veteran", "Decline to self-identify"]), "I am not a veteran");
  assert.equal(pick("veteran_status", "not_protected_veteran", ["I am a veteran", "I am not a veteran"]), null, "not protected says nothing about service");
});

test("visa status, clearance and degree", () => {
  assert.equal(pick("work_authorization_status", "f1_student", ["U.S. Citizen", "Permanent Resident", "F-1 (OPT/CPT)", "H-1B"]), "F-1 (OPT/CPT)");
  assert.equal(pick("work_authorization_status", "h1b", ["U.S. Citizen", "Green Card", "H-1B"]), "H-1B");
  assert.equal(pick("security_clearance", "secret", ["None", "Secret", "Top Secret", "TS/SCI"]), "Secret");
  assert.equal(pick("security_clearance", "ts_sci", ["None", "Secret", "Top Secret", "TS/SCI"]), "TS/SCI");
  const degrees = ["High School", "Associate's Degree", "Bachelor's Degree", "Master's Degree", "MBA", "Doctorate"];
  assert.equal(pick("degree", "B.S.", degrees), "Bachelor's Degree");
  assert.equal(pick("degree", "M.S.", degrees), "Master's Degree");
  assert.equal(pick("degree", "MBA", degrees), "MBA");
  assert.equal(pick("degree", "Ph.D.", degrees), "Doctorate");
});

test("free text options: equal, unique prefix, unique containment; states by abbreviation", () => {
  assert.equal(pick("state", "NY", ["Choose", "California", "New York", "Texas"]), "New York");
  assert.equal(pick("state", "New York", ["CA", "NY", "TX"]), "NY");
  assert.equal(pick("school", "Stony Brook University", ["Stony Brook University", "Brooklyn College"]), "Stony Brook University");
  assert.equal(pick("country", "United States", ["United States of America", "United Kingdom"]), "United States of America");
  assert.equal(pick("school", "State", ["Ohio State", "Penn State"]), null, "ambiguous: left alone");
  assert.equal(pick("graduation", "2027-05", ["2025", "2026", "2027"]), "2027");
});

test("placeholders are never chosen", () => {
  assert.ok(isPlaceholder("Select..."));
  assert.ok(isPlaceholder("-- Please select --"));
  assert.ok(isPlaceholder(""));
  assert.ok(!isPlaceholder("Yes"));
  assert.equal(pick("needs_sponsorship", "no", ["Select one", "No", "Yes"]), "No");
});

test("text boxes get words only where the fact has words", () => {
  const facts = { needs_sponsorship: "no", gender: "male", languages: ["English", "Spanish"], expected_hourly_pay: "30", graduation: "2027-05", earliest_start: "2027-06-01" };
  const d = (over = {}) => ({ kind: "text", label: "", placeholder: "", ...over });
  assert.equal(textFor("needs_sponsorship", facts, d()), "No");
  assert.equal(textFor("gender", facts, d()), null);
  assert.equal(textFor("languages", facts, d()), "English, Spanish");
  assert.equal(textFor("expected_pay", facts, d({ label: "Desired hourly rate" })), "30");
  assert.equal(textFor("expected_pay", facts, d({ label: "Desired salary" })), null, "an hourly figure is not converted to a salary");
  assert.equal(textFor("graduation", facts, d({ kind: "month" })), "2027-05");
  assert.equal(textFor("graduation", facts, d({ kind: "date" })), "2027-05-01", "only a month was saved: the 1st");
  assert.equal(textFor("graduation", facts, d({ placeholder: "Pick date..." })), "05/01/2027");
  assert.equal(textFor("graduation", facts, d({ label: "Graduation month and year" })), "05/2027");
  assert.equal(textFor("earliest_start", facts, d({ kind: "date" })), "2027-06-01");
  assert.equal(textFor("earliest_start", facts, d({ placeholder: "MM/DD/YYYY" })), "06/01/2027");
  assert.equal(textFor("missing_fact", facts, d()), null);
});

test("date formats follow the field's hint", () => {
  assert.equal(formatDate("2027-05", { kind: "text", placeholder: "MM/YYYY" }), "05/2027");
  assert.equal(formatDate("2027-05", { kind: "text", placeholder: "YYYY" }), "2027");
  assert.equal(formatDate("2027-06-01", { kind: "text", placeholder: "DD/MM/YYYY" }), "01/06/2027");
  assert.equal(formatDate("2027-06-01", { kind: "text", placeholder: "YYYY-MM-DD" }), "2027-06-01");
});

test("race and ethnicity asked together: a Hispanic applicant is never 'Not Hispanic or Latino'", () => {
  const combined = [
    "Select...", "American Indian or Alaska Native (Not Hispanic or Latino)", "Asian (Not Hispanic or Latino)",
    "Hispanic or Latino", "White (Not Hispanic or Latino)", "Two or More Races (Not Hispanic or Latino)", "Decline to self-identify",
  ];
  const race = (value, hispanic, labels = combined) => {
    const i = choose("race", value, opts(...labels), { hispanic_latino: hispanic });
    return i < 0 ? null : labels[i];
  };
  assert.equal(race("white", "yes"), "Hispanic or Latino", "EEO counts a Hispanic applicant of any race as Hispanic or Latino");
  assert.equal(race("white", "no"), "White (Not Hispanic or Latino)");
  assert.equal(race("white", undefined), null, "not saved whether Hispanic: 'Not Hispanic' would be a guess");
  assert.equal(race("white", "declined"), null);
  assert.equal(race("declined", "yes"), "Decline to self-identify");
  // A race-only question (Hispanic asked separately): the race itself.
  assert.equal(race("white", "yes", ["Asian", "White", "Two or More Races"]), "White");
  assert.equal(race("white", undefined, ["Asian", "White", "Two or More Races"]), "White");
  assert.equal(race("asian", "no", ["Asian", "Hispanic or Latino", "White"]), "Asian");
  assert.equal(race("white", "yes", ["Asian (Not Hispanic or Latino)", "White (Not Hispanic or Latino)"]), null);
});

test("race as 'select all that apply' checkboxes: the race and, when saved, Hispanic or Latino", () => {
  const labels = ["Asian", "Black or African American", "White", "Hispanic or Latino", "I prefer not to say"];
  const many = (value, hispanic) => chooseMany("race", value, opts(...labels), { hispanic_latino: hispanic }).map((i) => labels[i]);
  assert.deepEqual(many("white", "yes"), ["White", "Hispanic or Latino"]);
  assert.deepEqual(many("white", "no"), ["White"]);
  assert.deepEqual(many("declined", "yes"), ["I prefer not to say"]);
  assert.deepEqual(chooseMany("gender", "female", opts("Man", "Woman")).map((i) => ["Man", "Woman"][i]), ["Woman"]);
});

test("a place picks the suggestion that names its city and state", () => {
  const labels = ["Stony Brook, New York, United States", "Stony Point, New York, United States", "Stonybrook, Ontario, Canada", "Brooklyn, New York, United States"];
  const at = (key, value, facts = {}) => {
    const i = choose(key, value, opts(...labels), facts);
    return i < 0 ? null : labels[i];
  };
  assert.equal(at("location", "Stony Brook, NY"), "Stony Brook, New York, United States");
  assert.equal(at("city", "Stony Brook", { state: "NY" }), "Stony Brook, New York, United States");
  assert.equal(at("location", "Stony Brook, CA"), null, "same city, other state: nothing");
  assert.equal(at("location", "Austin, TX"), null);
});

test("a city is not the university named after it (Greenhouse's city list, live 2026-12-13)", () => {
  const labels = ["Stony Brook, New York, United States", "Stony Brook University, New York, United States",
    "Stony Brook, Pennsylvania, United States", "Stony Brook, Massachusetts, United States"];
  const i = choose("location", "Stony Brook, NY", opts(...labels));
  assert.equal(labels[i], "Stony Brook, New York, United States");
  // A suggestion with a county between the city and the state still counts when it is the only one.
  const county = ["Stony Brook, Suffolk County, New York, United States", "Stony Point, New York, United States"];
  assert.equal(county[choose("location", "Stony Brook, NY", opts(...county))], county[0]);
});

test("a master's of science is not the MBA, a PhD is not an MD, on Greenhouse's degree list", () => {
  const list = ["High School", "Associate's Degree", "Bachelor's Degree", "Master's Degree", "Master of Business Administration (M.B.A.)",
    "Juris Doctor (J.D.)", "Doctor of Medicine (M.D.)", "Doctor of Philosophy (Ph.D.)", "Other"];
  assert.equal(pick("degree", "Master of Science", list), "Master's Degree");
  assert.equal(pick("degree", "MBA", list), "Master of Business Administration (M.B.A.)");
  assert.equal(pick("degree", "Doctor of Philosophy", list), "Doctor of Philosophy (Ph.D.)");
  assert.equal(pick("degree", "Ph.D.", list), "Doctor of Philosophy (Ph.D.)");
});

test("a protected veteran picks a bare 'Protected Veteran' option", () => {
  assert.equal(pick("veteran_status", "protected_veteran", ["Protected Veteran", "Not a Protected Veteran", "Decline to Identify"]), "Protected Veteran");
});

test("options that say the same thing are one answer: the first is picked", () => {
  // Adobe's Workday (2026-12-12): searching "LinkedIn" in How Did You Hear
  // About Us? lists LinkedIn twice, under Job Board and Social Media.
  assert.equal(choose("how_heard", "LinkedIn", opts("LinkedIn", "LinkedIn")), 0);
  assert.equal(choose("how_heard", "LinkedIn", opts("Indeed", "LinkedIn", "linkedin")), 1, "case and spacing don't make two answers");
  assert.equal(choose("needs_sponsorship", "no", opts("Yes", "No", "No")), 1);
  assert.equal(pick("how_heard", "LinkedIn", ["LinkedIn Job Board", "LinkedIn Social Media"]), null, "different words are still a tie: left");
  assert.equal(pick("gender", "declined", ["I don't wish to answer", "Decline to self identify"]), null);
});

test("a graduation month list gets the month; a year list gets the year (Greenhouse, 2026-12-12)", () => {
  const months = ["Select...", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  assert.equal(pick("graduation_month", "05", months), "May");
  assert.equal(pick("graduation_month", "05", ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]), "May");
  assert.equal(pick("graduation_month", "05", ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"]), "05");
  assert.equal(pick("graduation_year", "2027", ["2028", "2027", "2026"]), "2027");
  assert.equal(pick("graduation_month", "05", Array.from({ length: 31 }, (_, i) => String(i + 1))), null, "a day list is not a month list");
});

test("languages as 'check all that apply' boxes: every saved language that is listed (Lever, 2026-12-13)", () => {
  const labels = ["English", "Spanish", "Mandarin", "Cantonese", "French", "Other"];
  const picked = chooseMany("languages", ["English", "Mandarin"], opts(...labels)).map((i) => labels[i]);
  assert.deepEqual(picked, ["English", "Mandarin"]);
  assert.deepEqual(chooseMany("languages", ["Klingon"], opts(...labels)), []);
  assert.equal(labels[choose("languages", ["English", "Mandarin"], opts(...labels))], "English", "a one-answer list gets the first");
});

test("'Are you currently located in the US?' gets the yes the location implies", () => {
  assert.equal(choose("located_in_us", "yes", opts("Select...", "Yes", "No")), 1);
});

test("a major takes its own name first, then the name Workday's list gives it", () => {
  assert.equal(pick("field_of_study", "Computer Science", ["Computer Engineering", "Computer and Information Science"]), "Computer and Information Science");
  assert.equal(pick("field_of_study", "Computer Science", ["Computer and Information Science", "Computer Science"]), "Computer Science");
  assert.equal(pick("field_of_study", "Computer Science", ["Applied Computer Science", "Computer and Information Science"]), "Computer and Information Science");
  assert.equal(pick("field_of_study", "Computer Science", ["Computer Engineering", "Information Science"]), null);
});

test("Workday's order for a Computer Science major covers its spellings only", () => {
  const want = ["Computer and Information Science", "Computer and Information Sciences", "Computer Science"];
  for (const saved of ["Computer Science", "computer science (BS)", "B.S. Computer Science", "CS"]) assert.deepEqual(workdayMajors("field_of_study", saved), want);
  for (const saved of ["Computer Science and Engineering", "Computer Engineering", "Data Science", "Computer Science and Mathematics"]) assert.deepEqual(workdayMajors("field_of_study", saved), []);
  assert.deepEqual(workdayMajors("degree", "Computer Science"), []);
});

test("a phone type is the mobile option, never a work phone", () => {
  assert.equal(pick("phone_type", "Mobile", ["Select One", "Fax", "Landline", "Mobile"]), "Mobile");
  assert.equal(pick("phone_type", "Mobile", ["Home", "Cell Phone", "Work Cell"]), "Cell Phone");
  assert.equal(pick("phone_type", "Mobile", ["Home", "Work"]), null);
});

test("sponsorship asked as 'need' and 'do not need' is answered from the saved answer", () => {
  const labels = ["Select One", "I do not need any sponsorship", "I do need sponsorship"];
  const answer = (key, value, facts) => { const i = choose(key, value, opts(...labels), facts); return i < 0 ? null : labels[i]; };
  assert.equal(answer("us_work_unsponsored", "yes", { needs_sponsorship: "no" }), labels[1]);
  assert.equal(answer("us_work_unsponsored", "no", { needs_sponsorship: "yes" }), labels[2]);
  assert.equal(answer("us_work_unsponsored", "no", { needs_sponsorship: "no" }), null);
  assert.equal(answer("needs_sponsorship", "no", {}), labels[1]);
  assert.equal(answer("needs_sponsorship", "yes", {}), labels[2]);
  assert.equal(answer("work_authorized_us", "yes", {}), null);
});

test("a New York borough falls back to New York City when the list doesn't name it", () => {
  const at = (value, labels) => labels[choose("location", value, opts(...labels))] || null;
  const city = ["New York City, New York, United States", "New Zealand", "New York, United States"];
  assert.equal(at("Brooklyn, New York", city), city[0]);
  assert.equal(at("The Bronx, NY", city), city[0]);
  assert.equal(at("Brooklyn, New York", ["Brooklyn, New York, United States", ...city]), "Brooklyn, New York, United States");
  assert.equal(at("Queens, NY", ["New York, NY, USA", "New York Mills, NY, USA"]), "New York, NY, USA");
  assert.equal(at("Brooklyn, CT", city), null, "another state's Brooklyn is not in New York City");
});

test("B.S. is picked beside B.S.N.", () => {
  const labels = ["B.A.", "B.S.", "B.S.N."];
  assert.equal(labels[choose("degree", "B.S.", opts(...labels))], "B.S.");
});

test("closest: the nearest option to check, when none says the saved answer", () => {
  const near = (key, value, labels, facts) => labels[closest(key, value, opts(...labels), facts)] || null;
  assert.equal(near("field_of_study", "Computer", ["Computer Engineering", "Computer Science", "History"]), "Computer Science");
  assert.equal(near("field_of_study", "Underwater Basketry", ["History", "Other"]), "Other");
  assert.equal(near("degree", "B.S.", ["High School", "Bachelor of Fine Arts", "Bachelor of Law"]), "Bachelor of Fine Arts");
  assert.equal(near("school", "Stony Brook University", ["Stony Point College", "SUNY at Stony Brook", "Brooklyn College"]), "SUNY at Stony Brook");
  assert.equal(near("how_heard", "LinkedIn", ["Employee Referral", "Job Board", "Other"]), "Job Board");
  assert.equal(near("location", "Buffalo, NY", ["New York City, New York, United States", "New York, United States", "New Jersey, United States"]), "New York, United States");
  assert.equal(near("graduation", "2027-05", ["2026", "Class of 2027"]), "Class of 2027");
});

test("closest: nothing alike is left, and legal or demographic answers are never guessed", () => {
  const near = (key, value, labels) => closest(key, value, opts(...labels));
  assert.equal(near("school", "Stony Brook University", ["Cornell University", "Brooklyn College"]), -1);
  assert.equal(near("degree", "B.S.", ["Master's Degree", "High School"]), -1);
  for (const [key, value] of [["work_authorization_status", "f1_student"], ["needs_sponsorship", "yes"], ["race", "asian"], ["gender", "male"], ["veteran_status", "not_veteran"], ["disability_status", "no"], ["country", "United States"]]) {
    assert.equal(near(key, value, ["Something", "Other"]), -1, key);
  }
});
