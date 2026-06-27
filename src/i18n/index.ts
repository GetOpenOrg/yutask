import { createContext, useContext, useState, ReactNode, createElement } from "react";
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
  const stored = (localStorage.getItem("lang") ?? "zh") as Lang;
  const [lang, setLangState] = useState<Lang>(stored);

  const setLang = (l: Lang) => {
    localStorage.setItem("lang", l);
    setLangState(l);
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
