import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { FPS, SCENES } from "./cues.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const shots = path.resolve(args.shots || "film-out/shots");
const out = path.resolve(args.out || "film-out");
const PART = 2 * FPS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
fs.mkdirSync(out, { recursive: true });

const server = http.createServer((req, res) => {
  const name = path.basename(new URL(req.url, "http://x").pathname);
  const file = path.join(req.url.startsWith("/shots/") ? shots : here, name);
  if (!fs.existsSync(file) || !TYPES[path.extname(file)]) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] });
  fs.createReadStream(file).pipe(res);
}).listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ["--force-color-profile=srgb", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-checker-imaging", "--force-gpu-mem-available-mb=4096"] });

async function open(ids) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const cdp = await page.context().newCDPSession(page);
  page.on("pageerror", (e) => { throw e; });
  await page.goto(`http://127.0.0.1:${server.address().port}/film.html?scenes=${ids.join(",")}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  const frame = async (t, options) => {
    await page.evaluate((at) => new Promise((done) => { window.seek(at); requestAnimationFrame(() => requestAnimationFrame(done)); }), t);
    return Buffer.from((await cdp.send("Page.captureScreenshot", { ...options, optimizeForSpeed: true })).data, "base64");
  };
  const first = await frame(0, { format: "png" });
  assert.deepEqual([first.readUInt32BE(16), first.readUInt32BE(20)], [1920, 1080], "a frame is not 1080p");
  return { page, frame };
}
const near = (t) => SCENES.filter((s) => t >= s.from - 0.3 && t < s.to + 0.4).map((s) => s.id);

if (args.stills) {
  for (const t of args.stills.split(",").map(Number)) {
    const { page, frame } = await open(near(t));
    fs.writeFileSync(path.join(out, `still-${t.toFixed(2).padStart(5, "0")}.png`), await frame(t, { format: "png" }));
    await page.close();
  }
} else {
  const only = args.scenes?.split(",");
  for (const scene of SCENES.filter((s) => !only || only.includes(s.id))) {
    const end = Math.round(scene.to * FPS);
    const parts = [];
    for (let first = Math.round(scene.from * FPS); first < end; first += PART) {
      const file = path.join(out, `part-${String(first).padStart(5, "0")}.mkv`);
      if (!("resume" in args && fs.existsSync(file))) parts.push({ file, first, last: Math.min(first + PART, end) });
    }
    if (!parts.length) continue;
    const { page, frame } = await open([scene.id, ...SCENES.filter((s) => s.from === scene.to || s.to === scene.from).map((s) => s.id)]);
    for (const { file, first, last } of parts) {
      const began = Date.now();
      const draft = file.replace("part-", "draft-");
      const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-threads", "2", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-vf", "scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-threads", "3", "-rc-lookahead", "5", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", draft], { stdio: ["pipe", "inherit", "inherit"] });
      const closed = once(ffmpeg, "close");
      for (let f = first; f < last; f += 1) {
        const image = await frame(f / FPS, { format: "jpeg", quality: 97 });
        if (!ffmpeg.stdin.write(image)) await once(ffmpeg.stdin, "drain");
      }
      ffmpeg.stdin.end();
      const [code] = await closed;
      if (code) throw new Error(`ffmpeg failed on ${scene.id}`);
      fs.renameSync(draft, file);
      console.log(`# ${scene.id} to ${last / FPS} s, ${Math.round((Date.now() - began) / (last - first))} ms a frame`);
    }
    await page.close();
  }
}
await browser.close();
server.close();
