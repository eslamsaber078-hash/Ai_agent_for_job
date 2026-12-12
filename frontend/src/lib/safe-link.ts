export function openJobLink(value: string): void {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
    window.open(url.href, "_blank", "noopener,noreferrer");
  } catch { /* Invalid external URL: never navigate. */ }
}
