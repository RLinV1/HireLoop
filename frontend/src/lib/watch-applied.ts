const EVERY_MS = 4000;

type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export function watchApplied(
  ask: () => Promise<boolean>,
  onApplied: () => void,
  page: Page = document,
): () => void {
  let asking = false;
  let stopped = false;

  async function check() {
    if (asking || stopped || page.visibilityState !== "visible") return;
    asking = true;
    const applied = await ask().catch(() => false);
    asking = false;
    if (!applied || stopped) return;
    stop();
    onApplied();
  }

  function stop() {
    stopped = true;
    clearInterval(timer);
    page.removeEventListener("visibilitychange", check);
  }

  const timer = setInterval(check, EVERY_MS);
  page.addEventListener("visibilitychange", check);
  return stop;
}
