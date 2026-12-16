// Builds the Chrome Web Store graphics and the web share card.
//   node extension/store/make-assets.mjs        (from the repo root)
// Needs Playwright (`playwright-core` from `npm ci` in extension/, or any
// `playwright` that Node can find) and a Chromium. Set CHROME_PATH to pick one.
// It reads the real popup and panel files from extension/src and never
// changes them. Everything it draws is made up: "Northwind Robotics" is not a
// real company.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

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

const MOCK_FORM = `<!doctype html><meta charset=utf-8><style>
${BASE_CSS}
body{background:#f3f4f8;font-family:system-ui,"Segoe UI",Inter,sans-serif}
.top{background:#fff;border-bottom:1px solid #e3e5ec;padding:16px 36px;display:flex;align-items:center;gap:12px;font-weight:700;font-size:17px;color:#1f2a44}
.mark{width:26px;height:26px;border-radius:7px;background:#1f2a44;color:#fff;display:grid;place-items:center;font-size:14px}
.card{background:#fff;border:1px solid #e3e5ec;border-radius:12px;margin:22px 36px;padding:26px 30px;width:640px}
h1{font-size:23px;margin-bottom:4px}.sub{color:#667085;font-size:14px;margin-bottom:18px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px}
label{display:block;font-size:12.5px;font-weight:600;color:#344054;margin-bottom:5px}
input,textarea,select{width:100%;font:inherit;font-size:14px;padding:9px 11px;border:1px solid #d0d5dd;border-radius:8px;background:#fff;color:#101828}
input.on,textarea.on{background:#f1faf4;border-color:#8fd3a8}
textarea{height:74px;resize:none}.full{grid-column:1/3}
[data-jfh-flash]{outline:3px solid #d97706}
</style>
<div class=top><span class=mark>N</span>Northwind Robotics <span style="font-weight:400;color:#667085">Careers</span></div>
<div class=card><h1>Robotics Software Engineer</h1><div class=sub>Austin, TX or remote &middot; Full time</div>
<div class=grid>
<div><label>First name</label><input id=f1 class=on value="Sam"></div>
<div><label>Last name</label><input id=f2 class=on value="Rivera"></div>
<div><label>Email</label><input id=f3 class=on value="sam.rivera@example.com"></div>
<div><label>Phone</label><input id=f4 class=on value="(555) 010-4477"></div>
<div><label>Location</label><input id=f5 class=on value="Austin, TX"></div>
<div><label>LinkedIn</label><input id=f6 class=on value="linkedin.com/in/samrivera"></div>
<div><label>Authorized to work in the US?</label><input id=f7 class=on value="Yes"></div>
<div><label>Need visa sponsorship?</label><input id=f8 class=on value="No"></div>
<div><label>Desired salary</label><input id=f9 placeholder="e.g. 140,000"></div>
<div><label>How did you hear about us?</label><input id=f10></div>
<div class=full><label>Why do you want to work at Northwind Robotics?</label><textarea id=q1></textarea></div>
<div class=full><label>Describe a project you are proud of.</label><textarea id=q2></textarea></div>
</div></div>`;

const FILLED = [
  ["f1", "First name", "Sam"], ["f2", "Last name", "Rivera"], ["f3", "Email", "sam.rivera@example.com"], ["f4", "Phone", "(555) 010-4477"],
  ["f5", "Location", "Austin, TX"], ["f6", "LinkedIn", "linkedin.com/in/samrivera"], ["f7", "Authorized to work in the US?", "Yes"], ["f8", "Need visa sponsorship?", "No"],
];

/** Draws the real panel over the mock form and screenshots the viewport. */
async function capturePanel(browser, scenario) {
  const page = await browser.newPage({ viewport: { width: 1160, height: 600 }, deviceScaleFactor: 2 });
  await page.setContent(MOCK_FORM);
  for (const f of ["text.js", "profile.js", "scan.js", "question-button.js"]) await page.addScriptTag({ path: path.join(extDir, "src/content", f) });
  // The shipped panel keeps its shadow root closed. Only here, in memory, it is
  // opened so this script can click inside it. The file on disk is not changed.
  const code = fs.readFileSync(path.join(extDir, "src/content/panel.js"), "utf8").replace('attachShadow({ mode: "closed" })', 'attachShadow({ mode: "open" })');
  await page.addScriptTag({ content: code });
  await page.evaluate(({ filled, asking }) => {
    const el = (id) => document.getElementById(id);
    const d = (id, label, kind = "text") => ({ el: el(id), label, kind });
    const results = [
      ...filled.map(([id, label, value]) => ({ d: d(id, label), key: id, status: "filled", value })),
      { d: d("f9", "Desired salary"), key: "salary", status: "needs", reason: "Not in your saved data. Enter it yourself." },
      { d: d("f10", "How did you hear about us?"), key: "source", status: "needs", reason: "Pick the one that is true for you." },
      { d: d("q1", "Why do you want to work at Northwind Robotics?", "textarea"), key: "q1", status: "question" },
      { d: d("q2", "Describe a project you are proud of.", "textarea"), key: "q2", status: "question" },
    ];
    window.__jfh.panel.render(document, {
      results, webUrl: "http://localhost:3000/profile", job: null,
      targetOf: (x) => x.el, onInsert() {}, onClose() {}, onRefill() {},
    });
    if (!asking) return;
    const questions = [["q1", "Why do you want to work at Northwind Robotics?"], ["q2", "Describe a project you are proud of."]];
    window.__jfh.questionButton.show(document, questions.map(([id, label]) => ({ d: d(id, label, "textarea"), key: "question", status: "question" })), {
      trusted: () => true,
      aiStatus: async () => ({ writer: "local", local: true, claude: false, drafts_left: 19 }),
      draft: async () => ({
        answer: "I build robots that have to work outside the lab, and Northwind's warehouse fleet is exactly that problem. At my last job I led the move of our navigation stack to ROS 2, which cut failed pickups by a third. I want to keep working close to real hardware, with a team that ships.",
        missing: [], placeholders: [],
      }),
      fillAnswer: (field, text) => ((field.el.value = text), true),
      cancel: async () => {},
    });
  }, { filled: FILLED, asking: scenario === "draft" });
  if (scenario === "draft") {
    await page.waitForTimeout(300);
    const box = await page.locator("#q1").boundingBox();
    await page.mouse.click(box.x + box.width - 20, box.y + 19);
    await page.waitForFunction(() => document.getElementById("q1").value.length > 0);
    await page.waitForTimeout(200);
  }
  const png = await page.screenshot({ type: "png" });
  await page.close();
  return png;
}

/** Loads the real popup.html with a stand-in for the chrome.* calls and screenshots it. */
async function capturePopup(browser) {
  const page = await browser.newPage({ viewport: { width: 340, height: 640 }, deviceScaleFactor: 2 });
  await page.addInitScript(() => {
    const status = { connected: true, signedIn: true, email: "sam.rivera@example.com", apiUrl: "http://localhost:8000", webUrl: "http://localhost:3000", defaultApiUrl: "http://localhost:8000" };
    window.chrome = {
      runtime: { lastError: null, sendMessage: (m, cb) => setTimeout(() => cb(m.type === "status" ? { ok: true, data: status } : { ok: false, error: "stub" }), 0) },
      commands: { getAll: (cb) => cb([{ name: "fill-form", shortcut: "Alt+Shift+F" }]) },
      permissions: { request: async () => true }, tabs: { query: async () => [] }, storage: { local: { get: async () => ({}) } },
    };
  });
  await page.goto(pathToFileURL(path.join(extDir, "src/popup/popup.html")).href);
  await page.waitForSelector("#ready:not([hidden])");
  await page.evaluate(() => { document.body.style.background = "#fff"; });
  const png = await page.locator("main").screenshot({ type: "png" });
  await page.close();
  return png;
}

// ---------- slides ----------

const checkSvg = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="${VIOLET}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">`;
const ICONS = {
  server: `${checkSvg}<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>`,
  list: `${checkSvg}<path d="M5 12l4 4 10-10"/></svg>`,
  hand: `${checkSvg}<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>`,
};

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
.win img{display:block;width:1160px;height:600px}
</style><div class=head><img src="${ICON}"><div><h1>${headline}</h1>${sub ? `<div class=sub>${sub}</div>` : ""}</div></div>
<div class=stage>${inner}</div>`;
}

const browserWin = (img) => `<div class=win><div class=bar><i></i><i></i><i></i><span class=url>careers.northwind-robotics.example/apply</span></div><img src="${pngUri(img)}"></div>`;

function featureSlide() {
  const card = (icon, title, text) => `<div class=card>${icon}<h2>${title}</h2><p>${text}</p></div>`;
  return shotPage({
    headline: "Your data stays on your own server.",
    sub: "You press Submit.",
    inner: `<style>.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;margin-top:130px}
.card{background:#fff;border:1px solid #d3d8f6;border-radius:18px;padding:34px 30px;box-shadow:0 14px 36px rgba(70,35,150,.12)}
.card svg{width:44px;height:44px;margin-bottom:16px}.card h2{font-size:27px;margin-bottom:10px}.card p{font-size:19px;line-height:1.45;color:#44496b}
.big{margin-top:46px;text-align:center;font-size:23px;color:#44496b}.big b{color:${VIOLET}}</style>
<div class=cards>
${card(ICONS.server, "Self-hosted", "The extension talks to one address: the HireLoop server you run yourself. No account with us, nothing sent anywhere else.")}
${card(ICONS.list, "Only your facts", "It fills empty fields from what you saved. Anything it cannot answer stays blank and is listed under Needs you.")}
${card(ICONS.hand, "You stay in charge", "It never presses Submit, Next or Sign In, and never touches CAPTCHAs. You review every field first.")}
</div><div class=big>Open source. Works with your own <b>HireLoop</b>.</div>`,
  });
}

function popupSlide(popup) {
  return shotPage({
    headline: "Connect once. Fill with one click.",
    sub: "Sign in to your own HireLoop server, then press Fill this page or Alt+Shift+F.",
    inner: `<div style="display:flex;gap:60px;align-items:flex-start;margin-top:60px;justify-content:center">
<div style="width:340px;border-radius:14px;background:#fff;border:1px solid #d0d5f1;box-shadow:0 24px 60px rgba(70,35,150,.22);padding:0;overflow:hidden"><img style="display:block;width:340px" src="${pngUri(popup)}"></div>
<div style="width:560px;padding-top:30px;font-size:24px;line-height:1.5;color:#282a4a">
<p style="margin-bottom:22px"><b style="color:${VIOLET}">1.</b> Enter your HireLoop API address, such as <code style="background:#e7ecfe;border-radius:6px;padding:1px 8px">localhost:8000</code>.</p>
<p style="margin-bottom:22px"><b style="color:${VIOLET}">2.</b> Sign in with your HireLoop email and password.</p>
<p style="margin-bottom:22px"><b style="color:${VIOLET}">3.</b> Open a job application and press <b>Fill this page</b>.</p>
<p style="font-size:19px;color:#505578">Chrome asks once to let the extension reach that one address. It reaches no other server.</p></div></div>`,
  });
}

const OG_BG = `background:radial-gradient(900px 500px at 12% 0%,rgba(79,70,229,.13),transparent 70%),radial-gradient(800px 500px at 100% 100%,rgba(79,70,229,.15),transparent 70%),#fafbfe`;

function promoSmall() {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:440px;height:280px;${OG_BG};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}
img{width:300px}p{font-size:20px;font-weight:700;line-height:1.25;color:#282a4a;padding:0 34px}b{color:${VIOLET}}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:${VIOLET}}</style>
<img src="${LOGO}"><p>Fill job applications from <b>your own server</b>.</p><div class=bar></div>`;
}

function promoMarquee(popup, panel) {
  return `<!doctype html><meta charset=utf-8><style>${BASE_CSS}
body{width:1400px;height:560px;${OG_BG};position:relative}
.l{position:absolute;left:80px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.l img{width:340px}h1{font-size:58px;line-height:1.08;font-weight:800;letter-spacing:-1px}h1 b{color:${VIOLET}}
.l p{font-size:25px;color:#44496b;line-height:1.4}
.r{position:absolute;right:70px;top:50px;width:560px;height:460px}
.pn{position:absolute;right:0;top:0;width:380px;height:460px;border-radius:14px;overflow:hidden;border:1px solid #d0d5f1;box-shadow:0 22px 50px rgba(70,35,150,.25);background:#fff}
.pn img{position:absolute;right:0;top:0;width:1160px;margin-left:0;transform-origin:top right}
.pp{position:absolute;left:0;top:90px;width:190px;border-radius:12px;overflow:hidden;border:1px solid #d0d5f1;box-shadow:0 22px 50px rgba(70,35,150,.3);background:#fff}
.pp img{display:block;width:190px}</style>
<div class=l><img src="${LOGO}"><h1>Stop filling out applications <b>by hand.</b></h1><p>Autofill from your own HireLoop server. You review every field and press Submit.</p></div>
<div class=r><div class=pn><img src="${pngUri(panel)}" style="width:1160px;right:-12px;top:-12px"></div><div class=pp><img src="${pngUri(popup)}"></div></div>`;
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

const panelA = await capturePanel(browser, "list");
const panelC = await capturePanel(browser, "draft");
const popup = await capturePopup(browser);

write(path.join(outDir, "promo-small-440x280.png"), await render(promoSmall(), 440, 280));
write(path.join(outDir, "promo-marquee-1400x560.png"), await render(promoMarquee(popup, panelA), 1400, 560));
write(path.join(outDir, "screenshot-1-1280x800.png"), await render(shotPage({
  headline: "Fill the whole form. Review every field.", sub: "What your saved data answers is filled. What it does not answer is listed under Needs you.", inner: browserWin(panelA) }), 1280, 800));
write(path.join(outDir, "screenshot-2-1280x800.png"), await render(popupSlide(popup), 1280, 800));
write(path.join(outDir, "screenshot-3-1280x800.png"), await render(shotPage({
  headline: "Written questions get a draft you can edit.", sub: "Press Autofill with HireLoop AI in a written question's box. It writes from your saved experience, and a box with text is never replaced.", inner: browserWin(panelC) }), 1280, 800));
write(path.join(outDir, "screenshot-4-1280x800.png"), await render(featureSlide(), 1280, 800));
write(ogPath, await render(ogCard(), 1200, 630, { scale: 2, type: "jpeg", quality: 92 }));
await browser.close();
