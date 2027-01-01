// @vitest-environment jsdom
// The grade review on Subject Detail (F27, T-JM-122): where the difference
// comes from, the tasks to check, and what changed since the release.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    inOnePeriod,
    makeApiEnrolments,
    makeTermsEnrolment,
    withGradeStatus,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { makeTask } from "@/test/fixtures.js";
import { GradeReviewPanel } from "./GradeReviewPanel";

setupBrowserTests();

const RELEASED = "2026-11-09T02:00:00.000000Z";

// The seed subject with these prelim AT tasks only.
function subject(tasks, status = "under_review", settings = null) {
    const enrolment = inOnePeriod(makeApiEnrolments()[0]);
    enrolment.grades = { prelim: { AT: tasks } };
    enrolment.rule.settings = settings;
    return withGradeStatus(enrolment, status, { releasedAt: RELEASED });
}

const TASKS = () => [
    makeTask(1, 50, 40, 45, { title: "Quiz 1" }),
    makeTask(2, 20, null, 18, { title: "Quiz 2" }),
    makeTask(3, 10, null, 7, { title: "Practice", isCustomTask: true }),
];

function Address() {
    return <output data-testid="address">{useLocation().search}</output>;
}

function renderPanel(enrolment, changes = [], termKey = "prelim", termLabel = null) {
    fakeApi({ "GET /enrolments/:id/score-changes": () => ({ data: changes }) });
    render(
        <MemoryRouter>
            <GradeReviewPanel enrolment={enrolment} termKey={termKey} termLabel={termLabel} />
            <Address />
        </MemoryRouter>,
    );
}

const panel = () => screen.getByRole("region", { name: "Your grade review" });

describe("GradeReviewPanel", () => {
    it("explains the difference in parts that add up", () => {
        renderPanel(subject(TASKS()));
        const rows = within(within(panel()).getByRole("table"))
            .getAllByRole("row")
            .map((row) => row.textContent);
        // (90 + 90 + 70) / 3; Quiz 1's official 80; without Quiz 2; then
        // without Practice.
        expect(rows).toEqual([
            "With your own scores83.33%",
            "Official score differs from yours−3.33",
            "No official score−5",
            "Your own tasks+5",
            "Official final grade80%",
        ]);
    });

    it("lists the tasks to check, the largest effect first, and leads to each", () => {
        renderPanel(subject(TASKS()));
        const list = within(panel()).getByRole("list", {
            name: "Check these before your grade is final",
        });
        const items = within(list).getAllByRole("listitem");
        expect(items).toHaveLength(2);
        expect(items[0].textContent).toContain("Quiz 1");
        expect(items[0].textContent).toContain("You entered 45 / 50 · Official score 40 / 50");
        expect(items[0].textContent).toContain("With your score, your final grade would be 90%.");
        expect(items[1].textContent).toContain("You entered 18 / 20 · No official score");

        fireEvent.click(within(items[1]).getByRole("link", { name: "See Quiz 2" }));
        expect(screen.getByTestId("address").textContent).toBe("?term=prelim&task=2");
    });

    it("says there is nothing to check when the scores match", () => {
        renderPanel(subject([makeTask(1, 50, 40, 40, { title: "Quiz 1" })]));
        expect(
            within(panel()).getByText(
                "Your official grade matches your own scores. Nothing to check.",
            ),
        ).toBeTruthy();
        expect(within(panel()).queryByRole("table")).toBeNull();
        expect(within(panel()).queryByRole("list")).toBeNull();
    });

    it("explains a difference that only the student's own tasks make", () => {
        renderPanel(
            subject([
                makeTask(1, 50, 40, 40, { title: "Quiz 1" }),
                makeTask(3, 10, null, 10, { title: "Practice", isCustomTask: true }),
            ]),
        );
        expect(within(panel()).getByText("Your own tasks")).toBeTruthy();
        expect(
            within(panel()).getByText("Every official score matches yours. Nothing to check."),
        ).toBeTruthy();
    });

    it("still lists a different score that rounding hides from the grade", () => {
        renderPanel(
            subject([makeTask(1, 1000, 800, 801, { title: "Quiz 1" })], "under_review", {
                rounding: "whole",
            }),
        );
        expect(within(panel()).queryByRole("table")).toBeNull();
        const [item] = within(panel()).getAllByRole("listitem");
        expect(item.textContent).toContain("Quiz 1");
        expect(item.textContent).not.toContain("your final grade would be");
    });

    it("says when there is no official grade yet, or nothing of the student's to compare", () => {
        renderPanel(subject([makeTask(1, 50, null, 40, { title: "Quiz 1" })]));
        expect(within(panel()).getByText("No official grade yet.")).toBeTruthy();
    });

    it("says when the student entered nothing to compare with", () => {
        renderPanel(subject([makeTask(1, 50)], "under_review", { emptyTasks: "zero" }));
        expect(
            within(panel()).getByText("You entered no scores of your own to compare."),
        ).toBeTruthy();
    });

    it("lists only the official scores changed since the release", async () => {
        const change = (id, changedAt, taskTitle) => ({
            id,
            taskId: 1,
            taskTitle,
            oldScore: 40,
            newScore: 45,
            changedBy: "Prof. Santos",
            reason: null,
            changedAt,
        });
        renderPanel(subject(TASKS()), [
            change(2, "2026-11-10T02:00:00.000000Z", "Quiz 1"),
            change(1, "2026-11-08T02:00:00.000000Z", "Quiz 0"),
        ]);
        const list = await screen.findByRole("list", { name: "Changed since release (1)" });
        expect(within(list).getAllByRole("listitem")).toHaveLength(1);
        expect(list.textContent).toContain("Quiz 1");
        expect(list.textContent).toContain("Changed from 40 to 45");
    });

    it("is folded once the grades are final", () => {
        renderPanel(subject(TASKS(), "finalized"));
        const button = screen.getByRole("button", { name: "Your grade review" });
        expect(button.getAttribute("aria-expanded")).toBe("false");
        expect(screen.queryByRole("table")).toBeNull();

        fireEvent.click(button);
        expect(screen.getByRole("table")).toBeTruthy();
        // Nothing can still change before it's final.
        expect(screen.queryByText("Check these before your grade is final")).toBeNull();
        expect(
            screen.getByRole("list", { name: "Where the official scores differ from yours" }),
        ).toBeTruthy();
    });

    it("shows nothing while scores are being entered", () => {
        renderPanel(subject(TASKS(), "entering"));
        expect(screen.queryByText("Your grade review")).toBeNull();
    });
});

describe("GradeReviewPanel on one term of several (T-JM-210)", () => {
    // Midterm with the student's own 100 beside Lab 2's official 90.
    const midterm = {
        Labs: [makeTask("m1", 100, 90, 100, { title: "Lab 2" })],
        Exam: [makeTask("m2", 100, 94, null, { title: "Midterm Exam" })],
    };

    it("compares the term's grade, and names it", () => {
        renderPanel(
            makeTermsEnrolment({ midterm: "under_review" }, { midterm }),
            [],
            "midterm",
            "Midterm",
        );

        const rows = within(within(panel()).getByRole("table")).getAllByRole("row");
        expect(rows.at(-1).textContent).toBe("Official Midterm grade91.6%");
        const [item] = within(panel()).getAllByRole("listitem");
        expect(item.textContent).toContain("With your score, your Midterm grade would be 97.6%.");
        expect(item.textContent).not.toContain("Lab 2 · Midterm");
    });

    it("shows nothing for a term still being entered", () => {
        renderPanel(makeTermsEnrolment({ prelim: "finalized" }), [], "finals", "Finals");
        expect(screen.queryByRole("region", { name: "Your grade review" })).toBeNull();
    });
});
