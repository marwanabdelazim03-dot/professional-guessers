import type { ReactNode } from "react";
import { Reveal } from "./ui";

export function PageHeader({
  code,
  label,
  title,
  description,
  meta,
  children,
}: {
  code: string;
  label: string;
  title: ReactNode;
  description?: ReactNode;
  meta?: string[];
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden border-b border-line/70">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <div className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-blood/[0.08] blur-[120px]" />
      <div className="relative mx-auto max-w-[1360px] px-5 pb-12 pt-[124px] sm:px-8 sm:pb-14 sm:pt-[150px]">
        <Reveal>
          <div className="flex flex-wrap items-center gap-4">
            <span className="mono tnum text-[11px] text-blood">[{code}]</span>
            <span className="case-tag">{label}</span>
            <span className="mono ml-auto flex items-center gap-2 text-[9px] tracked text-steel">
              <span className="led blink-soft" /> PG://SIGNAL/{code}
            </span>
          </div>
          <h1 className="display mt-7 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-bone">
            {title}
          </h1>
          {description && (
            <p className="mt-6 max-w-[660px] text-[15px] leading-[1.9] text-ash sm:text-[17px]">
              {description}
            </p>
          )}
          {meta && (
            <div className="mt-8 flex flex-wrap gap-2">
              {meta.map((m) => (
                <span key={m} className="tag-chip">{m}</span>
              ))}
            </div>
          )}
          {children}
        </Reveal>
      </div>
    </div>
  );
}
