"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Layered parallax hero: the crew artwork drifts against the backdrop as the
 * pointer moves, with drifting red signal lines over the top.
 */
export function HeroScene({
  backdrop,
  children,
  crewArt,
}: {
  backdrop: string;
  crewArt: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;

    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const tick = () => {
      cx += (tx - cx) * 0.075;
      cy += (ty - cy) * 0.075;
      if (bgRef.current) {
        bgRef.current.style.transform = `translate3d(${cx * -22}px, ${cy * -14}px, 0) scale(1.08)`;
      }
      if (artRef.current) {
        artRef.current.style.transform = `translate3d(${cx * 34}px, ${cy * 20}px, 0)`;
      }
      raf =
        Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001
          ? requestAnimationFrame(tick)
          : 0;
    };

    root.addEventListener("pointermove", onMove);
    return () => {
      root.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative overflow-hidden">
      {/* backdrop */}
      <div
        ref={bgRef}
        className="absolute inset-0 scale-[1.08] bg-cover bg-center will-change-transform"
        style={{ backgroundImage: `url(${backdrop})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/45" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/70" />
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-50" />

      {/* crew art, right side */}
      <div
        ref={artRef}
        className="pointer-events-none absolute -right-[8%] bottom-0 hidden h-[86%] w-[62%] will-change-transform lg:block"
      >
        <div
          className="h-full w-full bg-cover bg-top opacity-90"
          style={{
            backgroundImage: `url(${crewArt})`,
            maskImage:
              "radial-gradient(75% 78% at 60% 45%, #000 42%, transparent 82%)",
            WebkitMaskImage:
              "radial-gradient(75% 78% at 60% 45%, #000 42%, transparent 82%)",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
      </div>

      {/* drifting signal lines */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[12, 28, 47, 63, 81, 93].map((left, i) => (
          <span
            key={left}
            className="absolute top-0 w-px bg-gradient-to-b from-transparent via-blood/70 to-transparent rainline"
            style={{
              left: `${left}%`,
              height: "26%",
              animationDuration: `${9 + i * 2}s`,
              animationDelay: `${i * 1.7}s`,
            }}
          />
        ))}
      </div>

      <div className="relative">{children}</div>
    </div>
  );
}
