import type { RecommendedModel } from "@/lib/ai-actions";

/**
 * Which recommended local model to suggest for a machine with `memoryGb` of
 * memory (the API's server, which is usually the Ollama's too): the
 * strongest one that fits, preferring the all-round Qwen line at a tie, and
 * the default when the memory is unknown. Pure, so `suggest.test.ts` runs it.
 */
export function suggestModel(
  models: readonly RecommendedModel[],
  memoryGb: number | null,
): RecommendedModel | null {
  const fallback = models.find((m) => m.default) ?? models[0] ?? null;
  if (memoryGb == null) return fallback;
  const fits = models.filter((m) => m.min_ram_gb <= memoryGb);
  if (fits.length === 0)
    return models.reduce<RecommendedModel | null>(
      (low, m) => (low == null || m.min_ram_gb < low.min_ram_gb ? m : low),
      null,
    );
  const best = Math.max(...fits.map((m) => m.min_ram_gb));
  const top = fits.filter((m) => m.min_ram_gb === best);
  return top.find((m) => m.name.startsWith("qwen")) ?? top[0];
}

/** "3.4 GB" from bytes. */
export function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`;
}

/** What one recommended model needs, in one line: "8 GB RAM, no graphics
 *  card needed" or "16 GB RAM, or a graphics card with 8 GB". */
export function needsLine(m: Pick<RecommendedModel, "min_ram_gb" | "min_vram_gb">): string {
  return m.min_vram_gb === 0
    ? `${m.min_ram_gb} GB RAM, no graphics card needed`
    : `${m.min_ram_gb} GB RAM, or a graphics card with ${m.min_vram_gb} GB`;
}
