"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { closest, choose } = require("../src/content/options.js");
const { match } = require("../src/content/matcher.js");
const { agreementBox, agreementQuestion } = require("../src/content/submit.js");
const { isFollowUp } = require("../src/content/question-button.js");

const opts = (labels) => labels.map((label) => ({ label }));
const pick = (key, value, labels, facts = {}) => {
  const exact = choose(key, value, opts(labels), facts);
  return labels[exact >= 0 ? exact : closest(key, value, opts(labels), facts)] || null;
};
const keyOf = (label, kind) => match({ label, kind }).key;

test("an option that rules a field out is never picked for it", () => {
  const veeva = ["Select...", "Business & Management", "Engineering (Non-Computer Science)", "Engineering – Computer Science & Technology", "Mathematics & Statistics", "Other"];
  assert.equal(pick("field_of_study", "Computer Science", veeva), "Engineering – Computer Science & Technology");
  assert.equal(pick("field_of_study", "Computer Science", ["Engineering (not Computer Science)", "History", "Other"]), "Other");
  assert.equal(pick("field_of_study", "Computer Science", ["STEM other than Computer Science", "History"]), null);
  assert.equal(pick("field_of_study", "Nonprofit Management", ["Nonprofit Management", "Management"]), "Nonprofit Management");
  assert.equal(pick("field_of_study", "Non-Destructive Testing", ["Non-Destructive Testing", "Welding"]), "Non-Destructive Testing");
});

test("a government job is not answered from the veteran status", () => {
  const snowflake = "Have you ever been directly employed by (1) any government or military entity, state-owned enterprise, or publicly-funded institution, or (2) a government contractor in a role that recommended Snowflake as part of Government procurement?";
  assert.equal(keyOf(snowflake, "buttons"), null);
  assert.equal(keyOf("Have you served in the military?", "buttons"), "veteran_status");
  assert.equal(keyOf("As a government contractor we ask: are you a protected veteran?", "radio"), "veteran_status");
});

test("examples from other countries do not hide a sponsorship question", () => {
  const snowflake = "Will you require company sponsorship now or in the future to maintain or extend your current work authorization status? This includes, but is not limited to, initial work permits (e.g., H-1B in the US, Highly Skilled Migrant in the Netherlands, or Blue Card in Poland/Germany, etc.) and any necessary change in current sponsorship.";
  assert.equal(keyOf(snowflake, "buttons"), "needs_sponsorship");
  assert.notEqual(keyOf("Will you require sponsorship to work in Germany?", "buttons"), "needs_sponsorship");
  assert.notEqual(keyOf("Will you require sponsorship to work in Germany? This includes, but is not limited to, a Blue Card.", "buttons"), "needs_sponsorship");
});

test("two yes options are told apart by the saved sponsorship answer", () => {
  const shopback = [
    "Select...",
    "Yes, I am authorized to work in the U.S. and do not require sponsorship",
    "Yes, I am authorized to work in the U.S. but will require sponsorship now or in the future",
    "No, I am not currently authorized to work in the U.S.",
  ];
  assert.equal(pick("work_authorized_us", "yes", shopback, { needs_sponsorship: "no" }), shopback[1]);
  assert.equal(pick("work_authorized_us", "yes", shopback, { needs_sponsorship: "yes" }), shopback[2]);
  assert.equal(pick("work_authorized_us", "yes", shopback), null);
  assert.equal(pick("work_authorized_us", "no", shopback, { needs_sponsorship: "yes" }), shopback[3]);
  const vague = ["Yes, as a citizen", "Yes, as a permanent resident", "No"];
  assert.equal(pick("work_authorized_us", "yes", vague, { needs_sponsorship: "no" }), null);
});

test("where someone last worked is their company", () => {
  assert.equal(keyOf("Where have you most recently worked?", "text"), "current_company");
  assert.equal(keyOf("Where do you currently work?", "text"), "current_company");
  assert.notEqual(keyOf("Where have you worked with customers before?", "text"), "current_company");
});

test("a box for another choice is not a question to draft", () => {
  assert.notEqual(keyOf("If you selected Other, please share how you first learned about Veeva:", "text"), "question");
  assert.equal(keyOf("How did you first learn about our product, and why do you like it?", "text"), "question");
});

test("a promise about using AI is the applicant's to make", () => {
  const cea = "While we encourage people to use AI tools during their regular work, we ask that you minimize your AI use for this application form. LLM-generated answers tend to look very similar to each other. Please tick this box to indicate you have read and agree.";
  assert.equal(agreementBox(cea, null, true), false);
  assert.equal(agreementBox("I agree that my application was completed without the use of AI tools", null, true), false);
  assert.equal(agreementBox("I agree to the Terms and will not use ChatGPT in my application", null, true), false);
  assert.equal(agreementQuestion("Do you agree not to use AI during the interview process?"), false);
  assert.equal(agreementBox("I agree to the Privacy Policy, including the use of AI tools to review my application", null, true), true);
});

test("a question about the LGBTQ community is not answered from the transgender answer", () => {
  assert.equal(keyOf("Do you consider yourself a member of the Lesbian, Gay, Bisexual and/or Transgender, Queer and Questioning (LGBTQ) community?", "radio"), null);
  assert.equal(keyOf("Do you identify as transgender?", "radio"), "transgender");
});

test("another person's name or email is never drafted", () => {
  assert.equal(keyOf("If you were referred please indicate current employees first and last name.", "textarea"), null);
  assert.equal(keyOf("What is the referring employee's email address?", "textarea"), null);
  assert.equal(keyOf("Describe a time you disagreed with your manager.", "textarea"), "question");
});

test("a follow-up to another answer is known as one", () => {
  for (const label of ["If Yes: What were your dates of employment?", "If you responded \"yes\" to the question above, please describe the relationship.", "If you attended our Job Fair, please give its name.", "If you have previously applied to roles here, please list them."]) assert.equal(isFollowUp({ label }), true, label);
  for (const label of ["Why do you want to work here?", "If our team could build one thing next year, what should it be?"]) assert.equal(isFollowUp({ label }), false, label);
});

test("a degree with its status takes the applicant's own degree and status", () => {
  const samsung = ["Associates Degree received", "BA currently pursuing", "BA received", "BS currently pursuing", "BS received", "MS currently pursuing", "MS received"];
  const at = (graduation) => ({ graduation, today: "2026-12-30" });
  assert.equal(pick("degree", "B.S.", samsung, at("2027-05")), "BS currently pursuing");
  assert.equal(pick("degree", "B.S.", samsung, at("2024-05")), "BS received");
  assert.equal(pick("degree", "B.A.", samsung, at("2027-05")), "BA currently pursuing");
  assert.equal(pick("degree", "Bachelor of Science", samsung, at("2027-05")), "BS currently pursuing");
  assert.equal(pick("degree", "B.S.", ["B.A.", "B.B.A.", "Other"], at("2027-05")), "B.A.");
});
