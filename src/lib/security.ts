/** Request-level security helpers (pure: take Headers, no framework imports). */

/**
 * Real client IP behind reverse proxies. X-Forwarded-For is appended to by
 * every proxy, so the entry `PG_TRUSTED_PROXY_HOPS` from the right is the
 * address our outermost trusted proxy saw — it cannot be forged by the client
 * (anything the client prepends sits further left). Set the hop count to the
 * number of proxies in front of the app (default 1). 0 = trust no headers.
 */
export function clientIp(h: Headers): string {
  const hops = Number(process.env.PG_TRUSTED_PROXY_HOPS ?? "1");
  if (!Number.isFinite(hops) || hops <= 0) return "untrusted";
  if (process.env.PG_BEHIND_CLOUDFLARE === "1") {
    const cf = h.get("cf-connecting-ip");
    if (cf) return cf.trim();
  }
  const xff = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (xff.length) return xff[Math.max(0, xff.length - hops)];
  return h.get("x-real-ip")?.trim() || "unknown";
}

/**
 * CSRF defence for cookie-authenticated requests. Browsers always attach
 * Sec-Fetch-Site (and Origin on unsafe methods); a cross-site request is
 * refused. Non-browser clients send neither header and carry no ambient
 * cookies, so they are not a CSRF vector. SameSite=Lax cookies are the
 * second layer.
 */
export function isSameOrigin(h: Headers): boolean {
  const site = h.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = h.get("origin");
  if (!origin) return true;
  const configured = process.env.PG_PUBLIC_ORIGIN;
  try {
    const o = new URL(origin);
    if (configured) return o.origin === new URL(configured).origin;
    const host = h.get("x-forwarded-host") ?? h.get("host");
    return Boolean(host) && o.host === host;
  } catch {
    return false;
  }
}
