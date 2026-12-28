import type { Metadata } from "next";

import { DemoVideo } from "../demo-video";

export const metadata: Metadata = {
  title: "See HireLoop work",
  description: "A short film of HireLoop, from finding a job to tracking the application.",
  alternates: { canonical: "/demo" },
};

/**
 * /demo, "See HireLoop work": the animated demo film. Linked as Demo in the
 * header. The user moved the video here from under the home page's hero
 * (2026-12-12), and the list of hiring systems to the home page (2026-12-28).
 */
export default function DemoPage() {
  return (
    <main id="main" className="flex-1">
      <DemoVideo heading="h1" />
    </main>
  );
}
