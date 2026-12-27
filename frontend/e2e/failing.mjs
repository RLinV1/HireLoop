import http from "node:http";

const API = new URL(process.env.API_URL ?? "http://127.0.0.1:8000");
const SIGN_IN = /^\/(auth|autofill\/session|health)/;

export async function startFailing(port, { reads }) {
  const server = http.createServer((request, response) => {
    const read = ["GET", "HEAD"].includes(request.method);
    if (!SIGN_IN.test(request.url) && !(read && reads)) {
      request.resume();
      response.writeHead(503, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ detail: "Down for this test." }));
    }
    const sent = http.request(
      {
        host: API.hostname,
        port: API.port,
        path: request.url,
        method: request.method,
        headers: request.headers,
      },
      (answer) => {
        response.writeHead(answer.statusCode, answer.headers);
        answer.pipe(response);
      },
    );
    sent.on("error", () => response.destroy());
    request.pipe(sent);
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return server;
}
