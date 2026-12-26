import { SocialSignUpButton } from "@/app/(landing)/social-sign-up";
import { Badge } from "@/components/ui/badge";
import type { SignInProviders } from "@/lib/sign-in-providers";

/**
 * "Soon", on a control that is shown but not built yet: Join a Company on the
 * signup form.
 *
 * The status pill is 24px, taller than the line it sits on. The negative
 * margin lets it overhang that line instead of growing it, so a marked tile is
 * the same height as its unmarked sibling and the divider keeps its spacing.
 */
export function SoonBadge() {
  return (
    <span className="-my-1 flex">
      <Badge tone="inert">Soon</Badge>
    </span>
  );
}

/**
 * The Google, LinkedIn and GitHub buttons above the login and signup forms, and the
 * line that leads on to the email form under it. One component so the two
 * screens cannot drift apart.
 *
 * They are the marketing pages' own (`SocialSignUpButton`: Google's
 * neutral theme, soft grey with no stroke, the marketing design system's
 * sign-up pair), stacked at the column's width, and it comes first, as on
 * the marketing pages: most students sign in with one of them. Until
 * the auth screens took the marketing look it was two white bordered
 * buttons under the form, below an "OR CONTINUE WITH" rule in capitals.
 *
 * Each button is its own form posting to `signInWithOAuth` (#58,
 * src/lib/oauth-actions.ts), which sends the browser to the provider and back
 * through /auth/callback. A first sign-in there becomes an applicant account
 * and starts on onboarding; see that route. `next` is /login's or /signup's:
 * a returning sign-in goes back there too (lib/sign-in-next.ts).
 *
 * A button is drawn only when its provider can work (`providers`, read by
 * the page with signInProviders(); this file also holds a client component's
 * `SoonBadge`, so it cannot import that server module);
 * with none, nothing is drawn, not even the line.
 *
 * The group is `auth-rows`: each button rises on its own as the screen
 * arrives (components/auth-card.tsx).
 */
export function AuthAlternatives({
  next,
  label,
  providers,
}: {
  next?: string;
  label: string;
  providers: SignInProviders;
}) {
  if (!Object.values(providers).some(Boolean)) return null;
  return (
    <>
      <div className="auth-rows mt-7 grid gap-2">
        {providers.google && (
          <SocialSignUpButton provider="google" verb="Continue" next={next ?? null} wide known />
        )}
        {providers.linkedin_oidc && (
          <SocialSignUpButton
            provider="linkedin_oidc"
            verb="Continue"
            next={next ?? null}
            wide
            known
          />
        )}
        {providers.github && (
          <SocialSignUpButton provider="github" verb="Continue" next={next ?? null} wide known />
        )}
      </div>

      <div className="mt-5 flex items-center gap-3">
        <span aria-hidden className="bg-ink/[0.08] h-px flex-1" />
        <span className="text-ink-meta text-sm">{label}</span>
        <span aria-hidden className="bg-ink/[0.08] h-px flex-1" />
      </div>
    </>
  );
}
