"use client";

import { useState } from "react";
import { IdCard, type CardMember } from "./IdCard";
import { safeFetch as fetch } from "@/lib/api-client";

type Result =
  | { ok: true; member: CardMember; checkedAt: string }
  | { ok: false; message: string };

export function VerifyConsole({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = (await res.json()) as Result;
      setResult(data);
    } catch {
      setResult({ ok: false, message: "Verification service unreachable." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_420px] lg:gap-16">
      <div>
        <div className="mono mb-5 flex items-center gap-3 text-[9px] tracked text-steel">
          <span className="led" /> REGISTRY CONNECTED · ENTER CODE TO CHECK
        </div>
        <form onSubmit={submit}>
          <label
            htmlFor="pg-code"
            className="block font-mono text-[10px] tracked text-steel"
          >
            Member code
          </label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center gap-3 border border-line bg-panel/70 px-5 py-4 focus-within:border-blood/70">
              <span className="font-mono text-sm text-blood">▸</span>
              <input
                id="pg-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="PG-8K3M-2QX7-VA"
                spellCheck={false}
                className="w-full bg-transparent font-mono text-base tracking-[0.18em] text-bone placeholder:text-steel/70 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !code.trim()}
              className="btn-fill hud-corners border border-blood px-9 py-4 font-mono text-[11px] tracked text-blood transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? "Checking…" : "Run check"}
            </button>
          </div>
          <div className="mt-3 font-mono text-[10px] tracked text-steel">
            TRY: PG-8K3M-2QX7-VA
          </div>
        </form>

        {/* result */}
        <div className="mt-10 min-h-[120px]">
          {result && !result.ok && (
            <div className="border border-blood/50 bg-blood/8 p-6">
              <div className="display text-2xl text-blood">Code not recognised</div>
              <p className="mt-2 font-mono text-[11px] tracked text-ash">
                {result.message.toUpperCase()}
              </p>
            </div>
          )}

          {result && result.ok && (
            <div>
              <div className="flex items-center gap-4 border border-blood/50 bg-blood/8 p-6">
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                  <span className="absolute inset-0 rounded-full border border-blood pulsering" />
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blood text-lg text-ink">
                    ✓
                  </span>
                </span>
                <div>
                  <div className="display text-2xl text-bone">Authentic credential</div>
                  <div className="mt-1 font-mono text-[10px] tracked text-steel">
                    MATCHED {result.member.code} · CHECKED{" "}
                    {new Date(result.checkedAt).toLocaleTimeString("en-GB")}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* card column */}
      <div>
        {result && result.ok ? (
          <IdCard member={result.member} headingLevel={2} />
        ) : (
          <div className="hud-corners relative overflow-hidden border border-line bg-panel/40">
            <div className="absolute inset-0 grid-bg opacity-50" />
            <div className="relative flex aspect-[5/7] flex-col items-center justify-center gap-5 px-8 text-center">
              <div className="h-20 w-20 rounded-full border border-dashed border-line spinslow" />
              <div className="display text-2xl text-bone/60">
                Awaiting a code
              </div>
              <p className="font-mono text-[10px] leading-relaxed tracked text-steel">
                THE CREDENTIAL WILL APPEAR HERE
                <br />
                AFTER VERIFICATION
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
