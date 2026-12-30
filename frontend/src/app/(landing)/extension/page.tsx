import type { Metadata } from "next";

import { EXTENSION_INSTALL_URL } from "@/lib/autofill-extension";
import { cn } from "@/lib/cn";

import { SecondaryButton } from "../buttons";
import { ClosingCta } from "../closing-cta";
import { ExtensionShowcase } from "../extension-showcase";
import { FaqList } from "../faq-list";
import { CONTAINER, SectionHeading, studioGround, TYPE } from "../layout-parts";

export const metadata: Metadata = {
  title: "Chrome Extension",
  description:
    "The HireLoop extension fills job applications in your own Chrome, and submits the finished ones from your Auto Apply queue.",
  alternates: { canonical: "/extension" },
};

const FAQS = [
  {
    question: "When does it submit for me?",
    answer:
      "Only for jobs in your Auto Apply queue, on a one-page form, when nothing is left for you. A form with a CAPTCHA or an answer written by AI waits for you. Submit Without Review, off until you turn it on, also sends AI answers. Auto Apply does not take Workday jobs yet. Turn Submit for Me off in Settings > Auto Apply.",
  },
  {
    question: "Does it submit when I press Fill myself?",
    answer: "No. It fills the page, and you check it and submit.",
  },
  {
    question: "Which sites does it work on?",
    answer:
      "Hiring systems such as Greenhouse, Lever, Ashby and Workday. Workday forms have several steps, so you press Next and Submit there.",
  },
  {
    question: "Who writes the answers to written questions?",
    answer:
      "The AI model you choose in Settings, or your own Claude. Each answer is a draft for you to read and edit.",
  },
];

export default function ExtensionPage() {
  const ground = studioGround({ glow: "var(--color-brand)", strength: 22 });
  return (
    <main id="main" className="flex-1">
      <section className={cn(CONTAINER, "pt-16 text-center sm:pt-20 lg:pt-24")}>
        <h1 className={cn(TYPE.display, "text-ink mx-auto max-w-4xl text-balance")}>
          Job applications that fill themselves in
        </h1>
        <p className={cn(TYPE.lead, "text-ink-muted mx-auto mt-5 max-w-2xl")}>
          HireLoop for Chrome fills each form from your profile. It submits the finished ones from
          your Auto Apply queue for you.
        </p>
        <div className="mt-8 flex justify-center">
          <SecondaryButton href={EXTENSION_INSTALL_URL} size="lg">
            Add to Chrome
          </SecondaryButton>
        </div>
      </section>
      <section aria-label="How it looks" className={cn(CONTAINER, "py-14 sm:py-20")}>
        <ExtensionShowcase />
      </section>
      <section className="py-14 sm:py-20">
        <div className={CONTAINER}>
          <SectionHeading title="Questions, answered" />
          <FaqList items={FAQS} className="mt-12" />
        </div>
      </section>
      <ClosingCta
        title="Set up HireLoop first"
        subtitle="The extension fills each form from your HireLoop profile. Sign up free to start."
        background={ground}
      />
    </main>
  );
}
