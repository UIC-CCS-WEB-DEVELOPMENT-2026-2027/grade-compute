// @vitest-environment jsdom
// The sandbox page through the API: the subject from GET /api/enrolments/{id},
// its loading and couldn't-load states, and "Sandbox unavailable" for a 404.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import {
    goalRoutes,
    inOnePeriod,
    makeApiEnrolments,
    makeGoalEnrolment,
    makeOnePeriodEnrolments,
    makeTermsEnrolment,
    studentRoutes,
    UNREADABLE_CRITERIA,
    withCriteria,
    withGradeStatus,
    withTermGrades,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { makeTask } from "@/test/fixtures.js";
import { RequireStudent } from "@/app/RequireStudent";
import { SubjectDetail } from "./SubjectDetail";
import { TargetGradeSandboxPage } from "./TargetGradeSandboxPage";

setupBrowserTests();

function renderPage(url = "/student/subject/101/sandbox?term=midterm", routes = {}, extra = null) {
    const server = fakeApi({
        ...studentRoutes(),
        "GET /enrolments/:id": ({ params }) =>
            params.id === "101"
                ? { data: makeApiEnrolments()[0] }
                : { status: 404, data: { message: "Not Found" } },
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[url]}>
            {extra}
            <Routes>
                <Route
                    path="/student/subject/:subjectId"
                    element={
                        <RequireStudent>
                            <SubjectDetail />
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
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

describe("TargetGradeSandboxPage", () => {
    // Pressing the link takes the focus from the score box, which starts the
    // save, and opens the sandbox at the same moment (T-JM-186).
    // It opens two whole pages, so each wait, and the test, has longer than usual for a
    // busy computer.
    it("counts a score typed just before it opened, in its first answer", async () => {
        const loaded = [{}, { timeout: 4_000 }];
        let stored = makeApiEnrolments()[0];
        let finishSave;
        const saving = new Promise((resolve) => (finishSave = resolve));
        renderPage("/student/subject/101", {
            "GET /enrolments/:id": () => ({ data: stored }),
            "GET /enrolments/:id/score-changes": () => ({ data: [] }),
            "PUT /enrolments/:id/scores/:taskId": async ({ params, body }) => {
                await saving;
                stored = structuredClone(stored);
                const task = Object.values(stored.grades.prelim)
                    .flat()
                    .find((item) => String(item.id) === params.taskId);
                task.studentReportedScore = Number(body.studentReportedScore);
                return { data: task };
            },
        });
        const box = await screen.findByLabelText(/^Private score for TLA 1/, ...loaded);
        fireEvent.change(box, { target: { value: "80" } });
        // As in a browser, the save has started before the click arrives.
        await act(async () => fireEvent.blur(box));
        fireEvent.click(screen.getByText("Target grade sandbox", { selector: "a" }));

        expect(await screen.findByText("Loading the sandbox…", ...loaded)).toBeTruthy();
        expect(screen.queryByText(/left this term/)).toBeNull();

        finishSave();
        expect(
            await screen.findByText(/on each of your 1 task left this term/, ...loaded),
        ).toBeTruthy();
    }, 15_000);

    it("plans the subject, with a way back to it on the same term", async () => {
        renderPage();
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "IT101 - Computer Systems Servicing",
            }),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe(
            "/student/subject/101?term=midterm",
        );
    });

    // As from the sidebar's picker, which has no term to give (F9, T-JM-188).
    it.each([
        ["", "Midterm"],
        ["?term=prelim", "Prelim"],
        ["?term=finals", "Finals"],
    ])("opens with %j on %s, when Midterm has the last score", async (query, term) => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.midterm.AT = [makeTask("m1", 20, 15)];
        renderPage(`/student/subject/101/sandbox${query}`, {
            "GET /enrolments/:id": () => ({ data: enrolment }),
        });
        const terms = await screen.findByRole("group", { name: "Term" });
        expect(within(terms).getByRole("button", { pressed: true }).textContent).toBe(term);
        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe(
            `/student/subject/101?term=${term.toLowerCase()}`,
        );
    });

    it("shows the page's shape while the subject loads", () => {
        renderPage(undefined, { "GET /enrolments/:id": () => new Promise(() => {}) });
        expect(screen.getByText("Loading the sandbox…")).toBeTruthy();
    });

    it("offers Try again when the subject couldn't be loaded", async () => {
        renderPage(undefined, { "GET /enrolments/:id": () => NETWORK_ERROR });
        expect(await screen.findByText("This sandbox couldn't be loaded")).toBeTruthy();
    });

    it("says the sandbox is unavailable for a subject that isn't the student's", async () => {
        renderPage("/student/subject/999/sandbox");
        expect(await screen.findByText("Sandbox unavailable")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to My Subjects" })).toBeTruthy();
    });

    it.each([
        ["under_review", {}, "Your professor has released its final grades."],
        ["finalized", {}, "The grades of this subject are finalized, so it can't be changed."],
        [
            "entering",
            { canEdit: false },
            "This semester has ended, so this subject can't be changed.",
        ],
    ])("is closed for a subject that is %s (F27)", async (status, extra, reason) => {
        const enrolment = withGradeStatus(makeApiEnrolments()[0], status, extra);
        renderPage(undefined, { "GET /enrolments/:id": () => ({ data: enrolment }) });

        expect(
            await screen.findByRole("heading", { name: "The sandbox is closed for this subject" }),
        ).toBeTruthy();
        expect(screen.getByText(reason)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to IT101" }).getAttribute("href")).toBe(
            "/student/subject/101?term=midterm",
        );
        expect(screen.queryByRole("spinbutton")).toBeNull();
    });
});

// A class that releases one term at a time (F27): Prelim is final, at 86.4%.
describe("TargetGradeSandboxPage with a term released", () => {
    const NOTHING_SINCE = { midterm: {}, finals: {} };
    const released = (statuses = { prelim: "finalized" }, grades = NOTHING_SINCE) =>
        makeTermsEnrolment(statuses, grades);

    function open(enrolment, query = "") {
        renderPage(`/student/subject/101/sandbox${query}`, {
            "GET /enrolments/:id": () => ({ data: enrolment }),
        });
        return screen.findByRole("heading", {
            level: 1,
            name: /IT101 - |The sandbox is closed for this subject/,
        });
    }
    const tabs = () => within(screen.getByRole("group", { name: "Term" })).getAllByRole("button");
    const pressed = () =>
        within(screen.getByRole("group", { name: "Term" })).getByRole("button", { pressed: true });

    it("opens on the first open term when nothing is scored since", async () => {
        await open(released());
        expect(pressed().textContent).toBe("Midterm");
        expect(tabs().map((tab) => tab.textContent)).toEqual([
            "Prelim Finalized",
            "Midterm",
            "Finals",
        ]);
        expect(screen.getByRole("heading", { name: /Set your Midterm target$/ })).toBeTruthy();
    });

    it("says the released term is closed, with its grade and a way to an open one", async () => {
        await open(released({ prelim: "finalized", midterm: "under_review" }, {}), "?term=prelim");
        expect(
            screen.getByRole("heading", { level: 2, name: "The sandbox is closed for Prelim" }),
        ).toBeTruthy();
        expect(screen.getByText("Your official Prelim grade is 86.4%.")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe(
            "/student/subject/101?term=prelim",
        );
        expect(tabs().map((tab) => tab.textContent)).toEqual([
            "Prelim Finalized",
            "Midterm Under review",
            "Finals",
        ]);
        expect(screen.queryByRole("spinbutton")).toBeNull();

        const plan = screen.getByRole("link", { name: "Plan Finals" });
        expect(plan.getAttribute("href")).toBe("/student/subject/101/sandbox?term=finals");
        fireEvent.click(plan);
        expect(
            await screen.findByRole("heading", { name: /Set your Finals target$/ }),
        ).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));

        const tab = screen.getByRole("button", { name: /^Prelim/ });
        tab.focus();
        fireEvent.click(tab);
        expect(screen.getByText("Your official Prelim grade is 86.4%.")).toBeTruthy();
        expect(document.activeElement).toBe(tab);
    });

    it("says a released term without a grade has none, and the course plan leaves it out", async () => {
        await open(
            released({ prelim: "finalized" }, { prelim: {}, midterm: {}, finals: {} }),
            "?term=prelim",
        );
        expect(screen.getByText("Prelim has no official grade.")).toBeTruthy();
        fireEvent.click(screen.getByRole("link", { name: "Plan Midterm" }));
        expect(await screen.findByText("No official grade")).toBeTruthy();
    });

    it("closes for the subject once every term is released, with or without grades", async () => {
        const all = { prelim: "finalized", midterm: "under_review", finals: "under_review" };
        await open(released(all, { prelim: {}, midterm: {}, finals: {} }), "?term=prelim");
        expect(screen.getByText("The sandbox is closed for this subject")).toBeTruthy();
        expect(screen.getByText("Your professor has released its final grades.")).toBeTruthy();
        expect(screen.queryByText(/is closed for Prelim/)).toBeNull();
        expect(screen.queryByRole("group", { name: "Term" })).toBeNull();
    });

    it.each(makeOnePeriodEnrolments("under_review").map((item, index) => [index, item]))(
        "closes for the subject with one period, as before (%#)",
        async (_, enrolment) => {
            await open(enrolment);
            expect(screen.getByText("The sandbox is closed for this subject")).toBeTruthy();
            expect(screen.queryByText(/Prelim/)).toBeNull();
        },
    );

    it("names no status on the tab of an open one-period class", async () => {
        const [enrolment] = makeApiEnrolments();
        await open(withTermGrades(inOnePeriod(enrolment), {}));
        expect(tabs()).toHaveLength(1);
        expect(tabs()[0].textContent).not.toMatch(/Under review|Finalized/);
    });
});

// The plan's saving outlives a visit to a closed term, and a refusal reads the
// subject again.
describe("TargetGradeSandboxPage saving, with a term released", () => {
    const open = (statuses = { prelim: "finalized" }, id = 101) => ({
        ...makeTermsEnrolment(statuses, { midterm: {}, finals: {} }),
        id,
    });
    const NOT_SAVED = /Your plan wasn't saved\./;
    const tab = (name) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
    const patches = (server) => server.calls.filter((call) => call.method === "PATCH");

    // PATCH answers `failure` the first time, then saves.
    function renderSaving(failure = NETWORK_ERROR, { read, extra } = {}) {
        let hasFailed = false;
        return renderPage(
            "/student/subject/101/sandbox?term=midterm",
            {
                "GET /enrolments/:id": ({ params }) => ({
                    data: read ? read() : open(undefined, Number(params.id)),
                }),
                "PATCH /enrolments/:id/terms/:term": ({ body }) => {
                    if (hasFailed) return { data: body };
                    hasFailed = true;
                    return failure;
                },
            },
            extra,
        );
    }
    async function typeTarget(value) {
        const box = await screen.findByRole("spinbutton", { name: "Midterm target grade" });
        fireEvent.change(box, { target: { value } });
        fireEvent.blur(box);
    }
    const findNotSaved = () => screen.findByText(NOT_SAVED, {}, { timeout: 3000 });

    it("still says a plan wasn't saved after a closed term, and sends it again", async () => {
        const server = renderSaving();
        await typeTarget("82");
        await findNotSaved();
        fireEvent.click(tab("Prelim"));
        expect(screen.getByText("The sandbox is closed for Prelim")).toBeTruthy();

        fireEvent.click(tab("Midterm"));
        expect(screen.getByText(NOT_SAVED)).toBeTruthy();
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
        expect(patches(server).map((call) => call.body)).toEqual([
            { sandboxDesiredFinalGrade: 82 },
            { sandboxDesiredFinalGrade: 82 },
        ]);
        expect(screen.queryByText(NOT_SAVED)).toBeNull();
    });

    it("says so on return when changes still waiting then fail", async () => {
        const server = renderSaving();
        await typeTarget("82");
        fireEvent.click(tab("Prelim"));
        await waitFor(() => expect(patches(server)).toHaveLength(1), { timeout: 3000 });
        await act(async () => {});
        fireEvent.click(tab("Midterm"));
        expect(await findNotSaved()).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });

    it("keeps one subject's unsaved plan out of another's", async () => {
        renderSaving(NETWORK_ERROR, {
            extra: <Link to="/student/subject/102/sandbox?term=midterm">Other subject</Link>,
        });
        await typeTarget("82");
        await findNotSaved();
        fireEvent.click(screen.getByRole("link", { name: "Other subject" }));
        await screen.findByRole("spinbutton", { name: "Midterm target grade" });
        expect(screen.queryByText(NOT_SAVED)).toBeNull();
    });

    it("reads the subject again after a refusal, and shows the term closed", async () => {
        let isClosed = false;
        renderSaving(
            { status: 403, data: { message: "Midterm is finalized, so it can't be changed." } },
            {
                read: () => {
                    if (!isClosed) {
                        isClosed = true;
                        return open();
                    }
                    return open({ prelim: "finalized", midterm: "finalized" });
                },
            },
        );
        await typeTarget("82");
        expect(
            await screen.findByText("The sandbox is closed for Midterm", {}, { timeout: 3000 }),
        ).toBeTruthy();
    });

    it("says a released term's rule can't be read, not that it has no grade", async () => {
        const enrolment = withCriteria(open(), UNREADABLE_CRITERIA["named criteria"]);
        renderPage("/student/subject/101/sandbox?term=prelim", {
            "GET /enrolments/:id": () => ({ data: enrolment }),
        });
        expect(await screen.findByText("This subject's grading rule can't be read")).toBeTruthy();
        expect(screen.queryByText(/has no official grade/)).toBeNull();
    });
});

// The page reads its subject once, so it moves the target itself while the
// bell saves it (T-JM-214).
describe("TargetGradeSandboxPage after a term became final", () => {
    const url = "/student/subject/101/sandbox?term=finals";
    const target = () => screen.findByRole("spinbutton", { name: "Finals target grade" });
    const patches = (server) =>
        server.callsTo("PATCH", "/enrolments/101/terms/finals").map((call) => call.body);

    it("opens on the target that followed the goal, which is saved once", async () => {
        const plan = { sandboxDesiredFinalGrade: 84, followsGoal: true };
        const server = renderPage(url, goalRoutes(makeGoalEnrolment(plan)));
        const box = await target();
        await waitFor(() => expect(box.value).toBe("86"));
        expect(
            screen.getByText(
                "Your Finals target is 86%. It changes by itself to fit your goal of 88%.",
            ),
        ).toBeTruthy();
        await waitFor(() => expect(patches(server)).toHaveLength(1));
        expect(patches(server)[0]).toMatchObject({ sandboxDesiredFinalGrade: 86 });
    });

    it("leaves a typed target as it is", async () => {
        const server = renderPage(
            url,
            goalRoutes(makeGoalEnrolment({ sandboxDesiredFinalGrade: 80 })),
        );
        const box = await target();
        await waitFor(() => expect(server.callsTo("GET", "/updates")).toHaveLength(1));
        await act(async () => {});
        expect(box.value).toBe("80");
        expect(patches(server)).toEqual([]);
    });
});
