import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";

import { CompactJobCard } from "../compact-job-card";
import { getSimilarJobs } from "../listings";

export async function SimilarJobs({ jobId }: { jobId: string }) {
  const jobs = await getSimilarJobs(jobId);
  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby="similar-jobs" className="mt-6">
      <SectionHeading id="similar-jobs">Similar Jobs</SectionHeading>
      <Card padding="none" elevated={false} className="mt-3 overflow-hidden">
        <ul className="divide-border-subtle divide-y">
          {jobs.map((job) => (
            <li key={job.id}>
              <CompactJobCard job={job} stage={null} />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
