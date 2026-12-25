type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export function whenBack(look: () => void, page: Page = document): () => void {
  const check = () => {
    if (page.visibilityState === "visible") look();
  };
  page.addEventListener("visibilitychange", check);
  return () => page.removeEventListener("visibilitychange", check);
}
