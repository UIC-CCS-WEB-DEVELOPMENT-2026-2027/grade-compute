// @vitest-environment jsdom
// The student's own tasks in a term the class doesn't show (T-JM-147), asked
// about on Subject Detail: nothing is chosen, and every answer is saved at once.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { getClassTerms } from "@/lib/terms";
import { fakeApi } from "@/test/api";
import { makeApiEnrolments } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { HiddenTasksCard } from "./HiddenTasksCard";

setupBrowserTests();
afterEach(() => clearDisplayPreferences());

const [SEED] = makeApiEnrolments();
const task = (id, title, extra = {}) => ({
    id,
    title,
    maxScore: 20,
    officialScore: null,
    studentReportedScore: null,
    isCustomTask: false,
    ...extra,
});
const mine = (id, title, studentReportedScore, extra = {}) =>
    task(id, title, { isCustomTask: true, studentReportedScore, ...extra });

const ENROLMENT = {
    ...SEED,
    id: 7,
    canEdit: true,
    class: { ...SEED.class, isProfessorsClass: true, gradingPeriods: "whole-course" },
    rule: {
        id: 1,
        ruleName: "Rule",
        criteria: [{ id: "Q", name: "Quizzes", weight: 1, children: [] }],
        effectiveMultipliers: { Q: 1 },
        settings: null,
    },
    grades: {
        prelim: {
            Q: [
                task(1, "Quiz 1"),
                task(2, "Quiz 2", { studentReportedScore: 9 }),
                task(3, "Quiz 3", { maxScore: 10 }),
                mine(4, "My own", 5),
            ],
        },
        // The professor's hidden task isn't the student's to place.
        midterm: { Q: [mine(11, "Essay", 15), task(12, "Old quiz")] },
        finals: { Lab: [mine(13, "Lab 1", null)] },
    },
};
const PLACED = { ...ENROLMENT, grades: { ...ENROLMENT.grades, midterm: {}, finals: {} } };

function renderCard(enrolment = ENROLMENT, answer = () => ({ data: PLACED })) {
    const server = fakeApi({ "POST /enrolments/:id/hidden-tasks": answer });
    const onRefused = vi.fn();
    function Page() {
        const [shown, setShown] = useState(enrolment);
        return (
            <HiddenTasksCard
                enrolment={shown}
                terms={getClassTerms(shown.class.gradingPeriods)}
                onSaved={setShown}
                onRefused={onRefused}
            />
        );
    }
    const view = render(<Page />);
    return { server, onRefused, ...view };
}

const ask = (name) => within(screen.getByRole("radiogroup", { name: new RegExp(`^${name}`) }));
const choose = (name, choice) => fireEvent.click(ask(name).getByRole("radio", { name: choice }));
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("HiddenTasksCard", () => {
    it("asks about each hidden task of the student's own, with nothing chosen", () => {
        renderCard();

        const card = screen.getByRole("region", { name: "This class has one grading period." });
        expect(card.textContent).toContain(
            "These tasks of yours are in terms it doesn't show, so they don't count. Where should each one go?",
        );
        expect(
            screen.getAllByRole("radiogroup").map((group) => {
                const label = document.getElementById(group.getAttribute("aria-labelledby"));
                return label.textContent;
            }),
        ).toEqual(["Essay · 15/20 (Midterm)", "Lab 1 · no score (Finals)"]);
        screen
            .getAllByRole("radio")
            .forEach((radio) => expect(radio.getAttribute("aria-checked")).toBe("false"));
    });

    it("waits for every answer, then saves them together", async () => {
        const { server } = renderCard();

        save();
        expect(screen.getByRole("alert").textContent).toBe("Choose where each task goes first.");
        expect(document.activeElement).toBe(ask("Essay").getAllByRole("radio")[0]);
        expect(server.callsTo("POST", "/enrolments/7/hidden-tasks")).toHaveLength(0);

        choose("Essay", /^It's the same as my professor's task/);
        const select = screen.getByLabelText("Your professor's task");
        // Quiz 2 has a score of the student's own, which pairing would replace.
        expect([...select.options].map((option) => option.textContent)).toEqual([
            "Choose a task",
            "Quiz 1 (Quizzes, out of 20)",
            "Quiz 3 (Quizzes, out of 10)",
        ]);
        expect(screen.getByText("Your score goes to your professor's task.")).toBeTruthy();
        fireEvent.change(select, { target: { value: "3" } });
        expect(
            screen.getByText(
                "Your score (15) is more than this task's 10, so it won't carry over.",
            ),
        ).toBeTruthy();
        fireEvent.change(select, { target: { value: "1" } });
        choose("Lab 1", /^Move it to Whole course/);
        expect(
            screen.getByText("Lab 1 won't count: your professor's class has no part for it."),
        ).toBeTruthy();
        save();

        const saved = await screen.findByText("Saved.");
        await waitFor(() => expect(document.activeElement).toBe(saved));
        expect(screen.queryByRole("region")).toBeNull();
        expect(server.callsTo("POST", "/enrolments/7/hidden-tasks")[0].body).toEqual({
            outcomes: [
                { ownTaskId: 11, action: "pair", taskId: 1 },
                { ownTaskId: 13, action: "move", taskId: null },
            ],
        });
    });

    it("says teacher in Simple view", () => {
        setDisplayPreferences({ view: "simple" });
        renderCard();

        expect(
            ask("Essay").getByRole("radio", { name: /^It's the same as my teacher's task/ }),
        ).toBeTruthy();
    });

    it("starts again when the tasks changed meanwhile", async () => {
        const message = "The tasks changed since you opened this. Look at them again.";
        const { onRefused } = renderCard(ENROLMENT, () => ({
            status: 422,
            data: { message, errors: { outcomes: [message] } },
        }));
        choose("Essay", /^Remove it/);
        choose("Lab 1", /^Remove it/);
        save();

        await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(message));
        expect(onRefused).toHaveBeenCalledTimes(1);
        screen
            .getAllByRole("radio")
            .forEach((radio) => expect(radio.getAttribute("aria-checked")).toBe("false"));
    });

    it.each([
        ["a closed subject", { ...ENROLMENT, canEdit: false }],
        ["nothing hidden", PLACED],
        [
            "a class with three terms",
            { ...ENROLMENT, class: { ...ENROLMENT.class, gradingPeriods: "three-terms" } },
        ],
    ])("shows nothing with %s", (_, enrolment) => {
        const { container } = renderCard(enrolment);

        expect(container.textContent).toBe("");
    });
});
