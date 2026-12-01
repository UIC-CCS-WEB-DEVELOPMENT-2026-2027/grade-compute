// @vitest-environment jsdom
// Joining a professor's class with its code (F3, F4, T-JM-52): the class is
// shown before joining, a same-code subject of the student's own is linked
// only after they see what changes, and the API's refusals show by the code.
import { fireEvent, render, screen } from "@testing-library/react";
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
    linksEnrolmentId: null,
    linkChanges: null,
};

const LINKING = {
    ...PREVIEW,
    linksEnrolmentId: 101,
    linkChanges: {
        ruleFrom: "My rule",
        ruleTo: "Lecture rule",
        tasksKept: 2,
        tasksNotCounted: 1,
        draftScoresDropped: true,
    },
};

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
        expect(screen.queryByText(/Joining links it/)).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Join class" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalledWith({ id: 55 }));
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "K7M2QX9P",
        });
    });

    it("lists what linking changes and confirms the link by joining", async () => {
        const { server, onJoined } = renderForm({
            "GET /classes/join/:code": () => ({ data: LINKING }),
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 56 } } }),
        });

        findClass();

        expect(
            await screen.findByText(
                "You already added IT102 yourself this semester. Joining links it to this class:",
            ),
        ).toBeTruthy();
        expect(
            screen.getByText("The grading rule changes from My rule to Lecture rule."),
        ).toBeTruthy();
        expect(
            screen.getByText("1 of them won't count: your professor's rule has no part for it."),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Link and join" }));

        await vi.waitFor(() => expect(onJoined).toHaveBeenCalled());
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "K7M2QX9P",
            linkEnrolmentId: 101,
        });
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
