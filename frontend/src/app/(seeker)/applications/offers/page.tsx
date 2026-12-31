import type { Metadata } from "next";

import { HandshakeIcon } from "@phosphor-icons/react/ssr";

import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadFailed } from "@/components/ui/load-failed";
import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../../gutter";
import { getTrackerUnscored } from "../data";
import { offersOf } from "../offers";
import { OfferCard } from "./offer-card";

export const metadata: Metadata = {
  title: "Offers",
  description: "Compare your job offers side by side.",
};

export default async function OffersPage() {
  const { applications, error } = await getTrackerUnscored();
  const offers = offersOf(applications ?? []);

  return (
    <div className={cn("flex-1 py-6", SEEKER_GUTTER)}>
      <h1 className="text-title text-ink">{offers.length > 1 ? "Compare Offers" : "Offers"}</h1>
      {error != null ? (
        <LoadFailed title="Your Offers Aren't Loading Right Now" className="mt-4">
          We couldn&apos;t reach your Tracker. Try again in a few minutes.
        </LoadFailed>
      ) : offers.length === 0 ? (
        <EmptyState
          Icon={HandshakeIcon}
          title="No Offers Yet"
          className="mt-4"
          action={
            <ButtonLink href="/applications" variant="secondary" size="sm">
              Open Tracker
            </ButtonLink>
          }
        >
          Move an application to Offer on your Tracker and it shows up here.
        </EmptyState>
      ) : (
        <>
          <p className="text-body text-ink-meta mt-1">
            Type what each employer told you. Only you see it.
          </p>
          <ul className="mt-4 grid gap-4 md:auto-cols-[minmax(18rem,26rem)] md:grid-flow-col md:overflow-x-auto md:pb-2">
            {offers.map((app) => (
              <li key={app.id}>
                <OfferCard
                  jobId={app.id}
                  company={app.company}
                  role={app.role}
                  offer={app.offer ?? {}}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
