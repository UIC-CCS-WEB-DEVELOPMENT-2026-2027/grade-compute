// @vitest-environment jsdom
// A class's grading settings and course outcomes (spec/roles/professor.md §8,
// §9, T-JM-68): saved at once with no official scores, asked first with some;
// outcomes checked in the browser with the API's words.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassGradingSettings } from "./ClassGradingSettings";

setupBrowserTests();

const RULE = {
    criteria: [
        { id: "co1", name: "CO1", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { co1: 0.6, exam: 0.4 },
};
const CLASS = {
    id: 4,
    rule: RULE,
    gradingPeriods: "prelim-midterm-finals",
    schoolLevel: null,
    courseOutcomes: [],
    officialScoreCount: 0,
    updatedAt: "t1",
};

function renderCard(schoolClass = CLASS) {
    const onSaved = vi.fn();
    const server = fakeApi({
        "PATCH /classes/:id": ({ body }) => ({ data: { ...schoolClass, ...body } }),
    });
    render(<ClassGradingSettings schoolClass={schoolClass} onSaved={onSaved} />);
    return { server, onSaved };
}

async function press(name, scope = screen) {
    await act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
}

describe("ClassGradingSettings", () => {
    it("saves the grading periods and school level at once while there are no official scores", async () => {
        const { server, onSaved } = renderCard();
        fireEvent.change(screen.getByLabelText("Grading periods"), {
            target: { value: "three-terms" },
        });
        fireEvent.change(screen.getByLabelText("School level"), { target: { value: "college" } });
        expect(
            screen.getByText("Suggested: the College template rules on Grade Rules."),
        ).toBeTruthy();
        await press("Save grading");

        expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
            gradingPeriods: "three-terms",
            schoolLevel: "college",
            updatedAt: "t1",
        });
        expect(onSaved).toHaveBeenCalled();
    });

    it("asks first once the class has official scores", async () => {
        const { server } = renderCard({ ...CLASS, officialScoreCount: 3 });
        await press("Save grading");

        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText(/It already has 3 official scores/)).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        await press("Change it", within(dialog));
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(1);
    });

    it("says what a change hides, and what is hidden already (T-JM-164)", async () => {
        const scoredTasks = { prelim: 1, midterm: 2, finals: 0 };
        const { server } = renderCard({ ...CLASS, officialScoreCount: 3, scoredTasks });
        expect(screen.queryByText(/hidden and don't count/)).toBeNull();
        fireEvent.change(screen.getByLabelText("Grading periods"), {
            target: { value: "whole-course" },
        });
        await press("Save grading");

        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByText(/^2 tasks with scores are in Midterm, which this class/),
        ).toBeTruthy();
        await press("Keep it as it is", within(dialog));
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        cleanup();

        renderCard({ ...CLASS, gradingPeriods: "whole-course", scoredTasks });
        expect(screen.getByText("2 tasks with scores are hidden and don't count.")).toBeTruthy();
    });

    it("adds outcomes on the rule's criteria and checks them first", async () => {
        const { server } = renderCard();
        await press("Add an outcome");
        await press("Add an outcome");
        expect(screen.getAllByLabelText("Name").map((input) => input.value)).toEqual([
            "CO1",
            "CO2",
        ]);
        fireEvent.change(screen.getAllByLabelText("Name")[1], { target: { value: "co1" } });
        fireEvent.change(screen.getAllByLabelText("Passing mark")[0], { target: { value: "101" } });
        await press("Save outcomes");

        expect(screen.getByText("Give each outcome its own name.")).toBeTruthy();
        expect(screen.getByText("Enter a passing mark from 0 to 100.")).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);

        fireEvent.change(screen.getAllByLabelText("Name")[1], { target: { value: "CO2" } });
        fireEvent.change(screen.getAllByLabelText("Passing mark")[0], { target: { value: "85" } });
        await press("Save outcomes");
        expect(server.callsTo("PATCH", "/classes/4")[0].body.courseOutcomes).toEqual([
            { criterionKey: "co1", label: "CO1", passingMark: 85, target: 70 },
            { criterionKey: "exam", label: "CO2", passingMark: 75, target: 70 },
        ]);
    });
});
