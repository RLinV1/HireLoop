// Auto Apply on live job postings, recorded. The unpacked extension, a
// stand-in HireLoop API that queues a few current public postings
// (Greenhouse, Lever, Ashby, picked at run time from their public job-board
// APIs) and a stand-in Auto Apply page running the web app's own client code.
// Start opens the postings in tabs and the extension fills them. Then each
// tab is shown filling again, beside the side panel, and scrolled through.
//
// Nothing is ever sent to a job site: every request to a non-local host other
// than GET, HEAD or OPTIONS (or a GraphQL query that only reads) is aborted,
// and the script never presses Submit. The run prints what it blocked.
//
//   CHROME_PATH=/path/to/chromium OUT=live-videos node test/browser/live-queue.mjs
//
// Needs ffmpeg. Writes OUT/queue.mp4, OUT/<n>-<board>.mp4 and OUT/all.mp4.
import { testCopy, launch, fillAndReview, extensionDir } from "./harness.mjs";
import { screencast } from "./screencast.mjs";
import { resumePdf } from "./stack.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { sampleData } = require("../helpers.js");
const OUT = path.resolve(process.env.OUT || "live-videos");
fs.mkdirSync(OUT, { recursive: true });

const API_PORT = 18785;
const WEB_PORT = 18787;
const WEB = `http://localhost:${WEB_PORT}`;
const PDF = resumePdf(["Sam Seeker", "sam@example.com | 631-555-0100 | Stony Brook, NY", "linkedin.com/in/sam | github.com/sam", "", "Experience", "Software Intern, Acme (2025 - present): built a billing service in Python and PostgreSQL", "Tutor, Library (2023 - 2024)", "", "Education", "Stony Brook University, B.S. Computer Science, expected May 2027, GPA 3.8", "", "Skills: Python, PostgreSQL, TypeScript, Docker"]);
const APPLICANT = sampleData().applicant_id;
const FIT = /software|engineer|developer|intern|new grad|backend|full.?stack/i;

async function getJson(url) {
  const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
const choose = (list) => list.find((j) => FIT.test(j.title)) || list[0];

async function greenhouse(token) {
  const { jobs } = await getJson(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`);
  if (!jobs?.length) throw new Error("no jobs");
  const board = await getJson(`https://boards-api.greenhouse.io/v1/boards/${token}`).catch(() => ({}));
  const j = choose(jobs);
  return { board: "greenhouse", title: j.title, company: board.name || token, form_url: `https://job-boards.greenhouse.io/${token}/jobs/${j.id}` };
}
async function lever(company) {
  const jobs = await getJson(`https://api.lever.co/v0/postings/${company}?mode=json&limit=100`);
  if (!jobs?.length) throw new Error("no jobs");
  const j = choose(jobs.map((x) => ({ ...x, title: x.text })));
  return { board: "lever", title: j.title, company, form_url: j.applyUrl || `${j.hostedUrl}/apply` };
}
async function ashby(org) {
  const { jobs } = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${org}`);
  const listed = (jobs || []).filter((j) => j.isListed !== false);
  if (!listed.length) throw new Error("no jobs");
  const j = choose(listed);
  return { board: "ashby", title: j.title, company: org, form_url: j.applyUrl || `${j.jobUrl}/application` };
}
async function smartrecruiters(company) {
  const { content } = await getJson(`https://api.smartrecruiters.com/v1/companies/${company}/postings?limit=50`);
  if (!content?.length) throw new Error("no jobs");
  const j = choose(content.map((x) => ({ ...x, title: x.name })));
  const uuid = j.uuid || j.id;
  return { board: "smartrecruiters", title: j.title, company: j.company?.name || company, form_url: `https://jobs.smartrecruiters.com/oneclick-ui/company/${company}/publication/${uuid}?dcr_ci=${company}` };
}
async function workday(site) {
  const [host, tenant, board] = site.split("|");
  const r = await fetch(`https://${host}/wday/cxs/${tenant}/${board}/jobs`, {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "software engineer" }), signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`${r.status}`);
  const { jobPostings } = await r.json();
  if (!jobPostings?.length) throw new Error("no jobs");
  const j = choose(jobPostings);
  return { board: "workday", title: j.title, company: tenant, form_url: `https://${host}/en-US/${board}${j.externalPath}/apply` };
}
async function first(fn, names) {
  for (const n of names) {
    try {
      return await fn(n);
    } catch (e) {
      console.log(`# skip ${fn.name}/${n}: ${e.message}`);
    }
  }
  return null;
}

const picked = [
  await first(greenhouse, ["discord", "figma", "robinhood", "dropbox", "gitlab", "airbnb"]),
  await first(lever, ["palantir", "spotify", "plaid", "mistral", "zoox"]),
  await first(ashby, ["ramp", "notion", "linear", "openai", "vercel"]),
  await first(smartrecruiters, ["Visa", "BoschGroup", "ServiceNow", "Ubisoft2", "experian"]),
  await first(workday, ["nvidia.wd5.myworkdayjobs.com|nvidia|NVIDIAExternalCareerSite", "salesforce.wd12.myworkdayjobs.com|salesforce|External_Career_Site", "adobe.wd5.myworkdayjobs.com|adobe|external_experienced"]),
].filter(Boolean).filter((j) => !process.env.BOARDS || process.env.BOARDS.split(",").includes(j.board));
// NO_RESUME=1: the applicant has no resume, so no file is attached (to see
// whether a job site's own resume handling changes the other fields).
const NO_RESUME = process.env.NO_RESUME === "1";
if (!picked.length) throw new Error("no live postings found");
const JOBS = picked.map((j, i) => ({ ...j, n: i + 1, id: `00000000-0000-4000-8000-0000000020${String(i + 1).padStart(2, "0")}`, apply_url: j.form_url, stage: "queued" }));
const byId = new Map(JOBS.map((j) => [j.id, j]));
for (const j of JOBS) console.log(`# job ${j.n}: ${j.board} | ${j.company} | ${j.title} | ${j.form_url}`);

const seen = [];
const drafts = [];
const json = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const application = (j) => ({ job_id: j.id, stage: j.stage, job: { id: j.id, title: j.title, company: j.company, apply_url: j.apply_url, form_url: j.form_url } });

const api = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const auth = req.headers.authorization || "";
    seen.push({ method: req.method, url: req.url, body });
    const data = sampleData();
    // The answers a real applicant saves on My Profile > Application answers.
    Object.assign(data.answers, {
      languages: ["English", "Mandarin"], how_heard: "LinkedIn", willing_to_relocate: "yes", onsite_ok: "yes",
      work_authorization_status: "us_citizen", citizenship_countries: ["United States"], security_clearance: "none",
      transgender: "declined", sexual_orientation: "declined", accept_posted_pay: "yes", x_url: null,
      location_preferences: ["New York, NY", "San Francisco, CA"], relatives_at: [], non_compete: "no", pending_offers: [],
    });
    if (NO_RESUME) data.resume = null;
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/autofill/config") return json(res, 200, { service: "workit-autofill", version: 1, web_url: WEB, sign_in: ["password"] });
    if (url.pathname === "/autofill/session" && req.method === "POST") {
      const { email, password } = JSON.parse(body);
      if (email === "sam@example.com" && password === "correct horse") return json(res, 200, { access_token: "access-1", refresh_token: "refresh-1", expires_at: Math.floor(Date.now() / 1000) + 3600, email });
      return json(res, 401, { detail: "Wrong email or password." });
    }
    if (auth !== "Bearer access-1") return json(res, 401, { detail: "Not authenticated." });
    if (url.pathname === "/autofill/me") return json(res, 200, data);
    if (NO_RESUME && url.pathname.startsWith("/autofill/resumes")) return json(res, 200, { resumes: [], picked: null, job_posting_id: null });
    if (data.resume && url.pathname === `/autofill/resumes/uploaded/${data.resume.id}/file`) { res.writeHead(200, { "Content-Type": "application/pdf" }); return res.end(PDF); }
    if (url.pathname === "/autofill/resumes") {
      const starred = { kind: "uploaded", id: data.resume.id, name: data.resume.filename, starred: true, tailored_here: false, view_url: `${WEB}/resumes/uploaded/${data.resume.id}` };
      return json(res, 200, { resumes: [starred], picked: starred, job_posting_id: null });
    }
    if (url.pathname === "/site-accounts/sign-in") return json(res, 200, []);
    if (url.pathname === "/site-accounts/for-page") return json(res, 404, { detail: "No account is made in this test run." });
    // A stand-in model: each written question gets its own placeholder answer, numbered, so the video shows each one matched.
    if (url.pathname === "/autofill/ai") return json(res, 200, { writer: "local", local: true, claude: false, drafts_left: 99 });
    if (url.pathname === "/autofill/draft" && req.method === "POST") {
      const { question } = JSON.parse(body);
      drafts.push(question);
      const short = String(question).replace(/\s+/g, " ").trim().slice(0, 70);
      return json(res, 200, { answer: `[Test answer ${drafts.length}] HireLoop test answer for: "${short}"`, missing: [], placeholders: [], uses_left: 99 });
    }
    if (url.pathname === "/autofill/ats-score" && req.method === "POST") {
      const sent = JSON.parse(body);
      return json(res, 200, { score: 71, resume_kind: "uploaded", resume_id: data.resume?.id || null, resume_name: data.resume?.filename || null, job_posting_id: null, job_title: sent.title,
        checks: [], keywords_from: "rules", refined: false, refine_note: null, keywords: [{ keyword: "Python", kind: "required", found: true }, { keyword: "SQL", kind: "required", found: true }] });
    }
    const base = `/applicants/${APPLICANT}`;
    if (url.pathname === `${base}/gmail/notify` && req.method === "POST") return json(res, 200, { sent: false });
    if (url.pathname === `${base}/applications/next` && req.method === "GET") {
      const skip = url.searchParams.getAll("skip");
      const next = JOBS.find((j) => !skip.includes(j.id) && j.stage === "queued");
      return json(res, 200, next ? application(next) : null);
    }
    const one = new RegExp(`^${base}/applications/([0-9a-f-]{36})/(fill|finish)$`).exec(url.pathname);
    const j = one && byId.get(one[1]);
    if (j && one[2] === "fill" && req.method === "PUT") {
      const { state } = JSON.parse(body);
      j.fill = state;
      j.stage = state === "ready" ? "queued" : "needs_you";
      return json(res, 200, { stage: j.stage });
    }
    if (j && one[2] === "finish" && req.method === "POST") {
      const { outcome } = JSON.parse(body);
      j.finish = outcome;
      j.stage = { submitted: "applied", failed: "failed", closed: "closed", skipped: "skipped" }[outcome] || j.stage;
      return json(res, 200, application(j));
    }
    return json(res, 404, { detail: "Not Found" });
  });
});

async function webAppClient() {
  const esbuild = await import("esbuild");
  const lib = path.resolve(extensionDir, "../frontend/src/lib/autofill-extension.ts");
  const out = await esbuild.build({
    stdin: { contents: `import * as lib from ${JSON.stringify(lib)}; window.webApp = lib;`, resolveDir: extensionDir, loader: "js" },
    bundle: true, write: false, format: "iife",
    nodePaths: [path.join(extensionDir, "node_modules")],
    define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_EXTENSION_INSTALL_URL": '""' },
    logLevel: "silent",
  });
  return out.outputFiles[0].text;
}
const client = await webAppClient();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rows = JOBS.map((j) => `<tr data-job="${j.id}"><td>${esc(j.company)}</td><td>${esc(j.title)}</td><td>${esc(j.board)}</td><td class="state">Queued</td></tr>`).join("");
const web = http.createServer((req, res) => {
  if (new URL(req.url, "http://x").pathname !== "/auto-apply") { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><html><head><title>Auto Apply - HireLoop (test run)</title><style>
body{font:16px system-ui,sans-serif;margin:40px;color:#1d1d2b}h1{margin:0 0 4px}p{color:#555;margin:0 0 24px}
table{border-collapse:collapse;width:100%}td,th{padding:12px 14px;border-bottom:1px solid #e4e4ee;text-align:left}
th{color:#666;font-weight:600;font-size:14px}.state{font-weight:600}button{background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:12px 22px;font-size:16px;margin-bottom:24px}
</style></head><body><h1>Auto Apply</h1><p>Test run on live postings. The extension fills each form; Submit is never pressed and every send to the job sites is blocked.</p>
<button id="start">Start</button><table><tr><th>Company</th><th>Role</th><th>Board</th><th>State</th></tr>${rows}</table>
<script>${client}</script><script>
const NAMES={filling:"Filling…",ready:"Ready for you",needs_you:"Needs you",failed:"Failed",applied:"Applied"};
document.getElementById("start").onclick=()=>window.webApp.openNextApplication().then(r=>window.started=r);
function ask(message){return new Promise(res=>{const id="s"+Math.random();const t=setTimeout(()=>res(),3000);
addEventListener("message",function on(e){if(e.data&&e.data.hireloop==="reply"&&e.data.id===id){clearTimeout(t);removeEventListener("message",on);res(e.data.answer);}});
postMessage({hireloop:"request",id,message},location.origin);});}
setInterval(async()=>{const s=await ask({type:"run/status"});if(!s||!s.jobs)return;for(const t of s.jobs){const td=document.querySelector('tr[data-job="'+t.jobId+'"] .state');if(td)td.textContent=NAMES[t.state]||t.state;}},700);
</script></body></html>`);
});
await new Promise((r) => api.listen(API_PORT, "127.0.0.1", r));
await new Promise((r) => web.listen(WEB_PORT, "localhost", r));

const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", "https://*/*"], { openPanel: true });
const { context, worker, extensionId } = await launch(copy, work, { video: true, autoDraft: true });

function isGraphqlRead(req) {
  if (req.method() !== "POST" || !/graphql/i.test(req.url())) return false;
  try {
    return [JSON.parse(req.postData() || "")].flat().every((op) => typeof op.query === "string" && /^\s*query\b/.test(op.query));
  } catch { return false; }
}
const blocked = [];
const uploads = [];
// A file upload to storage (Greenhouse puts the resume in S3 the moment it is
// picked) is answered here as if it worked and never leaves the browser; the
// run records how big it was and whether it held the resume PDF's bytes.
const STORAGE = /\.(amazonaws\.com|storage\.googleapis\.com|blob\.core\.windows\.net)(\/|$)/;
// An upload answered here never goes over the network, so the browser never
// reports its progress; Greenhouse moves its resume bar only on that report
// and shows the file once it reaches 100%. Report it once the answer comes.
await context.addInitScript(() => {
  const STORE = /\.(amazonaws\.com|storage\.googleapis\.com|blob\.core\.windows\.net)(\/|$)/;
  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { this.__hlUrl = String(url); return open.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (body) {
    if (STORE.test(new URL(this.__hlUrl || "", location.href).host)) {
      this.addEventListener("readystatechange", () => {
        if (this.readyState !== 4) return;
        const size = (body && body.size) || 1;
        const e = new ProgressEvent("progress", { lengthComputable: true, loaded: size, total: size });
        if (this.upload.onprogress) this.upload.onprogress(e); else this.upload.dispatchEvent(e);
      });
    }
    return send.call(this, body);
  };
});
await context.route("**/*", (route) => {
  const req = route.request();
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(req.url()) || req.url().startsWith("chrome-extension://");
  // The test upload address given to Ashby has no real bucket behind it:
  // its preflight is answered here too.
  if (req.method() === "OPTIONS" && /^https:\/\/hireloop-test-uploads\./.test(req.url())) {
    return route.fulfill({ status: 200, headers: {
      "access-control-allow-origin": req.headers().origin || "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "POST, PUT",
      "access-control-allow-headers": req.headers()["access-control-request-headers"] || "*",
    }, body: "" });
  }
  if (!local && !["GET", "HEAD", "OPTIONS"].includes(req.method()) && !isGraphqlRead(req)) {
    const host = new URL(req.url()).host;
    if (STORAGE.test(host) && ["POST", "PUT"].includes(req.method())) {
      const raw = req.postDataBuffer() || Buffer.alloc(0);
      const pdfAt = raw.indexOf(PDF.subarray(0, 200));
      const text = raw.toString("latin1");
      const key = (/name="key"\r\n\r\n([^\r]+)/.exec(text) || [])[1] || "resume.pdf";
      const status = (/name="success_action_status"\r\n\r\n(\d+)/.exec(text) || [])[1];
      uploads.push({ host, method: req.method(), bytes: raw.length, holdsResume: pdfAt >= 0 && raw.includes(PDF), key, at: Date.now() });
      console.log(`# ${new Date().toISOString().slice(11, 23)} upload to ${host} caught`);
      blocked.push(`${req.method()} ${req.url().slice(0, 100)} (upload caught here, ${raw.length} bytes, resume PDF inside: ${raw.includes(PDF)})`);
      // The page reads the answer across origins, so it needs the headers
      // storage would send; without them the page's upload never finishes and
      // its resume box shows an empty progress bar (live Greenhouse, 2026-12-13).
      const cors = {
        "access-control-allow-origin": req.headers().origin || "*",
        "access-control-allow-credentials": "true",
        "access-control-expose-headers": "ETag, Location",
        etag: '"0"',
      };
      if (status === "201") {
        return route.fulfill({ status: 201, contentType: "application/xml", headers: cors,
          body: `<?xml version="1.0" encoding="UTF-8"?><PostResponse><Location>https://${host}/${key}</Location><Bucket>test</Bucket><Key>${key}</Key><ETag>"0"</ETag></PostResponse>` });
      }
      return route.fulfill({ status: req.method() === "PUT" ? 200 : 204, headers: cors, body: "" });
    }
    // Lever reads the resume it was given to fill its own boxes: the file is
    // caught here and an empty reading answered, so Lever keeps the file on
    // the form and HireLoop's own answers stand.
    if (/(^|\.)lever\.co$/.test(host) && /\/parseResume\b/.test(req.url())) {
      const raw = req.postDataBuffer() || Buffer.alloc(0);
      uploads.push({ host, method: req.method(), bytes: raw.length, holdsResume: raw.includes(PDF), key: "parseResume", at: Date.now() });
      blocked.push(`${req.method()} ${req.url().slice(0, 100)} (resume reading caught here, ${raw.length} bytes, resume PDF inside: ${raw.includes(PDF)})`);
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    // What Ashby asks for before it uploads a file, to answer it in a later run.
    // Ashby asks its server where to upload the file, then uploads it there.
    // Answered here with a storage address this run catches, so the file
    // never reaches Ashby and the page still shows it attached.
    // Ashby's page may only talk to its own site, so the test upload address
    // is on that site; the file is caught here and answered as stored.
    if (/ashbyhq\.com$/.test(host) && new URL(req.url()).pathname === "/__hireloop_test_upload") {
      const raw = req.postDataBuffer() || Buffer.alloc(0);
      uploads.push({ host, method: req.method(), bytes: raw.length, holdsResume: raw.includes(PDF), key: "ashby-test-upload", at: Date.now() });
      console.log(`# ${new Date().toISOString().slice(11, 23)} upload to ${host} caught`);
      blocked.push(`${req.method()} ${req.url().slice(0, 100)} (upload caught here, ${raw.length} bytes, resume PDF inside: ${raw.includes(PDF)})`);
      return route.fulfill({ status: 204, body: "" });
    }
    if (/ashbyhq\.com$/.test(host) && /ApiCreateFileUploadHandle/.test(req.url())) {
      blocked.push(`${req.method()} ${req.url().slice(0, 100)} (answered here with a test upload address)`);
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": req.headers().origin || "*", "access-control-allow-credentials": "true" },
        body: JSON.stringify({ data: { fileUploadHandle: { handle: "hireloop-test-handle", url: `${new URL(req.url()).origin}/__hireloop_test_upload`, fields: { key: "hireloop-test/Sam_Seeker_Resume.pdf" }, __typename: "FileUploadHandle" } } }) });
    }
    // Cloudflare's own browser check posts what the browser is like, not the
    // application; refusing it leaves Lever's location search answering
    // "No location found".
    if (/\/cdn-cgi\/(challenge-platform|rum)\b/.test(new URL(req.url()).pathname)) return route.continue();
    blocked.push(`${req.method()} ${req.url().slice(0, 140)}`);
    return route.abort();
  }
  return route.continue();
});

// TRACE: from the first byte of every page on a traced board, note each
// change to the contact boxes, each input event on them, and whether the
// box is still the same element, so the log shows what empties them.
// The page code behind Greenhouse's city list and Ashby's upload, saved to read.
const savedCode = new Set();
context.on("response", async (r) => {
  if (!/\.js(\?|$)/.test(r.url()) || !/greenhouse|ashby/.test(r.url())) return;
  try {
    const t = await r.text();
    for (const [needle, file] of [["presigned", "gh-upload.js.txt"], ["success_action_status", "gh-upload.js.txt"], [".upload.", "gh-upload.js.txt"], ["geocode", "gh-location.js.txt"], ["layers=", "gh-location.js.txt"], ["candidate-location", "gh-location.js.txt"], ["createFileUploadHandle", "ashby-upload.js.txt"], ["fileUploadHandle", "ashby-upload.js.txt"]]) {
      let at = t.indexOf(needle);
      let n = 0;
      while (at >= 0 && n < 4) {
        const key = `${file}:${r.url()}:${at}`;
        if (!savedCode.has(key)) {
          savedCode.add(key);
          fs.appendFileSync(path.join(OUT, file), `\n===== ${r.url()} @${at}\n${t.slice(Math.max(0, at - 6000), at + 6000)}\n`);
        }
        at = t.indexOf(needle, at + 1);
        n++;
      }
    }
  } catch { /* body gone */ }
});
context.on("requestfailed", (r) => {
  if (/amazonaws|hireloop-test|geocode/.test(r.url())) console.log(`# ${new Date().toISOString().slice(11, 23)} request failed: ${r.method()} ${r.url().slice(0, 90)} (${r.failure() && r.failure().errorText}) headers ${JSON.stringify(r.headers()).slice(0, 300)}`);
});
const TRACE_HOSTS = { greenhouse: "greenhouse.io", lever: "lever.co", ashby: "ashbyhq.com" };
const traceHosts = (process.env.TRACE || "").split(",").map((b) => TRACE_HOSTS[b]).filter(Boolean);
if (traceHosts.length) {
  context.on("request", (r) => {
    if (/maps\.googleapis|places|geocod|location/i.test(r.url()) && !/\.(css|png|svg|woff2?)(\?|$)/.test(r.url())) {
      console.log(`# ${new Date().toISOString().slice(11, 23)} ${r.resourceType()} ${r.method()} ${r.url().slice(0, 150)}`);
    }
  });
  await context.addInitScript((hosts) => {
    if (!hosts.some((h) => location.host.endsWith(h))) return;
    const start = performance.timeOrigin;
    const now = () => Math.round(performance.timeOrigin + performance.now() - start);
    const log = (line) => {
      try {
        const all = JSON.parse(sessionStorage.getItem("__hlTrace") || "[]");
        all.push(`${new Date().toISOString().slice(11, 23)} (+${now()}ms) ${line}`);
        sessionStorage.setItem("__hlTrace", JSON.stringify(all.slice(-400)));
      } catch { /* storage full */ }
    };
    log(`page start ${location.href.slice(0, 90)}`);
    const ids = ["first_name", "last_name", "email"];
    const known = {};
    let last = "";
    setInterval(() => {
      const parts = ids.map((id) => {
        const el = document.getElementById(id);
        if (!el) return `${id}:none`;
        if (known[id] && known[id] !== el) log(`${id} is a NEW element (old connected=${known[id].isConnected})`);
        known[id] = el;
        return `${id}=${JSON.stringify(el.value)}`;
      }).join(" ");
      if (parts !== last) { log(parts); last = parts; }
    }, 50);
    // The page's own searches (a location list asks a server as you type).
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      const u = String((input && input.url) || input);
      const shown = !/datadog|analytics|sentry|\.(js|css|png|svg|woff2?)(\?|$)/.test(u);
      if (shown) log(`fetch ${(init && init.method) || "GET"} ${u.slice(0, 140)}`);
      const p = origFetch.apply(this, arguments);
      // What the page was answered, for uploads and the fields they need.
      if (shown && /presigned|upload|amazonaws|graphql|geocode/i.test(u)) {
        p.then((r) => r.clone().text().then((t) => {
          let extra = "";
          try { const j = JSON.parse(t); if (j.features) extra = ` [${j.features.length} places: ${j.features.slice(0, 3).map((f) => f.properties && f.properties.label).join(" | ")}]`; } catch { /* not JSON */ }
          log(`  answer ${r.status} ${u.slice(0, 60)}:${extra} ${t.slice(0, 200)}`);
        }), (e) => log(`  failed ${u.slice(0, 60)}: ${e}`));
      }
      return p;
    };
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      if (!/datadog|analytics|sentry/.test(String(url))) {
        log(`xhr ${method} ${String(url).slice(0, 140)}`);
        this.addEventListener("loadend", () => log(`  xhr answer ${this.status} ${String(url).slice(0, 60)}: ${String(this.responseText || "").slice(0, 200)}`));
        this.addEventListener("error", () => log(`  xhr error ${String(url).slice(0, 60)}`));
      }
      return origOpen.apply(this, arguments);
    };
    document.addEventListener("input", (e) => {
      const t = e.target;
      if (!/location|country/i.test(`${t.id} ${t.className}`)) return;
      log(`typed in #${t.id}: ${JSON.stringify(t.value)}`);
      setTimeout(() => {
        const all = [...document.querySelectorAll("[role=option], .dropdown-location")];
        const seen = all.filter((o) => o.getClientRects().length && getComputedStyle(o).visibility !== "hidden");
        const near = seen.filter((o) => t.closest(".select__container, .field-wrapper, li, div") && t.closest(".select__container, .field-wrapper, li, div").contains(o));
        log(`  1.5 s later #${t.id}=${JSON.stringify(t.value)} focused=${document.activeElement === t} expanded=${t.getAttribute("aria-expanded")}, options ${all.length}, shown ${seen.length}: ${JSON.stringify(seen.map((o) => o.textContent.trim()).slice(0, 6))}, beside it ${near.length}; open menus: ${JSON.stringify([...document.querySelectorAll("[class*=menu-list]")].filter((m) => m.getClientRects().length).map((m) => m.outerHTML.slice(0, 700)).slice(0, 2))}`);
      }, 1500);
    }, true);
    for (const type of ["input", "change"]) {
      document.addEventListener(type, (e) => {
        const t = e.target;
        if (t.type === "file") return log(`${type} on file ${t.id || t.name}: ${[...(t.files || [])].map((f) => f.name).join(",")}`);
        if (ids.includes(t.id)) log(`${type} on #${t.id} value=${JSON.stringify(t.value)} trusted=${e.isTrusted}`);
      }, true);
    }
  }, traceHosts);
}

const tracing0 = (j) => (process.env.TRACE || "").split(",").includes(j.board);
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) { console.log(`# timed out waiting for ${what}`); return null; }
    await new Promise((r) => setTimeout(r, 500));
  }
}
const clips = [];
const results = [];
/** Every visible field: [type, label, value]. */
function dump(page) {
  return page.$$eval("input, textarea, select", (els) => els
    .filter((el) => el.type !== "hidden" && (el.offsetParent || el.type === "file"))
    .map((el) => {
      const labelledBy = el.getAttribute("aria-labelledby");
      const byId = labelledBy && labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ");
      const label = (el.labels && el.labels[0] && el.labels[0].textContent) || byId || el.getAttribute("aria-label") || el.closest("fieldset")?.querySelector("legend")?.textContent || el.name || el.id;
      let value = el.type === "file" ? [...el.files].map((f) => `${f.name} (${f.size} bytes)`).join(",") : el.type === "checkbox" || el.type === "radio" ? (el.checked ? `checked: ${el.closest("label")?.textContent?.trim() || el.value}` : "") : el.value;
      // A react-select (Greenhouse) keeps its choice beside the input, not in it.
      if (!value && el.getAttribute("role") === "combobox") {
        const shown = el.closest("[class*=control]")?.querySelector("[class*=single-value],[class*=multi-value]");
        if (shown) value = `selected: ${shown.parentElement.textContent.trim()}`;
      }
      return [`${el.tagName.toLowerCase()}:${el.type || ""}#${el.id || ""}`, String(label).replace(/\s+/g, " ").trim().slice(0, 50), String(value).slice(0, 40)];
    })).catch(() => []);
}
const font = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"].find((f) => fs.existsSync(f));
/** Puts a caption bar over the top of a clip. */
function caption(file, text) {
  if (!font) return file;
  const txt = `${file}.txt`;
  fs.writeFileSync(txt, text);
  const out = file.replace(/\.mp4$/, "-c.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-vf",
    `drawbox=x=0:y=ih-64:w=iw:h=64:color=black@0.72:t=fill,drawtext=fontfile=${font}:textfile=${txt}:fontcolor=white:fontsize=30:x=24:y=h-47`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", out]);
  return out;
}

try {
  console.log(`# extension ${extensionId} loaded`);
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
  await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
  await popup.fill("#api-url", `http://localhost:${API_PORT}`);
  await popup.click("#connect-form button[type=submit]");
  await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 10000 });
  await popup.fill("#email", "sam@example.com");
  await popup.fill("#password", "correct horse");
  await popup.click("#sign-in-form button[type=submit]");
  await popup.waitForSelector("#ready:not([hidden])", { timeout: 10000 });
  console.log(`# signed in; side panel says: ${(await popup.textContent("#auto-apply-state").catch(() => "")).trim()}`);

  // 1. The Auto Apply page: Start, the tabs open and fill, the states come back.
  const app = await context.newPage();
  await app.goto(`${WEB}/auto-apply`);
  await app.bringToFront();
  const rec = await screencast(context, app, `${work}/app-frames`);
  await app.waitForTimeout(1500);
  await app.click("#start");
  await until(() => app.evaluate(() => window.started), 20000, "Start's answer");
  console.log(`# Start: ${JSON.stringify(await app.evaluate(() => window.started))}`);
  await until(async () => JOBS.every((j) => j.fill || j.finish), 120000, "every job's fill state");
  await app.bringToFront();
  await app.waitForTimeout(3000);
  clips.push(caption(await rec.stop(`${OUT}/queue.mp4`), "HireLoop Auto Apply: Start opens live postings in tabs and the extension fills them"));
  for (const j of JOBS) console.log(`# queue result ${j.n} ${j.board} ${j.company}: fill=${j.fill || "-"} finish=${j.finish || "-"}`);

  for (const j of JOBS) {
    const host = new URL(j.form_url).host;
    const page = context.pages().find((p) => p.url().includes(host) && p.url().includes(new URL(j.form_url).pathname.split("/").slice(0, 3).join("/")));
    if (!page) continue;
    const fields = await dump(page);
    console.log(`# after the queue's own fill, job ${j.n} ${j.board}: ${fields.filter(([, , v]) => v).length} of ${fields.length} fields hold a value`);
  }

  // 2. Each posting: the extension's fill, beside the side panel, then a scroll through.
  for (const j of JOBS) {
    const host = new URL(j.form_url).host;
    const page = context.pages().find((p) => p.url().includes(host) && p.url().includes(new URL(j.form_url).pathname.split("/").slice(0, 3).join("/")))
      || context.pages().find((p) => p.url().includes(host));
    if (!page) { console.log(`# no tab for job ${j.n}`); continue; }
    await page.bringToFront();
    await page.setViewportSize({ width: 1020, height: 900 });
    await popup.setViewportSize({ width: 420, height: 900 });
    if (tracing0(j)) console.log(`# ${new Date().toISOString().slice(11, 23)} job ${j.n}: reload`);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(Number(process.env.WAIT || 6000));
    await page.evaluate(() => window.scrollTo(0, 0));
    const left = await screencast(context, page, `${work}/p${j.n}-frames`);
    const right = await screencast(context, popup, `${work}/s${j.n}-frames`, { t0: left.t0, maxWidth: 840 });
    await page.waitForTimeout(1500);
    const tabId = await worker.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0]?.id, page.url());
    // TRACE=greenhouse,...: log the page's own requests and every change to
    // the contact boxes, to see what empties them after the fill.
    const tracing = (process.env.TRACE || "").split(",").includes(j.board);
    const t0 = Date.now();
    const netLog = [];
    const onReq = (r) => {
      const u = r.url();
      if (/^(data|blob|chrome-extension):|localhost|\.(js|css|png|svg|woff2?|ico|jpg|gif)(\?|$)/.test(u) || /datadog|google-analytics|hcaptcha|recaptcha/.test(u)) return;
      netLog.push(`${Date.now() - t0}ms ${r.method()} ${u.slice(0, 160)}`);
    };
    const onRes = (r) => {
      const u = r.url();
      if (!/greenhouse|grnhse|lever|ashby/.test(u) || /\.(js|css|png|svg|woff2?)(\?|$)/.test(u)) return;
      netLog.push(`${Date.now() - t0}ms <- ${r.status()} ${u.slice(0, 120)}`);
    };
    if (tracing) {
      page.on("request", onReq);
      page.on("response", onRes);
      await page.evaluate((start) => {
        window.__hlTrace = [];
        const same = document.querySelectorAll("#first_name, [name=first_name], [autocomplete=given-name]");
        window.__hlTrace.push(`boxes named first_name: ${same.length} (${[...same].map((b) => `${b.tagName}#${b.id} visible=${Boolean(b.offsetParent)} form=${b.form ? b.form.id || "yes" : "none"}`).join("; ")})`);
        for (const type of ["input", "change"]) {
          document.addEventListener(type, (e) => {
            const t = e.target;
            if (!/first|last|email|name/i.test(`${t.id} ${t.name}`)) return;
            window.__hlTrace.push(`${Date.now() - start}ms ${type} on ${t.tagName}#${t.id}[name=${t.name}] value=${JSON.stringify(t.value)} connected=${t.isConnected} visible=${Boolean(t.offsetParent)}`);
            setTimeout(() => window.__hlTrace.push(`${Date.now() - start}ms   +50ms ${t.id} value=${JSON.stringify(t.value)} connected=${t.isConnected}`), 50);
          }, true);
        }
        let last = "";
        setInterval(() => {
          const boxes = [...document.querySelectorAll("#first_name, #last_name, #email")];
          const now = boxes.map((b) => `${b.id}=${JSON.stringify(b.value)}${b._valueTracker ? `/react=${JSON.stringify(b._valueTracker.getValue())}` : ""}`).join(" ");
          if (now !== last) { window.__hlTrace.push(`${Date.now() - start}ms ${now}`); last = now; }
        }, 100);
      }, t0).catch((e) => console.log(`# trace inject: ${e.message}`));
    }
    if (tracing) console.log(`# ${new Date().toISOString().slice(11, 23)} job ${j.n}: fill pressed`);
    try {
      await fillAndReview(worker, popup, tabId);
    } catch (e) {
      console.log(`# job ${j.n} fill: ${e.message.split("\n")[0]}`);
    }
    await popup.locator(`.review[data-tab="${tabId}"]`).first().scrollIntoViewIfNeeded().catch(() => {});
    // Scroll to the first filled field, then down through the form.
    await page.evaluate(() => {
      const f = [...document.querySelectorAll("input, textarea, select")].find((el) => !["hidden", "file", "search"].includes(el.type) && el.offsetParent && el.getBoundingClientRect().width > 80);
      if (f) f.scrollIntoView({ block: "center" });
    }).catch(() => {});
    await page.waitForTimeout(2000);
    await page.mouse.move(500, 500);
    const height = await page.evaluate(() => document.body.scrollHeight).catch(() => 4000);
    for (let y = 0; y < Math.min(height, 9000); y += 380) {
      await page.mouse.wheel(0, 380);
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(1200);
    const a = await left.stop(`${work}/p${j.n}.mp4`, { width: 1360, height: 1200 });
    const b = await right.stop(`${work}/s${j.n}.mp4`, { width: 560, height: 1200 });
    if (a && b) {
      const out = `${OUT}/${j.n}-${j.board}.mp4`;
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", a, "-i", b, "-filter_complex",
        "[1:v]drawbox=x=0:y=0:w=2:h=ih:color=0xd9d9e3:t=fill[r];[0:v][r]hstack=inputs=2:shortest=1,format=yuv420p[v]",
        "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "16", out]);
      clips.push(caption(out, `${j.company} on ${j.board[0].toUpperCase()}${j.board.slice(1)}: filled by the HireLoop extension, Submit not pressed`));
    }
    const files = await page.$$eval("input[type=file]", async (els) => Promise.all(els.filter((el) => el.files.length).map(async (el) => {
      const f = el.files[0];
      const head = new TextDecoder("latin1").decode((await f.arrayBuffer()).slice(0, 8));
      return { id: el.id || el.name, name: f.name, size: f.size, head };
    }))).catch(() => []);
    for (const f of files) console.log(`# job ${j.n} file on the form: ${f.name} ${f.size} bytes, starts "${f.head.replace(/\n/g, "\\n")}" (the resume is ${PDF.length} bytes)`);
    const fields = await dump(page);
    results.push({ ...j, fields, files });
    console.log(`# job ${j.n} ${j.board} ${j.company} "${j.title}": ${fields.filter(([, , v]) => v).length} of ${fields.length} fields hold a value`);
    for (const [t, l, v] of fields) console.log(`    ${v ? "+" : "-"} ${t} | ${l} = ${v}`);
    if (tracing) {
      page.off("request", onReq);
      page.off("response", onRes);
      console.log(`# trace ${j.n} from page start (UTC times):`);
      for (const line of JSON.parse(await page.evaluate(() => sessionStorage.getItem("__hlTrace")).catch(() => "[]") || "[]")) console.log(`    ${line}`);
      console.log(`# trace ${j.n} contact boxes:`);
      for (const line of await page.evaluate(() => window.__hlTrace || []).catch(() => [])) console.log(`    ${line}`);
      for (const u of uploads.filter((u) => u.at >= t0)) console.log(`    ${u.at - t0}ms upload to ${u.host} caught`);
      console.log(`# trace ${j.n} requests:`);
      for (const line of netLog) console.log(`    ${line}`);
    }
    const panel = await popup.$eval(`.review[data-tab="${tabId}"][data-frame="0"] #jfh-panel-host`, (h) => (h.shadowRoot.querySelector(".panel") || h.shadowRoot).textContent.replace(/\s+/g, " ").trim()).catch((e) => `(no panel: ${e.message.split("\n")[0]})`);
    console.log(`# panel ${j.n}: ${panel.slice(0, 2500)}`);
    await page.screenshot({ path: `${OUT}/${j.n}-${j.board}.png`, fullPage: true }).catch(() => {});
    // After the video and the dump: does Greenhouse's city list show places
    // when a person types one key at a time?
    if (tracing && j.board === "greenhouse") {
      const resumeBox = await page.evaluate(() => {
        const label = [...document.querySelectorAll("label, div, span")].find((e) => /^Resume\/CV/.test(e.textContent.trim()) && e.children.length < 3);
        const box = label && (label.closest(".file-upload, fieldset, .field-wrapper") || label.parentElement);
        return box ? box.outerHTML.slice(0, 2500) : "(no resume box)";
      }).catch((e) => e.message);
      console.log(`# greenhouse resume box after the fill: ${resumeBox}`);
      try {
        const city = page.locator("#candidate-location");
        await city.click({ timeout: 3000 });
        await page.keyboard.press("Control+A");
        await page.keyboard.press("Backspace");
        await page.keyboard.type("Stony Brook", { delay: 120 });
        await page.waitForTimeout(2500);
        const shown = await page.$$eval("#react-select-candidate-location-listbox [role=option]", (els) => els.map((e) => e.textContent.trim())).catch(() => []);
        const menu = await page.$eval("#react-select-candidate-location-listbox", (e) => e.outerHTML.slice(0, 600)).catch(() => "(no menu)");
        console.log(`# city typed key by key: ${shown.length} options ${JSON.stringify(shown)} menu ${menu}`);
        await page.keyboard.press("Escape");
      } catch (e) { console.log(`# city typed key by key failed: ${e.message.split("\n")[0]}`); }
    }
  }
} finally {
  console.log(`# blocked outgoing requests to job sites: ${blocked.length}`);
  for (const b of blocked) console.log(`  ${b}`);
  const submits = seen.filter((s) => s.url.endsWith("/finish") && JSON.parse(s.body || "{}").outcome === "submitted");
  console.log(`# submitted finishes reported: ${submits.length}`);
  console.log(`# uploads caught in the browser: ${JSON.stringify(uploads)}`);
  console.log(`# written questions drafted: ${drafts.length}`);
  fs.writeFileSync(`${OUT}/fields.json`, JSON.stringify({ results, uploads, drafts, blocked }, null, 2));
  await context.close();
  api.close();
  web.close();
}

const good = clips.filter((c) => c && fs.existsSync(c));
if (good.length) {
  const inputs = good.flatMap((c) => ["-i", c]);
  const norm = good.map((_, i) => `[${i}:v]scale=1920:1200:force_original_aspect_ratio=decrease,pad=1920:1200:(ow-iw)/2:(oh-ih)/2:white,fps=25,setsar=1,format=yuv420p[v${i}]`).join(";");
  const cat = `${good.map((_, i) => `[v${i}]`).join("")}concat=n=${good.length}:v=1:a=0[out]`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", `${norm};${cat}`, "-map", "[out]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-movflags", "+faststart", `${OUT}/all.mp4`]);
  console.log(`# video: ${OUT}/all.mp4`);
}
