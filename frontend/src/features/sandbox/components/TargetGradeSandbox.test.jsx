// @vitest-environment jsdom
// The Target Grade Sandbox screen: draft scores, score validation, the
// sandbox inputs and the gauges, and saving them through the API: changes
// show at once and go together in one PATCH .../terms/{term} after a pause.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { FIXED_NOW } from "@/test/fixedDate.js";
import { useTermPlanSaver } from "../hooks/useTermPlanSaver";
import { TargetGradeSandbox } from "./TargetGradeSandbox";

setupBrowserTests();

// The page's copy of the enrolment, read by the tests through page.enrolment.
const page = {};
function Harness({ initial, termKey }) {
    const [enrolment, setEnrolment] = useState(initial);
    const saver = useTermPlanSaver(initial.id);
    useEffect(() => {
        page.enrolment = enrolment;
    }, [enrolment]);
    return (
        <TargetGradeSandbox
            enrolment={enrolment}
            onEnrolmentChange={setEnrolment}
            saver={saver}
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
        "PATCH /enrolments/:id": ({ body }) => ({ data: body }),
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

// The five results (docs/archive/proposals/ui-redesign.md §4), beside "required" and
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
    // The pause before a save is 600 ms (SAVE_AFTER_MS). The tests move the clock
    // themselves, so a busy computer can't make them late. The date stays frozen, and
    // test/setup.js goes back to real timers after each test.
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
        vi.setSystemTime(FIXED_NOW);
    });
    const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

    it("sends the changes together after a pause, only what changed", async () => {
        const server = renderSandbox();
        fireEvent.change(draftInput("TLA 1"), { target: { value: "7" } });
        fireEvent.change(draftInput("TLA 1"), { target: { value: "75" } });
        fireEvent.change(screen.getByLabelText("Upcoming AT tasks not added yet"), {
            target: { value: "2" },
        });
        expect(screen.getByText("Saving…")).toBeTruthy();

        await pass(599);
        expect(patches(server)).toEqual([]);
        await pass(1);
        expect(patches(server)).toEqual([
            { draftScores: { "TLA-1": "75" }, criteria: { AT: { upcoming: 2 } } },
        ]);
        expect(screen.queryByText("Saving…")).toBeNull();
    });

    it("keeps the plan on screen and offers Try again when the API can't be reached", async () => {
        let reachable = false;
        const server = renderSandbox(makeEnrolment(), "prelim", {
            "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                reachable ? { data: body } : NETWORK_ERROR,
        });
        fireEvent.change(draftInput("TLA 1"), { target: { value: "75" } });

        await pass(599);
        expect(patches(server)).toEqual([]);
        await pass(1);
        expect(patches(server)).toHaveLength(1);
        expect(
            screen.getByText(
                "Your plan wasn't saved. CompUGrade can't be reached. Check your connection and try again.",
            ),
        ).toBeTruthy();
        expect(draftInput("TLA 1").value).toBe("75");

        reachable = true;
        fireEvent.click(screen.getByText("Try again"));
        await pass(0);
        expect(patches(server)).toHaveLength(2);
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

// A goal for the final grade, under the term's plan (F9, T-JM-193).
describe("the whole course", () => {
    const TASKS = { AT: "a", TLA: "t", Exam: "e" };
    // Every criterion of the term has one task with this score out of 100.
    const scored = (term, grade) =>
        Object.fromEntries(
            Object.entries(TASKS).map(([criterionId, id]) => [
                criterionId,
                [
                    {
                        id: `${term}-${id}`,
                        title: `${term} ${id}`,
                        maxScore: 100,
                        officialScore: grade,
                        studentReportedScore: null,
                        isCustomTask: false,
                    },
                ],
            ]),
        );
    const none = { AT: [], TLA: [], Exam: [] };
    // grades: { prelim: 80 } for a term that is done; the others have no tasks.
    const withGrades = (grades, extra = {}) => {
        const enrolment = makeEnrolment();
        enrolment.targetGradeSandbox = {};
        enrolment.grades = Object.fromEntries(
            ["prelim", "midterm", "finals"].map((term) => [
                term,
                term in grades ? scored(term, grades[term]) : none,
            ]),
        );
        return { ...enrolment, ...extra };
    };
    const course = () => screen.getByRole("region", { name: "Whole course" });
    const goal = () => within(course()).getByLabelText("What final grade do you want?");
    const setGoal = (value) => {
        fireEvent.change(goal(), { target: { value } });
        fireEvent.blur(goal());
    };
    const useButton = () => within(course()).queryByRole("button", { name: /^Use as my/ });

    it("starts on the rule's passing grade and shows how each term stands", () => {
        const enrolment = withGrades({ prelim: 80 });
        enrolment.grades.midterm = { ...none, AT: scored("midterm", 60).AT };
        enrolment.rule.settings = { passingGrade: 70 };
        renderSandbox(enrolment);
        expect(goal().value).toBe("70");
        const terms = within(course()).getAllByRole("listitem");
        expect(terms.map((term) => term.textContent)).toEqual([
            "Prelim80% done",
            "Midterm60% so far",
            "FinalsNo scores yet",
        ]);
    });

    it("says the average the open terms need for the goal", () => {
        renderSandbox(withGrades({ prelim: 80 }), "midterm");
        expect(course().textContent).toContain(
            "You need an average of 72.5% in Midterm and Finals.",
        );
        setGoal("85");
        expect(course().textContent).toContain(
            "You need an average of 87.5% in Midterm and Finals.",
        );
        expect(course().textContent).not.toContain("the most you can still get");
    });

    it("says what the last term needs", () => {
        renderSandbox(withGrades({ prelim: 80, midterm: 75 }), "finals");
        expect(course().textContent).toContain("You need 70% in Finals.");
    });

    // AT is 0 for 49% of the term, so it ends at 51% at most.
    const capped = (term, score = 0) => ({ ...none, AT: scored(term, score).AT });

    it("works out the other terms again when one can't reach the average", () => {
        const enrolment = withGrades({ prelim: 80 });
        enrolment.grades.midterm = capped("midterm");
        renderSandbox(enrolment);
        expect(course().textContent).toContain(
            "You need 51% in Midterm, the most you can still get there, and 94% in Finals.",
        );
    });

    it("gives the terms that can reach it one average", () => {
        const enrolment = withGrades({});
        enrolment.grades.prelim = capped("prelim");
        renderSandbox(enrolment);
        setGoal("70");
        expect(course().textContent).toContain(
            "You need 51% in Prelim, the most you can still get there, and an average of 79.5% in Midterm and Finals.",
        );
    });

    it("names each term that can't reach it", () => {
        const enrolment = withGrades({});
        enrolment.grades.prelim = capped("prelim");
        enrolment.grades.midterm = capped("midterm", 60);
        renderSandbox(enrolment);
        expect(course().textContent).toContain(
            "You need 51% in Prelim and 80.4% in Midterm, the most you can still get there, and 93.6% in Finals.",
        );
    });

    it.each([
        ["midterm", "Midterm", 51],
        ["finals", "Finals", 94],
    ])("uses the grade %s itself needs as its target", (termKey, label, needed) => {
        const enrolment = withGrades({ prelim: 80 });
        enrolment.grades.midterm = capped("midterm");
        renderSandbox(enrolment, termKey);
        fireEvent.click(useButton());
        expect(screen.getByLabelText(`${label} target grade`).value).toBe(String(needed));
        expect(course().textContent).toContain(`Your ${label} target is ${needed}%.`);
        // A target it can reach: the plan above doesn't call it out of reach.
        expect(result().textContent).toContain(`To reach ${needed}% in ${label}`);
    });

    it("says when the goal is reached, out of reach, or every term is done", () => {
        const { unmount } = render(<Harness initial={withGrades({ prelim: 100, midterm: 95 })} />);
        setGoal("65");
        expect(course().textContent).toContain(
            "You've already reached 65%, whatever you score next.",
        );
        setGoal("99");
        expect(course().textContent).toContain(
            "99% is out of reach. The highest final grade you can still get is 98.33%.",
        );
        expect(useButton()).toBeNull();
        unmount();

        render(<Harness initial={withGrades({ prelim: 80, midterm: 85, finals: 87 })} />);
        expect(course().textContent).toContain("Every term is done. Your final grade is 84%.");
        expect(useButton()).toBeNull();
    });

    it("uses the grade needed as the open term's sandbox target", async () => {
        const server = renderSandbox(withGrades({ prelim: 80 }), "midterm");
        setGoal("85");
        expect(useButton().textContent).toBe("Use as my Midterm target");
        fireEvent.click(useButton());
        expect(result().textContent).toContain("To reach 87.5% in Midterm");
        expect(screen.getByLabelText("Midterm target grade").value).toBe("87.5");
        expect(course().textContent).toContain("Your Midterm target is 87.5%.");
        await vi.waitFor(
            () =>
                expect(
                    server
                        .callsTo("PATCH", "/enrolments/101/terms/midterm")
                        .map((call) => call.body),
                ).toEqual([{ sandboxDesiredFinalGrade: 87.5, followsGoal: true }]),
            { timeout: 10_000 },
        );
    });

    it("offers no target for a term that is done", () => {
        renderSandbox(withGrades({ prelim: 80 }), "prelim");
        expect(course().textContent).toContain("You need an average of");
        expect(useButton()).toBeNull();
    });

    it("refuses a goal outside 0–100 and keeps the last one", () => {
        renderSandbox(withGrades({ prelim: 80 }));
        setGoal("85");
        setGoal("120");
        expect(within(course()).getByRole("alert").textContent).toBe(
            "Enter a final grade from 0 to 100.",
        );
        expect(goal().value).toBe("85");
        expect(goal().getAttribute("aria-invalid")).toBe("true");
        setGoal("80");
        expect(within(course()).queryByRole("alert")).toBeNull();
    });

    it("follows a draft score as it is typed", () => {
        renderSandbox();
        expect(within(course()).getAllByRole("listitem")[0].textContent).toBe("Prelim90% so far");
        fireEvent.change(draftInput("TLA 1"), { target: { value: "50" } });
        expect(within(course()).getAllByRole("listitem")[0].textContent).not.toBe(
            "Prelim90% so far",
        );
    });

    it("isn't there for a class with one term", () => {
        const enrolment = withGrades({ prelim: 80 });
        enrolment.class.gradingPeriods = "whole-course";
        renderSandbox(enrolment);
        expect(screen.queryByRole("region", { name: "Whole course" })).toBeNull();
    });

    // The goal is saved, and a target can follow it (T-JM-214).
    describe("the saved goal", () => {
        const SETS = "Sets your Midterm target to 87.5%, to reach your goal of 85% for the course.";
        const BY_ITSELF =
            "It changes by itself when a term's grade becomes final, and we'll tell you.";
        const withPlans = (targetGradeSandbox, grades = { prelim: 80 }) =>
            withGrades(grades, { targetGradeSandbox });
        const ownSubject = (enrolment) => ({
            ...enrolment,
            class: { ...enrolment.class, isProfessorsClass: false },
        });
        const saves = (server, url = "/enrolments/101") =>
            server.callsTo("PATCH", url).map((call) => call.body);
        const termSaves = (server, term) => saves(server, `/enrolments/101/terms/${term}`);
        // Everything that waits for the pause is sent.
        const sendSaves = async (server, count) => {
            await vi.waitFor(
                () =>
                    expect(server.calls.filter((call) => call.method === "PATCH")).toHaveLength(
                        count,
                    ),
                { timeout: 10_000 },
            );
        };

        it("opens on the saved goal", () => {
            renderSandbox(withPlans({ courseGoal: 85 }), "midterm");
            expect(goal().value).toBe("85");
            expect(course().textContent).toContain(`${SETS} ${BY_ITSELF}`);
        });

        it("saves the goal once it is typed, and not one it refuses", async () => {
            const server = renderSandbox(withPlans({}), "midterm");
            setGoal("120");
            setGoal("85");
            expect(page.enrolment.targetGradeSandbox.courseGoal).toBe(85);
            await sendSaves(server, 1);
            expect(saves(server)).toEqual([{ courseGoal: 85 }]);
        });

        it("makes the target follow the goal, and saves a goal that was never typed", async () => {
            const server = renderSandbox(withPlans({}), "midterm");
            fireEvent.click(useButton());
            expect(course().textContent).toContain(
                "Your Midterm target is 72.5%. It changes by itself to fit your goal of 75%.",
            );
            await sendSaves(server, 2);
            expect(saves(server)).toEqual([{ courseGoal: 75 }]);
            expect(termSaves(server, "midterm")).toEqual([
                { sandboxDesiredFinalGrade: 72.5, followsGoal: true },
            ]);
        });

        it("moves every target that follows when the goal changes", async () => {
            const following = { sandboxDesiredFinalGrade: 87.5, followsGoal: true };
            const server = renderSandbox(
                withPlans({ courseGoal: 85, terms: { midterm: following, finals: following } }),
                "midterm",
            );
            setGoal("80");
            expect(screen.getByLabelText("Midterm target grade").value).toBe("80");
            expect(page.enrolment.targetGradeSandbox.terms.finals).toMatchObject({
                sandboxDesiredFinalGrade: 80,
                followsGoal: true,
            });
            await sendSaves(server, 3);
            expect(saves(server)).toEqual([{ courseGoal: 80 }]);
            for (const term of ["midterm", "finals"]) {
                expect(termSaves(server, term)).toEqual([
                    { sandboxDesiredFinalGrade: 80, followsGoal: true },
                ]);
            }
        });

        it("leaves them when the goal is out of reach, and when it asks the same", async () => {
            const following = { sandboxDesiredFinalGrade: 87.5, followsGoal: true };
            const server = renderSandbox(
                withPlans({ courseGoal: 85, terms: { midterm: following } }),
                "midterm",
            );
            setGoal("99");
            setGoal("85");
            expect(screen.getByLabelText("Midterm target grade").value).toBe("87.5");
            await sendSaves(server, 1);
            expect(termSaves(server, "midterm")).toEqual([]);
        });

        it("stops following once the student types a target", async () => {
            const following = { sandboxDesiredFinalGrade: 87.5, followsGoal: true };
            const server = renderSandbox(
                withPlans({ courseGoal: 85, terms: { midterm: following } }),
                "midterm",
            );
            // Both go in one save: the typed one is the last word.
            fireEvent.click(useButton());
            const input = screen.getByLabelText("Midterm target grade");
            fireEvent.change(input, { target: { value: "82" } });
            fireEvent.blur(input);
            expect(course().textContent).toContain(
                "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one.",
            );
            setGoal("80");
            expect(input.value).toBe("82");
            await sendSaves(server, 2);
            expect(termSaves(server, "midterm")).toEqual([{ sandboxDesiredFinalGrade: 82 }]);
        });

        it("doesn't promise to ask about a typed target while no goal is saved", () => {
            renderSandbox(
                withPlans({ terms: { midterm: { sandboxDesiredFinalGrade: 60 } } }),
                "midterm",
            );
            expect(course().textContent).toContain("Sets your Midterm target to 72.5%");
            expect(course().textContent).not.toContain("You set this target yourself");
        });

        it("promises no change in the student's own subject, and sends none", async () => {
            const server = renderSandbox(ownSubject(withPlans({ courseGoal: 85 })), "midterm");
            expect(course().textContent).toContain(SETS);
            expect(course().textContent).not.toContain("by itself");
            fireEvent.click(useButton());
            expect(course().textContent).toContain("Your Midterm target is 87.5%.");
            setGoal("80");
            expect(screen.getByLabelText("Midterm target grade").value).toBe("87.5");
            await sendSaves(server, 2);
            expect(termSaves(server, "midterm")).toEqual([{ sandboxDesiredFinalGrade: 87.5 }]);
        });

        it("keeps a goal that couldn't be saved, and sends it again", async () => {
            let isDown = true;
            const server = renderSandbox(withPlans({}), "midterm", {
                "PATCH /enrolments/:id": ({ body }) => (isDown ? NETWORK_ERROR : { data: body }),
            });
            setGoal("85");
            expect(
                (await screen.findByText(/Your plan wasn't saved/, {}, { timeout: 3000 }))
                    .textContent,
            ).toContain("Your plan wasn't saved.");
            expect(goal().value).toBe("85");
            isDown = false;
            await act(async () =>
                fireEvent.click(screen.getByRole("button", { name: "Try again" })),
            );
            expect(saves(server)).toEqual([{ courseGoal: 85 }, { courseGoal: 85 }]);
            expect(screen.queryByText(/Your plan wasn't saved/)).toBeNull();
        });
    });
});
