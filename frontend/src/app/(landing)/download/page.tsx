import {
  AndroidLogoIcon,
  AppleLogoIcon,
  DownloadSimpleIcon,
  LinuxLogoIcon,
  WindowsLogoIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";

import { DESKTOP_DOWNLOADS, MOBILE_APPS } from "@/lib/desktop-app";
import { cn } from "@/lib/cn";

import { BUTTON_SHAPE, BUTTON_SIZES, SecondaryButton } from "../buttons";
import { ClosingCta } from "../closing-cta";
import { site } from "../data";
import { CONTAINER, SectionHeading, studioGround, TYPE } from "../layout-parts";

export const metadata: Metadata = {
  title: "Download",
  description: "Get HireLoop for Windows, Mac, Linux, Android and iPhone.",
  alternates: { canonical: "/download" },
};

const ICONS = {
  mac: AppleLogoIcon,
  windows: WindowsLogoIcon,
  linux: LinuxLogoIcon,
  android: AndroidLogoIcon,
  iphone: AppleLogoIcon,
};

const ORDER = ["windows", "mac", "linux"] as const;
const COMPUTERS = ORDER.flatMap((system) => DESKTOP_DOWNLOADS.filter((d) => d.system === system));

const CARD = "surface-card flex flex-col rounded-[1.75rem] p-7 text-left";

export default function DownloadPage() {
  return (
    <main id="main" className="flex-1">
      <section className={cn(CONTAINER, "pt-16 text-center sm:pt-20 lg:pt-24")}>
        <h1 className={cn(TYPE.display, "text-ink mx-auto max-w-4xl text-balance")}>
          HireLoop on every screen you have
        </h1>
        <p className={cn(TYPE.lead, "text-ink-muted mx-auto mt-5 max-w-2xl")}>
          The same jobs, resumes and tracker as the website, on your computer and your phone. Free,
          with the account you already have.
        </p>
      </section>

      <section aria-labelledby="computer-title" className={cn(CONTAINER, "pt-16 sm:pt-20")}>
        <SectionHeading id="computer-title" title="On your computer" />
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {COMPUTERS.map(({ system, name, files, firstOpen }) => {
            const Icon = ICONS[system];
            return (
              <li key={system} className={CARD}>
                <h3 className={cn(TYPE.card, "text-ink flex items-center gap-3")}>
                  <Icon aria-hidden className="size-7" />
                  {name}
                </h3>
                <div className="mt-6 grid gap-2.5">
                  {files.map(({ label, href }) => (
                    <a
                      key={href}
                      href={href}
                      aria-label={`Download for ${name}: ${label}`}
                      className={cn("primary-btn", BUTTON_SHAPE, BUTTON_SIZES.md)}
                    >
                      <DownloadSimpleIcon aria-hidden className="size-5" />
                      {label}
                    </a>
                  ))}
                </div>
                <p className="text-ink-meta mt-5 text-sm text-pretty">{firstOpen}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="phone-title" className={cn(CONTAINER, "py-16 sm:py-20")}>
        <SectionHeading id="phone-title" title="On your phone" />
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {MOBILE_APPS.map(({ system, name, body, href }) => {
            const Icon = ICONS[system];
            return (
              <li key={system} className={CARD}>
                <h3 className={cn(TYPE.card, "text-ink flex items-center gap-3")}>
                  <Icon aria-hidden className="size-7" />
                  {name}
                </h3>
                <p className="text-ink-muted mt-4 mb-6 text-pretty">{body}</p>
                <div className="mt-auto">
                  <SecondaryButton href={href}>{`Install on ${name}`}</SecondaryButton>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
          <p className="text-ink-muted">Want your applications filled in? That is the extension.</p>
          <SecondaryButton href={site.extension.href}>See the Extension</SecondaryButton>
        </div>
      </section>

      <ClosingCta
        title="Set up HireLoop first"
        subtitle="Every app signs in with your HireLoop account. Sign up free to start."
        background={studioGround({ glow: "var(--color-brand)", strength: 22 })}
      />
    </main>
  );
}
