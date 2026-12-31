import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { TextLink } from "@/components/ui/text-link";
import { getAutoApplySettings } from "@/lib/auto-apply-settings-actions";

import { AutoApplyPermission } from "../../auto-apply/permission";
import { AllowSwitch } from "./allow-switch";
import { SettingSwitch } from "./setting-switch";

const ROWS = [
  {
    name: "enabled",
    title: "Auto Apply",
    line: "HireLoop does each queued job for you: it creates the account, signs in, fills every step and answers written questions. CAPTCHAs and questions it can't answer wait for you.",
  },
  {
    name: "submit_for_me",
    title: "Submit for Me",
    line: "Auto Apply also presses Submit, without you reading the application first. Turn this off to press Submit yourself. You can't take an application back once it is sent.",
  },
] as const;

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
      <SectionHeading as="h3" id="auto-apply-settings">
        Auto Apply
      </SectionHeading>
      <p className="text-body text-ink-meta">
        How HireLoop finishes the jobs in your queue. Some sites email you a code: turn on{" "}
        <TextLink href="/settings/notifications">Fill Verification Codes From Gmail</TextLink> for
        those.
      </p>
      {settings == null ? (
        <LoadFailed title="Your Auto Apply Settings Aren't Loading Right Now" compact>
          We couldn&apos;t reach your settings. Try again in a few minutes.
        </LoadFailed>
      ) : (
        <ul className="divide-border-subtle flex flex-col divide-y">
          {ROWS.map(({ name, title, line }) => (
            <li key={name} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p id={`${name}-label`} className="text-label text-ink font-semibold">
                  {title}
                </p>
                <p id={`${name}-line`} className="text-note text-ink-meta">
                  {line}
                </p>
              </div>
              {name === "enabled" ? (
                <AutoApplyPermission>
                  <AllowSwitch
                    key={String(settings.enabled)}
                    initial={settings.enabled}
                    labelledBy={`${name}-label`}
                    describedBy={`${name}-line`}
                  />
                </AutoApplyPermission>
              ) : (
                <SettingSwitch
                  initial={settings[name]}
                  name={name}
                  labelledBy={`${name}-label`}
                  describedBy={`${name}-line`}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
