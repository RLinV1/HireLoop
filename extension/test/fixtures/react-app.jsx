// A React 18 application form in the style of a Greenhouse job board built
// with React: controlled inputs, react-select dropdowns (custom questions and
// EEO), a city combobox that filters as you type, a follow-up question that
// appears only after an answer, a cover letter textarea, a date typed as
// MM/DD/YYYY and client-side required checks. The form's React state is
// echoed in <pre id="state"> so a test can tell whether React saw a change.
// Bundled by test/browser/fixture-server.mjs; never part of the extension.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import Select from "react-select";

const YES_NO = [{ value: "1", label: "Yes" }, { value: "0", label: "No" }];
const CITIES = [
  "Stony Brook, New York, United States",
  "Stony Point, New York, United States",
  "Brooklyn, New York, United States",
  "Stonybrook, Ontario, Canada",
  "Austin, Texas, United States",
].map((c) => ({ value: c, label: c }));
const opts = (labels) => labels.map((l, i) => ({ value: String(i + 1), label: l }));

const GENDER = opts(["Male", "Female", "Decline To Self Identify"]);
const HISPANIC = opts(["Yes", "No", "Decline To Self Identify"]);
const RACE = opts(["American Indian or Alaskan Native", "Asian", "Black or African American", "Native Hawaiian or Other Pacific Islander", "White", "Two or More Races", "Decline To Self Identify"]);
const VETERAN = opts(["I am not a protected veteran", "I identify as one or more of the classifications of protected veteran", "I don't wish to answer"]);
const DISABILITY = opts(["Yes, I have a disability (or previously had a disability)", "No, I do not have a disability", "I do not want to answer"]);
const HEARD = opts(["LinkedIn", "Company website", "Referral", "Job board", "Other"]);

function Field({ id, label, required, children, error }) {
  return (
    <div className="field">
      <label id={`${id}-label`} htmlFor={id}>{label}{required ? <span className="asterisk"> *</span> : null}</label>
      {children}
      {error ? <p className="error" id={`${id}-error`}>{error}</p> : null}
    </div>
  );
}

function Text({ id, label, required, state, set, errors, type = "text", placeholder, textarea }) {
  const props = {
    id, name: id, value: state[id] || "", placeholder, "aria-required": required ? "true" : undefined,
    "aria-invalid": errors[id] ? "true" : undefined,
    onChange: (e) => set(id, e.target.value),
  };
  return (
    <Field id={id} label={label} required={required} error={errors[id]}>
      {textarea ? <textarea {...props} /> : <input type={type} {...props} />}
    </Field>
  );
}

function Choice({ id, label, required, options, state, set, errors }) {
  return (
    <Field id={id} label={label} required={required} error={errors[id]}>
      <Select
        inputId={id}
        name={id}
        classNamePrefix="select"
        aria-labelledby={`${id}-label`}
        aria-required={required ? "true" : undefined}
        options={options}
        value={options.find((o) => o.value === state[id]) || null}
        onChange={(o) => set(id, o ? o.value : "")}
        placeholder="Select..."
      />
    </Field>
  );
}

const REQUIRED = ["first_name", "last_name", "email", "resume", "q_auth", "q_sponsor", "q_salary", "q_prior"];

function App() {
  const [state, setState] = useState({});
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const set = (k, v) => setState((s) => ({ ...s, [k]: v }));
  const common = { state, set, errors };

  function onSubmit(e) {
    e.preventDefault();
    const missing = {};
    for (const k of REQUIRED.concat(state.q_auth === "1" ? ["q_adult"] : [])) if (!state[k]) missing[k] = "This field is required.";
    setErrors(missing);
    if (!Object.keys(missing).length) {
      window.__submitted = true;
      setSubmitted(true);
    }
  }

  if (submitted) return <p id="thanks">Thank you for applying.</p>;
  return (
    <form id="application-form" onSubmit={onSubmit} noValidate>
      <h1 className="job-title">Platform Engineer</h1>
      <div className="company">Initech</div>
      <Text id="first_name" label="First Name" required {...common} />
      <Text id="last_name" label="Last Name" required {...common} />
      <Text id="preferred_name" label="Preferred First Name" {...common} />
      <Text id="email" label="Email" required type="email" {...common} />
      <Text id="phone" label="Phone" type="tel" {...common} />
      <Field id="candidate-location" label="Location (City)">
        <Select inputId="candidate-location" classNamePrefix="select" aria-labelledby="candidate-location-label"
          options={CITIES} value={CITIES.find((o) => o.value === state.location) || null}
          onChange={(o) => set("location", o ? o.value : "")} placeholder="Start typing..." />
      </Field>
      <Field id="resume" label="Resume/CV" required error={errors.resume}>
        <button type="button" onClick={() => document.getElementById("resume").click()}>Attach</button>
        <input id="resume" type="file" accept=".pdf,.doc,.docx,.txt,.rtf" style={{ display: "none" }}
          onChange={(e) => set("resume", e.target.files[0] ? e.target.files[0].name : "")} />
        {state.resume ? <span className="filename">{state.resume}</span> : null}
      </Field>
      <Text id="cover_letter_text" label="Cover Letter" textarea {...common} />
      <Text id="q_why" label="Why do you want to work at Initech?" textarea {...common} />
      <Text id="q_linkedin" label="LinkedIn Profile" {...common} />
      <Text id="q_website" label="Website" {...common} />
      <Choice id="q_auth" label="Are you legally authorized to work in the United States?" required options={YES_NO} {...common} />
      {state.q_auth === "1" ? <Choice id="q_adult" label="Are you 18 years of age or older?" required options={YES_NO} {...common} /> : null}
      <Choice id="q_sponsor" label="Will you now or in the future require sponsorship for employment visa status (e.g. H-1B visa status)?" required options={YES_NO} {...common} />
      <Choice id="q_prior" label="Have you ever worked for Initech before?" required options={YES_NO} {...common} />
      <Choice id="q_heard" label="How did you hear about this job?" options={HEARD} {...common} />
      <Text id="q_salary" label="What are your salary expectations for this role?" required {...common} />
      <Text id="q_start" label="Earliest start date" placeholder="MM/DD/YYYY" {...common} />
      <fieldset>
        <legend>Voluntary Self-Identification</legend>
        <Choice id="gender" label="Gender" options={GENDER} {...common} />
        <Choice id="hispanic_ethnicity" label="Are you Hispanic/Latino?" options={HISPANIC} {...common} />
        {state.hispanic_ethnicity === "2" ? <Choice id="race" label="Please identify your race" options={RACE} {...common} /> : null}
        <Choice id="veteran_status" label="Veteran Status" options={VETERAN} {...common} />
        <Choice id="disability_status" label="Disability Status" options={DISABILITY} {...common} />
      </fieldset>
      <div className="field">
        <label><input type="checkbox" id="gdpr" checked={Boolean(state.gdpr)} onChange={(e) => set("gdpr", e.target.checked)} /> I consent to the processing of my personal data</label>
      </div>
      <button type="submit" id="submit_app">Submit Application</button>
      <pre id="state">{JSON.stringify(state)}</pre>
    </form>
  );
}

createRoot(document.getElementById("root")).render(<App />);
