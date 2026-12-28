export function extensionZip(releases: string, tag: string): string {
  return `${releases}/download/${tag}/hireloop-extension-${tag.replace(/^v/, "")}.zip`;
}
