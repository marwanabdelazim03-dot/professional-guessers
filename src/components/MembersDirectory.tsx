"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "./IdCard";
import type { MemberWithDomains } from "@/lib/members";

type DomainOption = { slug: string; label: string; memberCount?: number };

const statusLabel = (status: string) =>
  status === "retired" ? "Retired" : "Active";

function MemberCard({ member }: { member: MemberWithDomains }) {
  const retired = member.status === "retired";
  return (
    <Link
      href={`/members/${encodeURIComponent(member.code)}`}
      className="group relative flex h-full flex-col border border-line bg-coal p-5 transition-colors hover:border-blood/50 hover:bg-panel"
    >
      <div className="flex items-start gap-4">
        <Avatar member={member} className="h-16 w-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[16px] font-semibold leading-tight text-bone">
            {member.realName}
          </h3>
          <div className="mono mt-1 truncate text-[11px] text-blood">@{member.handle}</div>
          <div className="mono mt-2 flex flex-wrap items-center gap-2 text-[8px] tracked text-steel">
            <span
              className={`border px-1.5 py-0.5 ${
                retired ? "border-line text-ash" : "border-signal/30 text-signal"
              }`}
            >
              {statusLabel(member.status)}
            </span>
            <span>{member.rank}</span>
            {member.coreTeam && <span className="text-blood">CORE</span>}
          </div>
        </div>
        <span className="mono shrink-0 text-[9px] text-steel transition-colors group-hover:text-blood">
          →
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {member.domains.length > 0 ? (
          member.domains.slice(0, 3).map((d) => (
            <span
              key={d.slug}
              className="mono border border-line px-2 py-1 text-[8px] tracked-sm text-ash"
            >
              {d.label}
            </span>
          ))
        ) : (
          <span className="mono text-[9px] text-steel">DOMAINS NOT RECORDED</span>
        )}
        {member.domains.length > 3 && (
          <span className="mono border border-line px-2 py-1 text-[8px] text-steel">
            +{member.domains.length - 3}
          </span>
        )}
      </div>

      <div className="mono mt-auto grid grid-cols-3 gap-2 border-t border-line pt-3 text-[9px] text-steel">
        <span>
          <span className="block text-[13px] text-bone">{member.solvedFlags ?? 0}</span>
          FLAGS
        </span>
        <span>
          <span className="block text-[13px] text-bone">
            {(member.totalPoints ?? 0).toLocaleString("en-US")}
          </span>
          POINTS
        </span>
        <span>
          <span className="block text-[13px] text-bone">{member.ctfsPlayed ?? 0}</span>
          CTFS
        </span>
      </div>
      <div className="mono mt-2 truncate text-[8px] tracked text-steel/80">{member.code}</div>
    </Link>
  );
}

export function MembersDirectory({
  members,
  domains,
  initialTab = "active",
  initialDomain = "all",
}: {
  members: MemberWithDomains[];
  domains: DomainOption[];
  initialTab?: "active" | "retired";
  initialDomain?: string;
}) {
  const [tab, setTab] = useState<"active" | "retired">(initialTab);
  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<string>(initialDomain);

  const counts = {
    active: members.filter((m) => m.status !== "retired").length,
    retired: members.filter((m) => m.status === "retired").length,
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members
      .filter((m) => (tab === "retired" ? m.status === "retired" : m.status !== "retired"))
      .filter((m) => domainFilter === "all" || m.domains.some((d) => d.slug === domainFilter))
      .filter((m) =>
        needle
          ? [m.realName, m.handle, m.code, m.role, ...m.domains.map((d) => d.label)]
              .join(" ")
              .toLowerCase()
              .includes(needle)
          : true,
      );
  }, [members, tab, query, domainFilter]);

  return (
    <div>
      {/* controls */}
      <div className="flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1">
          {(
            [
              ["active", "Active players", counts.active],
              ["retired", "Retired legends", counts.retired],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`mono border px-4 py-2.5 text-[10px] tracked transition-colors ${
                tab === key
                  ? "border-blood bg-blood/10 text-bone"
                  : "border-line text-ash hover:border-blood/40 hover:text-bone"
              }`}
            >
              {label}
              <span className="ml-2 text-steel">{String(count).padStart(2, "0")}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2 border border-line bg-coal px-3 py-2.5">
            <span className="mono text-[9px] text-blood">/</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="search name, handle or ID"
              aria-label="Search members"
              className="w-full bg-transparent mono text-[10px] text-bone placeholder:text-steel focus:outline-none sm:w-[210px]"
            />
          </label>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by technical domain"
            className="mono border border-line bg-coal px-3 py-2.5 text-[10px] tracked-sm text-ash focus:border-blood/50 focus:outline-none"
          >
            <option value="all">All domains</option>
            {domains.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mono mt-4 flex items-center justify-between text-[9px] tracked text-steel">
        <span>{String(filtered.length).padStart(2, "0")} MEMBERS</span>
        <span className="hidden sm:block">EVERYTHING BELOW IS IN THE PUBLIC REGISTRY</span>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 border border-dashed border-line px-6 py-16 text-center">
          <div className="display text-xl text-bone/70">No members match</div>
          <p className="mono mt-2 text-[9px] tracked text-steel">
            TRY ANOTHER DOMAIN OR CLEAR THE SEARCH
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => (
            <MemberCard key={m.code} member={m} />
          ))}
        </div>
      )}
    </div>
  );
}
