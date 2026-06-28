import { useState, useEffect } from "react";
import { X } from "@phosphor-icons/react";
import { load } from "@tauri-apps/plugin-store";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { useT } from "../i18n";
import { useTheme } from "../contexts/ThemeContext";
import * as api from "../api";

interface Props {
  open: boolean;
  onClose: () => void;
  onCloseToTrayChange: (v: boolean) => void;
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div
      style={{
        fontSize: "10px",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        color: "var(--text-tertiary)",
        paddingBottom: "4px",
        borderBottom: "1px solid var(--border)",
        marginBottom: "8px",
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
        width: "34px",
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
          left: checked ? "16px" : "2px",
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

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "6px 0",
      }}
    >
      <span style={{ color: "var(--text-primary)", fontSize: "13px" }}>{label}</span>
      <ToggleSwitch checked={checked} onChange={onChange} />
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
        display: "flex",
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
            flex: 1,
            padding: "3px 8px",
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

export function SettingsPanel({ open, onClose, onCloseToTrayChange }: Props) {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationsDaysAhead, setNotificationsDaysAhead] = useState(1);
  const [closeToTray, setCloseToTray] = useState(true);
  const [autostartEnabled, setAutostartEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadSettings = async () => {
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
      } catch {
        // ignore plugin errors in dev/non-tauri context
      }
    };
    loadSettings();
    return () => { cancelled = true; };
  }, []);

  const handleNotificationsEnabled = async (v: boolean) => {
    setNotificationsEnabled(v);
    try {
      const store = await load("settings.json", { defaults: {}, autoSave: true });
      await store.set("notifications_enabled", v);
      await store.save();
      if (v) {
        api.sendDueNotifications(notificationsDaysAhead).catch(() => {});
      }
    } catch {}
  };

  const handleDaysAhead = async (days: number) => {
    setNotificationsDaysAhead(days);
    try {
      const store = await load("settings.json", { defaults: {}, autoSave: true });
      await store.set("notifications_days_ahead", days);
      await store.save();
      if (notificationsEnabled) {
        api.sendDueNotifications(days).catch(() => {});
      }
    } catch {}
  };

  const handleAutostart = async (v: boolean) => {
    setAutostartEnabled(v);
    try {
      if (v) {
        await enable();
      } else {
        await disable();
      }
    } catch {}
  };

  const handleCloseToTray = async (v: boolean) => {
    setCloseToTray(v);
    onCloseToTrayChange(v);
    try {
      const store = await load("settings.json", { defaults: {}, autoSave: true });
      await store.set("close_to_tray", v);
      await store.save();
    } catch {}
  };

  return (
    <div
      className="flex flex-col border-l overflow-hidden"
      style={{
        width: open ? "320px" : "0px",
        minWidth: open ? "320px" : "0px",
        transition: "width 200ms ease, min-width 200ms ease",
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
      }}
    >
      {open && (
        <>
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 border-b"
            style={{
              height: "44px",
              borderColor: "var(--border)",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontSize: "14px",
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              {t.settings}
            </span>
            <button
              onClick={onClose}
              className="flex items-center justify-center rounded-md transition-opacity hover:opacity-60"
              style={{
                width: "24px",
                height: "24px",
                background: "var(--bg-hover)",
                border: "1px solid var(--border)",
                color: "var(--text-tertiary)",
                cursor: "pointer",
              }}
            >
              <X size={13} weight="bold" />
            </button>
          </div>

          {/* Scrollable body */}
          <div
            className="flex-1 overflow-y-auto"
            style={{ padding: "16px" }}
          >
            {/* Appearance section */}
            <div style={{ marginBottom: "20px" }}>
              <SectionHeader label={t.settingsAppearance} />

              {/* Theme */}
              <div style={{ marginBottom: "12px" }}>
                <div
                  style={{
                    fontSize: "12px",
                    color: "var(--text-secondary)",
                    marginBottom: "6px",
                  }}
                >
                  {t.settingsTheme}
                </div>
                <SegmentedControl
                  options={[
                    { value: "light" as const, label: t.settingsThemeLight },
                    { value: "dark" as const, label: t.settingsThemeDark },
                    { value: "system" as const, label: t.settingsThemeSystem },
                  ]}
                  value={theme}
                  onChange={setTheme}
                />
              </div>

              {/* Language */}
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "var(--text-secondary)",
                    marginBottom: "6px",
                  }}
                >
                  {t.settingsLanguage}
                </div>
                <SegmentedControl
                  options={[
                    { value: "zh" as const, label: "中文" },
                    { value: "en" as const, label: "English" },
                  ]}
                  value={lang}
                  onChange={setLang}
                />
              </div>
            </div>

            {/* Notifications section */}
            <div style={{ marginBottom: "20px" }}>
              <SectionHeader label={t.settingsNotifications} />

              <ToggleRow
                label={t.settingsNotifyEnabled}
                checked={notificationsEnabled}
                onChange={handleNotificationsEnabled}
              />

              {notificationsEnabled && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "6px 0",
                  }}
                >
                  <span style={{ color: "var(--text-primary)", fontSize: "13px" }}>
                    {t.settingsNotifyDays}
                  </span>
                  <select
                    value={notificationsDaysAhead}
                    onChange={(e) => handleDaysAhead(Number(e.target.value))}
                    style={{
                      fontSize: "12px",
                      padding: "3px 6px",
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
                </div>
              )}
            </div>

            {/* Startup & Quit section */}
            <div>
              <SectionHeader label={t.settingsStartup} />

              <ToggleRow
                label={t.settingsAutostart}
                checked={autostartEnabled}
                onChange={handleAutostart}
              />
              <ToggleRow
                label={t.settingsCloseToTray}
                checked={closeToTray}
                onChange={handleCloseToTray}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
