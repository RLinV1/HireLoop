// A stand-in for an OpenAI-compatible model server, for the end-to-end run:
// the API's SCOUT_BASE_URL points here. It keeps every request it gets, so
// the test can read exactly what a model would have been sent, and answers
// a drafted answer in the shape the API asks for. It reads no instructions
// from the prompt: a real model's obedience can't be tested here, only what
// reaches it.
import http from "node:http";

export async function startStubLlm({ host = "127.0.0.1", port = 18901 } = {}) {
  const requests = [];
  let mode = "ok"; // "ok" | "garbled" | "down"
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let parsed = null;
      try {
        parsed = JSON.parse(body || "null");
      } catch {
        parsed = null;
      }
      requests.push({ method: req.method, url: req.url, auth: req.headers.authorization || "", body: parsed });
      if (mode === "down") {
        res.writeHead(503, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: { message: "overloaded" } }));
      }
      if (req.method === "GET" && req.url.endsWith("/models")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ object: "list", data: [{ id: "stub-model", object: "model" }] }));
      }
      if (!req.url.endsWith("/chat/completions")) {
        res.writeHead(404);
        return res.end();
      }
      const reply = mode === "garbled"
        ? "this is not JSON"
        : JSON.stringify({
          answer: "At Globex Corporation I built a Python billing service that handles 2 million invoices a month. You can reach me at [email].",
          missing: ["why this company in particular"],
        });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        id: `chatcmpl-${requests.length}`,
        object: "chat.completion",
        created: Math.floor(Date.now() / 1000),
        model: (parsed && parsed.model) || "stub-model",
        choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: reply } }],
        usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 140 },
      }));
    });
  });
  await new Promise((resolve) => server.listen(port, host, resolve));
  return {
    requests,
    setMode: (m) => (mode = m),
    close: () => server.close(),
  };
}
