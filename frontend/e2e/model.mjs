import http from "node:http";

const TEXT =
  "Built a Python billing service on PostgreSQL that handles 2 million invoices a month, with tests and monitoring.";

export function sampleOf(schema, defs = schema.$defs ?? {}, depth = 0) {
  if (schema.$ref) return sampleOf(defs[schema.$ref.split("/").pop()], defs, depth + 1);
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  const options = schema.anyOf ?? schema.oneOf;
  if (options)
    return sampleOf(options.find((one) => one.type !== "null") ?? options[0], defs, depth);
  if (schema.allOf) return sampleOf(schema.allOf[0], defs, depth);
  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  if (type === "object") {
    const fields = Object.entries(schema.properties ?? {});
    return Object.fromEntries(fields.map(([name, one]) => [name, sampleOf(one, defs, depth + 1)]));
  }
  if (type === "array") {
    if (depth > 8) return [];
    const length = Math.max(1, schema.minItems ?? 1);
    return Array.from({ length }, () =>
      sampleOf(schema.items ?? { type: "string" }, defs, depth + 1),
    );
  }
  if (type === "integer" || type === "number") return schema.minimum ?? 1;
  if (type === "boolean") return true;
  if (type === "null") return null;
  return TEXT.slice(0, schema.maxLength ?? TEXT.length);
}

export function tailored(asked) {
  const said = asked.messages.map((one) => one.content).join("\n");
  const rewords = [...said.matchAll(/^ {2}(b\d+): (.+)$/gm)].map(([, bullet, text]) => ({
    bullet,
    text: `Carefully ${text[0].toLowerCase()}${text.slice(1)}`,
  }));
  const picked = /^Place these skills: (.+)$/m.exec(said)?.[1].split(", ") ?? [];
  return {
    rewords,
    placements: picked.map((skill) => ({ skill, group: "Languages", after: 0 })),
  };
}

export async function startModel(port) {
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      const send = (value) => {
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify(value));
      };
      if (request.method === "GET")
        return send({ object: "list", data: [{ id: "stand-in", object: "model" }] });
      const asked = JSON.parse(body || "{}");
      const schema = asked.response_format?.json_schema?.schema;
      const answer = schema?.properties?.rewords ? tailored(asked) : schema && sampleOf(schema);
      const content = answer ? JSON.stringify(answer) : TEXT;
      const base = { id: "tour", created: 1, model: "stand-in" };
      const usage = { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 };
      if (!asked.stream) {
        const message = { role: "assistant", content };
        const choices = [{ index: 0, finish_reason: "stop", message }];
        return send({ ...base, object: "chat.completion", choices, usage });
      }
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      const part = (delta, finish_reason = null, more = {}) =>
        response.write(
          `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }], ...more })}\n\n`,
        );
      for (const piece of content.match(/[\s\S]{1,40}/g) ?? []) part({ content: piece });
      part({}, "stop", { usage });
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise((resolve) => server.listen(port, "0.0.0.0", resolve));
  return server;
}
