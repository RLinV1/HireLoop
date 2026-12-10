// The popup: connect to the self-hosted server (asking Chrome for that one
// host permission), sign in, and fill the current tab.
/* global jfhServer */
"use strict";

const $ = (id) => document.getElementById(id);

function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (reply) => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(reply || { ok: false, error: "No answer from the extension." });
    });
  });
}

function say(text, error = false) {
  $("message").textContent = text || "";
  $("message").className = error ? "error" : "";
}

function show(id) {
  for (const section of ["connect", "sign-in", "ready"]) $(section).hidden = section !== id;
}

async function busy(button, work) {
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
  }
}

function draw(status) {
  $("server-a").textContent = status.apiUrl;
  $("server-b").textContent = status.apiUrl;
  if (!status.connected) {
    $("api-url").value = status.apiUrl || status.defaultApiUrl;
    show("connect");
  } else if (!status.signedIn) {
    if (status.email) $("email").value = status.email;
    show("sign-in");
  } else {
    $("who").textContent = status.email || "your account";
    const link = $("profile-link");
    let web = null;
    try {
      web = status.webUrl ? new URL(status.webUrl) : null;
    } catch {
      web = null;
    }
    const ai = $("ai-link");
    if (web && (web.protocol === "https:" || web.protocol === "http:")) {
      link.href = new URL("/profile", web).href;
      link.hidden = false;
      // Settings > AI Models: the local model and the Claude setup.
      ai.href = new URL("/settings/ai", web).href;
      ai.hidden = false;
    } else {
      link.hidden = true;
      ai.hidden = true;
    }
    show("ready");
  }
}

async function refresh() {
  const reply = await send({ type: "status" });
  if (reply.ok) draw(reply.data);
  else say(reply.error, true);
}

$("connect-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || $("connect-form").querySelector("button");
  busy(button, async () => {
    say("");
    const server = jfhServer.normalizeServer($("api-url").value);
    if (!server.ok) return say(server.error, true);
    // Asked here, in the click: Chrome only shows the prompt for a user gesture.
    const granted = await chrome.permissions.request({ origins: [server.pattern] });
    if (!granted) return say("The extension needs to reach your server to work.", true);
    const reply = await send({ type: "connect", apiUrl: server.base });
    if (!reply.ok) return say(reply.error, true);
    draw(reply.data);
  });
});

$("sign-in-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || $("sign-in-form").querySelector("button");
  busy(button, async () => {
    say("Signing in...");
    const reply = await send({ type: "signIn", email: $("email").value.trim(), password: $("password").value });
    $("password").value = "";
    if (!reply.ok) return say(reply.error, true);
    say("");
    draw(reply.data);
  });
});

$("fill").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) return say("No tab to fill.", true);
    const reply = await send({ type: "fillTab", tabId: tab.id });
    if (!reply.ok) return say(`Can't fill this page: ${reply.error}`, true);
    window.close();
  });
});

$("sign-out").addEventListener("click", async () => {
  const reply = await send({ type: "signOut" });
  if (reply.ok) draw(reply.data);
});

async function forget() {
  const status = await send({ type: "status" });
  const server = status.ok ? jfhServer.normalizeServer(status.data.apiUrl) : { ok: false };
  const reply = await send({ type: "disconnect" });
  if (server.ok) await chrome.permissions.remove({ origins: [server.pattern] }).catch(() => {});
  if (reply.ok) draw(reply.data);
}

// Connect Claude: a personal token for the HireLoop MCP server, and the two
// setups that use it (docs/claude-mcp.md). The token is shown once, here
// only; the service worker refuses these requests from a page.
const CONTAINER = "hireloop-api-1";

function claudeCodeSetup(mcpUrl, token) {
  return `claude mcp add --transport http hireloop ${mcpUrl} --header "Authorization: Bearer ${token}"`;
}

function claudeDesktopSetup(token) {
  const config = {
    mcpServers: {
      hireloop: {
        command: "docker",
        args: ["exec", "-i", "-e", `HIRELOOP_TOKEN=${token}`, CONTAINER, ".venv/bin/python", "-m", "app.connector.stdio"],
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

function drawClaude(state) {
  $("claude-state").textContent = state.has_token
    ? `A token is active until ${new Date(state.expires_at).toLocaleDateString()}.`
    : "No token yet.";
  $("claude-new").textContent = state.has_token ? "Make a new token" : "Make a Claude token";
  $("claude-revoke").hidden = !state.has_token;
}

$("claude").addEventListener("toggle", async () => {
  if (!$("claude").open) return;
  const reply = await send({ type: "claudeToken" });
  if (reply.ok) drawClaude(reply.data);
  else $("claude-state").textContent = reply.error;
});

$("claude-new").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const reply = await send({ type: "claudeNewToken" });
    if (!reply.ok) return say(reply.error, true);
    const { token, mcp_url: mcpUrl, expires_at: expiresAt } = reply.data;
    $("claude-code").value = claudeCodeSetup(mcpUrl, token);
    $("claude-desktop").value = claudeDesktopSetup(token);
    $("claude-setup").hidden = false;
    drawClaude({ has_token: true, expires_at: expiresAt });
    say("");
  });
});

$("claude-revoke").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const reply = await send({ type: "claudeRevokeToken" });
    if (!reply.ok) return say(reply.error, true);
    $("claude-setup").hidden = true;
    $("claude-code").value = "";
    $("claude-desktop").value = "";
    drawClaude({ has_token: false });
    say("Token revoked. Claude can no longer reach your HireLoop with it.");
  });
});

for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const area = $(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(area.value);
      say("Copied.");
    } catch {
      area.select();
      say("Press Ctrl+C (or Cmd+C) to copy.");
    }
  });
}

$("disconnect").addEventListener("click", forget);
$("change-server").addEventListener("click", forget);

chrome.commands.getAll((commands) => {
  const fill = commands.find((c) => c.name === "fill-form");
  if (fill && fill.shortcut) $("shortcut").textContent = fill.shortcut;
});

refresh();
