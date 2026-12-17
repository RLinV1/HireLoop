import { cn } from "@/lib/cn";

import { CONTAINER, TYPE } from "./layout-parts";

/**
 * The video's tag as plain HTML. React leaves `muted` out of server HTML
 * (it sets only the property, after hydration), and a browser decides on
 * autoplay from the attribute, so the tag is written out here to make the
 * video start muted, as the user asked (2026-12-11). The controls unmute it.
 */
const VIDEO_HTML = [
  '<video class="block h-full w-full" autoplay muted loop playsinline controls preload="metadata"',
  ' poster="/demo/hireloop-demo-poster.jpg" aria-label="HireLoop demo video, with captions">',
  '<source src="/demo/hireloop-demo.mp4" type="video/mp4">',
  '<a href="/demo/hireloop-demo.mp4">Download the HireLoop demo video</a>',
  "</video>",
].join("");

/**
 * "See HireLoop work": the narrated demo, on its own page at /demo (demo/page.tsx),
 * linked from the footer's Product column. It sat under the home page's hero
 * until the user moved it to a page of its own (2026-12-12). Made by
 * `extension/test/browser/demo.mjs` on a real local stack (resume reading,
 * the Jobs page, Tailor on a local model, Auto Apply with the extension
 * filling real applications and stopping before Submit, the Tracker) and
 * saved as `public/demo/hireloop-demo.mp4` with a poster frame
 * (`frontend/docs/demo-video.md` says how to record it again). It plays
 * muted, looping, with its captions burned in, so it reads without sound.
 * A plain file the app serves itself: nothing loads from another host.
 */
export function DemoVideo({ heading: Heading = "h2" }: { heading?: "h1" | "h2" }) {
  return (
    <section aria-labelledby="demo-video-title" className="py-14 sm:py-20">
      <div className={cn(CONTAINER, "text-center")}>
        <Heading id="demo-video-title" className={cn(TYPE.chapter, "text-ink")}>
          See HireLoop work
        </Heading>
        <p className={cn(TYPE.lead, "text-ink-muted mx-auto mt-4 max-w-2xl")}>
          One application from start to end: upload a resume, tailor it and press Auto Apply. The
          extension fills the real form and stops before Submit, and the Tracker keeps up.
        </p>
        <div
          className="border-border mx-auto mt-10 aspect-[16/10] w-full max-w-5xl overflow-hidden rounded-2xl border bg-black shadow-[var(--mk-shadow-float)]"
          dangerouslySetInnerHTML={{ __html: VIDEO_HTML }}
        />
      </div>
    </section>
  );
}
