import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadFailed } from "@/components/ui/load-failed";
import { getAutoApplySettingsOnce } from "@/lib/auto-apply-settings-once";
import { HandSwipeRightIcon } from "@phosphor-icons/react/ssr";

import { getSwipeMatches } from "./actions";
import { SwipeDeck } from "./swipe-deck";

export const metadata: Metadata = { title: "Swipe" };

/**
 * Auto Apply > Swipe (2026-12-23), an experimental feature: the phone apps'
 * deck on the website. Swipe right (or press Queue, or the right arrow
 * key) to queue a match for auto apply, left to skip it, with Undo for the
 * last one. It shows only once the student ticks Swipe on in Settings >
 * Experimental Features; opened by its address before that, it says how.
 */
export default async function SwipePage() {
  const settings = await getAutoApplySettingsOnce();
  if (settings == null) {
    return (
      <LoadFailed title="Swipe Isn't Loading Right Now">
        We couldn&apos;t reach your settings. Try again in a few minutes.
      </LoadFailed>
    );
  }
  if (!settings.swipe_deck) {
    return (
      <EmptyState
        Icon={HandSwipeRightIcon}
        title="Swipe Is an Experimental Feature"
        action={<ButtonLink href="/settings/experimental">Open Experimental Features</ButtonLink>}
      >
        Turn on Swipe in Settings to swipe right on a match to queue it, and left to skip it.
      </EmptyState>
    );
  }
  const matches = await getSwipeMatches();
  if (matches == null) {
    return (
      <LoadFailed title="Your Matches Aren't Loading Right Now">
        We couldn&apos;t reach your matches. Try again in a few minutes.
      </LoadFailed>
    );
  }
  if (matches === "empty") {
    return (
      <EmptyState
        Icon={HandSwipeRightIcon}
        title="Add Your Experience First"
        action={<ButtonLink href="/experiences">Open Experiences</ButtonLink>}
      >
        HireLoop matches jobs against your experiences. Add them, then swipe here.
      </EmptyState>
    );
  }
  return <SwipeDeck initial={matches} submitForMe={settings.enabled && settings.submit_for_me} />;
}
