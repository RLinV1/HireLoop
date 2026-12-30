import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { recentEmailLinkSignIn } from "@/lib/recovery-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Choose a new password for your HireLoop account.",
};

/**
 * Only a session a reset link opened a short while ago sets a password here
 * without the old one. Any other signed-in session goes to Settings > Sign-In
 * & Security, which asks for the current password; a signed-out visitor sees
 * the form, whose action says the link has expired.
 */
export default async function NewPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub && !recentEmailLinkSignIn(data.claims)) {
    redirect("/settings/security");
  }
  return <NewPasswordForm />;
}
