import { useState, useEffect } from "react";
import { emit } from "@tauri-apps/api/event";
import { load } from "@tauri-apps/plugin-store";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { Palette, Bell, Power } from "@phosphor-icons/react";
import { useT } from "./i18n";
import { useTheme } from "./contexts/ThemeContext";
import * as api from "./api";

type Tab = "appearance" | "notifications" | "startup";

// ── 子组件 ──────────────────────────────────────────────────────

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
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

function Row({
  label,
  desc,
  children,
}: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 16px",
      }}
    >
      <div>
        <div style={{ color: "var(--text-primary)", fontSize: "13px" }}>
          {label}
        </div>
        {desc && (
          <div
            style={{
              color: "var(--text-tertiary)",
              fontSize: "11px",
              marginTop: "2px",
            }}
          >
            {desc}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

function Divider() {
  return (
    <div
      style={{
        height: "1px",
        background: "var(--border)",
        margin: "0 16px",
      }}
    />
  );
}

function Group({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        borderRadius: "10px",
        border: "1px solid var(--border)",
        overflow: "hidden",
        marginBottom: "16px",
      }}
    >
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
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
            padding: "3px 12px",
            borderRadius: "5px",
            border: "none",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: value === opt.value ? 600 : 400,
            background:
              value === opt.value ? "var(--bg-surface)" : "transparent",
            color:
              value === opt.value
                ? "var(--text-primary)"
                : "var(--text-secondary)",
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

// ── 标签页内容 ──────────────────────────────────────────────────

function AppearanceTab({
  theme,
  setTheme,
  lang,
  setLang,
  t,
}: {
  theme: string;
  setTheme: (v: any) => void;
  lang: string;
  setLang: (v: any) => void;
  t: any;
}) {
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <Group>
        <Row label={t.settingsTheme}>
          <SegmentedControl
            options={[
              { value: "light" as const, label: t.settingsThemeLight },
              { value: "dark" as const, label: t.settingsThemeDark },
              { value: "system" as const, label: t.settingsThemeSystem },
            ]}
            value={theme as any}
            onChange={setTheme}
          />
        </Row>
        <Divider />
        <Row label={t.settingsLanguage}>
          <SegmentedControl
            options={[
              { value: "zh" as const, label: "中文" },
              { value: "en" as const, label: "English" },
            ]}
            value={lang as any}
            onChange={setLang}
          />
        </Row>
      </Group>
    </div>
  );
}

function NotificationsTab({
  enabled,
  setEnabled,
  daysAhead,
  setDaysAhead,
  t,
}: {
  enabled: boolean;
  setEnabled: (v: boolean) => void;
  daysAhead: number;
  setDaysAhead: (v: number) => void;
  t: any;
}) {
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <Group>
        <Row label={t.settingsNotifyEnabled}>
          <ToggleSwitch checked={enabled} onChange={setEnabled} />
        </Row>
        {enabled && (
          <>
            <Divider />
            <Row label={t.settingsNotifyDays}>
              <select
                value={daysAhead}
                onChange={(e) => setDaysAhead(Number(e.target.value))}
                style={{
                  fontSize: "12px",
                  padding: "4px 8px",
                  borderRadius: "6px",
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  outline: "none",
                }}
              >
                <option value={0}>{t.settingsNotifyDaysToday}</option>
                <option value={1}>{t.settingsNotifyDays1}</option>
                <option value={2}>{t.settingsNotifyDays2}</option>
                <option value={3}>{t.settingsNotifyDays3}</option>
              </select>
            </Row>
          </>
        )}
      </Group>
    </div>
  );
}

function StartupTab({
  autostart,
  setAutostart,
  closeToTray,
  setCloseToTray,
  t,
}: {
  autostart: boolean;
  setAutostart: (v: boolean) => void;
  closeToTray: boolean;
  setCloseToTray: (v: boolean) => void;
  t: any;
}) {
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <Group>
        <Row label={t.settingsAutostart} desc="登录后自动启动 Yu Task">
          <ToggleSwitch checked={autostart} onChange={setAutostart} />
        </Row>
        <Divider />
        <Row
          label={t.settingsCloseToTray}
          desc="点击关闭按钮时最小化到系统托盘"
        >
          <ToggleSwitch checked={closeToTray} onChange={setCloseToTray} />
        </Row>
      </Group>
    </div>
  );
}

// ── 主组件 ──────────────────────────────────────────────────────

export default function SettingsWindow() {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<Tab>("appearance");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationsDaysAhead, setNotificationsDaysAhead] = useState(1);
  const [closeToTray, setCloseToTray] = useState(true);
  const [autostartEnabled, setAutostartEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load_ = async () => {
      try {
        const store = await load("settings.json", {
          defaults: {},
          autoSave: true,
        });
        const notifyEnabled =
          (await store.get<boolean>("notifications_enabled")) ?? true;
        const daysAhead =
          (await store.get<number>("notifications_days_ahead")) ?? 1;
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
    return () => {
      cancelled = true;
    };
  }, []);

  const saveStore = async (key: string, value: unknown) => {
    try {
      const store = await load("settings.json", {
        defaults: {},
        autoSave: true,
      });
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
    try {
      v ? await enable() : await disable();
    } catch {}
  };

  const handleCloseToTray = async (v: boolean) => {
    setCloseToTray(v);
    await saveStore("close_to_tray", v);
    emit("settings-changed", { close_to_tray: v }).catch(() => {});
  };

  const TABS: { id: Tab; Icon: React.ElementType; label: string }[] = [
    { id: "appearance", Icon: Palette, label: t.settingsAppearance },
    { id: "notifications", Icon: Bell, label: t.settingsNotifications },
    { id: "startup", Icon: Power, label: t.settingsStartup },
  ];

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-primary)",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif",
        WebkitFontSmoothing: "antialiased",
        userSelect: "none",
        overflow: "hidden",
      }}
    >
      {/* 标签页工具栏 */}
      <div
        data-tauri-drag-region
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px",
          padding: "10px 20px 8px",
          borderBottom: "1px solid var(--border)",
          background: "var(--bg-primary)",
          flexShrink: 0,
        }}
      >
        {TABS.map(({ id, Icon, label }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
                width: "88px",
                padding: "7px 6px 6px",
                borderRadius: "8px",
                border: active
                  ? "1px solid var(--border)"
                  : "1px solid transparent",
                cursor: "pointer",
                background: active ? "var(--bg-surface)" : "transparent",
                boxShadow: active ? "var(--shadow-sm)" : "none",
                color: active ? "var(--accent)" : "var(--text-tertiary)",
                transition:
                  "background 150ms ease, color 150ms ease, box-shadow 150ms ease",
              }}
            >
              <Icon size={20} weight={active ? "fill" : "regular"} />
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: active ? 600 : 400,
                  lineHeight: 1,
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 内容区域 — 固定高度不滚动 */}
      <div style={{ flex: 1 }}>
        {activeTab === "appearance" && (
          <AppearanceTab
            theme={theme}
            setTheme={setTheme}
            lang={lang}
            setLang={setLang}
            t={t}
          />
        )}
        {activeTab === "notifications" && (
          <NotificationsTab
            enabled={notificationsEnabled}
            setEnabled={handleNotificationsEnabled}
            daysAhead={notificationsDaysAhead}
            setDaysAhead={handleDaysAhead}
            t={t}
          />
        )}
        {activeTab === "startup" && (
          <StartupTab
            autostart={autostartEnabled}
            setAutostart={handleAutostart}
            closeToTray={closeToTray}
            setCloseToTray={handleCloseToTray}
            t={t}
          />
        )}
      </div>
    </div>
  );
}
