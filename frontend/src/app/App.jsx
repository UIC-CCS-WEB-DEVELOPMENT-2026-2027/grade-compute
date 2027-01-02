import { lazy, Suspense, useState } from "react";
import {
    createBrowserRouter,
    createRoutesFromElements,
    Outlet,
    Route,
    RouterProvider,
} from "react-router-dom";
import { PageLoading } from "./PageLoading";
import { RequireRole } from "./RequireRole";
import { RequireStudent } from "./RequireStudent";
import { RethrowRouteError } from "./RethrowRouteError";
import { RouteChangeFocus } from "./RouteChangeFocus";
import { ROLES } from "./roles";
import { SignOutGate } from "./SignOutGate";
import { StandardGoal } from "./StandardGoal";
import { StudentView } from "./StudentView";

// The roles each workspace's addresses are for (SPEC.md §6, T-JM-62).
const PROFESSOR = ["professor"];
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
const ResetPassword = lazy(() =>
    import("@/pages/auth/ResetPassword").then((m) => ({ default: m.ResetPassword })),
);
const Changelog = lazy(() => import("@/pages/Changelog").then((m) => ({ default: m.Changelog })));

// The Privacy Notice, and a parent's or guardian's agreement to it (F31, T-JM-128)
const Privacy = lazy(() => import("@/pages/Privacy").then((m) => ({ default: m.Privacy })));
const Consent = lazy(() => import("@/pages/Consent").then((m) => ({ default: m.Consent })));

// A parent's "Stop these emails" (T-JM-196)
const StopEmails = lazy(() =>
    import("@/pages/StopEmails").then((m) => ({ default: m.StopEmails })),
);

// Global Settings
const GlobalSettings = lazy(() =>
    import("@/pages/settings/GlobalSettings").then((m) => ({ default: m.GlobalSettings })),
);

// Help, each role's own questions (F30)
const Help = lazy(() => import("@/pages/Help").then((m) => ({ default: m.Help })));
const SimpleHelp = lazy(() =>
    import("@/pages/SimpleHelp").then((m) => ({ default: m.SimpleHelp })),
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

// Student Workspace in Simple view (F29), at the same addresses
const SimpleGoal = lazy(() =>
    import("@/pages/student/simple/SimpleGoal").then((m) => ({ default: m.SimpleGoal })),
);
const SimpleGoalPick = lazy(() =>
    import("@/pages/student/simple/SimpleGoalPick").then((m) => ({ default: m.SimpleGoalPick })),
);
const SimpleHome = lazy(() =>
    import("@/pages/student/simple/SimpleHome").then((m) => ({ default: m.SimpleHome })),
);
const SimpleSubjectDetail = lazy(() =>
    import("@/pages/student/simple/SimpleSubjectDetail").then((m) => ({
        default: m.SimpleSubjectDetail,
    })),
);
const SimpleSubjects = lazy(() =>
    import("@/pages/student/simple/SimpleSubjects").then((m) => ({ default: m.SimpleSubjects })),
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

// Parent Portal (spec/roles/parent.md)
const ParentStudents = lazy(() =>
    import("@/pages/parent/ParentStudents").then((m) => ({ default: m.ParentStudents })),
);
const ParentStudent = lazy(() =>
    import("@/pages/parent/ParentStudent").then((m) => ({ default: m.ParentStudent })),
);
const OpenParentLink = lazy(() =>
    import("@/pages/parent/OpenParentLink").then((m) => ({ default: m.OpenParentLink })),
);

// Every page: focus moves to its heading after a route change, and the page
// loading message shows while its chunk downloads.
function AppLayout() {
    return (
        <>
            <RouteChangeFocus />
            <SignOutGate>
                <Suspense fallback={<PageLoading />}>
                    <Outlet />
                </Suspense>
            </SignOutGate>
        </>
    );
}

// A page's error goes on to the app-wide error boundary, as before, rather than
// the data router's own error screen.
const routes = createRoutesFromElements(
    <Route element={<AppLayout />} errorElement={<RethrowRouteError />}>
        {/* Public / Authentication */}
        <Route path="/" element={<LoginRegister />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/changelog" element={<Changelog />} />
        <Route path="/link" element={<OpenParentLink />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/consent" element={<Consent />} />
        <Route path="/stop-emails" element={<StopEmails />} />

        {/* Every role */}
        <Route
            path="/settings"
            element={
                <RequireRole roles={ROLES}>
                    <GlobalSettings />
                </RequireRole>
            }
        />

        <Route
            path="/help"
            element={
                <RequireRole roles={ROLES}>
                    <StudentView standard={<Help />} simple={<SimpleHelp />} />
                </RequireRole>
            }
        />

        {/* Student Workspace (Phase 1 Focus) */}
        <Route
            path="/student/dashboard"
            element={
                <RequireStudent>
                    <StudentView standard={<StudentDashboard />} simple={<SimpleHome />} />
                </RequireStudent>
            }
        />
        <Route
            path="/student/subject"
            element={
                <RequireStudent>
                    <StudentView standard={<SubjectMenu />} simple={<SimpleSubjects />} />
                </RequireStudent>
            }
        />
        {/* Simple view's My Goal picks a subject here; Standard has no such page */}
        <Route
            path="/student/goal"
            element={
                <RequireStudent>
                    <StudentView standard={<StandardGoal />} simple={<SimpleGoalPick />} />
                </RequireStudent>
            }
        />
        <Route
            path="/student/subject/:subjectId/sandbox"
            element={
                <RequireStudent>
                    <StudentView standard={<TargetGradeSandboxPage />} simple={<SimpleGoal />} />
                </RequireStudent>
            }
        />
        <Route
            path="/student/subject/:subjectId"
            element={
                <RequireStudent>
                    <StudentView standard={<SubjectDetail />} simple={<SimpleSubjectDetail />} />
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
    </Route>,
);

// A data router, so a screen can ask before the professor leaves with unsaved
// changes (useBlocker, T-JM-95). It's made when the app first renders, reading
// the address then, as <BrowserRouter> did.
export function App() {
    const [router] = useState(() => createBrowserRouter(routes));
    return <RouterProvider router={router} />;
}
