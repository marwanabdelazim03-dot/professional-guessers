"use client";

import { useEffect, useState } from "react";
import { safeFetch as fetch } from "@/lib/api-client";

type Row = {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
};
type Allow = { email: string; role: string; note: string | null };

const input =
  "w-full border border-line bg-ink/60 px-3 py-2 text-[12px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none";
const btn = "mono border border-line px-3 py-2 text-[9px] tracked text-bone transition-colors hover:border-blood/60";
const btnPrimary =
  "mono border border-blood bg-blood/10 px-4 py-2.5 text-[9px] tracked text-bone transition-colors hover:bg-blood hover:text-ink";

export function AdminUsers({ onNotice }: { onNotice: (m: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [allow, setAllow] = useState<Allow[]>([]);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await fetch("/api/users");
    if (res.ok) {
      const d = await res.json();
      setRows(d.users);
      setAllow(d.allowlist);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const setRole = async (id: string, role: string) => {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      onNotice(`Role updated to ${role}.`);
      await load();
    } else onNotice(d.message || "Could not change the role.");
  };

  const addAllow = async () => {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, note }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setEmail("");
      setNote("");
      onNotice("Bootstrap administrator added. The role applies after their next verified Google sign-in.");
      await load();
    } else onNotice(d.message || "Could not add the address.");
  };

  return (
    <div className="space-y-5">
      <section className="border border-line bg-coal p-4">
        <h3 className="mono text-[9px] tracked text-blood">ADMIN BOOTSTRAP ALLOWLIST</h3>
        <p className="mono mt-2 text-[8px] leading-relaxed tracked text-steel">
          THESE ADDRESSES RECEIVE THE ADMIN ROLE SERVER-SIDE, ONLY AFTER GOOGLE
          CONFIRMS THE EMAIL IS VERIFIED. THEY CANNOT BE DEMOTED OR DELETED HERE.
        </p>
        <div className="mt-3 divide-y divide-line border-y border-line">
          {allow.map((a) => (
            <div key={a.email} className="flex flex-wrap items-center gap-3 py-2.5">
              <code className="mono text-[11px] text-bone">{a.email}</code>
              <span className="text-[11px] text-steel">{a.note}</span>
              <span className="mono ml-auto border border-blood/40 px-2 py-0.5 text-[7px] tracked text-blood">
                {a.role}
              </span>
            </div>
          ))}
          {allow.length === 0 && (
            <div className="mono py-4 text-[9px] tracked text-steel">ALLOWLIST EMPTY</div>
          )}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input className={input} placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className={btnPrimary} onClick={addAllow}>ADD ADMIN</button>
        </div>
      </section>

      <section className="border border-line">
        <div className="mono border-b border-line px-4 py-3 text-[9px] tracked text-blood">
          REGISTERED ACCOUNTS ({rows.length})
        </div>
        {loading ? (
          <div className="mono p-6 text-[10px] tracked text-steel">LOADING…</div>
        ) : rows.length === 0 ? (
          <div className="mono p-6 text-[10px] leading-relaxed tracked text-steel">
            NO ACCOUNTS YET. ACCOUNTS ARE CREATED WHEN SOMEONE SIGNS IN WITH GOOGLE.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse">
              <thead>
                <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                  <th className="px-4 py-2.5 font-normal">ACCOUNT</th>
                  <th className="px-4 py-2.5 font-normal">VERIFIED</th>
                  <th className="px-4 py-2.5 font-normal">ROLE</th>
                  <th className="px-4 py-2.5 font-normal">LAST LOGIN</th>
                  <th className="px-4 py-2.5 font-normal">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3">
                      <div className="text-[12px] text-bone">{u.displayName ?? "—"}</div>
                      <div className="mono text-[9px] text-steel">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`mono border px-1.5 py-0.5 text-[7px] tracked ${u.emailVerified ? "border-signal/40 text-signal" : "border-amber/40 text-amber"}`}>
                        {u.emailVerified ? "VERIFIED" : "UNVERIFIED"}
                      </span>
                    </td>
                    <td className="mono px-4 py-3 text-[10px] text-bone">{u.role}</td>
                    <td className="mono px-4 py-3 text-[9px] text-steel">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString("en-GB") : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className={btn}
                        onClick={() => setRole(u.id, u.role === "ADMIN" ? "USER" : "ADMIN")}
                      >
                        {u.role === "ADMIN" ? "REVOKE ADMIN" : "MAKE ADMIN"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
