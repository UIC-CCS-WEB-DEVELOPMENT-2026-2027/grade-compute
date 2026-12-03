// The top route's error element: it throws the error a page threw again, so the
// app-wide ErrorBoundary (main.jsx) shows its "Reload" screen, as it did before
// the data router (T-JM-95), instead of the router's own error screen.
import { useRouteError } from "react-router-dom";

export function RethrowRouteError() {
    throw useRouteError();
}
