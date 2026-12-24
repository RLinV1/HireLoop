/**
 * The landing page's copy, from the team's marketing site (its site.ts and
 * home.ts). The testimonial is still the site's placeholder, written as
 * guidance, and stays hidden (`show`) until a real quote replaces it; the
 * layout stays intact. The feature animations' data is in feature-data.ts,
 * the application board's in board-data.ts.
 */

import { DESKTOP_PAGE } from "@/lib/auto-apply-desktop";

import { followedJob } from "./feature-data";
import { PRICING_LIVE } from "./pricing/live";

export const site = {
  name: "HireLoop",
  // The footer's sign-off and the title on a link's preview. For students:
  // the site's two-sided pitch to recruiters went while the business side is
  // hidden. **HireLoop sells quality, never volume** (the user's call,
  // 2026-11-20): it takes the busywork of applying off the student so their
  // time goes into making each application better, since applying to more
  // jobs does not get anyone hired. Competitors sell mass "spam" applying;
  // so no line here sells "apply to more jobs". "Apply to more jobs, with a
  // better resume for each." replaced this line for a day and was put back.
  tagline: "Your job search, without the busywork.",
  // The tagline, cut down for the home page's browser tab: a tab shows about
  // 30 characters, and the whole line ended at "without".
  tabTitle: "Job search, no busywork",
  primaryCta: { label: "Get started for free", href: "/signup" },
  login: { label: "Log in", href: "/login" },
  pricing: { label: "Pricing", href: "/pricing" },
  // The header's last link, to the Mac app's page (KAN-922), public before
  // the build too: the page says Coming soon until there is a file
  // (lib/auto-apply-desktop.ts).
  download: { label: "Download", href: DESKTOP_PAGE },
  // The footer's columns after Features, which lists features/catalog.ts
  // (footer.tsx). Three columns in all since 2026-11-23 (the user's call):
  // Resources went (none of its pages exists yet; its routes stay), and so
  // did Account (Log in and Sign up are in the header and the get started
  // section just above) and Product's "Overview", a second link to the
  // home page beside the logo. Pricing keeps a footer link, with Download,
  // the two pages that are neither a feature nor legal, while the page is
  // shown (pricing/live.ts, KAN-1044).
  footer: [
    {
      title: "Product",
      links: [
        ...(PRICING_LIVE ? [{ label: "Pricing", href: "/pricing" }] : []),
        { label: "Download", href: DESKTOP_PAGE },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms of Service", href: "/terms" },
      ],
    },
  ],
};

export const hero = {
  // The home hero's headline (2026-11-23, the team's call): what HireLoop
  // is, in a few seconds. It was `site.tagline`, "Your job search, without
  // the busywork.", a feeling that left a new visitor asking whether HireLoop
  // is an app, a job board or a service; What is HireLoop's "Your resume, your
  // job matches and every application, finally in one place." said what it
  // is, one section later, so the two merged here (the user's pick of three
  // options). Short, so it takes one or two lines at the display size; the
  // four pipeline cells under it show the "one place". The footer, the tab
  // and the share title keep `site.tagline`. Before that the rolling
  // "Stop ___ by hand." tagline read as a
  // template trope, and the user found the page AI-made.
  // "in one loop" since the Orbit revamp (2026-12-13, the user's pick of
  // the mockups): the hero's figure is the loop (the-loop.tsx), and the
  // logo is a loop too.
  title: "Your whole job search, in one loop.",
  // The promise, step by step, starting from what the student does first.
  // It doesn't say HireLoop applies or sends: Submit for Me presses Submit only
  // on a queued form with nothing left for the student (extension/src/content/submit.js).
  // It ends on why: the time HireLoop saves goes into each application's
  // quality, the headline's promise (the user's call, 2026-11-20). It opened
  // "HireLoop learns your experience", which was vague and sounded like a
  // model training on the student (the copy review, 2026-11-20).
  // Since 2026-11-23 it names the steps and carries "busywork", the
  // tagline's word, once; "You click Submit." went with it, to keep the
  // first screen short: Auto Apply's section says who submits.
  subtitle:
    "Tailor your resume, find the jobs that fit you and fill in applications, all in one app. HireLoop handles the busywork, so your time goes into making each application better.",
};

/**
 * The home page's get started section, just above the footer (closing-cta.tsx;
 * the user's ask, 2026-11-23). Short on purpose: a headline, one line and
 * the buttons. Both lines are the page's own pitch, quality and never
 * volume (the rule on `site.tagline`), as the hero's line ends: time goes
 * into making each application better. The line is the user's pick of
 * three (2026-11-23); "Create a free account and add your experience once.
 * HireLoop takes the retyping from there." was here first and did not sound
 * right to them ("takes the retyping from there" is not a thing people
 * say). Its claims: an account is free (every account is on Free:
 * pricing/data.ts), and the experience and profile a student sets up are
 * read by the resumes, the matches and the filled forms. Never "busywork"
 * again: that is the tagline's word.
 */
export const getStarted = {
  title: "Make your next application your best one",
  subtitle: "Free to start. Set up once, then spend your time on the applications that matter.",
};

/**
 * The home page's description for search results and link previews
 * (page.tsx, the root layout): what HireLoop is, in other words than the
 * hero's line, which a preview showed beside the hero's own words (the web
 * review, 2026-11-20). Each clause is a claim the app keeps; no promise of
 * replies or interviews. It opened "HireLoop is one place for your whole job
 * search", the features heading the user found off (2026-11-20).
 */
export const homeDescription =
  "One app for applying to jobs: tailor your resume to each posting, see the jobs that fit you, fill in applications five at a time and track every one.";

/**
 * The hiring systems the scraper reads company job boards from
 * (scraper/workit_scraper/providers/, PROVIDERS). Keep the two lists
 * the same: a name here is a claim that HireLoop reads it. Rippling, iCIMS,
 * Oracle, SmartRecruiters, Eightfold, Pinpoint, JazzHR and Jobvite are read
 * but not listed yet: each needs its logo file first. `logo` is a file in public/hiring-systems/, from the
 * company's own site or its GitHub organization: Google's favicon host had only 16-32px copies of
 * BambooHR's and Workday's, which looked blurry. The header's Features
 * menu names the first three.
 */
export const hiringSystems = [
  { name: "Greenhouse", logo: "/hiring-systems/greenhouse.png" },
  { name: "Lever", logo: "/hiring-systems/lever.png" },
  { name: "Ashby", logo: "/hiring-systems/ashby.png" },
  { name: "Workday", logo: "/hiring-systems/workday.png" },
  { name: "Workable", logo: "/hiring-systems/workable.svg" },
  { name: "BambooHR", logo: "/hiring-systems/bamboohr.png" },
  { name: "Recruitee", logo: "/hiring-systems/recruitee.png" },
] as const;

export const testimonial = {
  // Hidden until a real, approved quote replaces the placeholder: shown, it
  // read as an unfinished site on production. Never fill it with an
  // invented quote.
  show: false,
  quote:
    "A short, specific customer quote about an outcome goes here. “We cut X in half within a month” lands harder than general praise.",
  name: "Customer Name",
  role: "Role, Company",
};

/**
 * The common questions, shown on the Help Center's page until its guides
 * exist (resources/catalog.ts); the home page's FAQ held them until the user
 * took it off (KAN-923, 2026-11-19).
 * Each answer is a claim about the product: the jobs' source must match the
 * hiring-system list above, and who submits must match Submit for Me
 * (Settings > Auto Apply, on until turned off; extension/src/content/submit.js). Pricing is not set, so the cost answer says
 * no more than the header's "Get started for free".
 */
export const faqs = [
  {
    question: "What is HireLoop?",
    // "On one board" went: the Applications board is archived and the list
    // is the default view (KAN-256).
    answer:
      "HireLoop is a job search app for college students. It finds the internships and new-grad jobs that fit you, tailors your resume to each one, fills in the application, and keeps track of every job you save or apply to.",
  },
  {
    question: "Who is HireLoop for?",
    answer:
      "Students and recent graduates applying for internships and entry-level roles, especially anyone sending a lot of applications and losing track of them.",
  },
  {
    question: "Where do the jobs come from?",
    answer:
      "Straight from company job boards on the hiring systems companies use, such as Greenhouse, Lever, Ashby and Workday. Every job posting links to the company's own application.",
  },
  {
    question: "Does HireLoop apply without me?",
    answer:
      "It can. The Chrome extension fills in each queued form and, with Submit for Me on, presses Submit once nothing is left for you. A form with a CAPTCHA, an account to make or a question only you can answer waits for you. Turn Submit for Me off in Settings > Auto Apply to press every Submit yourself.",
  },
  {
    question: "How much does it cost?",
    answer: "Getting started is free. Sign up and you can search, tailor and track right away.",
  },
  {
    question: "How do I get started?",
    answer:
      "Sign up and upload a resume. HireLoop reads it into your experience bank and starts ranking jobs by how well you fit.",
  },
];

/** The applications section's heading (applications.tsx), as KAN-316 wrote it. */
export const applicationsSection = {
  // The feature's name, as in the Features menu: "For applicants" said
  // nothing once the whole site was for applicants.
  title: "Every application, from saved to signed.",
  // What the tracker keeps today (frontend/CLAUDE.md, the application
  // tracker): one list, each job's match score and the resume it went out
  // with. The board, a next step and a deadline per card are not built.
  subtitle:
    "Every role you save or apply to sits in one list, with its match score and, once you apply, the resume you sent.",
};

/**
 * Postings worth applying to (KAN-923), each with its company, its role and
 * its match strength in the app's own bands (`matchTier` in lib/match.ts, as
 * the Jobs page names them). The hero pipeline (hero-pipeline.tsx) shows the
 * first two that are not the followed job as saved jobs. Intern, new-grad
 * and co-op titles only, the roles HireLoop keeps, at real employers whose
 * company job boards the scraper reads (scraper/boards.csv). The scores are
 * made up; Stripe's is the followed job's.
 */
export const heroFits: { title: string; company: string; domain: string; score: number }[] = [
  { title: "Software Engineer Intern", company: "Datadog", domain: "datadoghq.com", score: 94 },
  { title: "Frontend Engineer Intern", company: "Figma", domain: "figma.com", score: 78 },
  {
    title: followedJob.title,
    company: followedJob.company,
    domain: followedJob.domain,
    score: followedJob.score,
  },
  { title: "Software Engineer, New Grad", company: "Ramp", domain: "ramp.com", score: 86 },
  { title: "Data Science Intern", company: "Databricks", domain: "databricks.com", score: 89 },
  { title: "Data Analyst Intern", company: "Duolingo", domain: "duolingo.com", score: 72 },
  { title: "Platform Engineer Intern", company: "DoorDash", domain: "doordash.com", score: 90 },
];

/**
 * The home page's logo strip under the hero (logo-strip.tsx, KAN-923): real
 * employers whose company job boards the scraper reads (scraper/boards.csv).
 * **Six fields, not tech alone** (the user's ask, 2026-11-21: all fourteen
 * were tech companies, so a student in nursing or finance saw nothing for
 * them): tech (the four the page's scenes name), finance, healthcare,
 * consumer, media, engineering and consulting, in an order where no two
 * from one field sit side by side. **Amazon is not here, though the user
 * asked for it**: Amazon runs its own careers site (amazon.jobs), which no
 * provider reads, so its name would be a false claim; its companies Twitch
 * and Zoox are on the list. Every name is a row of boards.csv; before
 * adding one, find it there (Disney is "The Walt Disney Company"). The
 * user turned down Target, Toyota, LEGO and NASA JPL, so show the user a
 * name before it goes in. Each is drawn as its favicon and
 * its name. "Thousands" is the number of boards
 * in boards.csv (about 5,000), as the hiring-systems copy says it. The line
 * says where the postings come from, not which roles (the user's call).
 * It says "careers pages", a student's own word for a company job board
 * (2026-11-21): to most people a "job board" is Indeed or LinkedIn, so
 * "from thousands of company job boards" could read as copied from those,
 * the opposite of the point. "Straight from" is the gain (no middleman);
 * "pulled fresh" was filler.
 */
export const logoStrip = {
  line: "Jobs straight from the careers pages of thousands of companies",
  employers: [
    { name: "Stripe", domain: "stripe.com" },
    { name: "Goldman Sachs", domain: "goldmansachs.com" },
    { name: "Mayo Clinic", domain: "mayoclinic.org" },
    { name: "Nike", domain: "nike.com" },
    { name: "Figma", domain: "figma.com" },
    { name: "Capital One", domain: "capitalone.com" },
    { name: "Pfizer", domain: "pfizer.com" },
    { name: "Disney", domain: "disney.com" },
    { name: "Spotify", domain: "spotify.com" },
    { name: "Visa", domain: "visa.com" },
    { name: "Johnson & Johnson", domain: "jnj.com" },
    { name: "SpaceX", domain: "spacex.com" },
    { name: "Datadog", domain: "datadoghq.com" },
    { name: "Accenture", domain: "accenture.com" },
    { name: "The New York Times", domain: "nytimes.com" },
  ],
};
