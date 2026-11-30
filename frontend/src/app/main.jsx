import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "@/index.css";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { removeOldStorage } from "@/services/auth";

// The browser database is gone; its old keys are deleted where they're left.
removeOldStorage();

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    </StrictMode>,
);
