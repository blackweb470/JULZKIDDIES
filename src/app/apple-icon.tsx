import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const RIBBON_COLORS = [
  "#84cc16",
  "#06b6d4",
  "#65a30d",
  "#facc15",
  "#1d4ed8",
  "#dc2626",
  "#a21caf",
];

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#111114",
          borderRadius: 38,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontSize: 94,
            fontWeight: 900,
            letterSpacing: "-4px",
            fontFamily: "sans-serif",
            paddingTop: 10,
          }}
        >
          JK
        </div>
        <div style={{ display: "flex", width: "100%", height: 26 }}>
          {RIBBON_COLORS.map((color) => (
            <div key={color} style={{ flex: 1, background: color }} />
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
