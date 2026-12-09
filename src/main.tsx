import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { AppProviders } from "@/app/providers/AppProviders";
import "@/shared/styles/index.css";
import { initializeLocale } from "@/i18n";
import "@/i18n/validation";

const root = document.getElementById("root");

if (!root) {
  throw new Error("The Landaskab admin root element is missing.");
}

void initializeLocale().then(() =>
  createRoot(root).render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  ),
);
