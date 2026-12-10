// A React 18 application in the style of Greenhouse's newer job boards:
// controlled inputs, react-select for the country, the city, every custom
// question, the education block (school, degree, discipline, start and end
// month and year) and the EEO questions. The form's React state is echoed
// in <pre id="state"> so a test can tell whether React saw a change.
// Bundled by test/browser/harness.mjs; never part of the extension.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import Select from "react-select";

const opts = (labels) => labels.map((l) => ({ value: l, label: l }));
const YES_NO = opts(["Yes", "No"]);
const CITIES = opts([
  "Austin, Texas, United States", "Columbus, Ohio, United States", "Pittsburgh, Pennsylvania, United States",
  "Cambridge, Massachusetts, United States", "Cambridge, England, United Kingdom", "Brooklyn, New York, United States",
  "Phoenix, Arizona, United States", "Portland, Oregon, United States", "Portland, Maine, United States",
  "Raleigh, North Carolina, United States", "Columbus, Georgia, United States",
]);
const SCHOOLS = opts([
  "Arizona State University", "Carnegie Mellon University", "Massachusetts Institute of Technology", "New York University",
  "North Carolina State University", "The Ohio State University", "Ohio University", "Portland State University",
  "University of Colorado Boulder", "University of Toronto", "Anna University", "Hack Reactor", "Other",
]);
const DEGREES = opts(["High School", "Associate's Degree", "Bachelor's Degree", "Master's Degree", "Master of Business Administration (M.B.A.)", "Juris Doctor (J.D.)", "Doctor of Medicine (M.D.)", "Doctor of Philosophy (Ph.D.)", "Engineer's Degree", "Other"]);
const DISCIPLINES = opts(["Chemistry", "Communications", "Computer Science", "Data Science", "Electrical Engineering", "Engineering", "Health Informatics", "Mechanical Engineering", "Nursing", "Other"]);
const MONTHS = opts(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
const YEARS = opts(Array.from({ length: 20 }, (_, i) => String(2028 - i)));
const GENDER = opts(["Male", "Female", "Decline To Self Identify"]);
const HISPANIC = opts(["Yes", "No", "Decline To Self Identify"]);
const RACE = opts(["American Indian or Alaskan Native", "Asian", "Black or African American", "Native Hawaiian or Other Pacific Islander", "White", "Two or More Races", "Decline To Self Identify"]);
const VETERAN = opts(["I am not a protected veteran", "I identify as one or more of the classifications of protected veteran", "I don't wish to answer"]);
const DISABILITY = opts(["Yes, I have a disability (or previously had a disability)", "No, I do not have a disability", "I do not want to answer"]);

function Field({ id, label, children }) {
  return (<div className="field"><label id={`${id}-label`} htmlFor={id}>{label}</label>{children}</div>);
}
function Text({ id, label, state, set, type = "text", textarea }) {
  const props = { id, name: id, value: state[id] || "", onChange: (e) => set(id, e.target.value) };
  return <Field id={id} label={label}>{textarea ? <textarea {...props} /> : <input type={type} {...props} />}</Field>;
}
function Choice({ id, label, options, state, set }) {
  return (
    <Field id={id} label={label}>
      <Select inputId={id} name={id} classNamePrefix="select" aria-labelledby={`${id}-label`} options={options}
        value={options.find((o) => o.value === state[id]) || null} onChange={(o) => set(id, o ? o.value : "")} placeholder="Select..." />
    </Field>
  );
}

function App() {
  const [state, setState] = useState({});
  const set = (k, v) => setState((s) => ({ ...s, [k]: v }));
  const c = { state, set };
  return (
    <form id="application-form" onSubmit={(e) => e.preventDefault()} noValidate>
      <h1>Data Engineer</h1>
      <Text id="first_name" label="First Name *" {...c} />
      <Text id="last_name" label="Last Name *" {...c} />
      <Text id="email" label="Email *" type="email" {...c} />
      <Choice id="country" label="Country" options={opts(["Canada", "India", "United States"])} {...c} />
      <Text id="phone" label="Phone" type="tel" {...c} />
      <Choice id="candidate-location" label="Location (City)" options={CITIES} {...c} />
      <Field id="resume" label="Resume/CV *">
        <button type="button" onClick={() => document.getElementById("resume").click()}>Attach</button>
        <input id="resume" type="file" style={{ display: "none" }} onChange={(e) => set("resume", e.target.files[0] ? e.target.files[0].name : "")} />
      </Field>
      <fieldset><legend>Education</legend>
        <Choice id="school--0" label="School" options={SCHOOLS} {...c} />
        <Choice id="degree--0" label="Degree" options={DEGREES} {...c} />
        <Choice id="discipline--0" label="Discipline" options={DISCIPLINES} {...c} />
        <Choice id="end-month--0" label="End date month" options={MONTHS} {...c} />
        <Choice id="end-year--0" label="End date year" options={YEARS} {...c} />
      </fieldset>
      <Text id="q_linkedin" label="LinkedIn Profile" {...c} />
      <Text id="q_github" label="GitHub Profile" {...c} />
      <Choice id="q_auth" label="Are you legally authorized to work in the United States? *" options={YES_NO} {...c} />
      <Choice id="q_sponsor" label="Will you now or in the future require sponsorship for employment visa status (e.g. H-1B visa status)? *" options={YES_NO} {...c} />
      <Text id="q_why" label="Why are you interested in Initrode? *" textarea {...c} />
      <fieldset><legend>Voluntary Self-Identification</legend>
        <Choice id="gender" label="Gender" options={GENDER} {...c} />
        <Choice id="hispanic_ethnicity" label="Are you Hispanic/Latino?" options={HISPANIC} {...c} />
        <Choice id="race" label="Race" options={RACE} {...c} />
        <Choice id="veteran_status" label="Veteran Status" options={VETERAN} {...c} />
        <Choice id="disability_status" label="Disability Status" options={DISABILITY} {...c} />
      </fieldset>
      <button type="submit" id="submit_app">Submit Application</button>
      <pre id="state">{JSON.stringify(state)}</pre>
    </form>
  );
}

createRoot(document.getElementById("root")).render(<App />);
