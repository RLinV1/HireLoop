import { DownloadSimpleIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { DESKTOP_DOWNLOAD_URL } from "@/lib/auto-apply-desktop";
import { cn } from "@/lib/cn";
import { SHARE_DEFAULTS, SHARE_IMAGE } from "@/lib/share-card";

import { PrimaryButton, SecondaryButton } from "./buttons";
import { ClosingCta } from "./closing-cta";
import { ClosingOrbit } from "./closing-orbit";
import { getStarted, hero, homeDescription, site, testimonial } from "./data";
import { DraftLines } from "./draft-lines";
import { GrowIn } from "./grow-in";
import { CONTAINER, PANEL, PANEL_INSET, studioGround, TYPE } from "./layout-parts";
import { LogoStrip } from "./logo-strip";
import { ExtensionSection, FourStops, ProblemSection, SelfHostSection } from "./loop-sections";
import { SessionSwap } from "./session-swap";
import { SignUpSwap } from "./sign-up-swap";
import { EmailSignUpLink, SocialSignUpButton } from "./social-sign-up";
import { Testimonial } from "./testimonial";
import { TheLoop } from "./the-loop";
import { ApprovedLink, WaitlistButton } from "./waitlist-button";

/** The home page's link preview has room for the whole tagline. */
const shareTitle = `${site.name}: ${site.tagline}`;

export const metadata: Metadata = {
  title: { absolute: `${site.name} · ${site.tabTitle}` },
  description: homeDescription,
  alternates: { canonical: "/" },
  openGraph: { ...SHARE_DEFAULTS, url: "/", title: shareTitle, description: homeDescription },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: homeDescription,
    images: [SHARE_IMAGE],
  },
};

/**
 * The page at /, rebuilt in the Orbit revamp (2026-12-13, the user's pick
 * of the mockups; docs/sessions/2026-12-13-brand-revamp.md) on the same
 * drafting grid, paper white and colour blends: the hero says what HireLoop
 * is over its figure, the loop (the-loop.tsx), where one application goes
 * round the four products; then where the jobs come from (the logo strip),
 * the problem against the loop, the four stops (each a link to its feature
 * page), the Chrome extension, self-hosting, and get started (closing-cta.tsx),
 * which runs into the footer. The sections this replaced (the city hero,
 * the problems, That's why HireLoop exists, the product sections) are off
 * the page and their files stay, as every earlier scene's did. Every call
 * to action leads into the app's own sign-up, log-in or OAuth flow.
 */
export default function LandingPage() {
  return (
    <main id="main" className="flex-1">
      {/* Hero (redrawn 2026-11-21; its figure since the Orbit revamp,
          2026-12-13): the first screen, on the page's own white ground, in
          the drafting grid's frame, the page's first, so its side lines
          start the rail every section below continues. The headline, its
          line and the sign-up pair are centred, and the loop runs under
          them. The frame hangs from the header: its top edge is the
          header's foot line (header.tsx draws it), so the section has no
          padding above. */}
      <section data-hero-panel className="@container relative flex flex-col pb-10 sm:pb-16">
        <div className={cn(CONTAINER, "flex flex-1 flex-col")}>
          <div className="relative flex flex-1 flex-col">
            <DraftLines gap="1.5rem" first />
            <div className="relative z-[2] mx-auto w-full pt-14 text-center sm:pt-20 lg:pt-24">
              {/* One line from lg up, sized by the window's width (4.6vw,
                  48 to 68px: the line is about 15.4em wide, so 71% of the
                  window, and 1047px at most in a column of 1088px), so it
                  stays inside the rails and its own box. At 72px in a box
                  held to 64rem it ran 86px past the box's right edge on a
                  wide screen: off centre, and its last words cut off until
                  the entrance ended (the user's catch, 2026-11-23). */}
              <h1
                className={cn(
                  TYPE.display,
                  "hero-reveal text-ink lg:text-[clamp(3rem,4.6vw,4.25rem)] lg:whitespace-nowrap",
                )}
                style={{ "--rd": ".15s" } as CSSProperties}
              >
                {hero.title}
              </h1>
              <p
                className={cn(TYPE.lead, "hero-reveal text-ink-muted mx-auto mt-5 max-w-2xl")}
                style={{ "--rd": ".3s" } as CSSProperties}
              >
                {hero.subtitle}
              </p>
              {/* The sign-up pair for a visitor, or one Open HireLoop for a
                  signed-in student, as the header does (`SessionSwap`:
                  both are drawn, and landing.css shows one by <html
                  data-signed-in>, so the page stays prerendered). The hero
                  offered "Sign up" to a student the header already greeted
                  with Open HireLoop (2026-11-21). Then Download for Mac
                  (KAN-922) as a `SecondaryButton`, only while there is a
                  build. The row wraps, so a third button needs no other
                  change. */}
              <div
                className="hero-reveal mt-7 flex w-full flex-col flex-wrap items-center justify-center gap-3 sm:flex-row"
                style={{ "--rd": ".4s" } as CSSProperties}
              >
                <SessionSwap
                  signedOut={
                    <SignUpSwap
                      open={
                        <>
                          <SocialSignUpButton provider="google" />
                          <SocialSignUpButton provider="linkedin_oidc" />
                        </>
                      }
                      inviteOnly={<WaitlistButton size="lg" />}
                    />
                  }
                  signedIn={
                    <PrimaryButton href="/go-home" prefetch={false} size="lg">
                      Open HireLoop
                    </PrimaryButton>
                  }
                />
                {DESKTOP_DOWNLOAD_URL && (
                  <SecondaryButton href={site.download.href}>
                    <DownloadSimpleIcon aria-hidden className="size-5" />
                    Download for Mac
                  </SecondaryButton>
                )}
                <SessionSwap
                  signedOut={
                    <div className="w-full text-center sm:basis-full">
                      <SignUpSwap open={<EmailSignUpLink />} inviteOnly={<ApprovedLink />} />
                    </div>
                  }
                  signedIn={null}
                />
              </div>
            </div>
            {/* The figure under the words: the loop (the-loop.tsx), the
                hero's own visual since the Orbit revamp. It comes in after
                the buttons. */}
            <div
              className="hero-reveal relative z-[2] mt-12 sm:mt-14"
              style={{ "--rd": ".55s" } as CSSProperties}
            >
              <TheLoop />
            </div>
          </div>
        </div>
      </section>

      {/* Real employers, drifting: logo-strip.tsx. The page's one word on
          where the jobs come from: a hiring-systems section at the foot
          said it again and went (the team's call, 2026-11-23). */}
      <LogoStrip />

      {/* The Orbit revamp's sections (loop-sections.tsx): the problem
          against the loop, the four stops, the extension, self-hosting. */}
      <ProblemSection />
      <FourStops />
      <ExtensionSection />
      <SelfHostSection />

      {/* Get started, the page's last word before the footer
          (closing-cta.tsx), on HireLoop's violet blend at half a box's
          strength, since its words sit straight on it (the user's catch,
          2026-11-23: at full strength the ink text was hard to look at). "You stay in control"
          stood here until the user archived it (2026-11-23). */}
      <div className="mt-8 sm:mt-12">
        <ClosingCta
          title={getStarted.title}
          subtitle={getStarted.subtitle}
          background={studioGround({ glow: "var(--color-brand)", strength: 22 })}
          backdrop={<ClosingOrbit />}
        />
      </div>

      {/* Testimonial, read word by word: testimonial.tsx. Hidden until a
          real quote replaces the placeholder (`testimonial.show`). */}
      {testimonial.show && (
        <section className={cn(PANEL_INSET, "mt-2 sm:mt-6")}>
          <GrowIn className={cn(PANEL, "bg-surface py-20 sm:py-28")}>
            <div className={CONTAINER}>
              <Testimonial />
            </div>
          </GrowIn>
        </section>
      )}
    </main>
  );
}
