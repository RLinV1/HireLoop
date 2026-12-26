import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AuthCard } from "@/components/auth-card";
import { getSessionUser } from "@/lib/session";

import { switchAccount } from "./actions";
import { SignInForm } from "./sign-in-form";
import { loginPath, readChallenge, readTarget, TARGET_NAMES } from "./target";

export const metadata: Metadata = {
  title: "Connect HireLoop",
  description: "Sign the HireLoop app or extension in with your HireLoop account.",
};

/**
 * Signs the HireLoop apps and the extension in with the account this browser
 * has, however it signed in (docs/auth.md, "Signing the apps and the extension
 * in"). Signed out, the visitor signs in first and comes back (/login's
 * `next`). Connect asks the API for a one-time code bound to the challenge
 * (backend app/services/app_sign_in.py) and gives it to the extension through
 * its bridge, or to an app through its hireloop:// link. Only the one that made
 * the challenge can trade the code.
 */
export default async function AppSignInPage({ searchParams }: PageProps<"/app-sign-in">) {
  // Request time: it reads the session.
  await connection();
  const { challenge: raw, code, app } = await searchParams;
  const challenge = readChallenge(raw);
  const target = readTarget(app);
  const name = TARGET_NAMES[target];

  const user = await getSessionUser();
  if (!user && challenge) redirect(loginPath(challenge, target));

  if (!challenge || !user)
    return (
      <AuthCard
        title={`Connect the ${name}`}
        subtitle={<span role="alert">This link is broken. Start again from the {name}.</span>}
      />
    );

  return (
    <AuthCard
      title={`Connect the ${name}`}
      subtitle={
        user.email ? (
          <>
            as <span className="text-ink font-semibold">{user.email}</span>
          </>
        ) : (
          "to your HireLoop account"
        )
      }
    >
      {/* `code=1`: the app asked for the code to paste, since no link can reach it (not a Mac, `apply login`).
          `notYou`: a browser signed in to another HireLoop account than the student meant signs this browser out
          and comes back here (actions.ts); the form shows it before Connect only. */}
      <SignInForm
        challenge={challenge}
        target={target}
        wantsCode={code === "1"}
        notYou={
          <span className="text-note text-ink-meta">
            Not you?{" "}
            <button
              type="submit"
              formAction={switchAccount}
              className="text-brand hover:text-brand-hover cursor-pointer"
            >
              Use another account
            </button>
          </span>
        }
      />
    </AuthCard>
  );
}
