import {
  AppWindowIcon,
  AppleLogoIcon,
  BellIcon,
  DownloadSimpleIcon,
  LinuxLogoIcon,
  RocketLaunchIcon,
  WindowsLogoIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";

import { Logo } from "@/components/logo";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { DESKTOP_DOWNLOADS } from "@/lib/desktop-app";

import { SEEKER_GUTTER } from "../gutter";

export const metadata: Metadata = {
  title: "Desktop App",
  description: "Install HireLoop on your Mac, Windows or Linux computer.",
};

const SYSTEM_ICON = { mac: AppleLogoIcon, windows: WindowsLogoIcon, linux: LinuxLogoIcon };

const REASONS = [
  {
    Icon: AppWindowIcon,
    title: "Its Own Window",
    text: "The same HireLoop you use here, out of your browser's tabs.",
  },
  {
    Icon: BellIcon,
    title: "Told When a Job Needs You",
    text: "A notification, and a count beside the clock or in the menu bar.",
  },
  {
    Icon: RocketLaunchIcon,
    title: "Ready at Login",
    text: "It can open with your computer. You turn that on in its menu.",
  },
];

export default function DesktopPage() {
  return (
    <div className={cn("max-w-app mx-auto flex w-full flex-1 flex-col gap-4 py-6", SEEKER_GUTTER)}>
      <Card as="section" tone="tile" padding="lg" aria-labelledby="desktop-hero">
        <div className="flex items-center gap-4">
          <Logo size="mark" decorative />
          <div>
            <h2 id="desktop-hero" className="text-title text-ink">
              HireLoop on Your Computer
            </h2>
            <p className="text-body text-ink-muted">
              Free, for Mac, Windows and Linux. You sign in with the account you have.
            </p>
          </div>
        </div>
        <ul className="mt-6 grid gap-5 sm:grid-cols-3">
          {REASONS.map(({ Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon aria-hidden className="text-brand size-5 shrink-0" />
              <div>
                <h3 className="text-label text-ink font-medium">{title}</h3>
                <p className="text-note text-ink-meta">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <ul className="grid gap-4 md:grid-cols-3">
        {DESKTOP_DOWNLOADS.map(({ system, name, files, firstOpen }) => {
          const Icon = SYSTEM_ICON[system];
          return (
            <Card as="li" key={system} tone="tile" padding="lg" className="flex flex-col">
              <h3 className="text-subtitle text-ink flex items-center gap-2">
                <Icon aria-hidden weight="fill" className="size-5" />
                {name}
              </h3>
              <div className="mt-4 flex flex-col gap-2">
                {files.map(({ label, href }, i) => (
                  <a
                    key={href}
                    href={href}
                    aria-label={`Download for ${name}: ${label}`}
                    className={buttonClasses({ variant: i === 0 ? "default" : "secondary" })}
                  >
                    <DownloadSimpleIcon aria-hidden />
                    {label}
                  </a>
                ))}
              </div>
              <p className="text-note text-ink-meta mt-4">{firstOpen}</p>
            </Card>
          );
        })}
      </ul>

      <p className="text-note text-ink-meta">
        The app asks for your HireLoop address the first time: the one in your browser now. It never
        fills or sends an application. The Chrome extension does the filling.
      </p>
    </div>
  );
}
