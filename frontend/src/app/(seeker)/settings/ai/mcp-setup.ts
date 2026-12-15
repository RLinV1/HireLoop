/**
 * The setups Settings > AI Models shows after it makes a personal MCP token
 * (docs/claude-mcp.md). The extension popup builds the same Claude Desktop
 * entry (extension/src/popup/popup.js, claudeDesktopSetup).
 */

// The API container's name in the Compose stack (project `hireloop`); the
// extension popup uses the same one.
export const CONTAINER = "hireloop-api-1";

/**
 * Claude Desktop's claude_desktop_config.json entry: a stdio bridge run in
 * the API container (backend app/connector/stdio.py). The token goes in the
 * entry's `env`, and `args` name the variable with no value (`-e
 * HIRELOOP_TOKEN`), so docker passes it from that env. A token written into
 * `args` as `HIRELOOP_TOKEN=hl_...` shows in the command line, where `ps`,
 * process logs and crash reports can read it.
 */
export function claudeDesktopConfig(token: string, container: string = CONTAINER): string {
  return JSON.stringify(
    {
      mcpServers: {
        hireloop: {
          command: "docker",
          args: [
            "exec",
            "-i",
            "-e",
            "HIRELOOP_TOKEN",
            container,
            ".venv/bin/python",
            "-m",
            "app.connector.stdio",
          ],
          env: { HIRELOOP_TOKEN: token },
        },
      },
    },
    null,
    2,
  );
}
