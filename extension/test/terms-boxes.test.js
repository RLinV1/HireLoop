"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const { agreementBox, agreementQuestion } = require("../src/content/submit.js");

const TERMS = [
  "I agree to the Terms of Service",
  "I agree to the Terms & Conditions",
  "I have read and agree to the Terms of Use and Privacy Policy",
  "Yes, I have read and consent to the terms and conditions",
  "I accept the terms and conditions",
  "I have read the terms and conditions",
  "I've read and accept the User Agreement",
  "I agree to the User Agreement",
  "I agree to the Candidate Agreement",
  "By checking this box, you agree to our Terms",
  "By checking this box I acknowledge that I have read and understood the Privacy Notice",
  "I acknowledge the Privacy Statement",
  "I acknowledge receipt of the Privacy Notice",
  "Please confirm receipt of AQR's privacy policies",
  "I have reviewed the Applicant Privacy Notice",
  "I understand and agree to the above",
  "I consent to the processing of my personal data",
  "I consent to the collection and use of my personal information",
  "I consent to create an account",
  "I consent to the creation of my account",
  "I agree to create an account",
  "I agree to having an account created for me",
  "I want to create an account and agree to the terms",
  "I agree to the terms of this site",
  "I agree to the Acceptable Use Policy",
  "I agree to the Cookie Policy",
  "I agree to the legal notice",
  "I agree to the Legal Disclaimer",
  "I have read and accept the disclaimer",
  "I accept the Conditions of Use",
  "I accept the Data Privacy Statement",
  "I agree to the electronic communications policy",
  "I agree to receive communications about my application",
  "I understand that my data will be stored for recruiting purposes",
  "I agree with the Privacy Policy.",
  "I hereby agree to the terms and conditions stated above",
  "I read and agree to the Data Protection Notice",
  "I give my consent to the processing of my personal data",
  "I understand that Initech may use AI tools to assist in the application process",
  "Privacy Policy Acknowledgement",
  "Terms and Conditions",
  "I confirm that I have read the Privacy Notice",
  "I have read, understood and agree to the Privacy Policy",
  "I agree to be bound by the Terms",
  "I agree to your Terms and that my data may be shared with Initech affiliates to process my application",
  "Accept Terms",
  "I acknowledge that I have received and read the Privacy Notice",
  "I agree that I may be contacted about this application",
  "I agree to the processing of the personal data I provide in this form",
  "I agree to the Privacy Policy and understand that I can withdraw my consent at any time",
  "I acknowledge that I have the right to access my personal data",
  "I agree to the Terms and confirm I have read the Privacy Policy",
  "I voluntarily consent to the processing of my personal data",
  "I agree that you have the right to keep my personal data for one year",
];

const FACTS = [
  "I acknowledge that I am legally entitled to work in the United States",
  "I acknowledge that I am legally allowed to work in the United Kingdom",
  "I accept that I'm permitted to work in Canada",
  "I acknowledge that I have no conflicts of interest with this company",
  "I agree that there is no conflict of interest in my application",
  "I acknowledge that I hold a valid driver's license",
  "I acknowledge that I have five years of Java experience",
  "I acknowledge that I am able to lift 50 pounds",
  "I acknowledge that I can lift 50 pounds",
  "I acknowledge that I live within 30 miles of the office",
  "I agree that I will be available to start in June",
  "I agree to the Terms and confirm I hold a bachelor's degree",
  "I have read the Privacy Policy and I am legally entitled to work in the EU",
  "I agree to the Privacy Policy and am legally entitled to work in the EU",
  "By checking this box I agree that my answers are my own work",
  "By checking this box you acknowledge that you are legally entitled to work in the United States",
  "I agree to work nights and holidays",
  "I consent to a pre-employment physical examination",
  "I consent to a medical exam",
  "I consent to being fingerprinted",
  "I agree to take a polygraph test",
  "I agree to a starting salary of $18 per hour",
  "I agree to repay my signing bonus if I leave within a year",
  "I agree to be bound by a one year non-solicitation agreement",
  "I agree that the company owns any code I submit in the take home test",
  "I understand this is an unpaid internship and agree",
  "I accept that employment is at-will",
];

const THEIRS = [
  "I agree to the Terms and to receive marketing emails",
  "I do not agree to the Terms",
  "I acknowledge that all information above is correct",
  "I agree to use only my own words. The use of AI or other generated content will disqualify my application.",
  "I consent to a mandatory controlled substance test",
  "I agree to a drug test",
  "I consent to a background check",
  "I agree to binding arbitration",
  "I certify that my answers are true",
  "I agree to join the talent community",
  "I agree to receive job alerts",
  "I agree to relocate",
  "I authorize Initech to contact my previous employers",
  "I agree to work weekends",
  "I understand this role requires travel",
  "I confirm I am over 18",
  "I agree that I am authorized to work in the US",
  "I agree to the non-compete agreement",
  "Keep me signed in",
  "Subscribe me to the newsletter",
  "I agree to release Initech from liability",
  "I agree to be contacted about future opportunities",
  "I understand I will be an at-will employee",
];

test("a terms box is ticked in the many ways sites word it", () => {
  for (const label of TERMS) assert.equal(agreementBox(label, null, true), true, label);
});

test("a fact, a promise, a test or marketing stays the person's to tick", () => {
  for (const label of THEIRS) for (const required of [true, false]) assert.equal(agreementBox(label, null, required), false, label);
});

test("an agreement that also states a fact or sets a job's conditions stays the person's", () => {
  for (const label of FACTS) {
    for (const required of [true, false]) assert.equal(agreementBox(label, null, required), false, label);
    assert.equal(agreementQuestion(label), false, `${label}, as a list`);
  }
});

const fill = async (html) => {
  const { document } = new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window;
  await fillAll(scan(document), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  return document;
};
const oneBox = async (question, option, attrs = "required") => (await fill(`<fieldset><legend>${question}*</legend><label><input type="checkbox" id="c" ${attrs}> ${option}</label></fieldset>`)).getElementById("c").checked;
const list = async (question, options = ["Yes", "No"]) => (await fill(`<label for="s">${question}*</label><select id="s" required><option value="">Select</option>${options.map((o) => `<option>${o}</option>`).join("")}</select>`)).getElementById("s").value;

test("a box that only says I Accept is judged by the question above it", async () => {
  for (const [question, option] of [
    ["Privacy Policy", "Ok"],
    ["Privacy Notice", "Acknowledge"],
    ["I have read and agree to the Privacy notice and Terms of use.", "Yes"],
    ["I confirm, that I have read the Initech Privacy Notice for the handling of my personal data in the application process.", "I confirm"],
    ["Please confirm that you have read and agree to Initech's Recruitment Privacy Notice and Privacy Policy.", "Acknowledge/Confirm"],
    ["Privacy Policy Acknowledgment", "I consent"],
    ["Interview Recording Policy", "Acknowledge / Confirm"],
    ["Point of Data Transfer", "Acknowledge/Confirm"],
  ]) assert.equal(await oneBox(question, option), true, question);
  for (const [question, option] of [
    ["Agreement to Arbitrate", "I understand and agree to the terms of the Agreement"],
    ["By clicking “accept,” you agree that any disputes related to your application shall be submitted to binding arbitration", "Accept"],
    ["Please confirm receipt of the above linked Global Data Privacy Notice and US Arbitration Agreement.", "Confirmed"],
    ["Guidelines for using AI in our interviewing process", "Acknowledge/Confirm"],
    ["We promise to safeguard your information. I attest that my answers are true", "I provide electronic consent."],
    ["Background Check", "I agree"],
    ["Are you a US citizen?", "Yes"],
    ["Newsletter", "Yes"],
    ["Drug-free workplace policy", "I agree"],
    ["Is your contact data up to date?", "Yes"],
  ]) assert.equal(await oneBox(question, option), false, question);
});

test("a fact asked as a list or above an Accept box is left blank", async () => {
  for (const question of ["I acknowledge that I hold a valid driver's license", "Do you acknowledge that you hold a nursing license?", "Do you agree that you have no conflict of interest?"]) assert.equal(await list(question), "", question);
  for (const question of ["I am legally entitled to work in the United States", "I acknowledge that I hold a valid driver's license"]) assert.equal(await oneBox(question, "I accept"), false, question);
});

test("a privacy or terms question asked as a list is answered", async () => {
  for (const question of ["Do you acknowledge the Initech HR Privacy Notice?", "Please confirm receipt of Initech's privacy policies.", "Privacy Statement", "Applicant Privacy Acknowledgement", "Do you agree to the Terms of Service?", "Have you read and do you accept our Privacy Policy?"]) assert.equal(await list(question), "Yes", question);
  assert.equal(await list("I have read and agree to the Privacy Notice and Terms of Use.", ["Yes"]), "Yes");
  assert.equal(await list("Please confirm receipt of our Privacy Notice.", ["Confirmed"]), "Confirmed");
  for (const question of ["Do you have experience with data privacy terms?", "Have you ever written a privacy policy?", "Do you have experience with privacy notices?", "Privacy Notice and Arbitration Agreement", "AI Policy for Application", "Do you agree to the terms of our non-compete agreement?"]) assert.equal(await list(question), "", question);
});

test("Workday's own terms boxes are known by name, and a sworn one is still left", async () => {
  for (const attrs of ['name="acceptTermsAndAgreements"', 'data-automation-id="agreementCheckbox"', 'data-automation-id="createAccountCheckbox"']) {
    assert.equal(await oneBox("Initech", "Yes, I have read and agree to the above", attrs), true, attrs);
    assert.equal(await oneBox("Initech", "I agree, and I certify that my answers are true", attrs), false, attrs);
  }
  assert.equal(await oneBox("Initech", "Yes, I have read and agree to the above", ""), false);
});
