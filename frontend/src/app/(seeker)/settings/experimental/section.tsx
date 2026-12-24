import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { getAutoApplySettings } from "@/lib/auto-apply-settings-actions";

import { SettingSwitch } from "../auto-apply/setting-switch";

/**
 * Settings > Experimental Features (2026-12-23): features still being
 * tried out, each off until the student ticks it on. The first is Swipe, the
 * phone apps' deck on the website as a tab of Auto Apply. On the phone
 * apps it is the main screen and always on.
 */
export async function ExperimentalSection() {
  const settings = await getAutoApplySettings();
  return (
    <Card as="section" aria-labelledby="experimental-settings" className="flex flex-col gap-4">
      <SectionHeading as="h3" id="experimental-settings">
        Experimental Features
      </SectionHeading>
      <p className="text-body text-ink-meta">Try features that are still being worked on.</p>
      {settings == null ? (
        <LoadFailed title="Your Settings Aren't Loading Right Now" compact>
          We couldn&apos;t reach your settings. Try again in a few minutes.
        </LoadFailed>
      ) : (
        <ul className="flex flex-col">
          <li className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p
                id="swipe_deck-label"
                className="text-label text-ink flex items-center gap-2 font-semibold"
              >
                Swipe
                <Badge tone="inert">Experimental</Badge>
              </p>
              <p id="swipe_deck-line" className="text-note text-ink-meta">
                Add a Swipe tab to Auto Apply: swipe right on a match to queue it, left to skip it.
              </p>
            </div>
            <SettingSwitch
              initial={settings.swipe_deck}
              name="swipe_deck"
              labelledBy="swipe_deck-label"
              describedBy="swipe_deck-line"
            />
          </li>
        </ul>
      )}
    </Card>
  );
}
