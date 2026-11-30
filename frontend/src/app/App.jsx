import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { RequireStudent } from "./RequireStudent";
import { RouteChangeFocus } from "./RouteChangeFocus";

// Each page is its own chunk, downloaded when its route is first opened, so the
// login page doesn't download Recharts and every screen (T-JM-18). The pages use
// named exports, which lazy() needs as a default. A chunk that fails to load
// (for example after a new deploy) throws while rendering, so the app-wide
// error boundary shows its "Reload" screen.

// Auth
const LoginRegister = lazy(() =>
    import("@/pages/auth/LoginRegister").then((m) => ({ default: m.LoginRegister })),
);

// Global Settings
const GlobalSettings = lazy(() =>
    import("@/pages/settings/GlobalSettings").then((m) => ({ default: m.GlobalSettings })),
);

// Student Workspace
const StudentDashboard = lazy(() =>
    import("@/pages/student/StudentDashboard").then((m) => ({ default: m.StudentDashboard })),
);
const SubjectDetail = lazy(() =>
    import("@/pages/student/SubjectDetail").then((m) => ({ default: m.SubjectDetail })),
);
const SubjectMenu = lazy(() =>
    import("@/pages/student/SubjectMenu").then((m) => ({ default: m.SubjectMenu })),
);
const TargetGradeSandboxPage = lazy(() =>
    import("@/pages/student/TargetGradeSandboxPage").then((m) => ({
        default: m.TargetGradeSandboxPage,
    })),
);
const GradeRules = lazy(() =>
    import("@/pages/student/GradeRules").then((m) => ({ default: m.GradeRules })),
);
const RuleDetailPage = lazy(() =>
    import("@/pages/student/RuleDetailPage").then((m) => ({ default: m.RuleDetailPage })),
);

// Any other address (T-JM-21)
const NotFound = lazy(() => import("@/pages/NotFound").then((m) => ({ default: m.NotFound })));
/* PHASE 2
// Professor Workspace
import ProfessorDashboard from './pages/professor/ProfessorDashboard';
import GradingWorkspace from './pages/professor/GradingWorkspace';

// Admin Workspace
import AdminOverview from './pages/admin/AdminOverview';
import RequestQueue from './pages/admin/RequestQueue';
import ManageFaculty from './pages/admin/ManageFaculty';
import ManageCourses from './pages/admin/ManageCourses';
import SystemFormulas from './pages/admin/SystemFormulas';
*/

// Shown while a page's chunk downloads, usually for a moment.
function PageLoading() {
    return (
        <p
            role="status"
            className="m-0 flex min-h-dvh items-center justify-center type-small text-muted-foreground"
        >
            Loading…
        </p>
    );
}

export function App() {
    return (
        <Router>
            <RouteChangeFocus />
            <Suspense fallback={<PageLoading />}>
                <Routes>
                    {/* Public / Authentication */}
                    <Route path="/" element={<LoginRegister />} />

                    {/* Global Authenticated */}
                    <Route
                        path="/settings"
                        element={
                            <RequireStudent>
                                <GlobalSettings />
                            </RequireStudent>
                        }
                    />

                    {/* Student Workspace (Phase 1 Focus) */}
                    <Route
                        path="/student/dashboard"
                        element={
                            <RequireStudent>
                                <StudentDashboard />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/subject"
                        element={
                            <RequireStudent>
                                <SubjectMenu />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/subject/:subjectId/sandbox"
                        element={
                            <RequireStudent>
                                <TargetGradeSandboxPage />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/subject/:subjectId"
                        element={
                            <RequireStudent>
                                <SubjectDetail />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/rules"
                        element={
                            <RequireStudent>
                                <GradeRules />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/rules/new"
                        element={
                            <RequireStudent>
                                <RuleDetailPage isNew />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/student/rules/:ruleId"
                        element={
                            <RequireStudent>
                                <RuleDetailPage />
                            </RequireStudent>
                        }
                    />
                    {/*
        {// Professor Workspace (Phase 2) }
        <Route path="/professor/classes" element={<ProfessorDashboard />} />
        <Route path="/professor/grading/:classId" element={<GradingWorkspace />} />
        
        {// Admin Workspace (Phase 2) }
        <Route path="/admin/overview" element={<AdminOverview />} />
        <Route path="/admin/requests" element={<RequestQueue />} />
        <Route path="/admin/faculty" element={<ManageFaculty />} />
        <Route path="/admin/courses" element={<ManageCourses />} />
        <Route path="/admin/formulas" element={<SystemFormulas />} />
        */}

                    {/* Fallback route for unknown URLs */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </Suspense>
        </Router>
    );
}
