// The side panel: connect to the self-hosted server (asking Chrome for that one
// host permission), sign in, and fill the current tab.
/* global jfhServer, jfhAts, jfhResumePick */
"use strict";

const $ = (id) => document.getElementById(id);

// The version Release Please writes into manifest.json (docs/releases.md).
$("version").textContent = `v${chrome.runtime.getManifest().version}`;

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
  if (id !== "ready") {
    $("claude").open = false;
    $("claude-setup").hidden = true;
    $("claude-code").value = $("claude-desktop").value = "";
  }
  showReviews(id === "ready");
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
    drawAutoApply();
    resumePick.draw().catch(() => {});
  }
}

// Auto Apply: the queue's tabs open job sites the applicant never clicked
// on, so it needs Chrome's permission for every https site, asked here in a
// click, together with the web app's address (src/queue.js).
async function drawAutoApply() {
  const reply = await send({ type: "autoApply" });
  if (!reply.ok) return;
  const s = reply.data;
  const on = s.jobSites && s.webApp;
  $("auto-apply-allow").hidden = on || !s.webPattern;
  $("auto-apply-state").textContent = !s.webPattern
    ? "Your server didn't say where its web app is, so Auto Apply can't start from it."
    : on
      ? "On. Start it from the Auto Apply page: queued jobs open in tabs here, filled for you to check and submit."
      : "Allow HireLoop to fill the job sites your queue opens. You still check and submit each application yourself.";
  const link = $("auto-apply-link");
  link.hidden = !on || !s.autoApplyUrl;
  if (s.autoApplyUrl) link.href = s.autoApplyUrl;
  $("auto-apply-allow").dataset.web = s.webPattern || "";
}

$("auto-apply-allow").addEventListener("click", (event) => {
  const button = event.currentTarget;
  busy(button, async () => {
    // Asked here, in the click: Chrome only shows the prompt for a user gesture.
    const origins = ["https://*/*", button.dataset.web].filter(Boolean);
    const granted = await chrome.permissions.request({ origins });
    if (!granted) return say("Auto Apply needs to fill the job sites in your queue.", true);
    const reply = await send({ type: "autoApplyAllowed" });
    if (!reply.ok) return say(reply.error, true);
    say("Auto Apply is on. Reload the Auto Apply page if it is open.");
    drawAutoApply();
  });
});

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
    say("Filling this page…");
    const reply = await send({ type: "fillTab", tabId: tab.id });
    if (!reply.ok) say("Can't fill this page. Click the HireLoop toolbar icon on the application tab to grant access, then try again.", true);
  });
});

$("sign-out").addEventListener("click", async () => {
  const reply = await send({ type: "signOut" });
  if (reply.ok) draw(reply.data);
});

// Forget server: the service worker signs out and removes every host
// permission the extension holds (the server's, the web app's and Auto
// Apply's https://*/*).
async function forget() {
  const reply = await send({ type: "disconnect" });
  if (reply.ok) draw(reply.data);
}

// Connect Claude: a personal token for the HireLoop MCP server, and the two
// setups that use it (docs/claude-mcp.md). The token is shown once, here
// only; the service worker refuses these requests from a page.
const CONTAINER = "hireloop-api-1";

// The Claude Code command holds no token: it waits for the token to be pasted
// (read -s, nothing shows on screen), passes it from a shell variable and
// clears it, so the token never lands in shell history. Bash and zsh.
function claudeCodeSetup(mcpUrl) {
  return [
    "printf 'HireLoop token: '",
    "read -rs HIRELOOP_TOKEN",
    "echo",
    `claude mcp add --transport http hireloop ${mcpUrl} --header "Authorization: Bearer $HIRELOOP_TOKEN"`,
    "unset HIRELOOP_TOKEN",
  ].join("; ");
}

function claudeDesktopSetup(token) {
  const config = {
    mcpServers: {
      hireloop: {
        command: "docker",
        // "-e HIRELOOP_TOKEN" with no value passes the var from this entry's
        // env to the container, so the token is never in the command line.
        args: ["exec", "-i", "-e", "HIRELOOP_TOKEN", CONTAINER, ".venv/bin/python", "-m", "app.connector.stdio"],
        env: { HIRELOOP_TOKEN: token },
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
    $("claude-token").value = token;
    $("claude-code").value = claudeCodeSetup(mcpUrl);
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
    $("claude-token").value = "";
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

// The ATS score, for the job on this tab, of the resume this tab's form gets
// (the one switched to in its panel, else the starred one; docs/ats_score.md). The side panel reads the page's title and text itself,
// with the activeTab grant this click gives; the page sees nothing.
function readJobPage() {
  const meta = (name) => document.querySelector(`meta[property="${name}"]`)?.content || "";
  const h1 = document.querySelector("h1");
  return {
    url: location.href,
    pageTitle: document.title,
    siteName: meta("og:site_name"),
    ogTitle: meta("og:title"),
    heading: h1 ? h1.innerText.trim() : "",
    text: document.body ? document.body.innerText : "",
  };
}

// "Resume for this job" (src/popup/resume-pick.js): picked before a fill,
// kept for the tab; the fill attaches it and the AI answers from it.
const resumePick = jfhResumePick.mount(
  { box: $("resume-choice"), select: $("resume-pick"), note: $("resume-note") },
  {
    send,
    activeTab: async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0] || null,
  },
);

let atsPage = null;
let pageVersion = 0;
const showReviews = sidebar({ say, resetPage() {
  resumePick.draw().catch(() => {});
  pageVersion++;
  atsPage = null;
  $("ats-result").hidden = true;
  $("ats-refine").hidden = true;
  say("");
} });

function drawAts(result) {
  const s = jfhAts.summary(result);
  $("ats-number").textContent = String(s.score);
  $("ats-band").textContent = s.band;
  $("ats-for").textContent = `${s.resume}. Keywords: ${s.found} of ${s.total}.`;
  $("ats-keywords").textContent = s.missing.length ? `Missing: ${s.missing.slice(0, 8).join(", ")}` : "";
  const list = $("ats-tips");
  list.replaceChildren(...s.tips.map((tip) => Object.assign(document.createElement("li"), { textContent: tip })));
  if (result.refine_note) list.append(Object.assign(document.createElement("li"), { textContent: result.refine_note }));
  $("ats-result").hidden = false;
  $("ats-refine").hidden = result.refined;
}

async function scoreAts(refine) {
  const version = pageVersion;
  if (!atsPage) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) return say("No tab to read.", true);
    let read;
    try {
      [read] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readJobPage });
    } catch {
      return say("Can't read this page.", true);
    }
    if (version !== pageVersion) return;
    const page = read && read.result;
    if (!page || !page.text.trim()) return say("This page has no text to score.", true);
    const job = globalThis.__jfh.job.guessJob(page);
    atsPage = { ...jfhAts.pageRequest({ title: job.title, text: page.text }), pageUrl: page.url, tabId: tab.id };
  }
  say(refine ? "Asking your AI model..." : "Scoring...");
  const reply = await send({ type: "atsScore", ...atsPage, refine });
  if (version !== pageVersion) return;
  if (!reply.ok) return say(reply.error, true);
  say("");
  drawAts(reply.data);
}

$("ats-check").addEventListener("click", (event) => busy(event.currentTarget, () => scoreAts(false)));
$("ats-refine").addEventListener("click", (event) => busy(event.currentTarget, () => scoreAts(true)));

// Auto-track (openspec/specs/extension-autofill): on unless turned off here.
chrome.storage.local.get("autoTrack").then(({ autoTrack }) => {
  $("auto-track").checked = autoTrack !== false;
});
$("auto-track").addEventListener("change", (event) => {
  chrome.storage.local.set({ autoTrack: event.currentTarget.checked });
});

// Auto-draft (openspec/specs/extension-autofill): on unless turned off here.
// Off, written questions are drafted only when Draft answer or Ask Claude is pressed.
chrome.storage.local.get("autoDraft").then(({ autoDraft }) => {
  $("auto-draft").checked = autoDraft !== false;
});
$("auto-draft").addEventListener("change", (event) => {
  chrome.storage.local.set({ autoDraft: event.currentTarget.checked });
});

$("disconnect").addEventListener("click", forget);
$("change-server").addEventListener("click", forget);

chrome.commands.getAll((commands) => {
  const fill = commands.find((c) => c.name === "fill-form");
  if (fill && fill.shortcut) $("shortcut").textContent = fill.shortcut;
});

refresh();
