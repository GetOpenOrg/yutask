import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  createElement,
} from "react";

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
  const stored = (localStorage.getItem("theme") ?? "system") as Theme;
  const [theme, setThemeState] = useState<Theme>(stored);
  const [isDark, setIsDark] = useState(() => resolveIsDark(stored));

  const setTheme = (t: Theme) => {
    localStorage.setItem("theme", t);
    setThemeState(t);
    const dark = resolveIsDark(t);
    setIsDark(dark);
    applyDark(dark);
  };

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
