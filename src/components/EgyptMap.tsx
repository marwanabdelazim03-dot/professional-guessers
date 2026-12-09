"use client";

const OUTLINE =
  "M 18 24 L 52 14 L 82 16 L 96 30 L 100 52 L 92 78 L 78 104 L 66 128 L 44 132 L 26 118 L 14 92 L 10 62 Z";

const CITIES = [
  { name: "CAIRO", x: 62, y: 74, main: true },
  { name: "ALEXANDRIA", x: 30, y: 27 },
  { name: "SOHAG", x: 62, y: 106 },
  { name: "ASWAN", x: 68, y: 126 },
];

export function EgyptMap({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <svg viewBox="0 0 110 150" className="relative h-full w-full" aria-label="Abstract data map of Egypt with network nodes">
        <defs>
          <pattern id="eg-dots" width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.7" fill="#ff2d2d" />
          </pattern>
          <clipPath id="eg-clip">
            <path d={OUTLINE} />
          </clipPath>
        </defs>
        <g clipPath="url(#eg-clip)">
          <rect width="110" height="150" fill="url(#eg-dots)" opacity="0.85" />
          <rect width="110" height="150" fill="rgba(255,45,45,.04)" />
        </g>
        <path d={OUTLINE} fill="none" stroke="rgba(255,45,45,.7)" strokeWidth="0.8" />
        <path
          d={OUTLINE}
          fill="none"
          stroke="#ff5252"
          strokeWidth="0.6"
          className="dashflow"
          opacity="0.5"
        />
        <line x1="0" y1="74" x2="110" y2="74" stroke="rgba(255,255,255,.12)" strokeDasharray="2 3" />
        <line x1="62" y1="0" x2="62" y2="150" stroke="rgba(255,255,255,.12)" strokeDasharray="2 3" />
        {CITIES.map((c) => (
          <g key={c.name}>
            {c.main && (
              <circle
                cx={c.x}
                cy={c.y}
                r="7"
                fill="none"
                stroke="#ff2d2d"
                strokeWidth="0.6"
                opacity="0.55"
              />
            )}
            <circle cx={c.x} cy={c.y} r={c.main ? 2.2 : 1.5} fill={c.main ? "#ff5252" : "#a2a8b2"} />
            <path
              d={`M ${c.x} ${c.y} Q ${(c.x + 62) / 2 + 8} ${(c.y + 74) / 2 - 8} 62 74`}
              fill="none"
              stroke={c.main ? "rgba(255,45,45,.4)" : "rgba(255,255,255,.14)"}
              strokeWidth="0.5"
              className={c.main ? "dashflow-fast" : "dashflow"}
            />
          </g>
        ))}
      </svg>
      <div className="mono absolute bottom-1 left-0 text-[8px] tracked text-steel">
        EG · 30.0444°N 31.2357°E
      </div>
    </div>
  );
}
