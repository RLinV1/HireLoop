import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AuthCard } from "@/components/auth-card";
import { CheckIcon, SparkleIcon } from "@/components/icons";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { getAccessToken } from "@/lib/session";

import { assistantFor, isAssistantHost } from "./assistant";
import { ConsentForm } from "./consent-form";

export const metadata: Metadata = {
  title: "Connect Your AI",
  description: "Let your own Claude or ChatGPT write your HireLoop answers.",
};

/**
 * The connector's consent page (KAN-377; backend/CLAUDE.md, "The connector").
 * Claude's or ChatGPT's sign-in to HireLoop sends the student's browser here from the
 * API's /authorize with `?request=<id>`. Signed out, the student signs in
 * first and comes back (/login's `next`). Allow or Deny answers the API,
 * which says where the browser goes: back to the assistant, whose host the page
 * shows (the MCP authorization spec). A sign-in step, so it stands in the
 * auth screens' frame (layout.tsx, components/auth-frame.tsx), outside both
 * shells: a student sent here from /login stays in one frame.
 */
export default async function ConnectClaudePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Request time: it reads the session.
  await connection();
  const raw = (await searchParams).request;
  const requestId = typeof raw === "string" ? raw : "";

  const token = await getAccessToken();
  if (!token) redirect(`/login?next=${encodeURIComponent(`/connect/claude?request=${requestId}`)}`);

  let clientName: string | null = null;
  let redirectHost = "";
  let problem: string | null = null;
  try {
    const res = await apiFetch(
      `/connector/requests/${encodeURIComponent(requestId)}`,
      { method: "GET" },
      token,
    );
    if (res.ok) {
      const asker = (await res.json()) as { client_name: string; redirect_host: string };
      clientName = asker.client_name;
      redirectHost = asker.redirect_host;
    } else problem = await extractErrorMessage(res);
  } catch {
    problem = "Could not reach the server.";
  }

  if (!clientName) {
    return <AuthCard title="Connect Your AI" subtitle={<span role="alert">{problem}</span>} />;
  }

  const assistant = assistantFor(redirectHost);
  return (
    <AuthCard
      title={`Connect ${assistant}`}
      subtitle={`${clientName} wants to use your HireLoop account`}
    >
      <p className="text-note text-ink-meta mt-4">
        Allow sends you back to <span className="text-ink font-semibold">{redirectHost}</span>
      </p>
      {!isAssistantHost(redirectHost) && (
        <p role="alert" className="text-note text-warning mt-2">
          This is a program on your own computer, not Claude&apos;s website. Allow only if you just
          connected HireLoop from Claude Code.
        </p>
      )}
      <ul className="text-body text-ink mt-5 flex flex-col gap-2.5">
        <li className="flex items-start gap-2">
          <SparkleIcon className="text-brand mt-0.5 size-4 shrink-0" />
          Read your next application&apos;s questions, its job posting and your experience
        </li>
        <li className="flex items-start gap-2">
          <CheckIcon className="text-positive-ink mt-0.5 size-4 shrink-0" />
          Save answers, which HireLoop fills into your open application tabs
        </li>
      </ul>
      <p className="text-note text-ink-meta mt-4">
        Back in {assistant}, when it first asks to use each of HireLoop&apos;s tools, choose{" "}
        <span className="text-ink font-semibold">Always allow</span>, so it doesn&apos;t stop to ask
        at every answer.
      </p>
      <p className="text-note text-ink-meta mt-2">
        {assistant} writes with your own {assistant} plan. {assistant} never submits an application.
        The extension submits a queued form only once you allow Auto Apply, while Submit for Me is
        on in Settings, and only once nothing on it is left for you.
      </p>
      <ConsentForm requestId={requestId} />
    </AuthCard>
  );
}
