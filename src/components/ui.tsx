"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/*  PG mark — compact crown monogram used in small HUD contexts         */
/* ------------------------------------------------------------------ */
export function PgMark({
  className = "",
  title = "Professional Guessers",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={title} fill="none">
      <path d="M32 2 59 12v22c0 14-11 22-27 28C16 56 5 48 5 34V12L32 2Z" stroke="#ff2d2d" strokeWidth="2" />
      <path d="m14 22 3-9 7 6 8-9 8 9 7-6 3 9H14Z" fill="#ff2d2d" />
      <path d="M18 30h15c7 0 11 4 11 10s-4 10-11 10h-6v12H18V30Zm8 7v7h6c2.3 0 3.5-1.3 3.5-3.5S34.3 37 32 37h-6Z" fill="#f2f0ea" />
      <path d="M48 39v-5h-6v5h-8v9h14v5h-14v6h20v-6h-6v-5h6v-9H48Z" fill="#ff2d2d" />
    </svg>
  );
}

/** Legacy export kept for compatibility with existing views. */
export function PgLockup({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <PgMark className="h-7 w-7" />
      <span className="display text-[13px] text-bone">PROFESSIONAL GUESSERS</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Reveal on scroll                                                   */
/* ------------------------------------------------------------------ */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "span" | "article";
}) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      className={`reveal ${seen ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/*  Scramble text                                                     */
/* ------------------------------------------------------------------ */
const GLYPHS = "01<>/#$%&*_+=?ABCDEFGHKMNPQRSTUVWXYZ";

export function Scramble({
  text,
  className = "",
  speed = 34,
}: {
  text: string;
  className?: string;
  speed?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [out, setOut] = useState(text);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let interval: ReturnType<typeof setInterval> | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        let step = 0;
        interval = setInterval(() => {
          step += 1.4;
          const revealed = Math.floor(step);
          setOut(
            text
              .split("")
              .map((c, i) =>
                c === " " || i < revealed
                  ? c
                  : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
              )
              .join(""),
          );
          if (revealed > text.length && interval) {
            clearInterval(interval);
            setOut(text);
          }
        }, speed);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (interval) clearInterval(interval);
    };
  }, [text, speed]);

  return (
    <span ref={ref} className={className} aria-label={text}>
      {out}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Magnetic interaction                                               */
/* ------------------------------------------------------------------ */
export function Magnetic({
  children,
  className = "",
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={ref}
      className={`magnetic inline-block ${className}`}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * strength}px, ${(e.clientY - r.top - r.height / 2) * strength}px)`;
      }}
      onMouseLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Animated counter                                                   */
/* ------------------------------------------------------------------ */
export function Counter({
  value,
  className = "",
  duration = 1400,
}: {
  value: number;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started) return;
        started = true;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setDisplay(Math.round(value * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className={`tnum ${className}`}>
      {display.toLocaleString("en-US")}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Section frame                                                     */
/* ------------------------------------------------------------------ */
export function SectionFrame({
  id,
  index,
  label,
  title,
  description,
  children,
  className = "",
}: {
  id?: string;
  index: string;
  label: string;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`relative py-20 sm:py-28 ${className}`}>
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
        <Reveal>
          <div className="mb-12 flex flex-col gap-6 border-t border-line pt-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-5">
              <span className="mono tnum mt-1 text-[11px] text-blood">[{index}]</span>
              <div>
                <div className="case-tag mb-3">{label}</div>
                <h2 className="display max-w-[760px] text-[clamp(1.9rem,3.7vw,3rem)] text-bone">
                  {title}
                </h2>
                {description && (
                  <p className="mt-4 max-w-[620px] text-[15px] leading-relaxed text-ash">
                    {description}
                  </p>
                )}
              </div>
            </div>
            <div className="mono hidden shrink-0 gap-2 text-[9px] tracked text-steel lg:flex">
              <span className="led blink-soft" />
              <span>PG://SIGNAL/{index}</span>
            </div>
          </div>
        </Reveal>
        {children}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Small parts                                                        */
/* ------------------------------------------------------------------ */
export function SectionTag({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`case-tag ${className}`}>{children}</span>;
}

export function NoiseRule({ className = "" }: { className?: string }) {
  return <div className={`noise-line h-px w-full ${className}`} />;
}

export function GlitchText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`glitch inline-block ${className}`} data-text={text}>
      {text}
    </span>
  );
}
