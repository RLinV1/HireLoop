"use server";

import { redirect } from "next/navigation";

import { API_UNREACHABLE, errorMessage, readAnswer } from "@/lib/api-answer";
import { apiFetch, type AuthenticatedAccount } from "@/lib/auth";
import { getAccessToken } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// companyName/websiteUrl/contactEmail/contactPhone round-trip the submitted
// values back into the form on failure, same reasoning as
// signup/actions.ts's SignupState — there's no email or password here for
// React's post-action reset to spare.
export type ChooseAccountTypeState = {
  error: string | null;
  companyName: string;
  websiteUrl: string;
  contactEmail: string;
  contactPhone: string;
};

function fieldValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Finishes a Google/LinkedIn sign-in that /auth/callback sent here because
 * Supabase created the auth user without going through POST /auth/signup —
 * app_metadata.account_type and the profile row are both still missing
 * (backend/CLAUDE.md's Auth section). POST /auth/oauth/account-type creates
 * them; refreshSession() then re-fetches the access token so it carries the
 * account_type claim that was just set — the token the browser arrived with
 * was issued before that existed.
 */
export async function chooseAccountType(
  _prevState: ChooseAccountTypeState,
  formData: FormData,
): Promise<ChooseAccountTypeState> {
  const accountType = fieldValue(formData, "accountType");
  const companyName = fieldValue(formData, "companyName");
  const websiteUrl = fieldValue(formData, "websiteUrl");
  const contactEmail = fieldValue(formData, "contactEmail");
  const contactPhone = fieldValue(formData, "contactPhone");
  const companySize = fieldValue(formData, "companySize");
  const echo = { companyName, websiteUrl, contactEmail, contactPhone };

  const token = await getAccessToken();
  if (!token) {
    redirect("/login");
  }

  // An API that gave no answer, or a body that isn't JSON, is a message on
  // the form, never a thrown action (lib/api-answer.ts). The session stays:
  // this page exists for a session with no account yet, and the API's
  // account-type call is safe to send again, so Continue simply retries.
  const answer = await readAnswer<AuthenticatedAccount>(() =>
    apiFetch(
      "/auth/oauth/account-type",
      {
        method: "POST",
        body: JSON.stringify({
          accountType,
          ...(accountType === "company" && {
            company: {
              name: companyName.trim(),
              websiteUrl: websiteUrl.trim() || null,
              contactEmail: contactEmail.trim(),
              contactPhone: contactPhone.trim() || null,
              sizeRange: companySize,
            },
          }),
        }),
      },
      token,
    ),
  );

  if (answer.kind === "refused") {
    return { error: errorMessage(answer.body), ...echo };
  }
  if (answer.kind === "unreachable") {
    console.error("[choose-account-type] unreachable", answer.detail);
    return { error: API_UNREACHABLE, ...echo };
  }

  const account = answer.body;

  const supabase = await createSupabaseServerClient();
  await supabase.auth.refreshSession();

  if (account.account_type === "applicant") {
    // A first OAuth sign-in is a new account: onboarding first, as signup.
    redirect("/onboarding/applicant");
  } else {
    redirect("/company");
  }
}
