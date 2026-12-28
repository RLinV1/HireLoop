import type { ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { CompanyLogo } from "@/components/company-logo";
import { ExternalLinkIcon, LinkedInIcon } from "@/components/icons";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { linkedInFor, type ConnectionKind } from "@/lib/connections";
import type { LogoSrc } from "@/lib/job-logo";

export const PEOPLE_GRID =
  "mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] items-start gap-2";

const ACTION = buttonClasses({ variant: "ghost", size: "inline" });

type Look = { label: string; tone: BadgeTone; colors: string };

const BRAND = "bg-brand-tint text-brand";
type Kind = ConnectionKind | "known" | "posting";

const LOOKS: Record<Kind, Look> = {
  recruiter: { label: "Recruiter", tone: "brand", colors: BRAND },
  hiring_team: {
    label: "Hiring Team",
    tone: "warning",
    colors: "bg-warning-tint text-warning",
  },
  peers: { label: "Works There", tone: "advanced", colors: "bg-advanced-tint text-advanced" },
  alumni: { label: "Alumni", tone: "positive", colors: "bg-positive-tint text-positive-ink" },
  company: { label: "Company", tone: "brand", colors: BRAND },
  posting: { label: "In the Posting", tone: "brand", colors: BRAND },
  known: { label: "You Know Them", tone: "positive", colors: "bg-positive-tint text-positive-ink" },
};

export function PersonCard({
  name,
  title,
  kind,
  why,
  email,
  href,
  person = true,
  company,
  logo,
  children,
}: {
  name: string;
  title?: string | null;
  kind: Kind;
  why?: ReactNode;
  email?: string | null;
  href?: string | null;
  /** False for a recruiting inbox, which has no LinkedIn. */
  person?: boolean;
  company: string;
  logo: LogoSrc;
  children?: ReactNode;
}) {
  const look = LOOKS[kind];
  const linkedin = person ? linkedInFor(name, company, href ?? null) : null;
  return (
    <Card as="li" padding="sm" elevated={false} className="flex items-start gap-3">
      <span className="relative mt-0.5 shrink-0">
        <Avatar name={name} className={cn("text-label size-12", look.colors)} />
        <span aria-hidden="true" className="absolute -right-1.5 -bottom-1.5">
          <CompanyLogo
            name={company}
            src={logo}
            className="ring-panel text-micro size-5 rounded ring-2"
          />
        </span>
      </span>
      <div className="text-body min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <span className="text-ink min-w-0 font-medium break-words">{name}</span>
          <Badge variant="tag" tone={look.tone}>
            {look.label}
          </Badge>
        </div>
        {title && <p className="text-ink-muted break-words">{title}</p>}
        {email && <p className="text-ink break-words">{email}</p>}
        {why && <p className="text-note text-ink-meta break-words">{why}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {linkedin && (
            <a
              href={linkedin.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={ACTION}
            >
              <LinkedInIcon />
              {linkedin.profile ? "LinkedIn Profile" : "Find on LinkedIn"}
              <span className="sr-only"> for {name} (opens in a new tab)</span>
            </a>
          )}
          {href && !linkedin?.profile && (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={ACTION}>
              <ExternalLinkIcon />
              Source
              <span className="sr-only"> for {name} (opens in a new tab)</span>
            </a>
          )}
          {children}
        </div>
      </div>
    </Card>
  );
}
