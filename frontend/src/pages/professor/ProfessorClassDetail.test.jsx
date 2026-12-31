// @vitest-environment jsdom
// One professor's class (spec/roles/professor.md §2, §3, T-JM-65): the class
// code (new code, turn off), editing the details (a rule change asks first;
// 409 shows the newer class), deleting it, and a class that isn't theirs.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { notifyDataChanged } from "@/services/api";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ProfessorClassDetail } from "./ProfessorClassDetail";

setupBrowserTests();

const PROFESSOR = { ...TEST_STUDENT, id: 9, role: "professor" };
const RULES = [
    { id: 7, ruleName: "Web Lab Rule", canEdit: true },
    { id: 8, ruleName: "Lecture Rule", canEdit: true },
];
const CLASS = {
    id: 4,
    subjectCode: "QA203",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    units: 3,
    joinCode: "ABCD2345",
    studentCount: 2,
    rule: RULES[0],
    updatedAt: "t1",
};

async function renderPage(routes, tab = "") {
    const server = fakeApi({
        "GET /user": () => ({ data: PROFESSOR }),
        "GET /classes": () => ({ data: [CLASS] }),
        "GET /classes/:id": () => ({ data: CLASS }),
        "GET /rules": () => ({ data: RULES }),
        ...routes,
    });
    await loadSession({ force: true });
    const router = createMemoryRouter(
        [
            {
                path: "/professor/classes/:classId",
                element: (
                    <RequireRole roles={["professor"]}>
                        <ProfessorClassDetail />
                    </RequireRole>
                ),
            },
            { path: "/professor/classes", element: <p>All classes page</p> },
        ],
        { initialEntries: [`/professor/classes/4${tab}`] },
    );
    render(<RouterProvider router={router} />);
    return server;
}

// A class whose record has one task, for the unsaved-changes tests (T-JM-95).
const RECORD_ROUTES = {
    "GET /classes/:id": () => ({
        data: {
            ...CLASS,
            gradingPeriods: "prelim-midterm-finals",
            rule: {
                ...RULES[0],
                criteria: [{ id: "labs", name: "Labs", weight: 1, children: [] }],
                effectiveMultipliers: { labs: 1 },
            },
            tasks: [
                {
                    id: 1,
                    term: "prelim",
                    criterionKey: "labs",
                    sequenceNumber: 1,
                    title: "Lab 1",
                    maxScore: 50,
                    updatedAt: "t1",
                },
            ],
            courseOutcomes: [],
        },
    }),
    "GET /classes/:id/students": () => ({
        data: [
            {
                id: 10,
                name: "Ana Cruz",
                grades: {
                    prelim: { labs: [{ id: 1, maxScore: 50, officialScore: null }] },
                    midterm: {},
                    finals: {},
                },
            },
        ],
    }),
    "GET /classes/:id/score-changes": () => ({ data: [] }),
};
// Ana's Lab 1 cell in the record's grid (her enrolment 10, task 1).
const anaLab = () => document.querySelector('[data-cell="10|task:1"]');

async function press(name, within_ = screen) {
    await act(async () => {
        fireEvent.click(within_.getByRole("button", { name }));
    });
}

describe("ProfessorClassDetail", () => {
    it("shows the class and its code, makes a new one and turns joining off", async () => {
        // The API keeps the code, so reading the class again gives the new one.
        let current = CLASS;
        const server = await renderPage({
            "GET /classes/:id": () => ({ data: current }),
            "POST /classes/:id/join-code": () => {
                current = { ...current, joinCode: "WXYZ6789" };
                return { data: current };
            },
            "DELETE /classes/:id/join-code": () => {
                current = { ...current, joinCode: null };
                return { status: 204 };
            },
        });

        expect(await screen.findByRole("heading", { name: "Web Development" })).toBeTruthy();
        expect(screen.getByLabelText("Class code").textContent).toBe("ABCD2345");
        await press("New code");
        expect(await screen.findByText("WXYZ6789")).toBeTruthy();
        await press("Turn off");
        expect(
            await screen.findByText("Joining is off. Make a new code to let students join again."),
        ).toBeTruthy();
        expect(server.callsTo("DELETE", "/classes/4/join-code")).toHaveLength(1);
    });

    it("counts the questions to acknowledge on the Final grades tab (T-JM-123)", async () => {
        // The last is about a task in a term this class doesn't show.
        const tasks = [
            { id: 1, term: "prelim" },
            { id: 2, term: "midterm" },
        ];
        await renderPage({
            "GET /classes/:id": () => ({
                data: { ...CLASS, gradingPeriods: "whole-course", tasks },
            }),
            "GET /classes/:id/questions": () => ({
                data: ["sent", "sent", "seen", "sent"].map((status, id) => ({
                    id,
                    status,
                    taskId: id === 3 ? 2 : 1,
                })),
            }),
        });
        expect(
            await screen.findByRole("tab", { name: /Final grades.*2 questions to acknowledge/ }),
        ).toBeTruthy();
    });

    it("asks before changing the rule of a class with students, then saves only what changed", async () => {
        const server = await renderPage(
            {
                "PATCH /classes/:id": ({ body }) => ({
                    data: { ...CLASS, units: 4, rule: RULES[1], ...body },
                }),
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Grading rule"), { target: { value: "8" } });
        fireEvent.change(screen.getByLabelText("Units"), { target: { value: "4" } });
        await press("Save changes");

        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByText(/its 2 students will be worked out with Lecture Rule/),
        ).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        await press("Change rule", within(dialog));

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
            units: 4,
            computationRuleId: 8,
            updatedAt: "t1",
        });
    });

    it("says the grading was saved, with the saved choice still shown", async () => {
        let current = { ...CLASS, gradingPeriods: "prelim-midterm-finals", officialScoreCount: 0 };
        const server = await renderPage(
            {
                "GET /classes/:id": () => ({ data: current }),
                "PATCH /classes/:id": ({ body }) => {
                    current = { ...current, ...body, updatedAt: "t2" };
                    return { data: current };
                },
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Grading periods"), {
            target: { value: "three-terms" },
        });
        await press("Save grading");

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(screen.getByLabelText("Grading periods").value).toBe("three-terms");
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toMatchObject({
            gradingPeriods: "three-terms",
            updatedAt: "t1",
        });
    });

    it("says attendance was turned on; it has no tab of its own", async () => {
        let current = { ...CLASS, gradingPeriods: "prelim-midterm-finals", attendance: null };
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: current }),
                "PATCH /classes/:id": ({ body }) => {
                    current = { ...current, ...body, updatedAt: "t2" };
                    return { data: current };
                },
            },
            "?tab=settings",
        );
        await screen.findByText("Save attendance", undefined, { timeout: 4000 });
        await act(async () => {
            fireEvent.click(screen.getByRole("switch", { name: "Take attendance" }));
        });
        await press("Save attendance");

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(screen.getByLabelText("An absence counts").value).toBe("1");
        expect(screen.queryByRole("tab", { name: "Attendance" })).toBeNull();
    });

    it("opens the class record at the old Attendance address", async () => {
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: { ...CLASS, tasks: [] } }),
                "GET /classes/:id/students": () => ({ data: [] }),
                "GET /classes/:id/score-changes": () => ({ data: [] }),
            },
            "?tab=attendance",
        );

        const tab = await screen.findByRole("tab", { name: "Class record" });
        expect(tab.getAttribute("aria-selected")).toBe("true");
    });

    it("shows the newer class when someone changed it meanwhile (409)", async () => {
        await renderPage(
            {
                "PATCH /classes/:id": () => ({
                    status: 409,
                    data: {
                        message: "This class was changed since you opened it.",
                        current: { ...CLASS, programSection: "BSIT-2B", updatedAt: "t2" },
                    },
                }),
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Units"), { target: { value: "5" } });
        await press("Save changes");

        expect(
            await screen.findByText(
                "This class was changed since you opened it. Here is the newer version.",
            ),
        ).toBeTruthy();
        expect(screen.getByLabelText("Section").value).toBe("BSIT-2B");
    });

    it("keeps a class with students, with the API's message", async () => {
        await renderPage(
            {
                "DELETE /classes/:id": () => ({
                    status: 422,
                    data: {
                        message: "Remove the students first, then delete the class.",
                        errors: { class: ["Remove the students first, then delete the class."] },
                    },
                }),
            },
            "?tab=settings",
        );
        await press("Delete class", within(await screen.findByRole("tabpanel")));
        const dialog = await screen.findByRole("alertdialog");
        await press("Delete class", within(dialog));

        expect(
            await within(dialog).findByText("Remove the students first, then delete the class."),
        ).toBeTruthy();
    });

    it("deletes a class with no students and goes back to the classes", async () => {
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: { ...CLASS, studentCount: 0 } }),
                "GET /classes/:id/former-students": () => ({
                    data: { students: [{ id: 1 }, { id: 2 }], deletedAccounts: [] },
                }),
                "DELETE /classes/:id": () => ({ status: 204 }),
            },
            "?tab=settings",
        );
        await press("Delete class", within(await screen.findByRole("tabpanel")));
        const dialog = await screen.findByRole("alertdialog");
        await waitFor(() =>
            expect(dialog.textContent).toContain(
                "The class, its tasks and its join code are deleted. So are the records of 2 students who left. This can't be undone.",
            ),
        );
        await press("Delete class", within(dialog));

        expect(await screen.findByText("All classes page")).toBeTruthy();
    });

    it("says records may be deleted too when it can't tell", async () => {
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: { ...CLASS, studentCount: 0 } }),
                "GET /classes/:id/former-students": () => ({ status: 500, data: {} }),
            },
            "?tab=settings",
        );
        await press("Delete class", within(await screen.findByRole("tabpanel")));
        expect((await screen.findByRole("alertdialog")).textContent).toContain(
            "So are the records of any students who left.",
        );
    });

    it("says a class that isn't the professor's isn't available", async () => {
        await renderPage({
            "GET /classes/:id": () => ({ status: 404, data: { message: "Not Found" } }),
        });

        expect(await screen.findByText("This class isn't available")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to Classes" }).getAttribute("href")).toBe(
            "/professor/classes",
        );
    });
    describe("a finalized class (T-JM-120)", () => {
        const finalized = {
            ...CLASS,
            gradeStatus: "finalized",
            gradingPeriods: "three-terms",
            schoolLevel: "college",
            attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
            rule: {
                ...RULES[0],
                criteria: [{ id: "labs", name: "Labs", weight: 1, children: [] }],
                effectiveMultipliers: { labs: 1 },
            },
            tasks: [],
            courseOutcomes: [{ criterionKey: "labs", label: "CO1", passingMark: 75, target: 70 }],
        };
        const routes = {
            ...RECORD_ROUTES,
            "GET /classes/:id": () => ({ data: finalized }),
        };

        it("shows the class code and the students without their forms", async () => {
            await renderPage(routes);
            expect((await screen.findByLabelText("Class code")).textContent).toBe("ABCD2345");
            expect(
                screen.getByText("The grades are finalized, so nobody can join with this code."),
            ).toBeTruthy();
            expect(await screen.findByText("Ana Cruz")).toBeTruthy();
            ["New code", "Turn off", "Add student", "Remove Ana Cruz"].forEach((name) =>
                expect(screen.queryByRole("button", { name })).toBeNull(),
            );
        });

        it("shows the settings as values, with nothing to save or delete", async () => {
            await renderPage(routes, "?tab=settings");
            const valueOf = (term) =>
                screen.getByText(term, { selector: "dt" }).nextElementSibling.textContent;
            await screen.findByText("Class details");
            expect(valueOf("Grading rule")).toBe("Web Lab Rule");
            expect(valueOf("Semester")).toBe("First Semester 2026–2027");
            expect(valueOf("A late counts")).toBe("0.5");
            expect(valueOf("Grading periods")).toBe("Term 1 to Term 3");
            expect(valueOf("School level")).toBe("College");
            expect(valueOf("CO1")).toBe("Labs · passing mark 75 · target 70% of students");
            expect(screen.queryByRole("button", { name: /save|delete/i })).toBeNull();
            expect(screen.queryByRole("textbox")).toBeNull();
        });

        it("opens the Final grades tab from the notice", async () => {
            await renderPage(
                {
                    ...routes,
                    "GET /classes/:id/grades": () => ({
                        data: {
                            status: "finalized",
                            releasedAt: "2026-11-01T02:00:00Z",
                            reviewUntil: null,
                            finalizedAt: "2026-11-05T02:00:00Z",
                            missingScores: [],
                            history: [],
                            terms: ["prelim", "midterm", "finals"].map((term) => ({
                                term,
                                status: "finalized",
                                releasedAt: "2026-11-01T02:00:00Z",
                                reviewUntil: null,
                                finalizedAt: "2026-11-05T02:00:00Z",
                                missingScores: [],
                                hasScores: true,
                            })),
                        },
                    }),
                },
                "?tab=settings",
            );
            await screen.findByText("Class details");
            await press("Open Final grades");
            expect(await screen.findByRole("button", { name: "Reopen Term 1" })).toBeTruthy();
            expect(screen.getByRole("tab", { name: "Final grades" })).toBeTruthy();
        });
    });

    describe("a class with a finalized term (T-JM-211)", () => {
        const termGrades = (...finalized) =>
            Object.fromEntries(
                ["prelim", "midterm", "finals"].map((term) => [
                    term,
                    { gradeStatus: finalized.includes(term) ? "finalized" : "entering" },
                ]),
            );
        const locked = {
            ...CLASS,
            gradeStatus: "entering",
            termGrades: termGrades("prelim"),
            gradingPeriods: "prelim-midterm-finals",
            schoolLevel: "college",
            officialScoreCount: 0,
            attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
        };
        const session = (id, term) => ({ id, term, heldOn: `2026-10-0${id}`, marks: {} });
        const open = (schoolClass = locked, sessions = [session(1, "prelim")], routes = {}) =>
            renderPage(
                {
                    "GET /classes/:id": () => ({ data: schoolClass }),
                    "GET /classes/:id/attendance": () => ({ data: sessions }),
                    "PATCH /classes/:id": ({ body }) => ({ data: { ...schoolClass, ...body } }),
                    ...routes,
                },
                "?tab=settings",
            );
        const describedBy = (element) =>
            document.getElementById(element.getAttribute("aria-describedby"))?.textContent;
        const attendanceSwitch = () => screen.getByRole("switch", { name: "Take attendance" });
        const isOff = (element) =>
            element.disabled || element.getAttribute("aria-disabled") === "true";
        const ATTENDANCE_REASON =
            "Prelim is finalized, so the attendance settings can't be changed. Reopen it first.";

        it("can't have another rule or other grading periods, with the reason beside each", async () => {
            const server = await open();
            const rule = await screen.findByLabelText("Grading rule");
            expect(rule.disabled).toBe(true);
            expect(describedBy(rule)).toBe(
                "Prelim is finalized, so this class's rule can't be changed. Reopen it first.",
            );
            const periods = screen.getByLabelText("Grading periods");
            expect(periods.disabled).toBe(true);
            expect(describedBy(periods)).toBe(
                "Prelim is finalized, so the grading periods can't be changed. Reopen it first.",
            );

            // The rest still saves.
            fireEvent.change(screen.getByLabelText("Section"), { target: { value: "BSIT-2B" } });
            await press("Save changes");
            expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
                programSection: "BSIT-2B",
                updatedAt: "t1",
            });
            fireEvent.change(screen.getByLabelText("School level"), { target: { value: "" } });
            await press("Save grading");
            expect(server.callsTo("PATCH", "/classes/4")[1].body).toMatchObject({
                gradingPeriods: "prelim-midterm-finals",
                schoolLevel: null,
            });
            expect(screen.getByRole("button", { name: "Add an outcome" })).toBeTruthy();
        });

        it("can't be deleted, and says why", async () => {
            await open({ ...locked, studentCount: 0 });
            const button = await screen.findByRole("button", { name: "Delete class" });
            expect(button.disabled).toBe(true);
            expect(describedBy(button)).toBe(
                "Prelim is finalized, so this class can't be deleted. Reopen it first.",
            );
            expect(screen.queryByText("Only a class with no students can be deleted.")).toBeNull();
        });

        it("names both finalized terms in the plural", async () => {
            await open({ ...locked, termGrades: termGrades("prelim", "midterm") });
            expect(
                await screen.findByText(
                    "Prelim and Midterm are finalized, so this class's rule can't be changed. Reopen them first.",
                ),
            ).toBeTruthy();
        });

        it("can't change attendance once a finalized term has a session", async () => {
            await open();
            expect(await screen.findByText(ATTENDANCE_REASON)).toBeTruthy();
            expect(isOff(attendanceSwitch())).toBe(true);
            expect(screen.getByLabelText("A late counts").disabled).toBe(true);
            expect(screen.queryByRole("button", { name: "Save attendance" })).toBeNull();
        });

        it("names only the finalized terms that have a session", async () => {
            await open({ ...locked, termGrades: termGrades("prelim", "midterm") }, [
                session(2, "midterm"),
            ]);
            expect(
                await screen.findByText(
                    "Midterm is finalized, so the attendance settings can't be changed. Reopen it first.",
                ),
            ).toBeTruthy();
        });

        it("leaves attendance open while no finalized term has a session", async () => {
            await open(locked, [session(2, "midterm")]);
            const save = await screen.findByRole("button", { name: "Save attendance" });
            await waitFor(() => expect(save.disabled).toBe(false));
            expect(isOff(attendanceSwitch())).toBe(false);
            expect(screen.queryByText(/attendance settings can't/)).toBeNull();
        });

        it("keeps attendance disabled, without a reason, until the sessions are read", async () => {
            await open(locked, [], {
                "GET /classes/:id/attendance": () => new Promise(() => {}),
            });
            const save = await screen.findByRole("button", { name: "Save attendance" });
            expect(save.disabled).toBe(true);
            expect(screen.getByLabelText("A late counts").disabled).toBe(true);
            expect(screen.queryByText(/attendance settings can't/)).toBeNull();
        });

        it("leaves attendance open when the sessions can't be read, and shows the API's refusal", async () => {
            await open(locked, [], {
                "GET /classes/:id/attendance": () => ({ status: 500 }),
                "PATCH /classes/:id": () => ({
                    status: 422,
                    data: { errors: { attendance: [ATTENDANCE_REASON] } },
                }),
            });
            const save = await screen.findByRole("button", { name: "Save attendance" });
            await waitFor(() => expect(save.disabled).toBe(false));
            await press("Save attendance");
            expect(screen.getByText(ATTENDANCE_REASON)).toBeTruthy();
        });

        it("doesn't read the sessions while no term is finalized", async () => {
            const server = await open({ ...locked, termGrades: termGrades() });
            expect((await screen.findByLabelText("Grading rule")).disabled).toBe(false);
            expect(screen.getByLabelText("Grading periods").disabled).toBe(false);
            expect(screen.getByRole("button", { name: "Delete class" }).disabled).toBe(false);
            expect(server.callsTo("GET", "/classes/4/attendance")).toHaveLength(0);
        });
    });

    describe("unsaved changes in the class record (T-JM-95)", () => {
        // Types into Ana's Lab 1 cell as the grid takes it (T-JM-96): choose
        // it, type, Enter.
        async function typeScore(value = "40") {
            await screen.findByRole("grid", { name: "Prelim sheet", hidden: true });
            const cell = anaLab();
            fireEvent.pointerDown(cell, { button: 0, pointerType: "mouse" });
            fireEvent.keyDown(cell, { key: value.slice(0, 1) || "x" });
            fireEvent.change(cell.querySelector("input"), { target: { value } });
            fireEvent.keyDown(cell.querySelector("input"), { key: "Enter" });
        }
        const shown = (cell) => cell.textContent.replace(" Unsaved", "");

        async function open(name) {
            await act(async () => {
                fireEvent.click(
                    screen.getByRole(name === "All classes" ? "link" : "tab", { name }),
                );
            });
        }

        it("keeps them while the Students and Class settings tabs show", async () => {
            await renderPage(RECORD_ROUTES, "?tab=scores");
            await typeScore();

            await open("Students");
            await open("Class settings");
            await open("Class record");

            expect(shown(anaLab())).toBe("40");
            expect(screen.queryByRole("alertdialog")).toBeNull();
        });

        it("asks before leaving the page: Stay keeps them, Leave goes", async () => {
            await renderPage(RECORD_ROUTES, "?tab=scores");
            await typeScore();

            await open("All classes");
            const dialog = await screen.findByRole("alertdialog");
            expect(within(dialog).getByText("Leave without saving?")).toBeTruthy();
            expect(
                within(dialog).getByText(
                    "Your 1 unsaved change in this class record will be lost.",
                ),
            ).toBeTruthy();
            await press("Stay", within(dialog));
            expect(screen.queryByRole("alertdialog")).toBeNull();
            expect(shown(anaLab())).toBe("40");

            await open("All classes");
            await press("Leave", within(await screen.findByRole("alertdialog")));
            expect(await screen.findByText("All classes page")).toBeTruthy();
        });

        it("doesn't ask on another sheet, or with nothing unsaved", async () => {
            await renderPage(RECORD_ROUTES, "?tab=scores");
            await typeScore();
            await open("Midterm");
            expect(screen.queryByRole("alertdialog")).toBeNull();

            // Typed back to what was saved: nothing to lose.
            await open("Prelim");
            await typeScore("");
            await open("All classes");
            expect(await screen.findByText("All classes page")).toBeTruthy();
        });
    });

    it("counts a change in the record with its own term's dialog (T-JM-211)", async () => {
        const record = RECORD_ROUTES["GET /classes/:id"]().data;
        const [lab] = record.tasks;
        const lab2 = { ...lab, id: 2, term: "midterm", sequenceNumber: 2, title: "Lab 2" };
        const [ana] = RECORD_ROUTES["GET /classes/:id/students"]().data;
        const statuses = { prelim: "finalized", midterm: "under_review", finals: "entering" };
        await renderPage(
            {
                ...RECORD_ROUTES,
                "GET /classes/:id": () => ({ data: { ...record, tasks: [lab, lab2] } }),
                "GET /classes/:id/students": () => ({
                    data: [
                        {
                            ...ana,
                            grades: {
                                ...ana.grades,
                                midterm: {
                                    labs: [{ id: 2, maxScore: 50, officialScore: null }],
                                },
                            },
                        },
                    ],
                }),
                "GET /classes/:id/grades": () => ({
                    data: {
                        status: "entering",
                        missingScores: [],
                        history: [],
                        terms: Object.entries(statuses).map(([term, status]) => ({
                            term,
                            status,
                            missingScores: [],
                            hasScores: true,
                            unacknowledgedQuestions: 0,
                            unansweredQuestions: 0,
                        })),
                    },
                }),
            },
            "?tab=scores&term=midterm",
        );
        await screen.findByRole("grid", { name: "Midterm sheet", hidden: true });
        const cell = document.querySelector('[data-cell="10|task:2"]');
        fireEvent.pointerDown(cell, { button: 0, pointerType: "mouse" });
        fireEvent.keyDown(cell, { key: "4" });
        fireEvent.change(cell.querySelector("input"), { target: { value: "40" } });
        fireEvent.keyDown(cell.querySelector("input"), { key: "Enter" });
        await act(async () => fireEvent.click(screen.getByRole("tab", { name: "Final grades" })));

        fireEvent.click(await screen.findByRole("button", { name: "Finalize Midterm" }));
        let dialog = within(await screen.findByRole("alertdialog"));
        expect(
            dialog.getByText(
                "The class record has 1 unsaved change in Midterm. Save it first if it should count.",
            ),
        ).toBeTruthy();
        await press("Not yet", dialog);

        fireEvent.click(screen.getByRole("button", { name: "Release Finals for review" }));
        dialog = within(await screen.findByRole("alertdialog"));
        expect(dialog.queryByText(/unsaved change/)).toBeNull();
    });

    it("closes a finalized term's sheet in the record (T-JM-211)", async () => {
        const record = RECORD_ROUTES["GET /classes/:id"]().data;
        const termGrades = { prelim: { gradeStatus: "finalized" } };
        await renderPage(
            { ...RECORD_ROUTES, "GET /classes/:id": () => ({ data: { ...record, termGrades } }) },
            "?tab=scores&term=prelim",
        );
        await screen.findByRole("grid", { name: "Prelim sheet", hidden: true });
        expect(screen.getByRole("tab", { name: "Prelim, finalized" })).toBeTruthy();
        expect(screen.getByRole("tab", { name: "Midterm" })).toBeTruthy();
        expect(anaLab().getAttribute("aria-readonly")).toBe("true");
    });

    // A choice can be made before a term is finalized elsewhere. The page then
    // reads the class again, and must not show or send the choice.
    it("drops a choice made before the lock arrived (T-JM-211)", async () => {
        const saved = {
            ...CLASS,
            gradingPeriods: "prelim-midterm-finals",
            officialScoreCount: 0,
            attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
        };
        let current = saved;
        const server = await renderPage(
            {
                "GET /classes/:id": () => ({ data: current }),
                "GET /classes/:id/attendance": () => ({
                    data: [{ id: 1, term: "prelim", heldOn: "2026-10-01", marks: {} }],
                }),
                "PATCH /classes/:id": ({ body }) => ({ data: { ...current, ...body } }),
            },
            "?tab=settings",
        );
        const rule = await screen.findByLabelText("Grading rule");
        const periods = screen.getByLabelText("Grading periods");
        const late = screen.getByLabelText("A late counts");
        fireEvent.change(rule, { target: { value: "8" } });
        fireEvent.change(periods, { target: { value: "three-terms" } });
        fireEvent.change(late, { target: { value: "0.9" } });
        fireEvent.click(screen.getByRole("switch", { name: "Take attendance" }));
        expect(screen.queryByLabelText("A late counts")).toBeNull();

        current = { ...saved, termGrades: { prelim: { gradeStatus: "finalized" } } };
        await act(async () => notifyDataChanged());

        await waitFor(() => expect(rule.disabled).toBe(true));
        expect(rule.value).toBe("7");
        expect(periods.value).toBe("prelim-midterm-finals");
        expect((await screen.findByLabelText("A late counts")).value).toBe("0.5");
        expect(screen.queryByRole("button", { name: "Save attendance" })).toBeNull();
        await press("Save changes");
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        await press("Save grading");
        expect(server.callsTo("PATCH", "/classes/4")[0].body.gradingPeriods).toBe(
            "prelim-midterm-finals",
        );
    });

    describe("the class record in full screen (T-JM-96)", () => {
        const sidebar = () => screen.queryByRole("navigation", { name: "Sidebar navigation" });
        const toggle = () => screen.getByRole("button", { name: "Full screen" });

        it("opens in full screen without the sidebar, kept in this browser, and Esc or the button leaves it", async () => {
            await renderPage(RECORD_ROUTES, "?tab=scores");
            await screen.findByRole("grid", { name: "Prelim sheet", hidden: true });
            expect(toggle().getAttribute("aria-pressed")).toBe("true");
            expect(sidebar()).toBeNull();
            expect(
                screen.getByRole("link", { name: "All classes" }).closest("div").className,
            ).toContain("hidden");

            const cell = anaLab();
            fireEvent.pointerDown(cell, { button: 0, pointerType: "mouse" });
            fireEvent.keyDown(cell, { key: "Escape" });
            expect(toggle().getAttribute("aria-pressed")).toBe("false");
            expect(sidebar()).toBeTruthy();
            expect(localStorage.getItem("compugrade-record-full-screen")).toBe("off");

            fireEvent.click(toggle());
            expect(toggle().getAttribute("aria-pressed")).toBe("true");
            expect(localStorage.getItem("compugrade-record-full-screen")).toBe("on");
        });

        it("opens the class's other parts from its class menu, keeping the unsaved changes", async () => {
            await renderPage(RECORD_ROUTES, "?tab=scores");
            await screen.findByRole("grid", { name: "Prelim sheet", hidden: true });
            const cell = anaLab();
            fireEvent.pointerDown(cell, { button: 0, pointerType: "mouse" });
            fireEvent.keyDown(cell, { key: "4" });
            fireEvent.change(cell.querySelector("input"), { target: { value: "40" } });
            fireEvent.keyDown(cell.querySelector("input"), { key: "Enter" });

            fireEvent.click(
                screen.getByRole("button", { name: /^QA203 BSIT-2A: the class's parts$/ }),
            );
            await act(async () => {
                fireEvent.click(await screen.findByRole("menuitem", { name: "Students" }));
            });
            expect(sidebar()).toBeTruthy();
            expect(
                screen.getByRole("tab", { name: "Students" }).getAttribute("aria-selected"),
            ).toBe("true");

            await act(async () => {
                fireEvent.click(screen.getByRole("tab", { name: "Class record" }));
            });
            expect(sidebar()).toBeNull();
            expect(anaLab().textContent.replace(" Unsaved", "")).toBe("40");
        });
    });
});

// spec/api.md §3 and §6 (T-JM-127): 60 requests a minute.
describe("acknowledging many questions in a row", () => {
    it("stays inside the limit for twenty in a minute, and shows each at once", async () => {
        let questions = Array.from({ length: 20 }, (_, index) => ({
            id: index + 1,
            taskId: 1,
            enrolmentId: 10,
            studentName: `Student ${index + 1}`,
            details: "Item 4 is right.",
            includedScore: null,
            status: "sent",
            reply: null,
            repliedAt: null,
            createdAt: "2026-11-10T02:00:00.000000Z",
            files: [],
        }));
        const waiting = () => questions.filter(({ status }) => status === "sent").length;
        const server = await renderPage(
            {
                ...RECORD_ROUTES,
                "GET /classes/:id/questions": () => ({ data: questions }),
                "GET /classes/:id/grades": () => ({
                    data: {
                        status: "entering",
                        reviewUntil: null,
                        releasedAt: null,
                        finalizedAt: null,
                        unacknowledgedQuestions: waiting(),
                        unansweredQuestions: 20,
                        missingScores: [],
                        history: [],
                        terms: ["prelim", "midterm", "finals"].map((term) => ({
                            term,
                            status: "entering",
                            releasedAt: null,
                            reviewUntil: null,
                            finalizedAt: null,
                            missingScores: [],
                            hasScores: true,
                            // Every question is about a Prelim task.
                            unacknowledgedQuestions: term === "prelim" ? waiting() : 0,
                            unansweredQuestions: term === "prelim" ? 20 : 0,
                        })),
                    },
                }),
                "POST /score-questions/:id/acknowledge": ({ params }) => {
                    questions = questions.map((item) =>
                        item.id === Number(params.id) ? { ...item, status: "seen" } : item,
                    );
                    return { data: questions[Number(params.id) - 1] };
                },
            },
            "?tab=grades",
        );
        await screen.findByText(/^20 questions to acknowledge/);
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
        for (let left = 19; left >= 0; left -= 1) {
            const [button] = screen.getAllByRole("button", { name: "Acknowledge" });
            await act(async () => fireEvent.click(button));
            expect(screen.queryAllByRole("button", { name: "Acknowledge" })).toHaveLength(left);
            await act(async () => vi.advanceTimersByTime(3000));
        }
        expect(server.calls.length).toBeLessThanOrEqual(60);

        // The last one is acknowledged, so the grades can be released at once.
        await press("Release Prelim for review");
        expect(screen.getByRole("alertdialog")).toBeTruthy();
    }, 20_000);
});

it("says so when the class's rule can't be read, and still opens its settings (T-JM-162)", async () => {
    const bad = {
        ...CLASS,
        tasks: [],
        rule: {
            ...RULES[0],
            criteria: { a: { id: "labs", name: "Labs", weight: 1, children: [] } },
            effectiveMultipliers: { labs: 1 },
        },
    };
    await renderPage(
        {
            "GET /classes/:id": () => ({ data: bad }),
            "GET /classes/:id/students": () => ({ data: [] }),
        },
        "?tab=scores",
    );
    expect(await screen.findByText("This subject's grading rule can't be read")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Class settings" }));
    expect(await screen.findByLabelText("Grading rule")).toBeTruthy();
});
