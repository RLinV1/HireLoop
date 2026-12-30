// The API container's name in the Compose stack (project `hireloop`); the
// extension popup uses the same one.
export const CONTAINER = "hireloop-api-1";

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];

export function isPublic(mcpUrl: string): boolean {
  try {
    const { protocol, hostname } = new URL(mcpUrl);
    return protocol === "https:" && !LOOPBACK.includes(hostname);
  } catch {
    return false;
  }
}

export function claudePrompt(mcpUrl: string, token: string): string {
  const code = {
    hireloop: { type: "http", url: mcpUrl, headers: { Authorization: `Bearer ${token}` } },
  };
  const desktop = {
    hireloop: {
      command: "docker",
      args: [
        "exec",
        "-i",
        "-e",
        "HIRELOOP_TOKEN",
        CONTAINER,
        ".venv/bin/python",
        "-m",
        "app.connector.stdio",
      ],
      env: { HIRELOOP_TOKEN: token },
    },
  };
  const app = isPublic(mcpUrl)
    ? [
        "If you are the Claude app or claude.ai: ignore the token. Tell me to open Settings > Connectors > Add custom connector, name it HireLoop, paste this address, then sign in to HireLoop and press Allow:",
        mcpUrl,
      ]
    : [
        'If you are Claude Desktop: tell me to open Settings > Developer > Edit Config, add this entry under "mcpServers" in claude_desktop_config.json, then restart Claude Desktop:',
        JSON.stringify(desktop),
        `If it does not start, have me check the container's name with "docker ps" and change ${CONTAINER} if it differs.`,
      ];
  return [
    "Connect yourself to HireLoop, my job search app, through its MCP server. Do only the part below that fits the app you are running in.",
    "",
    'If you are Claude Code: add this entry under the top-level "mcpServers" in .claude.json in my home folder. Replace an older "hireloop" entry and change nothing else. Edit the file with your file tools, and never put the token in a terminal command. Then tell me to restart Claude Code and check /mcp.',
    JSON.stringify(code),
    "",
    ...app,
    "",
    "The token is my private key to HireLoop. Do not repeat it, or save it anywhere else.",
    'Once connected, I can tell you "Answer my HireLoop questions" or "Tailor my HireLoop resume".',
  ].join("\n");
}

export function chatgptPrompt(mcpUrl: string): string {
  return [
    "Help me connect you to HireLoop, my job search app, through its MCP server. Walk me through it one step at a time. If a menu has another name now, help me find it.",
    "",
    "1. In ChatGPT's settings, turn on developer mode for apps and connectors.",
    `2. Create a connector named HireLoop with this server address: ${mcpUrl}`,
    "3. Pick OAuth as the sign-in, then sign in to HireLoop and press Allow.",
    "4. Turn HireLoop on in a new chat.",
    "",
    'Once connected, I can tell you "Answer my HireLoop questions" or "Tailor my HireLoop resume".',
  ].join("\n");
}
