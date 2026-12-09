import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getAllTimeline, getTimeline } from "@/lib/members";
import {
  getSiteSettings,
  getTeamProfile,
  saveSiteSettings,
  SETTING_KEYS,
  SITE_SETTINGS_DEFAULTS,
  TEAM_DEFAULTS,
  withDefaults,
} from "@/lib/site";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeeded();
  const url = new URL(req.url);
  const all = url.searchParams.get("scope") === "all";
  const [settings, timeline, published] = await Promise.all([
    getSiteSettings(),
    all ? getAllTimeline() : Promise.resolve([]),
    getTimeline(),
  ]);
  return NextResponse.json({
    ok: true,
    settings,
    team: await getTeamProfile(),
    defaults: SITE_SETTINGS_DEFAULTS,
    timeline: all ? timeline : published,
  });
}

/** Save one settings section (branding | stats | sections). */
export async function PUT(req: Request) {
  const denied = await requireAdmin("content.update");
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const key = String(body?.key ?? "");
  await ensureSeeded();

  // The team profile is a separate, structured section.
  if (key === "team") {
    const incoming = (body?.value ?? {}) as Record<string, unknown>;
    const merged = {
      ...TEAM_DEFAULTS,
      ...incoming,
      strategy: { ...TEAM_DEFAULTS.strategy, ...((incoming.strategy as object) ?? {}) },
      ambassador: { ...TEAM_DEFAULTS.ambassador, ...((incoming.ambassador as object) ?? {}) },
    };
    await saveSiteSettings("team" as never, merged);
    return NextResponse.json({ ok: true, settings: await getSiteSettings(), team: await getTeamProfile() });
  }

  if (!SETTING_KEYS.includes(key as keyof typeof SITE_SETTINGS_DEFAULTS)) {
    return NextResponse.json(
      { ok: false, message: "Unknown settings section." },
      { status: 400 },
    );
  }

  const section = key as keyof typeof SITE_SETTINGS_DEFAULTS;
  await saveSiteSettings(section, withDefaults({ [section]: body.value })[section]);
  const settings = await getSiteSettings();
  return NextResponse.json({ ok: true, settings });
}

/** Reset one or every section back to the shipped defaults. */
export async function DELETE(req: Request) {
  const denied = await requireAdmin("content.reset");
  if (denied) return denied;
  const url = new URL(req.url);
  const key = url.searchParams.get("key") as keyof typeof SITE_SETTINGS_DEFAULTS | null;

  await ensureSeeded();
  if (key && SETTING_KEYS.includes(key)) {
    await db.delete(siteSettings).where(eq(siteSettings.key, key));
  } else {
    await db.delete(siteSettings);
  }
  return NextResponse.json({ ok: true, settings: await getSiteSettings() });
}
