import { APP_NAME } from "@/lib/config";
import { ImageResponse } from "next/og";
export function og(title: string, subtitle: string) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "linear-gradient(145deg,#1E7FE8,#7DB9F2)",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", fontSize: 40 }}>{APP_NAME}.</div>
      <div
        style={{
          display: "flex",
          fontSize: 76,
          lineHeight: 1.02,
          maxWidth: 1020,
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 26,
          color: "#0B0B0C",
          background: "#D6F26A",
          padding: "10px 24px",
          borderRadius: 50,
          alignSelf: "flex-start",
        }}
      >
        {subtitle}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
