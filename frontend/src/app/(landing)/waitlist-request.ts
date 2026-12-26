export const REASON_MAX = 1000;

export function waitlistRequest(form: FormData) {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const email = text("email").slice(0, 100);
  const reason = text("reason").slice(0, REASON_MAX);
  if (!email || !reason) return null;
  return { email, reason, captcha_token: text("cf-turnstile-response") || null };
}
