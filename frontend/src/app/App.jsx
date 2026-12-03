import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { RequireRole } from "./RequireRole";
import { RequireStudent } from "./RequireStudent";
import { RouteChangeFocus } from "./RouteChangeFocus";
import { ROLES } from "./roles";

// The roles each workspace's addresses are for (SPEC.md §6, T-JM-62).
const PROFESSOR = ["professor"];
const ADMIN = ["admin"];
const PARENT = ["parent"];

// Each page is its own chunk, downloaded when its route is first opened, so the
// login page doesn't download Recharts and every screen (T-JM-18). The pages use
// named exports, which lazy() needs as a default. A chunk that fails to load
// (for example after a new deploy) throws while rendering, so the app-wide
// error boundary shows its "Reload" screen.

// Auth
const LoginRegister = lazy(() =>
    import("@/pages/auth/LoginRegister").then((m) => ({ default: m.LoginRegister })),
);

// What's new, open to everyone (T-JM-93)
const Changelog = lazy(() => import("@/pages/Changelog").then((m) => ({ default: m.Changelog })));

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

// Professor Workspace (spec/roles/professor.md)
const ProfessorClasses = lazy(() =>
    import("@/pages/professor/ProfessorClasses").then((m) => ({ default: m.ProfessorClasses })),
);
const ProfessorClassDetail = lazy(() =>
    import("@/pages/professor/ProfessorClassDetail").then((m) => ({
        default: m.ProfessorClassDetail,
    })),
);

// Administrator Workspace (spec/roles/admin.md)
const AdminOverview = lazy(() =>
    import("@/pages/admin/AdminOverview").then((m) => ({ default: m.AdminOverview })),
);
const AdminProfessors = lazy(() =>
    import("@/pages/admin/AdminProfessors").then((m) => ({ default: m.AdminProfessors })),
);
const AdminRequests = lazy(() =>
    import("@/pages/admin/AdminRequests").then((m) => ({ default: m.AdminRequests })),
);
const AdminAccounts = lazy(() =>
    import("@/pages/admin/AdminAccounts").then((m) => ({ default: m.AdminAccounts })),
);
const AdminAccount = lazy(() =>
    import("@/pages/admin/AdminAccount").then((m) => ({ default: m.AdminAccount })),
);
const AdminClasses = lazy(() =>
    import("@/pages/admin/AdminClasses").then((m) => ({ default: m.AdminClasses })),
);
const AdminClass = lazy(() =>
    import("@/pages/admin/AdminClass").then((m) => ({ default: m.AdminClass })),
);
const AdminSubjects = lazy(() =>
    import("@/pages/admin/AdminSubjects").then((m) => ({ default: m.AdminSubjects })),
);
const AdminParentLinks = lazy(() =>
    import("@/pages/admin/AdminParentLinks").then((m) => ({ default: m.AdminParentLinks })),
);
const AdminActivity = lazy(() =>
    import("@/pages/admin/AdminActivity").then((m) => ({ default: m.AdminActivity })),
);

// Parent Portal (spec/roles/parent.md)
const ParentStudents = lazy(() =>
    import("@/pages/parent/ParentStudents").then((m) => ({ default: m.ParentStudents })),
);
const ParentStudent = lazy(() =>
    import("@/pages/parent/ParentStudent").then((m) => ({ default: m.ParentStudent })),
);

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
                    <Route path="/changelog" element={<Changelog />} />

                    {/* Every role */}
                    <Route
                        path="/settings"
                        element={
                            <RequireRole roles={ROLES}>
                                <GlobalSettings />
                            </RequireRole>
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

                    {/* Professor Workspace */}
                    <Route
                        path="/professor/classes"
                        element={
                            <RequireRole roles={PROFESSOR}>
                                <ProfessorClasses />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/professor/rules"
                        element={
                            <RequireRole roles={PROFESSOR}>
                                <GradeRules />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/professor/rules/new"
                        element={
                            <RequireRole roles={PROFESSOR}>
                                <RuleDetailPage isNew />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/professor/rules/:ruleId"
                        element={
                            <RequireRole roles={PROFESSOR}>
                                <RuleDetailPage />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/professor/classes/:classId"
                        element={
                            <RequireRole roles={PROFESSOR}>
                                <ProfessorClassDetail />
                            </RequireRole>
                        }
                    />

                    {/* Administrator Workspace */}
                    <Route
                        path="/admin"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminOverview />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/professors"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminProfessors />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/requests"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminRequests />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/accounts"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminAccounts />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/accounts/:userId"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminAccount />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/classes"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminClasses />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/classes/:classId"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminClass />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/subjects"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminSubjects />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/parent-links"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminParentLinks />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/admin/activity"
                        element={
                            <RequireRole roles={ADMIN}>
                                <AdminActivity />
                            </RequireRole>
                        }
                    />

                    {/* Parent Portal */}
                    <Route
                        path="/parent"
                        element={
                            <RequireRole roles={PARENT}>
                                <ParentStudents />
                            </RequireRole>
                        }
                    />
                    <Route
                        path="/parent/students/:studentId"
                        element={
                            <RequireRole roles={PARENT}>
                                <ParentStudent />
                            </RequireRole>
                        }
                    />

                    {/* Fallback route for unknown URLs */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </Suspense>
        </Router>
    );
}
