// Helpers for the end-to-end run against a real HireLoop stack
// (selfhost/docker-compose.yml): make an applicant through the API, save a
// full profile, Application answers, an experience bank and a resume PDF.
// Everything goes through the same public routes the web app uses.

export const PERSON = {
  first: "Jordan",
  middle: "Avery",
  last: "Rivera",
  email: "", // set per run, so reruns never collide
  password: "Correct-horse-battery-9",
  phone: "(631) 555-0142",
  location: "Stony Brook, NY",
  linkedin: "https://www.linkedin.com/in/jordan-rivera-e2e",
  github: "https://github.com/jordan-rivera-e2e",
  portfolio: "https://jordanrivera.dev",
  headline: "Backend engineer",
};

export const ANSWERS = {
  work_authorized_us: "yes",
  needs_sponsorship: "no",
  work_authorization_status: "us_citizen",
  gender: "female",
  hispanic_latino: "yes",
  race: "white",
  veteran_status: "not_veteran",
  disability_status: "declined",
  age_18_or_over: "yes",
  willing_to_relocate: "yes",
  onsite_ok: "yes",
  address_line1: "12 Harbor Road",
  postal_code: "11790",
  how_heard: "LinkedIn",
  earliest_start: "2027-06-07",
  expected_hourly_pay: 42,
  pronouns: "she_her",
  languages: ["English", "Spanish"],
};

export const ENTRIES = [
  {
    section: "experience", title: "Software Engineering Intern", organization: "Globex Corporation", location: "New York, NY",
    start_month: "2026-06", end_kind: "present",
    bullets: ["Built a Python billing service that handles 2 million invoices a month", "Cut p95 API latency from 900 ms to 250 ms with Postgres indexes"],
  },
  {
    section: "experience", title: "Teaching Assistant", organization: "Stony Brook University", start_month: "2025-01", end_month: "2026-05", end_kind: "month",
    bullets: ["Ran weekly labs on data structures for 40 students"],
  },
  {
    section: "education", title: "Stony Brook University", degree: "B.S.", field_of_study: "Computer Science", gpa: 3.7,
    start_month: "2023-09", end_month: "2027-05", end_kind: "expected",
  },
];

export const SKILLS = ["Python", "PostgreSQL", "TypeScript", "Docker"];

/** A one-page PDF whose text a PDF reader can extract. */
export function resumePdf(lines) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = ["BT", "/F1 12 Tf", "14 TL", "72 720 Td", ...lines.map((l) => `(${esc(l)}) Tj T*`), "ET"].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export class Api {
  constructor(base) {
    this.base = base.replace(/\/+$/, "");
    this.token = null;
  }

  async call(path, { method = "GET", body, form, token = this.token, expect } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${this.base}${path}`, { method, headers, body: payload });
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (expect !== undefined ? res.status !== expect : !res.ok) {
      throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 400)}`);
    }
    return { status: res.status, data };
  }

  async signUp(person) {
    return this.call("/auth/signup", {
      method: "POST",
      body: { name: `${person.first} ${person.last}`, firstName: person.first, middleName: person.middle, lastName: person.last, email: person.email, password: person.password, account_type: "applicant" },
      expect: 201,
    });
  }

  async signIn(email, password) {
    const { data } = await this.call("/autofill/session", { method: "POST", body: { email, password }, token: null });
    this.token = data.access_token;
    return data;
  }
}

export async function confirmEmail(mailpit, email) {
  for (let n = 0; n < 20; n++) {
    const { messages } = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (messages.length) {
      const { Text } = await (await fetch(`${mailpit}/api/v1/message/${messages[0].ID}`)).json();
      const link = /https?:\/\/[^\s)]+\/auth\/confirm\?[^\s)]+/.exec(Text);
      if (link) return fetch(link[0].replace("//localhost", "//127.0.0.1"));
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No confirmation email for ${email} in ${mailpit}`);
}

/** Makes the applicant and saves everything a form can ask. Answers their id. */
export async function seedApplicant(api, person = PERSON) {
  const created = await api.signUp(person);
  if (process.env.MAILPIT) await confirmEmail(process.env.MAILPIT, person.email);
  await api.signIn(person.email, person.password);
  const id = created.data.id;
  await api.call(`/applicants/${id}/profile`, {
    method: "PATCH",
    body: {
      phone_number: person.phone, location: person.location, linkedin_url: person.linkedin,
      github_url: person.github, portfolio_url: person.portfolio, headline: person.headline,
    },
  });
  await api.call(`/applicants/${id}/autofill-answers`, { method: "PATCH", body: ANSWERS });
  for (const entry of ENTRIES) await api.call(`/applicants/${id}/bank/entries`, { method: "POST", body: entry, expect: 201 });
  for (const name of SKILLS) await api.call(`/applicants/${id}/bank/skills`, { method: "POST", body: { name }, expect: 201 });
  // A resume header as a real one reads (full name, phone, place, links), so
  // the contact details the fill takes from it are right, and enough
  // experience that a job's ATS score isn't near zero on camera (live Ashby
  // take, 2026-12-12: the phone came out as the email's digits, the score 10).
  const pdf = resumePdf([
    `${person.first} ${person.middle} ${person.last}`,
    `${person.location} | ${person.phone} | ${person.email} | ${person.linkedin.replace("https://", "")}`,
    "EXPERIENCE",
    "Software Engineering Intern, Globex Corporation, May 2026 to present",
    "Built REST APIs in Python and FastAPI over PostgreSQL, serving 2 million requests a day.",
    "Wrote React and TypeScript features for the customer dashboard, with unit and end-to-end tests.",
    "Moved CI to Docker and GitHub Actions; cut build time by 40 percent.",
    "Teaching Assistant, Data Structures, Stony Brook University, 2025 to 2026",
    "EDUCATION",
    "B.S. Computer Science, Stony Brook University, expected May 2027, GPA 3.8",
    "SKILLS",
    "Python, Java, TypeScript, JavaScript, React, Node.js, SQL, PostgreSQL, Docker, AWS, Git, Linux, REST APIs",
  ]);
  const form = new FormData();
  form.append("file", new Blob([pdf], { type: "application/pdf" }), "Jordan_Rivera_Resume.pdf");
  // A confirmed (empty) reading: the upload saves the file without asking a model.
  form.append("reading", JSON.stringify({ entries: [], skills: [], read_by: "parser" }));
  const uploaded = await api.call(`/applicants/${id}/resumes`, { method: "POST", form });
  return { id, pdf, resume: uploaded.data };
}
