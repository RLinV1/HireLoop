import type { Claim } from "@/lib/claims";

export function ClaimsNotice({ claims }: { claims: Claim[] }) {
  if (claims.length === 0) return null;
  return (
    <section
      aria-label="Check these before you send it"
      className="rounded-control bg-warning-tint text-body text-ink max-h-40 shrink-0 overflow-y-auto p-3"
    >
      <p className="font-medium">Check these before you send it</p>
      <p className="text-ink-muted">HireLoop could not find these in your experience.</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
        {claims.map((claim) => (
          <li key={`${claim.kind}-${claim.text}`}>
            <strong>{claim.text}</strong>: “{claim.sentence}”
          </li>
        ))}
      </ul>
    </section>
  );
}
