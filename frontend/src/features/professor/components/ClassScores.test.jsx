// @vitest-environment jsdom
// A class's Scores tab (spec/roles/professor.md §5, §11, T-JM-67): a section per
// criterion, adding a task, the delete question with its score count, and the
// class summary.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassScores } from "./ClassScores";

setupBrowserTests();

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const LAB = {
    id: 1,
    term: "prelim",
    criterionKey: "labs",
    sequenceNumber: 1,
    title: "Lab 1",
    maxScore: 50,
    updatedAt: "t",
};
const CLASS = { id: 4, subjectCode: "QA203", programSection: "BSIT-2A", rule: RULE, tasks: [LAB] };
const ROSTER = [
    {
        id: 10,
        name: "Ana",
        grades: {
            prelim: { labs: [{ id: 1, maxScore: 50, officialScore: 42, scoreUpdatedAt: "s" }] },
            midterm: {},
            finals: {},
        },
    },
];

function renderTab(routes = {}) {
    const server = fakeApi({
        "GET /classes/:id/students": () => ({ data: ROSTER }),
        "GET /classes/:id/score-changes": () => ({ data: [] }),
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={["/professor/classes/4?tab=scores"]}>
            <ClassScores schoolClass={CLASS} />
        </MemoryRouter>,
    );
    return server;
}

describe("ClassScores", () => {
    it("has a section per criterion, the grid where there are tasks, and the summary", async () => {
        renderTab();

        expect(await screen.findByRole("heading", { name: "Labs" })).toBeTruthy();
        expect(screen.getByLabelText("Lab 1 for Ana").value).toBe("42");
        expect(
            screen.getByText("No Exam tasks for Prelim yet. Add one to enter its scores."),
        ).toBeTruthy();
        expect(screen.getAllByText("1 passed, 0 failed, pass rate 100%")).toHaveLength(2);
    });

    it("adds a task to the criterion and term shown", async () => {
        const server = renderTab({
            "POST /classes/:id/tasks": ({ body }) => ({
                status: 201,
                data: { data: { id: 2, ...body } },
            }),
        });
        const exam = (await screen.findByRole("heading", { name: "Exam" })).closest(
            "[data-slot=card]",
        );
        fireEvent.click(within(exam).getByRole("button", { name: "Add task" }));
        fireEvent.change(within(exam).getByLabelText("Task name"), {
            target: { value: "Prelim Exam" },
        });
        fireEvent.change(within(exam).getByLabelText("Maximum score"), {
            target: { value: "100" },
        });
        await act(async () => {
            fireEvent.click(within(exam).getAllByRole("button", { name: "Add task" }).at(-1));
        });

        expect(server.callsTo("POST", "/classes/4/tasks")[0].body).toEqual({
            title: "Prelim Exam",
            description: null,
            maxScore: 100,
            term: "prelim",
            criterionKey: "exam",
        });
    });

    it("asks before deleting a task, with how many official scores go with it", async () => {
        renderTab();
        fireEvent.click(await screen.findByRole("button", { name: "Delete Lab 1" }));

        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByText("Its 1 official scores in QA203 BSIT-2A will be deleted too."),
        ).toBeTruthy();
    });
});
