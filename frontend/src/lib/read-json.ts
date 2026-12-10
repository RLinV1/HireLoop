/**
 * A request's JSON body as an object, or null when it is not valid JSON or
 * not an object. A route handler that calls `request.json()` bare answers 500
 * on a bad body; this lets it answer 400 instead.
 */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body !== null && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
