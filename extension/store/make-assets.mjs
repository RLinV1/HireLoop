// Builds the Chrome Web Store graphics and the web share card.
//   node extension/store/make-assets.mjs        (from the repo root)
// Needs Playwright (`playwright-core` from `npm ci` in extension/, or any
// `playwright` that Node can find) and a Chromium. Set CHROME_PATH to pick one.
// It reads the real popup and panel files from extension/src and never
// changes them. Everything it draws is made up: "Northwind Robotics" is not a
// real company.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { fillAndReview, testCopy } from "../test/browser/harness.mjs";

const { sampleData } = createRequire(import.meta.url)("../test/helpers.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const extDir = path.resolve(here, "..");
const repo = path.resolve(extDir, "..");
const outDir = path.join(here, "assets");
const ogPath = path.join(repo, "frontend", "public", "og-image.jpg");

async function loadChromium() {
  try {
    return (await import("playwright-core")).chromium;
  } catch {
    const require = createRequire(import.meta.url);
    try {
      return require("playwright").chromium;
    } catch {
      return require("playwright-core").chromium;
    }
  }
}

const chromePath = [process.env.CHROME_PATH, "/opt/pw-browsers/chromium"].find((p) => p && fs.existsSync(p));
const svgUri = (file) => "data:image/svg+xml;base64," + fs.readFileSync(path.join(repo, "frontend/public", file)).toString("base64");
const pngUri = (buf) => "data:image/png;base64," + buf.toString("base64");
const ICON = svgUri("hireloop-icon.svg");
const LOGO = svgUri("hireloop-logo.svg");
const VIOLET = "#4f46e5";
const FONT = `Figtree, Inter, "Segoe UI", system-ui, sans-serif`;

/** Drops the alpha channel of an 8-bit RGBA PNG so the Store gets a 24-bit file. */
function flattenPng(buf) {
  let pos = 8, width = 0, height = 0, type = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), name = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (name === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); type = data[9]; }
    if (name === "IDAT") idat.push(data);
    pos += 12 + len;
  }
  if (type === 2) return buf;
  if (type !== 6) throw new Error(`Unexpected PNG color type ${type}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= 4 ? px[y * stride + x - 4] : 0;
      const b = y ? px[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y ? px[(y - 1) * stride + x - 4] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = (v + add) & 255;
    }
  }
  const out = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = px[y * stride + x * 4 + 3] / 255;
      for (let k = 0; k < 3; k++) out[y * (width * 3 + 1) + 1 + x * 3 + k] = Math.round(px[y * stride + x * 4 + k] * a + 255 * (1 - a));
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (name, data) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(name, 4, "ascii");
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([buf.subarray(0, 8), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(out)), chunk("IEND", Buffer.alloc(0))]);
}

const BASE_CSS = `*{box-sizing:border-box;margin:0}body{font-family:${FONT};color:#171731;overflow:hidden}`;

// ---------- real UI captures ----------

const FORM_PAGE = `<!doctype html><html lang=en><meta charset=utf-8><title>Robotics Software Engineer at Northwind Robotics</title>
<meta property="og:title" content="Robotics Software Engineer"><meta property="og:site_name" content="Northwind Robotics"><style>
${BASE_CSS}
body{background:#f3f4f8;font-family:system-ui,"Segoe UI",Inter,sans-serif;overflow:auto}
body::-webkit-scrollbar{display:none}
.top{background:#fff;border-bottom:1px solid #e3e5ec;padding:14px 32px;display:flex;align-items:center;gap:12px;font-weight:700;font-size:17px;color:#1f2a44}
.mark{width:26px;height:26px;border-radius:7px;background:#1f2a44;color:#fff;display:grid;place-items:center;font-size:14px}
.card{background:#fff;border:1px solid #e3e5ec;border-radius:12px;margin:18px 32px;padding:20px 26px}
h1{font-size:22px;margin-bottom:2px}.meta{color:#667085;font-size:14px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px}
label{display:block;font-size:12.5px;font-weight:600;color:#344054;margin-bottom:5px}
input,textarea,select{width:100%;font:inherit;font-size:14px;padding:8px 11px;border:1px solid #d0d5dd;border-radius:8px;background:#fff;color:#101828}
textarea{height:128px;resize:none}.full{grid-column:1/3}
</style>
<div class=top><span class=mark>N</span>Northwind Robotics <span style="font-weight:400;color:#667085">Careers</span></div>
<form class=card id=application_form method=post><h1>Robotics Software Engineer</h1><div class=meta>Austin, TX or remote &middot; Full time</div>
<div class=grid>
<div><label for=first_name>First name *</label><input id=first_name name=first_name autocomplete=given-name required></div>
<div><label for=last_name>Last name *</label><input id=last_name name=last_name autocomplete=family-name required></div>
<div><label for=email>Email *</label><input id=email name=email type=email autocomplete=email required></div>
<div><label for=phone>Phone *</label><input id=phone name=phone type=tel autocomplete=tel required></div>
<div class=full><label for=resume>Resume/CV *</label><input id=resume name=resume type=file accept=".pdf" required></div>
<div><label for=linkedin>LinkedIn profile</label><input id=linkedin name=linkedin></div>
<div><label for=github>GitHub profile</label><input id=github name=github></div>
<div><label for=auth>Are you authorized to work in the US? *</label><select id=auth name=auth required><option value="">Select...</option><option>Yes</option><option>No</option></select></div>
<div><label for=sponsor>Will you require visa sponsorship? *</label><select id=sponsor name=sponsor required><option value="">Select...</option><option>Yes</option><option>No</option></select></div>
<div class=full><label for=arm>Which robot arm have you programmed most? *</label><select id=arm name=arm required><option value="">Select...</option><option>UR5e</option><option>Franka Emika</option><option>KUKA LBR</option></select></div>
<div class=full><label for=why>Why do you want to work at Northwind Robotics?</label><textarea id=why name=why></textarea></div>
</div></form></html>`;

const PERSON = {
  profile: { full_name: "Sam Rivera", first_name: "Sam", last_name: "Rivera", email: "sam.rivera@example.com", contact_email: null, phone_number: "512-555-0144",
    linkedin_url: "https://linkedin.com/in/samrivera-example", github_url: "https://github.com/samrivera-example", location: "Austin, TX" },
  resume: { filename: "Sam_Rivera_Resume.pdf", is_default: true },
};
const DRAFT = "I build robots that have to work outside the lab, and Northwind's warehouse fleet is exactly that problem. At my last job I led the move of our navigation stack to ROS 2, which cut failed pickups by a third. I want to keep working close to real hardware, with a team that ships.";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const API_PORT = 18790;
const PANEL = { width: 380, height: 600 };
const FORM = { width: 780, height: 600 };

async function serveStandIn() {
  const saved = sampleData();
  const me = { ...saved, profile: { ...saved.profile, ...PERSON.profile }, resume: { ...saved.resume, ...PERSON.resume } };
  const resume = { kind: "uploaded", id: me.resume.id, name: me.resume.filename, starred: true, tailored_here: false, view_url: "http://localhost:3000/resumes" };
  const answers = {
    "/autofill/config": { service: "workit-autofill", version: 1, web_url: "http://localhost:3000", sign_in: ["password"] },
    "/autofill/session": { access_token: "stand-in", refresh_token: "stand-in", expires_at: Math.floor(Date.now() / 1000) + 3600, email: me.profile.email },
    "/autofill/me": me,
    "/autofill/resumes": { resumes: [resume], picked: resume, job_posting_id: null },
    "/autofill/ats-score": {
      score: 84, resume_kind: resume.kind, resume_id: resume.id, resume_name: resume.name, job_posting_id: null, job_title: "Robotics Software Engineer",
      checks: [], keywords_from: "rules", refined: false, refine_note: null, suggestions: [],
      keywords: [{ keyword: "ROS 2", kind: "required", found: true }, { keyword: "Python", kind: "required", found: true }, { keyword: "Gazebo", kind: "preferred", found: false }],
    },
    "/autofill/ai": { writer: "local", local: true, claude: false, drafts_left: 19 },
    "/autofill/draft": { answer: DRAFT, missing: [], placeholders: [], uses_left: 18 },
    "/jobs/added-by-link": { job_id: "00000000-0000-4000-8000-0000000000dd", stage: "saved" },
  };
  const server = http.createServer((req, res) => {
    const route = new URL(req.url, "http://x").pathname;
    const send = (code, type, body) => { res.writeHead(code, { "Content-Type": type }); res.end(body); };
    if (route === "/apply") return send(200, "text/html", FORM_PAGE);
    if (route.endsWith("/file")) return send(200, "application/pdf", PDF);
    if (answers[route]) return send(200, "application/json", JSON.stringify(answers[route]));
    return send(404, "application/json", '{"detail":"Not Found"}');
  });
  await new Promise((resolve) => server.listen(API_PORT, "127.0.0.1", resolve));
  return server;
}

async function captureExtension() {
  const server = await serveStandIn();
  const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", "https://*/*"], { openPanel: true });
  const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
    executablePath: chromePath, headless: true, viewport: PANEL, deviceScaleFactor: 2, colorScheme: "light",
    args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--no-sandbox"],
  });
  try {
    await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const panel = await context.newPage();
    await panel.goto(`chrome-extension://${new URL(worker.url()).host}/src/popup/popup.html`);
    await panel.waitForSelector("#connect:not([hidden])");
    const shots = { connect: await panel.screenshot() };
    await panel.click("#server-settings");
    await panel.fill("#api-url", `http://localhost:${API_PORT}`);
    await panel.click("#connect-form button[type=submit]");
    await panel.waitForSelector("#sign-in:not([hidden])");
    await panel.fill("#email", PERSON.profile.email);
    await panel.fill("#password", "stand-in");
    await panel.click("#sign-in-form button[type=submit]");
    await panel.waitForSelector("#ready:not([hidden])");

    const form = await context.newPage();
    await form.setViewportSize(FORM);
    await form.goto(`http://127.0.0.1:${API_PORT}/apply`);
    await form.bringToFront();
    const tabId = await worker.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1/*" }))[0].id);
    await fillAndReview(worker, panel, tabId);
    await form.waitForFunction((text) => document.getElementById("why").value === text, DRAFT, { timeout: 30000 });
    await form.waitForTimeout(1500);
    const settle = () => form.evaluate(() => { document.activeElement?.blur(); });
    await settle();
    await form.evaluate(() => scrollTo(0, 0));
    shots.form = await form.screenshot();
    shots.review = await panel.screenshot();
    await form.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await form.waitForTimeout(400);
    shots.formDraft = await form.screenshot();
    await panel.evaluate(() => {
      const root = document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot;
      [...root.querySelectorAll("*")].findLast((el) => /^Written questions/.test(el.textContent.trim())).scrollIntoView({ block: "center" });
    });
    await panel.waitForTimeout(400);
    shots.questions = await panel.screenshot();
    await panel.evaluate(() => scrollTo(0, 0));
    await panel.click("#settings");
    await panel.waitForTimeout(400);
    shots.settings = await panel.screenshot();
    return shots;
  } finally {
    await context.close();
    server.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
}

// ---------- slides ----------

function shotPage({ headline, sub, inner }) {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:1280px;height:800px;background:linear-gradient(160deg,#f1f4fe 0%,#ffffff 55%,#e7ecfe 100%);position:relative}
.head{position:absolute;left:60px;top:26px;right:60px;display:flex;align-items:center;gap:22px}
.head img{width:56px;height:56px}
h1{font-size:40px;line-height:1.1;font-weight:800;letter-spacing:-.5px}
.sub{font-size:19px;color:#505578;margin-top:6px}
.stage{position:absolute;left:60px;right:60px;top:122px;bottom:36px}
.win{background:#fff;border-radius:14px;border:1px solid #d0d5f1;box-shadow:0 24px 60px rgba(70,35,150,.22);overflow:hidden;width:1160px}
.bar{height:38px;background:#e9ebf5;display:flex;align-items:center;padding:0 14px;gap:8px}
.bar i{width:12px;height:12px;border-radius:50%;background:#c7cce5}
.url{margin-left:14px;background:#fff;border-radius:8px;padding:5px 14px;font:13px system-ui,sans-serif;color:#667085;width:520px}
.view{display:flex}.view img{display:block;height:600px}.view .side{border-left:1px solid #d0d5f1}
.step{display:flex;gap:64px;align-items:flex-start;justify-content:center;margin-top:10px}
.step img{display:block;width:380px;height:600px;border-radius:14px;border:1px solid #d0d5f1;box-shadow:0 24px 60px rgba(70,35,150,.22)}
.step .say{width:560px;padding-top:44px;font-size:24px;line-height:1.5;color:#282a4a}.say p{margin-bottom:26px}.say b.n{color:${VIOLET}}.say .small{font-size:19px;color:#505578}
</style><div class=head><img src="${ICON}"><div><h1>${headline}</h1>${sub ? `<div class=sub>${sub}</div>` : ""}</div></div>
<div class=stage>${inner}</div>`;
}

const browserWin = (form, panel) => `<div class=win><div class=bar><i></i><i></i><i></i><span class=url>careers.northwind-robotics.example/apply</span></div><div class=view><img src="${pngUri(form)}"><img class=side src="${pngUri(panel)}"></div></div>`;
const panelBeside = (panel, text) => `<div class=step><img src="${pngUri(panel)}"><div class=say>${text}</div></div>`;

function connectSlide(connect) {
  return shotPage({
    headline: "Connect once. Fill with one click.",
    sub: "It opens beside the job application, in Chrome's side panel.",
    inner: panelBeside(connect, `
<p><b class=n>1.</b> Press <b>Connect</b> and sign in to HireLoop.</p>
<p><b class=n>2.</b> Open a job application on a company's site.</p>
<p><b class=n>3.</b> Press <b>Fill</b> or Alt+Shift+F, then review every field.</p>
<p class=small>HireLoop is free and open source. Run your own server? Set its address in Settings.</p>`),
  });
}

function settingsSlide(settings) {
  return shotPage({
    headline: "You choose what it does for you.",
    sub: "Turn drafted answers and agreement boxes on or off.",
    inner: panelBeside(settings, `
<p><b>Only your facts.</b> A required field your saved data does not answer is listed under Needs you.</p>
<p><b>You press Submit.</b> Only Auto Apply can submit for you, on jobs you queued, and you can turn that off.</p>
<p><b>No CAPTCHAs.</b> It never touches one.</p>
<p><b>One server.</b> It talks only to the HireLoop you connected to. No analytics.</p>`),
  });
}

const OG_BG = `background:radial-gradient(900px 500px at 12% 0%,rgba(79,70,229,.13),transparent 70%),radial-gradient(800px 500px at 100% 100%,rgba(79,70,229,.15),transparent 70%),#fafbfe`;

function promoSmall() {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:440px;height:280px;${OG_BG};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}
img{width:300px}p{font-size:20px;font-weight:700;line-height:1.25;color:#282a4a;padding:0 34px}b{color:${VIOLET}}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:${VIOLET}}</style>
<img src="${LOGO}"><p>Fill job applications <b>in one click</b>.</p><div class=bar></div>`;
}

function promoMarquee(form, panel) {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:1400px;height:560px;${OG_BG};position:relative}
.l{position:absolute;left:80px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.l img{width:340px}h1{font-size:58px;line-height:1.08;font-weight:800;letter-spacing:-1px}h1 b{color:${VIOLET}}
.l p{font-size:25px;color:#44496b;line-height:1.4}
.r{position:absolute;right:60px;top:50px;width:580px;height:460px}.r div{position:absolute;overflow:hidden;border:1px solid #d0d5f1;border-radius:14px;box-shadow:0 22px 50px rgba(70,35,150,.25);background:#fff}
.fm{left:0;top:40px;width:420px;height:380px}.pn{right:0;top:0;width:290px;height:458px}.r img{position:absolute;left:0;top:0}.fm img{width:640px}.pn img{width:290px}</style>
<div class=l><img src="${LOGO}"><h1>Stop filling out applications <b>by hand.</b></h1><p>Autofill from your HireLoop profile and resume. You review every field.</p></div>
<div class=r><div class=fm><img src="${pngUri(form)}"></div><div class=pn><img src="${pngUri(panel)}"></div></div>`;
}

function ogCard() {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:1200px;height:630px;${OG_BG};display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative}
img{width:380px;margin-bottom:46px}h1{font-size:68px;line-height:1.08;font-weight:800;letter-spacing:-1.5px;max-width:980px;text-wrap:balance}
p{font-size:29px;color:#505578;margin-top:22px;max-width:900px;line-height:1.35}
.dots{position:absolute;right:60px;top:56px;display:grid;grid-template-columns:repeat(5,10px);gap:10px;opacity:.35}.dots i{width:10px;height:10px;border-radius:50%;background:${VIOLET}}
.dots2{position:absolute;left:60px;bottom:56px;display:grid;grid-template-columns:repeat(5,10px);gap:10px;opacity:.35}.dots2 i{width:10px;height:10px;border-radius:50%;background:${VIOLET}}
.bar{position:absolute;left:0;right:0;bottom:0;height:12px;background:${VIOLET}}</style>
<div class=dots>${"<i></i>".repeat(15)}</div><div class=dots2>${"<i></i>".repeat(15)}</div>
<img src="${LOGO}"><h1>Stop filling out applications by hand.</h1><p>Self-hosted, open-source job search with autofill you control.</p><div class=bar></div>`;
}

// ---------- run ----------

const chromium = await loadChromium();
fs.mkdirSync(outDir, { recursive: true });
const shots = await captureExtension();
const browser = await chromium.launch({ executablePath: chromePath, args: ["--no-sandbox"] });

async function render(html, width, height, { scale = 1, type = "png", quality = 92 } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({ type, ...(type === "jpeg" ? { quality } : {}) });
  await page.close();
  return type === "png" ? flattenPng(buf) : buf;
}
const write = (file, buf) => { fs.writeFileSync(file, buf); console.log(`wrote ${path.relative(repo, file)} (${buf.length} bytes)`); };

write(path.join(outDir, "promo-small-440x280.png"), await render(promoSmall(), 440, 280));
write(path.join(outDir, "promo-marquee-1400x560.png"), await render(promoMarquee(shots.form, shots.review), 1400, 560));
write(path.join(outDir, "screenshot-1-1280x800.png"), await render(shotPage({
  headline: "Fill the whole form. Review every field.", sub: "Your saved data fills the form. What it does not answer is listed under Needs you.", inner: browserWin(shots.form, shots.review) }), 1280, 800));
write(path.join(outDir, "screenshot-2-1280x800.png"), await render(shotPage({
  headline: "Written questions get a draft you can edit.", sub: "HireLoop AI writes from your saved experience. Read and edit each answer before you submit.", inner: browserWin(shots.formDraft, shots.questions) }), 1280, 800));
write(path.join(outDir, "screenshot-3-1280x800.png"), await render(connectSlide(shots.connect), 1280, 800));
write(path.join(outDir, "screenshot-4-1280x800.png"), await render(settingsSlide(shots.settings), 1280, 800));
write(ogPath, await render(ogCard(), 1200, 630, { scale: 2, type: "jpeg", quality: 92 }));
await browser.close();
