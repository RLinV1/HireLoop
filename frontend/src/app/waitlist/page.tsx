import type { Metadata } from "next";

import { jakartaSans } from "@/app/fonts";
import { AuthCard } from "@/components/auth-card";
import { GridFrame } from "@/components/grid-frame";

import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = {
  title: "Join the Waitlist",
  robots: { index: false },
  referrer: "no-referrer",
};

export default async function WaitlistPage({ searchParams }: PageProps<"/waitlist">) {
  const { token } = await searchParams;
  return (
    <GridFrame className={jakartaSans.variable}>
      <AuthCard title="Join the Waitlist" subtitle="One press confirms your email address.">
        <ConfirmForm token={typeof token === "string" ? token : ""} />
      </AuthCard>
    </GridFrame>
  );
}
