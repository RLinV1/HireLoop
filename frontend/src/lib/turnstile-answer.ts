export type TurnstileAction = "login" | "signup" | "waitlist" | "reset";

type TurnstileAnswer = { success?: unknown; action?: unknown; hostname?: unknown } | null;

export function turnstilePassed(answer: TurnstileAnswer, action: TurnstileAction, siteUrl: string) {
  return (
    answer?.success === true &&
    answer.action === action &&
    answer.hostname === new URL(siteUrl).hostname
  );
}
