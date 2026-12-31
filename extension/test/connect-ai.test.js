"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

const LIVE = "https://api.example.com/mcp";
const TOKEN = "hl_secret123";
const EXPIRES = "2027-12-28T12:00:00Z";

const opened = [];
test.after(() => { for (const window of opened) window.close(); });

async function panel({ url = LIVE, hasToken = false, clipboard, fail = {}, framed = false } = {}) {
  const html = src("popup/popup.html").replace(/<script[^>]*><\/script>/g, "");
  const top = new JSDOM(framed ? "<iframe></iframe>" : html, { runScripts: "outside-only" }).window;
  opened.push(top);
  const window = framed ? top.document.querySelector("iframe").contentWindow : top;
  if (framed) {
    window.document.write(html);
    window.document.close();
  }
  const sent = [];
  const copied = [];
  let signedIn = true;
  const live = { expires: hasToken ? EXPIRES : null };
  const answer = (type) => {
    if (fail[type]) return { ok: false, error: fail[type] };
    if (type === "status") return { ok: true, data: { apiUrl: "https://a.test", webUrl: "", connected: true, signedIn } };
    if (type === "signOut") return { ok: true, data: { apiUrl: "https://a.test", webUrl: "", connected: true, signedIn: (signedIn = false) } };
    if (type === "claudeToken") return { ok: true, data: { has_token: Boolean(live.expires), expires_at: live.expires, mcp_url: url } };
    if (type === "claudeNewToken") return { ok: true, data: { token: TOKEN, expires_at: (live.expires = EXPIRES), mcp_url: url } };
    if (type === "claudeRevokeToken") return { ok: true, data: true };
    return { ok: true, data: false };
  };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} },
      sendMessage: (message, done) => { sent.push(message.type); done(answer(message.type)); },
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    permissions: { request: async () => true },
    tabs: { query: async () => [], getCurrent: async () => ({ id: 7 }) },
  };
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText: clipboard || (async (text) => { copied.push(text); }) } });
  window.eval("window.sidebar = () => () => {};");
  window.eval(src("shared/server.js"));
  window.eval(src("popup/connect-prompt.js"));
  window.eval(src("popup/popup.js"));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  const press = async (id) => { $(id).click(); await tick(); };
  return { window, $, press, sent, copied, live };
}

test("one press makes the token and copies the whole prompt", async () => {
  const { $, press, sent, copied } = await panel();
  await press("claude-copy");
  assert.equal(sent.filter((type) => type === "claudeNewToken").length, 1);
  assert.equal(copied.length, 1);
  assert.ok(copied[0].includes(TOKEN) && copied[0].includes(LIVE));
  assert.match($("message").textContent, /paste it into Claude/i);
});

test("the panel never shows the prompt or the token", async () => {
  const { window, press } = await panel();
  await press("claude-copy");
  assert.ok(!window.document.documentElement.outerHTML.includes(TOKEN));
  assert.equal(window.document.querySelectorAll("#connect-ai textarea, #connect-ai pre").length, 0);
});

test("pressing again copies the same prompt and keeps the token working", async () => {
  const { press, sent, copied } = await panel();
  await press("claude-copy");
  await press("claude-copy");
  assert.equal(sent.filter((type) => type === "claudeNewToken").length, 1);
  assert.equal(copied[0], copied[1]);
});

test("a token replaced or revoked elsewhere is never copied again", async () => {
  for (const expires of ["2028-01-05T09:00:00Z", null]) {
    const { press, sent, live } = await panel();
    await press("claude-copy");
    live.expires = expires;
    await press("claude-copy");
    assert.equal(sent.filter((type) => type === "claudeNewToken").length, 2, String(expires));
  }
});

test("a refused clipboard asks for another press and keeps the prompt", async () => {
  let refuse = true;
  const copied = [];
  const { $, press, sent } = await panel({ clipboard: async (text) => { if (refuse) throw new Error("no"); copied.push(text); } });
  await press("claude-copy");
  assert.match($("message").textContent, /press .*again/i);
  refuse = false;
  await press("claude-copy");
  assert.equal(copied.length, 1);
  assert.equal(sent.filter((type) => type === "claudeNewToken").length, 1);
});

test("a live token shows its end date, a warning and Revoke", async () => {
  const { $, press, sent } = await panel({ hasToken: true });
  assert.match($("claude-state").textContent, /2027/);
  assert.match($("claude-state").textContent, /new prompt stops the last one/i);
  assert.equal($("claude-revoke").hidden, false);
  await press("claude-revoke");
  assert.ok(sent.includes("claudeRevokeToken"));
  assert.equal($("claude-revoke").hidden, true);
});

test("after Revoke the next press makes a new token", async () => {
  const { press, sent } = await panel();
  await press("claude-copy");
  await press("claude-revoke");
  await press("claude-copy");
  assert.equal(sent.filter((type) => type === "claudeNewToken").length, 2);
});

test("signing out forgets the prompt", async () => {
  const { press, sent } = await panel();
  await press("claude-copy");
  await press("sign-out");
  await press("claude-copy");
  assert.equal(sent.filter((type) => type === "claudeNewToken").length, 2);
});

test("ChatGPT gets its own prompt, with no token made", async () => {
  const { press, sent, copied } = await panel();
  await press("chatgpt-copy");
  assert.ok(copied[0].includes(LIVE));
  assert.ok(!copied[0].includes("hl_"));
  assert.ok(!sent.includes("claudeNewToken"));
});

test("a server on this computer explains why ChatGPT cannot connect", async () => {
  const { $ } = await panel({ url: "http://localhost:8000/mcp" });
  assert.equal($("chatgpt-copy").hidden, true);
  assert.match($("chatgpt-state").textContent, /public https address/i);
});

test("a server error shows and nothing is copied", async () => {
  const { $, press, copied } = await panel({ fail: { claudeNewToken: "HireLoop is down." } });
  await press("claude-copy");
  assert.equal($("message").textContent, "HireLoop is down.");
  assert.equal(copied.length, 0);
});

test("on top of a website the token is neither shown nor asked for, and the panel says where to go", async () => {
  const { $, sent } = await panel({ framed: true, hasToken: true });
  assert.equal($("connect-ai-here").hidden, true);
  assert.equal($("connect-ai-elsewhere").hidden, false);
  assert.match($("connect-ai-elsewhere").textContent, /side panel.*Settings > AI Models/);
  assert.ok(!sent.some((type) => type.startsWith("claude")));
});

test("in the side panel the section is there as before", async () => {
  const { $ } = await panel();
  assert.equal($("connect-ai-here").hidden, false);
  assert.equal($("connect-ai-elsewhere").hidden, true);
});
