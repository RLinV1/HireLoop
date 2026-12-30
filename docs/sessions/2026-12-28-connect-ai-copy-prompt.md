# Connect an AI with one copied prompt

- The extension's Settings and Settings > AI Models now have **Connect Your AI**: one Copy Prompt button for Claude and one for ChatGPT. The token, the terminal command, the JSON and the numbered steps are gone from the screen.
- The old command only ran in bash and zsh, and the panel showed a Docker setup on the live site. The prompt has Claude edit its config file instead, so it works on Windows too.
- The review's footer no longer says HireLoop never submits.

**Decided:** Raymond asked for one prompt that gives Claude everything, never shown on screen. So the token now passes through the user's Claude chat. The prompt tells Claude not to repeat it, and Revoke stops it.

**Left:** nobody has pasted the prompts into a real Claude Code, Claude Desktop or ChatGPT yet. ChatGPT's menu names change often, so its prompt asks ChatGPT to help find them.
