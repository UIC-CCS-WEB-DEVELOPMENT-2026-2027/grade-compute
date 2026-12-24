// @vitest-environment jsdom
// The Target Grade Sandbox screen: draft scores, score validation, the
// sandbox inputs and the gauges, and saving them through the API: changes
// show at once and go together in one PATCH .../terms/{term} after a pause.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { TargetGradeSandbox } from "./TargetGradeSandbox";

setupBrowserTests();

// The page's copy of the enrolment, read by the tests through page.enrolment.
const page = {};
function Harness({ initial, termKey }) {
    const [enrolment, setEnrolment] = useState(initial);
    useEffect(() => {
        page.enrolment = enrolment;
    }, [enrolment]);
    return (
        <TargetGradeSandbox
            enrolment={enrolment}
            onEnrolmentChange={setEnrolment}
            termKey={termKey}
        />
    );
}

function makeEnrolment() {
    return makeApiEnrolments()[0];
}

function renderSandbox(enrolment = makeEnrolment(), termKey = "prelim", routes = {}) {
    const server = fakeApi({
        "PATCH /enrolments/:id/terms/:term": ({ body }) => ({ data: body }),
        ...routes,
    });
    render(<Harness initial={enrolment} termKey={termKey} />);
    return server;
}

const draftInput = (label) => screen.getByLabelText(`Draft score for ${label}`);
const result = () => screen.getByLabelText(/^Your result/, { selector: "section" });
const termSettings = () => page.enrolment.targetGradeSandbox.terms?.prelim;
const patches = (server) =>
    server.callsTo("PATCH", "/enrolments/101/terms/prelim").map((call) => call.body);

describe("result card", () => {
    it("shows the score needed on each remaining task", () => {
        renderSandbox();
        const card = result();
        expect(card.textContent).toContain("Your result · To reach 90% in Prelim");
        expect(card.textContent).toContain("needed on each remaining task");
        expect(card.textContent).toContain(
            "Score at least 90% on each of your 2 tasks left this term.",
        );
        expect(within(card).getByLabelText("Remaining tasks this applies to").textContent).toBe(
            "Classwork › TLA1 taskExam1 task",
        );
        expect(card.textContent).toContain("Projected Prelim grade90%");
    });

    it('says "Out of reach" when even 100% is not enough', () => {
        const enrolment = makeEnrolment();
        enrolment.targetGradeSandbox = { desiredFinalGrade: 99 };
        renderSandbox(enrolment);
        expect(result().textContent).toContain("Out of reach");
        expect(result().textContent).toContain(
            "Even 100% on every remaining task gives 95.1%. Try a lower target, or add upcoming tasks if there are more.",
        );
    });
});

// The five results (docs/proposals/ui-redesign.md §4), beside "required" and
// "impossible" above.
describe("the other results", () => {
    const withTerm = (settings) => {
        const enrolment = makeEnrolment();
        enrolment.targetGradeSandbox = { terms: { prelim: settings } };
        return enrolment;
    };
    const none = { AT: { upcoming: 0 }, TLA: { upcoming: 0 }, Exam: { upcoming: 0 } };

    it('says "Reached" when 0% on the rest is enough', () => {
        renderSandbox(withTerm({ sandboxDesiredFinalGrade: 10 }));
        expect(result().textContent).toContain("Reached");
        expect(result().textContent).toContain(
            "You reach 10% even with 0% on the remaining tasks.",
        );
    });

    it("shows the projected grade when no task is left", () => {
        const enrolment = withTerm({ criteria: none });
        for (const task of Object.values(enrolment.grades.prelim).flat()) {
            if (!task.officialScore) task.studentReportedScore = task.maxScore;
        }
        renderSandbox(enrolment);
        expect(result().textContent).toContain(
            "No task is left to plan. This is your projected Prelim grade, using your scores and expected percentages.",
        );
    });

    it("asks for upcoming tasks when there is nothing to plan", () => {
        const enrolment = makeEnrolment();
        enrolment.targetGradeSandbox = { terms: { midterm: { criteria: none } } };
        renderSandbox(enrolment, "midterm");
        expect(result().textContent).toContain(
            "Add upcoming tasks below to see the score you need.",
        );
    });
});

describe("what is left", () => {
    it("shows each criterion's weight, count, expected % and need", () => {
        renderSandbox();
        const rows = screen.getAllByRole("row").slice(1);
        expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
            "Classwork › AT49% of the term",
            "Classwork › TLA21% of the term",
            "Exam30% of the term",
        ]);
        for (const [row, name] of [
            [rows[0], "AT"],
            [rows[1], "TLA"],
            [rows[2], "Exam"],
        ]) {
            expect(within(row).getByLabelText(`Upcoming ${name} tasks not added yet`)).toBeTruthy();
            expect(
                within(row).getByLabelText(
                    `Expected percentage for remaining ${name} tasks (leave empty to calculate)`,
                ),
            ).toBeTruthy();
        }
        expect(rows[0].textContent).toContain("average of");
        expect(rows[0].textContent).toContain("Done");
        expect(rows[2].textContent).toContain("each · 1 task");
    });

    it("explains how it is calculated", () => {
        renderSandbox();
        fireEvent.click(screen.getByRole("button", { name: "How this is calculated" }));
        expect(screen.getByText(/finds the lowest score that reaches your target/)).toBeTruthy();
    });
});

describe("gauges", () => {
    it("label the grade with 0 decimals and clamp the fill to 0–100", () => {
        const enrolment = makeEnrolment();
        enrolment.grades.prelim.AT[0].officialScore = 25; // 125%
        renderSandbox(enrolment);
        const official = screen.getByRole("img", { name: /^Prelim official/ });
        expect(official.getAttribute("aria-label")).toBe("Prelim official: 125 percent");
        expect(official.style.getPropertyValue("--grade-progress")).toBe("100%");
        expect(official.style.getPropertyValue("--target-angle")).toBe("324deg");
        // Expected: mean(125, 90) = 107.5, shown as 108 (toFixed(0)).
        expect(
            screen.getByRole("img", { name: /^Prelim expected/ }).getAttribute("aria-label"),
        ).toBe("Prelim expected: 108 percent");
    });

    it('say "no grade yet" for a term without grades', () => {
        renderSandbox(makeEnrolment(), "midterm");
        const official = screen.getByRole("img", { name: /^Midterm official/ });
        expect(official.getAttribute("aria-label")).toBe("Midterm official: no grade yet");
        expect(official.style.getPropertyValue("--grade-progress")).toBe("0%");
    });
});

// Draft scores are draft-only (the approved B9 fix, AGENTS.md section 3):
// they are stored in targetGradeSandbox.terms[term].draftScores and never
// change the real studentReportedScore.
describe("draft scores", () => {
    it("stores each keystroke as a draft and leaves the real score alone", () => {
        const before = makeEnrolment().grades;
        renderSandbox();
        const input = draftInput("TLA 1");
        expect(input.value).toBe("");
        expect(input.placeholder).toBe("90");

        fireEvent.change(input, { target: { value: "7" } });
        expect(termSettings()).toEqual({ draftScores: { "TLA-1": "7" } });
        fireEvent.change(input, { target: { value: "75" } });
        expect(termSettings()).toEqual({ draftScores: { "TLA-1": "75" } });
        expect(input.value).toBe("75");
        expect(page.enrolment.grades).toEqual(before);
    });

    it("feeds the result card and the expected gauge, not the official gauge", () => {
        renderSandbox();
        fireEvent.change(draftInput("TLA 1"), { target: { value: "100" } });
        // TLA 1 = 100 leaves only the exam: (90 - 63 classwork) needs 83% on it.
        expect(result().textContent).toContain("Score at least 83% on each of your 1 task left");
        expect(
            screen.getByRole("img", { name: /^Prelim expected/ }).getAttribute("aria-label"),
        ).toBe("Prelim expected: 93 percent");
        expect(
            screen.getByRole("img", { name: /^Prelim official/ }).getAttribute("aria-label"),
        ).toBe("Prelim official: 90 percent");
    });

    it("starts from the real self-reported score, and a cleared box counts as no score", () => {
        renderSandbox();
        const input = draftInput("AT 2");
        expect(input.value).toBe("45");
        fireEvent.change(input, { target: { value: "" } });
        expect(termSettings()).toEqual({ draftScores: { "AT-2": "" } });
        expect(input.value).toBe("");
        expect(page.enrolment.grades.prelim.AT[1].studentReportedScore).toBe(45);
        expect(result().textContent).toContain("on each of your 3 tasks left this term.");
    });

    it("locks official scores", () => {
        renderSandbox();
        expect(screen.queryByLabelText("Draft score for AT 1")).toBeNull();
        expect(screen.getByText("18 / 20")).toBeTruthy();
    });

    it("rejects an invalid score without saving it", () => {
        renderSandbox();
        const input = draftInput("TLA 1");
        for (const value of ["101", "-1", "abc", "0100", "1e2"]) {
            fireEvent.change(input, { target: { value } });
            expect(termSettings()).toBeUndefined();
            expect(input.getAttribute("aria-invalid")).toBe("true");
            expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 100.");
            // The box points to its message, so it's read out again on return (AX15).
            expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
        }
    });

    it("a valid score after an invalid one saves, but the message stays", () => {
        renderSandbox();
        const input = draftInput("TLA 1");
        fireEvent.change(input, { target: { value: "101" } });
        fireEvent.change(input, { target: { value: "100" } });
        expect(termSettings()).toEqual({ draftScores: { "TLA-1": "100" } });
        expect(input.getAttribute("aria-invalid")).toBe("false");
        expect(input.hasAttribute("aria-describedby")).toBe(false);
        expect(screen.queryByRole("alert")).toBeNull();
    });
});

describe("sandbox settings", () => {
    it("saves the sandbox target on blur", () => {
        renderSandbox();
        const input = screen.getByLabelText(/^Prelim target grade/);
        fireEvent.change(input, { target: { value: "85.5" } });
        expect(termSettings()).toBeUndefined();
        fireEvent.blur(input);
        expect(termSettings()).toEqual({ sandboxDesiredFinalGrade: 85.5, criteria: {} });
    });

    it("rejects a target outside 0–100 and keeps the saved one", () => {
        renderSandbox();
        const input = screen.getByLabelText(/^Prelim target grade/);
        fireEvent.change(input, { target: { value: "120" } });
        fireEvent.blur(input);
        expect(screen.getByRole("alert").textContent).toBe("Enter a target grade from 0 to 100.");
        expect(input.value).toBe("90");
        expect(termSettings()).toBeUndefined();
    });

    it("saves upcoming tasks on every change, rounded and clamped to 0–20", () => {
        renderSandbox();
        const input = screen.getByLabelText("Upcoming AT tasks not added yet");
        fireEvent.change(input, { target: { value: "2.6" } });
        expect(termSettings().criteria.AT).toEqual({ upcoming: 3 });
        fireEvent.change(input, { target: { value: "25" } });
        expect(termSettings().criteria.AT).toEqual({ upcoming: 20 });
    });

    it("clearing upcoming tasks saves 0 at once (docs/AUDIT.md B16)", () => {
        renderSandbox();
        const input = screen.getByLabelText("Upcoming AT tasks not added yet");
        fireEvent.change(input, { target: { value: "2" } });
        fireEvent.change(input, { target: { value: "" } });
        expect(termSettings().criteria.AT).toEqual({ upcoming: 0 });
        expect(input.value).toBe("0");
    });

    it("saves the expected % clamped to 0–100, and null when cleared", () => {
        renderSandbox();
        const input = screen.getByLabelText(
            "Expected percentage for remaining Exam tasks (leave empty to calculate)",
        );
        fireEvent.change(input, { target: { value: "130" } });
        expect(termSettings().criteria.Exam).toEqual({ expected: 100 });
        fireEvent.change(input, { target: { value: "80" } });
        expect(termSettings().criteria.Exam).toEqual({ expected: 80 });
        fireEvent.change(input, { target: { value: "" } });
        expect(termSettings().criteria.Exam).toEqual({ expected: null });
    });
});

describe("when the subject cannot be planned", () => {
    it("says so when the rule is missing", () => {
        const enrolment = makeEnrolment();
        enrolment.rule = null;
        renderSandbox(enrolment);
        expect(
            screen.getByText(
                "This subject has no grading rule yet. Choose one on the Grade Rules page.",
            ),
        ).toBeTruthy();
    });
});

describe("saving through the API", () => {
    it("sends the changes together after a pause, only what changed", async () => {
        const server = renderSandbox();
        fireEvent.change(draftInput("TLA 1"), { target: { value: "7" } });
        fireEvent.change(draftInput("TLA 1"), { target: { value: "75" } });
        fireEvent.change(screen.getByLabelText("Upcoming AT tasks not added yet"), {
            target: { value: "2" },
        });
        expect(screen.getByText("Saving…")).toBeTruthy();
        expect(patches(server)).toEqual([]);

        await vi.waitFor(
            () =>
                expect(patches(server)).toEqual([
                    { draftScores: { "TLA-1": "75" }, criteria: { AT: { upcoming: 2 } } },
                ]),
            // The pause is 600 ms, then the CSRF cookie and the PATCH.
            { timeout: 10_000 },
        );
        await vi.waitFor(() => expect(screen.queryByText("Saving…")).toBeNull(), {
            timeout: 10_000,
        });
    });

    it("keeps the plan on screen and offers Try again when the API can't be reached", async () => {
        let reachable = false;
        const server = renderSandbox(makeEnrolment(), "prelim", {
            "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                reachable ? { data: body } : NETWORK_ERROR,
        });
        fireEvent.change(draftInput("TLA 1"), { target: { value: "75" } });

        expect(
            await screen.findByText(
                "Your plan wasn't saved. CompUGrade can't be reached. Check your connection and try again.",
                {},
                { timeout: 10_000 },
            ),
        ).toBeTruthy();
        expect(draftInput("TLA 1").value).toBe("75");

        reachable = true;
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        });
        await vi.waitFor(() => expect(patches(server)).toHaveLength(2), { timeout: 10_000 });
        expect(patches(server)[1]).toEqual({ draftScores: { "TLA-1": "75" } });
        expect(screen.queryByText(/wasn't saved/)).toBeNull();
    });
});

describe("a term with no tasks yet (F23)", () => {
    const NOTE =
        "No Midterm tasks yet, so this plan assumes one task per criterion. Change it in step 2.";

    it("says the plan assumes one task per criterion", () => {
        renderSandbox(makeEnrolment(), "midterm");
        expect(screen.getByText(NOTE)).toBeTruthy();
    });

    it("drops the note once step 2 changes the number of tasks", () => {
        const enrolment = makeEnrolment();
        enrolment.targetGradeSandbox = {
            terms: { midterm: { criteria: { AT: { upcoming: 3 } } } },
        };
        renderSandbox(enrolment, "midterm");
        expect(screen.queryByText(NOTE)).toBeNull();
    });

    it("isn't shown for a term that has tasks", () => {
        renderSandbox();
        expect(screen.queryByText(/this plan assumes one task per criterion/)).toBeNull();
    });
});
