import { ImageResponse } from "next/og";

export const runtime = "edge";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 160,
          background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #451a03 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "white",
          borderRadius: "110px",
          border: "16px solid #f59e0b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span>🍽️</span>
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 900,
            letterSpacing: "4px",
            color: "#fbbf24",
            marginTop: "16px",
            fontFamily: "sans-serif",
          }}
        >
          HEMA
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
