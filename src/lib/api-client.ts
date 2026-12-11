/**
 * Browser-side fetch wrapper for the admin console and public forms.
 * It never throws: network failures, non-JSON error pages (502/504, HTML 500s)
 * and throttling all come back as a normal `{ ok: false, json() }` result with a
 * human-readable `message`, so UI code can always clear its "busy" state.
 */
export type ApiResponse = {
  ok: boolean;
  status: number;
  /** Parsed JSON body, or `{ message }` when the body is missing/not JSON. */
  json: () => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export function friendlyMessage(status: number, retryAfter?: string | null): string {
  if (status === 0) return "Network error — check your connection and try again.";
  if (status === 401) return "Your session expired. Sign in again.";
  if (status === 403) return "That action isn't allowed for this session.";
  if (status === 413) return "That upload is too large.";
  if (status === 429) {
    return `Too many requests. Try again${retryAfter && Number(retryAfter) > 0 ? ` in ${retryAfter}s` : " shortly"}.`;
  }
  if (status >= 500) return "The server hit a problem. Please try again in a moment.";
  return "Something went wrong. Please try again.";
}

export async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<ApiResponse> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    const message = friendlyMessage(0);
    return { ok: false, status: 0, json: async () => ({ ok: false, message }) };
  }
  const retryAfter = res.headers.get("retry-after");
  let cached: unknown;
  let parsed = false;
  return {
    ok: res.ok,
    status: res.status,
    json: async () => {
      if (!parsed) {
        parsed = true;
        try {
          cached = await res.json();
        } catch {
          cached = undefined;
        }
      }
      const body = cached && typeof cached === "object" ? (cached as Record<string, unknown>) : null;
      if (body && (res.ok || typeof body.message === "string")) return body;
      return { ok: false, message: friendlyMessage(res.status, retryAfter) };
    },
  };
}
