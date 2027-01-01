import type { NextRequest } from "next/server";

import { finishGoogle } from "@/lib/google-finish";
import { GMAIL_FINISH_PATH } from "@/lib/sign-in-next";

/**
 * Where the API's /gmail/oauth/callback sends the browser after Google. It
 * finishes the connection with the signed-in user's own token, and the API
 * refuses a state that names another account. That binds the flow to this
 * browser's session, so a victim cannot be made to finish someone else's
 * consent link (login CSRF). Always ends on Settings > Integrations with
 * ?gmail=connected or ?gmail=error&gmail_error=<code>.
 */
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return finishGoogle(request, "gmail", GMAIL_FINISH_PATH);
}
