import { useState, useEffect } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTheme } from "./contexts/ThemeContext";

export default function AboutWindow() {
  const [version, setVersion] = useState("…");
  useTheme();

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => {});
  }, []);

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
  };

  const linkStyle: React.CSSProperties = {
    fontSize: 12,
    color: "var(--accent)",
    textDecoration: "none",
    cursor: "pointer",
    background: "none",
    border: "none",
    padding: 0,
    fontFamily: "inherit",
  };

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg-primary)",
        padding: "32px",
        gap: "10px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif",
        WebkitFontSmoothing: "antialiased",
        userSelect: "none",
      }}
    >
      <img
        src="/icon.png"
        alt="Yu Task icon"
        style={{ width: 80, height: 80, borderRadius: 16 }}
      />

      <div style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.2 }}>
        Yu Task
      </div>

      <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
        版本 {version}
      </div>

      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
        个人桌面任务管理器
      </div>

      <hr
        style={{
          width: "100%",
          maxWidth: 240,
          border: "none",
          borderTop: "1px solid var(--border)",
          margin: "6px 0",
        }}
      />

      <button style={linkStyle} onClick={() => openUrl("https://getopen.org").catch(() => {})}>
        getopen.org
      </button>

      <button
        style={linkStyle}
        onClick={() => openUrl("https://github.com/GetOpenOrg/yutask").catch(() => {})}
      >
        源代码 · GitHub
      </button>

      <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
        © 2026 GetOpen · MIT License
      </div>

      <button
        onClick={handleClose}
        style={{
          marginTop: 10,
          padding: "6px 20px",
          fontSize: 13,
          fontWeight: 500,
          color: "var(--text-primary)",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        关闭
      </button>
    </div>
  );
}
