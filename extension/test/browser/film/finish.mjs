import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { FPS, LENGTH } from "./cues.mjs";

const out = path.resolve(process.argv[2] || "film-out");
const here = path.dirname(fileURLToPath(import.meta.url));
const at = (name) => path.join(out, name);
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });

execFileSync(process.execPath, [path.join(here, "music.mjs"), at("music.wav")], { stdio: "inherit" });
const parts = fs.readdirSync(out).filter((name) => /^part-\d+\.mkv$/.test(name)).sort();
fs.writeFileSync(at("parts.txt"), parts.map((name) => `file '${name}'\n`).join(""));
const input = ["-threads", "2", "-f", "concat", "-safe", "0", "-i", at("parts.txt"), "-i", at("music.wav"), "-map", "0:v", "-map", "1:a"];
const sound = ["-af", "loudnorm=I=-14:TP=-1.5:LRA=7,afade=t=out:st=78.5:d=1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "256k"];
const colour = ["-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", "-movflags", "+faststart"];
ffmpeg(...input, "-c:v", "libx264", "-preset", "medium", "-profile:v", "high", "-level", "4.2", "-crf", "17", "-threads", "3", "-rc-lookahead", "15", ...colour, ...sound, at("hireloop-film.mp4"));
ffmpeg("-ss", "78.5", "-i", at("hireloop-film.mp4"), "-frames:v", "1", "-q:v", "2", at("hireloop-film-poster.jpg"));

const web = ["-i", at("hireloop-film.mp4"), "-vf", "fps=30", "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-b:v", "1230k", "-maxrate", "4000k", "-bufsize", "8000k", "-threads", "2", "-rc-lookahead", "30", ...colour, "-passlogfile", at("web")];
ffmpeg(...web, "-pass", "1", "-an", "-f", "null", "-");
ffmpeg(...web, "-pass", "2", "-c:a", "aac", "-b:a", "128k", at("hireloop-film-web.mp4"));
assert.ok(fs.statSync(at("hireloop-film-web.mp4")).size < 15e6);

const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_packets", "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_read_packets,pix_fmt:format=duration,size", "-of", "json", at("hireloop-film.mp4")]));
const video = info.streams.find((s) => s.width);
assert.deepEqual([video.width, video.height, video.r_frame_rate, Number(video.nb_read_packets)], [1920, 1080, `${FPS}/1`, LENGTH * FPS]);
assert.ok(info.streams.some((s) => s.codec_name === "aac"));
console.log(`# ${video.width}x${video.height} ${video.codec_name} ${FPS} fps, ${Number(info.format.duration).toFixed(1)} s, ${(info.format.size / 1e6).toFixed(1)} MB`);
