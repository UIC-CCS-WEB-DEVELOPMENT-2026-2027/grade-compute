// @vitest-environment jsdom
// My Subjects in Simple view (F29): the cards with Remove under More, older
// subjects, and adding a subject with or without a class code.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RequireStudent } from "@/app/RequireStudent";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { TEST_PROFILE, fakeApi } from "@/test/api";
import { makeApiEnrolments, makeApiRules, studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { SimpleSubjects } from "./SimpleSubjects";

setupBrowserTests();
beforeEach(() => setDisplayPreferences({ view: "simple" }));
afterEach(() => clearDisplayPreferences());

const PAST = { semester: "second", academicYear: "2025-2026" };
const [SEED] = makeApiEnrolments();
const OPEN = { ...SEED, id: 1, class: { ...SEED.class, subjectName: "Math", subjectCode: "MATH" } };
const CLOSED = {
    ...SEED,
    id: 2,
    canEdit: false,
    class: { ...SEED.class, subjectName: "Art", subjectCode: "ART" },
};
const OLD = {
    ...CLOSED,
    id: 50,
    class: { ...CLOSED.class, ...PAST, subjectName: "History", subjectCode: "HIST" },
};

function ShowAddress() {
    const { pathname, search } = useLocation();
    return <p data-testid="address">{pathname + search}</p>;
}
const address = () => screen.getByTestId("address").textContent;

function renderPage(url = "/student/subject", routes = {}) {
    const server = fakeApi({
        ...studentRoutes(),
        "GET /enrolments": ({ query }) => ({
            data: query.academicYear === PAST.academicYear ? [OLD] : [OPEN, CLOSED],
        }),
        "GET /enrolments/semesters": () => ({
            data: [
                { semester: "first", academicYear: "2026-2027", isCurrent: true },
                { ...PAST, isCurrent: false },
            ],
        }),
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/subject"
                    element={
                        <RequireStudent>
                            <SimpleSubjects />
                            <ShowAddress />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

const card = async (name) => (await screen.findByRole("heading", { level: 2, name })).closest("li");

describe("the cards", () => {
    it("leaves a teacher's class from More, after asking (T-JM-161)", async () => {
        const server = renderPage("/student/subject", {
            "DELETE /enrolments/:id": () => ({ status: 204 }),
        });
        fireEvent.click(within(await card("Math")).getByRole("button", { name: "More for Math" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Leave" }));

        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Leave MATH?")).toBeTruthy();
        expect(dialog.textContent).toContain("Your teacher keeps your official scores");
        fireEvent.click(within(dialog).getByRole("button", { name: "Leave class" }));
        await waitFor(() => expect(server.callsTo("DELETE", "/enrolments/1")).toHaveLength(1));
    });

    it("removes a subject from More, after asking", async () => {
        const server = renderPage("/student/subject", {
            "GET /enrolments": () => ({
                data: [{ ...OPEN, class: { ...OPEN.class, isProfessorsClass: false } }],
            }),
            "DELETE /enrolments/:id": () => ({ status: 204 }),
        });
        const math = await card("Math");
        expect(within(math).getByRole("link", { name: "Open Math" })).toBeTruthy();
        fireEvent.click(within(math).getByRole("button", { name: "More for Math" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Remove" }));

        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Remove this subject?")).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Yes, remove it" }));
        await waitFor(() => expect(server.callsTo("DELETE", "/enrolments/1")).toHaveLength(1));
    });

    it("has no Remove on a closed subject", async () => {
        renderPage();
        const art = await card("Art");
        expect(within(art).queryByRole("button")).toBeNull();
    });

    it("opens older subjects, read-only, and comes back", async () => {
        renderPage();
        await card("Math");
        fireEvent.click(await screen.findByRole("button", { name: "See older subjects" }));
        fireEvent.click(screen.getByRole("link", { name: "Second Semester 2025–2026" }));

        const history = await card("History");
        expect(within(history).queryByRole("button")).toBeNull();
        expect(address()).toBe("/student/subject?semester=second-2025-2026");
        expect(screen.getByText("Second Semester 2025–2026")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Add a subject" })).toBeNull();

        fireEvent.click(screen.getByRole("link", { name: "Back to this semester" }));
        await card("Math");
    });

    it("says when there are no subjects, with no older ones to see", async () => {
        renderPage("/student/subject", {
            "GET /enrolments": () => ({ data: [] }),
            "GET /enrolments/semesters": () => ({
                data: [{ semester: "first", academicYear: "2026-2027", isCurrent: true }],
            }),
        });
        expect(await screen.findByText("No subjects yet")).toBeTruthy();
        expect(screen.getAllByRole("link", { name: "Add a subject" })).toHaveLength(1);
        expect(screen.queryByRole("button", { name: "See older subjects" })).toBeNull();
    });

    it("says when the subjects couldn't be loaded", async () => {
        renderPage("/student/subject", { "GET /enrolments": () => ({ status: 500, data: {} }) });
        expect(await screen.findByText("Your subjects couldn't be loaded")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });
});

const PREVIEW = {
    classId: 7,
    subjectCode: "SCI",
    subjectName: "Science",
    professorName: "Ana Lim",
    programSection: "7-Rizal",
    semester: "first",
    academicYear: "2026-2027",
    ruleName: "DepEd",
    tasks: [],
    ownSubjects: [],
};

async function findClass(code = "k7m2qx9p") {
    fireEvent.change(await screen.findByLabelText("Class code"), { target: { value: code } });
    fireEvent.click(screen.getByRole("button", { name: "Find my class" }));
}

describe("Add a subject with a class code", () => {
    it("asks for the code, shows the class, and joins it", async () => {
        const server = renderPage("/student/subject", {
            "GET /classes/join/:code": () => ({ data: PREVIEW }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: OPEN } }),
        });
        fireEvent.click(await screen.findByRole("link", { name: "Add a subject" }));
        expect(
            await screen.findByRole("heading", { name: "What is your class code?" }),
        ).toBeTruthy();
        // One thing at a time: the cards wait.
        expect(screen.queryByRole("heading", { name: "Math" })).toBeNull();

        await findClass();
        expect(await screen.findByRole("heading", { name: "Science" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Join" }));
        await card("Math");
        expect(address()).toBe("/student/subject");
        expect(server.callsTo("POST", "/enrolments/join")).toHaveLength(1);
    });

    it("opens the semester of a class joined late, also the student's first in it", async () => {
        let hasJoined = false;
        let finishSemesters;
        const current = { semester: "first", academicYear: "2026-2027", isCurrent: true };
        renderPage("/student/subject?add=subject", {
            "GET /classes/join/:code": () => ({ data: PREVIEW }),
            "POST /enrolments/join": () => {
                hasJoined = true;
                return { status: 201, data: { data: OLD } };
            },
            "GET /enrolments/semesters": () =>
                hasJoined
                    ? new Promise((resolve) => (finishSemesters = resolve))
                    : { data: [current] },
        });
        await findClass();
        fireEvent.click(await screen.findByRole("button", { name: "Join" }));

        // At once, not only when the semesters are read again.
        expect(await screen.findByRole("heading", { level: 2, name: "History" })).toBeTruthy();
        expect(address()).toBe("/student/subject?semester=second-2025-2026");
        await act(async () => finishSemesters({ data: [current, { ...PAST, isCurrent: false }] }));
        expect(await screen.findByRole("heading", { level: 2, name: "History" })).toBeTruthy();
    });

    it("says teacher, never professor", async () => {
        renderPage("/student/subject?add=subject", {
            "GET /classes/join/:code": () => ({ status: 404, data: {} }),
        });
        await findClass();
        expect(
            await screen.findByText("This code isn't valid. Ask your teacher for a new one."),
        ).toBeTruthy();
        expect(document.querySelector("main").textContent).not.toMatch(/professor/i);
    });

    it("previews the link when the student already has the subject", async () => {
        const own = {
            enrolmentId: 1,
            subjectCode: "SCI",
            subjectName: "Science",
            reason: "code",
            ruleFrom: "My rule",
            draftScoresDropped: false,
            tasks: [
                {
                    id: 1,
                    term: "prelim",
                    title: "Lab",
                    score: 5,
                    maxScore: 10,
                    matchId: null,
                    countsIfKept: false,
                },
            ],
        };
        renderPage("/student/subject?add=subject", {
            "GET /classes/join/:code": () => ({ data: { ...PREVIEW, ownSubjects: [own] } }),
        });
        await findClass();
        const link = await screen.findByRole("region", { name: "Link SCI to Ana Lim's class" });
        expect(
            within(link).getByText("Lab won't count: your teacher's class has no part for it."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Link and join" })).toBeTruthy();
    });

    it("goes back to the cards on Cancel", async () => {
        renderPage("/student/subject?add=subject");
        fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
        await card("Math");
        expect(address()).toBe("/student/subject");
    });
});

describe("Add a subject without a code", () => {
    const [own, other] = makeApiRules();
    const TEMPLATES = [
        { ...own, id: 71, ruleName: "College template", isTemplate: true },
        { ...own, id: 72, ruleName: "DepEd template", isTemplate: true },
    ];
    const rules = [own, other ?? own, ...TEMPLATES].filter(Boolean);
    const withRules = { "GET /rules": () => ({ data: rules }) };

    async function openForm() {
        fireEvent.click(await screen.findByRole("button", { name: "I don't have a code" }));
        return screen.findByLabelText("How is it graded?");
    }
    const type = (label, value) =>
        fireEvent.change(screen.getByLabelText(label), { target: { value } });

    it("lists only templates, chooses none, and asks for one", async () => {
        const server = renderPage("/student/subject?add=subject", withRules);
        const select = await openForm();
        await waitFor(() => expect(within(select).getAllByRole("option")).toHaveLength(3));
        expect(
            within(select)
                .getAllByRole("option")
                .map((option) => option.textContent),
        ).toEqual(["Choose one", "College template", "DepEd template"]);
        expect(select.value).toBe("");
        expect(screen.getByText("Not sure? Ask your teacher for a class code.")).toBeTruthy();
        await waitFor(() =>
            expect(screen.getByLabelText("Section").value).toBe(TEST_PROFILE.programSection),
        );

        type("Subject name", "Science");
        type("Subject code", "sci");
        fireEvent.click(screen.getByRole("button", { name: "Add my subject" }));
        expect(screen.getByText("Please choose a grading rule.")).toBeTruthy();
        expect(screen.getByText("Please enter your teacher.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Teacher"));
        expect(server.callsTo("POST", "/enrolments")).toHaveLength(0);
    });

    it("adds the subject with the rule the student chose", async () => {
        const server = renderPage("/student/subject?add=subject", {
            ...withRules,
            "POST /enrolments": () => ({ status: 201, data: { data: OPEN } }),
        });
        const select = await openForm();
        await waitFor(() => expect(within(select).getAllByRole("option")).toHaveLength(3));
        type("Subject name", "Science");
        type("Subject code", "sci");
        type("Teacher", "Ana Lim");
        type("Section", "7-Rizal");
        fireEvent.change(select, { target: { value: "72" } });
        fireEvent.click(screen.getByRole("button", { name: "Add my subject" }));
        await card("Math");
        expect(server.callsTo("POST", "/enrolments")[0].body).toEqual({
            subjectCode: "SCI",
            subjectName: "Science",
            professorName: "Ana Lim",
            programSection: "7-Rizal",
            computationRuleId: 72,
        });
    });

    it("starts on the template the student used last, not on a rule of their own", async () => {
        renderPage("/student/subject?add=subject", {
            ...withRules,
            "GET /enrolments": () => ({
                data: [
                    { ...OPEN, id: 5, rule: TEMPLATES[1] },
                    { ...OPEN, id: 9, rule: own },
                ],
            }),
        });
        const select = await openForm();
        await waitFor(() => expect(select.value).toBe("72"));
    });

    it("goes back to the class code", async () => {
        renderPage("/student/subject?add=subject", withRules);
        await openForm();
        fireEvent.click(screen.getByRole("button", { name: "I have a class code" }));
        expect(
            await screen.findByRole("heading", { name: "What is your class code?" }),
        ).toBeTruthy();
    });
});
