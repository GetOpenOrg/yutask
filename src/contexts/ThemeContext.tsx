import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  createElement,
} from "react";
import { load } from "@tauri-apps/plugin-store";
import { emit, listen } from "@tauri-apps/api/event";

type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  setTheme: () => {},
  isDark: false,
});

function resolveIsDark(theme: Theme): boolean {
  if (theme === "light") return false;
  if (theme === "dark") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyDark(isDark: boolean) {
  document.documentElement.classList.toggle("dark", isDark);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Use localStorage as initial sync value to avoid FOUC while store loads
  const stored = (localStorage.getItem("theme") ?? "system") as Theme;
  const [theme, setThemeState] = useState<Theme>(stored);
  const [isDark, setIsDark] = useState(() => resolveIsDark(stored));

  // On mount, read from store and override the localStorage-based initial value
  useEffect(() => {
    const init = async () => {
      try {
        const store = await load("ui.json", { defaults: {}, autoSave: true });
        const saved = await store.get<string>("theme");
        if (saved) {
          const t = saved as Theme;
          setThemeState(t);
          const dark = resolveIsDark(t);
          setIsDark(dark);
          applyDark(dark);
        }
      } catch {}
    };
    init();
  }, []);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    const dark = resolveIsDark(t);
    setIsDark(dark);
    applyDark(dark);
    load("ui.json", { defaults: {}, autoSave: true })
      .then((store) => store.set("theme", t))
      .catch(() => {});
    emit("ui:theme-changed", t).catch(() => {});
  };

  // 监听来自其他窗口（Settings）的主题变更事件
  useEffect(() => {
    const unlisten = listen<string>("ui:theme-changed", (e) => {
      const t = e.payload as Theme;
      setThemeState((prev) => {
        if (prev === t) return prev;
        const dark = resolveIsDark(t);
        setIsDark(dark);
        applyDark(dark);
        return t;
      });
    });
    return () => { unlisten.then((fn) => fn()); };
  }, []);

  // Sync system preference changes when theme === "system"
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (theme === "system") {
        const dark = mq.matches;
        setIsDark(dark);
        applyDark(dark);
      }
    };
    mq.addEventListener("change", handler);
    // Apply initial state
    applyDark(resolveIsDark(theme));
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  return createElement(
    ThemeContext.Provider,
    { value: { theme, setTheme, isDark } },
    children
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
