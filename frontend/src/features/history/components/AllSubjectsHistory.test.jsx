// @vitest-environment jsdom
// The term the Dashboard's chart starts on: the last one with a score in any
// of the subjects (F2, T-JM-188), until the student picks another.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { makeApiEnrolments, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { makeTask } from "@/test/fixtures.js";
import { AllSubjectsHistory } from "./AllSubjectsHistory";

setupBrowserTests();

const official = makeTask("m1", 20, 15);
const own = makeTask("m2", 20, null, 12);

// The seed subject (scores in Prelim only), with these tasks in other terms.
function subject(id, grades = {}, classExtra = {}) {
    const [enrolment] = makeApiEnrolments();
    const terms = Object.fromEntries(
        Object.entries(grades).map(([term, task]) => [term, { AT: [task], TLA: [], Exam: [] }]),
    );
    return {
        ...enrolment,
        id,
        class: { ...enrolment.class, id, subjectCode: `IT${id}`, ...classExtra },
        grades: { ...enrolment.grades, ...terms },
    };
}

const chart = (enrolments) => (
    <MemoryRouter>
        <AllSubjectsHistory enrolments={enrolments} />
    </MemoryRouter>
);

const termShown = () =>
    within(screen.getByRole("group", { name: "Term shown" })).getByRole("button", {
        pressed: true,
    }).textContent;

describe("the term the chart starts on", () => {
    it.each([
        ["an official score", official],
        ["the student's own score", own],
    ])("is the last one with %s in any subject", (_, task) => {
        render(chart([subject(101), subject(102, { midterm: task }), subject(103)]));
        expect(termShown()).toBe("Midterm");
        expect(screen.getByRole("heading", { name: "Midterm Grade History" })).toBeTruthy();
    });

    it("is the first one without any score", () => {
        const empty = makeTask("e1", 20);
        render(chart([subject(101, { prelim: empty, finals: empty })]));
        expect(termShown()).toBe("Prelim");
    });

    // The chart has no line for these, so starting there would show it empty.
    it("isn't one whose only scores don't count", () => {
        render(
            chart([
                subject(101, { finals: official }, { gradingPeriods: "whole-course" }),
                withGradeStatus(subject(102, { finals: own }), "under_review"),
            ]),
        );
        expect(termShown()).toBe("Prelim");
    });

    it("is chosen once the subjects have loaded, and again when a newer list has a later one", () => {
        const { rerender } = render(chart(undefined));
        rerender(chart([subject(101, { midterm: official })]));
        expect(termShown()).toBe("Midterm");
        rerender(chart([subject(101, { midterm: official, finals: official })]));
        expect(termShown()).toBe("Finals");
    });

    it("stays the one the student picked, also while the subjects load", () => {
        const { rerender } = render(chart(undefined));
        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        rerender(chart([subject(101, { finals: official })]));
        expect(termShown()).toBe("Midterm");
    });
});
