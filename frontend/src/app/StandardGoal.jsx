// /student/goal in Standard (F29), which has no such page: it opens My
// Subjects. A browser that hasn't met the account's choice starts in Standard,
// so it waits for the profile first: with Simple view on, the page changes to
// Simple view's own by itself.
import { Navigate } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { fetchProfile } from "@/services/profile";
import { PageLoading } from "./PageLoading";

export function StandardGoal() {
    const { data, error } = useApiData(["profile"], (signal) => fetchProfile({ signal }));
    const isStandard = error || (data && data.displayPreferences?.view !== "simple");
    return isStandard ? <Navigate to="/student/subject" replace /> : <PageLoading />;
}
