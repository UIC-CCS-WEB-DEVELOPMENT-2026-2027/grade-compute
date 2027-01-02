// @vitest-environment jsdom
// Home in Simple view (F29): the menu, one next step, and a card per subject.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RequireStudent } from "@/app/RequireStudent";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { fakeApi } from "@/test/api";
import {
    UNREADABLE_CRITERIA,
    makeApiEnrolments,
    studentRoutes,
    withCriteria,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { SimpleHome } from "./SimpleHome";

setupBrowserTests();
beforeEach(() => setDisplayPreferences({ view: "simple" }));
afterEach(() => clearDisplayPreferences());

function renderHome(routes = studentRoutes()) {
    const server = fakeApi(routes);
    render(
        <MemoryRouter initialEntries={["/student/dashboard"]}>
            <RequireStudent>
                <SimpleHome />
            </RequireStudent>
        </MemoryRouter>,
    );
    return server;
}

// The seed subject with one task in one criterion, prelim only.
function subject(id, name, task, extra = {}) {
    const [seed] = makeApiEnrolments();
    const criterion = Object.keys(seed.rule.effectiveMultipliers)[0];
    return {
        ...seed,
        ...extra,
        id,
        class: { ...seed.class, subjectCode: `S${id}`, subjectName: name, ...extra.class },
        grades: {
            prelim: task ? { [criterion]: [{ id: id * 10, title: "Quiz 1", ...task }] } : {},
            midterm: {},
            finals: {},
        },
    };
}

const card = (name) => screen.getByRole("heading", { level: 3, name }).closest("li");

describe("SimpleHome", () => {
    it("has only Simple view's menu", async () => {
        renderHome();
        await screen.findByRole("heading", { level: 1, name: "Hi, Ysa!" });
        const menu = document.querySelector("[data-slot=sidebar-inner]");
        const links = within(menu).getAllByRole("link");
        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Home", "/student/dashboard"],
            ["My Subjects", "/student/subject"],
            ["My Goal", "/student/goal"],
            ["Settings", "/settings"],
            ["Help", "/help"],
            ["Log out", "/"],
        ]);
    });

    it("keeps the other subjects when one's rule can't be read (T-JM-162)", async () => {
        const bad = withCriteria(
            subject(1, "Math", { maxScore: 100, officialScore: 90 }),
            UNREADABLE_CRITERIA["named criteria"],
        );
        renderHome(studentRoutes({ enrolments: [bad, subject(2, "Science", null)] }));
        await screen.findByRole("heading", { level: 3, name: "Math" });

        expect(within(card("Math")).getByText("Grading rule can't be read")).toBeTruthy();
        expect(within(card("Science")).queryByText("Grading rule can't be read")).toBeNull();
        // The next step is one the student can take.
        expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toContain(
            "/student/subject/2",
        );
    });

    it("shows a card for each subject with the grade, whose it is, and its status", async () => {
        renderHome(
            studentRoutes({
                enrolments: [
                    subject(1, "Math", { maxScore: 100, officialScore: 90 }),
                    subject(2, "Science", { maxScore: 100, studentReportedScore: 60 }),
                    subject(3, "Art", null),
                ],
            }),
        );
        await screen.findByRole("heading", { level: 3, name: "Math" });

        expect(card("Math").textContent).toContain("Teacher's grade: 90%");
        expect(within(card("Math")).getByText("Doing well")).toBeTruthy();
        expect(
            within(card("Math")).getByRole("link", { name: "Open Math" }).getAttribute("href"),
        ).toBe("/student/subject/1");

        expect(card("Science").textContent).toContain("Grade with my scores: 60%");
        expect(within(card("Science")).getByText("Needs help")).toBeTruthy();

        expect(within(card("Art")).getByText("No scores yet")).toBeTruthy();
        expect(card("Art").textContent).not.toContain("grade:");
        // Removing is only in My Subjects.
        expect(screen.queryByRole("button", { name: /More/ })).toBeNull();
    });

    it.each([
        [
            "no subjects",
            [],
            "Add your first subject.",
            "Add a subject",
            "/student/subject?add=subject",
        ],
        [
            "a grade under review",
            [
                subject(
                    4,
                    "Ethics",
                    { maxScore: 10, officialScore: 9 },
                    { class: { gradeStatus: "under_review", gradingPeriods: "whole-course" } },
                ),
            ],
            "Check your grade in Ethics.",
            "Open Ethics",
            "/student/subject/4",
        ],
        [
            "a term under review",
            [
                subject(
                    4,
                    "Ethics",
                    { maxScore: 10, officialScore: 9 },
                    {
                        class: {
                            gradeStatus: "entering",
                            termGrades: { midterm: { gradeStatus: "under_review" } },
                        },
                    },
                ),
            ],
            "Check your Midterm grade in Ethics.",
            "Open Ethics",
            "/student/subject/4?term=midterm",
        ],
        [
            "a grade below passing",
            [subject(4, "Ethics", { maxScore: 10, officialScore: 5 })],
            "Ethics needs a little help.",
            "Open Ethics",
            "/student/subject/4",
        ],
        [
            "no score yet",
            [subject(4, "Ethics", null)],
            "Add your first score.",
            "Open Ethics",
            "/student/subject/4",
        ],
        [
            "every subject closed",
            [subject(4, "Ethics", { maxScore: 10, officialScore: 9 }, { canEdit: false })],
            "You're all done for this semester!",
            "See my subjects",
            "/student/subject",
        ],
        [
            "all going well",
            [subject(4, "Ethics", { maxScore: 10, officialScore: 9 })],
            "You're doing well! See what you need for your goal.",
            "Plan my goal",
            "/student/goal",
        ],
    ])("gives one next step: %s", async (_, enrolments, title, button, href) => {
        renderHome(studentRoutes({ enrolments }));
        const step = (await screen.findByText(title)).closest("section");
        expect(within(step).getByText("Your next step")).toBeTruthy();
        const links = within(step).getAllByRole("link");
        expect(links).toHaveLength(1);
        expect(links[0].textContent).toBe(button);
        expect(links[0].getAttribute("href")).toBe(href);
    });

    it("says it is loading, then says when the subjects couldn't be loaded", async () => {
        let answer;
        const server = renderHome({
            ...studentRoutes(),
            "GET /enrolments": () => new Promise((resolve) => (answer = resolve)),
        });
        expect(await screen.findByText("Loading your subjects…")).toBeTruthy();
        await waitFor(() => expect(answer).toBeTypeOf("function"));
        answer({ status: 500, data: {} });
        expect(await screen.findByText("Your subjects couldn't be loaded")).toBeTruthy();
        const before = server.callsTo("GET", "/enrolments").length;
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await waitFor(() =>
            expect(server.callsTo("GET", "/enrolments").length).toBeGreaterThan(before),
        );
    });
});
