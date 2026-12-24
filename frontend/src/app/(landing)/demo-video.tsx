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
  ' poster="/demo/hireloop-film-poster.jpg" aria-label="HireLoop demo film, with on-screen text and music">',
  '<source src="/demo/hireloop-film.mp4" type="video/mp4">',
  '<a href="/demo/hireloop-film.mp4">Download the HireLoop demo film</a>',
  "</video>",
].join("");

/**
 * "See HireLoop work": the animated film, on its own page at /demo (demo/page.tsx),
 * linked from the footer's Product column. It sat under the home page's hero
 * until the user moved it to a page of its own (2026-12-12). Rendered by
 * `extension/test/browser/film/` from the real web app and extension with
 * made-up data, and saved as `public/demo/hireloop-film.mp4` with a poster
 * frame (`frontend/docs/demo-film.md` says how to render it again). The user
 * chose it over the recorded tour (2026-12-23). It plays muted, looping,
 * with its text on screen, so it reads without sound.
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
          One application from start to end: find a job, tailor your resume and press Auto Apply.
          The extension fills the form, you press Submit, and the Tracker keeps up. The people and
          companies are made up.
        </p>
        <div
          className="border-border mx-auto mt-10 aspect-video w-full max-w-5xl overflow-hidden rounded-2xl border bg-black shadow-[var(--mk-shadow-float)]"
          dangerouslySetInnerHTML={{ __html: VIDEO_HTML }}
        />
      </div>
    </section>
  );
}
