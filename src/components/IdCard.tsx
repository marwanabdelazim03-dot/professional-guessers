"use client";

import { useEffect, useMemo, useState } from "react";

export type CardMember = {
  code: string;
  handle: string;
  realName: string;
  role: string;
  rank: string;
  status: string;
  affiliation?: string | null;
  location?: string | null;
  quote?: string | null;
  bio?: string | null;
  specialties?: string[] | null;
  domains?: { slug: string; label: string }[] | null;
  avatarUrl?: string | null;
  accent?: string | null;
  flagsCaptured?: number | null;
  solvedFlags?: number | null;
  totalPoints?: number | null;
  ctfsPlayed?: number | null;
  firstBloods?: number | null;
  joinedAt?: string | null;
  retiredAt?: string | null;
  linkedin?: string | null;
  github?: string | null;
  writeupsUrl?: string | null;
};

const monthYear = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase();
};

/* ------------------------------------------------------------------ */
/*  Avatar: real photo or a generated monogram placeholder             */
/* ------------------------------------------------------------------ */
export function Avatar({ member, className = "" }: { member: CardMember; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = member.realName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div
      className={`relative overflow-hidden rounded-full border border-line bg-panel ${className}`}
      aria-label={`${member.realName} avatar`}
    >
      {member.avatarUrl && !failed ? (
        <img
          src={member.avatarUrl}
          loading="lazy"
          decoding="async"
          alt={member.realName}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#252a31,#0d0f12)]">
          <span className="display text-[clamp(14px,38%,34px)] text-bone/80">{initials}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  QR                                                                 */
/* ------------------------------------------------------------------ */
function QrBlock({ value, light = false }: { value: string; light?: boolean }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const mod = (await import("qrcode")) as unknown as {
          toDataURL: (text: string, opts?: Record<string, unknown>) => Promise<string>;
        };
        const url = await mod.toDataURL(value, {
          margin: 0,
          width: 320,
          errorCorrectionLevel: "M",
          color: { dark: "#0a0a0c", light: "#ffffff" },
        });
        if (alive) setDataUrl(url);
      } catch {
        /* keep the placeholder */
      }
    })();
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    <div className={`bg-white p-1 ${light ? "" : "border border-line"}`}>
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={dataUrl} alt={`QR code for ${value}`} className="h-full w-full" loading="lazy" decoding="async" />
      ) : (
        <div className="h-full w-full bg-[repeating-conic-gradient(#0a0a0c_0_25%,#ffffff_0_50%)] bg-[length:14%_14%]" />
      )}
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  active: "ACTIVE",
  retired: "RETIRED",
};

/* ------------------------------------------------------------------ */
/*  A. DIGITAL WEBSITE ID                                             */
/* ------------------------------------------------------------------ */
export function IdCard({
  member,
  compact = false,
  headingLevel = 3,
}: {
  member: CardMember;
  compact?: boolean;
  /** Use 2 when the card sits directly under the page title (h1). */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const domains = (member.domains ?? []).slice(0, 4);
  const retired = member.status === "retired";
  const accent = retired ? "#9ca3ad" : member.accent || "#ff2d2d";
  const verifyPath = `/verify?code=${encodeURIComponent(member.code)}`;

  return (
    <article
      className="relative overflow-hidden border border-line bg-coal"
      style={{ borderRadius: 2 }}
      aria-label={`Digital membership ID for ${member.realName}`}
    >
      {/* metal header */}
      <div className="relative flex items-center justify-between border-b border-line px-5 py-4">
        <div className="mono flex items-center gap-2.5 text-[9px] tracked text-steel">
          <span className="h-2.5 w-2.5 rotate-45 border" style={{ borderColor: accent }} />
          PROFESSIONAL GUESSERS
        </div>
        <div
          className="mono flex items-center gap-1.5 border px-2 py-1 text-[8px] tracked"
          style={{
            color: accent,
            borderColor: `${accent}55`,
            background: `${accent}0f`,
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
          {STATUS_LABEL[member.status] ?? member.status.toUpperCase()}
        </div>
      </div>

      <div className={`relative ${compact ? "px-5 py-5" : "px-6 py-6 sm:px-7"}`}>
        {/* subtle diagonal, no animation */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-[0.5]"
          style={{
            background: `linear-gradient(135deg, ${accent}14, transparent 55%)`,
          }}
        />

        <div className="relative flex items-start gap-5">
          <div className="relative shrink-0">
            <Avatar
              member={member}
              className={compact ? "h-[74px] w-[74px]" : "h-[92px] w-[92px]"}
            />
            <span
              className="mono absolute -bottom-2 left-1/2 -translate-x-1/2 border bg-coal px-2 py-0.5 text-[7px] tracked"
              style={{ borderColor: `${accent}66`, color: accent }}
            >
              {member.rank}
            </span>
          </div>

          <div className="min-w-0 flex-1 pt-1">
            <div className="mono text-[8px] tracked text-steel">MEMBER</div>
            <Heading className="mt-1 truncate text-[19px] font-semibold leading-tight text-bone">
              {member.realName}
            </Heading>
            <div className="mono mt-1 truncate text-[11px]" style={{ color: accent }}>
              @{member.handle}
            </div>
            <div className="mono mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[8px] tracked text-steel">
              <span>{member.location || member.affiliation || "CAIRO, EG"}</span>
              {member.joinedAt && <span>SINCE {monthYear(member.joinedAt)}</span>}
            </div>
          </div>
        </div>

        {/* domains */}
        <div className="relative mt-5">
          <div className="mono text-[8px] tracked text-steel">TECHNICAL DOMAINS</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {domains.length > 0 ? (
              domains.map((d) => (
                <span
                  key={d.slug}
                  className="mono border px-2 py-1 text-[8px] tracked-sm"
                  style={{ borderColor: `${accent}40`, color: accent, background: `${accent}0a` }}
                >
                  {d.label}
                </span>
              ))
            ) : (
              <span className="mono text-[9px] text-steel">GENERALIST</span>
            )}
            {(member.domains?.length ?? 0) > 4 && (
              <span className="mono border border-line px-2 py-1 text-[8px] text-steel">
                +{(member.domains?.length ?? 0) - 4}
              </span>
            )}
          </div>
        </div>

        {/* meta row */}
        <div className="relative mt-5 grid grid-cols-[1fr_auto] items-end gap-4 border-t border-line pt-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <div className="mono text-[7px] tracked text-steel">MEMBER ID</div>
              <div className="mono mt-1 text-[11px] tracking-[0.08em] text-bone">{member.code}</div>
            </div>
            <div>
              <div className="mono text-[7px] tracked text-steel">SPECIALISATION</div>
              <div className="mono mt-1 truncate text-[10px] text-bone">{member.role}</div>
            </div>
            <div>
              <div className="mono text-[7px] tracked text-steel">SOLVED FLAGS</div>
              <div className="mono tnum mt-1 text-[11px]" style={{ color: accent }}>
                {member.solvedFlags ?? 0}
              </div>
            </div>
            <div>
              <div className="mono text-[7px] tracked text-steel">TOTAL POINTS</div>
              <div className="mono tnum mt-1 text-[11px]" style={{ color: accent }}>
                {(member.totalPoints ?? 0).toLocaleString("en-US")}
              </div>
            </div>
          </div>
          {!compact && (
            <div className="w-[64px]">
              <QrBlock value={`${member.code}`} />
              <div className="mono mt-1 text-center text-[6px] tracked text-steel">SCAN TO VERIFY</div>
            </div>
          )}
        </div>
      </div>

      <div className="mono flex items-center justify-between border-t border-line px-5 py-2.5 text-[7px] tracked text-steel">
        <span>PG://MEMBER-ID</span>
        <a href={verifyPath} className="hover:text-blood">VERIFY THIS CREDENTIAL →</a>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  B. PRINTABLE PHYSICAL BADGE (CR80 — 85.6 × 54 mm)                 */
/* ------------------------------------------------------------------ */
export function PrintableBadge({
  member,
  showPrint = true,
}: {
  member: CardMember;
  showPrint?: boolean;
}) {
  const domains = (member.domains ?? []).slice(0, 3);
  const retired = member.status === "retired";
  const joined = useMemo(() => monthYear(member.joinedAt), [member.joinedAt]);

  return (
    <div className="badge-print-root">
      {showPrint && (
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mono text-[9px] tracked text-steel">PRINT SPECIFICATION</div>
            <p className="mt-1 text-[12px] text-ash">
              CR80 · 85.6 × 54 mm · 300 dpi · cut along the crop marks.
            </p>
          </div>
          <button type="button" onClick={() => window.print()} className="btn-signal">
            PRINT / SAVE AS PDF
          </button>
        </div>
      )}

      {/* physical card: print-first palette, high contrast, generous margins */}
      <div
        className="badge-sheet relative mx-auto bg-white text-[#111] shadow-[0_20px_60px_rgba(0,0,0,0.45)] print:shadow-none"
        style={{
          width: "85.6mm",
          height: "54mm",
          padding: "4.2mm",
          borderRadius: "2.6mm",
          border: "0.35mm solid #d5d7db",
          fontFamily: "Space Grotesk, Arial, sans-serif",
        }}
      >
        {/* top bar */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-[2.4mm]">
            <div
              style={{
                width: "8mm",
                height: "8mm",
                background: "#0d0f12",
                borderRadius: "1.2mm",
              }}
              className="flex items-center justify-center"
            >
              <span style={{ color: "#fff", fontWeight: 700, fontSize: "3.4mm", letterSpacing: "-0.02em" }}>
                PG
              </span>
            </div>
            <div>
              <div style={{ fontSize: "2.5mm", fontWeight: 700, letterSpacing: "0.06em" }}>
                PROFESSIONAL GUESSERS
              </div>
              <div style={{ fontSize: "1.8mm", letterSpacing: "0.16em", color: "#7d828b" }}>
                EGYPT · CTF TEAM
              </div>
            </div>
          </div>
          <div
            style={{
              fontSize: "1.8mm",
              letterSpacing: "0.14em",
              fontWeight: 700,
              padding: "1mm 2mm",
              borderRadius: "0.8mm",
              background: retired ? "#eef0f2" : "#111",
              color: retired ? "#4a4f57" : "#fff",
            }}
          >
            {STATUS_LABEL[member.status] ?? member.status.toUpperCase()}
          </div>
        </div>

        {/* identity */}
        <div className="mt-[3.2mm] flex gap-[3.4mm]">
          <div
            style={{
              width: "21mm",
              height: "21mm",
              borderRadius: "1.6mm",
              overflow: "hidden",
              border: "0.35mm solid #e2e4e8",
              flexShrink: 0,
              background: "#f4f5f7",
            }}
          >
            {member.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.avatarUrl}
                loading="lazy"
                decoding="async"
                alt={member.realName}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "7mm",
                  fontWeight: 700,
                  color: "#b6bac1",
                }}
              >
                {member.realName.slice(0, 1)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div style={{ fontSize: "4mm", fontWeight: 700, lineHeight: 1.1 }}>
              {member.realName}
            </div>
            <div style={{ fontSize: "2.4mm", color: "#c01717", fontWeight: 600, marginTop: "0.8mm" }}>
              @{member.handle}
            </div>
            <div style={{ fontSize: "1.9mm", color: "#4a4f57", marginTop: "1.2mm" }}>
              {member.role}
            </div>
            <div style={{ fontSize: "1.9mm", color: "#7d828b", marginTop: "0.6mm" }}>
              {member.location || member.affiliation || "Cairo, Egypt"}
            </div>
          </div>
        </div>

        {/* domains */}
        <div className="mt-[2.4mm] flex flex-wrap gap-[1.4mm]">
          {domains.map((d) => (
            <span
              key={d.slug}
              style={{
                fontSize: "1.8mm",
                letterSpacing: "0.06em",
                border: "0.3mm solid #d5d7db",
                borderRadius: "0.8mm",
                padding: "0.7mm 1.4mm",
                color: "#2b3038",
              }}
            >
              {d.label}
            </span>
          ))}
        </div>

        {/* footer: id + qr */}
        <div className="absolute inset-x-[4.2mm] bottom-[3.4mm] flex items-end justify-between">
          <div>
            <div style={{ fontSize: "1.5mm", letterSpacing: "0.16em", color: "#8a8f98" }}>
              MEMBER ID
            </div>
            <div style={{ fontSize: "2.6mm", fontWeight: 700, letterSpacing: "0.06em" }}>
              {member.code}
            </div>
            <div style={{ fontSize: "1.5mm", letterSpacing: "0.12em", color: "#8a8f98", marginTop: "1mm" }}>
              MEMBER SINCE {joined}
            </div>
          </div>
          <div className="flex items-end gap-[2mm]">
            <div style={{ fontSize: "1.4mm", color: "#8a8f98", textAlign: "right", lineHeight: 1.5 }}>
              VERIFY AT
              <br />
              {verifyDomain()}
            </div>
            <div style={{ width: "12mm", height: "12mm" }}>
              <QrBlock value={member.code} light />
            </div>
          </div>
        </div>
      </div>

      <div className="no-print mono mt-4 text-center text-[8px] tracked text-steel">
        PRINT-READY · LIGHT BACKGROUND · 85.6 × 54 MM · {member.code}
      </div>
    </div>
  );
}

function verifyDomain() {
  return "PG / VERIFY";
}
