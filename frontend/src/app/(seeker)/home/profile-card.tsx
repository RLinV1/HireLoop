import type { ComponentType } from "react";
import { EnvelopeSimpleIcon, LinkIcon, PhoneIcon } from "@phosphor-icons/react/ssr";

import { PencilIcon, PinIcon } from "@/components/icons";
import Link from "@/components/intent-link";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Avatar } from "@/components/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { linkText, phoneText } from "@/lib/profile-links";
import type { ProfilePageData } from "@/lib/profile-page-actions";

export async function ProfileCard({ data }: { data: Promise<ProfilePageData> }) {
  const { avatar, profile: read } = await data;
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
  return (
    <Card as="section" tone="tile" padding="lg" aria-labelledby="home-profile">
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
      <ul className="text-note text-ink-muted mt-3 flex flex-col gap-1.5">
        <Fact Icon={EnvelopeSimpleIcon} text={profile.contact_email || profile.email} add="Email" />
        <Fact
          Icon={PhoneIcon}
          text={profile.phone_number && phoneText(profile.phone_number, profile.phone_country)}
          add="Phone Number"
        />
        <Fact Icon={PinIcon} text={profile.location} add="Location" />
        <Fact Icon={LinkIcon} text={link && linkText(link)} add="LinkedIn" />
      </ul>
    </Card>
  );
}

function Fact({
  Icon,
  text,
  add,
}: {
  Icon: ComponentType<{ className?: string }>;
  text: string | null;
  add: string;
}) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon aria-hidden className="text-ink-meta size-4 shrink-0" />
      {text ? (
        <span className="truncate" title={text}>
          {text}
        </span>
      ) : (
        <Link
          href="/profile"
          className="text-brand focus-visible:ring-brand-ring rounded-xs underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Add {add}
        </Link>
      )}
    </li>
  );
}

export function ProfileCardSkeleton() {
  return (
    <Card as="section" tone="tile" padding="lg" aria-label="Profile" aria-busy="true">
      <div aria-hidden="true" className="flex items-center gap-3">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-28 max-w-full" />
          <Skeleton className="h-3 w-20 max-w-full" />
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 flex flex-col gap-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-40 max-w-full" />
        ))}
      </div>
    </Card>
  );
}
