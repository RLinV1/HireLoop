// A sharp recording of one tab for the demo videos. Playwright's own
// recordVideo encodes VP8 at a low, fixed bitrate, so text came out soft
// (Raymond, 2026-12-12: "the video quality is kinda low"). This asks Chrome
// for the tab's frames as JPEGs at the page's full pixel size (with
// deviceScaleFactor 2, twice the viewport), keeps each with the moment it
// arrived, and joins them into an H.264 file at the frame rate the video
// needs. Needs ffmpeg on PATH.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Starts recording `page`. Answers { t0, stop(out, { width, height }) }: t0
 * is the Date.now() the recording's 0 ms stands for (pass `t0` to share one
 * clock between two recordings); stop writes `out`, an MP4 of `width` x
 * `height` (default 1920 x 1200; a smaller frame, such as a page made
 * narrower for a while, sits top left on white), and answers its path, or
 * null with no frames.
 */
export async function screencast(context, page, dir, { maxWidth = 2880, maxHeight = 1800, quality = 92, t0: start = Date.now() } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const t0 = start;
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
    const file = path.join(dir, `${String(frames.length).padStart(6, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    frames.push([file, Date.now() - t0]);
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality, maxWidth, maxHeight, everyNthFrame: 1 });

  async function stop(out, { width = 1920, height = 1200 } = {}) {
    await cdp.send("Page.stopScreencast").catch(() => {});
    const end = Date.now() - t0;
    if (!frames.length) return null;
    // Chrome sends a frame only when the tab changes: each one holds until
    // the next. The first holds from 0, so times match t0.
    const lines = [];
    frames.forEach(([file], i) => {
      const from = i === 0 ? 0 : frames[i][1];
      const to = i + 1 < frames.length ? frames[i + 1][1] : end;
      lines.push(`file '${file}'`, `duration ${Math.max(0.001, (to - from) / 1000).toFixed(3)}`);
    });
    lines.push(`file '${frames[frames.length - 1][0]}'`);
    const list = path.join(dir, "frames.txt");
    fs.writeFileSync(list, lines.join("\n"));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
      "-vf", `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${width}:${height}:0:0:white,fps=25,format=yuv420p`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", out]);
    return out;
  }
  return { t0, stop };
}
