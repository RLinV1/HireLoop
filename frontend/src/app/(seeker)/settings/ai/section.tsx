import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { getAISettings } from "@/lib/ai-actions";

import { AICard } from "./ai-card";

/**
 * AI Models (docs/ai-models.md): who writes the student's answers and cover
 * letters (the stack's local model or their own Claude through HireLoop's
 * MCP server), which local model the whole stack runs on Ollama, with the
 * recommended list and one-click downloads, and the Claude setup. A failed
 * read says so; nothing here is drawn from made-up data.
 */
export async function AISection() {
  const { data, error } = await getAISettings();
  return (
    <Card as="section" aria-labelledby="ai-models" className="flex flex-col gap-4">
      <div>
        <SectionHeading as="h3" id="ai-models">
          AI Models
        </SectionHeading>
        <p className="text-note text-ink-meta mt-1">
          {data?.hosted
            ? "Your own Claude or ChatGPT writes your resumes, cover letters and answers. Connect it below, or add your own API key for answers."
            : "Run AI on your own computer with Ollama, or let your own Claude write for you through HireLoop's MCP server. No API keys."}
        </p>
      </div>
      {data ? (
        <AICard initial={data} />
      ) : (
        <p role="alert" className="text-note text-danger">
          {error ?? "Could not load your AI settings."} Refresh to try again.
        </p>
      )}
    </Card>
  );
}
