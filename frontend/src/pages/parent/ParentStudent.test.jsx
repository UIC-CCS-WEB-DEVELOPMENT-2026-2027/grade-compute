// @vitest-environment jsdom
// One linked student's official subjects (spec/roles/parent.md §4, T-JM-77):
// the semester picker, the subjects, one subject read-only by term, and a
// student who isn't linked.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ParentStudent } from "./ParentStudent";

setupBrowserTests();

const LINK = {
    id: 4,
    relationship: "Mother",
    status: "approved",
    note: null,
    createdAt: "2026-11-10T02:00:00.000000Z",
    student: { id: 3, name: "Ana Reyes", programSection: "BSIT-2A" },
};

const task = (id, title, officialScore, maxScore = 20) => ({ id, title, maxScore, officialScore });

// Quizzes 40%, Exam 60%. Prelim: quizzes 90% and 80% (85), exam 80 → 82.
// Midterm: Quiz 3 with no score yet, no exam. Final grade: 82.
const SUBJECT = {
    id: 7,
    class: {
        subjectCode: "QA203",
        subjectName: "Web Development",
        professorName: "Prof. Lea Santos",
        professorEmail: "lea@school.test",
        professorVerified: false,
        programSection: "BSIT-2A",
        semester: "first",
        academicYear: "2026-2027",
        gradingPeriods: null,
    },
    rule: {
        ruleName: "Web Lab Rule",
        criteria: [
            { id: "quizzes", name: "Quizzes", weight: 0.4, children: [] },
            { id: "exam", name: "Exam", weight: 0.6, children: [] },
        ],
        effectiveMultipliers: { quizzes: 0.4, exam: 0.6 },
        settings: null,
    },
    grades: {
        prelim: {
            quizzes: [task(1, "Quiz 1", 18), task(2, "Quiz 2", 16)],
            exam: [task(3, "Prelim Exam", 80, 100)],
        },
        midterm: { quizzes: [task(4, "Quiz 3", null)] },
        finals: {},
    },
};

async function renderAt(path, routes = {}) {
    const server = fakeApi({
        "GET /user": () => ({
            data: { ...TEST_STUDENT, id: 8, role: "parent" },
        }),
        "GET /parent-links": () => ({ data: [LINK] }),
        "GET /semesters/current": () => ({
            data: { semester: "first", academicYear: "2026-2027" },
        }),
        "GET /parent/students/:id/enrolments": () => ({ data: [SUBJECT] }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[path]}>
            <RequireRole roles={["parent"]}>
                <Routes>
                    <Route path="/parent/students/:studentId" element={<ParentStudent />} />
                </Routes>
            </RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("ParentStudent (T-JM-77)", () => {
    it("says why a deactivated student's grades aren't shown (T-JM-161)", async () => {
        const message = "This student's account is deactivated, so their grades aren't shown.";
        await renderAt("/parent/students/3", {
            "GET /parent/students/:id/enrolments": () => ({ status: 403, data: { message } }),
        });
        expect(await screen.findByText(message)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
        expect(screen.getByRole("heading", { level: 1, name: "Ana Reyes" })).toBeTruthy();
    });

    it("lists the student's official subjects for the current semester", async () => {
        const server = await renderAt("/parent/students/3");

        expect(await screen.findByRole("heading", { level: 1, name: "Ana Reyes" })).toBeTruthy();
        expect(screen.getByText("BSIT-2A · your mother")).toBeTruthy();
        const item = (await screen.findByText("QA203 Web Development")).closest("li");
        expect(within(item).getByText("Prof. Lea Santos · BSIT-2A")).toBeTruthy();
        expect(within(item).getByText("lea@school.test")).toBeTruthy();
        expect(within(item).getByText("Not verified")).toBeTruthy();
        expect(within(item).getByText("82%")).toBeTruthy();
        expect(within(item).getByText("Passing")).toBeTruthy();
        expect(
            within(item).getByRole("link", { name: "View grades for QA203" }).getAttribute("href"),
        ).toBe("/parent/students/3?subject=7");
        expect(server.callsTo("GET", "/parent/students/3/enrolments")[0].query).toEqual({
            semester: "first",
            academicYear: "2026-2027",
        });
    });

    it("keeps the other subjects when one's rule can't be read (T-JM-162)", async () => {
        const criteria = { a: { id: "exam", name: "Exam", weight: 1, children: [] } };
        const bad = {
            ...SUBJECT,
            id: 8,
            class: { ...SUBJECT.class, subjectCode: "QA204" },
            rule: { ...SUBJECT.rule, criteria },
        };
        const routes = {
            "GET /parent/students/:id/enrolments": () => ({ data: [SUBJECT, bad] }),
        };
        await renderAt("/parent/students/3", routes);
        const item = (await screen.findByText("QA204 Web Development")).closest("li");
        expect(within(item).getByText("Grading rule can't be read")).toBeTruthy();
        expect(screen.getByText("82%")).toBeTruthy();

        fireEvent.click(within(item).getByRole("link"));
        expect(await screen.findByText("This subject's grading rule can't be read")).toBeTruthy();
    });

    it("reads another semester from the picker", async () => {
        const server = await renderAt("/parent/students/3", {
            "GET /parent/students/:id/enrolments": ({ query }) => ({
                data: query.semester === "second" ? [] : [SUBJECT],
            }),
        });
        const picker = await screen.findByLabelText("Semester");
        expect(picker.value).toBe("first-2026-2027");

        fireEvent.change(picker, { target: { value: "second-2025-2026" } });
        expect(
            await screen.findByText("No official subjects in Second Semester 2025–2026"),
        ).toBeTruthy();
        expect(server.callsTo("GET", "/parent/students/3/enrolments").at(-1).query).toEqual({
            semester: "second",
            academicYear: "2025-2026",
        });
    });

    it("shows one subject read-only, term by term", async () => {
        await renderAt("/parent/students/3?subject=7");

        expect(await screen.findByRole("heading", { name: "QA203 Web Development" })).toBeTruthy();
        expect(
            screen.getByText("Prof. Lea Santos · BSIT-2A · First Semester 2026–2027"),
        ).toBeTruthy();
        expect(screen.getByText("lea@school.test")).toBeTruthy();
        expect(screen.getByText(/ask your school/)).toBeTruthy();
        expect(screen.getByText("Prelim grade")).toBeTruthy();
        expect(screen.getAllByText("82%")).toHaveLength(2);
        const quizzes = screen
            .getByRole("heading", { name: "Quizzes · 40%" })
            .closest("[data-slot=card]");
        expect(within(quizzes).getByText("18 / 20")).toBeTruthy();
        expect(within(quizzes).getByText("16 / 20")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Exam · 60%" })).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByLabelText("Semester")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        expect(await screen.findByText("Midterm grade")).toBeTruthy();
        expect(screen.getByText("No score yet")).toBeTruthy();
        expect(screen.getByText("No tasks yet.")).toBeTruthy();
        expect(screen.getByText("No grades yet")).toBeTruthy();
    });

    // The API leaves these out for a parent; the screen must not show them either.
    it("never shows or counts a score the student entered themselves", async () => {
        const withOwnScores = {
            ...SUBJECT,
            grades: {
                ...SUBJECT.grades,
                midterm: { quizzes: [{ ...task(4, "Quiz 3", null), ownScore: 7 }] },
            },
        };
        await renderAt("/parent/students/3?subject=7&term=midterm", {
            "GET /parent/students/:id/enrolments": () => ({ data: [withOwnScores] }),
        });

        expect(await screen.findByText("Midterm grade")).toBeTruthy();
        expect(screen.getByText("No score yet")).toBeTruthy();
        expect(screen.queryByText("7 / 20")).toBeNull();
        // The final grade is still the official 82%.
        expect(screen.getByText("No grades yet")).toBeTruthy();
        expect(screen.getByText("82%")).toBeTruthy();
    });

    it("says a subject that isn't the student's isn't available", async () => {
        await renderAt("/parent/students/3?subject=99");
        expect(await screen.findByText("This subject isn't available")).toBeTruthy();
        expect(screen.getByRole("link", { name: "All subjects" }).getAttribute("href")).toBe(
            "/parent/students/3",
        );
    });

    it("says a student who isn't linked isn't available", async () => {
        await renderAt("/parent/students/9", {
            "GET /parent/students/:id/enrolments": () => ({
                status: 404,
                data: { message: "Not Found" },
            }),
        });
        expect(await screen.findByText("This student isn't available")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to Students" }).getAttribute("href")).toBe(
            "/parent",
        );
    });

    describe("final grades by status (F27, T-JM-121)", () => {
        const released = (gradeStatus) => ({
            "GET /parent/students/:id/enrolments": () => ({
                data: [{ ...SUBJECT, class: { ...SUBJECT.class, gradeStatus } }],
            }),
        });

        it.each([
            ["under_review", "Under review", "Finalized"],
            ["finalized", "Finalized", "Under review"],
        ])("says so for a grade that is %s", async (status, badge, other) => {
            await renderAt("/parent/students/3", released(status));
            const item = (await screen.findByText("QA203 Web Development")).closest("li");
            expect(within(item).getByText(badge)).toBeTruthy();
            expect(within(item).queryByText(other)).toBeNull();
        });

        // An answer without termGrades: every term takes the class's status.
        it("says so on the subject's final grade and on its term grade", async () => {
            await renderAt("/parent/students/3?subject=7", released("under_review"));
            for (const label of ["Final grade", "Prelim grade"]) {
                const tile = (await screen.findByText(label)).parentElement;
                expect(within(tile).getByText("Under review")).toBeTruthy();
            }
        });

        it("says nothing while scores are being entered", async () => {
            await renderAt("/parent/students/3", released("entering"));
            await screen.findByText("QA203 Web Development");
            expect(screen.queryByText("Under review")).toBeNull();
            expect(screen.queryByText("Finalized")).toBeNull();
        });
    });

    describe("each term's own status (F27, T-JM-210)", () => {
        // The class's status is the summary of its terms', as the API keeps it.
        const terms = (gradeStatus, [prelim, midterm, finals], extra = {}) => ({
            "GET /parent/students/:id/enrolments": () => ({
                data: [
                    {
                        ...SUBJECT,
                        class: {
                            ...SUBJECT.class,
                            gradeStatus,
                            termGrades: {
                                prelim: { gradeStatus: prelim },
                                midterm: { gradeStatus: midterm },
                                finals: { gradeStatus: finals },
                            },
                            ...extra,
                        },
                    },
                ],
            }),
        });
        const tile = async (label) => within((await screen.findByText(label)).parentElement);
        const BADGES = /^(Under review|Finalized)$/;

        it("says on a term's grade whether that term is final", async () => {
            await renderAt(
                "/parent/students/3?subject=7",
                terms("entering", ["finalized", "under_review", "entering"]),
            );

            expect((await tile("Prelim grade")).getByText("Finalized")).toBeTruthy();
            expect((await tile("Grade so far")).queryByText(BADGES)).toBeNull();

            fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
            expect((await tile("Midterm grade")).getByText("Under review")).toBeTruthy();
            expect(screen.queryByText("Finalized")).toBeNull();

            fireEvent.click(screen.getByRole("button", { name: "Finals" }));
            await screen.findByText("Finals grade");
            expect(screen.queryByText(BADGES)).toBeNull();
            expect(screen.getByText("Grade so far")).toBeTruthy();
        });

        it("calls the course's grade final once every term is released", async () => {
            await renderAt(
                "/parent/students/3?subject=7",
                terms("under_review", ["finalized", "under_review", "under_review"]),
            );

            expect((await tile("Final grade")).getByText("Under review")).toBeTruthy();
            expect((await tile("Prelim grade")).getByText("Finalized")).toBeTruthy();
            expect(screen.queryByText("Grade so far")).toBeNull();
        });

        it("names no term's status in a class with one period", async () => {
            await renderAt(
                "/parent/students/3?subject=7",
                terms("finalized", ["finalized", "entering", "entering"], {
                    gradingPeriods: "whole-course",
                }),
            );

            expect((await tile("Final grade")).getByText("Finalized")).toBeTruthy();
            expect((await tile("Whole course grade")).queryByText(BADGES)).toBeNull();
        });

        // The API leaves these out for a parent; the screen must not show them either.
        it.each(["/parent/students/3", "/parent/students/3?subject=7"])(
            "shows no reason, review date or question on %s",
            async (path) => {
                const reason = "The exam's bonus item was left out.";
                const reopened = { at: "2026-11-10T02:00:00.000000Z", reason };
                const leaked = { reopened, reviewUntil: "2026-11-18", releasedAt: reopened.at };
                const routes = terms(
                    "under_review",
                    ["under_review", "under_review", "finalized"],
                    {
                        ...leaked,
                        termGrades: {
                            prelim: { gradeStatus: "under_review", ...leaked },
                            midterm: { gradeStatus: "under_review" },
                            finals: { gradeStatus: "finalized", finalizedAt: reopened.at },
                        },
                    },
                );
                await renderAt(path, routes);
                await screen.findByText("Final grade");

                expect(document.body.textContent).not.toMatch(
                    /bonus item|reopened|Check before|question|Nov(ember)? (10|18)/i,
                );
            },
        );
    });

    describe("the grade so far (T-JM-194)", () => {
        const NOTE = "From the scores posted so far. It can still change.";
        const subjects = (...data) => ({
            "GET /parent/students/:id/enrolments": () => ({ data }),
        });
        const withStatus = (gradeStatus) => ({
            ...SUBJECT,
            class: { ...SUBJECT.class, gradeStatus },
        });

        it("names the overall grade so, and says it can change, until the release", async () => {
            await renderAt("/parent/students/3?subject=7");
            const tile = (await screen.findByText("Grade so far")).parentElement;
            expect(within(tile).getByText("82%")).toBeTruthy();
            expect(within(tile).getByText(NOTE)).toBeTruthy();
            expect(screen.queryByText("Final grade")).toBeNull();
        });

        it.each(["under_review", "finalized"])("is the final grade once %s", async (status) => {
            await renderAt("/parent/students/3?subject=7", subjects(withStatus(status)));
            expect(await screen.findByText("Final grade")).toBeTruthy();
            expect(screen.queryByText("Grade so far")).toBeNull();
            expect(screen.queryByText(NOTE)).toBeNull();
        });

        it("never shows a grade of 0 for a subject with no score", async () => {
            const empty = { ...SUBJECT, grades: { prelim: {}, midterm: {}, finals: {} } };
            await renderAt("/parent/students/3?subject=7", subjects(empty));
            const tile = (await screen.findByText("Grade so far")).parentElement;
            expect(within(tile).getByText("—")).toBeTruthy();
            expect(within(tile).getByText("No grades yet")).toBeTruthy();
        });

        it("names each grade in the list, but not one that can't be worked out", async () => {
            const finalized = { ...withStatus("finalized"), id: 8 };
            finalized.class = { ...finalized.class, subjectCode: "QA204" };
            const bad = {
                ...SUBJECT,
                id: 9,
                class: { ...SUBJECT.class, subjectCode: "QA205" },
                rule: { ...SUBJECT.rule, criteria: { a: { id: "exam", name: "Exam" } } },
            };
            await renderAt("/parent/students/3", subjects(SUBJECT, finalized, bad));
            const row = async (code) =>
                within((await screen.findByText(`${code} Web Development`)).closest("li"));
            expect((await row("QA203")).getByText("Grade so far")).toBeTruthy();
            expect((await row("QA204")).getByText("Final grade")).toBeTruthy();
            expect((await row("QA205")).getByText("Grading rule can't be read")).toBeTruthy();
            expect((await row("QA205")).queryByText("Grade so far")).toBeNull();
        });

        it("says when a task with no score counts as zero", async () => {
            const zero = {
                ...SUBJECT,
                rule: { ...SUBJECT.rule, settings: { emptyTasks: "zero" } },
            };
            await renderAt("/parent/students/3?subject=7&term=midterm", subjects(zero));
            expect(
                await screen.findByText("No score yet. It counts as 0 until there is one."),
            ).toBeTruthy();
            expect(screen.queryByText("No score yet")).toBeNull();
        });
    });
});
