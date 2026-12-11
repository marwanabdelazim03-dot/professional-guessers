import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { adminBucket, storageBucketName } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
// Magic-byte check so the declared content type cannot be spoofed.
function sniff(buf: Buffer): string | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

/** Admin-only image upload (avatars, competition logos) to Firebase Storage. */
export async function POST(req: Request) {
  const denied = await requireAdmin("uploads.create");
  if (denied) return denied;
  const actor = await currentUser();
  const rl = await rateLimit(`upload:${actor?.id ?? "unknown"}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
  if (!rl.ok) return tooMany(rl);
  const bucketName = storageBucketName();
  if (!bucketName) {
    return NextResponse.json(
      { ok: false, message: "Firebase Storage bucket is not configured." },
      { status: 503 },
    );
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const folder = form?.get("folder") === "logos" ? "logos" : "avatars";
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, message: "No file supplied." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, message: "Image must be 2 MB or smaller." }, { status: 413 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type || !TYPES[type]) {
    return NextResponse.json({ ok: false, message: "Only PNG, JPEG or WebP images are allowed." }, { status: 415 });
  }

  const path = `public/${folder}/${Date.now()}-${randomBytes(6).toString("hex")}.${TYPES[type]}`;
  await adminBucket().file(path).save(buf, {
    contentType: type,
    resumable: false,
    metadata: { cacheControl: "public, max-age=31536000, immutable" },
  });
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(path)}?alt=media`;
  return NextResponse.json({ ok: true, url, path }, { status: 201 });
}
