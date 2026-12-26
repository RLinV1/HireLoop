import type { Metadata } from "next";

import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { FeedbackForm } from "./feedback-form";

export const metadata: Metadata = {
  title: "Send Feedback",
  description: "Tell the people who run this HireLoop what to fix or add.",
};

export default function FeedbackPage() {
  return (
    <div className={cn("mx-auto w-full max-w-2xl flex-1 py-6", SEEKER_GUTTER)}>
      <FeedbackForm />
    </div>
  );
}
