/**
 * URL allow-listing for any user-supplied link that ends up in an href/src.
 * Only absolute http(s) URLs and site-relative paths are accepted, which blocks
 * javascript:, data:, vbscript: and similar schemes (stored XSS).
 */
export function safeUrl(value: unknown, max = 600): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s || s.length > max) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s]/.test(s)) return null;
  if (s.startsWith("/")) return s.startsWith("//") || s.includes("\\") ? null : s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? s : null;
  } catch {
    return null;
  }
}
