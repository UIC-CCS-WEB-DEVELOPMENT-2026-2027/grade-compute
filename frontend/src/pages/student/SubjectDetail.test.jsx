// @vitest-environment jsdom
// Subject Detail through the API: the target fallback and its save (PATCH
// .../terms/{term}), the gauges, the target-reached celebration, and the
// page's loading, couldn't-load and not-found states.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import {
    UNREADABLE_CRITERIA,
    inOnePeriod,
    makeApiEnrolments,
    makeOnePeriodEnrolments,
    makeTermsEnrolment,
    studentRoutes,
    withCriteria,
    withGradeStatus,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { FIXED_NOW } from "@/test/fixedDate.js";
import { makeTask } from "@/test/fixtures.js";
import { RequireStudent } from "@/app/RequireStudent";
import { notifyDataChanged } from "@/services/api";
import { clearCache } from "@/services/apiCache";
import { SubjectDetail } from "./SubjectDetail";

setupBrowserTests();

// A fake API that keeps the enrolment, so the read after a save returns what
// was saved, as the real one does.
function serve(enrolment, routes = {}) {
    let stored = structuredClone(enrolment);
    const server = fakeApi({
        ...studentRoutes({ enrolments: [stored] }),
        "GET /enrolments/:id": ({ params }) =>
            Number(params.id) === stored.id
                ? { data: stored }
                : { status: 404, data: { message: "Not Found" } },
        "PATCH /enrolments/:id/terms/:term": ({ params, body }) => {
            const terms = stored.targetGradeSandbox.terms ?? {};
            const plan = { ...terms[params.term], ...body };
            stored = {
                ...stored,
                targetGradeSandbox: {
                    ...stored.targetGradeSandbox,
                    terms: { ...terms, [params.term]: plan },
                },
            };
            return { data: plan };
        },
        "PUT /enrolments/:id/scores/:taskId": ({ params, body }) => {
            const grades = structuredClone(stored.grades);
            const task = Object.values(grades)
                .flatMap((term) => Object.values(term).flat())
                .find((item) => String(item.id) === params.taskId);
            task.studentReportedScore =
                body.studentReportedScore === "" ? null : Number(body.studentReportedScore);
            stored = { ...stored, grades };
            return { data: task };
        },
        "GET /enrolments/:id/score-changes": () => ({ data: [] }),
        ...routes,
    });
    return { server, stored: () => stored };
}

function renderPage(enrolment = makeApiEnrolments()[0], url = "/student/subject/101", routes) {
    const api = serve(enrolment, routes);
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/subject/:subjectId"
                    element={
                        <RequireStudent>
                            <SubjectDetail />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
    return api;
}

function withTarget(targetGradeSandbox) {
    const [enrolment] = makeApiEnrolments();
    enrolment.targetGradeSandbox = targetGradeSandbox;
    return enrolment;
}

// The page shows the target once it has loaded, which takes longer than the usual
// second while the computer is busy.
const targetInput = (term = "Prelim") =>
    screen.findByLabelText(`${term} target grade`, {}, { timeout: 4_000 });
const officialGauge = () => screen.getByLabelText(/^Official grade:/);
const expectedGauge = () => screen.getByLabelText(/^Expected grade:/);
const ring = (gauge) => gauge.querySelector('[data-slot="gauge-ring"]');

async function commitTarget(value) {
    const input = await targetInput();
    fireEvent.change(input, { target: { value } });
    await act(async () => {
        fireEvent.blur(input);
    });
}

describe("loading the subject", () => {
    it("shows the page's shape while it loads", () => {
        renderPage(makeApiEnrolments()[0], undefined, {
            "GET /enrolments/:id": () => new Promise(() => {}),
        });
        expect(screen.getByText("Loading the subject…")).toBeTruthy();
    });

    it("offers Try again when it couldn't be loaded", async () => {
        renderPage(makeApiEnrolments()[0], undefined, {
            "GET /enrolments/:id": () => NETWORK_ERROR,
        });
        expect(await screen.findByText("This subject couldn't be loaded")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });

    it("says the subject isn't available when the API has no such subject (F23)", async () => {
        renderPage(makeApiEnrolments()[0], "/student/subject/999");
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "This subject isn't available",
            }),
        ).toBeTruthy();
        expect(
            screen.getByText("It may have been removed, or it belongs to another account."),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to My Subjects" }).getAttribute("href")).toBe(
            "/student/subject",
        );
    });

    it("says the same for an address that isn't a subject id", async () => {
        renderPage(makeApiEnrolments()[0], "/student/subject/C101");
        expect(
            await screen.findByRole("heading", { name: "This subject isn't available" }),
        ).toBeTruthy();
    });
});

// Without ?term= (F7, T-JM-188). The seed subject has scores in Prelim only.
describe("the term it opens on", () => {
    const official = makeTask("m1", 20, 15);
    const own = makeTask("m2", 20, null, 12);
    const withTasks = (grades) => {
        const [enrolment] = makeApiEnrolments();
        for (const [term, task] of Object.entries(grades)) enrolment.grades[term].AT = [task];
        return enrolment;
    };
    const openTerm = async () =>
        within(await screen.findByRole("group", { name: "Term" })).getByRole("button", {
            pressed: true,
        }).textContent;

    it.each([
        ["an official score", { midterm: official }, "Midterm"],
        ["the student's own score", { midterm: official, finals: own }, "Finals"],
        ["a score, not only tasks", { finals: makeTask("f1", 20) }, "Prelim"],
    ])("is the last one with %s", async (_, grades, term) => {
        renderPage(withTasks(grades));
        expect(await openTerm()).toBe(term);
        expect(await targetInput(term)).toBeTruthy();
    });

    it("is the first one without any score", async () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.prelim = { AT: [], TLA: [], Exam: [] };
        renderPage(enrolment);
        expect(await openTerm()).toBe("Prelim");
    });

    it("is the one in the address, when it has one", async () => {
        renderPage(withTasks({ midterm: official }), "/student/subject/101?term=prelim");
        expect(await openTerm()).toBe("Prelim");
    });

    it("stays open when its only score is cleared", async () => {
        let stored = withTasks({ midterm: own });
        const { server } = renderPage(stored, undefined, {
            "GET /enrolments/:id": () => ({ data: stored }),
            "PUT /enrolments/:id/scores/:taskId": () => {
                const cleared = { ...own, studentReportedScore: null };
                stored = withTasks({ midterm: cleared });
                return { data: cleared };
            },
        });
        const box = await screen.findByDisplayValue("12");
        fireEvent.change(box, { target: { value: "" } });
        await act(async () => fireEvent.blur(box));
        expect(server.callsTo("PUT", "/enrolments/101/scores/m2")).toHaveLength(1);
        expect(screen.queryByDisplayValue("12")).toBeNull();
        expect(await openTerm()).toBe("Midterm");
    });

    // Reopened after 30 seconds, the page shows the kept answer while a newer one
    // loads. The professor has posted the first Finals score meanwhile.
    it("is the last one in the newer answer, not in the older one kept", async () => {
        let stored = withTasks({ midterm: own });
        let sent = Promise.resolve();
        const routes = { "GET /enrolments/:id": () => sent.then(() => ({ data: stored })) };
        renderPage(stored, undefined, routes);
        expect(await openTerm()).toBe("Midterm");
        cleanup();
        clearCache();

        stored = withTasks({ midterm: own, finals: official });
        let send;
        sent = new Promise((resolve) => (send = resolve));
        const { server } = renderPage(stored, undefined, routes);
        expect(await openTerm()).toBe("Midterm");
        await act(async () => send());
        expect(await openTerm()).toBe("Finals");

        // From then on it stays, also when that score is taken back.
        stored = withTasks({ midterm: own });
        await act(async () => notifyDataChanged());
        expect(server.callsTo("GET", "/enrolments/101")).toHaveLength(2);
        expect(await openTerm()).toBe("Finals");
    });

    it("stays open when a later term gets a score", async () => {
        let stored = withTasks({ midterm: own });
        const { server } = renderPage(stored, undefined, {
            "GET /enrolments/:id": () => ({ data: stored }),
        });
        expect(await openTerm()).toBe("Midterm");

        stored = withTasks({ midterm: own, finals: official });
        await act(async () => notifyDataChanged());
        expect(server.callsTo("GET", "/enrolments/101")).toHaveLength(2);
        expect(await openTerm()).toBe("Midterm");
    });
});

describe("the student's own subject", () => {
    it.each([
        [false, 1],
        [true, 0],
    ])("has a badge; a professor's class (%s) has none", async (isProfessorsClass, badges) => {
        const [enrolment] = makeApiEnrolments();
        enrolment.class.isProfessorsClass = isProfessorsClass;
        renderPage(enrolment);
        await targetInput();
        expect(screen.queryAllByText("Your own subject")).toHaveLength(badges);
    });
});

describe("the professor's email (T-JM-171)", () => {
    it.each([
        [false, 1],
        [true, 0],
    ])("shows, and a badge when they aren't verified (%s)", async (professorVerified, badges) => {
        const [enrolment] = makeApiEnrolments();
        Object.assign(enrolment.class, { professorEmail: "lea@school.test", professorVerified });
        renderPage(enrolment);
        await targetInput();
        expect(screen.getByText("lea@school.test")).toBeTruthy();
        expect(screen.queryAllByText("Not verified")).toHaveLength(badges);
    });
});

describe("target grade", () => {
    it("follows the chain: term target, record target, 90", async () => {
        renderPage(
            withTarget({ desiredFinalGrade: 85, terms: { prelim: { desiredFinalGrade: 92 } } }),
        );
        expect((await targetInput()).value).toBe("92");
    });

    it("falls back to the record's target, then 90", async () => {
        renderPage(withTarget({ desiredFinalGrade: 85, terms: {} }));
        expect((await targetInput()).value).toBe("85");
    });

    it("falls back to 90", async () => {
        renderPage(withTarget({ terms: {} }));
        expect((await targetInput()).value).toBe("90");
    });

    it("reads the term from the URL", async () => {
        renderPage(
            withTarget({ desiredFinalGrade: 85, terms: { midterm: { desiredFinalGrade: 70 } } }),
            "/student/subject/101?term=midterm",
        );
        expect((await targetInput("Midterm")).value).toBe("70");
    });

    it("ignores the sandbox target", async () => {
        renderPage(
            withTarget({
                desiredFinalGrade: 85,
                terms: { prelim: { sandboxDesiredFinalGrade: 60 } },
            }),
        );
        expect((await targetInput()).value).toBe("85");
    });

    it("is not range-checked when read (docs/AUDIT.md B11)", async () => {
        renderPage(withTarget({ terms: { prelim: { desiredFinalGrade: 150 } } }));
        expect((await targetInput()).value).toBe("150");
        expect(ring(officialGauge()).style.getPropertyValue("--target-angle")).toBe("540deg");
    });

    it("saves a new target for the selected term through the API", async () => {
        const { server, stored } = renderPage();
        await commitTarget("85");
        expect(server.callsTo("PATCH", "/enrolments/101/terms/prelim")[0].body).toEqual({
            desiredFinalGrade: 85,
        });
        expect(stored().targetGradeSandbox.terms.prelim.desiredFinalGrade).toBe(85);
        expect((await targetInput()).value).toBe("85");
    });

    it("refuses an empty target and targets outside 0–100 with a message, as the sandbox does", async () => {
        const { server } = renderPage();
        for (const value of ["", "-1", "101"]) {
            await commitTarget(value);
            expect((await targetInput()).value).toBe("90");
            expect(screen.getByRole("alert").textContent).toBe(
                "Enter a target grade from 0 to 100.",
            );
        }
        expect(server.callsTo("PATCH", "/enrolments/101/terms/prelim")).toHaveLength(0);
        await commitTarget("0");
        expect(screen.queryByRole("alert")).toBeNull();
        await commitTarget("100");
        expect(
            server.callsTo("PATCH", "/enrolments/101/terms/prelim").map((call) => call.body),
        ).toEqual([{ desiredFinalGrade: 0 }, { desiredFinalGrade: 100 }]);
    });

    it("goes back to the saved target with the API's message when it says no", async () => {
        renderPage(makeApiEnrolments()[0], undefined, {
            "PATCH /enrolments/:id/terms/:term": () => ({
                status: 422,
                data: {
                    message: "Enter a target grade from 0 to 100.",
                    errors: { desiredFinalGrade: ["Enter a target grade from 0 to 100."] },
                },
            }),
        });
        await commitTarget("85");
        expect(await screen.findByText("Enter a target grade from 0 to 100.")).toBeTruthy();
        expect((await targetInput()).value).toBe("90");
    });
});

describe("gauges", () => {
    it("show the term grade rounded to 0 decimals, with 2 decimals in the label", async () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.prelim.AT[0].officialScore = 17.3; // 86.5%
        renderPage(enrolment);
        await targetInput();
        expect(officialGauge().getAttribute("aria-label")).toBe("Official grade: 86.50 percent");
        expect(ring(officialGauge()).querySelector("strong").textContent).toBe("87%");
        // Expected: mean(86.5, 90)
        expect(expectedGauge().getAttribute("aria-label")).toBe("Expected grade: 88.25 percent");
        expect(ring(expectedGauge()).querySelector("strong").textContent).toBe("88%");
        expect(ring(officialGauge()).style.getPropertyValue("--grade-progress")).toBe("86.5%");
        expect(ring(officialGauge()).style.getPropertyValue("--target-angle")).toBe("324deg");
    });

    it("clamp the fill to 0–100 but not the number", async () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.prelim = { AT: [makeTask("a", 20, 25)], TLA: [], Exam: [] };
        renderPage(enrolment);
        await targetInput();
        expect(officialGauge().getAttribute("aria-label")).toBe("Official grade: 125.00 percent");
        expect(ring(officialGauge()).style.getPropertyValue("--grade-progress")).toBe("100%");
    });

    it('show "—" and an empty fill without a grade', async () => {
        renderPage(makeApiEnrolments()[0], "/student/subject/101?term=finals");
        await targetInput("Finals");
        expect(officialGauge().getAttribute("aria-label")).toBe("Official grade: no grade yet");
        expect(expectedGauge().getAttribute("aria-label")).toBe("Expected grade: no grade yet");
        expect(ring(officialGauge()).querySelector("strong").textContent).toBe("—");
        expect(ring(officialGauge()).style.getPropertyValue("--grade-progress")).toBe("0%");
    });

    it("count official assessments with getOfficialAssessments", async () => {
        renderPage();
        expect(await screen.findByText(/1 official assessment\s*recorded/)).toBeTruthy();
    });
});

describe("page details", () => {
    it("shows the class's own semester (docs/AUDIT.md B7, fixed)", async () => {
        const [enrolment] = makeApiEnrolments();
        Object.assign(enrolment.class, { semester: "second", academicYear: "2025-2026" });
        renderPage(enrolment);
        expect(await screen.findByText("SECOND SEMESTER · 2025–2026")).toBeTruthy();
    });

    it("shows the subject, the professor and the units", async () => {
        renderPage();
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "IT101 - Computer Systems Servicing",
            }),
        ).toBeTruthy();
        expect(screen.getAllByText("Prof. Maria Santos").length).toBeGreaterThan(0);
        expect(screen.getByText("PM")).toBeTruthy();
        expect(screen.getByText("3 units")).toBeTruthy();
    });

    it("links to the subject's sandbox with the term", async () => {
        renderPage(makeApiEnrolments()[0], "/student/subject/101?term=midterm");
        expect(
            (await screen.findByRole("link", { name: "Target grade sandbox" })).getAttribute(
                "href",
            ),
        ).toBe("/student/subject/101/sandbox?term=midterm");
    });
});

describe("target-reached celebration", () => {
    it("does not fire for a target that is already reached when the page opens", async () => {
        renderPage();
        await targetInput();
        expect(screen.queryByRole("dialog", { name: "Congratulations!" })).toBeNull();
    });

    it("fires when the official and expected grades both cross the target", async () => {
        renderPage(withTarget({ desiredFinalGrade: 95 }));
        await commitTarget("85");
        const dialog = screen.getByRole("dialog", { name: "Congratulations!" });
        expect(dialog.textContent).toContain("TARGET ACHIEVED");
        expect(dialog.textContent).toContain(
            "Both your official and expected grades reached the target!",
        );
        expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    });

    it("fires on the expected grade alone (docs/AUDIT.md B17)", async () => {
        const enrolment = withTarget({ desiredFinalGrade: 95 });
        enrolment.grades.prelim.AT[0].officialScore = 10; // official 50%
        renderPage(enrolment);
        // Expected: mean(50, 90) = 70, official 50.
        await commitTarget("70");
        expect(screen.getByRole("dialog").textContent).toContain(
            "Your expected grade reached the target!",
        );
    });

    it("fires when a score entered on the page lifts the grade over the target", async () => {
        renderPage(withTarget({ desiredFinalGrade: 95 }));
        // Prelim expected: AT 90, then TLA 100 -> 93, then Exam 100 -> 95.1.
        const tla = await screen.findByLabelText("Private score for TLA 1 - Lab Exercise 1");
        fireEvent.change(tla, { target: { value: "100" } });
        await act(async () => {
            fireEvent.blur(tla);
        });
        expect(screen.queryByRole("dialog")).toBeNull();

        const exam = screen.getByLabelText("Private score for Prelim Exam");
        fireEvent.change(exam, { target: { value: "100" } });
        await act(async () => {
            fireEvent.blur(exam);
        });
        expect(screen.getByRole("dialog").textContent).toContain(
            "Your expected grade reached the target!",
        );
    });

    it("closes with the close button, and on its own after 6 seconds", async () => {
        renderPage(withTarget({ desiredFinalGrade: 95 }));
        await commitTarget("85");
        fireEvent.click(screen.getByRole("button", { name: "Close congratulations" }));
        expect(screen.queryByRole("dialog")).toBeNull();

        await commitTarget("95");
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
        vi.setSystemTime(FIXED_NOW);
        // findBy waits with setTimeout, which is faked now.
        const input = screen.getByLabelText("Prelim target grade");
        fireEvent.change(input, { target: { value: "80" } });
        await act(async () => {
            fireEvent.blur(input);
        });
        expect(screen.getByRole("dialog")).toBeTruthy();
        act(() => vi.advanceTimersByTime(5999));
        expect(screen.getByRole("dialog")).toBeTruthy();
        act(() => vi.advanceTimersByTime(1));
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});

describe("SubjectDetail official score changes", () => {
    it("lists each change with its task, scores, who, when and reason", async () => {
        renderPage(undefined, undefined, {
            "GET /enrolments/:id/score-changes": () => ({
                data: [
                    {
                        id: 3,
                        taskId: 40,
                        taskTitle: "AT 1",
                        oldScore: 18,
                        newScore: 16,
                        changedBy: "Prof. Maria Santos",
                        changedAt: "2026-11-10T02:00:00.000000Z",
                        reason: "Rechecked item 4.",
                    },
                ],
            }),
        });

        const region = await screen.findByRole("region", { name: "Official score changes" });
        expect(await within(region).findByText("Changed from 18 to 16")).toBeTruthy();
        expect(within(region).getByText("AT 1")).toBeTruthy();
        expect(within(region).getByText(/Prof\. Maria Santos · Nov 10, 2026/)).toBeTruthy();
        expect(within(region).getByText("Rechecked item 4.")).toBeTruthy();
    });

    it("says when no official score has changed", async () => {
        renderPage();

        expect(await screen.findByText("No score changes")).toBeTruthy();
    });

    it("offers Try again when the changes can't be read", async () => {
        renderPage(undefined, undefined, {
            "GET /enrolments/:id/score-changes": () => ({ status: 500, data: { message: "x" } }),
        });

        expect(await screen.findByText("The score changes couldn't be loaded")).toBeTruthy();
    });
});

describe("a class's grading periods (T-JM-68)", () => {
    it("shows the class's own terms, and keeps the address on one it uses", async () => {
        const [enrolment] = makeApiEnrolments();
        renderPage(
            { ...enrolment, class: { ...enrolment.class, gradingPeriods: "three-terms" } },
            "/student/subject/101?term=finals",
        );

        const terms = await screen.findByRole("group", { name: "Term" });
        expect(
            within(terms)
                .getAllByRole("button")
                .map((button) => button.textContent),
        ).toEqual(["Term 1", "Term 2", "Term 3"]);
        expect(
            within(terms).getByRole("button", { name: "Term 3" }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("has one period for a whole-course class", async () => {
        const [enrolment] = makeApiEnrolments();
        renderPage(
            { ...enrolment, class: { ...enrolment.class, gradingPeriods: "whole-course" } },
            "/student/subject/101?term=midterm",
        );

        const terms = await screen.findByRole("group", { name: "Term" });
        expect(
            within(terms)
                .getAllByRole("button")
                .map((button) => button.textContent),
        ).toEqual(["Whole course"]);
    });

    // Their names aren't the keys the grades are stored under.
    it.each([
        ["three-terms", "Term 1"],
        ["whole-course", "Whole course"],
    ])("reads and saves a %s class's grades like any other's", async (gradingPeriods, label) => {
        const [enrolment] = makeApiEnrolments();
        const { server } = renderPage({
            ...enrolment,
            class: { ...enrolment.class, gradingPeriods },
        });

        expect(await screen.findByLabelText("Official grade: 90.00 percent")).toBeTruthy();
        const score = screen.getByLabelText("Private score for TLA 1 - Lab Exercise 1");
        fireEvent.change(score, { target: { value: "70" } });
        await act(async () => {
            fireEvent.blur(score);
        });
        await vi.waitFor(() => expect(score.value).toBe("70"));
        expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")).toHaveLength(1);

        const target = screen.getByLabelText(`${label} target grade`);
        fireEvent.change(target, { target: { value: "95" } });
        await act(async () => {
            fireEvent.blur(target);
        });
        expect(server.callsTo("PATCH", "/enrolments/101/terms/prelim")).toHaveLength(1);
        expect(target.value).toBe("95");
    });
});

describe("final grades by status (F27, T-JM-121)", () => {
    // A one-period class, whose term is the course.
    const onePeriod = () => {
        const [enrolment] = makeApiEnrolments();
        return inOnePeriod(enrolment);
    };
    const seed = onePeriod();
    const summary = () => screen.findByRole("region", { name: /^Final grade/ });

    it("replaces the expected grade, target and sandbox with the final grade under review", async () => {
        renderPage(withGradeStatus(seed, "under_review", { reviewUntil: "2026-11-20" }));

        const region = await summary();
        expect(
            within(region).getByRole("heading", { name: "Final grade, under review" }),
        ).toBeTruthy();
        expect(within(region).getByText("Check before Nov 20, 2026")).toBeTruthy();
        expect(within(region).getAllByText("90%").length).toBeGreaterThan(0);
        expect(within(region).getByText("Passing")).toBeTruthy();
        expect(screen.queryByLabelText(/^Expected grade:/)).toBeNull();
        expect(screen.queryByLabelText("Prelim target grade")).toBeNull();
        expect(screen.queryByRole("link", { name: "Target grade sandbox" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan in sandbox" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Hide plan" })).toBeNull();
    });

    it("says the grade is final once it is, and that nothing can be changed", async () => {
        renderPage(
            withGradeStatus(seed, "finalized", { finalizedAt: "2026-11-10T02:00:00.000000Z" }),
        );

        const region = await summary();
        expect(within(region).getByRole("heading", { name: "Final grade" })).toBeTruthy();
        expect(within(region).queryByText(/^Check before/)).toBeNull();
        expect(
            screen.getAllByText(
                "The grades of this subject are finalized, so it can't be changed.",
            ),
        ).toHaveLength(1);
        expect(screen.queryAllByLabelText(/^Private score for/)).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "+ Add Custom Task" })).toBeNull();
    });

    it("says when the professor reopened the grades, and why", async () => {
        renderPage(
            withGradeStatus(seed, "under_review", {
                reopened: { at: "2026-11-10T02:00:00.000000Z", reason: "A wrong exam score" },
            }),
        );
        const region = await summary();
        expect(within(region).getByText(/reopened these grades on Nov 10, 2026/)).toBeTruthy();
        expect(within(region).getByText("A wrong exam score")).toBeTruthy();
    });

    it("keeps a past semester's grades but takes its inputs away, and says why once", async () => {
        renderPage(withGradeStatus(seed, "entering", { canEdit: false }));

        expect(
            await screen.findAllByText(
                "This semester has ended, so this subject can't be changed.",
            ),
        ).toHaveLength(1);
        expect(officialGauge()).toBeTruthy();
        expect(expectedGauge()).toBeTruthy();
        expect(screen.queryByLabelText("Prelim target grade")).toBeNull();
        expect(screen.queryAllByLabelText(/^Private score for/)).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "+ Add Custom Task" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Target grade sandbox" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan in sandbox" })).toBeNull();
    });

    it("celebrates the official grade only", async () => {
        // The student's own score lifts the expected grade over the target.
        const enrolment = withGradeStatus(
            { ...seed, targetGradeSandbox: { desiredFinalGrade: 95 } },
            "under_review",
        );
        enrolment.grades.prelim.AT[0].officialScore = 18; // official 90%
        renderPage(enrolment);
        await summary();
        for (const name of ["TLA 1 - Lab Exercise 1", "Prelim Exam"]) {
            const input = screen.getByLabelText(`Private score for ${name}`);
            fireEvent.change(input, { target: { value: "100" } });
            await act(async () => {
                fireEvent.blur(input);
            });
        }
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("leads from the grade review to the task's official row (T-JM-122)", async () => {
        const enrolment = onePeriod();
        const [quiz] = enrolment.grades.prelim.AT;
        quiz.studentReportedScore = 20;
        renderPage(withGradeStatus(enrolment, "under_review"));

        fireEvent.click(await screen.findByRole("link", { name: `See AT 1 - Chapter 4 Quiz` }));
        const row = document.querySelector(`[data-task-id="${quiz.id}"]`);
        expect(row.classList.contains("is-highlighted")).toBe(true);
        expect(document.activeElement).toBe(row);
    });

    it("shows the subject as it is now when a score is refused because it just closed", async () => {
        let closed = false;
        renderPage(seed, undefined, {
            "GET /enrolments/:id": () => ({
                data: closed ? withGradeStatus(seed, "finalized") : seed,
            }),
            "PUT /enrolments/:id/scores/:taskId": () => {
                closed = true;
                return {
                    status: 403,
                    data: {
                        message:
                            "The grades of this subject are finalized, so it can't be changed.",
                    },
                };
            },
        });
        const input = await screen.findByLabelText("Private score for TLA 1 - Lab Exercise 1");
        fireEvent.change(input, { target: { value: "88" } });
        await act(async () => {
            fireEvent.blur(input);
        });

        expect(within(await summary()).getByRole("heading", { name: "Final grade" })).toBeTruthy();
        expect(screen.queryAllByLabelText(/^Private score for/)).toHaveLength(0);
        expect(screen.queryByText(/88/)).toBeNull();
        // The grade went back to the target it had reached: nothing to celebrate.
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});

// spec/api.md §3 and §6 (T-JM-127): 60 requests a minute.
describe("saving many scores in a row", () => {
    it("stays inside the limit for ten scores in a minute, each one kept", async () => {
        const { server, stored } = renderPage();
        const box = (await screen.findAllByRole("textbox", { name: /score/i })).find(
            (input) => !input.disabled && input.name !== "taskMaxScore",
        );
        await act(async () => {});
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
        for (let score = 1; score <= 10; score += 1) {
            fireEvent.change(box, { target: { value: String(score) } });
            await act(async () => fireEvent.blur(box));
            expect(box.value).toBe(String(score));
            await act(async () => vi.advanceTimersByTime(3000));
        }
        await act(async () => vi.advanceTimersByTime(30_000));

        expect(server.calls.filter((call) => call.method === "PUT")).toHaveLength(10);
        expect(server.calls.length).toBeLessThanOrEqual(60);
        expect(JSON.stringify(stored().grades.prelim)).toContain('"studentReportedScore":10');
        expect(box.value).toBe("10");
    }, 20_000);
});

// The redesign's keep-list (docs/proposals/ui-redesign.md §4): what the page
// did without a test of its own.
describe("what the page keeps", () => {
    it("lists every attendance session with its date and mark, and the status (T-JM-69)", async () => {
        renderPage(undefined, undefined, {
            "GET /enrolments/:id/attendance": () => ({
                data: {
                    settings: { absentWeight: 1, lateWeight: 0.5, consultAfter: 1, dropAfter: 6 },
                    sessions: [
                        { heldOn: "2026-11-02", status: "present" },
                        { heldOn: "2026-11-04", status: "late" },
                        { heldOn: "2026-11-06", status: "absent" },
                        { heldOn: "2026-11-09", status: null },
                    ],
                },
            }),
        });

        expect(await screen.findByText("1.5 absences")).toBeTruthy();
        expect(screen.getByText("Consult")).toBeTruthy();
        expect(
            screen.getByText(/past the class's limit before a consultation/).textContent,
        ).toContain("An absence counts 1 and a late 0.5.");
        for (const [date, mark] of [
            ["Nov 2, 2026", "Present"],
            ["Nov 4, 2026", "Late"],
            ["Nov 6, 2026", "Absent"],
            ["Nov 9, 2026", "Not marked"],
        ]) {
            const session = screen.getByText(date).closest("li");
            expect(within(session).getByText(mark)).toBeTruthy();
        }
    });

    it("opens the official grade breakdown with each criterion's share and scores", async () => {
        renderPage();
        const button = await screen.findByRole("button", {
            name: "View Complete Official Grade Breakdown",
        });
        expect(screen.queryByText("Recorded by professor")).toBeNull();
        fireEvent.click(button);

        expect(screen.getByRole("button", { name: "Hide Official Grade Breakdown" })).toBeTruthy();
        expect(screen.getAllByText("Recorded by professor").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Awaiting professor score").length).toBeGreaterThan(0);
        expect(screen.getAllByText(/% of term grade$/).length).toBeGreaterThan(1);
    });

    it("highlights the task the address names, once the subject has loaded", async () => {
        const [enrolment] = makeApiEnrolments();
        const [quiz] = enrolment.grades.prelim.AT;
        renderPage(enrolment, `/student/subject/101?term=prelim&task=${quiz.id}`);

        await targetInput();
        const row = document.querySelector(`[data-task-id="${quiz.id}"]`);
        expect(row.classList.contains("is-highlighted")).toBe(true);
        expect(document.activeElement).toBe(row);
    });
});

describe("a rule that can't be read (T-JM-162)", () => {
    it.each(Object.entries(UNREADABLE_CRITERIA))("says so for %s", async (_, criteria) => {
        const [enrolment] = makeApiEnrolments();
        renderPage(withCriteria(enrolment, criteria));

        expect(await screen.findByText("This subject's grading rule can't be read")).toBeTruthy();
        expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("IT101");
    });

    it("tells the student who can fix it", async () => {
        const [enrolment] = makeApiEnrolments();
        const bad = withCriteria(enrolment, UNREADABLE_CRITERIA["named criteria"]);
        renderPage({ ...bad, class: { ...bad.class, isProfessorsClass: true } });
        expect(
            await screen.findByText(/Ask your professor to check the class's rule/),
        ).toBeTruthy();
    });

    it("still opens once its grades are released", async () => {
        const [enrolment] = makeApiEnrolments();
        const bad = withCriteria(enrolment, UNREADABLE_CRITERIA["named criteria"]);
        renderPage(withGradeStatus(bad, "under_review"));
        expect(await screen.findByText("This subject's grading rule can't be read")).toBeTruthy();
    });
});

// The student's own subject moves to another rule (F7, T-JM-191).
describe("changing the rule", () => {
    const leaf = (id, name) => ({ id, name, weight: 0.5, children: [] });
    const newRule = {
        ...makeApiEnrolments()[0].rule,
        id: 9,
        ruleName: "Projects Rule",
        criteria: [leaf("n-at", "AT"), leaf("n-project", "Projects")],
        effectiveMultipliers: { "n-at": 0.5, "n-project": 0.5 },
        settings: null,
    };
    const CHANGED = "The tasks changed since you opened this. Look at the change again.";

    // IT101 as a subject of the student's own: AT has two tasks (90%), TLA and
    // Exam one each. scores: the student's own for those two.
    function ownSubject({ tla = null, exam = null } = {}) {
        const [enrolment] = makeApiEnrolments();
        enrolment.class.isProfessorsClass = false;
        enrolment.grades.prelim.TLA[0].studentReportedScore = tla;
        [enrolment.grades.prelim.Exam].flat()[0].studentReportedScore = exam;
        return enrolment;
    }

    // Answers with the record moved as the API moves it.
    function moved(enrolment, { computationRuleId, moves }) {
        const rule = [enrolment.rule, newRule].find((item) => item.id === computationRuleId);
        const grades = Object.fromEntries(
            Object.entries(enrolment.grades).map(([term, criteria]) => {
                const next = {};
                Object.entries(criteria).forEach(([key, tasks]) => {
                    const list = [tasks].flat();
                    const target = moves[key] ?? key;
                    if (list.length) next[target] = [...(next[target] ?? []), ...list];
                });
                return [term, next];
            }),
        );
        return { ...enrolment, rule, grades };
    }

    function open(enrolment, routes = {}) {
        let current = enrolment;
        const { server } = renderPage(enrolment, undefined, {
            "GET /rules": () => ({ data: [enrolment.rule, newRule] }),
            "GET /enrolments/:id": () => ({ data: current }),
            "PATCH /enrolments/:id/rule": ({ body }) => {
                current = moved(current, body);
                return { data: current };
            },
            ...routes,
        });
        return { server, setCurrent: (next) => (current = next) };
    }

    const sent = (server) => server.callsTo("PATCH", "/enrolments/101/rule");
    const dialog = () => screen.getByRole("dialog");
    const choose = (label, value) =>
        fireEvent.change(within(dialog()).getByLabelText(label), { target: { value } });
    const save = () =>
        fireEvent.click(within(dialog()).getByRole("button", { name: "Change rule" }));
    async function openDialog() {
        fireEvent.click(await screen.findByRole("button", { name: "Change rule" }));
        await within(await screen.findByRole("dialog")).findByRole("option", {
            name: "Projects Rule",
        });
    }
    const gradeRows = () =>
        within(dialog())
            .getAllByRole("row")
            .slice(1)
            .map((row) => [...row.children].map((cell) => cell.textContent));

    it("isn't offered in a professor's class", async () => {
        renderPage();
        expect(await screen.findByRole("link", { name: /Target grade sandbox/ })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Change rule" })).toBeNull();
    });

    it("matches criteria by name, asks for the others, and moves the tasks", async () => {
        const { server } = open(ownSubject({ tla: 60, exam: 80 }));
        await openDialog();
        expect(within(dialog()).getByRole("button", { name: "Change rule" }).disabled).toBe(true);
        expect(
            within(dialog()).getByRole("option", { name: "Standard IT Rule (70/30) (now)" }),
        ).toBeTruthy();

        choose("New rule", "9");
        expect(within(dialog()).getByLabelText(/AT 1/).value).toBe("n-at");
        expect(within(dialog()).getByLabelText(/TLA 1/).value).toBe("");

        save();
        expect(within(dialog()).getAllByText("Choose where these tasks go.")).toHaveLength(2);
        expect(sent(server)).toHaveLength(0);

        choose(/TLA 1/, "n-project");
        choose(/Prelim Exam/, "none");
        await act(async () => save());

        expect(sent(server).map((call) => call.body)).toEqual([
            {
                computationRuleId: 9,
                moves: { AT: "n-at", TLA: "n-project", Exam: null },
            },
        ]);
        expect(screen.queryByRole("dialog")).toBeNull();
        // (90 + 60) / 2
        expect(expectedGauge().getAttribute("aria-label")).toBe("Expected grade: 75.00 percent");
    });

    it("shows the grades before and after, and how many tasks stop counting", async () => {
        open(ownSubject({ tla: 60, exam: 80 }));
        await openDialog();
        expect(within(dialog()).queryByRole("table")).toBeNull();
        choose("New rule", "9");
        choose(/TLA 1/, "n-project");
        choose(/Prelim Exam/, "n-project");

        // Now 0.49 × 90 + 0.21 × 60 + 0.3 × 80; then (90 + 70) / 2.
        expect(gradeRows()).toEqual([
            ["Prelim", "80.7%", "80%"],
            ["Midterm", "—", "—"],
            ["Finals", "—", "—"],
            ["Final", "80.7%", "80%"],
        ]);
        expect(within(dialog()).queryByText(/stop/)).toBeNull();

        choose(/Prelim Exam/, "none");
        expect(gradeRows()[0]).toEqual(["Prelim", "80.7%", "75%"]);
        expect(within(dialog()).getByText("1 task stops counting.")).toBeTruthy();
        choose(/TLA 1/, "none");
        expect(within(dialog()).getByText("2 tasks stop counting.")).toBeTruthy();
    });

    it("lists the tasks that don't count now, so they can count again", async () => {
        const enrolment = ownSubject({ tla: 60 });
        const { TLA, ...others } = enrolment.grades.prelim;
        enrolment.grades.prelim = { ...others, "~TLA": TLA };
        const { server } = open(enrolment);
        await openDialog();
        choose("New rule", "1");

        expect(within(dialog()).getByRole("heading", { name: "Not counted now" })).toBeTruthy();
        expect(within(dialog()).getByLabelText(/TLA 1/).value).toBe("none");
        choose(/TLA 1/, "TLA");
        await act(async () => save());
        expect(sent(server)[0].body.moves).toEqual({ AT: "AT", Exam: "Exam", "~TLA": "TLA" });
    });

    it("changes nothing on Cancel", async () => {
        const { server } = open(ownSubject());
        await openDialog();
        choose("New rule", "9");
        fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(sent(server)).toHaveLength(0);
    });

    it("shows the tasks as they are now when they changed meanwhile", async () => {
        const enrolment = ownSubject();
        const { setCurrent } = open(enrolment, {
            "PATCH /enrolments/:id/rule": () => ({
                status: 422,
                data: { message: CHANGED, errors: { moves: [CHANGED] } },
            }),
        });
        await openDialog();
        choose("New rule", "9");
        choose(/TLA 1/, "none");
        choose(/Prelim Exam/, "none");

        const grades = structuredClone(enrolment.grades);
        grades.prelim.AT.push(makeTask("new", 10, null, 5, { title: "Added elsewhere" }));
        setCurrent({ ...enrolment, grades });
        await act(async () => save());

        expect(within(dialog()).getByRole("alert").textContent).toBe(CHANGED);
        expect(await within(dialog()).findByLabelText(/Added elsewhere/)).toBeTruthy();
        expect(within(dialog()).getByLabelText(/TLA 1/).value).toBe("none");
    });

    it("doesn't celebrate a target the new rule reaches", async () => {
        const enrolment = ownSubject({ tla: 60, exam: 60 });
        enrolment.targetGradeSandbox = { desiredFinalGrade: 85 };
        open(enrolment);
        await openDialog();
        choose("New rule", "9");
        choose(/TLA 1/, "none");
        choose(/Prelim Exam/, "none");
        await act(async () => save());

        expect(expectedGauge().getAttribute("aria-label")).toBe("Expected grade: 90.00 percent");
        expect(screen.queryByText("TARGET ACHIEVED")).toBeNull();
    });
});

// Task 5's record: Prelim 86.4 official (88 with the student's own task),
// Midterm 91.6, Finals 81.6 official and 85.2 with the student's own score.
describe("each term's status (F27, T-JM-210)", () => {
    const AT_END = "2026-11-10T02:00:00.000000Z";
    const released = { prelim: "finalized", midterm: "under_review" };

    function termsSubject(statuses, grades) {
        const enrolment = makeTermsEnrolment(statuses, grades);
        const { midterm } = enrolment.class.termGrades;
        midterm.releasedAt = "2026-11-09T02:00:00.000000Z";
        if (midterm.gradeStatus === "under_review") midterm.reviewUntil = "2026-12-18";
        // Another term's old date, which the class still has: never shown.
        enrolment.class.reviewUntil = "2026-12-01";
        return enrolment;
    }

    function open(enrolment, term = "prelim", routes = {}) {
        return renderPage(enrolment, `/student/subject/101?term=${term}`, {
            "GET /enrolments/:id/questions": () => ({ data: [] }),
            ...routes,
        });
    }

    const region = (name) => screen.getByRole("region", { name });
    const course = () => screen.findByRole("region", { name: /^Final grade/ });
    const tab = (name) => screen.getByRole("button", { name });
    const privateScores = () => screen.queryAllByLabelText(/^Private score for/);
    const addTask = () => screen.queryByRole("button", { name: "+ Add Custom Task" });

    it("says each released term's status on its tab", async () => {
        open(termsSubject(released));
        expect(await screen.findByRole("button", { name: "Prelim Finalized" })).toBeTruthy();
        expect(tab("Midterm Under review")).toBeTruthy();
        expect(tab("Finals")).toBeTruthy();
    });

    it("shows a finalized term's grade and lets nothing in it change", async () => {
        open(termsSubject(released));

        const summary = await screen.findByRole("region", { name: "Prelim grade" });
        expect(within(summary).getByText("86.4%")).toBeTruthy();
        expect(within(summary).getByRole("heading").querySelector("svg")).toBeTruthy();
        expect(within(summary).queryByText(/^Check before/)).toBeNull();
        expect(within(summary).queryByRole("term")).toBeNull();
        expect(screen.getByRole("note").textContent).toBe(
            "Prelim is finalized, so it can't be changed.",
        );
        expect(privateScores()).toHaveLength(0);
        expect(addTask()).toBeNull();
        expect(screen.queryByLabelText("Prelim target grade")).toBeNull();
        expect(screen.queryByRole("link", { name: "Target grade sandbox" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan in sandbox" })).toBeNull();
        expect(region("Prelim Grade History").textContent).toContain(
            "Your Prelim grade after each official score.",
        );
    });

    it("shows a term under review with its own date", async () => {
        open(termsSubject(released), "midterm");

        const summary = await screen.findByRole("region", {
            name: "Midterm grade, under review",
        });
        expect(within(summary).getByText("91.6%")).toBeTruthy();
        expect(within(summary).getByText("Check before Dec 18, 2026")).toBeTruthy();
        expect(screen.queryByRole("note")).toBeNull();
        expect(screen.queryByRole("link", { name: "Target grade sandbox" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan in sandbox" })).toBeNull();
        expect(addTask()).toBeTruthy();
    });

    it("works a term still being entered as before", async () => {
        open(termsSubject(released), "finals");

        expect(await targetInput("Finals")).toBeTruthy();
        expect(officialGauge()).toBeTruthy();
        expect(expectedGauge()).toBeTruthy();
        expect(privateScores().length).toBeGreaterThan(0);
        expect(addTask()).toBeTruthy();
        expect(screen.getByRole("link", { name: "Target grade sandbox" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Plan in sandbox" })).toBeTruthy();
        expect(screen.queryByRole("region", { name: "Your grade review" })).toBeNull();
    });

    it.each(["midterm", "finals"])(
        "shows the course so far after the chosen term (%s)",
        async (term) => {
            open(termsSubject(released), term);

            const card = await course();
            expect(within(card).getByRole("heading").textContent).toBe("Final grade so far");
            expect(within(card).getByRole("heading").querySelector("svg")).toBeNull();
            expect(within(card).getByText("86.53%")).toBeTruthy();
            expect(within(card).getByText("Passing")).toBeTruthy();
            expect(within(card).getByText("From your professor's official scores.")).toBeTruthy();
            expect(within(card).getByText("It's final once every term is.")).toBeTruthy();
            expect(
                within(card)
                    .getAllByRole("listitem")
                    .map((item) => item.textContent),
            ).toEqual(["Prelim86.4%Finalized", "Midterm91.6%Under review", "Finals81.6%"]);
            const records = region("Current Term Records");
            expect(
                card.compareDocumentPosition(records) & Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        },
    );

    it("lists an open term with no official score yet with a dash", async () => {
        open(termsSubject(released, { finals: {} }), "finals");

        const card = await course();
        expect(within(card).getByText("89%")).toBeTruthy();
        expect(within(card).getAllByRole("listitem")[2].textContent).toBe("Finals—");
    });

    it("says when a task with no score counts as 0 (T-JM-218)", async () => {
        const subject = termsSubject(released, {
            finals: { Exam: [makeTask("f9", 100, null, null, { title: "Final Exam" })] },
        });
        subject.rule.settings = { ...subject.rule.settings, emptyTasks: "zero" };
        open(subject, "finals");

        const card = await course();
        // (86.4 + 91.6 + 0) / 3
        expect(within(card).getByText("59.33%")).toBeTruthy();
        expect(
            within(card).getByText(
                "From your professor's official scores. Tasks with no score count as 0.",
            ),
        ).toBeTruthy();
    });

    it("takes the class's status for every term of an answer without termGrades", async () => {
        const [enrolment] = makeApiEnrolments();
        open(withGradeStatus(enrolment, "under_review"));

        expect(
            await screen.findByRole("region", { name: "Final grade, under review" }),
        ).toBeTruthy();
        for (const term of ["Prelim", "Midterm", "Finals"]) {
            expect(tab(`${term} Under review`)).toBeTruthy();
        }
    });

    it("calls the course under review once every term is released", async () => {
        const all = { prelim: "finalized", midterm: "under_review", finals: "under_review" };
        open(termsSubject(all), "finals");

        const card = await screen.findByRole("region", { name: "Final grade, under review" });
        expect(within(card).getByText("86.53%")).toBeTruthy();
        expect(within(card).getAllByRole("listitem")).toHaveLength(3);
        expect(within(card).getByText("It's final once every term is.")).toBeTruthy();
    });

    it("calls the course final, with a lock, once every term is finalized", async () => {
        const all = { prelim: "finalized", midterm: "finalized", finals: "finalized" };
        open(termsSubject(all), "finals");

        const card = await screen.findByRole("region", { name: "Final grade" });
        expect(within(card).getByRole("heading").querySelector("svg")).toBeTruthy();
        expect(within(card).queryByText("It's final once every term is.")).toBeNull();
        expect(screen.getByRole("note").textContent).toBe(
            "The grades of this subject are finalized, so it can't be changed.",
        );
    });

    it("has no course card until a term is released", async () => {
        open(termsSubject({}));
        await targetInput();
        expect(screen.queryByRole("region", { name: /^Final grade/ })).toBeNull();
    });

    it("leaves out a released term's missing grade without a NaN", async () => {
        open(termsSubject(released, { prelim: {} }));

        const card = await course();
        expect(within(card).getByText("86.6%")).toBeTruthy();
        expect(within(card).getAllByRole("listitem")[0].textContent).toBe("Prelim—Finalized");
        const review = region("Your grade review");
        fireEvent.click(within(review).getByRole("button", { name: "Your grade review" }));
        expect(within(review).getByText("No official grade yet.")).toBeTruthy();
        expect(document.body.textContent).not.toContain("NaN");
    });

    it("says when the term was reopened on that term only", async () => {
        const enrolment = termsSubject(released);
        enrolment.class.termGrades.midterm.reopened = { at: AT_END, reason: "A wrong score" };
        // The class's own: the latest reopening of any term.
        enrolment.class.reopened = enrolment.class.termGrades.midterm.reopened;
        open(enrolment, "midterm");

        const summary = await screen.findByRole("region", {
            name: "Midterm grade, under review",
        });
        expect(within(summary).getByText(/reopened these grades on Nov 10, 2026/)).toBeTruthy();
        fireEvent.click(tab("Prelim Finalized"));
        expect(region("Prelim grade")).toBeTruthy();
        expect(screen.queryByText("A wrong score")).toBeNull();
        fireEvent.click(tab("Finals"));
        expect(screen.queryByText("A wrong score")).toBeNull();
    });

    it("lists only the chosen term's changes since its release", async () => {
        const change = (id, taskId, taskTitle) => ({
            id,
            taskId,
            taskTitle,
            oldScore: 80,
            newScore: 90,
            changedAt: AT_END,
            changedBy: "Prof. Cruz",
            reason: "Recheck",
        });
        open(termsSubject(released), "midterm", {
            "GET /enrolments/:id/score-changes": () => ({
                data: [change(1, "m1", "Lab 2"), change(2, "p1", "Lab 1")],
            }),
        });

        const list = await screen.findByRole("list", { name: "Changed since release (1)" });
        expect(within(list).getAllByRole("listitem")).toHaveLength(1);
        expect(list.textContent).toContain("Lab 2");
    });

    it("asks about a score only in a term that isn't finalized", async () => {
        open(termsSubject(released));
        await screen.findByRole("region", { name: "Prelim grade" });
        await act(async () => {});
        expect(screen.queryByRole("button", { name: /^More for/ })).toBeNull();

        fireEvent.click(tab("Midterm Under review"));
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /^More for .*Lab 2/ }));
        });
        expect(await screen.findByRole("menuitem", { name: "Ask about this score" })).toBeTruthy();
    });

    it("folds each term's review on its own", async () => {
        open(termsSubject({ prelim: "finalized", midterm: "finalized" }));

        const fold = () => screen.getByRole("button", { name: "Your grade review" });
        await screen.findByRole("region", { name: "Prelim grade" });
        fireEvent.click(fold());
        expect(fold().getAttribute("aria-expanded")).toBe("true");
        fireEvent.click(tab("Midterm Finalized"));
        expect(fold().getAttribute("aria-expanded")).toBe("false");
    });

    it("celebrates an open term's expected grade", async () => {
        const enrolment = termsSubject(released);
        enrolment.grades.finals.Labs[1].studentReportedScore = null;
        enrolment.targetGradeSandbox = { terms: { finals: { desiredFinalGrade: 83 } } };
        open(enrolment, "finals");

        const input = await screen.findByLabelText("Private score for Lab 4");
        fireEvent.change(input, { target: { value: "46" } });
        await act(async () => {
            fireEvent.blur(input);
        });
        expect(screen.getByRole("dialog").textContent).toContain(
            "Your expected grade reached the target!",
        );
    });

    it("never celebrates a released term's own scores", async () => {
        const enrolment = termsSubject({ prelim: "under_review" });
        enrolment.grades.prelim.Exam[0].officialScore = null;
        enrolment.targetGradeSandbox = { terms: { prelim: { desiredFinalGrade: 85 } } };
        open(enrolment);

        const input = await screen.findByLabelText("Private score for Prelim Exam");
        fireEvent.change(input, { target: { value: "100" } });
        await act(async () => {
            fireEvent.blur(input);
        });
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it.each([
        ["under_review", "Final grade, under review"],
        ["finalized", "Final grade"],
    ])("names no term in a one-period class that is %s", async (status, title) => {
        const [enrolment] = makeOnePeriodEnrolments(status);
        open(enrolment);

        const summary = await screen.findByRole("region", { name: title });
        expect(within(summary).getByText("86.4%")).toBeTruthy();
        expect(screen.getAllByRole("region", { name: /^Final grade/ })).toHaveLength(1);
        expect(tab("Whole course")).toBeTruthy();
        expect(
            screen.getByText("Your professor's tasks. Only these make your final grade."),
        ).toBeTruthy();
        expect(screen.queryByText("It's final once every term is.")).toBeNull();
    });
});
