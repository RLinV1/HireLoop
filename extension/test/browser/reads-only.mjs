export function readsOnly(req) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method())) return true;
  if (req.method() === "POST" && /^https:\/\/[\w-]+\.eightfold\.ai\/api\/application\/v2\/questions(\?|$)/.test(req.url())) return true;
  if (req.method() !== "POST" || !/graphql/i.test(req.url())) return false;
  try {
    return [JSON.parse(req.postData() || "")].flat().every((op) => typeof op.query === "string" && /^\s*(query\b|\{)/.test(op.query) && !/\b(mutation|subscription)\b/.test(op.query));
  } catch {
    return false;
  }
}
