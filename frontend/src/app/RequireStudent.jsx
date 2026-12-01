// Route guard for the student's addresses: RequireRole for students only
// (T-JM-62). Anyone not signed in goes to the login page and comes back to the
// same path and query after signing in (spec/api.md §4).
import { RequireRole } from "./RequireRole";

const STUDENT = ["student"];

export function RequireStudent({ children }) {
    return <RequireRole roles={STUDENT}>{children}</RequireRole>;
}
