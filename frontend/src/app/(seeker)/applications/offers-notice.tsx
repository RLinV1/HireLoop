import { HandshakeIcon } from "@phosphor-icons/react/ssr";

import Link from "@/components/intent-link";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

import { LocalDate } from "../local-time";
import type { Application } from "../tracker";
import { getNow } from "./data";
import { nextAnswer, offersOf } from "./offers";

export const OFFERS_HREF = "/applications/offers";

export function OffersNotice({
  applications,
  onlyDated = false,
  className,
}: {
  applications: Application[];
  onlyDated?: boolean;
  className?: string;
}) {
  const offers = offersOf(applications);
  const next = nextAnswer(applications, getNow());
  if (offers.length === 0 || (onlyDated && !next)) return null;
  return (
    <Notice
      Icon={HandshakeIcon}
      className={className}
      actions={
        <Link href={OFFERS_HREF} className={buttonClasses({ variant: "section" })}>
          {offers.length > 1 ? "Compare Offers" : "Offer Details"}
        </Link>
      }
    >
      {next ? (
        <>
          Answer {next.app.company} by <LocalDate at={next.by} />.
        </>
      ) : offers.length > 1 ? (
        `You have ${offers.length} offers. Put them side by side.`
      ) : (
        `You have an offer from ${offers[0].company}. Add its pay and the day to answer by.`
      )}
    </Notice>
  );
}
