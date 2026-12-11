/**
 * Data minimisation for anything returned to unauthenticated callers.
 * Internal bookkeeping (visibility flag, creation time) never leaves the
 * server through public APIs; admin endpoints return full records instead.
 */
export function publicMember<T extends { visible?: boolean; createdAt?: unknown }>(
  m: T,
): Omit<T, "visible" | "createdAt"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { visible, createdAt, ...rest } = m;
  return rest;
}

export function publicCompetition<T extends { visible?: boolean; createdAt?: unknown }>(
  c: T,
): Omit<T, "visible" | "createdAt"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { visible, createdAt, ...rest } = c;
  return rest;
}
