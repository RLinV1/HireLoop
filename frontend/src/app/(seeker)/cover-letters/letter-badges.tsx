import { Badge } from "@/components/ui/badge";
import { SOURCE_LABEL, type Letter } from "@/lib/letters";

/** A letter's badges: where it came from, whether it is the default, edited,
 *  or still waiting on Claude or failed. */
export function LetterBadges({ letter }: { letter: Letter }) {
  return (
    <>
      <Badge tone="neutral">{SOURCE_LABEL[letter.source]}</Badge>
      {letter.is_default && <Badge tone="positive">Default</Badge>}
      {letter.edited && <Badge tone="inert">Edited</Badge>}
      {letter.status === "pending" && <Badge tone="warning">Waiting for Claude</Badge>}
      {letter.status === "failed" && <Badge tone="danger">Failed</Badge>}
    </>
  );
}
