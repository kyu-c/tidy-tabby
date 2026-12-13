export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.origin === "null") {
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    }
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return url;
  }
}
