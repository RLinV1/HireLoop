import { cn } from "@/lib/cn";

import { CONTAINER, TYPE } from "./layout-parts";

/**
 * "See HireLoop work": the recorded walk through the app, under the hero.
 * The video is made by `extension/test/browser/demo.mjs` against a real
 * local stack (sign-up, resume reading, Jobs page, ATS score, tailoring
 * and a cover letter on a local model, the extension filling a mock
 * application and stopping before Submit) and saved as
 * `public/demo/hireloop-demo.mp4` with its first frame as the poster
 * (`frontend/docs/demo-video.md` says how to record it again). It is a
 * plain file served by the app itself: nothing loads from another host,
 * and `preload="none"` keeps the page light until a visitor presses play.
 */
export function DemoVideo() {
  return (
    <section aria-labelledby="demo-video-title" className="py-14 sm:py-20">
      <div className={cn(CONTAINER, "text-center")}>
        <h2 id="demo-video-title" className={cn(TYPE.chapter, "text-ink")}>
          See HireLoop work
        </h2>
        <p className={cn(TYPE.lead, "text-ink-muted mx-auto mt-4 max-w-2xl")}>
          About four minutes on a real local install: read a resume, score it for a job, tailor it, write
          a cover letter, then let the extension fill an application and stop before Submit.
        </p>
        <video
          className="border-border mx-auto mt-10 aspect-[16/10] w-full max-w-5xl rounded-2xl border bg-black shadow-[var(--mk-shadow-float)]"
          controls
          playsInline
          preload="none"
          poster="/demo/hireloop-demo-poster.jpg"
        >
          <source src="/demo/hireloop-demo.mp4" type="video/mp4" />
          <a href="/demo/hireloop-demo.mp4">Download the HireLoop demo video</a>
        </video>
      </div>
    </section>
  );
}
