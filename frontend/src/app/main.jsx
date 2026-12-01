import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "@/index.css";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { startDisplayPreferences } from "@/features/settings/hooks/useDisplayPreferences";
import { removeOldStorage } from "@/services/auth";

// The browser database is gone; its old keys are deleted where they're left.
removeOldStorage();
// The reading preferences (F21) apply before the first screen draws.
startDisplayPreferences();

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    </StrictMode>,
);
