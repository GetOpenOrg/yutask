import { useState, useEffect } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTheme } from "./contexts/ThemeContext";

export default function AboutWindow() {
  const [version, setVersion] = useState("…");
  useTheme();

  useEffect(() => {
    getVersion().then(setVersion).catch(() => {});
  }, []);

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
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
        gap: "12px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif",
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <img
        src="/icon.png"
        alt="YuTask icon"
        style={{
          width: 80,
          height: 80,
          borderRadius: 16,
        }}
      />

      <div
        style={{
          fontSize: 28,
          fontWeight: 700,
          color: "var(--text-primary)",
          lineHeight: 1.2,
        }}
      >
        YuTask
      </div>

      <div
        style={{
          fontSize: 13,
          color: "var(--text-secondary)",
        }}
      >
        版本 {version}
      </div>

      <div
        style={{
          fontSize: 12,
          color: "var(--text-secondary)",
        }}
      >
        个人桌面任务管理器
      </div>

      <hr
        style={{
          width: "100%",
          maxWidth: 240,
          border: "none",
          borderTop: "1px solid var(--border)",
          margin: "4px 0",
        }}
      />

      <a
        href="https://getopen.org"
        target="_blank"
        rel="noreferrer"
        style={{
          fontSize: 12,
          color: "var(--text-secondary)",
          textDecoration: "none",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLAnchorElement).style.textDecoration = "underline";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLAnchorElement).style.textDecoration = "none";
        }}
      >
        getopen.org
      </a>

      <div
        style={{
          fontSize: 11,
          color: "var(--text-tertiary)",
        }}
      >
        © 2026 GetOpen
      </div>

      <button
        onClick={handleClose}
        style={{
          marginTop: 8,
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
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background =
            "var(--bg-elevated)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background =
            "var(--bg-surface)";
        }}
      >
        关闭
      </button>
    </div>
  );
}
