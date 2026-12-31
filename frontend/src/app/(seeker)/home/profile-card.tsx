import type { ComponentType } from "react";
import {
  EnvelopeSimpleIcon,
  IdentificationCardIcon,
  LinkIcon,
  PhoneIcon,
} from "@phosphor-icons/react/ssr";

import { PencilIcon, PinIcon } from "@/components/icons";
import Link from "@/components/intent-link";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Avatar } from "@/components/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import type { getAutofillAnswers } from "@/lib/autofill-answers-actions";
import { linkText, phoneText } from "@/lib/profile-links";
import type { ProfilePageData } from "@/lib/profile-page-actions";

import { missingFromProfile } from "./unfinished";

export async function ProfileCard({
  data,
  answers,
}: {
  data: Promise<ProfilePageData>;
  answers: ReturnType<typeof getAutofillAnswers>;
}) {
  const [{ avatar, profile: read }, saved] = await Promise.all([data, answers]);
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

  const link = profile.linkedin_url || profile.github_url || profile.portfolio_url;
  const missing = missingFromProfile(profile, saved.error ? null : saved.answers);
  const unanswered = missing.find((m) => m.href !== "/profile");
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
        <Fact Icon={LinkIcon} text={link && linkText(link)} label="Link" add="LinkedIn" />
        {unanswered && (
          <Fact
            Icon={IdentificationCardIcon}
            text={null}
            label="Work Authorization"
            add="Answers"
            href={unanswered.href}
          />
        )}
      </ul>
    </Card>
  );
}

const FACTS = "mt-4 grid flex-1 gap-2 @xl/main:grid-cols-2 @4xl/main:flex @4xl/main:flex-col";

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
    <li className="bg-well rounded-card flex min-h-14 min-w-0 items-center gap-3 px-3 py-2 @4xl/main:max-h-24 @4xl/main:flex-1">
      <Icon aria-hidden className="text-ink-meta size-5 shrink-0" />
      <div className="min-w-0">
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
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="rounded-card min-h-14 @4xl/main:max-h-24 @4xl/main:flex-1" />
        ))}
      </div>
    </Card>
  );
}
