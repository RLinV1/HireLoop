"use server";

import { applicantCall, encodeId } from "@/lib/applicant-call";

export type PrepStory = {
  entry_id: string;
  title: string;
  organization: string | null;
  bullets: string[];
};

export type InterviewPrep = {
  questions: { question: string; quote: string | null; stories: PrepStory[] }[];
  ask: string[];
  written_at: string;
};

export type InterviewPrepState = { prep: InterviewPrep | null; writer: "here" | "claude" };

const path = (jobId: string) => `/applications/${encodeId(jobId)}/interview-prep`;

export async function getInterviewPrep(jobId: string) {
  return applicantCall<InterviewPrepState>(path(jobId));
}

export async function writeInterviewPrep(jobId: string) {
  return applicantCall<InterviewPrepState>(path(jobId), { method: "POST" });
}
