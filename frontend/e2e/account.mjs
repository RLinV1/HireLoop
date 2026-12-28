import { randomBytes } from "node:crypto";

const API = process.env.API_URL ?? "http://127.0.0.1:8000";

const ENTRIES = [
  {
    section: "experience",
    title: "Software Engineer",
    organization: "Northwind Labs",
    location: "New York, NY",
    start_month: "2025-06",
    end_kind: "present",
    bullets: [
      "Built Python and Kotlin services on PostgreSQL that serve 2 million requests a day",
      "Cut deploy time from 40 minutes to 6 with Docker and GitHub Actions",
    ],
  },
  {
    section: "experience",
    title: "Backend Intern",
    organization: "Initrode",
    location: "Boston, MA",
    start_month: "2024-06",
    end_month: "2024-08",
    end_kind: "month",
    bullets: ["Wrote a REST API in Python with 95% test coverage"],
  },
  {
    section: "projects",
    title: "Trail Finder",
    start_month: "2024-01",
    end_month: "2024-05",
    end_kind: "month",
    tools: ["React", "TypeScript"],
    bullets: ["Mapped 300 hiking trails with offline search"],
  },
  {
    section: "education",
    title: "Stony Brook University",
    degree: "B.S.",
    field_of_study: "Computer Science",
    start_month: "2021-09",
    end_month: "2025-05",
    end_kind: "month",
    gpa: 3.8,
    gpa_scale: 4,
  },
];

export class Account {
  constructor(email, password) {
    this.email = email ?? `tour-${randomBytes(6).toString("hex")}@example.com`;
    this.password = password ?? `Tour-${randomBytes(12).toString("hex")}`;
  }

  async call(method, path, body) {
    const form = body instanceof FormData;
    const response = await fetch(API + path, {
      method,
      headers: {
        ...(this.token && { Authorization: `Bearer ${this.token}` }),
        ...(body && !form && { "Content-Type": "application/json" }),
      },
      body: form ? body : body && JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok)
      throw new Error(`${method} ${path}: ${response.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  }

  mine(method, path, body) {
    return this.call(method, `/applicants/${this.id}${path}`, body);
  }

  async create() {
    const made = await this.call("POST", "/auth/signup", {
      name: "Riley Tester",
      firstName: "Riley",
      lastName: "Tester",
      email: this.email,
      password: this.password,
      accountType: "applicant",
    });
    this.id = made.id;
    return this.signIn();
  }

  async signIn() {
    const session = await this.call("POST", "/autofill/session", {
      email: this.email,
      password: this.password,
    });
    this.token = session.access_token;
    return this;
  }

  async fill(resume) {
    for (const entry of ENTRIES) await this.mine("POST", "/bank/entries", entry);
    for (const name of ["Python", "Kotlin", "PostgreSQL", "Docker", "React"])
      await this.mine("POST", "/bank/skills", { name });
    this.resume = (await this.mine("POST", "/built-resumes", { name: "Backend Resume" })).id;
    const file = new FormData();
    file.append("file", new Blob([resume], { type: "application/pdf" }), "Riley Tester.pdf");
    await this.mine("POST", "/resumes", file);
    this.upload = (await this.mine("GET", "/resumes"))[0].id;
    await this.mine("POST", "/letters", {
      name: "Acmeworks letter",
      text: "Dear Hiring Manager,\n\nI build Python services.\n\nSincerely,\nRiley Tester",
    });
    await this.call("POST", "/site-accounts", {
      site: "https://acme.wd5.myworkdayjobs.com/careers",
      label: "Acme",
      login: this.email,
    });
    await this.mine("PUT", "/auto-apply/settings", {
      submit_for_me: true,
      tick_terms: true,
      swipe_deck: true,
      create_account_for_me: true,
      submit_without_review: false,
    });
    const matches = await this.mine("GET", "/auto-apply/matches?size=50");
    this.company = (await this.call("GET", "/companies?q=Acmeworks")).companies[0].key;
    this.jobs = matches.map((one) => one.id);
    const stages = ["applied", "interviewing", "rejected", "offer"];
    for (const [at, stage] of stages.entries()) {
      await this.mine("POST", "/applications", { job_id: this.jobs[at] });
      await this.mine("PUT", `/applications/${this.jobs[at]}/stage`, {
        stage,
        applied_on: new Date(Date.now() - 20 * 86_400_000).toISOString().slice(0, 10),
      });
    }
    await this.mine("POST", "/sent-resumes", {
      uploaded_resume_id: this.upload,
      job_posting_id: this.jobs[1],
    });
    for (const at of [4, 6, 7]) await this.mine("POST", "/applications", { job_id: this.jobs[at] });
    const waiting = `/applications/${this.jobs[4]}`;
    await this.mine("PUT", `${waiting}/questions`, {
      questions: [
        { name: "why", label: "Why do you want to work here?", required: true, max_length: 2000 },
        { name: "proud", label: "Which project are you proud of?", required: true },
      ],
    });
    await this.mine("PUT", `${waiting}/fill`, { state: "needs_you", ticked: ["Privacy Policy"] });
    return this;
  }
}
