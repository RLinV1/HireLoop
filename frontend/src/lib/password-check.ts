import { API_UNREACHABLE, reach } from "@/lib/api-answer";
import { apiFetch, extractErrorMessage } from "@/lib/auth";

export async function passwordProblem(password: string, token: string): Promise<string | null> {
  const response = await reach(() =>
    apiFetch("/auth/password-check", { method: "POST", body: JSON.stringify({ password }) }, token),
  );
  if (response instanceof Error) return API_UNREACHABLE;
  return response.ok ? null : await extractErrorMessage(response);
}
