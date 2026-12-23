import React from "react";

export const JULZ_PALETTE = [
  "#7ed957", // K - Lime Green
  "#06b6d4", // I - Cyan
  "#8d9336", // D - Olive Gold
  "#facc15", // D - Sunshine Yellow
  "#1d4ed8", // I - Royal Blue
  "#dc2626", // E - Crimson Red
  "#c026d3", // S - Magenta
] as const;

export function JulzColorBar({ className = "h-[3px] w-full" }: { className?: string }) {
  return (
    <div className={`grid grid-cols-7 ${className}`} aria-hidden="true">
      {JULZ_PALETTE.map((hex) => (
        <span key={hex} style={{ backgroundColor: hex }} />
      ))}
    </div>
  );
}

export function JulzLogo({
  size = "md",
  showStore = true,
}: {
  size?: "sm" | "md" | "lg";
  showStore?: boolean;
}) {
  const heightClass =
    size === "sm" ? "h-8" : size === "lg" ? "h-16" : "h-11";

  return (
    <svg
      viewBox="0 0 280 112"
      className={`${heightClass} w-auto select-none`}
      role="img"
      aria-label="Julz Kiddies Store"
    >
      {/* JuLz Wordmark */}
      <text
        x="140"
        y="40"
        textAnchor="middle"
        fill="#141414"
        fontFamily="Comic Sans MS, Trebuchet MS, ui-rounded, system-ui, sans-serif"
        fontSize="42"
        fontWeight="800"
        letterSpacing="2"
      >
        JuLz
      </text>

      {/* K - Lime Diamond */}
      <polygon points="34,50 51,67 34,84 17,67" fill="#7ed957" />
      <text x="34" y="72" textAnchor="middle" fill="#141414" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        K
      </text>

      {/* I - Cyan Square */}
      <rect x="55" y="52" width="30" height="30" rx="2" fill="#06b6d4" />
      <text x="70" y="72" textAnchor="middle" fill="#141414" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        I
      </text>

      {/* D - Olive Pentagon */}
      <polygon points="105,50 121,62 115,82 95,82 89,62" fill="#8d9336" />
      <text x="105" y="73" textAnchor="middle" fill="#141414" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        D
      </text>

      {/* D - Yellow Octagon */}
      <polygon points="133,51 147,51 156,60 156,74 147,83 133,83 124,74 124,60" fill="#facc15" />
      <text x="140" y="72" textAnchor="middle" fill="#141414" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        D
      </text>

      {/* I - Royal Blue Rounded Square */}
      <rect x="160" y="52" width="30" height="30" rx="7" fill="#1d4ed8" />
      <text x="175" y="72" textAnchor="middle" fill="#ffffff" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        I
      </text>

      {/* E - Red Circle */}
      <circle cx="210" cy="67" r="15.5" fill="#dc2626" />
      <text x="210" y="72" textAnchor="middle" fill="#ffffff" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        E
      </text>

      {/* S - Magenta Hexagon */}
      <polygon points="246,50 260,58 260,76 246,84 232,76 232,58" fill="#c026d3" />
      <text x="246" y="72" textAnchor="middle" fill="#ffffff" fontFamily="sans-serif" fontSize="14" fontWeight="900">
        S
      </text>

      {showStore && (
        <>
          <path d="M 32 94 Q 82 99 108 100" stroke="#141414" strokeWidth="1.2" fill="none" opacity="0.6" />
          <path d="M 172 100 Q 198 99 248 94" stroke="#141414" strokeWidth="1.2" fill="none" opacity="0.6" />
          <text
            x="140"
            y="105"
            textAnchor="middle"
            fill="#141414"
            fontFamily="sans-serif"
            fontSize="13"
            fontWeight="700"
            letterSpacing="3"
          >
            STORE
          </text>
        </>
      )}
    </svg>
  );
}
