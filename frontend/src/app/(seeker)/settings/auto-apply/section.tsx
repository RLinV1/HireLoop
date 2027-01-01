import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { TextLink } from "@/components/ui/text-link";
import { getAutoApplySettings } from "@/lib/auto-apply-settings-actions";

import { AutoApplyPermission } from "../../auto-apply/permission";
import { AllowSwitch } from "./allow-switch";
import { SettingSwitch } from "./setting-switch";

/**
 * Settings > Auto Apply: the student's permission for Auto Apply to run, off
 * until they agree to what it does (../../auto-apply/permission.tsx), and
 * Submit for Me, on until they turn it off (Raymond's calls, 2026-12-30).
 * Submit Without Review and Create Accounts for Me were switches here until
 * then: the permission covers both. A failed read says so, never a guessed
 * state.
 */
export async function AutoApplySection() {
  const settings = await getAutoApplySettings();
  return (
    <Card as="section" aria-labelledby="auto-apply-settings" className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <SectionHeading as="h3" id="auto-apply-settings">
            Auto Apply
          </SectionHeading>
          <p id="enabled-line" className="text-note text-ink-meta">
            HireLoop creates the account, signs in, fills every step and answers written questions
            for each job in your queue. CAPTCHAs and questions it can&apos;t answer wait for you. If
            a site emails you a code, it needs{" "}
            <TextLink href="/settings/notifications">Fill Verification Codes From Gmail</TextLink>.
          </p>
        </div>
        {settings && (
          <AutoApplyPermission>
            <AllowSwitch
              key={String(settings.enabled)}
              initial={settings.enabled}
              labelledBy="auto-apply-settings"
              describedBy="enabled-line"
            />
          </AutoApplyPermission>
        )}
      </div>
      {settings == null ? (
        <LoadFailed title="Your Auto Apply Settings Aren't Loading Right Now" compact>
          We couldn&apos;t reach your settings. Try again in a few minutes.
        </LoadFailed>
      ) : (
        <div className="border-border-subtle flex items-center gap-4 border-t pt-4">
          <div className="min-w-0 flex-1">
            <p id="submit_for_me-label" className="text-label text-ink font-semibold">
              Submit for Me
            </p>
            <p id="submit_for_me-line" className="text-note text-ink-meta">
              Auto Apply also presses Submit, without you reading the application first. Turn this
              off to press Submit yourself. You can&apos;t take an application back once it is sent.
            </p>
          </div>
          <SettingSwitch
            initial={settings.submit_for_me}
            name="submit_for_me"
            labelledBy="submit_for_me-label"
            describedBy="submit_for_me-line"
          />
        </div>
      )}
    </Card>
  );
}
