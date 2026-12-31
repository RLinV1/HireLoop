import Link from "@/components/intent-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { applicantCall } from "@/lib/applicant-call";

import { countText, MIN_TO_COMPARE, resumeLabel, tooEarly, type ReplyRow } from "./replies";

export async function ReplyTable() {
  const { data } = await applicantCall<{ rows: ReplyRow[] }>("/resume-replies");
  if (!data?.rows.length) return null;

  return (
    <Card className="mt-6">
      <SectionHeading id="resume-replies">Replies by Resume</SectionHeading>
      <p className="text-note text-ink-meta mt-1">
        A reply is interviewing, offer or rejected. A rejected application counts as an interview
        only if an interview or assessment was added to it.
      </p>
      <Table aria-labelledby="resume-replies" className="mt-3">
        <TableHeader>
          <TableRow>
            <TableHead className="pl-0">Resume</TableHead>
            <TableHead className="text-right">Applied</TableHead>
            <TableHead className="text-right">Replies</TableHead>
            <TableHead className="pr-0 text-right">Interviews</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map((row, index) => (
            <TableRow key={index}>
              <th scope="row" className="py-2 pr-2 text-left font-medium wrap-anywhere">
                {row.kind === "none" ? (
                  <Link
                    href="/applications?view=list&resume=none"
                    className="text-brand hover:text-brand-hover underline underline-offset-2"
                  >
                    {resumeLabel(row)}
                  </Link>
                ) : (
                  resumeLabel(row)
                )}
                {tooEarly(row.applications) && (
                  <span className="text-note text-ink-meta block font-normal">
                    Too early to compare (under {MIN_TO_COMPARE})
                  </span>
                )}
              </th>
              <TableCell className="text-right tabular-nums">{row.applications}</TableCell>
              <TableCell className="text-right tabular-nums">
                {countText(row.replies, row.applications)}
              </TableCell>
              <TableCell className="pr-0 text-right tabular-nums">
                {countText(row.interviews, row.applications)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
