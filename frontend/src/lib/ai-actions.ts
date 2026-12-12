"use server";

import { apiGet } from "@/lib/api";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { getApplicantSession } from "@/lib/session";

/** Settings > AI Models, as the API reports it (backend/app/schemas/ai_settings.py). */
export type Writer = "local" | "claude";

export type InstalledModel = {
  name: string;
  size_bytes: number;
  parameter_size: string | null;
  quantization: string | null;
};

export type RecommendedModel = {
  name: string;
  label: string;
  tier: "light" | "standard" | "strong";
  download_gb: number;
  min_ram_gb: number;
  min_vram_gb: number;
  good_for: string[];
  note: string;
  default: boolean;
  installed: boolean;
};

export type PullStatus = {
  model: string;
  status: string;
  completed: number;
  total: number;
  done: boolean;
  error: string | null;
};

export type AISettings = {
  writer: Writer;
  local: {
    ollama_url: string;
    /** The Local AI switch, off by default: off, no feature asks Ollama. */
    enabled: boolean;
    reachable: boolean;
    version: string | null;
    in_use: boolean;
    env_model: string | null;
    chosen_model: string | null;
    active_model: string | null;
    /** Resume reading's own model (null: the same as active_model), and
     *  the one it reads with now. */
    reading_model: string | null;
    reading_active_model: string | null;
    hosted: string[];
    installed: InstalledModel[];
    server_memory_gb: number | null;
  };
  claude: { has_token: boolean; expires_at: string | null; mcp_url: string };
  recommended: RecommendedModel[];
  pulls: PullStatus[];
  /** The newest resume reading: who read it, and if the rules did, why. */
  last_reading: {
    read_by: "parser" | "model";
    reason: string | null;
    model: string | null;
    at: string;
  } | null;
};

type Result<T> = { data: T | null; error: string | null };

const UNREACHABLE = "Could not reach the server.";

async function call<T>(path: string, init?: RequestInit, read = true): Promise<Result<T>> {
  try {
    const { id, token } = await getApplicantSession();
    const url = `/applicants/${id}/ai${path}`;
    const res = init ? await apiFetch(url, init, token) : await apiGet(url, token);
    if (!res.ok) return { data: null, error: await extractErrorMessage(res) };
    return { data: read ? ((await res.json()) as T) : null, error: null };
  } catch {
    return { data: null, error: UNREACHABLE };
  }
}

export async function getAISettings(): Promise<Result<AISettings>> {
  return call<AISettings>("");
}

export async function setWriter(writer: Writer): Promise<{ error: string | null }> {
  const { error } = await call("", { method: "PATCH", body: JSON.stringify({ writer }) }, false);
  return { error };
}

/** The local model every AI feature uses; null goes back to the stack's
 *  SCOUT_MODEL. One setting for the whole stack. */
export async function chooseLocalModel(model: string | null): Promise<{ error: string | null }> {
  const { error } = await call(
    "/local-model",
    { method: "PUT", body: JSON.stringify({ model }) },
    false,
  );
  return { error };
}

/** Turns Local AI (the stack's Ollama) on or off for the whole stack. */
export async function setLocalEnabled(enabled: boolean): Promise<{ error: string | null }> {
  const { error } = await call(
    "/local",
    { method: "PUT", body: JSON.stringify({ enabled }) },
    false,
  );
  return { error };
}

export async function chooseReadingModel(model: string | null): Promise<{ error: string | null }> {
  const { error } = await call(
    "/reading-model",
    { method: "PUT", body: JSON.stringify({ model }) },
    false,
  );
  return { error };
}

export async function startModelDownload(model: string): Promise<Result<PullStatus>> {
  return call<PullStatus>("/pulls", { method: "POST", body: JSON.stringify({ model }) });
}

export async function getModelDownloads(): Promise<Result<PullStatus[]>> {
  return call<PullStatus[]>("/pulls");
}

/** A new personal token for the user's own Claude (docs/claude-mcp.md),
 *  shown once so they can paste it into Claude Code or Claude Desktop. It
 *  is the same token the extension popup's Connect Claude makes; a new one
 *  stops the old. */
export async function makeClaudeToken(): Promise<
  Result<{ token: string; expires_at: string; mcp_url: string }>
> {
  try {
    const { token } = await getApplicantSession();
    const res = await apiFetch("/autofill/claude/token", { method: "POST" }, token);
    if (!res.ok) return { data: null, error: await extractErrorMessage(res) };
    return { data: await res.json(), error: null };
  } catch {
    return { data: null, error: UNREACHABLE };
  }
}

export async function revokeClaudeToken(): Promise<{ error: string | null }> {
  try {
    const { token } = await getApplicantSession();
    const res = await apiFetch("/autofill/claude/token", { method: "DELETE" }, token);
    if (!res.ok) return { error: await extractErrorMessage(res) };
    return { error: null };
  } catch {
    return { error: UNREACHABLE };
  }
}
