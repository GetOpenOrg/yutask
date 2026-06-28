import { useState, useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { emit } from "@tauri-apps/api/event";
import { load } from "@tauri-apps/plugin-store";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { useT } from "./i18n";
import { useTheme } from "./contexts/ThemeContext";
import * as api from "./api";

function SectionHeader({ label }: { label: string }) {
  return (
    <div
      style={{
        fontSize: "11px",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        color: "var(--text-tertiary)",
        paddingBottom: "6px",
        borderBottom: "1px solid var(--border)",
        marginBottom: "10px",
      }}
    >
      {label}
    </div>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{
        position: "relative",
        width: "36px",
        height: "20px",
        borderRadius: "10px",
        border: "none",
        cursor: "pointer",
        background: checked ? "var(--accent)" : "var(--border-strong)",
        transition: "background 180ms ease",
        flexShrink: 0,
        padding: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: "2px",
          left: checked ? "18px" : "2px",
          width: "16px",
          height: "16px",
          borderRadius: "50%",
          background: "#fff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
          transition: "left 180ms ease",
          display: "block",
        }}
      />
    </button>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0" }}>
      <div>
        <div style={{ color: "var(--text-primary)", fontSize: "13px" }}>{label}</div>
        {desc && <div style={{ color: "var(--text-tertiary)", fontSize: "11px", marginTop: "2px" }}>{desc}</div>}
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} />
    </div>
  );
}

function SegmentedControl<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div
      style={{
        display: "inline-flex",
        background: "var(--bg-hover)",
        borderRadius: "7px",
        padding: "2px",
        gap: "2px",
        border: "1px solid var(--border)",
      }}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            padding: "4px 14px",
            borderRadius: "5px",
            border: "none",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: value === opt.value ? 600 : 400,
            background: value === opt.value ? "var(--bg-surface)" : "transparent",
            color: value === opt.value ? "var(--text-primary)" : "var(--text-secondary)",
            boxShadow: value === opt.value ? "var(--shadow-sm)" : "none",
            transition: "background 150ms ease, color 150ms ease",
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0" }}>
      <span style={{ color: "var(--text-primary)", fontSize: "13px" }}>{label}</span>
      {children}
    </div>
  );
}

export default function SettingsWindow() {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationsDaysAhead, setNotificationsDaysAhead] = useState(1);
  const [closeToTray, setCloseToTray] = useState(true);
  const [autostartEnabled, setAutostartEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load_ = async () => {
      try {
        const store = await load("settings.json", { defaults: {}, autoSave: true });
        const notifyEnabled = (await store.get<boolean>("notifications_enabled")) ?? true;
        const daysAhead = (await store.get<number>("notifications_days_ahead")) ?? 1;
        const closeTray = (await store.get<boolean>("close_to_tray")) ?? true;
        const autostart = await isEnabled();
        if (!cancelled) {
          setNotificationsEnabled(notifyEnabled);
          setNotificationsDaysAhead(daysAhead);
          setCloseToTray(closeTray);
          setAutostartEnabled(autostart);
        }
      } catch {}
    };
    load_();
    return () => { cancelled = true; };
  }, []);

  const saveStore = async (key: string, value: unknown) => {
    try {
      const store = await load("settings.json", { defaults: {}, autoSave: true });
      await store.set(key, value);
      await store.save();
    } catch {}
  };

  const handleNotificationsEnabled = async (v: boolean) => {
    setNotificationsEnabled(v);
    await saveStore("notifications_enabled", v);
    if (v) api.sendDueNotifications(notificationsDaysAhead).catch(() => {});
  };

  const handleDaysAhead = async (days: number) => {
    setNotificationsDaysAhead(days);
    await saveStore("notifications_days_ahead", days);
    if (notificationsEnabled) api.sendDueNotifications(days).catch(() => {});
  };

  const handleAutostart = async (v: boolean) => {
    setAutostartEnabled(v);
    try { v ? await enable() : await disable(); } catch {}
  };

  const handleCloseToTray = async (v: boolean) => {
    setCloseToTray(v);
    await saveStore("close_to_tray", v);
    emit("settings-changed", { close_to_tray: v }).catch(() => {});
  };

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
  };

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-primary)",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif",
        WebkitFontSmoothing: "antialiased",
        userSelect: "none",
      }}
    >
      {/* Title bar */}
      <div
        style={{
          height: "52px",
          display: "flex",
          alignItems: "center",
          padding: "0 20px",
          borderBottom: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
          {t.settings}
        </span>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>

        {/* 外观 */}
        <div style={{ marginBottom: "24px" }}>
          <SectionHeader label={t.settingsAppearance} />
          <Row label={t.settingsTheme}>
            <SegmentedControl
              options={[
                { value: "light" as const, label: t.settingsThemeLight },
                { value: "dark" as const, label: t.settingsThemeDark },
                { value: "system" as const, label: t.settingsThemeSystem },
              ]}
              value={theme}
              onChange={setTheme}
            />
          </Row>
          <Row label={t.settingsLanguage}>
            <SegmentedControl
              options={[
                { value: "zh" as const, label: "中文" },
                { value: "en" as const, label: "English" },
              ]}
              value={lang}
              onChange={setLang}
            />
          </Row>
        </div>

        {/* 通知 */}
        <div style={{ marginBottom: "24px" }}>
          <SectionHeader label={t.settingsNotifications} />
          <ToggleRow label={t.settingsNotifyEnabled} checked={notificationsEnabled} onChange={handleNotificationsEnabled} />
          {notificationsEnabled && (
            <Row label={t.settingsNotifyDays}>
              <select
                value={notificationsDaysAhead}
                onChange={(e) => handleDaysAhead(Number(e.target.value))}
                style={{
                  fontSize: "12px",
                  padding: "4px 8px",
                  borderRadius: "6px",
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                }}
              >
                <option value={0}>{t.settingsNotifyDaysToday}</option>
                <option value={1}>{t.settingsNotifyDays1}</option>
                <option value={2}>{t.settingsNotifyDays2}</option>
                <option value={3}>{t.settingsNotifyDays3}</option>
              </select>
            </Row>
          )}
        </div>

        {/* 启动与关闭 */}
        <div>
          <SectionHeader label={t.settingsStartup} />
          <ToggleRow
            label={t.settingsAutostart}
            desc="登录后自动启动 YuTask"
            checked={autostartEnabled}
            onChange={handleAutostart}
          />
          <ToggleRow
            label={t.settingsCloseToTray}
            desc="点击关闭按钮时最小化到系统托盘"
            checked={closeToTray}
            onChange={handleCloseToTray}
          />
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          height: "52px",
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          padding: "0 20px",
          borderTop: "1px solid var(--border)",
          flexShrink: 0,
          gap: "8px",
        }}
      >
        <button
          onClick={handleClose}
          style={{
            padding: "6px 20px",
            fontSize: "13px",
            fontWeight: 500,
            background: "var(--accent)",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            color: "#fff",
          }}
        >
          完成
        </button>
      </div>
    </div>
  );
}
