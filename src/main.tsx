import React from "react";
import ReactDOM from "react-dom/client";
import { LangProvider } from "./i18n";
import { ThemeProvider } from "./contexts/ThemeContext";
import App from "./App";
import "./App.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <LangProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </LangProvider>
  </React.StrictMode>
);
