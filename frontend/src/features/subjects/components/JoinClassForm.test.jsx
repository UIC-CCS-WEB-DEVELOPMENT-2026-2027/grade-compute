// @vitest-environment jsdom
// Joining a professor's class with its code (F3, F4, T-JM-52): the class is
// shown before joining, a subject of the student's own is linked only
// after they see what happens to its tasks (T-JM-113), and the API's refusals show by the code.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { JoinClassForm } from "./JoinClassForm";

setupBrowserTests();

const PREVIEW = {
    classId: 7,
    subjectCode: "IT102",
    subjectName: "Data Structures",
    professorName: "Prof. Maria Santos",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    ruleName: "Lecture rule",
    gradingPeriods: "prelim-midterm-finals",
    tasks: [
        { id: 91, term: "prelim", title: "Quiz 1", criterionName: "Quizzes", maxScore: 20 },
        { id: 92, term: "prelim", title: "Seatwork", criterionName: "Quizzes", maxScore: 20 },
    ],
    ownSubjects: [],
};

const OWN = {
    enrolmentId: 101,
    subjectCode: "IT102",
    subjectName: "Data Structures",
    reason: "code",
    ruleFrom: "My rule",
    draftScoresDropped: false,
    tasks: [
        ["Quiz 1", 18, 20, 91],
        ["Activity", 22, 25, null],
        ["Lab", null, 10, null],
    ].map(([title, score, maxScore, matchId], index) => ({
        id: index + 1,
        term: "prelim",
        title,
        score,
        maxScore,
        matchId,
        countsIfKept: title !== "Lab",
    })),
};

const LINKING = { ...PREVIEW, ownSubjects: [OWN] };
const SAME_TITLE = { ...OWN, reason: "title", subjectCode: "DSA" };
const OTHER = { ...OWN, enrolmentId: 102, reason: null, subjectCode: "GE1", subjectName: "Ethics" };

function renderForm(routes, props = {}) {
    const server = fakeApi(routes);
    const onJoined = vi.fn();
    render(<JoinClassForm onJoined={onJoined} onCancel={() => {}} {...props} />);
    return { server, onJoined };
}

function findClass(code = "k7m2qx9p") {
    fireEvent.change(screen.getByLabelText("Class code"), { target: { value: code } });
    fireEvent.click(screen.getByRole("button", { name: "Find class" }));
}

describe("JoinClassForm", () => {
    it("asks for a code before sending anything", () => {
        const { server } = renderForm({});

        findClass("  ");

        expect(screen.getByText("Please enter your class code.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Class code"));
        expect(server.calls.some((call) => call.url.startsWith("/classes/join"))).toBe(false);
    });

    it("says why a student the professor removed can't join (T-JM-161)", async () => {
        const message = "Your professor removed you from this class. Ask them to let you back in.";
        renderForm({ "GET /classes/join/:code": () => ({ status: 403, data: { message } }) });
        findClass();
        expect(await screen.findByText(message)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Join class" })).toBeNull();
    });

    it("shows the class the code opens, then joins it", async () => {
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: PREVIEW }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 55 } } }),
        });

        findClass(" k7m2qx9p ");

        expect(await screen.findByRole("heading", { name: "Data Structures" })).toBeTruthy();
        expect(server.calls.at(-1).params.code).toBe("K7M2QX9P");
        expect(screen.getByText("Prof. Maria Santos")).toBeTruthy();
        expect(screen.getByText("First Semester, 2026–2027")).toBeTruthy();
        expect(screen.getByText("Lecture rule")).toBeTruthy();
        expect(screen.queryByText(/joining links it/)).toBeNull();
        expect(screen.queryByText("Do you already track this class yourself?")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Join class" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalledWith({ id: 55 }));
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "K7M2QX9P",
        });
    });

    it("links a same-code subject: what merges, and a choice for each other task", async () => {
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: LINKING }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 56 } } }),
        });

        findClass();

        const link = await screen.findByRole("region", {
            name: "Link IT102 to Prof. Maria Santos's class",
        });
        expect(screen.queryByText("Do you already track this class yourself?")).toBeNull();
        expect(screen.queryByRole("button", { name: "Join class" })).toBeNull();
        expect(within(link).getByText("Merged (1)")).toBeTruthy();
        expect(within(link).getByText("Quiz 1 · 18/20")).toBeTruthy();
        expect(within(link).getByText("→ Prof. Maria Santos's Quiz 1 (Prelim)")).toBeTruthy();
        expect(within(link).getByText("Not matched (2)")).toBeTruthy();
        expect(
            within(link).getByText("The grading rule changes from My rule to Lecture rule."),
        ).toBeTruthy();
        expect(
            within(link).getByText("Lab won't count: your professor's class has no part for it."),
        ).toBeTruthy();

        const activity = within(link).getByLabelText("Activity · 22/25 (Prelim)");
        const lab = within(link).getByLabelText("Lab · no score (Prelim)");
        expect(activity.value).toBe("keep");
        fireEvent.change(activity, { target: { value: "92" } });
        expect(
            within(link).getByText(
                "Your score (22) is more than this task's 20, so it won't carry over.",
            ),
        ).toBeTruthy();
        expect(within(lab).queryByRole("option", { name: /Seatwork/ })).toBeNull();
        fireEvent.change(lab, { target: { value: "remove" } });
        expect(within(link).getByText("This task will be deleted.")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Link and join" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalledWith({ id: 56 }));
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "K7M2QX9P",
            linkEnrolmentId: 101,
            outcomes: [
                { ownTaskId: 1, action: "pair", taskId: 91 },
                { ownTaskId: 2, action: "pair", taskId: 92 },
                { ownTaskId: 3, action: "remove", taskId: null },
            ],
        });
    });

    it.each([
        ["three-terms", "prelim", "Term 1", "Prelim"],
        ["three-terms", "finals", "Term 3", "Finals"],
        ["whole-course", "prelim", "Whole course", "Prelim"],
        ["whole-course", "midterm", "Midterm", "Midterm"],
        ["prelim-midterm-finals", "midterm", "Midterm", "Midterm"],
    ])(
        "names terms as the class does, and the student's own as theirs (%s, %s)",
        async (gradingPeriods, term, classTerm, ownTerm) => {
            const inTerm = (task) => ({ ...task, term });
            const own = { ...OWN, tasks: OWN.tasks.map(inTerm) };
            renderForm({
                "GET /classes/join/:code": () => ({
                    data: {
                        ...PREVIEW,
                        gradingPeriods,
                        tasks: PREVIEW.tasks.map(inTerm),
                        ownSubjects: [own],
                    },
                }),
            });

            findClass();

            const link = await screen.findByRole("region", { name: /^Link IT102 to/ });
            expect(
                within(link).getByText(`→ Prof. Maria Santos's Quiz 1 (${classTerm})`),
            ).toBeTruthy();
            expect(link.textContent).toContain(`Activity · 22/25 (${ownTerm})`);
        },
    );

    it("asks where tasks in a term the class doesn't show go, before it links (T-JM-147)", async () => {
        const own = {
            ...OWN,
            tasks: OWN.tasks.map((task) =>
                task.title === "Quiz 1" ? task : { ...task, term: "midterm" },
            ),
        };
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({
                data: { ...PREVIEW, gradingPeriods: "whole-course", ownSubjects: [own] },
            }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 56 } } }),
        });
        const ask = (name) =>
            within(
                screen.getByRole("radiogroup", {
                    name: new RegExp(
                        `^${name}.*This class has one grading period. Where should this task go\\?$`,
                    ),
                }),
            );
        const join = () => fireEvent.click(screen.getByRole("button", { name: "Link and join" }));

        findClass();
        await screen.findByRole("region", { name: /^Link IT102 to/ });
        screen
            .getAllByRole("radio")
            .forEach((radio) => expect(radio.getAttribute("aria-checked")).toBe("false"));

        join();
        expect(screen.getByText("Choose where each task goes first.")).toBeTruthy();
        expect(document.activeElement).toBe(
            ask("Activity").getByRole("radio", { name: /^Move it to Whole course/ }),
        );
        expect(server.callsTo("POST", "/enrolments/join")).toHaveLength(0);

        fireEvent.click(ask("Activity").getByRole("radio", { name: /^It's the same as/ }));
        const select = screen.getByLabelText("Your professor's task");
        // Quiz 1 is merged, so one is left, and it is chosen.
        expect(select.value).toBe("92");
        expect(
            screen.getByText(
                "Your score (22) is more than this task's 20, so it won't carry over.",
            ),
        ).toBeTruthy();
        fireEvent.click(ask("Activity").getByRole("radio", { name: /^Move it to Whole course/ }));
        expect(
            screen.getByText("It stays your own task, and your score moves with it."),
        ).toBeTruthy();
        join();
        expect(document.activeElement.closest('[role="radiogroup"]').textContent).not.toContain(
            "your score moves",
        );

        fireEvent.click(ask("Lab").getByRole("radio", { name: /^Remove it/ }));
        expect(screen.queryByText("Choose where each task goes first.")).toBeNull();
        join();

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalled());
        expect(server.callsTo("POST", "/enrolments/join")[0].body.outcomes).toEqual([
            { ownTaskId: 1, action: "pair", taskId: 91 },
            { ownTaskId: 2, action: "move", taskId: null },
            { ownTaskId: 3, action: "remove", taskId: null },
        ]);
    });

    it("suggests a same-title subject, and joins without it when the student says no", async () => {
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: { ...PREVIEW, ownSubjects: [SAME_TITLE] } }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 57 } } }),
        });

        findClass();

        const yes = await screen.findByRole("radio", { name: /^Yes: DSA Data Structures/ });
        expect(yes.getAttribute("aria-checked")).toBe("true");
        expect(screen.queryByRole("radio", { name: "Yes, another one" })).toBeNull();
        expect(screen.getByRole("region", { name: /^Link DSA to/ })).toBeTruthy();

        fireEvent.click(screen.getByRole("radio", { name: "No, just join" }));
        expect(screen.queryByRole("region", { name: /^Link DSA to/ })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Join class" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalled());
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "K7M2QX9P",
        });
    });

    it("lets the student pick another of their subjects", async () => {
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: { ...PREVIEW, ownSubjects: [OTHER] } }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 58 } } }),
        });

        findClass();

        const no = await screen.findByRole("radio", { name: "No, just join" });
        expect(no.getAttribute("aria-checked")).toBe("true");
        fireEvent.click(screen.getByRole("radio", { name: "Yes, another one" }));
        fireEvent.click(screen.getByRole("button", { name: "Link and join" }));
        expect(screen.getByText("Choose the subject to link.")).toBeTruthy();
        expect(server.callsTo("POST", "/enrolments/join")).toHaveLength(0);

        fireEvent.change(screen.getByLabelText("Your subject"), { target: { value: "102" } });
        expect(screen.getByRole("region", { name: /^Link GE1 to/ })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Link and join" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalled());
        expect(server.callsTo("POST", "/enrolments/join")[0].body.linkEnrolmentId).toBe(102);
    });

    it("shows the link again when the tasks changed since the preview", async () => {
        const changed = "The tasks changed since you opened this. Look at the link again.";
        const previews = [
            LINKING,
            { ...LINKING, tasks: [PREVIEW.tasks[1]], ownSubjects: [{ ...OWN, tasks: [] }] },
        ];
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: previews.shift() }),
            "POST /enrolments/join": () => ({
                status: 422,
                data: { message: changed, errors: { outcomes: [changed] } },
            }),
        });

        findClass();
        await screen.findByText("Merged (1)");
        fireEvent.click(screen.getByRole("button", { name: "Link and join" }));

        expect(await screen.findByText(changed)).toBeTruthy();
        expect(screen.queryByText("Merged (1)")).toBeNull();
        expect(server.callsTo("GET", "/classes/join/K7M2QX9P")).toHaveLength(2);
        expect(onJoined).not.toHaveBeenCalled();
    });

    it("says a code isn't valid in the API's words", async () => {
        renderForm({
            "GET /classes/join/:code": () => ({
                status: 404,
                data: { message: "This code isn't valid. Ask your professor for a new one." },
            }),
        });

        findClass();

        expect(
            await screen.findByText("This code isn't valid. Ask your professor for a new one."),
        ).toBeTruthy();
        expect(screen.getByLabelText("Class code").getAttribute("aria-invalid")).toBe("true");
    });

    it("says when the student is already in the class", async () => {
        renderForm({
            "GET /classes/join/:code": () => ({
                status: 409,
                data: { message: "You're already in this class." },
            }),
        });

        findClass();

        expect(await screen.findByText("You're already in this class.")).toBeTruthy();
    });

    it("shows a link to confirm when the join is refused for it", async () => {
        renderForm({
            "GET /classes/join/:code": () => ({ data: PREVIEW }),
            "POST /enrolments/join": () => ({
                status: 422,
                data: {
                    message: "Confirm the link to join this class.",
                    errors: { linkEnrolmentId: ["Confirm the link to join this class."] },
                },
            }),
        });

        findClass();
        fireEvent.click(await screen.findByRole("button", { name: "Join class" }));

        expect(await screen.findByText("Confirm the link to join this class.")).toBeTruthy();
    });

    it("forgets the class found when the code changes", async () => {
        renderForm({ "GET /classes/join/:code": () => ({ data: PREVIEW }) });

        findClass();
        await screen.findByRole("heading", { name: "Data Structures" });
        fireEvent.change(screen.getByLabelText("Class code"), { target: { value: "OTHER" } });

        expect(screen.queryByRole("heading", { name: "Data Structures" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Join class" })).toBeNull();
    });
});
