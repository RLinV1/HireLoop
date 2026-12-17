export type SignInProviders = { google: boolean; linkedin_oidc: boolean };

export const ALL_ON: SignInProviders = { google: true, linkedin_oidc: true };

/**
 * Which sign-in buttons can work, from the auth service's public GET
 * /auth/v1/settings. Google also works through HireLoop's own callback
 * (lib/google-oauth-start.ts), whatever the auth service says. Null when the
 * answer is not a settings object; the caller then shows both buttons.
 */
export function providersFromSettings(body: unknown, ownGoogle: boolean): SignInProviders | null {
  const external = (body as { external?: unknown } | null)?.external;
  if (!external || typeof external !== "object") return null;
  const flags = external as Record<string, unknown>;
  return {
    google: ownGoogle || flags.google === true,
    linkedin_oidc: flags.linkedin_oidc === true,
  };
}

export function failureMessage({ google, linkedin_oidc }: SignInProviders): string {
  const names = [google && "Google", linkedin_oidc && "LinkedIn"].filter(Boolean).join(" or ");
  return names
    ? `We couldn't sign you in with ${names}. Try again, or sign in with your email.`
    : "We couldn't sign you in. Try again, or sign in with your email.";
}
