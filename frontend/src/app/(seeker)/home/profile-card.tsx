import type { ComponentType } from "react";
import {
  EnvelopeSimpleIcon,
  FileTextIcon,
  GraduationCapIcon,
  IdentificationCardIcon,
  LinkIcon,
  PhoneIcon,
  WrenchIcon,
} from "@phosphor-icons/react/ssr";

import { BriefcaseIcon, PencilIcon, PinIcon } from "@/components/icons";
import Link from "@/components/intent-link";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Avatar } from "@/components/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import type { getAutofillAnswers } from "@/lib/autofill-answers-actions";
import type { getBank } from "@/lib/bank-actions";
import { linkText, phoneText } from "@/lib/profile-links";
import type { ProfilePageData } from "@/lib/profile-page-actions";

import { background, workAuthorization } from "./profile-facts";
import { missingFromProfile, WORK_AUTHORIZATION } from "./unfinished";

export async function ProfileCard({
  data,
  answers,
  bank,
}: {
  data: Promise<ProfilePageData>;
  answers: ReturnType<typeof getAutofillAnswers>;
  bank: ReturnType<typeof getBank>;
}) {
  const [{ avatar, profile: read }, saved, held] = await Promise.all([data, answers, bank]);
  const profile = read.profile;
  if (!profile) {
    return (
      <Card as="section" tone="tile" padding="lg" aria-labelledby="home-profile">
        <SectionHeading id="home-profile">Profile</SectionHeading>
        <LoadFailed compact title="Your Profile Isn't Loading Right Now" className="mt-3">
          We couldn&apos;t reach your profile. Try again in a few minutes.
        </LoadFailed>
      </Card>
    );
  }

  const links = [
    { label: "LinkedIn", url: profile.linkedin_url },
    { label: "GitHub", url: profile.github_url },
    { label: "Portfolio", url: profile.portfolio_url },
  ].filter((link) => link.url);
  if (links.length === 0) links.push({ label: "LinkedIn", url: null });
  const known = held.data && background(held.data);
  const missing = missingFromProfile(profile, saved.error ? null : saved.answers);
  return (
    <Card
      as="section"
      tone="tile"
      padding="lg"
      aria-labelledby="home-profile"
      className="flex flex-col"
    >
      <div className="flex items-center gap-3">
        <Avatar name={profile.full_name} src={avatar.url} className="text-label size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2
            id="home-profile"
            className="text-subtitle text-ink truncate"
            title={profile.full_name}
          >
            {profile.full_name}
          </h2>
          {profile.headline && (
            <p className="text-note text-ink-meta truncate" title={profile.headline}>
              {profile.headline}
            </p>
          )}
        </div>
        <ButtonLink href="/profile" variant="secondary" size="sm" aria-label="Edit Profile">
          <PencilIcon />
          Edit
        </ButtonLink>
      </div>
      {missing.length > 0 && (
        <p className="text-note text-ink-meta mt-3 flex items-center gap-2">
          <Badge tone="warning">Unfinished</Badge>
          {missing.length} {missing.length === 1 ? "thing" : "things"} to add
        </p>
      )}
      <ul className={FACTS}>
        <Fact
          Icon={EnvelopeSimpleIcon}
          text={profile.contact_email || profile.email}
          label="Email"
        />
        <Fact
          Icon={PhoneIcon}
          text={profile.phone_number && phoneText(profile.phone_number, profile.phone_country)}
          label="Phone Number"
        />
        <Fact Icon={PinIcon} text={profile.location} label="Location" />
        {links.map(({ label, url }) => (
          <Fact key={label} Icon={LinkIcon} text={url && linkText(url)} label={label} />
        ))}
        {known && (
          <>
            <Fact
              Icon={GraduationCapIcon}
              text={known.education}
              label="Education"
              href="/experiences"
            />
            <Fact
              Icon={BriefcaseIcon}
              text={known.experience}
              label="Experience"
              href="/experiences"
            />
            <Fact Icon={WrenchIcon} text={known.skills} label="Skills" href="/experiences" />
            <Fact
              Icon={FileTextIcon}
              text={known.resume}
              label="Starred Resume"
              add="Resume"
              href="/resumes"
            />
          </>
        )}
        {!saved.error && (
          <Fact
            Icon={IdentificationCardIcon}
            text={workAuthorization(saved.answers)}
            label="Work Authorization"
            add="Answers"
            href={WORK_AUTHORIZATION}
          />
        )}
      </ul>
    </Card>
  );
}

const FACTS =
  "mt-3 grid flex-1 @xl/main:grid-cols-2 @xl/main:gap-x-6 @4xl/main:flex @4xl/main:flex-col";

function Fact({
  Icon,
  text,
  label,
  add = label,
  href = "/profile",
}: {
  Icon: ComponentType<{ className?: string }>;
  text: string | null;
  label: string;
  add?: string;
  href?: string;
}) {
  return (
    <li className="border-border-subtle flex min-h-11 min-w-0 items-center gap-3 border-t py-1 @4xl/main:flex-1">
      <Icon aria-hidden className="text-ink-meta size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-note text-ink-meta">{label}</p>
        {text ? (
          <p className="text-label text-ink truncate" title={text}>
            {text}
          </p>
        ) : (
          <Link
            href={href}
            className="text-label text-brand focus-visible:ring-brand-ring rounded-xs underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            Add {add}
          </Link>
        )}
      </div>
    </li>
  );
}

export function ProfileCardSkeleton() {
  return (
    <Card
      as="section"
      tone="tile"
      padding="lg"
      aria-label="Profile"
      aria-busy="true"
      className="flex flex-col"
    >
      <div aria-hidden="true" className="flex items-center gap-3">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-28 max-w-full" />
          <Skeleton className="h-3 w-20 max-w-full" />
        </div>
      </div>
      <div aria-hidden="true" className={FACTS}>
        {Array.from({ length: 9 }, (_, i) => (
          <div
            key={i}
            className="border-border-subtle flex min-h-11 items-center border-t @4xl/main:flex-1"
          >
            <Skeleton className="h-4 w-full max-w-44" />
          </div>
        ))}
      </div>
    </Card>
  );
}
