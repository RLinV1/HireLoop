import { GithubLogoIcon } from "@phosphor-icons/react/ssr";
import type { ComponentType } from "react";

import { GoogleIcon, LinkedInIcon, LockIcon, MailIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import type { OAuthProvider } from "@/lib/oauth-actions";
import { getSessionUser, getSignInMethods } from "@/lib/session";
import { signInProviders } from "@/lib/sign-in-providers-server";

import { EmailButton } from "./email-step";
import { SecurityNotice } from "./notice";
import { PasswordButton } from "./password-form";
import { ProviderButton } from "./provider-button";
import { DeleteAccount } from "./delete-account";
import { SettingRow as Row } from "../setting-row";
import { SignOutButton } from "./sign-out-button";

/** The OAuth providers a seeker can link, in the order sign-in shows them. */
const PROVIDERS: {
  provider: OAuthProvider;
  name: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  { provider: "google", name: "Google", Icon: GoogleIcon },
  { provider: "linkedin_oidc", name: "LinkedIn", Icon: LinkedInIcon },
  { provider: "github", name: "GitHub", Icon: GithubLogoIcon },
];

/**
 * Sign-In & Security (KAN-326): each setting is a row, and its form opens
 * from the row's button as a step of the modal (../settings-step.tsx),
 * since most visits change nothing. The sign-in
 * methods come from Supabase's identities (getSignInMethods), so one
 * linked a moment ago shows at once. Disconnect never offers to remove the
 * last method. The notice at the top (./notice) is what the auth callback
 * brings back from a link or a confirm email.
 *
 * Only signing in to HireLoop lives here (KAN-571): Claude moved to
 * Integrations (../integrations/section.tsx), and job-site sign-ins, which
 * the autofiller uses, to Application Info. Sign Out is a line and its
 * button, with no heading that says "Sign Out" twice.
 */
export async function SecuritySection() {
  const [user, current, available] = await Promise.all([
    getSessionUser(),
    getSignInMethods(),
    signInProviders(),
  ]);
  const email = user?.email ?? "";
  const providers = current?.providers ?? [];
  const hasPassword = current?.hasPassword ?? true;
  const methods = PROVIDERS.filter(
    ({ provider }) => providers.includes(provider) || available[provider],
  );

  return (
    <>
      <SecurityNotice />

      <Card as="section" aria-labelledby="sign-in" className="flex flex-col gap-4">
        <SectionHeading as="h3" id="sign-in">
          Sign-In
        </SectionHeading>
        <ul className="divide-border-subtle flex flex-col divide-y">
          <Row Icon={MailIcon} label="Email" value={email}>
            <EmailButton current={email} />
          </Row>
          <Row
            Icon={LockIcon}
            label="Password"
            value={hasPassword ? "Set" : "Not set. You sign in with another method."}
          >
            <PasswordButton hasPassword={hasPassword} />
          </Row>
        </ul>
      </Card>

      {methods.length > 0 && (
        <Card as="section" aria-labelledby="methods" className="flex flex-col gap-4">
          <SectionHeading as="h3" id="methods">
            Sign-In Methods
          </SectionHeading>
          <ul className="divide-border-subtle flex flex-col divide-y">
            {methods.map(({ provider, name, Icon }) => {
              const connected = providers.includes(provider);
              return (
                <Row
                  key={provider}
                  Icon={Icon}
                  label={name}
                  value={
                    connected ? (
                      <Badge tone="positive">Connected</Badge>
                    ) : (
                      `Sign in with your ${name} account`
                    )
                  }
                >
                  <ProviderButton
                    provider={provider}
                    name={name}
                    connected={connected}
                    canDisconnect={providers.length > 1}
                  />
                </Row>
              );
            })}
          </ul>
        </Card>
      )}

      <Card as="section" aria-label="Sign Out" className="flex items-center gap-4">
        <p className="text-body text-ink-muted min-w-0 flex-1">
          Sign out here and on your other devices.
        </p>
        <SignOutButton />
      </Card>

      {/* At the foot, in a red-edged card of its own: where students look
          for it, beside the account's sign-in, and apart from everything
          that can be undone (KAN-364; it sat under Personal Details). */}
      <Card
        as="section"
        aria-labelledby="delete-account"
        className="border-danger/40 flex flex-col gap-4"
      >
        <SectionHeading as="h3" id="delete-account">
          Delete Account
        </SectionHeading>
        <p className="text-body text-ink-meta">
          This deletes your profile, resumes, experiences, applications and files for good. You
          can&apos;t undo it.
        </p>
        <DeleteAccount email={email} />
      </Card>
    </>
  );
}
