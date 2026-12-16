/** The assistants' own sign-in hosts and their names. The API registers only
 * their callbacks, and loopback ones in development (backend
 * app/connector/oauth.py, ASSISTANT_HOSTS); any other host is a program on
 * the student's own computer. */
const ASSISTANT_HOSTS: ReadonlyMap<string, string> = new Map([
  ["claude.ai", "Claude"],
  ["claude.com", "Claude"],
  ["chatgpt.com", "ChatGPT"],
]);

/** Whether the code goes back to an assistant's own website. */
export function isAssistantHost(host: string): boolean {
  return ASSISTANT_HOSTS.has(host);
}

/** Who the consent page names: the assistant whose host the code goes back
 * to. A loopback program (Claude Code) is Claude. */
export function assistantFor(host: string): string {
  return ASSISTANT_HOSTS.get(host) ?? "Claude";
}
