import React from "react";
import ReactDOM from "react-dom/client";
import { LangProvider } from "./i18n";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ToastProvider } from "./components/Toast";
import App from "./App";
import AboutWindow from "./AboutWindow";
import SettingsWindow from "./SettingsWindow";
import "./App.css";

const windowType = new URLSearchParams(window.location.search).get("window");

if (windowType === "about") {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ThemeProvider>
        <AboutWindow />
      </ThemeProvider>
    </React.StrictMode>
  );
} else if (windowType === "settings") {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <LangProvider>
        <ThemeProvider>
          <SettingsWindow />
        </ThemeProvider>
      </LangProvider>
    </React.StrictMode>
  );
} else {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <LangProvider>
        <ThemeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ThemeProvider>
      </LangProvider>
    </React.StrictMode>
  );
}
