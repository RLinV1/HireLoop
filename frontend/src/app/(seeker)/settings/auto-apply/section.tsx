import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { getAutoApplySettings } from "@/lib/auto-apply-settings-actions";

import { SettingSwitch } from "./setting-switch";

const ROWS = [
  {
    name: "submit_for_me",
    title: "Submit for Me",
    line: "Press Submit on a queued job's form once every field it needs is filled. Forms with a CAPTCHA, an account to make, an answer HireLoop AI wrote or more than one step wait for you.",
  },
  {
    name: "submit_without_review",
    title: "Submit Without Review",
    line: "Send queued jobs without you reading them first, while Submit for Me is on. That includes answers HireLoop AI wrote, and Workday forms, step by step. You can't take an application back once it is sent. CAPTCHAs, a code the application asks for and questions HireLoop has no answer for still wait for you.",
  },
  {
    name: "create_account_for_me",
    title: "Create Accounts for Me",
    line: "Press Create Account on a job site once HireLoop has filled the form with the account saved in your Password Manager, and Sign In once in the tabs Auto Apply opens. CAPTCHAs are left to you. So are emailed codes, unless HireLoop fills them with Fill Verification Codes From Gmail (off by default, only on your own server). With Submit for Me on too, it also presses Verify on a code it filled, in the tabs Auto Apply opens.",
  },
] as const;

/**
 * Settings > Auto Apply (2026-12-23): how the Chrome extension finishes a
 * queued job. Submit for Me and Create Accounts for Me are on until the student
 * turns them off, Raymond's call ("no it should be default on"). Submit
 * Without Review is off until they turn it on (Raymond's call, 2026-12-27). Agreement boxes
 * have their switch in the extension's own Settings. Each application lists the boxes ticked for it (../../applications/[jobId]/your-application.tsx). A
 * failed read says so, never a guessed state.
 */
export async function AutoApplySection() {
  const settings = await getAutoApplySettings();
  return (
    <Card as="section" aria-labelledby="auto-apply-settings" className="flex flex-col gap-4">
      <SectionHeading as="h3" id="auto-apply-settings">
        Auto Apply
      </SectionHeading>
      <p className="text-body text-ink-meta">How HireLoop finishes the jobs in your queue.</p>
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
              <SettingSwitch
                initial={settings[name]}
                name={name}
                labelledBy={`${name}-label`}
                describedBy={`${name}-line`}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
