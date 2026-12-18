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

const TIMES = {
  r: [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541],
  b: [250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520],
};
const PAGE = { w: 612, h: 792, margin: 36 };
const FONTS = { r: "F1", b: "F2", i: "F3" };
const WIN_ANSI = { "\u2022": "\\225", "\u2013": "\\226" };

function textWidth(font, size, text) {
  let w = 0;
  for (const ch of text) w += ch === "\u2022" ? 350 : (TIMES[font === "i" ? "r" : font][ch.charCodeAt(0) - 32] ?? 500);
  return (w * size) / 1000;
}

/**
 * A one-page resume PDF in the layout of Jake's Resume (the popular one-page
 * LaTeX template), made with no browser and no library so every run gives the
 * same bytes. Rows are { name }, { contact }, { head }, { segs, right },
 * { bullet } and { gap }; segs are [font, text] with font r, b or i. Text is
 * real, selectable and in reading order.
 */
export function resumePdf(rows) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[\u2022\u2013]/g, (c) => WIN_ANSI[c]);
  const left = PAGE.margin;
  const right = PAGE.w - PAGE.margin;
  const ops = [];
  let y = PAGE.h - PAGE.margin;
  const put = (x, font, size, text) => ops.push(`BT /${FONTS[font]} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${esc(text)}) Tj ET`);
  const fit = (font, size, text, room) => {
    if (textWidth(font, size, text) > room) throw new Error(`Resume line too long: ${text}`);
  };
  for (const row of rows) {
    if (row.gap) y -= row.gap;
    else if (row.name) {
      y -= 20;
      put((PAGE.w - textWidth("b", 22, row.name)) / 2, "b", 22, row.name);
      y -= 4;
    } else if (row.contact) {
      y -= 9;
      fit("r", 9, row.contact, right - left);
      put((PAGE.w - textWidth("r", 9, row.contact)) / 2, "r", 9, row.contact);
      y -= 4;
    } else if (row.head) {
      y -= 22;
      put(left, "b", 12, row.head.toUpperCase());
      y -= 3;
      ops.push(`0.5 w ${left} ${y.toFixed(2)} m ${right} ${y.toFixed(2)} l S`);
      y -= 1;
    } else if (row.bullet) {
      y -= 12.5;
      fit("r", 9.5, row.bullet, right - left - 26);
      put(left + 12, "r", 9.5, "\u2022");
      put(left + 22, "r", 9.5, row.bullet);
    } else {
      y -= 12.5;
      let x = left;
      for (const [font, text] of row.segs) {
        put(x, font, 10, text);
        x += textWidth(font, 10, text);
      }
      if (row.right) {
        const room = right - textWidth("r", 10, row.right) - x;
        if (room < 6) throw new Error(`Resume row too long: ${row.segs.map((s) => s[1]).join("")}`);
        put(right - textWidth("r", 10, row.right), "r", 10, row.right);
      }
    }
  }
  if (y < PAGE.margin) throw new Error("Resume is longer than one page");
  const stream = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>",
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
  const B = (t) => ["b", t];
  const R = (t) => ["r", t];
  const I = (t) => ["i", t];
  const pdf = resumePdf([
    { name: `${person.first} ${person.middle} ${person.last}` },
    { contact: [person.phone, person.email, person.linkedin, person.github].map((v) => v.replace("https://", "")).join(" | ") },
    { head: "Education" },
    { segs: [B("Stony Brook University")], right: "Stony Brook, NY" },
    { segs: [I("B.S. in Computer Science, GPA: 3.7")], right: "Sep 2023 \u2013 May 2027 (expected)" },
    { bullet: "Relevant coursework: Algorithms, Data Structures, Databases, Operating Systems, Computer Networks, Machine Learning." },
    { bullet: "Dean's List, four semesters. Member of the Honors College." },
    { head: "Experience" },
    { segs: [B("Globex Corporation")], right: "New York, NY" },
    { segs: [I("Software Engineering Intern")], right: "Jun 2026 \u2013 Present" },
    { bullet: "Built a Python billing service that handles 2 million invoices a month." },
    { bullet: "Cut p95 API latency from 900 ms to 250 ms with Postgres indexes." },
    { bullet: "Moved CI to Docker and GitHub Actions, which cut build time by 40 percent." },
    { bullet: "Wrote unit and integration tests that raised coverage of the billing code from 55 to 85 percent." },
    { gap: 7 },
    { segs: [B("Stony Brook University")], right: "Stony Brook, NY" },
    { segs: [I("Teaching Assistant, Data Structures")], right: "Jan 2025 \u2013 May 2026" },
    { bullet: "Ran weekly labs on data structures for 40 students." },
    { bullet: "Graded assignments and held weekly office hours for the course." },
    { bullet: "Wrote practice problems on trees and graphs that the whole section of 120 students used for exams." },
    { gap: 7 },
    { segs: [B("Division of Information Technology, Stony Brook University")], right: "Stony Brook, NY" },
    { segs: [I("Student Help Desk Technician")], right: "Jun 2024 \u2013 Aug 2024" },
    { bullet: "Answered about 25 support requests a week for student laptops, Wi-Fi and accounts." },
    { bullet: "Wrote a Python script that sorted the ticket backlog by topic and cut the wait for a reply by 30 percent." },
    { bullet: "Wrote step-by-step guides for the ten most common problems, which the help desk still hands out." },
    { head: "Projects" },
    { segs: [B("Trail Notes"), R(" | "), I("Python, FastAPI, PostgreSQL, React, TypeScript, Docker")], right: "Jan 2026 \u2013 Present" },
    { bullet: "Built a hiking journal app with photo uploads and offline-friendly search for about 200 users." },
    { bullet: "Added full-text search over trail names and notes with Postgres." },
    { bullet: "Set up GitHub Actions to run tests and build the Docker image on every pull request." },
    { gap: 7 },
    { segs: [B("Campus Rides"), R(" | "), I("TypeScript, Node.js, Redis, Docker")], right: "Sep 2025 \u2013 Dec 2025" },
    { bullet: "Matched student drivers and riders in real time with Redis queues and WebSockets." },
    { bullet: "Shipped tested containers with GitHub Actions for every pull request." },
    { bullet: "Cut the time to match a rider with a driver from 40 seconds to under 5." },
    { gap: 7 },
    { segs: [B("Study Buddy"), R(" | "), I("Java, SQL, JavaScript")], right: "Jan 2025 \u2013 May 2025" },
    { bullet: "Built a course project that pairs students into study groups by class and free hours." },
    { bullet: "Designed the SQL schema and wrote 30 unit tests for the matching rules." },
    { bullet: "Presented the project to a class of 60 and a panel of two professors." },
    { head: "Leadership & Activities" },
    { segs: [B("Stony Brook Computing Society"), R(" | "), I("Treasurer")], right: "Sep 2025 \u2013 Present" },
    { bullet: "Managed a $4,000 budget and booked rooms and food for 12 events a year." },
    { segs: [B("HackStony"), R(" | "), I("Second place, 36-hour hackathon")], right: "Oct 2025" },
    { bullet: "Led a team of four that built a bus-arrival tracker with a Python API and a React map." },
    { head: "Technical Skills" },
    { segs: [B("Languages: "), R("Python, TypeScript, JavaScript, Java, SQL, Bash")] },
    { segs: [B("Frameworks: "), R("FastAPI, React, Node.js, Express")] },
    { segs: [B("Developer Tools: "), R("Docker, AWS, Git, GitHub Actions, Linux, PostgreSQL, Redis")] },
    { segs: [B("Libraries: "), R("SQLAlchemy, pytest, Jest, Playwright")] },
  ]);
  const form = new FormData();
  form.append("file", new Blob([pdf], { type: "application/pdf" }), "Jordan_Rivera_Resume.pdf");
  // A confirmed (empty) reading: the upload saves the file without asking a model.
  form.append("reading", JSON.stringify({ entries: [], skills: [], read_by: "parser" }));
  const uploaded = await api.call(`/applicants/${id}/resumes`, { method: "POST", form });
  return { id, pdf, resume: uploaded.data };
}
