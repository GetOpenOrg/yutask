import { createContext, useContext, useState, useEffect, ReactNode, createElement } from "react";
import { load } from "@tauri-apps/plugin-store";
import { emit, listen } from "@tauri-apps/api/event";
import { en, type Strings } from "./en";
import { zh } from "./zh";

type Lang = "en" | "zh";

const STRINGS: Record<Lang, Strings> = { en, zh };

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Strings;
}

const LangContext = createContext<LangContextValue>({
  lang: "zh",
  setLang: () => {},
  t: zh,
});

export function LangProvider({ children }: { children: ReactNode }) {
  // Use localStorage as initial sync value to avoid FOUC while store loads
  const stored = (localStorage.getItem("lang") ?? "zh") as Lang;
  const [lang, setLangState] = useState<Lang>(stored);

  // On mount, read from store and override the localStorage-based initial value
  useEffect(() => {
    const init = async () => {
      try {
        const store = await load("ui.json", { defaults: {}, autoSave: true });
        const saved = await store.get<string>("lang");
        if (saved) {
          setLangState(saved as Lang);
        }
      } catch {}
    };
    init();
  }, []);

  // 监听来自其他窗口（Settings）的语言变更事件
  useEffect(() => {
    const unlisten = listen<string>("ui:lang-changed", (e) => {
      const l = e.payload as Lang;
      setLangState((prev) => (prev === l ? prev : l));
    });
    return () => { unlisten.then((fn) => fn()); };
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    load("ui.json", { defaults: {}, autoSave: true })
      .then((store) => store.set("lang", l))
      .catch(() => {});
    emit("ui:lang-changed", l).catch(() => {});
  };

  return createElement(
    LangContext.Provider,
    { value: { lang, setLang, t: STRINGS[lang] } },
    children
  );
}

export function useT() {
  return useContext(LangContext);
}
