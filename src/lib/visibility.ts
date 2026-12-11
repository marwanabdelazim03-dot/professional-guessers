import "server-only";
import { isAdmin } from "@/lib/admin";

/**
 * Hidden (unlisted) records must look non-existent to the public, even by
 * direct URL. Administrators may still open them for editing/preview.
 */
export async function visibleOnly<T extends { visible: boolean }>(
  lookup: Promise<T | null>,
): Promise<T | null> {
  const record = await lookup;
  if (!record || record.visible) return record;
  return (await isAdmin()) ? record : null;
}
